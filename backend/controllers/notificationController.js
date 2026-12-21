const nodemailer = require('nodemailer');
const TempTrekConfig = require('../models/TempTrekConfig');
const NotificationLog = require('../models/NotificationLog');
const { encryptAESGCM, decryptAESGCM } = require('../utils/cryptoUtils');
const { logUserActivity } = require('../utils/auditLogger');

const getOrCreateConfig = async () => {
  let cfg = await TempTrekConfig.findById('temptrek_global');
  if (!cfg) {
    cfg = await TempTrekConfig.create({ _id: 'temptrek_global' });
  }
  return cfg;
};

// GET /api/notifications/email
const getEmailConfig = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    const e = cfg.emailConfig || {};
    return res.status(200).json({
      emailConfig: {
        enabled: Boolean(e.enabled),
        host: e.host || '',
        port: e.port || 587,
        secure: Boolean(e.secure),
        requireTLS: e.requireTLS !== false,
        rejectUnauthorized: e.rejectUnauthorized !== false,
        username: e.username || '',
        hasPassword: Boolean(e.encryptedPassword),
        fromAddress: e.fromAddress || '',
        recipients: e.recipients || [],
        alertOnBreach: e.alertOnBreach !== false,
        scheduledReportEnabled: Boolean(e.scheduledReportEnabled),
        scheduledReportCron: e.scheduledReportCron || '0 8 * * *',
      },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load email configuration' });
  }
};

// PUT /api/notifications/email
const updateEmailConfig = async (req, res) => {
  try {
    const {
      enabled,
      host,
      port,
      secure,
      requireTLS,
      rejectUnauthorized,
      username,
      password,
      fromAddress,
      recipients,
      alertOnBreach,
    } = req.body;

    const cfg = await getOrCreateConfig();
    const numericPort = Number(port) || 587;

    // Enforce strict TLS / STARTTLS for non-465 ports (no plaintext credential fallback)
    const useSecure = numericPort === 465 ? true : Boolean(secure);
    const useRequireTLS = numericPort !== 465 ? true : Boolean(requireTLS);

    cfg.emailConfig.enabled = Boolean(enabled);
    cfg.emailConfig.host = String(host || '').trim();
    cfg.emailConfig.port = numericPort;
    cfg.emailConfig.secure = useSecure;
    cfg.emailConfig.requireTLS = useRequireTLS;
    cfg.emailConfig.rejectUnauthorized = rejectUnauthorized !== false;
    cfg.emailConfig.username = String(username || '').trim();
    if (password && String(password).trim() !== '') {
      cfg.emailConfig.encryptedPassword = encryptAESGCM(String(password));
    }
    cfg.emailConfig.fromAddress = String(fromAddress || username || '').trim();
    cfg.emailConfig.recipients = Array.isArray(recipients)
      ? recipients.map((r) => String(r).trim()).filter(Boolean)
      : String(recipients || '')
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean);
    cfg.emailConfig.alertOnBreach = alertOnBreach !== false;

    await cfg.save();

    await logUserActivity({
      req,
      action: 'UPDATE_EMAIL_CONFIG',
      target: cfg.emailConfig.host || 'SMTP',
      details: `Updated SMTP config (port ${numericPort}, TLS enforced, ${cfg.emailConfig.recipients.length} recipients)`,
    });

    return res.status(200).json({ message: 'Email configuration saved securely' });
  } catch (error) {
    console.error('Update email config error:', error);
    return res.status(500).json({ error: 'Failed to save email configuration' });
  }
};

