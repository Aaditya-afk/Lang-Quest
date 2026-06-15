"use client";
import React from "react";
import { motion } from "framer-motion";
import Meter from "@/components/Meter";
import NeonButton from "@/components/NeonButton";

export type HUDProps = {
  timeLeft: number; // seconds
  hearts: number; // 0-3
  score: number;
  combo: number; // 1..5
  streak: number; // 0..1
  ping?: number;
  // Existing
  onPause?: () => void;
  volume: number;
  setVolume: (v: number) => void;
  // New (optional) controls for editable timer
  duration?: number; // total seconds configured
  setDuration?: (secs: number) => void;
  running?: boolean; // whether the game is running
  paused?: boolean; // whether paused
  onStart?: () => void;
  onResume?: () => void;
};

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));

const formatTime = (secs: number) => {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600).toString().padStart(2, "0");
  const m = Math.floor((s % 3600) / 60).toString().padStart(2, "0");
  const ss = (s % 60).toString().padStart(2, "0");
  return `${h}:${m}:${ss}`;
};

export default function ArenaHUD({
  timeLeft,
  hearts,
  score,
  combo,
  streak,
  ping,
  onPause,
  volume,
  setVolume,
  duration,
  setDuration,
  running,
  paused,
  onStart,
  onResume,
}: HUDProps) {
  // Local editable inputs for hh:mm:ss (used if parent does not pass setDuration)
  const [h, setH] = React.useState(0);
  const [m, setM] = React.useState(1);
  const [s, setS] = React.useState(30);
  // Internal fallback timer state if parent does not manage it
  const [localDuration, setLocalDuration] = React.useState<number>(90);
  const [localTimeLeft, setLocalTimeLeft] = React.useState<number>(90);
  const [localRunning, setLocalRunning] = React.useState<boolean>(false);
  const [localPaused, setLocalPaused] = React.useState<boolean>(false);

  React.useEffect(() => {
    // Sync local inputs from provided duration
    if (typeof duration === "number") {
      const dd = Math.max(0, Math.floor(duration));
      setH(Math.floor(dd / 3600));
      setM(Math.floor((dd % 3600) / 60));
      setS(dd % 60);
    }
  }, [duration]);

  const applyLocalDuration = (nh: number, nm: number, ns: number) => {
    const secs = clamp(nh, 0, 99) * 3600 + clamp(nm, 0, 59) * 60 + clamp(ns, 0, 59);
    if (setDuration) setDuration(secs);
    else {
      setLocalDuration(secs);
      if (!localRunning) setLocalTimeLeft(secs);
    }
  };

  // Effective state (prefer parent if provided)
  const effRunning = typeof running === "boolean" ? running : localRunning;
  const effPaused = typeof paused === "boolean" ? paused : localPaused;
  const effTimeLeft = typeof timeLeft === "number" ? timeLeft : localTimeLeft;
  const effDuration = typeof duration === "number" ? duration : localDuration;

  // Internal countdown when parent doesn't manage timeLeft
  React.useEffect(() => {
    if (typeof timeLeft === "number") return; // parent-managed
    if (!effRunning || effPaused || effTimeLeft <= 0) return;
    const id = setInterval(() => {
      setLocalTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effRunning, effPaused, effTimeLeft, timeLeft]);

  const onStartClick = () => {
    if (onStart) onStart();
    else {
      setLocalRunning(true);
      setLocalPaused(false);
      setLocalTimeLeft(effDuration);
    }
  };
  const onPauseClick = () => {
    if (onPause) onPause();
    else {
      setLocalRunning(false);
      setLocalPaused(true);
    }
  };
  const onResumeClick = () => {
    if (onResume) onResume();
    else {
      setLocalRunning(true);
      setLocalPaused(false);
    }
  };

  const timeStr = formatTime(effTimeLeft);

  return (
    <motion.div initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="soft-panel neon-border rounded-2xl p-3 grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="font-[var(--font-unifra)] text-[color:var(--color-neon)] text-xl">Arena</div>
          <div className="text-sm opacity-80">Time</div>
          <div className="text-sm tabular-nums">{timeStr}</div>
          {ping != null && <div className="text-xs opacity-60">{ping}ms</div>}
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs opacity-80">Vol</label>
          <input
            aria-label="Volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="accent-[color:var(--color-neon)]"
          />
          <NeonButton onClick={onPause} aria-label="Pause menu">⏸️ Pause</NeonButton>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2" aria-label="Hearts" role="group">
          {Array.from({ length: 3 }).map((_, i) => (
            <span key={i} className={`inline-block h-3.5 w-3.5 rounded-full ${i < hearts ? "bg-[color:var(--color-amber)]" : "bg-white/10"}`} />
          ))}
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm">Score <span className="tabular-nums text-[color:var(--color-neon)]">{score}</span></div>
          <div className="text-sm">Combo <span className="tabular-nums">x{combo}</span></div>
          <div className="min-w-[160px]">
            <Meter value={streak} label="Streak" ariaLabel="Streak meter" />
          </div>
        </div>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="grid grid-cols-3 gap-2 w-full max-w-xs">
          <div className="grid gap-1">
            <label className="text-xs opacity-70">Hours</label>
            <input
              type="number"
              min={0}
              max={99}
              value={h}
              onChange={(e) => { const v = clamp(parseInt(e.target.value || "0", 10), 0, 99); setH(v); applyLocalDuration(v, m, s); }}
              className="w-full p-2 rounded-lg bg-black/30 border border-white/10 tabular-nums"
            />
          </div>
          <div className="grid gap-1">
            <label className="text-xs opacity-70">Minutes</label>
            <input
              type="number"
              min={0}
              max={59}
              value={m}
              onChange={(e) => { const v = clamp(parseInt(e.target.value || "0", 10), 0, 59); setM(v); applyLocalDuration(h, v, s); }}
              className="w-full p-2 rounded-lg bg-black/30 border border-white/10 tabular-nums"
            />
          </div>
          <div className="grid gap-1">
            <label className="text-xs opacity-70">Seconds</label>
            <input
              type="number"
              min={0}
              max={59}
              value={s}
              onChange={(e) => { const v = clamp(parseInt(e.target.value || "0", 10), 0, 59); setS(v); applyLocalDuration(h, m, v); }}
              className="w-full p-2 rounded-lg bg-black/30 border border-white/10 tabular-nums"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!effRunning && !effPaused && (
            <button onClick={onStartClick} className="rounded-xl px-3 py-2 bg-[#2DBA46] text-black font-semibold shadow hover:brightness-95">Start</button>
          )}
          {effPaused && (
            <button onClick={onResumeClick} className="rounded-xl px-3 py-2 bg-[#2DBA46] text-black font-semibold shadow hover:brightness-95">Resume</button>
          )}
          {effRunning && !effPaused && (
            <button onClick={onPauseClick} aria-label="Pause" className="rounded-xl px-3 py-2 bg-white/10 hover:bg-white/20">⏸️ Pause</button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
