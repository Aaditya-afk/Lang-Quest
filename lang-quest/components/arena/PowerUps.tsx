"use client";
import React from "react";
import NeonButton from "@/components/NeonButton";

export default function PowerUps({ onPower }: { onPower: (p: "hint" | "slow" | "cleanse") => void }) {
  return (
    <div className="flex gap-2 flex-wrap" role="toolbar" aria-label="Power ups">
      <NeonButton onClick={() => onPower("hint")} aria-label="Use hint">💡 Hint</NeonButton>
      <NeonButton intent="amber" onClick={() => onPower("slow")} aria-label="Slow time">🕒 Slow Time</NeonButton>
      <NeonButton intent="success" onClick={() => onPower("cleanse")} aria-label="Cleanse error">🧹 Cleanse</NeonButton>
    </div>
  );
}
