import React, { useEffect, useState } from 'react';
import { Download, FileText, Clock } from 'lucide-react';
import { useMachineConfig } from '../../contexts/machineConfigContext';
import api from '../../services/api';

const ExportDownloadView = () => {
  const { machinesList = [] } = useMachineConfig();
  const [machineId, setMachineId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [precision, setPrecision] = useState(2);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Scheduled automated PDF report settings
  const [schedEnabled, setSchedEnabled] = useState(false);
  const [schedCron, setSchedCron] = useState('0 8 * * *');

  useEffect(() => {
    if (!machineId && machinesList.length > 0) {
      setMachineId(machinesList[0].machineId);
    }
  }, [machinesList, machineId]);

  useEffect(() => {
    api.getReportSchedule().then((res) => {
      if (res.success) {
        setSchedEnabled(Boolean(res.data.scheduledReportEnabled));
        setSchedCron(res.data.scheduledReportCron || '0 8 * * *');
      }
    });
  }, []);

  const handleDownloadCsv = async () => {
    if (!machineId) return;
    setBusy(true);
    setMsg('');
    try {
      await api.downloadComplianceCsv({ machineId, from, to });
      setMsg('CSV report downloaded.');
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!machineId) return;
    setBusy(true);
    setMsg('');
    try {
      await api.downloadCompliancePdf({ machineId, from, to, precision });
      setMsg('Styled PDF compliance report generated and downloaded.');
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    const res = await api.updateReportSchedule({
      scheduledReportEnabled: schedEnabled,
      scheduledReportCron: schedCron,
    });
    if (res.success) setMsg('Scheduled PDF report settings saved.');
    else setMsg(res.error);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <FileText className="w-5 h-5 text-[#005CB8]" />
          <h3 className="text-[15px] font-bold text-[#1C1E21]">Export Compliance Data (PDF & CSV)</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Device</label>
            <select
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
            >
              {machinesList.map((m) => (
                <option key={m.machineId} value={m.machineId}>
                  {m.displayName || m.machineId}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">From</label>
            <input
              type="datetime-local"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">To</label>
            <input
              type="datetime-local"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Decimal Precision</label>
            <select
              value={precision}
              onChange={(e) => setPrecision(Number(e.target.value))}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
            >
              <option value={0}>0 decimals</option>
              <option value={1}>1 decimal</option>
              <option value={2}>2 decimals</option>
              <option value={3}>3 decimals</option>
              <option value={4}>4 decimals</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            disabled={busy || !machineId}
            onClick={handleDownloadPdf}
            className="px-4 py-2.5 bg-[#005CB8] hover:bg-[#004A94] text-white text-[13px] font-bold rounded flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <FileText className="w-4 h-4" /> Download Styled PDF Report
          </button>
          <button
            disabled={busy || !machineId}
            onClick={handleDownloadCsv}
            className="px-4 py-2.5 bg-[#28A745] hover:bg-[#218838] text-white text-[13px] font-bold rounded flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>

        {msg && <div className="text-[12px] font-bold text-[#005CB8]">{msg}</div>}
      </div>

      {/* Scheduled Automated PDF Reports */}
      <form
        onSubmit={handleSaveSchedule}
        className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Clock className="w-5 h-5 text-[#005CB8]" />
          <h3 className="text-[15px] font-bold text-[#1C1E21]">Scheduled Automated PDF Reports</h3>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-[13px] font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={schedEnabled}
              onChange={(e) => setSchedEnabled(e.target.checked)}
            />
            Enable automated daily/periodic PDF report delivery via Email
          </label>

          <div className="flex items-center gap-2">
            <span className="text-[12px] font-bold text-[#65676B]">Cron Schedule:</span>
            <input
              type="text"
              value={schedCron}
              onChange={(e) => setSchedCron(e.target.value)}
              className="px-3 py-1.5 font-mono text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded cursor-pointer"
          >
            SAVE SCHEDULE
          </button>
        </div>
      </form>
    </div>
  );
};

export default ExportDownloadView;
