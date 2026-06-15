"use client";
import React from "react";

export type SfxKind = "success" | "error" | "combo" | "power" | "tick";

type Ctx = { play: (k: SfxKind) => void };
const AudioCtx = React.createContext<Ctx>({ play: () => {} });

function createBeep(ctx: AudioContext, freq: number, durMs: number, volume: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.value = volume * 0.2;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + durMs / 1000);
}

export function AudioManager({ children, volume = 0.6 }: { children: React.ReactNode; volume?: number }) {
  const ctxRef = React.useRef<AudioContext | null>(null);
  React.useEffect(() => {
    if (typeof window !== "undefined" && !ctxRef.current) {
      const C = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (C) ctxRef.current = new C();
    }
  }, []);

  const play = React.useCallback((k: SfxKind) => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const t = k;
    if (t === "success") { createBeep(ctx, 880, 120, volume); createBeep(ctx, 1320, 120, volume); }
    else if (t === "error") { createBeep(ctx, 180, 160, volume); }
    else if (t === "combo") { createBeep(ctx, 660, 100, volume); }
    else if (t === "power") { createBeep(ctx, 520, 140, volume); }
    else if (t === "tick") { createBeep(ctx, 440, 60, volume * 0.8); }
  }, [volume]);

  return <AudioCtx.Provider value={{ play }}>{children}</AudioCtx.Provider>;
}

export function useAudio() { return React.useContext(AudioCtx); }
