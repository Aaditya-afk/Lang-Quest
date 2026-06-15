"use client";

import React from "react";
import NeonButton from "./NeonButton";
import Meter from "./Meter";

export default function GameHUD() {
  const [muted, setMuted] = React.useState<boolean>(() => {
    try { return window.localStorage.getItem("lq_muted") === "1"; } catch { return true; }
  });
  React.useEffect(() => { try { window.localStorage.setItem("lq_muted", muted ? "1" : "0"); } catch {} }, [muted]);

  return (
    <div className="soft-panel neon-border rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <div className="flex items-center gap-3">
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow" aria-hidden />
        <div>
          <div className="font-[var(--font-unifra)] text-lg text-[color:var(--color-neon)]">Arcane HUD</div>
          <div className="text-xs opacity-70">Cohesive Neon Game Shell</div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="min-w-[160px]">
          <Meter value={0.38} label="Bytes" ariaLabel="Byte usage" />
        </div>
        <NeonButton aria-label={muted ? "Unmute sound" : "Mute sound"} aria-pressed={!muted} onClick={() => setMuted(m => !m)}>
          {muted ? "🔇 Mute" : "🔊 Sound"}
        </NeonButton>
      </div>
    </div>
  );
}
