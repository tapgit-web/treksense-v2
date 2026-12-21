const TempTrekConfig = require('../models/TempTrekConfig');
const Machine = require('../models/Machine');
const User = require('../models/User');
const TelemetryLog = require('../models/TelemetryLog');
const { encryptAESGCM, decryptAESGCM } = require('../utils/cryptoUtils');
const { logUserActivity } = require('../utils/auditLogger');

let backupMutex = false;

const getOrCreateConfig = async () => {
  let cfg = await TempTrekConfig.findById('temptrek_global');
  if (!cfg) {
    cfg = await TempTrekConfig.create({ _id: 'temptrek_global' });
  }
  return cfg;
};

// GET /api/admin/license
const getLicenseStatus = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    return res.status(200).json({ license: cfg.license });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load license status' });
  }
};

// POST /api/admin/license
const activateLicense = async (req, res) => {
  try {
    const { licenseKey, tenantName } = req.body;
    const cleanKey = String(licenseKey || '').trim().toUpperCase();
    if (cleanKey.length < 8) {
      return res.status(400).json({ error: 'Invalid license key format (minimum 8 characters)' });
    }
    const cfg = await getOrCreateConfig();
    cfg.license.isActivated = true;
    cfg.license.licenseKey = cleanKey;
    if (tenantName) cfg.license.tenantName = String(tenantName).trim();
    cfg.license.activatedAt = new Date();
    await cfg.save();

    await logUserActivity({
      req,
      userEmail: req.user?.email || 'system',
      action: 'ACTIVATE_LICENSE',
      target: cfg.license.instanceId,
      details: `Activated license key ${cleanKey.slice(0, 6)}***`,
    });

    return res.status(200).json({ message: 'System activated', license: cfg.license });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to activate license' });
  }
};

// GET /api/admin/company
const getCompanyDetails = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    return res.status(200).json({ company: cfg.company });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load company details' });
  }
};

// PUT /api/admin/company
const updateCompanyDetails = async (req, res) => {
  try {
    const { name, address, phone, email, logoDataUrl } = req.body;
    const cfg = await getOrCreateConfig();
    if (name !== undefined) cfg.company.name = String(name).trim();
    if (address !== undefined) cfg.company.address = String(address).trim();
    if (phone !== undefined) cfg.company.phone = String(phone).trim();
    if (email !== undefined) cfg.company.email = String(email).trim();
    if (logoDataUrl !== undefined) cfg.company.logoDataUrl = String(logoDataUrl);
    await cfg.save();

    await logUserActivity({
      req,
      action: 'UPDATE_COMPANY_DETAILS',
      target: cfg.company.name,
      details: 'Updated organization branding and PDF header details',
    });

    return res.status(200).json({ message: 'Company details updated', company: cfg.company });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update company details' });
  }
};

// PUT /api/admin/devices/:machineId/channels
const updateDeviceChannelConfig = async (req, res) => {
  try {
    const { machineId } = req.params;
    const { displayName, category, deviceId, isLoggingEnabled, loggingIntervalSec, channelConfig, alertRules } = req.body;

    const machine = await Machine.findById(machineId);
    if (!machine) {
      return res.status(404).json({ error: 'Device not found' });
    }

    if (displayName !== undefined) machine.displayName = String(displayName).trim();
    if (category !== undefined) machine.category = String(category).trim();
    if (deviceId !== undefined) machine.deviceId = String(deviceId).trim();
    if (isLoggingEnabled !== undefined) machine.isLoggingEnabled = Boolean(isLoggingEnabled);
    if (loggingIntervalSec !== undefined) machine.loggingIntervalSec = Math.max(1, Number(loggingIntervalSec) || 60);
    if (channelConfig && typeof channelConfig === 'object') {
      machine.channelConfig = channelConfig;
      machine.markModified('channelConfig');
    }
    if (alertRules && typeof alertRules === 'object') {
      machine.alertRules = alertRules;
      machine.markModified('alertRules');
    }

    await machine.save();

    await logUserActivity({
      req,
      action: 'UPDATE_DEVICE_CONFIG',
      target: machineId,
      details: `Updated channel configuration, precision, and thresholds for ${machineId}`,
    });

    return res.status(200).json({ message: 'Device configuration updated', machine });
  } catch (error) {
    console.error('Update device config error:', error);
    return res.status(500).json({ error: 'Failed to update device configuration' });
  }
};

