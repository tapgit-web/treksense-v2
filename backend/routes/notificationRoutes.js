const express = require('express');
const router = express.Router();
const { requireAuth, requireAdmin } = require('../middleware/auth');
const {
  getEmailConfig,
  updateEmailConfig,
  sendTestEmail,
  getSmsConfig,
  updateSmsConfig,
  sendTestSms,
  getNotificationLogs,
} = require('../controllers/notificationController');

router.use(requireAuth);
router.get('/email', getEmailConfig);
router.put('/email', requireAdmin, updateEmailConfig);
router.post('/email/test', requireAdmin, sendTestEmail);
router.get('/sms', getSmsConfig);
router.put('/sms', requireAdmin, updateSmsConfig);
router.post('/sms/test', requireAdmin, sendTestSms);
router.get('/logs', getNotificationLogs);

module.exports = router;
