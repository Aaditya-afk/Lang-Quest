"use client";

import React from "react";

type Props = {
  disabled?: boolean;
  onResult: (res: { kind: "correct" | "near" | "wrong"; hint?: string }) => void;
};

// Simple, controlled textarea GrammarLock
export default function GrammarLock({ disabled, onResult }: Props) {
  const [text, setText] = React.useState("");
  const [checking, setChecking] = React.useState(false);

  const onCheck = async () => {
    if (disabled || checking) return;
    setChecking(true);
    const t = text.trim();
    if (!t) {
      onResult({ kind: "wrong", hint: "Please enter a sentence or paragraph." });
      setChecking(false);
      return;
    }
    // very light heuristic: length-based grading
    const tokens = t.split(/\s+/);
    const kind: "correct" | "near" | "wrong" = tokens.length >= 6 ? "correct" : tokens.length >= 3 ? "near" : "wrong";
    const hint = kind === "wrong" ? "Try writing a longer sentence with subject and verb." : kind === "near" ? "Good start! Add more details for a stronger sentence." : undefined;
    onResult({ kind, hint });
    setChecking(false);
  };

  const isDisabled = Boolean(disabled);

  return (
    <div className="soft-panel neon-border rounded-2xl p-3 grid gap-3">
      <label htmlFor="arena-input" className="text-sm opacity-80">Enter a sentence or paragraph</label>
      <textarea
        id="arena-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Enter a sentence or paragraph"
        rows={4}
        disabled={isDisabled}
        className="w-full p-3 rounded-lg bg-gray-800 text-white placeholder-white/40 outline-none focus:ring-2 focus:ring-[color:var(--color-neon)] disabled:opacity-50 disabled:cursor-not-allowed"
      />
      <div className="flex items-center gap-2">
        <button
          onClick={onCheck}
          disabled={isDisabled || checking}
          className="rounded-xl px-3 py-2 bg-[#2DBA46] text-black font-semibold shadow hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >Check</button>
        <button
          onClick={() => setText("")}
          disabled={isDisabled || checking}
          className="rounded-xl px-3 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-50 disabled:cursor-not-allowed"
        >Clear</button>
      </div>
    </div>
  );
}
