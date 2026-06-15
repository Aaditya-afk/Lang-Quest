"use client";

import React from "react";
import GlowCard from "@/components/GlowCard";
import NeonButton from "@/components/NeonButton";
import GameHUD from "@/components/GameHUD";
import Meter from "@/components/Meter";

export default function ShowcasePage() {
  return (
    <div className="grid gap-6">
      <GameHUD />

      <div className="grid md:grid-cols-3 gap-4">
        <GlowCard>
          <div className="text-sm opacity-80 mb-2">GlowCard</div>
          <div className="text-xs opacity-70">Soft panel with neon border and hover lift.</div>
        </GlowCard>
        <GlowCard>
          <div className="text-sm opacity-80 mb-2">Meter</div>
          <Meter value={0.3} label="Stable" />
          <div className="h-3"></div>
          <Meter value={0.8} label="Warning" />
        </GlowCard>
        <GlowCard>
          <div className="text-sm opacity-80 mb-2">Neon Buttons</div>
          <div className="flex gap-2 flex-wrap">
            <NeonButton>Primary</NeonButton>
            <NeonButton intent="amber">Amber</NeonButton>
            <NeonButton intent="danger">Danger</NeonButton>
            <NeonButton intent="success">Success</NeonButton>
          </div>
        </GlowCard>
      </div>

      <GlowCard>
        <div className="text-sm opacity-80 mb-2">Typography</div>
        <div className="font-[var(--font-unifra)] text-2xl text-[color:var(--color-neon)]">UnifrakturMaguntia Headline</div>
        <div className="opacity-70 text-sm">Inter for UI text. Crisp neon palette on midnight panels.</div>
      </GlowCard>
    </div>
  );
}
