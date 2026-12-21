const PDFDocument = require('pdfkit');
const TelemetryLog = require('../models/TelemetryLog');
const Machine = require('../models/Machine');
const TempTrekConfig = require('../models/TempTrekConfig');
const { canAccessMachine } = require('../middleware/auth');
const { logUserActivity } = require('../utils/auditLogger');

const getOrCreateConfig = async () => {
  let cfg = await TempTrekConfig.findById('temptrek_global');
  if (!cfg) {
    cfg = await TempTrekConfig.create({ _id: 'temptrek_global' });
  }
  return cfg;
};

// GET /api/reports/trends
const getHistoricTrends = async (req, res) => {
  try {
    const { machineId, from, to, limit = 500 } = req.query;
    if (!machineId) {
      return res.status(400).json({ error: 'machineId is required' });
    }
    if (!canAccessMachine(req.user, machineId)) {
      return res.status(403).json({ error: 'Access denied for this device' });
    }

    const query = { machineId };
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to) query.timestamp.$lte = new Date(to);
    }

    const logs = await TelemetryLog.find(query)
      .sort({ timestamp: 1 })
      .limit(Math.min(Number(limit) || 500, 2000))
      .lean();

    const machine = await Machine.findById(machineId).lean();

    return res.status(200).json({
      machine,
      points: logs,
    });
  } catch (error) {
    console.error('Historic trends error:', error);
    return res.status(500).json({ error: 'Failed to load historic trends' });
  }
};

// GET /api/reports/csv
const exportCsvReport = async (req, res) => {
  try {
    const { machineId, from, to, channels = '' } = req.query;
    if (!machineId) {
      return res.status(400).json({ error: 'machineId is required' });
    }
    if (!canAccessMachine(req.user, machineId)) {
      return res.status(403).json({ error: 'Access denied for this device' });
    }

    const query = { machineId };
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to) query.timestamp.$lte = new Date(to);
    }

    const logs = await TelemetryLog.find(query).sort({ timestamp: -1 }).limit(5000).lean();
    const selectedChannels = channels
      ? channels.split(',').map((c) => c.trim()).filter(Boolean)
      : [];

    const allKeys = new Set();
    logs.forEach((l) => {
      if (l.values && typeof l.values === 'object') {
        Object.keys(l.values).forEach((k) => {
          if (selectedChannels.length === 0 || selectedChannels.includes(k)) {
            allKeys.add(k);
          }
        });
      }
    });

    const keyList = Array.from(allKeys);
    const headers = ['Timestamp', 'Device ID', 'Approval Status', ...keyList];
    const rows = [headers.join(',')];

    logs.forEach((l) => {
      const vals = keyList.map((k) => {
        const v = l.values?.[k];
        return v === undefined || v === null ? '' : `"${String(v).replace(/"/g, '""')}"`;
      });
      rows.push(
        [
          `"${new Date(l.timestamp).toISOString()}"`,
          `"${l.machineId}"`,
          `"${l.approvalStatus || 'pending'}"`,
          ...vals,
        ].join(',')
      );
    });

    await logUserActivity({
      req,
      action: 'EXPORT_CSV',
      target: machineId,
      details: `Exported ${logs.length} CSV rows for ${machineId}`,
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${machineId}_report_${Date.now()}.csv"`);
    return res.status(200).send(rows.join('\n'));
  } catch (error) {
    console.error('CSV export error:', error);
    return res.status(500).json({ error: 'Failed to export CSV' });
  }
};

