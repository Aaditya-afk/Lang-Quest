export function checkAgreement(tokens: string[]) {
  // Very small heuristic: if subject is 3rd person singular pronoun or singular NP with det, verb should take -s
  // Pronouns mapping
  const thirdSing = new Set(["he", "she", "it"]);
  const be3 = new Set(["is", "was"]);
  const bePl = new Set(["are", "were"]);

  // verbs lexemes with s-forms
  const sMap: Record<string, string> = { like: "likes", want: "wants", need: "needs", drink: "drinks" };

  // find simple pattern: PRON/NP V ...
  const subj = tokens[0];
  const v = tokens[1];
  if (!subj || !v) return { ok: true };

  // Copula agreement: she is, they are
  if (["am", "is", "are", "was", "were"].includes(v)) {
    if (thirdSing.has(subj) && !be3.has(v)) {
      return { ok: false, hint: "use ‘is’ after ‘she/he/it’ when using a complement" };
    }
    if ((subj === "we" || subj === "they" || subj === "you" || subj === "i") && !bePl.has(v) && v !== "am") {
      return { ok: false, hint: "use ‘are’ after ‘we/they/you’" };
    }
    return { ok: true };
  }

  // 3rd person -s rule for a few common verbs
  const base = Object.keys(sMap).find((k) => v === k || v === sMap[k]);
  if (base) {
    const needS = thirdSing.has(subj) || (tokens.length >= 3 && tokens[0] && tokens[1] && tokens[0] !== "i" && tokens[0] !== "you" && tokens[0] !== "we" && tokens[0] !== "they");
    if (needS && v === base) {
      return { ok: false, nearMiss: true, hint: `${subj} ${sMap[base]} ${tokens[2] ?? "..."}` };
    }
    if (!needS && v === sMap[base]) {
      return { ok: false, nearMiss: true, hint: `${subj} ${base} ${tokens[2] ?? "..."}` };
    }
  }
  return { ok: true };
}
