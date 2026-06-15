// node-api/routes/user.js
// Example controller: user history
const express = require('express');
const { Pool } = require('pg');

const router = express.Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

router.get('/user/:id/history', async (req, res) => {
  const userId = req.params.id;
  try {
    const { rows } = await pool.query('SELECT * FROM sessions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 200', [userId]);
    res.json({ sessions: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'history_failed' });
  }
});

module.exports = router;
