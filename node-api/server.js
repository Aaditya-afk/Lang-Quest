// node-api/server.js
// Standalone Node.js + Express API for analysis.
// - POST /api/analyze (multipart: audio, targetSentence)
// - Saves audio to temp, runs external hooks (TODO) for ASR, alignment, grammar, pronunciation
// - Uses scoreEngine.js to compute final score and returns unified JSON

const path = require('path');
const fs = require('fs');
const os = require('os');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const dotenv = require('dotenv');
const fetch = require('node-fetch');
const FormData = require('form-data');
const { computeScores } = require('./scoreEngine');
let extraRoutersMounted = false;

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: path.join(os.tmpdir(), 'langquest_uploads') });

app.get('/', (req, res) => {
  res.json({ ok: true, service: 'node-analyze', ts: Date.now() });
});

// Optional DB-backed routes
try {
  if (process.env.DATABASE_URL) {
    const leaderboard = require('./routes/leaderboard');
    const session = require('./routes/session');
    const user = require('./routes/user');
    app.use('/api', leaderboard);
    app.use('/api', session);
    app.use('/api', user);
    extraRoutersMounted = true;
  }
} catch (e) {
  console.warn('DB routes not mounted:', e?.message);
}

// Helper: distribute fake timestamps if no aligner is used
function distributeTimestamps(words, totalSec = 3.5) {
  const n = Math.max(1, words.length);
  const step = totalSec / n;
  return words.map((w, i) => ({ word: w, start: +(i * step).toFixed(2), end: +((i + 1) * step - 0.05).toFixed(2) }));
}

// Helper: light mapping from LanguageTool matches to mistakes
function mapLtToMistakes(matches = []) {
  const out = [];
  for (const m of matches) {
    const cat = (m?.rule?.category?.id || '').toUpperCase();
    const id = (m?.rule?.id || '').toUpperCase();
    const msg = m?.message || '';
    const ctx = m?.context?.text || '';
    const excerpt = ctx ? `${msg} — "${ctx}"` : msg;
    let type = 'Grammar';
    if (cat.includes('TYPOS') || id.includes('SPELL') || cat.includes('MISSPELL')) type = 'Spelling';
    else if (cat.includes('PUNCT') || id.includes('PUNCT')) type = 'Punctuation';
    out.push({ type, excerpt });
  }
  return out;
}

app.post('/api/analyze', upload.single('audio'), async (req, res) => {
  const file = req.file;
  const targetSentence = String(req.body.targetSentence || '').trim();
  if (!file) {
    return res.status(400).json({ error: 'audio file is required as multipart/form-data field "audio"' });
  }

  const tmpPath = file.path;
  let transcript = '';
  let timestamps = [];
  let issues = [];
  let correctedText = '';
  let pronunciationScore = 80; // default placeholder

  try {
    // 1) ASR (Whisper/Vosk)
    // TODO: Integrate real ASR
    // - Whisper (OpenAI or local whisper.cpp/whisperx): send audio and get transcript
    //   Example (OpenAI): POST to WHISPER_API_URL with Authorization Bearer OPENAI_API_KEY
    // - Vosk (local): run a subprocess or call a local web wrapper at VOSK_MODEL_PATH
    // Below we simulate by using target as a proxy when provided
    transcript = targetSentence || 'I went to the market yesterday.';

    // 2) Forced alignment (Gentle/MFA) for word timings & confidence
    // TODO: Integrate aligner
    // - Gentle: run container and POST transcript + audio; parse words timings
    // - Montreal Forced Aligner: precompute G2P/pron dict and align, then parse CTM/JSON
    const words = transcript.split(/\s+/).filter(Boolean);
    timestamps = distributeTimestamps(words, 3.5);

    // 3) Grammar & spelling check (LanguageTool or OpenAI/GPT)
    try {
      const ltBase = process.env.LT_BASE_URL || 'http://localhost:3000/api/lt';
      const ltResp = await fetch(ltBase, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: transcript, language: 'en-US' }),
      });
      const ltData = await ltResp.json().catch(() => ({ matches: [] }));
      issues = mapLtToMistakes(Array.isArray(ltData?.matches) ? ltData.matches : []);
    } catch (e) {
      // fallback: light heuristic
      if (/yesturday/i.test(transcript)) issues.push({ type: 'Spelling', excerpt: 'yesturday → yesterday' });
    }

    // Build correctedText (very light rewrite using a couple of common typos)
    correctedText = transcript.replace(/\byesturday\b/gi, 'yesterday').replace(/\bteh\b/gi, 'the');

    // 4) Pronunciation analysis (pitch/stress/phoneme)
    // TODO: Extract pitch contour (e.g., pyin/crepe) or send audio to pronunciation model (e.g., wav2vec2-based)
    // Compare to expected contour or TTS of target; compute per-word flags and aggregate score
    // For now, emulate that certain target keywords penalize
    const extraPronIssues = [];
    if (/\bmarket\b/i.test(transcript)) extraPronIssues.push({ type: 'Pronunciation', excerpt: 'Vowel quality in "market"' });
    if (/\byesterday\b/i.test(transcript)) extraPronIssues.push({ type: 'Fluency', excerpt: 'Stress pattern around "yesterday"' });
    issues = [...issues, ...extraPronIssues];

    // 5) Score engine: compute finalScore + normalized mistakes
    const scored = computeScores({ transcript, correctedText, issues, pronunciationScore });

    // Attach approximate timings to mistakes based on word index mapping
    const mistakesWithTimes = scored.mistakes.map((m, i) => ({
      ...m,
      startTime: timestamps[Math.min(i, timestamps.length - 1)]?.start ?? 0,
      endTime: timestamps[Math.min(i, timestamps.length - 1)]?.end ?? 0,
    }));

    // 6) Respond according to frontend schema
    return res.json({
      correctedText,
      mistakes: mistakesWithTimes,
      pronunciationScore: scored.basePronunciation,
      finalScore: scored.finalScore,
      timestamps,
      transcript,
    });
  } catch (err) {
    console.error('analyze error', err);
    return res.status(500).json({ error: 'analyze_failed' });
  } finally {
    // cleanup temp file
    try { fs.unlinkSync(tmpPath); } catch {}
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Node analyze API listening on http://0.0.0.0:${PORT}`);
});
