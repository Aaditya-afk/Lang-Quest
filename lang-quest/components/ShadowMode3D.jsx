"use client";

/*
ShadowMode3D.jsx
Single-file React component (JSX) for LangQuest Shadow Mode
- TailwindCSS classes
- Framer Motion animations
- React Three Fiber avatar + particles
- Web Audio API mic capture, waveform + pitch contour
- Record/Stop, Quick Check (local), and Analyze via /api/analyze (multipart)
- Accessible (ARIA + keyboard)
*/

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { startMic, stopMic, getWaveformData, autocorrelatePitch, getRMS } from '../lib/audio/audioUtils';

// ---- Simple TTS helper (Web Speech API) ----
function useTTS() {
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isPaused, setIsPaused] = React.useState(false);
  const [mode, setMode] = React.useState('speaker'); // 'speaker' | 'mic'
  const queueRef = React.useRef([]);
  const idxRef = React.useRef(0);
  const stoppedRef = React.useRef(false);
  const pausedRef = React.useRef(false);

  const splitIntoChunks = (text, maxLen = 180) => {
    // Prefer sentence boundaries, then words, fallback to hard slices
    const chunks = [];
    const sentences = text.replace(/\s+/g, ' ').match(/[^.!?\n]+[.!?]?/g) || [text];
    for (const s of sentences) {
      if (s.length <= maxLen) { chunks.push(s.trim()); continue; }
      const words = s.split(' ');
      let cur = '';
      for (const w of words) {
        if ((cur + ' ' + w).trim().length > maxLen) {
          if (cur) chunks.push(cur.trim());
          cur = w;
        } else {
          cur = (cur ? cur + ' ' : '') + w;
        }
      }
      if (cur) chunks.push(cur.trim());
    }
    return chunks.filter(Boolean);
  };

  const speakChunk = (text) => new Promise((resolve) => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.95;
      u.onstart = () => { setIsPlaying(true); setIsPaused(false); };
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    } catch { resolve(); }
  });

  const play = async (fullText) => {
    if (!fullText) return;
    try {
      window.speechSynthesis.cancel();
      queueRef.current = splitIntoChunks(fullText, 180);
      idxRef.current = 0;
      stoppedRef.current = false;
      setIsPlaying(true); setIsPaused(false); pausedRef.current = false;
      while (!stoppedRef.current && idxRef.current < queueRef.current.length) {
        // If paused, wait until resume
        if (pausedRef.current) { await new Promise(r => setTimeout(r, 100)); continue; }
        const chunk = queueRef.current[idxRef.current++];
        await speakChunk(chunk);
      }
    } finally {
      if (!isPaused) setIsPlaying(false);
    }
  };
  const pause = () => { try { window.speechSynthesis.pause(); setIsPaused(true); pausedRef.current = true; } catch {} };
  const resume = () => { try { window.speechSynthesis.resume(); setIsPaused(false); pausedRef.current = false; } catch {} };
  const stop = () => { try { stoppedRef.current = true; window.speechSynthesis.cancel(); setIsPlaying(false); setIsPaused(false); pausedRef.current = false; } catch {} };

  // Mic simulate note: browsers don't allow routing program audio into the mic directly
  // We simulate by visual feedback and normal speaker playback.

  return { isPlaying, isPaused, play, pause, resume, stop, mode, setMode };
}

// ---- Auto-expanding Textarea ----
function AutoTextarea({ className = '', value = '', onChange, ariaLabel = 'Text', placeholder = '' }) {
  const ref = React.useRef(null);
  const [val, setVal] = React.useState(value || '');
  React.useEffect(() => { setVal(value || ''); }, [value]);
  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 256) + 'px';
  };
  React.useEffect(() => { resize(); }, [val]);
  return (
    <textarea
      ref={ref}
      className={className + ' whitespace-pre-wrap break-words'}
      value={val}
      onChange={(e) => { setVal(e.target.value); onChange && onChange(e.target.value); }}
      onInput={resize}
      rows={2}
      aria-label={ariaLabel}
      placeholder={placeholder}
    />
  );
}

