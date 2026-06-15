"use client";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useASR } from "./hooks/useASR";

function lev(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export default function ShadowRound({ open, onClose, onReward, phrase = "she wants water" }: { open: boolean; onClose: () => void; onReward: (bonusScore: number, comboBoost: number) => void; phrase?: string }) {
  const { supported, listening, transcript, error, start, stop } = useASR();
  React.useEffect(() => { if (open && supported) start(); return () => { if (listening) stop(); }; }, [open, supported, start, stop, listening]);

  React.useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      // evaluate
      const target = phrase.split(/\s+/);
      const said = transcript.split(/\s+/).filter(Boolean);
      let matched = 0;
      for (let i = 0; i < Math.min(target.length, said.length); i++) {
        if (lev(target[i], said[i]) <= 2) matched++;
      }
      const acc = matched / target.length;
      if (acc >= 0.6) onReward(300, 2); // big score bonus and combo boost
      onClose();
    }, 15000);
    return () => clearTimeout(t);
  }, [open, transcript, onClose, onReward, phrase]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="soft-panel neon-border rounded-2xl p-6 max-w-md w-full text-center" initial={{ scale: 0.95 }} animate={{ scale: 1 }}>
            <div className="font-[var(--font-unifra)] text-xl text-[color:var(--color-neon)] mb-2">Shadow Round</div>
            <div className="text-sm opacity-80 mb-3">Repeat the phrase accurately for bonus!</div>
            <div className="text-sm mb-2">Target: <span className="opacity-90">{phrase}</span></div>
            <div className={`mx-auto mt-3 h-20 w-20 rounded-full ${listening ? "shadow-[0_0_0_3px_rgba(110,231,255,0.5)]" : ""}`} style={{ boxShadow: listening ? "0 0 0 6px rgba(110,231,255,0.25), 0 0 24px rgba(110,231,255,0.4)" : undefined }} />
            <div className="text-xs opacity-70 mt-3 min-h-[2rem]">{transcript || (supported ? "Listening…" : error || "ASR not supported")}</div>
            <button className="mt-4 soft-panel neon-border rounded-2xl px-3 py-2" onClick={onClose} aria-label="Close shadow round">Close</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
