"use client";

import React from "react";
import GlowCard from "@/components/GlowCard";

// Apply LanguageTool matches to get a corrected string
function applyLTCorrections(text: string, matches: any[]): string {
  if (!matches?.length) return text;
  // Sort by offset descending so indexes remain valid as we replace
  const sorted = [...matches].sort((a, b) => (b.offset ?? 0) - (a.offset ?? 0));
  let out = text;
  for (const m of sorted) {
    const offset = m.offset ?? 0;
    const length = m.length ?? 0;
    const repl = m.replacements?.[0]?.value ?? out.slice(offset, offset + length);
    out = out.slice(0, offset) + repl + out.slice(offset + length);
  }
  return out;
}

export default function CorrectorPage() {
  const [input, setInput] = React.useState("");
  const [output, setOutput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const doCorrect = async () => {
    setLoading(true);
    setError(null);
    setOutput("");
    try {
      const params = new URLSearchParams();
      params.set("text", input);
      params.set("language", "en-US");
      const res = await fetch("/api/lt", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      if (!res.ok) throw new Error(`LanguageTool error: ${res.status}`);
      const data = await res.json();
      const corrected = applyLTCorrections(input, data.matches || []);
      setOutput(corrected);
    } catch (e: any) {
      setError(e?.message || "Failed to correct text.");
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = input.trim().length > 0 && !loading;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-6">
        <h1 className="font-[var(--font-orbitron)] text-3xl sm:text-4xl tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#6ee7ff] via-[#ff52e5] to-[#7c3aed]">Grammar & Spelling Corrector</h1>
        <p className="opacity-80 text-sm mt-2">Paste a paragraph. We will fix spelling, grammar, and structure while preserving meaning. Output shows only the corrected paragraph.</p>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-[10px] text-[color:var(--color-neon-green)] bg-[rgba(34,211,238,.08)]">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[color:var(--color-success)] shadow-[0_0_10px_rgba(34,197,94,.8)]" />
          LT endpoint
        </div>
      </div>

      <GlowCard className="p-4">
        <div className="flex items-center gap-2">
          <label htmlFor="corrector-input" className="text-xs opacity-70">Input paragraph</label>
          <div className="ml-auto hidden sm:flex items-center gap-2">
            {["General", "Email", "Essay"].map((t) => (
              <button key={t} className="text-[10px] px-2 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10" onClick={() => setInput("")}>{t}</button>
            ))}
          </div>
        </div>
        <textarea
          id="corrector-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste your paragraph here..."
          spellCheck={true}
          className="mt-2 w-full min-h-[160px] bg-transparent outline-none border border-white/10 rounded-xl px-3 py-2 placeholder:opacity-40 focus:border-[color:var(--color-neon)] focus:shadow-[0_0_0_1px_rgba(110,231,255,.4),0_0_22px_rgba(110,231,255,.25)] transition"
        />
        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={doCorrect}
            disabled={!canSubmit}
            className="btn-neon px-5 py-2 disabled:opacity-50"
          >
            {loading ? "Correcting..." : "Correct"}
          </button>
          <button
            onClick={() => { setInput(""); setOutput(""); setError(null); }}
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10"
          >
            Clear
          </button>
          {error && <span className="text-xs text-red-400 ml-auto">{error}</span>}
        </div>
      </GlowCard>

      <div className="h-4" />

      <GlowCard className="p-4">
        <div className="flex items-center gap-2">
          <div className="text-xs opacity-70">Output (Corrected Paragraph)</div>
          {output && (
            <div className="ml-auto flex items-center gap-2">
              <button
                className="text-xs px-2 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10"
                onClick={() => navigator.clipboard.writeText(output)}
              >
                Copy
              </button>
              <button
                className="text-xs px-2 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10"
                onClick={() => {
                  const blob = new Blob([output], { type: "text/plain;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url; a.download = "corrected.txt"; a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 0);
                }}
              >
                Download
              </button>
            </div>
          )}
        </div>
        <div className="mt-2 rounded-xl border border-white/10 bg-white/5 p-3 min-h-[100px] whitespace-pre-wrap">
          {output || <span className="opacity-40">Corrected paragraph will appear here…</span>}
        </div>
      </GlowCard>

      <div className="mt-6 text-xs opacity-60">
        Powered by LanguageTool for grammar and spelling. For offline or higher limits, we can proxy via the server.
      </div>
    </div>
  );
}