// ---- Utility: local quick analysis mock ----
function analyzeLocalMock(audioBlob, targetSentence) {
  // Very naive local mock: returns a couple of fake mistakes with timings
  const words = (targetSentence || '').split(/\s+/).filter(Boolean);
  const timestamps = words.map((w, i) => ({ word: w, start: i * 0.4, end: i * 0.4 + 0.35 }));
  const mistakes = [
    { type: 'Pronunciation', excerpt: 'market -> mar-ket', startTime: 1.2, endTime: 1.6, penalty: 5 },
    { type: 'Stress', excerpt: 'stress misplacement on "yesterday"', startTime: 0.3, endTime: 0.8, penalty: 3 },
  ];
  const correctedText = targetSentence;
  const pronunciationScore = 84;
  const finalScore = Math.max(0, pronunciationScore - mistakes.reduce((a, m) => a + (m.penalty || 0), 0));
  return Promise.resolve({ correctedText, mistakes, pronunciationScore, finalScore, timestamps });
}

// ---- Waveform & Pitch using shared audio utils ----
function useWaveformAndPitch() {
  const [waveform, setWaveform] = React.useState([]);
  const [pitchHistory, setPitchHistory] = React.useState([]);
  const rafRef = React.useRef(0);
  const sampleRateRef = React.useRef(48000);

  const startLoop = (ctx) => {
    sampleRateRef.current = ctx?.sampleRate || 48000;
    const tick = () => {
      const buf = getWaveformData();
      if (buf && buf.length) {
        setWaveform(Array.from(buf));
        const f0 = autocorrelatePitch(buf, sampleRateRef.current);
        setPitchHistory((prev) => [...prev, f0 > 0 ? f0 : 0].slice(-200));
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const stopLoop = () => {
    cancelAnimationFrame(rafRef.current);
  };

  return { waveform, pitchHistory, startLoop, stopLoop };
}

// ---- 3D Avatar + Particles ----
function Avatar({ excitement = 0, volume = 0, pitch = 0 }) {
  // Simple reactive avatar (head + eyes), scales with excitement
  const headRef = React.useRef();
  const mouthRef = React.useRef();
  const breathe = React.useRef(0);
  useFrame((_, delta) => {
    breathe.current += delta;
    if (headRef.current) {
      const mouthOpen = Math.min(0.7, 0.08 + volume * 1.8);
      const pNorm = Math.max(0, Math.min(1, (pitch - 80) / 220)); // normalize ~80-300 Hz
      headRef.current.scale.setScalar(1 + 0.05 * Math.sin(breathe.current * 2) + excitement * 0.1 + mouthOpen * 0.05);
      headRef.current.rotation.y = Math.sin(breathe.current + pNorm) * 0.22;
    }
    if (mouthRef.current) mouthRef.current.scale.y = 0.18 + Math.min(0.7, 0.08 + volume * 1.8);
  });
  return (
    <group>
      <mesh ref={headRef} position={[0, 1.2, 0]}>
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshStandardMaterial color={excitement > 0.5 ? '#2DBA46' : '#6b7280'} roughness={0.6} metalness={0.1} />
      </mesh>
      <mesh position={[-0.2, 1.35, 0.45]}>
        <sphereGeometry args={[0.06, 16, 16]} />
        <meshStandardMaterial color={'white'} />
      </mesh>
      <mesh position={[0.2, 1.35, 0.45]}>
        <sphereGeometry args={[0.06, 16, 16]} />
        <meshStandardMaterial color={'white'} />
      </mesh>
      {/* Mouth slab */}
      <mesh ref={mouthRef} position={[0, 1.05, 0.46]}>
        <boxGeometry args={[0.25, 0.12, 0.05]} />
        <meshStandardMaterial color={'#111827'} />
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.4, 0.5, 1.2, 24]} />
        <meshStandardMaterial color={'#374151'} />
      </mesh>
    </group>
  );
}

function Particles({ intensity = 0 }) {
  const group = React.useRef();
  const count = 300;
  const positions = React.useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 4;
      arr[i * 3 + 1] = Math.random() * 2 + 0.5;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 4;
    }
    return arr;
  }, [count]);
  useFrame((state, delta) => {
    if (!group.current) return;
    group.current.rotation.y += delta * (0.2 + intensity * 1.2);
  });
  return (
    <group ref={group}>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" array={positions} count={positions.length / 3} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.03 + intensity * 0.07} color={intensity > 0.6 ? '#2DBA46' : '#93c5fd'} sizeAttenuation />
      </points>
    </group>
  );
}

