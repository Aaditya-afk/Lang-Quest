"use client";

import { notFound } from "next/navigation";
import GrammarLock from "@/components/GrammarLock";
import { getRoomById } from "@/lib/content/rooms";
import { use, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useSocket } from "@/providers/SocketProvider";
import type { S2CEvent } from "@/types/ws";

export default function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const room = getRoomById(id);
  const { status, connect, join, sendReliable, addListener, removeListener, name, setName } = useSocket();
  const [note, setNote] = useState("");
  const [events, setEvents] = useState<{ ts: number; e: S2CEvent }[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [muted, setMuted] = useState<boolean>(true);
  const [theme, setTheme] = useState<"castle" | "forest" | "crypt">("castle");
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  if (!room) return notFound();

  const MAX_BYTES = 4096;
  const payloadBytes = useMemo(() => {
    try {
      const json = JSON.stringify({ note, room: room.id });
      return new TextEncoder().encode(json).length;
    } catch {
      return Infinity;
    }
  }, [note, room.id]);
  const byteColor = payloadBytes > MAX_BYTES
    ? "text-rose-400"
    : payloadBytes >= Math.floor(MAX_BYTES * 0.75)
    ? "text-amber-300"
    : "text-white";

  useEffect(() => {
    if (status === "disconnected") connect();
  }, [status, connect]);

  useEffect(() => {
    if (status === "connected") join(room.id, name ?? undefined);
  }, [status, room.id, name, join]);

  // auto-clear send error after 4s
  useEffect(() => {
    if (!sendError) return;
    const id = window.setTimeout(() => setSendError(null), 4000);
    return () => window.clearTimeout(id);
  }, [sendError]);

  // subscribe to socket messages and keep a small rolling log (with timestamps)
  useEffect(() => {
    const handler = (msg: S2CEvent) => {
      // include only relevant room-level events or control messages
      if (msg?.type === "event" || msg?.type === "joined" || msg?.type === "left" || msg?.type === "hello" || msg?.type === "error") {
        setEvents((prev) => {
          const next = [...prev, { ts: Date.now(), e: msg }];
          if (next.length > 20) next.shift();
          return next;
        });
      }
    };
    addListener(handler);
    return () => removeListener(handler);
  }, [addListener, removeListener]);

  // confetti burst on new events (dependency-free DOM particles)
  useEffect(() => {
    if (!events.length || reducedMotion) return;
    const el = listRef.current;
    if (!el) return;
    const last = events[events.length - 1];
    // light-rate limit: only celebrate user-visible events
    const t = (last?.e as any)?.type;
    if (!el || !(t === "event" || t === "joined" || t === "left")) return;
    try {
      const rect = el.getBoundingClientRect();
      const originX = (rect.left + rect.width * 0.5) / window.innerWidth;
      const originY = (rect.top + 40) / window.innerHeight; // near top of list
      const count = 22;
      const colors = ["#a7f3d0", "#93c5fd", "#fca5a5", "#fde68a", "#c4b5fd", "#fcd34d"];
      for (let i = 0; i < count; i++) {
        const p = document.createElement("span");
        const size = 4 + Math.random() * 6;
        const angle = (Math.random() * 60 - 30) * (Math.PI / 180);
        const speed = 8 + Math.random() * 16;
        const vx = Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1);
        const vy = -Math.abs(Math.sin(angle) * speed) - 8; // initial upward impulse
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
        const dy = vy * (duration / 1000) + 0.5 * 900 * Math.pow(duration / 1000, 2) * 0.6; // gravity-ish
        const rot = (Math.random() * 720 - 360);
        const keyframes = [
          { transform: `translate(0px, 0px) rotate(0deg)`, opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 0 }
        ];
        const anim = (p as any).animate?.(keyframes, { duration, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" });
        if (anim && typeof anim.finished === "object" && "then" in anim.finished) {
          (anim.finished as Promise<any>).finally(() => p.remove());
        } else {
          // fallback cleanup
          setTimeout(() => p.remove(), duration + 50);
        }
      }
    } catch {}
  }, [events, reducedMotion]);

  // subtle sound cues on new events (Web Audio API, no external assets)
  useEffect(() => {
    if (!events.length || muted) return;
    const last = events[events.length - 1];
    const type: string = (last?.e as any)?.type ?? "?";
    const payload: any = (last?.e && ("payload" in (last.e as any) ? (last.e as any).payload : last.e)) as any;
    // Play only for visible user events
    if (!(type === "event" || type === "joined" || type === "left")) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      const now = ctx.currentTime;
      // choose frequency by type
      const base = type === "joined" ? 660 : type === "left" ? 330 : 520;
      o.frequency.setValueAtTime(base, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.2);
      // cleanup
      o.onended = () => { try { g.disconnect(); o.disconnect(); ctx.close(); } catch {} };
    } catch {}
  }, [events, muted]);

  // auto-scroll events list to bottom when new items arrive
  useEffect(() => {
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
  useEffect(() => {
    try {
      const m = window.localStorage.getItem("lq_muted");
      if (m != null) setMuted(m === "1");
      const t = window.localStorage.getItem("lq_theme");
      if (t === "castle" || t === "forest" || t === "crypt") setTheme(t);
    } catch {}
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem("lq_muted", muted ? "1" : "0"); } catch {}
  }, [muted]);
  useEffect(() => {
    try { window.localStorage.setItem("lq_theme", theme); } catch {}
  }, [theme]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(!!mq.matches);
    apply();
    try {
      mq.addEventListener?.("change", apply);
      return () => mq.removeEventListener?.("change", apply);
    } catch {
      // Safari fallback
      mq.addListener?.(apply as any);
      return () => mq.removeListener?.(apply as any);
    }
  }, []);

  const connected = status === "connected";
  const statusDot = connected ? "bg-emerald-500" : "bg-rose-500";
  const bgClass = useMemo(() => {
    switch (theme) {
      case "forest":
        return "bg-gradient-to-b from-emerald-950 via-zinc-900 to-emerald-950";
      case "crypt":
        return "bg-gradient-to-b from-zinc-950 via-slate-950 to-purple-950";
      default:
        return "bg-gradient-to-b from-zinc-950 via-[#0b0b10] to-zinc-950"; // castle
    }
  }, [theme]);
  const hudGlow = useMemo(() => {
    switch (theme) {
      case "forest":
        return "bg-gradient-to-r from-emerald-500/10 via-emerald-700/10 to-lime-500/10";
      case "crypt":
        return "bg-gradient-to-r from-fuchsia-500/10 via-purple-700/10 to-indigo-500/10";
      default:
        return "bg-gradient-to-r from-emerald-500/10 via-zinc-700/10 to-sky-500/10";
    }
  }, [theme]);

  return (
    <main className={`min-h-dvh w-full flex flex-col items-center gap-6 p-4 sm:p-6 md:p-8 ${bgClass} text-zinc-100`}>
      {/* HUD Bar (fixed) */}
      <div className="fixed top-2 inset-x-0 z-40 flex justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 26 }}
          className="w-full max-w-4xl relative"
        >
          <div className={`absolute inset-0 rounded-xl blur-md ${hudGlow}`} aria-hidden />
          <div className="relative rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className={`${statusDot} h-2.5 w-2.5 rounded-full shadow`} role="img" aria-label={connected ? "Connected" : "Disconnected"} />
              <span className="text-sm uppercase tracking-wide opacity-80" role="status" aria-live="polite">
                {connected ? "Connected" : "Disconnected"}
              </span>
              <span className="hidden sm:inline text-xs opacity-50">•</span>
              <span className="text-xs opacity-70">Room: {room.id}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <input
                  maxLength={32}
                  placeholder="Nickname"
                  value={name ?? ""}
                  onChange={(e) => setName(e.target.value)}
                  className="px-3 py-1.5 rounded bg-zinc-800/70 border border-zinc-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-transparent transition shadow-inner min-w-[160px]"
                />
                <span className="text-xs opacity-60">Max 32 characters</span>
              </div>
              <div className={`text-xs tabular-nums ${byteColor}`}>{payloadBytes}/{MAX_BYTES} bytes</div>
              <button
                onClick={() => setMuted((m) => !m)}
                className="ml-1 text-xs px-2 py-1 rounded border border-zinc-700 bg-zinc-800/70 hover:bg-zinc-800 transition"
                title={muted ? "Unmute sound" : "Mute sound"}
                aria-label={muted ? "Unmute sound" : "Mute sound"}
                aria-pressed={!muted}
              >
                {muted ? "🔇" : "🔊"}
              </button>
              <div className="ml-2 flex items-center gap-1">
                <span className="text-xs opacity-60 hidden sm:inline">Theme</span>
                <div className="flex overflow-hidden rounded border border-zinc-700">
                  {(["castle","forest","crypt"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setTheme(t)}
                      className={`px-2 py-1 text-xs ${theme===t ? "bg-zinc-700/60" : "bg-zinc-800/40 hover:bg-zinc-800/60"}`}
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
        </motion.div>
      </div>

      <div className="pt-16 w-full max-w-4xl grid gap-4 md:gap-6 text-left">
        <div className="grid gap-2">
          <h1 className="text-3xl md:text-4xl font-semibold">
            <span className="mr-2">🏰</span> LangQuest Lobby
          </h1>
          <div className="opacity-75 text-sm">NPC: {room.scene.npc.name}</div>
          <p className="opacity-80 text-sm">{room.scene.setting}</p>
        </div>

      <div className="w-full max-w-3xl grid gap-4">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <h2 className="text-lg font-medium mb-2">Dialog Examples</h2>
          <ul className="grid gap-2">
            {room.dialogs.map((d) => (
              <li key={d.id} className="rounded border p-3">
                <div className="text-sm opacity-70">NPC: {d.npc_prompt}</div>
                <div className="mt-1 grid gap-1">
                  {d.examples.map((ex, i) => (
                    <div key={i} className="text-sm">
                      <span className="font-mono">{ex.target}</span>
                      {ex.hint ? <span className="opacity-60"> — {ex.hint}</span> : null}
                    </div>
                  ))}
                </div>
                {d.explain ? (
                  <div className="mt-2 text-xs opacity-70">{d.explain}</div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 grid gap-3">
          <GrammarLock grammar={room.cfg_cnf} />
          <div className="flex gap-2 items-center mb-2">
            <input
              className="px-3 py-2 rounded border"
              placeholder="Your nickname"
              value={name ?? ""}
              onChange={(e) => setName(e.target.value)}
            />
            <span className="text-xs opacity-70">Shown on join and messages</span>
          </div>
          <div className="flex gap-2 items-center">
            <input
              className="flex-1 px-3 py-2 rounded border"
              placeholder="Broadcast a note to this room"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className={`text-xs min-w-[120px] text-right ${byteColor}`}>
              {payloadBytes}/{MAX_BYTES} bytes
            </div>
            <motion.button
              title={payloadBytes > MAX_BYTES ? "Message too large" : undefined}
              whileHover={{ scale: (!sending && note.trim() && payloadBytes <= MAX_BYTES) ? 1.03 : 1 }}
              whileTap={{ scale: (!sending && note.trim() && payloadBytes <= MAX_BYTES) ? 0.98 : 1 }}
              className="px-3 py-2 rounded border border-zinc-700 bg-sky-700/60 hover:bg-sky-600/60 disabled:bg-zinc-800/60 disabled:border-zinc-800 disabled:text-zinc-500 transition"
              disabled={sending || !note.trim() || payloadBytes > MAX_BYTES}
              onClick={async () => {
                setSendError(null);
                // Demo fallback: if disconnected, still append local event so UX can be previewed
                const fallback = !connected;
                setSending(true);
                try {
                  if (payloadBytes > MAX_BYTES) throw new Error(`Message too large • max ${MAX_BYTES} bytes`);
                  if (fallback) {
                    setEvents((prev) => [...prev, { ts: Date.now(), e: { type: "event", payload: { from: name || "you", note } } as any }]);
                  } else {
                    await sendReliable({ type: "broadcast", payload: { note, room: room.id } }, { timeoutMs: 4000, maxRetries: 2 });
                  }
                  setNote("");
                } catch (e: any) {
                  setSendError(e?.message || "Failed to deliver");
                } finally {
                  setSending(false);
                }
              }}
            >
              {sending ? "Sending…" : "Broadcast"}
            </motion.button>
          </div>
          {payloadBytes > MAX_BYTES ? (
            <div className="text-xs text-red-600">Message too large. Try shortening your note.</div>
          ) : null}
          {sendError ? <div className="text-xs text-red-600">{sendError}</div> : null}
          <div className="mt-2">
            <div className="text-sm font-medium mb-1">Live Events</div>
            <div className="relative">
              <div className="absolute inset-0 rounded-lg pointer-events-none shadow-[0_0_30px_rgba(56,189,248,0.07)]" aria-hidden />
              <ul ref={listRef} className="text-xs grid gap-1.5 max-h-72 overflow-auto pr-1" aria-live="polite" aria-relevant="additions" aria-label="Live events">
                <AnimatePresence initial={false}>
                  {events.map((ev, i) => {
                    const { ts, e } = ev;
                    const type: string = (e as any)?.type ?? "?";
                    const payload: any = ("payload" in (e as any) ? (e as any).payload : e) as any;
                    const icon = type === "joined" ? "🟢" : type === "left" ? "🔴" : type === "event" ? (payload?.note ? "💬" : "📢") : type === "error" ? "⚠️" : type === "ack" ? "✅" : "🛈";
                    const time = new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                    let line: string | null = null;
                    if (type === "event" && payload && typeof payload === "object") {
                      if (payload.system === "joined" && (payload.name || payload.user)) {
                        line = `${payload.name || payload.user} joined` + (payload.room ? ` ${payload.room}` : "");
                      } else if (payload.system === "left" && (payload.name || payload.user)) {
                        line = `${payload.name || payload.user} left` + (payload.room ? ` ${payload.room}` : "");
                      } else if (payload.note) {
                        line = `${payload.from || payload.user || "someone"}: ${payload.note}`;
                      }
                    }
                    return (
                      <motion.li
                        key={i}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="opacity-90 flex items-start gap-2"
                      >
                        {/* Confetti placeholder on new event */}
                        <motion.span
                          initial={{ scale: 0, rotate: -30, opacity: 0 }}
                          animate={{ scale: 1, rotate: 0, opacity: 1 }}
                          className="inline-block"
                        >
                          ✨
                        </motion.span>
                        <span className="text-xs opacity-60 font-mono min-w-[64px] text-right">{time}</span>
                        <span className={`inline-block px-2 py-0.5 rounded border font-mono ${
                          type === "event" ? "bg-sky-600/15 text-sky-300 border-sky-600/30" :
                          type === "joined" ? "bg-emerald-600/15 text-emerald-300 border-emerald-600/30" :
                          type === "left" ? "bg-rose-600/15 text-rose-300 border-rose-600/30" :
                          type === "error" ? "bg-rose-700/20 text-rose-300 border-rose-700/40" :
                          type === "ack" ? "bg-amber-600/15 text-amber-300 border-amber-600/30" :
                          "bg-zinc-600/15 text-zinc-300 border-zinc-600/30"
                        }`}>{icon} {type}</span>
                        {line ? (
                          <span className="whitespace-pre-wrap break-words">{line}</span>
                        ) : (
                          <pre className="whitespace-pre-wrap break-words font-mono">{typeof window !== "undefined" ? JSON.stringify(payload, null, 0) : ""}</pre>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
                {events.length === 0 ? (
                  <li className="text-xs opacity-60">No events yet. Try sending a message.</li>
                ) : null}
              </ul>
            </div>
          </div>
        </section>
      </div>
      </div>
    </main>
  );
}
