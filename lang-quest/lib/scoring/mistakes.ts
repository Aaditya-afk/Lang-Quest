export type MistakeInput = {
  sentence: string; // excerpt or full sentence where mistake occurs
  message: string;  // detector message, e.g., from LanguageTool or local heuristics
  type?: string;    // optional hint type from source
};

export type MistakeType = "Spelling mistake" | "Grammar mistake" | "Punctuation mistake" | "Style/word choice mistake";

export type ScoredMistake = {
  type: MistakeType;
  sentence: string;
  message: string;
  penalty: number;
  runningScore: number;
};

export type ScoreReport = {
  baseScore: number;
  finalScore: number;
  totalPenalty: number;
  details: ScoredMistake[];
};

const PENALTIES: Record<MistakeType, number> = {
  "Spelling mistake": -2,
  "Grammar mistake": -5,
  "Punctuation mistake": -1,
  "Style/word choice mistake": -3,
};

// Heuristic categorizer using common substrings from LanguageTool and our messages
export function categorizeMistake(msg: string, hintType?: string): MistakeType {
  const m = (msg || "").toLowerCase();
  const t = (hintType || "").toLowerCase();

  // strong spelling indicators
  if (t.includes("typo") || t.includes("spelling") || /spelling|typo|unknown word|misspelt|misspelled/.test(m)) {
    return "Spelling mistake";
  }

  // punctuation cues
  if (/comma|semicolon|colon|dash|quotation|punctuation|missing\s+[.!?]|unnecessary\s+comma|comma splice/.test(m)) {
    return "Punctuation mistake";
  }

  // style/word choice cues
  if (/style|word choice|concise|redundant|informal|tone|cliche|wordy|passive voice|use simpler/.test(m)) {
    return "Style/word choice mistake";
  }

  // grammar cues
  if (
    t.includes("grammar") ||
    /grammar|agreement|subject-verb|article|determiner|tense|preposition|plural|singular|concord|auxiliary|fragment|run-on|verb form/.test(m)
  ) {
    return "Grammar mistake";
  }

  // default to grammar as it's the broadest category
  return "Grammar mistake";
}

export function scoreMistakes(mistakes: MistakeInput[], baseScore = 100): ScoreReport {
  let running = baseScore;
  const details: ScoredMistake[] = [];

  for (const mk of mistakes) {
    const kind = categorizeMistake(mk.message, mk.type);
    const penalty = PENALTIES[kind];
    running += penalty;
    details.push({ type: kind, sentence: mk.sentence, message: mk.message, penalty, runningScore: running });
  }

  return {
    baseScore,
    finalScore: Math.max(0, running),
    totalPenalty: baseScore - Math.max(0, running),
    details,
  };
}

// Convenience: map LanguageTool matches to MistakeInput
export function ltMatchesToMistakes(text: string, matches: any[]): MistakeInput[] {
  if (!Array.isArray(matches)) return [];
  return matches.map((m) => {
    const offset = m.offset ?? 0;
    const length = m.length ?? 0;
    const excerpt = text.slice(Math.max(0, offset - 40), offset + length + 40).replace(/\s+/g, " ").trim();
    return {
      sentence: excerpt,
      message: m.message || "",
      type: (m.rule?.issueType || m.rule?.id || ""),
    } as MistakeInput;
  });
}
