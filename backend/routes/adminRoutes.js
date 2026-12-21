const express = require('express');
const router = express.Router();
const { requireAuth, requireAdmin } = require('../middleware/auth');
const {
  getLicenseStatus,
  activateLicense,
  getCompanyDetails,
  updateCompanyDetails,
  updateDeviceChannelConfig,
  exportDevicesJson,
  importDevicesJson,
  getBackupConfig,
  updateBackupConfig,
  createEncryptedBackup,
  restoreEncryptedBackup,
} = require('../controllers/adminController');

router.get('/license', getLicenseStatus);
router.post('/license', activateLicense);

router.use(requireAuth);
router.get('/company', getCompanyDetails);
router.put('/company', requireAdmin, updateCompanyDetails);

router.put('/devices/:machineId/channels', requireAdmin, updateDeviceChannelConfig);
router.get('/devices/export', requireAdmin, exportDevicesJson);
router.post('/devices/import', requireAdmin, importDevicesJson);

router.get('/backup/config', requireAdmin, getBackupConfig);
router.put('/backup/config', requireAdmin, updateBackupConfig);
router.post('/backup/create', requireAdmin, createEncryptedBackup);
router.post('/backup/restore', requireAdmin, restoreEncryptedBackup);

module.exports = router;
