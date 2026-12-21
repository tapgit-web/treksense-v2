const mongoose = require('mongoose');

const tempTrekConfigSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: 'temptrek_global',
    },
    license: {
      isActivated: { type: Boolean, default: true },
      instanceId: { type: String, default: 'TT-CLOUD-2026-001' },
      licenseKey: { type: String, default: 'TTK-PRO-2026-CLOUD-VALID' },
      tenantName: { type: String, default: 'TempTrek Cloud Organization' },
      activatedAt: { type: Date, default: Date.now },
    },
    company: {
      name: { type: String, default: 'TempTrek Environmental Systems' },
      address: { type: String, default: 'Suite 400, Compliance Park, Tech City' },
      phone: { type: String, default: '+1 (555) 019-2834' },
      email: { type: String, default: 'compliance@temptrek.io' },
      logoDataUrl: { type: String, default: '' },
    },
    emailConfig: {
      enabled: { type: Boolean, default: false },
      host: { type: String, default: '' },
      port: { type: Number, default: 587 },
      secure: { type: Boolean, default: false }, // true for 465 SSL, false for STARTTLS
      requireTLS: { type: Boolean, default: true },
      rejectUnauthorized: { type: Boolean, default: true },
      username: { type: String, default: '' },
      encryptedPassword: { type: mongoose.Schema.Types.Mixed, default: null },
      fromAddress: { type: String, default: '' },
      recipients: { type: [String], default: [] },
      alertOnBreach: { type: Boolean, default: true },
      scheduledReportEnabled: { type: Boolean, default: false },
      scheduledReportCron: { type: String, default: '0 8 * * *' },
      lastScheduledRunAt: { type: Date, default: null },
    },
    smsConfig: {
      enabled: { type: Boolean, default: false },
      provider: { type: String, default: 'webhook' }, // webhook | twilio
      endpointUrl: { type: String, default: '' },
      accountSid: { type: String, default: '' },
      encryptedAuthToken: { type: mongoose.Schema.Types.Mixed, default: null },
      senderNumber: { type: String, default: '' },
      recipients: { type: [String], default: [] },
      alertOnBreach: { type: Boolean, default: true },
    },
    backupConfig: {
      autoBackupEnabled: { type: Boolean, default: false },
      intervalHours: { type: Number, default: 24 },
      maxBackupCount: { type: Number, default: 10 },
      maxStorageMb: { type: Number, default: 500 },
      destinationLabel: { type: String, default: 'Cloud Encrypted Vault' },
      lastBackupAt: { type: Date, default: null },
    },
    backupHistory: {
      type: [
        {
          backupId: String,
          createdAt: Date,
          createdBy: String,
          sizeBytes: Number,
          recordCounts: mongoose.Schema.Types.Mixed,
          status: String,
        },
      ],
      default: [],
    },
    channelPrecision: {
      type: Number,
      default: 2,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model('TempTrekConfig', tempTrekConfigSchema);
