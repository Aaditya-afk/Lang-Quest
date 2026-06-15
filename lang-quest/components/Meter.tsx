"use client";

import React from "react";

export type MeterProps = {
  value: number; // 0..1
  label?: string;
  ariaLabel?: string;
  thresholds?: { warn: number; danger: number };
};

export default function Meter({ value, label, ariaLabel, thresholds = { warn: 0.75, danger: 1.0 } }: MeterProps) {
  const clamped = Math.max(0, Math.min(1, value));
  const color = clamped >= thresholds.danger ? "bg-[color:var(--color-danger)]" : clamped >= thresholds.warn ? "bg-[color:var(--color-amber)]" : "bg-[color:var(--color-neon)]";
  const pct = Math.round(clamped * 100);
  return (
    <div className="w-full" aria-label={ariaLabel} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      {label ? <div className="text-xs opacity-70 mb-1">{label}</div> : null}
      <div className="soft-panel rounded-2xl h-3 overflow-hidden">
        <div className={`${color} h-full`} style={{ width: `${pct}%`, boxShadow: "0 0 16px rgba(110,231,255,0.45) inset" }} />
      </div>
    </div>
  );
}
