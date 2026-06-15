"use client";

import React from "react";
import { tokenize, cykParse, simpleA1Grammar, type CNFGrammar } from "@/lib/formal/cfg";
import { beVerbAgreementDFA, detNounPatternDFA, runRepetitionCheck } from "@/lib/formal/dfa";
import CYKTable from "@/components/CYKTable";

export default function GrammarLock({ grammar }: { grammar?: CNFGrammar }) {
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<{
    tokens: string[];
    micro: { ok: boolean; reasons: string[] };
    cyk: { ok: boolean; reason?: string; table?: Array<Array<Set<string>>> };
  } | null>(null);

  const onCheck = React.useCallback(() => {
    const tokens = tokenize(input);

    const r1 = runRepetitionCheck(tokens);
    const r2 = beVerbAgreementDFA(tokens);
    const r3 = detNounPatternDFA(tokens);

    const microOk = r1.ok && r2.ok && r3.ok;
    const reasons = [r1, r2, r3].filter(r => !r.ok && r.reason).map(r => r.reason!) as string[];

    const g = grammar ?? simpleA1Grammar;
    const cyk = cykParse(g, tokens);
    setResult({ tokens, micro: { ok: microOk, reasons }, cyk: { ok: cyk.ok, reason: cyk.reason, table: cyk.table } });
  }, [input, grammar]);

  return (
    <section className="w-full max-w-2xl mx-auto grid gap-4">
      <div className="text-left">
        <h2 className="text-xl font-semibold">Grammar Lock</h2>
        <p className="text-sm opacity-75">Sentence must pass DFA micro-checks and be derivable by CFG (CYK).</p>
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 px-3 py-2 rounded-md border"
          placeholder="e.g., I am, I want a coffee, She is water"
        />
        <button onClick={onCheck} className="px-4 py-2 rounded-md bg-foreground text-background">Check</button>
      </div>
      {result && (
        <div className="rounded-md border p-4 text-left grid gap-2">
          <div className="text-sm opacity-80">Tokens: <span className="font-mono">{result.tokens.join(" ") || "(none)"}</span></div>
          <div className="text-sm">
            <span className={result.micro.ok ? "text-green-600" : "text-red-600"}>
              DFA micro-checks: {result.micro.ok ? "passed" : "failed"}
            </span>
            {!result.micro.ok && result.micro.reasons.length > 0 && (
              <ul className="list-disc pl-5 mt-1 text-red-600">
                {result.micro.reasons.map((r, i) => (
                  <li key={i} className="text-sm">{r}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="text-sm">
            <span className={result.cyk.ok ? "text-green-600" : "text-red-600"}>
              CFG (CYK): {result.cyk.ok ? "accepted" : `rejected${result.cyk.reason ? ": " + result.cyk.reason : ""}`}
            </span>
          </div>
          {result.cyk.table && result.cyk.table.length > 0 && (
            <div className="mt-2">
              <CYKTable table={result.cyk.table as Array<Array<Set<string>>>} tokens={result.tokens} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
