const { pool } = require('../config/db');
const LIMITS = require('../config/limits');

// Resets user counts if it's a new day
async function resetIfNewDay(userId) {
  await pool.query(`
    UPDATE users
    SET image_count = 0, chat_count = 0, last_reset = CURRENT_DATE
    WHERE id = $1 AND last_reset < CURRENT_DATE
  `, [userId]);
}

// Resets guest counts if it's a new day
async function resetGuestIfNewDay(ip) {
  await pool.query(`
    UPDATE guest_usage
    SET chat_count = 0, last_reset = CURRENT_DATE
    WHERE ip = $1 AND last_reset < CURRENT_DATE
  `, [ip]);
}

// Middleware factory: checkLimit('image') or checkLimit('chat')
function checkLimit(type) {
  return async (req, res, next) => {
    try {
      // ── GUEST (no token) ──────────────────────────────────────────
      if (!req.user) {
        if (type === 'image') {
          return res.status(403).json({
            error: 'Image generation requires an account. Please register or login.',
            upgrade: true,
          });
        }

        const ip = req.ip || req.connection.remoteAddress;
        const limit = LIMITS.guest.chat;

        // Upsert guest row
        await pool.query(`
          INSERT INTO guest_usage (ip, chat_count, last_reset)
          VALUES ($1, 0, CURRENT_DATE)
          ON CONFLICT (ip) DO NOTHING
        `, [ip]);

        await resetGuestIfNewDay(ip);

        const { rows } = await pool.query(
          'SELECT chat_count FROM guest_usage WHERE ip = $1', [ip]
        );
        const count = rows[0]?.chat_count || 0;

        if (count >= limit) {
          return res.status(429).json({
            error: `Guest chat limit reached (${limit}/day). Create a free account for more.`,
            limit,
            used: count,
            upgrade: true,
          });
        }

        // Increment and continue
        await pool.query(
          'UPDATE guest_usage SET chat_count = chat_count + 1 WHERE ip = $1', [ip]
        );
        return next();
      }

      // ── LOGGED IN ─────────────────────────────────────────────────
      await resetIfNewDay(req.user.id);

      const { rows } = await pool.query(
        'SELECT plan, image_count, chat_count FROM users WHERE id = $1',
        [req.user.id]
      );
      const user = rows[0];
      const plan = user.plan || 'free';
      const limit = LIMITS[plan][type];
      const used = type === 'image' ? user.image_count : user.chat_count;

      if (used >= limit) {
        return res.status(429).json({
          error: `${type === 'image' ? 'Image' : 'Chat'} limit reached (${limit}/day) on ${plan} plan.`,
          plan,
          limit,
          used,
          upgrade: plan !== 'premium',
        });
      }

      // Increment counter
      const col = type === 'image' ? 'image_count' : 'chat_count';
      await pool.query(
        `UPDATE users SET ${col} = ${col} + 1 WHERE id = $1`, [req.user.id]
      );

      next();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
}

module.exports = { checkLimit };