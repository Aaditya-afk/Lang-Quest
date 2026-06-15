"use client";

import React from "react";
import { Inter, UnifrakturMaguntia } from "next/font/google";
import "../globals.css";
import { motion } from "framer-motion";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const unifra = UnifrakturMaguntia({ subsets: ["latin"], weight: "400", variable: "--font-unifra" });

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`bg-arcane min-h-dvh text-zinc-100 ${inter.variable} ${unifra.variable}`}>
      <motion.header
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="sticky top-0 z-40"
        aria-label="Game Heads-Up Display"
      >
        <div className="max-w-6xl mx-auto px-4 pt-4">
          <div className="soft-panel rounded-2xl neon-border px-4 py-3 flex items-center justify-between">
            <div className="flex items-baseline gap-3">
              <span className="font-[var(--font-unifra)] text-2xl text-[color:var(--color-neon)] drop-shadow-[0_0_12px_rgba(110,231,255,0.6)]">LangQuest</span>
              <span className="text-xs opacity-70">Arcane‑Neon</span>
            </div>
            <div className="text-xs opacity-70">60fps • Smooth</div>
          </div>
        </div>
      </motion.header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        {children}
      </main>
      <footer className="max-w-6xl mx-auto px-4 pb-8 opacity-50 text-xs">
        <div className="mt-6">© {new Date().getFullYear()} LangQuest</div>
      </footer>
    </div>
  );
}
