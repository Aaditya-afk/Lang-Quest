"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import ArenaHUD from "./ArenaHUD";
import PowerUps from "./PowerUps";
import LiveFeed from "./LiveFeed";
import GrammarLock from "./GrammarLock";
import { useArenaWS } from "@/lib/arena/ws";
import { AudioManager, useAudio } from "./AudioManager";
import ShadowRound from "./ShadowRound";
import { arenaSubmit } from "@/lib/api/arena";

export type ArenaGameProps = { roomId?: string };

const READY_MS = 1800;
const ROUND_SECONDS = 90;

export default function ArenaGame({ roomId }: ArenaGameProps) {
  const [duration, setDuration] = React.useState<number>(ROUND_SECONDS);
  const [timeLeft, setTimeLeft] = React.useState(ROUND_SECONDS);
  const [hearts, setHearts] = React.useState(3);
  const [score, setScore] = React.useState(0);
  const [combo, setCombo] = React.useState(1);
  const [streak, setStreak] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [ready, setReady] = React.useState(true);
  const [slowTimeUntil, setSlowTimeUntil] = React.useState<number>(0);
  const [shadowOpen, setShadowOpen] = React.useState(false);
  const [shadowTriggered, setShadowTriggered] = React.useState(false);

  const { ping, broadcast } = useArenaWS(roomId);
  const { play } = useAudio();

  React.useEffect(() => {
    const t = setTimeout(() => setReady(false), READY_MS);
    return () => clearTimeout(t);
  }, []);

  // Keep timeLeft in sync with editable duration before start
  React.useEffect(() => {
    if (ready) setTimeLeft(duration);
  }, [duration, ready]);

  React.useEffect(() => {
    if (paused || ready || hearts <= 0 || timeLeft <= 0) return;
    let last = performance.now();
    const raf = () => {
      const now = performance.now();
      const dt = (now - last) / 1000; // seconds
      last = now;
      const slow = now < slowTimeUntil ? 0.5 : 1.0;
      setTimeLeft((t) => Math.max(0, t - dt * slow));
      anim = requestAnimationFrame(raf);
    };
    let anim = requestAnimationFrame(raf);
    return () => cancelAnimationFrame(anim);
  }, [paused, ready, hearts, timeLeft, slowTimeUntil]);

  React.useEffect(() => {
    if (timeLeft <= 0 || hearts <= 0) {
      broadcast({ type: "finish", score, combo, ts: Date.now() });
    }
  }, [timeLeft, hearts, score, combo, broadcast]);

  // Timed Shadow Round trigger once at mid-run
  React.useEffect(() => {
    if (!ready && !paused && !shadowTriggered && hearts > 0 && timeLeft <= 45 && timeLeft > 0) {
      setShadowOpen(true);
      setShadowTriggered(true);
    }
  }, [ready, paused, shadowTriggered, hearts, timeLeft]);

  const handleResult = (res: { kind: "correct" | "near" | "wrong"; hint?: string }) => {
    if (res.kind === "correct") {
      const add = 100 * combo;
      setScore((s) => s + add);
      setCombo((c) => Math.min(5, c + 1));
      setStreak((v) => Math.min(1, v + 0.15));
      setTimeLeft((t) => Math.min(ROUND_SECONDS, t + 3));
      play("success");
      broadcast({ type: "score", delta: add, score: score + add, combo: combo + 1, ts: Date.now() });
    } else if (res.kind === "near") {
      setScore((s) => s + 40);
      setStreak((v) => Math.min(1, v + 0.06));
      play("combo");
      broadcast({ type: "score", delta: 40, score: score + 40, combo, ts: Date.now() });
    } else {
      setHearts((h) => Math.max(0, h - 1));
      setCombo(1);
      setStreak(0);
      play("error");
      broadcast({ type: "miss", ts: Date.now() });
    }
  };

  const onPower = (p: "hint" | "slow" | "cleanse") => {
    if (p === "slow") {
      setSlowTimeUntil(performance.now() + 8000);
      play("power");
    }
  };

  const handleStart = () => {
    setReady(false);
    setPaused(false);
    setTimeLeft(duration);
  };

  const [volume, setVolume] = React.useState<number>(() => {
    try { return parseFloat(localStorage.getItem("lq_volume") || "0.6"); } catch { return 0.6; }
  });
  React.useEffect(() => { try { localStorage.setItem("lq_volume", String(volume)); } catch {} }, [volume]);

  // Submit-on-finish guard
  const submittedRef = React.useRef(false);
  React.useEffect(() => {
    const finished = timeLeft <= 0 || hearts <= 0;
    if (!finished) {
      submittedRef.current = false;
      return;
    }
    if (submittedRef.current) return;
    submittedRef.current = true;
    // duration played approximated as ROUND_SECONDS - timeLeft (clamped)
    const playedDuration = Math.round(ROUND_SECONDS - Math.max(0, timeLeft));
    void arenaSubmit({ score, combo, durationSeconds: Math.max(1, playedDuration) });
  }, [timeLeft, hearts, score, combo]);

  return (
    <AudioManager volume={volume}>
      <div className="grid gap-4">
        <ArenaHUD
          timeLeft={Math.ceil(timeLeft)}
          hearts={hearts}
          score={score}
          combo={combo}
          streak={streak}
          ping={ping}
          onPause={() => setPaused(true)}
          volume={volume}
          setVolume={setVolume}
          duration={duration}
          setDuration={setDuration}
          running={!ready && !paused && timeLeft > 0 && hearts > 0}
          paused={paused}
          onStart={handleStart}
          onResume={() => setPaused(false)}
        />
        <PowerUps onPower={onPower} />
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <GrammarLock onResult={handleResult} disabled={paused || timeLeft <= 0 || hearts <= 0} />
          </div>
          <LiveFeed roomId={roomId} score={score} combo={combo} />
        </div>

        <AnimatePresence>
          {(ready || paused || timeLeft <= 0 || hearts <= 0) && (
            <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="soft-panel neon-border rounded-2xl p-6 text-center max-w-sm" initial={{ scale: 0.95 }} animate={{ scale: 1 }}>
                {ready ? (
                  <div>
                    <div className="font-[var(--font-unifra)] text-2xl text-[color:var(--color-neon)] mb-2">Ready</div>
                    <div className="opacity-80 mb-4">Get set for {Math.max(0, Math.ceil(duration))} seconds!</div>
                    <button className="soft-panel neon-border rounded-2xl px-3 py-2" onClick={handleStart} aria-label="Start">Go!</button>
                  </div>
                ) : timeLeft <= 0 || hearts <= 0 ? (
                  <div>
                    <div className="font-[var(--font-unifra)] text-2xl mb-2">Finished</div>
                    <div className="opacity-80 mb-4">Score {score} • Combo x{combo}</div>
                    <button className="soft-panel neon-border rounded-2xl px-3 py-2" onClick={() => { setDuration(ROUND_SECONDS); setTimeLeft(ROUND_SECONDS); setHearts(3); setScore(0); setCombo(1); setStreak(0); setPaused(false); setReady(true); }} aria-label="Restart">Restart</button>
                  </div>
                ) : (
                  <div>
                    <div className="font-[var(--font-unifra)] text-2xl mb-2">Paused</div>
                    <button className="soft-panel neon-border rounded-2xl px-3 py-2" onClick={() => setPaused(false)} aria-label="Resume">Resume</button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Shadow Round modal */}
        <ShadowRound
          open={shadowOpen}
          onClose={() => setShadowOpen(false)}
          onReward={(bonus, boost) => {
            setScore((s) => s + bonus);
            setCombo((c) => Math.min(5, c + boost));
            setStreak((v) => Math.min(1, v + 0.15 * boost));
            play("power");
            broadcast({ type: "shadow_reward", bonus, boost, ts: Date.now() });
            setShadowOpen(false);
          }}
          phrase="she wants water"
        />
      </div>
    </AudioManager>
  );
}
