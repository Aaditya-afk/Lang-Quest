"use client";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ScoreBreakdown } from "@/types/arena";

export default function ScoreCardModal({ open, onClose, breakdown, onSubmit }: { open: boolean; onClose: () => void; breakdown: ScoreBreakdown; onSubmit: () => void; }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} className="soft-panel neon-border rounded-2xl p-4 w-full max-w-md bg-[#0e1328] text-white">
            <div className="text-lg font-semibold mb-2">Score Breakdown</div>
            <ul className="text-sm space-y-1">
              <li>Base sentence total: {breakdown.sumSentenceScores}</li>
              <li>Time bonus: {breakdown.timeBonus}</li>
              <li>Hints penalty: -{breakdown.hintPenalty}</li>
              <li>Combo multiplier: x{breakdown.comboMultiplier.toFixed(2)}</li>
              <li className="font-semibold">Final score: {breakdown.finalScore}</li>
            </ul>
            <div className="flex justify-end gap-2 mt-3">
              <button className="px-3 py-1.5 rounded-lg bg-white/10" onClick={onClose}>Close</button>
              <button className="px-3 py-1.5 rounded-lg bg-[#2DBA46] text-black" onClick={onSubmit}>Submit</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
