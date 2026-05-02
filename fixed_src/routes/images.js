const router = require('express').Router();
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { checkLimit } = require('../middleware/rateLimit');
const { generate, getHistory } = require('../controllers/imageController');
router.post('/generate', optionalAuth, generate);
router.get('/history', requireAuth, getHistory);
module.exports = router;