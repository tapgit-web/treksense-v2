const mongoose = require('mongoose');
const UserLog = require('../models/UserLog');
const { computeAuditEntryHash } = require('./cryptoUtils');

/**
 * Non-blocking tamper-evident hash-chained audit logger storing actions in `userlogs`.
 */
const logUserActivity = async ({
  req = null,
  userEmail,
  userRole = '',
  action,
  target = '',
  details = '',
}) => {
  try {
    if (mongoose.connection.readyState !== 1) return;

    const email = (userEmail || req?.user?.email || 'system').trim().toLowerCase();
    if (!email || !action) return;

    const role = userRole || req?.user?.role || 'user';
    const forwarded = req?.headers?.['x-forwarded-for'];
    const ipAddress =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
      req?.ip ||
      req?.socket?.remoteAddress ||
      '';
    const userAgent = (req?.headers?.['user-agent'] || '').slice(0, 200);

    const lastEntry = await UserLog.findOne({}).sort({ sequence: -1, timestamp: -1 }).lean();
    const sequence = (lastEntry?.sequence || 0) + 1;
    const previousHash = lastEntry?.entryHash || 'GENESIS';
    const timestamp = new Date();

    const entryHash = computeAuditEntryHash({
      sequence,
      timestamp,
      userEmail: email,
      action,
      target: String(target || ''),
      details: String(details || ''),
      previousHash,
    });

    await UserLog.create({
      userEmail: email,
      userRole: role,
      action,
      target: String(target || ''),
      details: String(details || ''),
      ipAddress,
      userAgent,
      sequence,
      previousHash,
      entryHash,
      timestamp,
    });
  } catch (err) {
    console.warn('⚠️ [AuditLog] Failed to save user log:', err.message);
  }
};

module.exports = { logUserActivity };
