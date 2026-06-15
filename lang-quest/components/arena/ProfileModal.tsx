"use client";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} className="soft-panel neon-border rounded-2xl p-4 w-full max-w-md bg-[#0e1328] text-white">
            <div className="text-lg font-semibold mb-2">Player Profile</div>
            <div className="text-sm opacity-80">Stats and achievements coming soon.</div>
            <div className="flex justify-end mt-3">
              <button className="px-3 py-1.5 rounded-lg bg-white/10" onClick={onClose}>Close</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
