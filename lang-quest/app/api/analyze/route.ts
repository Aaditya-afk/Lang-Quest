import { NextRequest, NextResponse } from 'next/server';
import { score, distributeTimestamps, type Mistake } from '@/lib/shadow/scoreEngine';

export const dynamic = 'force-dynamic';

function mapLtToMistakes(matches: any[]): Mistake[] {
  const mist: Mistake[] = [];
  for (const m of matches || []) {
    const cat = m?.rule?.category?.id || '';
    const id = m?.rule?.id || '';
    const msg = m?.message || '';
    const context = m?.context?.text || '';
    const excerpt = context ? `${msg} — "${context}"` : msg;
    let type: Mistake['type'] = 'Grammar';
    let penalty = 2;
    const catUp = String(cat).toUpperCase();
    const idUp = String(id).toUpperCase();
    if (catUp.includes('TYPOS') || idUp.includes('SPELL') || catUp.includes('MISSPELL')) {
      type = 'Spelling'; penalty = 2;
    } else if (catUp.includes('PUNCT') || idUp.includes('PUNCT')) {
      type = 'Punctuation'; penalty = 1;
    } else {
      type = 'Grammar'; penalty = 3;
    }
    mist.push({ type, excerpt, penalty });
  }
  return mist;
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const targetSentence = String(form.get('targetSentence') || '').trim();
    const audio = form.get('audio') as unknown as File | null; // available for downstream ASR

    // Placeholder transcript: in production, run ASR on `audio`
    const transcript = targetSentence || 'I went to the market yesterday.';
    const words = transcript.split(/\s+/).filter(Boolean);

    // Query internal LanguageTool proxy
    let ltMatches: any[] = [];
    try {
      const ltUrl = new URL('/api/lt', req.url);
      const ltRes = await fetch(ltUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: transcript, language: 'en-US' }),
      });
      const ltData = await ltRes.json().catch(() => ({ matches: [] }));
      ltMatches = Array.isArray(ltData?.matches) ? ltData.matches : [];
    } catch {}

    // Map LT to our mistake schema
    const ltMistakes = mapLtToMistakes(ltMatches);

    // Add light pronunciation/stress heuristics
    const extra: Mistake[] = [];
    if (/\bmarket\b/i.test(transcript)) extra.push({ type: 'Pronunciation', excerpt: 'Vowel quality in "market"', penalty: 4 });
    if (/\byesterday\b/i.test(transcript)) extra.push({ type: 'Stress', excerpt: 'Stress pattern on "yesterday"', penalty: 3 });

    // Combine and lightly dedupe by excerpt
    const byKey = new Map<string, Mistake>();
    for (const m of [...ltMistakes, ...extra]) {
      const key = `${m.type}:${m.excerpt}`;
      if (!byKey.has(key)) byKey.set(key, m);
    }
    const mistakes = Array.from(byKey.values());

    // Placeholder pronunciation score
    const pronunciationScore = 86;

    // Distribute timestamps as a fallback
    const timestamps = distributeTimestamps(words, 3.5);

    // Build corrected text from LT suggestions when present (simple fallback: if any spelling-related, reuse transcript)
    const correctedText = transcript
      .replace(/\byesturday\b/gi, 'yesterday')
      .replace(/\bteh\b/gi, 'the');

    const scored = score({ mistakes, pronunciationScore });

    // Attach approximate timings to mistakes (best-effort mapping by index)
    const mistakesWithTimes = mistakes.map((m, i) => ({
      ...m,
      startTime: timestamps[Math.min(i, timestamps.length - 1)]?.start ?? 0,
      endTime: timestamps[Math.min(i, timestamps.length - 1)]?.end ?? 0,
    }));

    return NextResponse.json({
      correctedText,
      mistakes: mistakesWithTimes,
      pronunciationScore: scored.basePronunciation,
      finalScore: scored.finalScore,
      timestamps,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'analyze_error' }, { status: 500 });
  }
}
