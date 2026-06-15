// lib/audio/audioUtils.ts
// Client-side audio utilities for mic capture, waveform, pitch, and volume.
// - MediaRecorder (webm/opus) when supported; PCM->WAV fallback otherwise.
// - Shared singleton state on window to coordinate across callers.

export type StartMicOptions = {
  preferWav?: boolean;
  constraints?: MediaTrackConstraints;
};

export type StartMicResult = {
  audioContext: AudioContext;
  analyser: AnalyserNode;
  stream: MediaStream;
  mode: 'mediarecorder' | 'wav';
};

const DEFAULT_FFT = 2048;

type AUState = {
  ctx: AudioContext | null;
  analyser: AnalyserNode | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  scriptNode: ScriptProcessorNode | null;
  workletNode: AudioWorkletNode | null;
  mediaStream: MediaStream | null;
  mediaRecorder: MediaRecorder | null;
  recChunks: Blob[];
  pcmLeft: Float32Array[];
  preferWav: boolean;
  floatBuf: Float32Array;
};

function getState(): AUState {
  if (typeof window === 'undefined') {
    throw new Error('audioUtils must be used in the browser');
  }
  // @ts-ignore
  window.__audioUtils = window.__audioUtils || {
    ctx: null,
    analyser: null,
    sourceNode: null,
    scriptNode: null,
    workletNode: null,
    mediaStream: null,
    mediaRecorder: null,
    recChunks: [],
    pcmLeft: [],
    preferWav: false,
    floatBuf: new Float32Array(DEFAULT_FFT),
  } as AUState;
  // @ts-ignore
  return window.__audioUtils as AUState;
}

function ensureCtx(): AudioContext {
  const AU = getState();
  if (!AU.ctx || AU.ctx.state === 'closed') {
    AU.ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ latencyHint: 'interactive' });
  }
  return AU.ctx;
}

export async function startMic(opts: StartMicOptions = {}): Promise<StartMicResult> {
  const AU = getState();
  AU.preferWav = !!opts.preferWav;

  const constraints: MediaStreamConstraints = {
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: false,
      ...(opts.constraints || {}),
    },
    video: false,
  };
  const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
  AU.mediaStream = mediaStream;

  const ctx = ensureCtx();
  AU.analyser = AU.analyser || ctx.createAnalyser();
  AU.analyser.fftSize = DEFAULT_FFT;
  AU.analyser.smoothingTimeConstant = 0.8;

  AU.sourceNode = ctx.createMediaStreamSource(mediaStream);
  AU.sourceNode.connect(AU.analyser);

  AU.recChunks = [];
  AU.pcmLeft = [];

  const canUseMR = !AU.preferWav && typeof MediaRecorder !== 'undefined' && (MediaRecorder as any).isTypeSupported?.('audio/webm;codecs=opus');
  if (canUseMR) {
    AU.mediaRecorder = new MediaRecorder(mediaStream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 128000 });
    AU.mediaRecorder.ondataavailable = (e: BlobEvent) => { if (e.data && e.data.size > 0) AU.recChunks.push(e.data); };
    try { AU.mediaRecorder.start(100); } catch {}
  } else {
    AU.scriptNode = ctx.createScriptProcessor(4096, 1, 1);
    AU.scriptNode.onaudioprocess = (e) => {
      const ch = e.inputBuffer.getChannelData(0);
      AU.pcmLeft.push(new Float32Array(ch));
    };
    AU.sourceNode.connect(AU.scriptNode);
    AU.scriptNode.connect(ctx.destination);
  }

  if (ctx.state === 'suspended') {
    try { await ctx.resume(); } catch {}
  }

  return { audioContext: ctx, analyser: AU.analyser, stream: AU.mediaStream, mode: AU.mediaRecorder ? 'mediarecorder' : 'wav' };
}

