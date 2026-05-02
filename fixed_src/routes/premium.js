const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { pool } = require('../config/db');

// Simulate upgrade (replace with Stripe in production)
router.post('/upgrade', requireAuth, async (req, res) => {
  try {
    await pool.query(
      'UPDATE users SET plan = $1 WHERE id = $2',
      ['premium', req.user.id]
    );
    res.json({ message: 'Upgraded to premium!', plan: 'premium' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Check current plan + usage
router.get('/status', requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT plan, image_count, chat_count, last_reset FROM users WHERE id = $1',
    [req.user.id]
  );
  const LIMITS = require('../config/limits');
  const user = rows[0];
  const plan = user.plan;
  res.json({
    plan,
    usage: {
      image: { used: user.image_count, limit: LIMITS[plan].image },
      chat:  { used: user.chat_count,  limit: LIMITS[plan].chat },
    },
    reset: user.last_reset,
  });
});

module.exports = router;