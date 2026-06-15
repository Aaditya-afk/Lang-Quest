export type ServerSuggestion = {
  suggestionText: string;
  reason: string;
  confidence: number;
};

export type ServerSentence = {
  text: string;
  acceptance: 'exact' | 'near' | 'wrong';
  scoreDelta: number;
  suggestions: ServerSuggestion[];
};

export type ArenaCheckResponse = {
  sentences: ServerSentence[];
};

export async function arenaCheck(text: string, baseUrl?: string): Promise<ArenaCheckResponse | null> {
  const base = baseUrl || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  const url = `${base.replace(/\/$/, '')}/api/arena/check`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    if (!res.ok) return null;
    return (await res.json()) as ArenaCheckResponse;
  } catch {
    return null;
  }
}

export async function arenaSubmit(params: { score: number; combo: number; durationSeconds: number }, baseUrl?: string): Promise<{ ok: boolean; attemptId: string } | null> {
  const base = baseUrl || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  const url = `${base.replace(/\/$/, '')}/api/arena/submit`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    if (!res.ok) return null;
    return (await res.json()) as { ok: boolean; attemptId: string };
  } catch {
    return null;
  }
}

export type Profile = { user: string; xp: number; streakDays: number; bestCombo: number; lastUpdated: number };

export async function getProfile(baseUrl?: string): Promise<Profile | null> {
  const base = baseUrl || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  const url = `${base.replace(/\/$/, '')}/api/profile`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as Profile;
  } catch {
    return null;
  }
}
