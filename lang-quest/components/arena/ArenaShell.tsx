"use client";

import React from "react";
import { motion } from "framer-motion";

type Props = {
  duration: number;
  onChangeDuration: (n: number) => void;
  started: boolean;
  timeLeft: number;
  onStart: () => void;
  onOpenProfile: () => void;
};

const DUO_GREEN = "#2DBA46";

export default function ArenaShell({
  duration,
  onChangeDuration,
  started,
  timeLeft,
  onStart,
  onOpenProfile,
}: Props) {
  const mins = Math.floor(timeLeft / 60);
  const secs = Math.max(0, Math.floor(timeLeft % 60));
  const timeStr = `${mins}:${secs.toString().padStart(2, "0")}`;

  return (
    <motion.header
      initial={{ y: -12, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="sticky top-0 z-20 bg-[#0b1020]/70 backdrop-blur supports-[backdrop-filter]:bg-[#0b1020]/40 border-b border-white/10"
    >
      <div className="max-w-6xl mx-auto p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="h-9 w-9 rounded-xl bg-[--duo]/20 border border-[--duo]/50 grid place-items-center shadow"
            style={{ ["--duo" as any]: DUO_GREEN }}
          >
            <span className="text-lg" aria-hidden>
              🟢
            </span>
          </div>
          <div className="font-[var(--font-unifra)] text-[color:var(--color-neon)] text-xl">
            LangQuest Arena
          </div>
          <div className="text-sm opacity-80">Timer</div>
          <select
            aria-label="Duration"
            value={duration}
            onChange={(e) => onChangeDuration(parseInt(e.target.value))}
            className="bg-transparent border border-white/10 rounded-lg px-2 py-1"
          >
            {[30, 60, 90, 120].map((v) => (
              <option key={v} value={v} className="bg-[#0e1328]">
                {v}s
              </option>
            ))}
          </select>
          <div className="text-sm tabular-nums">{timeStr}</div>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={onOpenProfile}
            className="px-3 py-1.5 rounded-lg bg-white/10"
            aria-label="Open profile"
          >
            Profile
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={onStart}
            className="rounded-xl px-3 py-2 bg-[--duo] text-black font-semibold shadow hover:brightness-95"
            style={{ ["--duo" as any]: DUO_GREEN }}
            aria-label={started ? "Restart Arena" : "Start Arena"}
          >
            {started ? "Restart" : "Start"}
          </motion.button>
        </div>
      </div>
    </motion.header>
  );
}
