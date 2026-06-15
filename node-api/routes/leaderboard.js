// node-api/routes/leaderboard.js
// Example Express controller using pg (configure via DATABASE_URL)
const express = require('express');
const { Pool } = require('pg');

const router = express.Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

router.get('/leaderboard', async (req, res) => {
  const period = (req.query.period || 'all').toString();
  try {
    let interval = null;
    if (period === 'daily') interval = "1 day";
    else if (period === 'weekly') interval = "7 days";

    const where = interval ? `WHERE created_at >= now() - interval '${interval}'` : '';
    const sql = `SELECT user_id, AVG(value) AS avg_score, COUNT(*) AS plays FROM scores ${where} GROUP BY user_id ORDER BY avg_score DESC LIMIT 100`;
    const { rows } = await pool.query(sql);
    res.json({ period, rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'leaderboard_failed' });
  }
});

module.exports = router;
