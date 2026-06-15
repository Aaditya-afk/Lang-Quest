"use client";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";

type FeedItem = { id: string; text: string; score?: number };

export default function LiveFeed({ roomId, score, combo }: { roomId?: string; score: number; combo: number }) {
  const [items, setItems] = React.useState<FeedItem[]>([]);

  React.useEffect(() => {
    const id = crypto.randomUUID();
    setItems((arr) => [{ id, text: `Score ${score} • Combo x${combo}` }, ...arr].slice(0, 6));
  }, [score, combo]);

  return (
    <div className="soft-panel neon-border rounded-2xl p-3">
      <div className="text-sm opacity-80 mb-2">Live Feed {roomId ? `• ${roomId}` : ""}</div>
      <ul className="space-y-1" aria-live="polite" aria-relevant="additions" aria-label="Live events">
        <AnimatePresence initial={false}>
          {items.map((it) => (
            <motion.li key={it.id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-xs">
              {it.text}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