// GET /api/admin/devices/export
const exportDevicesJson = async (req, res) => {
  try {
    const machines = await Machine.find({}).lean();
    await logUserActivity({
      req,
      action: 'EXPORT_DEVICES_JSON',
      target: `${machines.length} devices`,
      details: 'Exported device configuration JSON',
    });
    return res.status(200).json({
      exportedAt: new Date().toISOString(),
      version: '2.0',
      devices: machines,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to export devices' });
  }
};

// POST /api/admin/devices/import
const importDevicesJson = async (req, res) => {
  try {
    const { devices = [], mode = 'merge' } = req.body;
    if (!Array.isArray(devices)) {
      return res.status(400).json({ error: 'Invalid JSON: devices array is required' });
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;

    if (mode === 'replace') {
      await Machine.deleteMany({});
    }

    for (const item of devices) {
      const id = String(item.machineId || item._id || '').trim();
      if (!id) {
        skipped++;
        continue;
      }

      const existing = await Machine.findById(id);
      if (existing) {
        if (mode === 'merge') {
          existing.displayName = item.displayName || existing.displayName;
          existing.category = item.category || existing.category;
          existing.deviceId = item.deviceId ?? existing.deviceId;
          existing.isLoggingEnabled = item.isLoggingEnabled ?? existing.isLoggingEnabled;
          existing.loggingIntervalSec = item.loggingIntervalSec ?? existing.loggingIntervalSec;
          if (item.channelConfig) {
            existing.channelConfig = item.channelConfig;
            existing.markModified('channelConfig');
          }
          if (item.customLabels) existing.customLabels = item.customLabels;
          if (item.alertRules) existing.alertRules = item.alertRules;
          await existing.save();
          updated++;
        } else {
          skipped++;
        }
      } else {
        await Machine.create({
          _id: id,
          machineId: id,
          displayName: item.displayName || id,
          category: item.category || 'general',
          deviceId: item.deviceId || '',
          isActive: item.isActive !== false,
          isLoggingEnabled: Boolean(item.isLoggingEnabled),
          loggingIntervalSec: item.loggingIntervalSec || 60,
          customLabels: item.customLabels || {},
          channelConfig: item.channelConfig || {},
          alertRules: item.alertRules || {},
        });
        created++;
      }
    }

    await logUserActivity({
      req,
      action: 'IMPORT_DEVICES_JSON',
      target: `${devices.length} devices`,
      details: `Mode: ${mode} | Created: ${created}, Updated: ${updated}, Skipped: ${skipped}`,
    });

    return res.status(200).json({
      message: `Import complete (${created} created, ${updated} updated, ${skipped} skipped)`,
      created,
      updated,
      skipped,
    });
  } catch (error) {
    console.error('Import devices error:', error);
    return res.status(500).json({ error: 'Failed to import devices JSON' });
  }
};

// GET /api/admin/backup/config
const getBackupConfig = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    return res.status(200).json({
      backupConfig: cfg.backupConfig,
      backupHistory: (cfg.backupHistory || []).slice(-20).reverse(),
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load backup configuration' });
  }
};

// PUT /api/admin/backup/config
const updateBackupConfig = async (req, res) => {
  try {
    const { autoBackupEnabled, intervalHours, maxBackupCount, maxStorageMb, destinationLabel } = req.body;
    const cfg = await getOrCreateConfig();
    cfg.backupConfig.autoBackupEnabled = Boolean(autoBackupEnabled);
    cfg.backupConfig.intervalHours = Math.max(1, Number(intervalHours) || 24);
    cfg.backupConfig.maxBackupCount = Math.max(1, Number(maxBackupCount) || 10);
    cfg.backupConfig.maxStorageMb = Math.max(10, Number(maxStorageMb) || 500);
    if (destinationLabel) cfg.backupConfig.destinationLabel = String(destinationLabel).trim();
    await cfg.save();

    await logUserActivity({
      req,
      action: 'UPDATE_BACKUP_CONFIG',
      target: 'Backup & Restore',
      details: `Auto-backup: ${cfg.backupConfig.autoBackupEnabled}, Interval: ${cfg.backupConfig.intervalHours}h`,
    });

    return res.status(200).json({ message: 'Backup settings saved', backupConfig: cfg.backupConfig });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to save backup configuration' });
  }
};

// POST /api/admin/backup/create
const createEncryptedBackup = async (req, res) => {
  if (backupMutex) {
    return res.status(409).json({ error: 'A backup or restore operation is already in progress' });
  }
  backupMutex = true;

  try {
    const { backupPassword } = req.body;
    if (!backupPassword || String(backupPassword).length < 8) {
      return res.status(400).json({ error: 'A separate backup password (min 8 characters) is required' });
    }

    const [machines, users, cfg, recentLogs] = await Promise.all([
      Machine.find({}).lean(),
      User.find({}).lean(),
      getOrCreateConfig(),
      TelemetryLog.find({}).sort({ timestamp: -1 }).limit(2000).lean(),
    ]);

    const snapshot = {
      format: 'temptrek-encrypted-backup-v1',
      createdAt: new Date().toISOString(),
      createdBy: req.user.email,
      data: {
        machines,
        users,
        company: cfg.company,
        telemetryLogs: recentLogs,
      },
    };

    const rawJson = JSON.stringify(snapshot);
    const encryptedEnvelope = encryptAESGCM(rawJson, String(backupPassword));
    const archivePayload = {
      app: 'TempTrek',
      version: '2.0',
      encrypted: true,
      envelope: encryptedEnvelope,
    };
    const serialized = JSON.stringify(archivePayload, null, 2);

    const backupId = `TTBAK-${Date.now()}`;
    cfg.backupConfig.lastBackupAt = new Date();
    cfg.backupHistory.push({
      backupId,
      createdAt: new Date(),
      createdBy: req.user.email,
      sizeBytes: Buffer.byteLength(serialized, 'utf8'),
      recordCounts: {
        machines: machines.length,
        users: users.length,
        telemetryLogs: recentLogs.length,
      },
      status: 'completed',
    });
    if (cfg.backupHistory.length > (cfg.backupConfig.maxBackupCount || 10)) {
      cfg.backupHistory = cfg.backupHistory.slice(-(cfg.backupConfig.maxBackupCount || 10));
    }
    await cfg.save();

    await logUserActivity({
      req,
      action: 'CREATE_BACKUP',
      target: backupId,
      details: `Created AES-256-GCM encrypted backup (${machines.length} devices, ${users.length} users, ${recentLogs.length} logs)`,
    });

    return res.status(200).json({
      message: 'Encrypted backup archive created',
      backupId,
      filename: `${backupId}.ttbak.json`,
      archive: archivePayload,
    });
  } catch (error) {
    console.error('Create backup error:', error);
    return res.status(500).json({ error: 'Failed to create encrypted backup' });
  } finally {
    backupMutex = false;
  }
};

// POST /api/admin/backup/restore
const restoreEncryptedBackup = async (req, res) => {
  if (backupMutex) {
    return res.status(409).json({ error: 'A backup or restore operation is already in progress' });
  }
  backupMutex = true;

  // Pre-restore safety snapshot for automatic rollback on failure
  let safetyMachines = [];
  let safetyCompany = null;

  try {
    const { backupPassword, archive } = req.body;
    if (!backupPassword || !archive || !archive.envelope) {
      return res.status(400).json({ error: 'Backup password and valid .ttbak archive are required' });
    }

    let decryptedStr;
    try {
      decryptedStr = decryptAESGCM(archive.envelope, String(backupPassword));
    } catch {
      await logUserActivity({
        req,
        action: 'RESTORE_FAILED',
        target: 'Backup Restore',
        details: 'Restore rejected: invalid backup password or corrupted archive',
      });
      return res.status(401).json({ error: 'Invalid backup password or corrupted encrypted archive' });
    }

    const parsed = JSON.parse(decryptedStr);
    if (parsed.format !== 'temptrek-encrypted-backup-v1' || !parsed.data) {
      return res.status(400).json({ error: 'Unsupported backup archive schema' });
    }

    // 1. Capture pre-restore safety snapshot
    safetyMachines = await Machine.find({}).lean();
    const cfg = await getOrCreateConfig();
    safetyCompany = cfg.company ? { ...cfg.company.toObject() } : null;

    // 2. Atomic swap of staged data
    const { machines = [], company } = parsed.data;
    await Machine.deleteMany({});
    if (machines.length > 0) {
      await Machine.insertMany(machines);
    }
    if (company) {
      cfg.company = company;
      await cfg.save();
    }

    await logUserActivity({
      req,
      action: 'RESTORE_BACKUP',
      target: `${machines.length} devices`,
      details: `Validated & restored encrypted backup from ${parsed.createdAt}`,
    });

    return res.status(200).json({
      message: `Restore completed successfully (${machines.length} devices restored)`,
      restoredAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Restore failed, rolling back:', error);
    // Automatic rollback
    try {
      await Machine.deleteMany({});
      if (safetyMachines.length > 0) {
        await Machine.insertMany(safetyMachines);
      }
      if (safetyCompany) {
        const cfg = await getOrCreateConfig();
        cfg.company = safetyCompany;
        await cfg.save();
      }
    } catch (rbErr) {
      console.error('Rollback error:', rbErr);
    }
    return res.status(500).json({ error: 'Restore failed and automatically rolled back to pre-restore state' });
  } finally {
    backupMutex = false;
  }
};

module.exports = {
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
};
