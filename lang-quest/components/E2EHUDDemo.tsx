"use client";

import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

// Game-style E2E HUD Demo for LangQuest
// - Standalone mock component demonstrating the checklist behaviors
// - Tailwind + Framer Motion used for polish
// - Swap into any page to preview: <E2EHUDDemo />

const MAX_BYTES = 4096;

function bytesForNote(note: string, room: string) {
  try {
    const json = JSON.stringify({ note, room });
    return new TextEncoder().encode(json).length;
  } catch {
    return Infinity;
  }
}

function classNames(...s: Array<string | false | undefined>) {
  return s.filter(Boolean).join(" ");
}

export default function E2EHUDDemo() {
  // Mock connection state
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState("lobby");
  const [nickname, setNickname] = useState("");

  // Broadcast
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [events, setEvents] = useState<{ id: string; ts: number; line: string }[]>([]);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [muted, setMuted] = useState<boolean>(true);
  const [theme, setTheme] = useState<"castle" | "forest" | "crypt">("castle");
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  // Rate limit simulation
  const [sendTimes, setSendTimes] = useState<number[]>([]);
  const [joinTimes, setJoinTimes] = useState<number[]>([]);
  const [retryAfter, setRetryAfter] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ text: string; level: "info" | "error" } | null>(null);

  const payloadBytes = useMemo(() => bytesForNote(note, room), [note, room]);
  const byteColor = payloadBytes > MAX_BYTES ? "text-red-400" : payloadBytes >= Math.floor(MAX_BYTES * 0.75) ? "text-amber-400" : "text-zinc-400";

  // Auto-clear banners after 4s
  React.useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 4000);
    return () => window.clearTimeout(t);
  }, [banner]);

  // Count down retryAfter when set
  React.useEffect(() => {
    if (retryAfter == null) return;
    if (retryAfter <= 0) { setRetryAfter(null); return; }
    const t = window.setTimeout(() => setRetryAfter((s) => (s == null ? null : Math.max(0, s - 1))), 1000);
    return () => window.clearTimeout(t);
  }, [retryAfter]);

  // Confetti burst on new events (dependency-free DOM particles)
  React.useEffect(() => {
    if (!events.length || reducedMotion) return;
    const el = listRef.current;
    if (!el) return;
    const last = events[events.length - 1];
    if (!last) return;
    try {
      const rect = el.getBoundingClientRect();
      const originX = (rect.left + rect.width * 0.5) / window.innerWidth;
      const originY = (rect.top + 40) / window.innerHeight;
      const count = 20;
      const colors = ["#a7f3d0", "#93c5fd", "#fca5a5", "#fde68a", "#c4b5fd", "#fcd34d"];
      for (let i = 0; i < count; i++) {
        const p = document.createElement("span");
        const size = 4 + Math.random() * 6;
        const angle = (Math.random() * 60 - 30) * (Math.PI / 180);
        const speed = 8 + Math.random() * 16;
        const vx = Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1);
        const vy = -Math.abs(Math.sin(angle) * speed) - 8;
        const x0 = originX * window.innerWidth;
        const y0 = originY * window.innerHeight;
        p.style.position = "fixed";
        p.style.left = `${x0}px`;
        p.style.top = `${y0}px`;
        p.style.width = `${size}px`;
        p.style.height = `${size}px`;
        p.style.background = colors[Math.floor(Math.random() * colors.length)];
        p.style.borderRadius = Math.random() < 0.4 ? "2px" : "50%";
        p.style.zIndex = "9999";
        p.style.pointerEvents = "none";
        document.body.appendChild(p);

        const duration = 900 + Math.random() * 500;
        const dx = vx * (duration / 1000);
        const dy = vy * (duration / 1000) + 0.5 * 900 * Math.pow(duration / 1000, 2) * 0.6;
        const rot = (Math.random() * 720 - 360);
        const keyframes = [
          { transform: `translate(0px, 0px) rotate(0deg)`, opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 0 }
        ];
        const anim = (p as any).animate?.(keyframes, { duration, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" });
        if (anim && typeof anim.finished === "object" && "then" in anim.finished) {
          (anim.finished as Promise<any>).finally(() => p.remove());
        } else {
          setTimeout(() => p.remove(), duration + 50);
        }
      }
    } catch {}
  }, [events, reducedMotion]);

  // Subtle sound cues on new events (joined/left/message) with Web Audio
  React.useEffect(() => {
    if (!events.length || muted) return;
    const last = events[events.length - 1];
    if (!last) return;
    try {
      const line = last.line.toLowerCase();
      const type = line.includes(" joined ") ? "joined" : line.includes(" left ") ? "left" : "event";
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      const now = ctx.currentTime;
      const base = type === "joined" ? 660 : type === "left" ? 330 : 520;
      o.frequency.setValueAtTime(base, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.2);
      o.onended = () => { try { g.disconnect(); o.disconnect(); ctx.close(); } catch {} };
    } catch {}
  }, [events, muted]);

  // Auto-scroll events list to bottom
  React.useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    try {
      const behavior = reducedMotion ? ("auto" as const) : ("smooth" as const);
      el.scrollTo({ top: el.scrollHeight, behavior });
    } catch {
      el.scrollTop = el.scrollHeight;
    }
  }, [events, reducedMotion]);

  // Persist theme and mute; initialize from localStorage
  React.useEffect(() => {
    try {
      const m = window.localStorage.getItem("lq_muted");
      if (m != null) setMuted(m === "1");
      const t = window.localStorage.getItem("lq_theme");
      if (t === "castle" || t === "forest" || t === "crypt") setTheme(t);
    } catch {}
  }, []);
  React.useEffect(() => {
    try { window.localStorage.setItem("lq_muted", muted ? "1" : "0"); } catch {}
  }, [muted]);
  React.useEffect(() => {
    try { window.localStorage.setItem("lq_theme", theme); } catch {}
  }, [theme]);

  // Respect prefers-reduced-motion
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(!!mq.matches);
    apply();
    try {
      mq.addEventListener?.("change", apply);
      return () => mq.removeEventListener?.("change", apply);
    } catch {
      mq.addListener?.(apply as any);
      return () => mq.removeListener?.(apply as any);
    }
  }, []);

  function pushEvent(line: string) {
    setEvents((prev) => {
      const next = [...prev, { id: crypto.randomUUID(), ts: Date.now(), line }];
      if (next.length > 50) next.shift();
      return next;
    });
  }

  function simulateJoin() {
    // Rate limit joins: 5/min
    const now = Date.now();
    const pruned = joinTimes.filter((t) => now - t < 60000);
    if (pruned.length >= 5) {
      const oldest = pruned[0];
      const retry = Math.ceil((60000 - (now - oldest)) / 1000);
      setRetryAfter(retry);
      setBanner({ text: `⚠️ Rate limited: join • retry in ${retry}s`, level: "error" });
      return;
    }
    setJoinTimes([...pruned, now]);
    setConnected(true);
    pushEvent(`${nickname || "someone"} joined ${room}`);
  }

  function simulateDisconnect() {
    setConnected(false);
    pushEvent(`${nickname || "someone"} left ${room}`);
  }

  async function simulateSend() {
    // Rate limit sends: 20/10s
    const now = Date.now();
    const pruned = sendTimes.filter((t) => now - t < 10000);
    if (pruned.length >= 20) {
      const oldest = pruned[0];
      const retry = Math.ceil((10000 - (now - oldest)) / 1000);
      setRetryAfter(retry);
      setBanner({ text: `⚠️ Rate limited: broadcast • retry in ${retry}s`, level: "error" });
      return;
    }
    if (payloadBytes > MAX_BYTES) return;
    setSendTimes([...pruned, now]);
    setSending(true);
    await new Promise((r) => setTimeout(r, 400));
    pushEvent(`${nickname || "you"}: ${note}`);
    setNote("");
    setSending(false);
  }

  function simulateAuthRefresh() {
    setBanner({ text: "🔄 Auth refreshed. Reconnecting…", level: "info" });
    // Also flash disconnected -> connected
    setConnected(false);
    setTimeout(() => setConnected(true), 500);
  }

  const statusDot = connected ? "bg-emerald-500" : "bg-rose-500";
  const canSend = connected && !!note.trim() && payloadBytes <= MAX_BYTES;

  const bgClass = useMemo(() => {
    switch (theme) {
      case "forest":
        return "bg-gradient-to-b from-emerald-950 via-zinc-900 to-emerald-950";
      case "crypt":
        return "bg-gradient-to-b from-zinc-950 via-slate-950 to-purple-950";
      default:
        return "bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950"; // castle
    }
  }, [theme]);
  const hudGlow = useMemo(() => {
    switch (theme) {
      case "forest":
        return "bg-gradient-to-r from-emerald-500/10 via-emerald-700/10 to-lime-500/10";
      case "crypt":
        return "bg-gradient-to-r from-fuchsia-500/10 via-purple-700/10 to-indigo-500/10";
      default:
        return "bg-zinc-800/40";
    }
  }, [theme]);

  return (
    <div className={classNames("min-h-dvh w-full flex flex-col items-center gap-6 p-4 sm:p-6 md:p-8 text-zinc-100", bgClass)}>
      {/* Top HUD bar */}
      <div className="w-full max-w-4xl">
        <div className="relative">
          <div className={classNames("absolute inset-0 rounded-xl blur-md", hudGlow)} aria-hidden />
          <div className="relative rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className={classNames("h-2.5 w-2.5 rounded-full shadow", statusDot)} role="img" aria-label={connected ? "Connected" : "Disconnected"} />
              <span className="text-sm uppercase tracking-wide opacity-80" role="status" aria-live="polite">{connected ? "Connected" : "Disconnected"}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                maxLength={32}
                placeholder="Nickname"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="px-3 py-1.5 rounded bg-zinc-800/70 border border-zinc-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-transparent transition shadow-inner"
              />
              <span className="text-xs opacity-60">Max 32 characters</span>
              <button
                onClick={() => setMuted((m) => !m)}
                className="ml-1 text-xs px-2 py-1 rounded border border-zinc-700 bg-zinc-800/70 hover:bg-zinc-800 transition"
                title={muted ? "Unmute sound" : "Mute sound"}
                aria-label={muted ? "Unmute sound" : "Mute sound"}
                aria-pressed={!muted}
              >
                {muted ? "🔇" : "🔊"}
              </button>
              <div className="ml-2 hidden sm:flex items-center gap-1">
                <span className="text-xs opacity-60">Theme</span>
                <div className="flex overflow-hidden rounded border border-zinc-700">
                  {(["castle","forest","crypt"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setTheme(t)}
                      className={classNames("px-2 py-1 text-xs", theme===t ? "bg-zinc-700/60" : "bg-zinc-800/40 hover:bg-zinc-800/60")}
                      title={`${t} theme`}
                      aria-label={`${t} theme`}
                      aria-pressed={theme===t}
                    >
                      {t === "castle" ? "🏰" : t === "forest" ? "🌲" : "🪦"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Banners */}
      <AnimatePresence>
        {banner && (
          <motion.div
            key="banner"
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="pointer-events-auto fixed top-3 inset-x-0 z-50 flex justify-center"
          >
            <div
              className={classNames(
                "rounded-md px-3 py-2 text-sm shadow-lg backdrop-blur border",
                banner.level === "error"
                  ? "bg-rose-600/90 border-rose-400/50 text-white"
                  : "bg-emerald-600/90 border-emerald-400/50 text-white"
              )}
              role="status"
              aria-live={banner.level === "error" ? "assertive" : "polite"}
            >
              {banner.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main panels */}
      <div className="w-full max-w-4xl grid gap-4 md:gap-6">
        {/* Controls panel */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5">
          <div className="grid gap-3 sm:gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
              <label className="text-sm opacity-70">Room</label>
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value.slice(0, 64))}
                className="px-3 py-2 rounded bg-zinc-800/70 border border-zinc-700 focus:outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-transparent transition shadow-inner flex-1"
              />
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={simulateJoin}
                className="px-3 py-2 rounded border border-zinc-700 bg-zinc-800/80 hover:bg-zinc-800 active:scale-95 transition"
              >
                Join
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={simulateDisconnect}
                className="px-3 py-2 rounded border border-zinc-700 bg-zinc-800/80 hover:bg-zinc-800 active:scale-95 transition"
              >
                Leave
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={simulateAuthRefresh}
                className="px-3 py-2 rounded border border-emerald-700 bg-emerald-800/70 hover:bg-emerald-700/80 active:scale-95 transition text-emerald-50"
              >
                Simulate Auth Refresh
              </motion.button>
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3">
              <input
                placeholder="Broadcast a note to this room"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="px-3 py-2 rounded bg-zinc-800/70 border border-zinc-700 focus:outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-transparent transition shadow-inner flex-1"
              />
              <div className={classNames("text-xs tabular-nums min-w-[140px] text-right", byteColor)}>
                {payloadBytes}/{MAX_BYTES} bytes
              </div>
              <motion.button
                title={payloadBytes > MAX_BYTES ? "Message too large" : undefined}
                whileHover={{ scale: canSend ? 1.03 : 1 }}
                whileTap={{ scale: canSend ? 0.98 : 1 }}
                disabled={!canSend || sending}
                onClick={simulateSend}
                className={classNames(
                  "px-3 py-2 rounded border transition",
                  canSend ? "border-zinc-700 bg-sky-700/60 hover:bg-sky-600/60 text-white" : "border-zinc-800 bg-zinc-800/60 text-zinc-500 cursor-not-allowed"
                )}
              >
                {sending ? "Sending…" : "Broadcast"}
              </motion.button>
            </div>
            {payloadBytes > MAX_BYTES ? (
              <div className="text-xs text-rose-400">Message too large. Try shortening your note.</div>
            ) : null}
            {retryAfter != null ? (
              <div className="text-xs text-amber-400">Retry available in {retryAfter}s</div>
            ) : null}
          </div>
        </div>

        {/* Live Events panel */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5">
          <div className="text-sm font-medium opacity-80 mb-3">Live Events</div>
          <div className="relative">
            <div className="absolute inset-0 rounded-lg pointer-events-none shadow-[0_0_30px_rgba(56,189,248,0.07)]" aria-hidden />
            <ul ref={listRef} className="max-h-80 overflow-auto grid gap-1.5 pr-1" aria-live="polite" aria-relevant="additions" aria-label="Live events">
              {events.map((ev) => (
                <li key={ev.id} className="text-xs opacity-90 flex items-start gap-2">
                  <span className="text-[10px] opacity-50 font-mono min-w-[64px] text-right">{new Date(ev.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                  <span className="inline-block px-2 py-0.5 rounded border border-zinc-700 bg-zinc-800/60">💬 event</span>
                  <span className="whitespace-pre-wrap break-words">{ev.line}</span>
                </li>
              ))}
              {events.length === 0 ? (
                <li className="text-xs opacity-60">No events yet. Try joining and broadcasting.</li>
              ) : null}
            </ul>
          </div>
        </div>

        {/* .env documentation */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5">
          <div className="text-sm font-semibold mb-2">Environment variables</div>
          <div className="grid gap-3 text-xs">
            <div>
              <div className="opacity-70 mb-1">Frontend</div>
              <pre className="rounded bg-zinc-950/70 border border-zinc-800 p-3 overflow-auto">
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_WS_URL=ws://127.0.0.1:8000
              </pre>
            </div>
            <div>
              <div className="opacity-70 mb-1">Backend</div>
              <pre className="rounded bg-zinc-950/70 border border-zinc-800 p-3 overflow-auto">
JWT_SECRET=change_me_for_dev
ALLOW_ANON_WS=0
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