// GET /api/reports/pdf
const exportPdfReport = async (req, res) => {
  try {
    const { machineId, from, to, channels = '', precision = 2 } = req.query;
    if (!machineId) {
      return res.status(400).json({ error: 'machineId is required' });
    }
    if (!canAccessMachine(req.user, machineId)) {
      return res.status(403).json({ error: 'Access denied for this device' });
    }

    const config = await getOrCreateConfig();
    const machine = await Machine.findById(machineId).lean();

    const query = { machineId };
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to) query.timestamp.$lte = new Date(to);
    }

    const logs = await TelemetryLog.find(query).sort({ timestamp: 1 }).limit(1000).lean();
    const dec = Math.min(Math.max(parseInt(precision, 10) || 2, 0), 6);

    const selectedChannels = channels
      ? channels.split(',').map((c) => c.trim()).filter(Boolean)
      : [];

    const channelKeys = new Set();
    logs.forEach((l) => {
      if (l.values && typeof l.values === 'object') {
        Object.keys(l.values).forEach((k) => {
          if (typeof l.values[k] === 'number' && (selectedChannels.length === 0 || selectedChannels.includes(k))) {
            channelKeys.add(k);
          }
        });
      }
    });
    const keys = Array.from(channelKeys).slice(0, 6);

    await logUserActivity({
      req,
      action: 'EXPORT_PDF',
      target: machineId,
      details: `Generated PDF compliance report for ${machineId} (${logs.length} records)`,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${machineId}_compliance_report_${Date.now()}.pdf"`);

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    doc.pipe(res);

    // Header Banner with Company Details
    doc.rect(0, 0, doc.page.width, 88).fill('#005CB8');
    if (config.company?.logoDataUrl && config.company.logoDataUrl.startsWith('data:image/')) {
      try {
        const base64Data = config.company.logoDataUrl.split(',')[1];
        doc.image(Buffer.from(base64Data, 'base64'), 40, 18, { fit: [52, 52] });
      } catch (e) {
        // ignore invalid image data
      }
    }

    doc.fillColor('#FFFFFF').fontSize(18).font('Helvetica-Bold').text(config.company?.name || 'TempTrek Environmental Systems', 105, 22);
    doc.fontSize(9).font('Helvetica').text(config.company?.address || '', 105, 44);
    doc.text(`${config.company?.email || ''}  |  ${config.company?.phone || ''}`, 105, 58);

    doc.moveDown(2.5);
    doc.fillColor('#1C1E21').fontSize(14).font('Helvetica-Bold').text('FDA 21 CFR Part 11 Telemetry Compliance Report', 40, 105);
    doc.fontSize(9).font('Helvetica').fillColor('#65676B');
    doc.text(`Device: ${machine?.displayName || machineId} (${machineId})`, 40, 125);
    doc.text(`Generated By: ${req.user.email}   |   Generated At: ${new Date().toISOString()}`, 40, 138);
    doc.text(`Period: ${from ? new Date(from).toLocaleString() : 'Start'} to ${to ? new Date(to).toLocaleString() : 'Now'}   |   Total Records: ${logs.length}`, 40, 151);

    // Summary Statistics Table
    let y = 175;
    doc.fillColor('#005CB8').fontSize(11).font('Helvetica-Bold').text('Channel Summary Statistics', 40, y);
    y += 18;

    doc.rect(40, y, 515, 20).fill('#E1F0FF');
    doc.fillColor('#1C1E21').fontSize(9).font('Helvetica-Bold');
    doc.text('Channel', 48, y + 6);
    doc.text('Min', 210, y + 6);
    doc.text('Max', 300, y + 6);
    doc.text('Average', 390, y + 6);
    doc.text('Samples', 480, y + 6);
    y += 20;

    keys.forEach((k, idx) => {
      const nums = logs.map((l) => l.values?.[k]).filter((v) => typeof v === 'number' && !Number.isNaN(v));
      const min = nums.length ? Math.min(...nums).toFixed(dec) : '-';
      const max = nums.length ? Math.max(...nums).toFixed(dec) : '-';
      const avg = nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(dec) : '-';

      if (idx % 2 === 1) doc.rect(40, y, 515, 18).fill('#F0F2F5');
      doc.fillColor('#1C1E21').font('Helvetica').fontSize(9);
      doc.text(k, 48, y + 5, { width: 150 });
      doc.text(min, 210, y + 5);
      doc.text(max, 300, y + 5);
      doc.text(avg, 390, y + 5);
      doc.text(String(nums.length), 480, y + 5);
      y += 18;
    });

    // Embedded Vector Trend Chart (first numeric channel)
    if (keys.length > 0 && logs.length > 1) {
      const chartKey = keys[0];
      const series = logs
        .map((l) => ({ t: new Date(l.timestamp).getTime(), v: l.values?.[chartKey] }))
        .filter((p) => typeof p.v === 'number' && !Number.isNaN(p.v));

      if (series.length > 1) {
        y += 18;
        doc.fillColor('#005CB8').fontSize(11).font('Helvetica-Bold').text(`Trend Preview: ${chartKey}`, 40, y);
        y += 16;

        const cx = 40;
        const cy = y;
        const cw = 515;
        const ch = 110;
        doc.rect(cx, cy, cw, ch).stroke('#E4E6EB');

        const minV = Math.min(...series.map((s) => s.v));
        const maxV = Math.max(...series.map((s) => s.v));
        const span = maxV - minV || 1;

        doc.save();
        doc.lineWidth(1.5).strokeColor('#005CB8');
        series.forEach((pt, idx) => {
          const px = cx + 10 + (idx / (series.length - 1)) * (cw - 20);
          const py = cy + ch - 10 - ((pt.v - minV) / span) * (ch - 20);
          if (idx === 0) doc.moveTo(px, py);
          else doc.lineTo(px, py);
        });
        doc.stroke();
        doc.restore();
        y += ch + 18;
      }
    }

    // Tabular Readings (latest 30 rows)
    if (y > 650) {
      doc.addPage();
      y = 40;
    }
    doc.fillColor('#005CB8').fontSize(11).font('Helvetica-Bold').text('Telemetry Readings (Latest 30 Samples)', 40, y);
    y += 18;

    const tableCols = keys.slice(0, 4);
    doc.rect(40, y, 515, 20).fill('#E1F0FF');
    doc.fillColor('#1C1E21').fontSize(8).font('Helvetica-Bold');
    doc.text('Timestamp', 46, y + 6);
    doc.text('Status', 195, y + 6);
    tableCols.forEach((col, i) => {
      doc.text(col, 265 + i * 72, y + 6, { width: 68 });
    });
    y += 20;

    const latestRows = [...logs].reverse().slice(0, 30);
    latestRows.forEach((row, idx) => {
      if (y > 760) {
        doc.addPage();
        y = 40;
      }
      if (idx % 2 === 1) doc.rect(40, y, 515, 16).fill('#F0F2F5');
      doc.fillColor('#1C1E21').font('Helvetica').fontSize(7.5);
      doc.text(new Date(row.timestamp).toLocaleString(), 46, y + 4, { width: 145 });
      doc.text((row.approvalStatus || 'pending').toUpperCase(), 195, y + 4, { width: 65 });
      tableCols.forEach((col, i) => {
        const val = row.values?.[col];
        const formatted = typeof val === 'number' ? val.toFixed(dec) : String(val ?? '-');
        doc.text(formatted, 265 + i * 72, y + 4, { width: 68 });
      });
      y += 16;
    });

    doc.end();
  } catch (error) {
    console.error('PDF export error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Failed to generate PDF report' });
    }
  }
};