export async function stopMic(): Promise<Blob> {
  const AU = getState();
  const ctx = AU.ctx;

  const stopTracks = () => {
    try { AU.mediaStream?.getTracks?.().forEach((t) => t.stop()); } catch {}
  };
  const disconnectNodes = () => {
    try { AU.scriptNode?.disconnect(); } catch {}
    try { AU.workletNode?.disconnect(); } catch {}
    try { AU.sourceNode?.disconnect(); } catch {}
  };

  let blob: Blob;
  if (AU.mediaRecorder) {
    const mr = AU.mediaRecorder;
    const finished = new Promise<void>((resolve) => {
      try {
        mr.onstop = () => resolve();
        mr.state !== 'inactive' ? mr.stop() : resolve();
      } catch { resolve(); }
    });
    await finished;
    blob = new Blob(AU.recChunks, { type: 'audio/webm' });
    AU.recChunks = [];
  } else if (AU.pcmLeft.length > 0) {
    const flat = flattenFloat32(AU.pcmLeft);
    const wav = encodeWAV(flat, ctx?.sampleRate || 48000, 1);
    blob = new Blob([wav], { type: 'audio/wav' });
    AU.pcmLeft = [];
  } else {
    const wav = encodeWAV(new Float32Array(), ctx?.sampleRate || 48000, 1);
    blob = new Blob([wav], { type: 'audio/wav' });
  }

  disconnectNodes();
  stopTracks();
  AU.mediaStream = null;
  AU.mediaRecorder = null;
  AU.scriptNode = null;
  AU.workletNode = null;
  AU.sourceNode = null;

  return blob;
}

export function getWaveformData(): Float32Array {
  const AU = getState();
  if (!AU.analyser) return new Float32Array(0);
  const size = AU.analyser.fftSize;
  if (!AU.floatBuf || AU.floatBuf.length !== size) AU.floatBuf = new Float32Array(size);
  if (typeof (AU.analyser as any).getFloatTimeDomainData === 'function') {
    AU.analyser.getFloatTimeDomainData(AU.floatBuf);
  } else {
    const bytes = new Uint8Array(size);
    AU.analyser.getByteTimeDomainData(bytes);
    for (let i = 0; i < size; i++) AU.floatBuf[i] = (bytes[i] - 128) / 128;
  }
  return AU.floatBuf;
}

export function getRMS(buffer: ArrayLike<number>): number {
  let sum = 0;
  const n = buffer.length;
  if (!n) return 0;
  for (let i = 0; i < n; i++) {
    const v = buffer[i] as number;
    sum += v * v;
  }
  return Math.sqrt(sum / n);
}

// Robust autocorrelation-based pitch detection
// Returns frequency in Hz, or -1 if silence/no pitch
export function autocorrelatePitch(buffer: Float32Array, sampleRate: number): number {
  const SIZE = buffer.length;
  if (SIZE < 32) return -1;
  const rms = getRMS(buffer);
  if (rms < 0.01) return -1; // silence threshold

  // DC offset removal + Hann window
  let mean = 0;
  for (let i = 0; i < SIZE; i++) mean += buffer[i];
  mean /= SIZE;
  const windowed = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (SIZE - 1)));
    windowed[i] = (buffer[i] - mean) * w;
  }

  // Autocorrelation
  const maxLag = Math.floor(sampleRate / 50);   // ~50 Hz min
  const minLag = Math.floor(sampleRate / 1000); // ~1000 Hz max
  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < SIZE - lag; i++) sum += windowed[i] * windowed[i + lag];
    if (sum > bestCorr) { bestCorr = sum; bestLag = lag; }
  }
  if (bestLag <= 0) return -1;

  // Quadratic interpolation around best lag for sub-sample accuracy
  const y1 = corrAt(windowed, bestLag - 1);
  const y2 = corrAt(windowed, bestLag);
  const y3 = corrAt(windowed, bestLag + 1);
  const denom = (y1 - 2 * y2 + y3);
  let refined = bestLag;
  if (Math.abs(denom) > 1e-7) {
    const delta = 0.5 * (y1 - y3) / denom;
    refined = bestLag + delta;
  }

  const freq = sampleRate / refined;
  if (!isFinite(freq) || freq <= 0) return -1;
  return freq;
}

// Helpers
function corrAt(buf: Float32Array, lag: number): number {
  if (lag < 1 || lag >= buf.length) return 0;
  let sum = 0;
  for (let i = 0; i < buf.length - lag; i++) sum += buf[i] * buf[i + lag];
  return sum;
}

function flattenFloat32(chunks: Float32Array[]): Float32Array {
  const len = chunks.reduce((a, b) => a + b.length, 0);
  const res = new Float32Array(len);
  let off = 0;
  for (const c of chunks) { res.set(c, off); off += c.length; }
  return res;
}

function encodeWAV(samples: Float32Array, sampleRate: number, numChannels: number): ArrayBuffer {
  // 16-bit PCM WAV
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');

  // fmt chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true);  // linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample

  // data chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);
  floatTo16BitPCM(view, 44, samples);

  return buffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

function floatTo16BitPCM(view: DataView, offset: number, input: Float32Array) {
  for (let i = 0; i < input.length; i++, offset += 2) {
    let s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
}
