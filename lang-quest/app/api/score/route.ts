import { NextRequest, NextResponse } from "next/server";
import { ltMatchesToMistakes, scoreMistakes, type MistakeInput } from "@/lib/scoring/mistakes";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let body: any = {};
    if (contentType.includes("application/json")) {
      body = await req.json();
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const txt = await req.text();
      body = Object.fromEntries(new URLSearchParams(txt).entries());
      if (body.mistakes) {
        try { body.mistakes = JSON.parse(body.mistakes); } catch { /* leave as-is */ }
      }
    } else {
      body = await req.json().catch(() => ({}));
    }

    const baseScore = Math.max(0, Math.min(100, Number(body.baseScore ?? 100)));
    const language = String(body.language || "en-US");
    const text = String(body.text || "").trim();

    // Collect from: caller mistakes, LanguageTool matches (if text), and heuristics (if text)
    const collected: MistakeInput[] = [];
    if (Array.isArray(body.mistakes)) {
      for (const m of body.mistakes) {
        collected.push({
          sentence: String(m?.sentence || text || ""),
          message: String(m?.message || ""),
          type: typeof m?.type === "string" ? m.type : undefined,
        });
      }
    }

    if (text) {
      // Fetch LT
      const params = new URLSearchParams();
      params.set("text", text);
      params.set("language", language);
      const ltRes = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ""}/api/lt`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      }).catch(() => null);
      const ltData = (await ltRes?.json().catch(() => null)) || { matches: [] };
      collected.push(...ltMatchesToMistakes(text, ltData.matches || []));

      // Heuristics (always add as extra signals)
      const extras: MistakeInput[] = [];
      const sentences = text
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const bareVerbs = /\b(want|go|eat|like|need|read|write|drink|play|walk|sit|stand)\b/;

      for (const s of sentences.length ? sentences : [text]) {
        const lower = s.toLowerCase();
        if (/^[a-z]/.test(s)) extras.push({ sentence: s, message: "Capitalize the first letter of the sentence.", type: "grammar" });
        if (!/[.!?]$/.test(s)) extras.push({ sentence: s, message: "Missing punctuation at the end of the sentence.", type: "punctuation" });
        const words = lower.split(/\s+/);
        for (let i = 0; i < words.length - 1; i++) {
          if (words[i] === words[i + 1]) { extras.push({ sentence: s, message: `Repeated word: '${words[i]}'`, type: "style" }); break; }
        }
        if (/\s{2,}/.test(s)) extras.push({ sentence: s, message: "Multiple spaces detected; clean whitespace.", type: "style" });
        if (/(\bshe\b|\bhe\b|\bit\b)\s+/.test(lower) && bareVerbs.test(lower)) extras.push({ sentence: s, message: "Subject-verb agreement: add -s for third-person singular.", type: "grammar" });

        // Agreement patterns
        if (/\bi\s+is\b/.test(lower)) extras.push({ sentence: s, message: "Use 'am' with 'I' (I am).", type: "grammar" });
        if (/(\bwe\b|\bthey\b)\s+was\b/.test(lower)) extras.push({ sentence: s, message: "Use 'were' with 'we/they'.", type: "grammar" });

        // Tense with time adverbs (yesterday + present/simple present verbs)
        if (/\byesterday\b/.test(lower) && /(\bi\s+go\b|\bgo\s+to\b|\bwe\s+go\b|\bwe\s+eat\b|\bi\s+eat\b)/.test(lower)) {
          extras.push({ sentence: s, message: "Use past tense with 'yesterday' (went/ate/etc.).", type: "grammar" });
        }

        // Missing apostrophes in common contractions
        if (/\b(dont|cant|wont|isnt|arent|wasnt|werent|shouldnt|couldnt|wouldnt|hasnt|havent|hadnt|doesnt|dont)\b/.test(lower)) {
          extras.push({ sentence: s, message: "Missing apostrophe in contraction (e.g., don't, can't).", type: "punctuation" });
        }

        // Double negatives: don't ... nothing/any no-words
        if (/\b(don't|dont|can't|cannot|won't|wont|isn't|isnt)\b.*\b(nothing|no one|nobody|nowhere|none)\b/.test(lower)) {
          extras.push({ sentence: s, message: "Avoid double negatives (use 'anything', 'anyone', etc.).", type: "grammar" });
        }

        // Wrong adverb 'fastly'
        if (/\bfastly\b/.test(lower)) extras.push({ sentence: s, message: "Use 'fast' instead of 'fastly'.", type: "style" });

        // Pluralization with quantifiers: many/few/several + singular noun like 'child'
        if (/(many|few|several|a\s+lot\s+of|lots\s+of|two|three|four|five)\s+child\b/.test(lower)) {
          extras.push({ sentence: s, message: "Use plural after quantifiers (children).", type: "grammar" });
        }

        // Common misspellings (sample list)
        const misspellings: Record<string, string> = {
          yesturday: 'yesterday',
          frends: 'friends',
          becuse: 'because',
          runing: 'running',
          insted: 'instead',
          hurted: 'hurt',
          dont: "don't",
          freind: 'friend',
          comed: 'came',
        };
        for (const wrong of Object.keys(misspellings)) {
          if (new RegExp(`\\b${wrong}\\b`).test(lower)) {
            extras.push({ sentence: s, message: `Possible spelling mistake: '${wrong}' → '${misspellings[wrong]}'`, type: "spelling" });
          }
        }

        // Missing preposition 'to' in 'going park'
        if (/\bgoing\s+park\b/.test(lower)) extras.push({ sentence: s, message: "Use 'going to the park'.", type: "grammar" });
      }
      collected.push(...extras);
    }

    if (!collected.length) {
      return NextResponse.json({ baseScore, finalScore: baseScore, totalPenalty: 0, details: [], breakdown: {} }, { status: 200 });
    }

    // Deduplicate by sentence+message to avoid double-penalizing the exact same item
    const seen = new Set<string>();
    const dedup: MistakeInput[] = [];
    for (const m of collected) {
      const key = `${(m.sentence || "").trim()}__${(m.message || "").trim()}`;
      if (key && !seen.has(key)) { seen.add(key); dedup.push(m); }
    }

    const report = scoreMistakes(dedup, baseScore);

    // Add a compact breakdown for convenience
    const breakdown: Record<string, number> = {};
    for (const d of report.details) {
      breakdown[d.type] = (breakdown[d.type] || 0) + 1;
    }

    return NextResponse.json({ ...report, breakdown }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "score_error" }, { status: 500 });
  }
}
