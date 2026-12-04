const router = require('express').Router();
const newsletterController = require('../controllers/newsletter.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/admin.middleware');

// Public route: Subscribe / Unsubscribe to newsletter
router.post('/subscribe', newsletterController.subscribe);
router.get('/unsubscribe', newsletterController.unsubscribe);
router.post('/unsubscribe', newsletterController.unsubscribe);

// Admin route: View subscribers
router.get('/subscribers', authenticate, requireAdmin, newsletterController.getSubscribers);

module.exports = router;