// GET /api/reports/schedule
const getReportSchedule = async (req, res) => {
  try {
    const config = await getOrCreateConfig();
    return res.status(200).json({
      scheduledReportEnabled: Boolean(config.emailConfig?.scheduledReportEnabled),
      scheduledReportCron: config.emailConfig?.scheduledReportCron || '0 8 * * *',
      lastScheduledRunAt: config.emailConfig?.lastScheduledRunAt || null,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch report schedule' });
  }
};

// PUT /api/reports/schedule
const updateReportSchedule = async (req, res) => {
  try {
    const { scheduledReportEnabled, scheduledReportCron } = req.body;
    const config = await getOrCreateConfig();
    config.emailConfig.scheduledReportEnabled = Boolean(scheduledReportEnabled);
    if (scheduledReportCron) config.emailConfig.scheduledReportCron = String(scheduledReportCron).trim();
    await config.save();

    await logUserActivity({
      req,
      action: 'UPDATE_REPORT_SCHEDULE',
      target: 'Scheduled PDF Reports',
      details: `Enabled: ${config.emailConfig.scheduledReportEnabled}, Cron: ${config.emailConfig.scheduledReportCron}`,
    });

    return res.status(200).json({
      message: 'Scheduled report settings saved',
      scheduledReportEnabled: config.emailConfig.scheduledReportEnabled,
      scheduledReportCron: config.emailConfig.scheduledReportCron,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update report schedule' });
  }
};

module.exports = {
  getHistoricTrends,
  exportCsvReport,
  exportPdfReport,
  getReportSchedule,
  updateReportSchedule,
};
