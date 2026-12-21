const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const {
  getHistoricTrends,
  exportCsvReport,
  exportPdfReport,
  getReportSchedule,
  updateReportSchedule,
} = require('../controllers/reportController');

router.use(requireAuth);
router.get('/trends', getHistoricTrends);
router.get('/csv', exportCsvReport);
router.get('/pdf', exportPdfReport);
router.get('/schedule', getReportSchedule);
router.put('/schedule', updateReportSchedule);

module.exports = router;
