import { describe, it, expect } from 'vitest';
import { subjectVerbAgreement } from '@/lib/grammar/dfa';

describe('subjectVerbAgreement DFA micro-check', () => {
  it('flags she want as incorrect with a helpful hint', () => {
    const r = subjectVerbAgreement(['she', 'want']);
    expect(r.ok).toBe(false);
    expect(r.hint).toContain("wants");
  });

  it('accepts she wants as correct', () => {
    const r = subjectVerbAgreement(['she', 'wants']);
    expect(r.ok).toBe(true);
  });

  it('flags they wants as incorrect with a helpful hint', () => {
    const r = subjectVerbAgreement(['they', 'wants']);
    expect(r.ok).toBe(false);
    expect(r.hint).toContain('want');
  });
});
