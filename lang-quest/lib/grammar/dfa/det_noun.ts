const vowels = new Set(["a","e","i","o","u"]);
const pluralNouns = new Set(["dogs","cats","cups","students","drinks","apples","teas","waters"]);
const singularNouns = new Set(["dog","cat","cup","student","water","tea"]);

export function checkDetNoun(tokens: string[]) {
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (a === "a" || a === "an") {
      // must be singular noun; a/an rule
      if (pluralNouns.has(b)) {
        return { ok: false, hint: `use singular noun after '${a}'` };
      }
      if (!singularNouns.has(b)) continue;
      const startsVowel = vowels.has(b[0] ?? "");
      if (a === "a" && startsVowel) return { ok: false, nearMiss: true, hint: `use 'an ${b}'` };
      if (a === "an" && !startsVowel) return { ok: false, nearMiss: true, hint: `use 'a ${b}'` };
    }
  }
  return { ok: true };
}