// POST /api/notifications/email/test
const sendTestEmail = async (req, res) => {
  try {
    const { recipient } = req.body;
    const cfg = await getOrCreateConfig();
    const e = cfg.emailConfig;
    const target = (recipient || e.recipients?.[0] || req.user.email || '').trim();

    if (!target) {
      return res.status(400).json({ error: 'Please specify a recipient email address' });
    }

    let status = 'simulated';
    let errorMsg = '';

    if (e.enabled && e.host && e.username && e.encryptedPassword) {
      try {
        const pass = decryptAESGCM(e.encryptedPassword);
        const transporter = nodemailer.createTransport({
          host: e.host,
          port: e.port || 587,
          secure: e.port === 465 || Boolean(e.secure),
          requireTLS: e.port !== 465,
          tls: {
            rejectUnauthorized: e.rejectUnauthorized !== false,
          },
          auth: {
            user: e.username,
            pass,
          },
        });

        await transporter.sendMail({
          from: e.fromAddress || e.username,
          to: target,
          subject: 'TempTrek Environmental Monitoring — SMTP Test Alert',
          text: `This is a test compliance alert from TempTrek.\nTriggered by: ${req.user.email}\nTimestamp: ${new Date().toISOString()}`,
        });
        status = 'sent';
      } catch (err) {
        status = 'failed';
        errorMsg = err.message;
      }
    }

    await NotificationLog.create({
      channel: 'email',
      recipient: target,
      subject: 'TempTrek Environmental Monitoring — SMTP Test Alert',
      message: status === 'simulated'
        ? 'Simulated test email (SMTP not enabled or credentials not configured)'
        : 'SMTP test alert dispatched',
      status,
      error: errorMsg,
      triggeredBy: req.user.email,
    });

    if (status === 'failed') {
      return res.status(502).json({ error: `SMTP delivery failed: ${errorMsg}` });
    }

    return res.status(200).json({
      message: status === 'sent' ? `Test email sent to ${target}` : `Test email logged (simulated mode) for ${target}`,
      status,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to send test email' });
  }
};

// GET /api/notifications/sms
const getSmsConfig = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    const s = cfg.smsConfig || {};
    return res.status(200).json({
      smsConfig: {
        enabled: Boolean(s.enabled),
        provider: s.provider || 'webhook',
        endpointUrl: s.endpointUrl || '',
        accountSid: s.accountSid || '',
        hasAuthToken: Boolean(s.encryptedAuthToken),
        senderNumber: s.senderNumber || '',
        recipients: s.recipients || [],
        alertOnBreach: s.alertOnBreach !== false,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load SMS configuration' });
  }
};

// PUT /api/notifications/sms
const updateSmsConfig = async (req, res) => {
  try {
    const { enabled, provider, endpointUrl, accountSid, authToken, senderNumber, recipients, alertOnBreach } = req.body;
    const cfg = await getOrCreateConfig();

    cfg.smsConfig.enabled = Boolean(enabled);
    cfg.smsConfig.provider = provider || 'webhook';
    cfg.smsConfig.endpointUrl = String(endpointUrl || '').trim();
    cfg.smsConfig.accountSid = String(accountSid || '').trim();
    if (authToken && String(authToken).trim() !== '') {
      cfg.smsConfig.encryptedAuthToken = encryptAESGCM(String(authToken));
    }
    cfg.smsConfig.senderNumber = String(senderNumber || '').trim();
    cfg.smsConfig.recipients = Array.isArray(recipients)
      ? recipients.map((r) => String(r).trim()).filter(Boolean)
      : String(recipients || '')
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean);
    cfg.smsConfig.alertOnBreach = alertOnBreach !== false;

    await cfg.save();

    await logUserActivity({
      req,
      action: 'UPDATE_SMS_CONFIG',
      target: cfg.smsConfig.provider,
      details: `Updated SMS gateway config (${cfg.smsConfig.recipients.length} recipients)`,
    });

    return res.status(200).json({ message: 'SMS gateway configuration saved securely' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to save SMS configuration' });
  }
};

// POST /api/notifications/sms/test
const sendTestSms = async (req, res) => {
  try {
    const { recipient } = req.body;
    const cfg = await getOrCreateConfig();
    const s = cfg.smsConfig;
    const target = (recipient || s.recipients?.[0] || '').trim();

    if (!target) {
      return res.status(400).json({ error: 'Please specify a recipient phone number' });
    }

    let status = 'simulated';
    let errorMsg = '';

    if (s.enabled && s.endpointUrl) {
      try {
        const resp = await fetch(s.endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: target,
            from: s.senderNumber,
            message: `TempTrek SMS Test Alert (${new Date().toISOString()})`,
          }),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        status = 'sent';
      } catch (err) {
        status = 'failed';
        errorMsg = err.message;
      }
    }

    await NotificationLog.create({
      channel: 'sms',
      recipient: target,
      subject: 'SMS Test Alert',
      message: `TempTrek SMS Test Alert triggered by ${req.user.email}`,
      status,
      error: errorMsg,
      triggeredBy: req.user.email,
    });

    if (status === 'failed') {
      return res.status(502).json({ error: `SMS gateway failed: ${errorMsg}` });
    }

    return res.status(200).json({
      message: status === 'sent' ? `Test SMS sent to ${target}` : `Test SMS logged (simulated mode) for ${target}`,
      status,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to send test SMS' });
  }
};

// GET /api/notifications/logs
const getNotificationLogs = async (req, res) => {
  try {
    const { channel = 'all', limit = 100 } = req.query;
    const query = {};
    if (channel === 'email' || channel === 'sms') query.channel = channel;

    const logs = await NotificationLog.find(query)
      .sort({ timestamp: -1 })
      .limit(Math.min(Number(limit) || 100, 500))
      .lean();

    return res.status(200).json({ logs });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch notification logs' });
  }
};

module.exports = {
  getEmailConfig,
  updateEmailConfig,
  sendTestEmail,
  getSmsConfig,
  updateSmsConfig,
  sendTestSms,
  getNotificationLogs,
};