// ---- 3D Sound Ring around avatar during playback ----
function SoundRing({ active = false }) {
  const mesh = React.useRef();
  const t = React.useRef(0);
  useFrame((_, delta) => {
    if (!mesh.current) return;
    t.current += delta * (active ? 2 : 0.5);
    const s = 1.1 + (active ? Math.sin(t.current) * 0.08 + 0.12 : 0);
    mesh.current.scale.set(s * 2.2, 1, s * 2.2);
    if (mesh.current.material) mesh.current.material.opacity = active ? 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(t.current * 1.5)) : 0.08;
  });
  return (
    <mesh ref={mesh} position={[0, 1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.8, 1.1, 64]} />
      <meshBasicMaterial color={'#22d3ee'} transparent opacity={0.15} />
    </mesh>
  );
}

// ---- Circular Score Meter (SVG) ----
function ScoreMeter({ score = 0 }) {
  const p = Math.max(0, Math.min(100, Math.round(score)));
  const r = 54;
  const c = 2 * Math.PI * r;
  const dash = c * (1 - p / 100);
  const color = p >= 85 ? '#2DBA46' : p >= 60 ? '#22d3ee' : '#f59e0b';
  return (
    <div className="w-[140px] h-[140px]">
      <svg width={140} height={140} role="img" aria-label={`Score ${p}`}>
        <circle cx={70} cy={70} r={r} fill="none" stroke="#1f2937" strokeWidth={14} />
        <circle
          cx={70}
          cy={70}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={14}
          strokeDasharray={`${c}`}
          strokeDashoffset={`${dash}`}
          strokeLinecap="round"
          transform="rotate(-90 70 70)"
        />
        <text x="70" y="76" textAnchor="middle" className="fill-white text-xl font-bold">{p}</text>
      </svg>
    </div>
  );
}

