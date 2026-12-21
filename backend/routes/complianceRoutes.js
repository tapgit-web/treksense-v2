const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const {
  getViewData,
  markReviewed,
  approveData,
  getApprovedData,
  getAuditLog,
} = require('../controllers/complianceController');

router.use(requireAuth);
router.get('/view-data', getViewData);
router.post('/review', markReviewed);
router.post('/approve', approveData);
router.get('/approved-data', getApprovedData);
router.get('/audit-log', getAuditLog);

module.exports = router;
