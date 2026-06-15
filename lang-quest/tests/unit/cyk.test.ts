import { describe, it, expect } from 'vitest';
import { cykParse, type CNF } from '@/lib/grammar/cyk';
import { RULES } from '@/lib/grammar/cfg';

// Build a CNF-like object compatible with cykParse from our toy RULES
function buildCNF(): CNF {
  const rules: Record<string, string[][]> = {};
  for (const r of RULES) {
    if (!rules[r.lhs]) rules[r.lhs] = [];
    rules[r.lhs].push(r.rhs);
  }
  return { S: ['S'], rules };
}

const CNF_GRAMMAR = buildCNF();

describe('CYK parser (toy grammar)', () => {
  it('accepts valid sentences from the toy grammar', () => {
    const r1 = cykParse(['she', 'wants', 'water'], CNF_GRAMMAR);
    expect(r1.accepted).toBe(true);

    const r2 = cykParse(['i', 'want', 'coffee'], CNF_GRAMMAR);
    expect(r2.accepted).toBe(true);
  });

  it('rejects sentences with unknown nouns', () => {
    const r = cykParse(['she', 'wants', 'pizza'], CNF_GRAMMAR);
    expect(r.accepted).toBe(false);
  });

  it('rejects empty input', () => {
    const r = cykParse([], CNF_GRAMMAR);
    expect(r.accepted).toBe(false);
  });
});
