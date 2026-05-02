const router = require('express').Router();

const { optionalAuth, requireAuth } = require('../middleware/auth');
const { checkLimit } = require('../middleware/rateLimit');
const { sendMessage, getHistory } = require('../controllers/chatController');

router.post('/message', optionalAuth, checkLimit('chat'), sendMessage);
router.get('/history', requireAuth, getHistory);
module.exports = router; 