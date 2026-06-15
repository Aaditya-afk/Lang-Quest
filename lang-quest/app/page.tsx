"use client";

import Link from "next/link";
import { motion } from "framer-motion";

export default function Home() {
  return (
    <div className="min-h-dvh grid grid-rows-[auto_1fr_auto]">
      {/* Navbar */}
      <header className="nav-glass fixed inset-x-0 top-0 z-40">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 grid place-items-center rounded-lg bg-[rgba(34,211,238,.12)] border border-[rgba(255,255,255,.08)]">
              <span className="text-[color:var(--color-neon)]">⚡</span>
            </div>
            <span className="logo-glow font-[var(--font-orbitron)] text-lg tracking-wider">LangQuest</span>
          </Link>
          <nav className="hidden sm:flex items-center gap-6 text-sm">
            <Link className="neon-link" href="/">Dashboard</Link>
            <Link className="neon-link" href="/arena">Arena</Link>
            <Link className="neon-link" href="/lobby">Lobby</Link>
            <Link className="neon-link" href="/shadow">Shadow</Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="row-start-2 pt-20">
        <section className="relative mx-auto max-w-6xl px-6 py-16 sm:py-24 text-center">
          {/* animated background grid lines */}
          <div className="absolute inset-0 -z-10 opacity-40">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(110,231,255,.15),transparent_60%)]" />
            <div className="absolute inset-x-6 bottom-6 top-1/2 rounded-2xl border border-white/10" style={{ maskImage: "linear-gradient(to top, black, transparent)" }} />
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="font-[var(--font-orbitron)] text-5xl sm:text-7xl tracking-[.15em] text-transparent bg-clip-text bg-gradient-to-r from-[#6ee7ff] via-[#ff52e5] to-[#7c3aed] drop-shadow-[0_0_18px_rgba(110,231,255,.35)]"
          >
            LANGQUEST
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            className="mt-5 mx-auto max-w-3xl text-balance text-lg sm:text-xl opacity-85"
          >
            Enter the cyberpunk world of linguistic mastery. Challenge opponents, level up your skills,
            and become the ultimate <span className="text-[color:var(--color-neon)] font-semibold">language warrior</span>.
          </motion.p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link href="/lobby" className="btn-neon px-5 py-3">Enter Lobby</Link>
            <Link href="/arena" className="btn-neon px-5 py-3">Arena Mode</Link>
            <Link href="/shadow" className="btn-neon px-5 py-3">Shadow Mode</Link>
          </div>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-1 text-xs text-[color:var(--color-neon-green)] bg-[rgba(34,211,238,.08)]">
            <span className="inline-block w-2 h-2 rounded-full bg-[color:var(--color-success)] shadow-[0_0_10px_rgba(34,197,94,.8)]" />
            SYSTEM ONLINE
          </div>
        </section>

        {/* Feature Cards / Tiles */}
        <section className="mx-auto max-w-6xl px-6 pb-20">
          <h2 className="font-[var(--font-orbitron)] text-3xl sm:text-5xl tracking-widest text-center text-white/90 mb-8">
            SYSTEM <span className="text-[color:var(--color-neon)]">FEATURES</span>
          </h2>
          <p className="opacity-80 text-center max-w-3xl mx-auto mb-10">
            Advanced gaming modules designed for the ultimate linguistic experience. Each feature crafted to push your limits and unlock your potential.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { title: "Elite Rankings", desc: "Climb the leaderboards and prove your linguistic dominance in the cyber arena.", icon: "🏆" },
              { title: "Neural Boost", desc: "AI-powered learning algorithms adapt to your style and accelerate skill development.", icon: "⚡" },
              { title: "Squad Combat", desc: "Team up with fellow language warriors for multiplayer challenges and raids.", icon: "👥" },
            ].map((c) => (
              <motion.div
                key={c.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="card-neon p-6"
              >
                <div className="text-3xl mb-3">{c.icon}</div>
                <div className="font-[var(--font-exo2)] text-xl mb-2">{c.title}</div>
                <div className="opacity-80 text-sm leading-6">{c.desc}</div>
                <div className="mt-4 h-px w-full bg-gradient-to-r from-transparent via-white/15 to-transparent" />
              </motion.div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="row-start-3 py-6 text-center text-sm opacity-70 border-t border-white/10">
        &copy; {new Date().getFullYear()} LangQuest · Crafted with neon & syntax
      </footer>
    </div>
  );
}
