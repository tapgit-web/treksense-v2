const TelemetryLog = require('../models/TelemetryLog');
const UserLog = require('../models/UserLog');
const User = require('../models/User');
const { canAccessMachine } = require('../middleware/auth');
const { logUserActivity } = require('../utils/auditLogger');
const { computeAuditEntryHash } = require('../utils/cryptoUtils');

// GET /api/compliance/view-data
const getViewData = async (req, res) => {
  try {
    const { machineId, from, to, status = 'all', limit = 300 } = req.query;
    const query = {};

    if (machineId && machineId !== 'ALL') {
      if (!canAccessMachine(req.user, machineId)) {
        return res.status(403).json({ error: 'Access denied for this device' });
      }
      query.machineId = machineId;
    } else if (!req.user.allMachines && req.user.role !== 'admin') {
      query.machineId = { $in: req.user.assignedMachines || [] };
    }

    if (status && status !== 'all') {
      query.approvalStatus = status;
    }

    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to) query.timestamp.$lte = new Date(to);
    }

    const logs = await TelemetryLog.find(query)
      .sort({ timestamp: -1 })
      .limit(Math.min(Number(limit) || 300, 1000))
      .lean();

    return res.status(200).json({ logs, count: logs.length });
  } catch (error) {
    console.error('View data error:', error);
    return res.status(500).json({ error: 'Failed to retrieve compliance data' });
  }
};

// POST /api/compliance/review
const markReviewed = async (req, res) => {
  try {
    const { ids = [], notes = '' } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Select at least one record to mark as reviewed' });
    }

    const result = await TelemetryLog.updateMany(
      { _id: { $in: ids }, approvalStatus: 'pending' },
      {
        $set: {
          approvalStatus: 'reviewed',
          reviewedBy: req.user.email,
          reviewedAt: new Date(),
          approvalNotes: String(notes || '').slice(0, 500),
        },
      }
    );

    await logUserActivity({
      req,
      action: 'REVIEW_DATA',
      target: `${ids.length} records`,
      details: `Marked ${result.modifiedCount} telemetry records as reviewed`,
    });

    return res.status(200).json({
      message: `${result.modifiedCount} record(s) marked as reviewed`,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error('Review data error:', error);
    return res.status(500).json({ error: 'Failed to mark records as reviewed' });
  }
};

// POST /api/compliance/approve (21 CFR Part 11 Electronic Signature)
const approveData = async (req, res) => {
  try {
    const { ids = [], password = '', notes = '' } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Select at least one record to approve' });
    }
    if (!password) {
      return res.status(400).json({ error: 'Password re-authentication is required for FDA 21 CFR electronic sign-off' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isValid = await user.comparePassword(password);
    if (!isValid) {
      await logUserActivity({
        req,
        action: 'APPROVAL_FAILED',
        target: `${ids.length} records`,
        details: 'Electronic signature failed: invalid password',
      });
      return res.status(401).json({ error: 'Invalid password for electronic signature' });
    }

    const now = new Date();
    const result = await TelemetryLog.updateMany(
      { _id: { $in: ids }, approvalStatus: { $in: ['pending', 'reviewed'] } },
      {
        $set: {
          approvalStatus: 'approved',
          approvedBy: user.email,
          approvedAt: now,
          approvalNotes: String(notes || '').slice(0, 500),
        },
      }
    );

    await logUserActivity({
      req,
      action: 'APPROVE_DATA',
      target: `${ids.length} records`,
      details: `Electronic sign-off approved ${result.modifiedCount} records. Notes: ${notes || 'None'}`,
    });

    return res.status(200).json({
      message: `${result.modifiedCount} record(s) electronically approved`,
      modifiedCount: result.modifiedCount,
      approvedBy: user.email,
      approvedAt: now,
    });
  } catch (error) {
    console.error('Approve data error:', error);
    return res.status(500).json({ error: 'Failed to approve records' });
  }
};

// GET /api/compliance/approved-data
const getApprovedData = async (req, res) => {
  try {
    const { machineId, from, to, limit = 300 } = req.query;
    const query = { approvalStatus: 'approved' };

    if (machineId && machineId !== 'ALL') {
      if (!canAccessMachine(req.user, machineId)) {
        return res.status(403).json({ error: 'Access denied for this device' });
      }
      query.machineId = machineId;
    } else if (!req.user.allMachines && req.user.role !== 'admin') {
      query.machineId = { $in: req.user.assignedMachines || [] };
    }

    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to) query.timestamp.$lte = new Date(to);
    }

    const logs = await TelemetryLog.find(query)
      .sort({ approvedAt: -1, timestamp: -1 })
      .limit(Math.min(Number(limit) || 300, 1000))
      .lean();

    return res.status(200).json({ logs, count: logs.length });
  } catch (error) {
    console.error('Approved data error:', error);
    return res.status(500).json({ error: 'Failed to retrieve approved data' });
  }
};

// GET /api/compliance/audit-log
const getAuditLog = async (req, res) => {
  try {
    const { action = 'ALL', email = '', limit = 200 } = req.query;
    const query = {};
    if (action && action !== 'ALL') query.action = action;
    if (email) query.userEmail = { $regex: email.trim(), $options: 'i' };

    const logs = await UserLog.find(query)
      .sort({ sequence: -1, timestamp: -1 })
      .limit(Math.min(Number(limit) || 200, 1000))
      .lean();

    // Verify hash-chain integrity on chained entries
    let chainValid = true;
    let verifiedCount = 0;
    const ascLogs = [...logs].filter((l) => l.sequence > 0 && l.entryHash).sort((a, b) => a.sequence - b.sequence);
    for (let i = 0; i < ascLogs.length; i++) {
      const item = ascLogs[i];
      const expected = computeAuditEntryHash({
        sequence: item.sequence,
        timestamp: item.timestamp,
        userEmail: item.userEmail,
        action: item.action,
        target: item.target,
        details: item.details,
        previousHash: item.previousHash,
      });
      if (expected !== item.entryHash) {
        chainValid = false;
      } else {
        verifiedCount++;
      }
    }

    return res.status(200).json({
      logs,
      integrity: {
        chainValid,
        verifiedCount,
        totalChained: ascLogs.length,
      },
    });
  } catch (error) {
    console.error('Audit log error:', error);
    return res.status(500).json({ error: 'Failed to retrieve audit log' });
  }
};

module.exports = {
  getViewData,
  markReviewed,
  approveData,
  getApprovedData,
  getAuditLog,
};