// ---- Main Component ----
export default function ShadowMode3D({ apiBase = '/api', target = 'I went to the market yesterday.' }) {
  const [recording, setRecording] = React.useState(false);
  const [audioBlob, setAudioBlob] = React.useState(null);
  const [audioUrl, setAudioUrl] = React.useState('');
  const [error, setError] = React.useState(null);
  const { waveform, pitchHistory, startLoop, stopLoop } = useWaveformAndPitch();
  const lastModeRef = React.useRef('mediarecorder');
  const [status, setStatus] = React.useState('idle');
  const [targetSentence, setTargetSentence] = React.useState(target);
  const [correctedSentence, setCorrectedSentence] = React.useState('');
  const [asrTranscript, setAsrTranscript] = React.useState('');
  const [mistakes, setMistakes] = React.useState([]);
  const [pronScore, setPronScore] = React.useState(0);
  const [finalScore, setFinalScore] = React.useState(0);
  const [scoreHistory, setScoreHistory] = React.useState([]);
  const [showSettings, setShowSettings] = React.useState(false);
  const [devices, setDevices] = React.useState([]);
  const [deviceId, setDeviceId] = React.useState('');
  const [micTesting, setMicTesting] = React.useState(false);
  const backendBase = 'http://127.0.0.1:8000';
  const tts = useTTS();

  React.useEffect(() => {
    (async () => {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) return;
        const list = await navigator.mediaDevices.enumerateDevices();
        const mics = list.filter((d) => d.kind === 'audioinput');
        setDevices(mics);
        if (mics[0] && !deviceId) setDeviceId(mics[0].deviceId || 'default');
      } catch {}
    })();
  }, []);

  // Load last target sentence from localStorage
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem('shadow.targetSentence');
      if (saved) setTargetSentence(saved);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist target sentence
  React.useEffect(() => {
    try { localStorage.setItem('shadow.targetSentence', targetSentence); } catch {}
  }, [targetSentence]);

  // Manage audio URL for replay
  React.useEffect(() => {
    if (audioBlob) {
      const url = URL.createObjectURL(audioBlob);
      setAudioUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setAudioUrl('');
    }
  }, [audioBlob]);

  // Diff helper (simple word-level)
  const renderDiff = (a = '', b = '') => {
    const aw = (a || '').trim().split(/\s+/);
    const bw = (b || '').trim().split(/\s+/);
    const max = Math.max(aw.length, bw.length);
    const items = [];
    for (let i = 0; i < max; i++) {
      const wA = aw[i];
      const wB = bw[i];
      if (wA === undefined && wB !== undefined) {
        items.push(<span key={i} className="text-red-400">{wB} </span>);
      } else if (wB === undefined && wA !== undefined) {
        items.push(<span key={i} className="text-red-400 line-through opacity-70">{wA} </span>);
      } else if (wA === wB) {
        items.push(<span key={i} className="text-emerald-400">{wA} </span>);
      } else {
        items.push(
          <span key={i}>
            <span className="text-red-400 line-through opacity-70">{wA}</span>
            <span className="text-red-400">→{wB} </span>
          </span>
        );
      }
    }
    return <div className="leading-6">{items}</div>;
  };

  // Send session results to backend
  const sendSession = async ({ correctedText, mistakes, pronunciationScore, finalScore, startedAt, endedAt }) => {
    const payload = {
      targetSentence,
      correctedText,
      mistakes: Array.isArray(mistakes) ? mistakes : [],
      pronScore: Number(pronunciationScore || 0),
      finalScore: Number(finalScore || 0),
      duration: startedAt && endedAt ? (endedAt - startedAt) / 1000 : undefined,
      createdAt: Date.now(),
    };
    try {
      await fetch(`${backendBase}/shadow/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      });
    } catch {}
  };

  // Start/Stop using shared audio utils
  const onRecord = async () => {
    setError(null);
    try {
      const res = await startMic({ constraints: deviceId ? { deviceId: { exact: deviceId } } : {} });
      lastModeRef.current = res.mode;
      startLoop(res.audioContext);
      setRecording(true);
      setStatus('recording');
    } catch (e) {
      setError(e?.message || 'Mic error');
    }
  };
  const onStop = async () => {
    try {
      const blob = await stopMic();
      setAudioBlob(blob);
    } catch {}
    stopLoop();
    setRecording(false);
    setStatus('stopped');
  };

  const onQuickCheck = async () => {
    setStatus('checking');
    const t0 = Date.now();
    const res = await analyzeLocalMock(audioBlob, targetSentence);
    setCorrectedSentence(res.correctedText);
    setAsrTranscript(res.correctedText || targetSentence);
    setMistakes(res.mistakes);
    setPronScore(res.pronunciationScore);
    setFinalScore(res.finalScore);
    setScoreHistory((h) => [...h.slice(-19), res.finalScore]);
    setStatus('done');
    sendSession({
      correctedText: res.correctedText,
      mistakes: res.mistakes,
      pronunciationScore: res.pronunciationScore,
      finalScore: res.finalScore,
      startedAt: t0,
      endedAt: Date.now(),
    });
  };

  const onAnalyze = async () => {
    setStatus('analyzing');
    try {
      const t0 = Date.now();
      const fd = new FormData();
      if (audioBlob) fd.append('audio', audioBlob, 'mic.webm');
      fd.append('targetSentence', targetSentence);
      const resp = await fetch(`${apiBase}/analyze`, { method: 'POST', body: fd });
      if (!resp.ok) throw new Error('Analyze failed');
      const data = await resp.json();
      setCorrectedSentence(data.correctedText || '');
      setAsrTranscript(data.transcript || data.hypothesis || '');
      setMistakes(Array.isArray(data.mistakes) ? data.mistakes : []);
      setPronScore(Number(data.pronunciationScore || 0));
      setFinalScore(Number(data.finalScore || 0));
      setScoreHistory((h) => [...h.slice(-19), Number(data.finalScore || 0)]);
      setStatus('done');
      sendSession({
        correctedText: data.correctedText,
        mistakes: data.mistakes,
        pronunciationScore: data.pronunciationScore,
        finalScore: data.finalScore,
        startedAt: t0,
        endedAt: Date.now(),
      });
    } catch (e) {
      // Fallback to mock
      const t0 = Date.now();
      const res = await analyzeLocalMock(audioBlob, targetSentence);
      setCorrectedSentence(res.correctedText);
      setAsrTranscript(res.correctedText || targetSentence);
      setMistakes(res.mistakes);
      setPronScore(res.pronunciationScore);
      setFinalScore(res.finalScore);
      setScoreHistory((h) => [...h.slice(-19), res.finalScore]);
      setStatus('done');
      sendSession({
        correctedText: res.correctedText,
        mistakes: res.mistakes,
        pronunciationScore: res.pronunciationScore,
        finalScore: res.finalScore,
        startedAt: t0,
        endedAt: Date.now(),
      });
    }
  };

  // Keyboard accessibility
  const onKey = (e) => {
    if (e.key === ' ' && e.target === e.currentTarget) {
      e.preventDefault();
      if (!recording) onRecord(); else onStop();
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-4" role="region" aria-label="Shadow Mode" tabIndex={0} onKeyDown={onKey}>
      {/* Top: Target sentence + TTS controls (centered) */}
      <div className="w-full mb-4">
        <div className="mx-auto w-full sm:w-[90%] lg:w-[70%]">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 justify-center">
            <AutoTextarea
              className="flex-1 rounded-2xl bg-black/30 border border-cyan-400/40 focus:border-cyan-400/80 outline-none px-4 py-3 text-sm shadow-[0_0_20px_rgba(34,211,238,0.15)] min-h-[48px] max-h-64"
              value={targetSentence}
              onChange={(v) => setTargetSentence(v)}
              ariaLabel="Target paragraph"
              placeholder="Type or paste your sentence or paragraph..."
            />
            <div className="flex items-center gap-2">
              <select
                className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 text-xs"
                value={tts.mode}
                onChange={(e) => tts.setMode(e.target.value)}
                aria-label="Playback mode"
                title="Playback mode"
              >
                <option className="bg-neutral-900" value="speaker">Speaker</option>
                <option className="bg-neutral-900" value="mic">Mic (simulate)</option>
              </select>
              <div className="flex items-center gap-1">
                <button className="px-3 py-2 rounded-2xl bg-cyan-500/20 border border-cyan-400/60 hover:bg-cyan-400/25 transition" onClick={() => tts.play(targetSentence)} aria-label="Play">
                  Play
                </button>
                {!tts.isPaused && tts.isPlaying && (
                  <button className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 hover:bg-white/15 transition" onClick={tts.pause} aria-label="Pause">Pause</button>
                )}
                {tts.isPaused && (
                  <button className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 hover:bg-white/15 transition" onClick={tts.resume} aria-label="Resume">Resume</button>
                )}
                <button className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 hover:bg-white/15 transition" onClick={tts.stop} aria-label="Stop">Stop</button>
                <button className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 hover:bg-white/15 transition" onClick={() => { tts.stop(); tts.play(targetSentence); }} aria-label="Replay">Replay</button>
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2 justify-center">
            <select
              className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 text-xs"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              aria-label="Microphone device selector"
              title="Microphone"
            >
              {devices.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId} className="bg-neutral-900">
                  {d.label || `Mic ${i + 1}`}
                </option>
              ))}
            </select>
            <button
              className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10"
              onClick={() => setShowSettings(true)}
              aria-label="Open settings"
            >Settings</button>
            {tts.mode === 'mic' && (
              <div className="text-[11px] opacity-70">Mic mode simulated: browser cannot route app audio to microphone directly.</div>
            )}
          </div>
        </div>
      </div>

      {/* Middle: 3D left/center and cards right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 relative overflow-hidden">
          <div className="h-80 rounded-2xl overflow-hidden ring-1 ring-white/10">
            <Canvas camera={{ position: [0, 1.6, 4], fov: 50 }}>
              <ambientLight intensity={0.8} />
              <directionalLight position={[2, 4, 2]} intensity={0.8} />
              <Avatar
                excitement={Math.min(1, (finalScore / 100) + (tts.isPlaying ? 0.2 : 0))}
                volume={(waveform.length ? getRMS(waveform) : (tts.isPlaying ? 0.2 : 0))}
                pitch={pitchHistory.at(-1) || (tts.isPlaying ? 160 : 0)}
              />
              <SoundRing active={tts.isPlaying} />
              <Particles intensity={Math.min(1, (finalScore / 100) + (recording ? 0.2 : 0) + (tts.isPlaying ? 0.3 : 0))} />
              <OrbitControls enablePan={false} />
            </Canvas>
          </div>
          {/* Subtle neon glow when playing */}
          {tts.isPlaying && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 bg-cyan-400/10 blur-2xl" />
          )}
        </div>

        {/* Right: dark-glass cards */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-2xl border border-cyan-400/30 bg-black/30 p-2 backdrop-blur-sm">
              <div className="text-xs opacity-70">Waveform</div>
              <div className="h-24 rounded-xl bg-black/20 overflow-hidden">
                <svg width="100%" height="100%" viewBox="0 0 400 100">
                  {waveform.length > 0 && (
                    <polyline
                      fill="none"
                      stroke="#93c5fd"
                      strokeWidth="1.5"
                      points={waveform.map((v, i) => `${(i / waveform.length) * 400},${50 - (v * 35)}`).join(' ')}
                    />
                  )}
                </svg>
              </div>
              <div className="mt-1 text-[11px] opacity-75">Live pitch: {Math.round((pitchHistory.at(-1) || 0))} Hz</div>
            </div>
            <div className="rounded-2xl border border-emerald-400/30 bg-black/30 p-2 backdrop-blur-sm">
              <div className="text-xs opacity-70">Pitch contour</div>
              <div className="h-24 rounded-xl bg-black/20 overflow-hidden">
                <svg width="100%" height="100%" viewBox="0 0 400 100">
                  {pitchHistory.length > 0 && (
                    <polyline
                      fill="none"
                      stroke="#2DBA46"
                      strokeWidth="1.5"
                      points={pitchHistory.map((f0, i) => `${(i / pitchHistory.length) * 400},${90 - Math.min(80, f0 / 5)}`).join(' ')}
                    />
                  )}
                </svg>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-2 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs opacity-70">Target sentence (editable)</div>
                <div className="flex items-center gap-1">
                  <button className="px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/60 hover:bg-cyan-400/25 text-xs" onClick={() => tts.play(targetSentence)}>Play</button>
                  {!tts.isPaused && tts.isPlaying && (
                    <button className="px-2 py-1 rounded-lg bg-white/10 border border-white/10 text-xs" onClick={tts.pause}>Pause</button>
                  )}
                  {tts.isPaused && (
                    <button className="px-2 py-1 rounded-lg bg-white/10 border border-white/10 text-xs" onClick={tts.resume}>Resume</button>
                  )}
                  <button className="px-2 py-1 rounded-lg bg-white/10 border border-white/10 text-xs" onClick={tts.stop}>Stop</button>
                </div>
              </div>
              <div className="mt-1">
                <AutoTextarea
                  className="w-full rounded-xl border border-white/10 bg-black/20 p-2 min-h-[56px]"
                  value={targetSentence}
                  onChange={setTargetSentence}
                  ariaLabel="Editable target sentence"
                  placeholder="Type your practice sentence or paragraph here..."
                />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  className="px-3 py-2 rounded-2xl bg-[#2DBA46] text-black text-xs border border-emerald-500/60 hover:shadow-[0_0_16px_rgba(45,186,70,0.45)]"
                  onClick={onRecord}
                  disabled={recording}
                >Record</button>
                <button
                  className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 text-xs disabled:opacity-50"
                  onClick={onStop}
                  disabled={!recording}
                >Stop</button>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-2 backdrop-blur-sm">
              <div className="text-xs opacity-70">Learner transcript vs target</div>
              <div className="mt-1 rounded-xl border border-white/10 bg-black/20 p-2 min-h-[56px]">
                {asrTranscript ? renderDiff(targetSentence, asrTranscript) : <div className="opacity-60 text-xs">No transcript yet. Record and Analyze to see feedback.</div>}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 text-xs" onClick={() => { tts.stop(); tts.play(targetSentence); }}>Replay TTS</button>
                <button className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 text-xs disabled:opacity-50" disabled={!audioUrl} onClick={() => { if (audioUrl) { const a = new Audio(audioUrl); a.play(); } }}>Replay my audio</button>
                <button className="px-3 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/60 text-xs disabled:opacity-50" disabled={!audioBlob} onClick={onAnalyze}>Analyze</button>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-2 backdrop-blur-sm">
              <div className="text-xs font-semibold">Mistakes</div>
              <ul className="mt-1 text-xs grid gap-1 max-h-40 overflow-auto">
                {mistakes.map((m, i) => (
                  <li key={i} className="rounded-lg bg-black/20 border border-white/10 px-2 py-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 border border-white/10">{m.type}</span>
                      <span className="opacity-80">{m.excerpt}</span>
                      <span className="ml-auto opacity-60">{m.startTime?.toFixed?.(2)}s–{m.endTime?.toFixed?.(2)}s</span>
                    </div>
                  </li>
                ))}
                {mistakes.length === 0 && <li className="opacity-60">No mistakes detected yet.</li>}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: centered controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          className="px-5 py-2.5 rounded-2xl bg-[#2DBA46] text-black font-semibold disabled:opacity-50 hover:shadow-[0_0_20px_rgba(45,186,70,0.6)] transition"
          onClick={onRecord}
          disabled={recording}
          aria-label="Start recording"
        >Record</button>
        <button
          className="px-5 py-2.5 rounded-2xl bg-white/10 border border-white/10 disabled:opacity-50 hover:bg-white/15 hover:shadow-[0_0_16px_rgba(255,255,255,0.25)] transition"
          onClick={onStop}
          disabled={!recording}
          aria-label="Stop recording"
        >Stop</button>
        <button
          className="px-5 py-2.5 rounded-2xl bg-cyan-500/20 border border-cyan-400/60 disabled:opacity-50 hover:bg-cyan-400/25 hover:shadow-[0_0_16px_rgba(34,211,238,0.35)] transition"
          onClick={onQuickCheck}
          disabled={!audioBlob}
          aria-label="Quick Check"
        >Quick Check</button>
        <button
          className="px-5 py-2.5 rounded-2xl bg-white/10 border border-white/10 disabled:opacity-50 hover:bg-white/15 hover:shadow-[0_0_16px_rgba(255,255,255,0.25)] transition"
          onClick={async () => {
            if (micTesting) return;
            setMicTesting(true);
            try {
              const res = await startMic({ constraints: deviceId ? { deviceId: { exact: deviceId } } : {} });
              startLoop(res.audioContext);
              setTimeout(() => {
                stopLoop();
                stopMic();
                setMicTesting(false);
              }, 3000);
            } catch {
              setMicTesting(false);
            }
          }}
          aria-label="Mic test"
        >{micTesting ? 'Testing…' : 'Mic Test'}</button>
        <button
          className="px-5 py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/60 disabled:opacity-50 hover:bg-emerald-400/25 hover:shadow-[0_0_16px_rgba(16,185,129,0.35)] transition"
          onClick={onAnalyze}
          disabled={!audioBlob}
          aria-label="Analyze"
        >Analyze</button>
        <div className="ml-0 lg:ml-auto">
          <ScoreMeter score={finalScore} />
        </div>
      </div>

      {/* Encouragement & History */}
      <div className="mt-3 flex flex-col items-center gap-2">
        {finalScore >= 80 && (
          <div className="text-emerald-400 text-sm">Great job! Your stress and pronunciation were strong.</div>
        )}
        {finalScore > 0 && finalScore < 50 && (
          <div className="text-amber-300 text-sm">Work on vowel quality in key words (e.g., “market”). Try slower tempo.</div>
        )}
        {scoreHistory.length > 0 && (
          <div className="w-full max-w-md">
            <div className="text-xs opacity-70 mb-1">Progress</div>
            <svg width="100%" height="60" viewBox="0 0 300 60" className="rounded-xl border border-white/10 bg-black/20">
              <polyline fill="none" stroke="#22d3ee" strokeWidth="2" points={scoreHistory.map((s, i) => `${(i/(Math.max(1,scoreHistory.length-1)))*290+5},${55 - (Math.max(0,Math.min(100,s)) * 0.5)}`).join(' ')} />
            </svg>
          </div>
        )}
      </div>

      <AnimatePresence>
        {finalScore >= 95 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 flex items-center justify-center"
            aria-hidden
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1.05 }}
              transition={{ repeat: Infinity, repeatType: 'reverse', duration: 0.8 }}
              className="text-4xl font-extrabold text-[#2DBA46]"
            >Great job!</motion.div>
          </motion.div>
        )}
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
            role="dialog" aria-modal="true" aria-label="Settings"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-2xl bg-neutral-900 border border-white/10 p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="text-lg font-semibold">Settings</div>
                <button className="px-2 py-1 rounded-lg bg-white/10 border border-white/10" onClick={() => setShowSettings(false)} aria-label="Close settings">Close</button>
              </div>
              <div className="grid gap-2 text-sm opacity-80">
                <div>Avatar: Procedural</div>
                <div>Mic format: {lastModeRef.current === 'mediarecorder' ? 'audio/webm' : 'audio/wav'}</div>
                <div>Analyze endpoint: {apiBase}/analyze</div>
                <div>TTS mode: {tts.mode === 'mic' ? 'Mic (simulated)' : 'Speaker'}</div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
