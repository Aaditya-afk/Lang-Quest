// node-api/routes/session.js
// Example controller: store a session run
const express = require('express');
const { Pool } = require('pg');

const router = express.Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

router.post('/session', async (req, res) => {
  const { userId = null, targetSentence, transcript = null, correctedText = null, pronunciationScore = null, finalScore = null } = req.body || {};
  if (!targetSentence) return res.status(400).json({ error: 'targetSentence_required' });
  try {
    const sql = `INSERT INTO sessions(user_id, target_sentence, transcript, corrected_text, pronunciation_score, final_score) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`;
    const { rows } = await pool.query(sql, [userId, targetSentence, transcript, correctedText, pronunciationScore, finalScore]);
    res.json({ id: rows[0].id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'session_store_failed' });
  }
});

module.exports = router;
