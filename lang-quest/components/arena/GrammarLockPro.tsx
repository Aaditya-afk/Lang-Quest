"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { splitSentences } from "@/lib/grammar/sentences";
import { tokenize } from "@/lib/grammar/tokenize";
import { useCYK } from "@/components/arena/hooks/useCYK";
import { useDFA } from "@/components/arena/hooks/useDFA";
import { grammarFallbackCheck } from "@/lib/grammar/fallback";
import type { ArenaSentenceResult, Suggestion } from "@/types/arena";
import { arenaCheck } from "@/lib/api/arena";

// Live issue type
type Issue = {
  kind: "agreement" | "det" | "punct" | "caps" | "repeat" | "whitespace" | "lt";
  message: string;
  source?: "local" | "languagetool";
};

// Apply LanguageTool matches to produce a corrected string deterministically
function applyLTCorrections(text: string, matches: any[]): string {
  if (!matches?.length) return text;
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

// Tiny wordlists for heuristics (kept small to avoid bundle bloat)
const COMMON_NOUNS = new Set([
  "man","woman","boy","girl","dog","cat","book","car","apple","table","water","coffee","teacher","student","city","house","day","story"
]);
const COMMON_WORDS = new Set([
  // articles, be, aux, common verbs, preps, pronouns, misc
  "a","an","the","is","are","am","was","were","be","being","been","do","does","did","not","no",
  "i","you","he","she","it","we","they","me","him","her","us","them","my","your","his","her","our","their",
  "of","to","in","on","at","with","for","from","by","as","and","or","but","if","then","so","because",
  "go","goes","went","like","likes","liked","want","wants","wanted","need","needs","needed","eat","eats","ate",
  "read","reads","write","writes","drink","drinks","play","plays","walk","walks","sit","sits","stand","stands",
  // nouns and misc common
  ...Array.from(COMMON_NOUNS), "water","coffee","food","time","day","person","people","child","children","book","school","work"
]);

type Props = {
  disabled?: boolean;
  onResult: (r: ArenaSentenceResult) => void;
  onHint: () => void;
};

export default function GrammarLockPro({ disabled, onResult, onHint }: Props) {
  const [text, setText] = React.useState("");
  const [checking, setChecking] = React.useState(false);
  const inputRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [perSentence, setPerSentence] = React.useState<{
    text: string;
    tokens: string[];
    suggestions: Suggestion[];
    acceptance?: "exact" | "near" | "wrong";
    explain?: string;
  }[]>([]);
  const [confetti, setConfetti] = React.useState(false);
  const [issues, setIssues] = React.useState<Issue[]>([]);
  const [scoreLoading, setScoreLoading] = React.useState(false);
  const [scoreReport, setScoreReport] = React.useState<null | {
    baseScore: number; finalScore: number; totalPenalty: number; details: any[]; breakdown?: Record<string, number>;
  }>(null);

  const cyk = useCYK();
  const dfa = useDFA();

  React.useEffect(() => {
    const sents = splitSentences(text);
    const enriched = sents.map((s) => ({ text: s, tokens: tokenize(s).map((t) => t.norm), suggestions: [] as Suggestion[] }));
    setPerSentence(enriched);
  }, [text]);

  // Lightweight live issue detection (debounced)
  React.useEffect(() => {
    const id = setTimeout(() => {
      const found: Issue[] = [];
      const sents = splitSentences(text);
      for (const s of sents) {
        const raw = s.trim();
        const tokens = tokenize(s).map((t) => t.norm);
        if (!raw) continue;
        const words = raw.toLowerCase().split(/\s+/);

        // agreement: she/he/it with bare verb like want/go/eat
        for (let i = 0; i < tokens.length - 1; i++) {
          const a = tokens[i];
          const b = tokens[i + 1];
          if (["she", "he", "it"].includes(a) && /^(?:want|go|eat|like|need|read|write|drink|play|walk)$/.test(b)) {
            found.push({ kind: "agreement", message: "Use -s with third-person singular (e.g., 'wants')." });
          }
          if ((a === "is" || a === "are" || a === "am") && (b === "is" || b === "are" || b === "am")) {
            found.push({ kind: "agreement", message: "Consecutive 'be' verbs detected; remove the duplicate (e.g., 'is is')." });
          }
        }
        // determiner before singular common noun (very naive)
        if (/^(cat|dog|book|boy|girl|car|apple|table)\b/i.test(raw) && !/^the\s|^a\s|^an\s/i.test(raw)) {
          found.push({ kind: "det", message: "Consider a determiner at the start (e.g., 'The cat ...')." });
        }
        // copula + noun without article: "is dog" => likely needs an article
        for (let i = 0; i < tokens.length - 1; i++) {
          if (["is","are","was","were"].includes(tokens[i]) && COMMON_NOUNS.has(tokens[i + 1]) && !(i+1 > 0 && ["a","an","the"].includes(tokens[i])) ) {
            found.push({ kind: "det", message: "After 'be', a singular noun often needs an article (e.g., 'is a dog')." });
            break;
          }
        }
        // ending punctuation
        if (!/[.!?]$/.test(raw)) {
          found.push({ kind: "punct", message: "Sentence should end with punctuation (., !, or ?)." });
        }
        // capitalization
        if (/^[a-z]/.test(raw)) {
          found.push({ kind: "caps", message: "Capitalize the first letter of the sentence." });
        }
        // repeated words
        for (let i = 0; i < words.length - 1; i++) {
          if (words[i] === words[i + 1]) {
            found.push({ kind: "repeat", message: `Repeated word: '${words[i]}'` });
            break;
          }
        }
        // extra whitespace
        if (/\s{2,}/.test(raw)) {
          found.push({ kind: "whitespace", message: "Multiple spaces detected; consider cleaning whitespace." });
        }

        // comma at end without clause
        if (/[,]$/.test(raw)) {
          found.push({ kind: "punct", message: "Dangling comma at the end of the sentence." });
        }
      }
      setIssues(found);
    }, 180);
    return () => clearTimeout(id);
  }, [text]);

  // LanguageTool live checker (debounced). This greatly reduces false positives for spelling/grammar.
  React.useEffect(() => {
    const controller = new AbortController();
    const id = setTimeout(async () => {
      const content = text.trim();
      if (!content) return;
      try {
        const params = new URLSearchParams();
        params.set("text", content);
        params.set("language", "en-US");
        const res = await fetch("/api/lt", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString(),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data: any = await res.json();
        const ltIssues: Issue[] = (data.matches || []).slice(0, 20).map((m: any) => {
          const repl = m.replacements?.[0]?.value ? ` → ${m.replacements[0].value}` : "";
          return {
            kind: "lt",
            message: `${m.message}${repl}`,
            source: "languagetool",
          } as Issue;
        });
        // Merge with current local issues, preferring LT for spelling/grammar quality
        setIssues((prev) => {
          const locals = prev.filter((i) => i.source !== "languagetool");
          return [...ltIssues, ...locals];
        });
      } catch {
        // ignore network errors; keep local heuristics only
      }
    }, 450);
    return () => {
      controller.abort();
      clearTimeout(id);
    };
  }, [text]);

  const runCheck = async () => {
    if (disabled || checking) return;
    setChecking(true);

    const sents = splitSentences(text);
    const allResults: ArenaSentenceResult[] = [];
    const updated: typeof perSentence = [];

    for (const sentence of sents) {
      const tokens = tokenize(sentence).map((t) => t.norm);
      let acceptance: "exact" | "near" | "wrong" = "wrong";
      let suggestions: Suggestion[] = [];
      let explain = "";

      // Always try local DFA + CYK first
      const dfaRes = dfa.checkAll(tokens);
      const cykRes = cyk.parse(tokens);
      if (cykRes.accepted) {
        acceptance = "exact";
      } else if (dfaRes.nearMiss || dfaRes.hint) {
        acceptance = "near";
        explain = dfaRes.hint || "Try adjusting agreement/determiner/negation.";
        if (dfaRes.suggestions?.length) {
          suggestions = dfaRes.suggestions.map((s) => ({
            spanStart: s.spanStart ?? 0,
            spanEnd: s.spanEnd ?? Math.max(1, tokens.length - 1),
            suggestionText: s.suggestionText ?? sentence,
            reason: s.reason || "Near-miss",
            confidence: s.confidence ?? 0.6,
          }));
        }
      }

      // Always run fallback too to enrich suggestions
      if (acceptance !== "exact") {
        const fb = await grammarFallbackCheck(sentence);
        if (fb.suggestions?.length) {
          explain = fb.explain || explain || "Grammar checker suggestions.";
          const extra: Suggestion[] = fb.suggestions.map((sg) => ({
            spanStart: 0,
            spanEnd: Math.max(1, tokens.length),
            suggestionText: sg.suggestionText,
            reason: sg.reason,
            confidence: sg.confidence ?? 0.6,
          }));
          suggestions = [...suggestions, ...extra];
          if (acceptance === "wrong") acceptance = "near";
        }
      }

      // LanguageTool per-sentence suggestion (deterministic correction)
      try {
        const params = new URLSearchParams();
        params.set("text", sentence);
        params.set("language", "en-US");
        const res = await fetch("/api/lt", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString(),
        });
        if (res.ok) {
          const data: any = await res.json();
          if (Array.isArray(data.matches) && data.matches.length) {
            const corrected = applyLTCorrections(sentence, data.matches);
            if (corrected && corrected !== sentence) {
              suggestions = [
                ...suggestions,
                {
                  spanStart: 0,
                  spanEnd: Math.max(1, tokens.length),
                  suggestionText: corrected,
                  reason: "LanguageTool fix",
                  confidence: 0.9,
                },
              ];
              if (acceptance === "wrong") acceptance = "near";
              if (!explain) explain = "Automated grammar & spelling fix available.";
            }
          }
        }
      } catch {
        // ignore LT network errors
      }

      const base = 10 * tokens.length;
      const multiplier = acceptance === "exact" ? 1.0 : acceptance === "near" ? 0.6 : 0;
      const scoreDelta = Math.floor(base * multiplier);
      const r: ArenaSentenceResult = { text: sentence, tokens, acceptance, scoreDelta, suggestions };
      allResults.push(r);
      updated.push({ text: sentence, tokens, suggestions, acceptance, explain });
      onResult(r);
    }

    // Optionally merge with server-side check if available
    try {
      const server = await arenaCheck(text);
      if (server && server.sentences?.length) {
        for (let i = 0; i < Math.min(updated.length, server.sentences.length); i++) {
          const localEntry = updated[i];
          const localRes = allResults[i];
          const srv = server.sentences[i];
          // Prefer exact if either side is exact; prefer near over wrong
          const mergedAcceptance = (localEntry.acceptance === "exact" || srv.acceptance === "exact")
            ? "exact"
            : (localEntry.acceptance === "near" || srv.acceptance === "near") ? "near" : "wrong";
          // Merge suggestions (server suggestions do not have spans; treat as full replacement suggestions)
          const serverSug: Suggestion[] = (srv.suggestions || []).map((sg) => ({
            spanStart: 0,
            spanEnd: localEntry.tokens.length,
            suggestionText: sg.suggestionText,
            reason: sg.reason,
            confidence: sg.confidence ?? 0.6,
          }));
          const mergedSuggestions = [...(localEntry.suggestions || []), ...serverSug];

          // Update local views
          updated[i] = { ...localEntry, acceptance: mergedAcceptance, suggestions: mergedSuggestions };
          allResults[i] = { ...localRes, acceptance: mergedAcceptance, suggestions: mergedSuggestions, scoreDelta: Math.max(localRes.scoreDelta, srv.scoreDelta) };
        }
      }
    } catch {
      // ignore server errors
    }

    if (allResults.some((r) => r.acceptance === "exact")) {
      setConfetti(true);
      setTimeout(() => setConfetti(false), 900);
    }
    setPerSentence(updated);
    setChecking(false);
  };

  // Focus input when it becomes enabled (e.g., after Start/Resume)
  React.useEffect(() => {
    if (!disabled) {
      // delay to ensure layout is ready
      const id = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(id);
    }
  }, [disabled]);

  const applySuggestion = (idx: number, s: Suggestion) => {
    const sents = splitSentences(text);
    if (!sents[idx]) return;
    const tokens = tokenize(sents[idx]).map((t) => t.norm);
    const newTokens = [
      ...tokens.slice(0, s.spanStart),
      ...tokenize(s.suggestionText).map((t) => t.norm),
      ...tokens.slice(s.spanEnd),
    ];
    sents[idx] = newTokens.join(" ");
    setText(sents.join(" "));
  };

  const acceptAll = () => {
    const sents = splitSentences(text);
    const updatedSents = sents.map((sentence, idx) => {
      const entry = perSentence[idx];
      if (!entry?.suggestions?.length) return sentence;
      const s = entry.suggestions[0];
      const tok = tokenize(sentence).map((t) => t.norm);
      const newTokens = [
        ...tok.slice(0, s.spanStart),
        ...tokenize(s.suggestionText).map((t) => t.norm),
        ...tok.slice(s.spanEnd),
      ];
      return newTokens.join(" ");
    });
    setText(updatedSents.join(" "));
  };

  const hasAnySuggestions = React.useMemo(() => perSentence.some((s) => s.suggestions && s.suggestions.length > 0), [perSentence]);

  const runScore = async () => {
    const content = text.trim();
    if (!content || disabled) return;
    setScoreLoading(true);
    setScoreReport(null);
    try {
      const fromIssues = issues.map((it) => ({
        sentence: content,
        message: (it as any)?.message || (it as any)?.desc || (it as any)?.kind || "issue",
        type: (it as any)?.source,
      }));
      const res = await fetch("/api/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: content, baseScore: 100, language: "en-US", mistakes: fromIssues }),
      });
      const data = await res.json();
      if (res.ok) setScoreReport(data);
    } catch {
      // ignore network errors
    } finally {
      setScoreLoading(false);
    }
  };

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName || "").toUpperCase();
      const inEditable =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        (target as HTMLElement | null)?.isContentEditable === true;

      // Only handle shortcuts with modifiers and when not actively typing in an editable element
      const hasMod = e.ctrlKey || e.metaKey || e.altKey;
      if (!hasMod || inEditable) return;

      // Ctrl/Cmd+Enter -> Check
      if (e.key === "Enter") {
        e.preventDefault();
        void runCheck();
        return;
      }

      // Alt+H or Ctrl/Cmd+H -> Hint
      if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        onHint();
        return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onHint]);

  return (
    <div className="grid gap-3">
      <div className="soft-panel neon-border rounded-2xl p-3 relative">
        <label htmlFor="arena-input" className="text-xs opacity-70">
          Enter a sentence or paragraph
        </label>
        <textarea
          id="arena-input"
          aria-label="Arena input"
          value={text}
          disabled={disabled}
          ref={inputRef}
          spellCheck={true}
          onChange={(e) => setText(e.target.value)}
          placeholder="She wants water. I do not like coffee."
          className="min-h-[120px] w-full mt-1 bg-transparent outline-none placeholder:opacity-40 border border-white/10 rounded-xl px-3 py-2"
        />
        <div className="flex items-center justify-between mt-2 gap-2">
          <div className="text-xs opacity-70">Sentences: {splitSentences(text).length}</div>
          <div className="flex items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => void runCheck()}
              disabled={disabled || checking}
              className="rounded-xl px-3 py-2 bg-[#2DBA46] text-black font-semibold shadow hover:brightness-95 disabled:opacity-50"
              aria-label="Check text"
            >
              {checking ? "Checking..." : "Check"}
            </motion.button>
            <button
              onClick={runScore}
              disabled={disabled || scoreLoading || !text.trim()}
              className="rounded-xl px-3 py-2 bg-white/5 border border-white/10 text-xs disabled:opacity-50"
              aria-label="Score paragraph"
            >
              {scoreLoading ? "Scoring..." : "Score"}
            </button>
            <button
              onClick={acceptAll}
              disabled={!hasAnySuggestions}
              className="rounded-xl px-3 py-2 bg-white/5 border border-white/10 text-xs disabled:opacity-50"
              aria-label="Fix all sentences using best suggestions"
            >
              Fix All
            </button>
          </div>
        </div>

        {/* Live issues panel */}
        <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-2">
          <div className="text-xs font-semibold mb-1">Issues</div>
          {issues.length ? (
            <ul className="text-xs grid gap-1 list-disc pl-4">
              {issues.map((it, i) => (
                <li key={i} className="opacity-90 flex items-center gap-2">
                  <span className="inline-block min-w-1 shrink-0">•</span>
                  <span>{it.message}</span>
                  {it.source === "languagetool" && (
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-white/10 border border-white/10">LT</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-xs opacity-60">No obvious issues detected.</div>
          )}
        </div>

        {scoreReport && (
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="text-xs font-semibold mb-1">Scoring</div>
            <div className="text-xs opacity-80">Base: {scoreReport.baseScore} • Total penalty: {scoreReport.totalPenalty} • Final score: <span className="font-semibold">{scoreReport.finalScore}</span></div>
            {scoreReport.breakdown && (
              <div className="text-xs opacity-70 mt-1">Breakdown: {Object.entries(scoreReport.breakdown).map(([k,v]) => `${k}: ${v}`).join(", ")}</div>
            )}
            <div className="mt-2 rounded-xl border border-white/10 bg-black/20 p-2 text-[11px] whitespace-pre-wrap">
{`${JSON.stringify(scoreReport.details.map((d: any) => ({ type: d.type, sentence: d.sentence, penalty: d.penalty, runningScore: d.runningScore })), null, 2)}`}
            </div>
          </div>
        )}

        <AnimatePresence>
          {confetti && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 overflow-hidden"
              aria-hidden
            >
              {Array.from({ length: 12 }).map((_, i) => (
                <span
                  key={i}
                  className="absolute block h-2 w-2 rounded-full"
                  style={{
                    left: `${(i / 12) * 100}%`,
                    top: `-8px`,
                    background: i % 3 === 0 ? "var(--color-neon, #3cf)" : i % 3 === 1 ? "#f59e0b" : "#22c55e",
                    boxShadow: "0 0 8px currentColor",
                    animation: `fall-${i} 0.9s ease-in forwards`,
                  }}
                />
              ))}
              <style>{`${Array.from({ length: 12 })
                .map((_, i) => `@keyframes fall-${i}{to{transform:translateY(120%);opacity:0}}`)
                .join("\n")}`}</style>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid gap-2">
        {perSentence.map((s, idx) => (
          <div key={idx} className="soft-panel neon-border rounded-2xl p-3">
            <div className="text-sm font-medium">{s.text}</div>
            <div className="flex gap-1 flex-wrap mt-2">
              {s.tokens.map((t, i) => (
                <span key={i} className="text-xs px-2 py-1 rounded-full bg-white/5 border border-white/10">
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-2">
              {s.suggestions?.length ? (
                <div className="grid gap-2">
                  {s.suggestions.map((sg, j) => (
                    <div key={j} className="rounded-xl border border-white/10 bg-white/5 p-2 text-xs">
                      <div className="font-semibold">
                        Suggestion: <span className="text-[#2DBA46]">{sg.suggestionText}</span>
                      </div>
                      <div className="opacity-70">
                        {sg.reason} — conf {Math.round(sg.confidence * 100)}%
                      </div>
                      <div className="mt-1">
                        <button
                          className="px-2 py-1 rounded-lg bg-[#2DBA46] text-black"
                          onClick={() => applySuggestion(idx, sg)}
                          aria-label="Apply suggestion"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  ))}
                  
                </div>
              ) : (
                <div className="text-xs opacity-70">No suggestions.</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
