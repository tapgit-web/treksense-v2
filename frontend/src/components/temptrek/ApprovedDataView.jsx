import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { useMachineConfig } from '../../contexts/machineConfigContext';
import api from '../../services/api';

const ApprovedDataView = () => {
  const { machinesList = [] } = useMachineConfig();
  const [machineId, setMachineId] = useState('ALL');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.getApprovedData({ machineId, limit: 300 });
    setLoading(false);
    if (res.success) setLogs(res.data.logs || []);
  }, [machineId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#28A745]" />
          <select
            value={machineId}
            onChange={(e) => setMachineId(e.target.value)}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          >
            <option value="ALL">All Devices</option>
            {machinesList.map((m) => (
              <option key={m.machineId} value={m.machineId}>
                {m.displayName || m.machineId}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={load}
          className="px-3.5 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2.5 px-4">Approved At</th>
              <th className="py-2.5 px-4">Approved By</th>
              <th className="py-2.5 px-4">Device</th>
              <th className="py-2.5 px-4">Reading Time</th>
              <th className="py-2.5 px-4">Values</th>
              <th className="py-2.5 px-4">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB] text-[12px]">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#65676B]">
                  No electronically approved records yet. Use <strong>View Data</strong> to review and sign off records.
                </td>
              </tr>
            ) : (
              logs.map((r) => (
                <tr key={r._id} className="hover:bg-[#F0F2F5]/60">
                  <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                    {r.approvedAt ? new Date(r.approvedAt).toLocaleString() : '-'}
                  </td>
                  <td className="py-2.5 px-4 font-bold text-[#28A745]">{r.approvedBy}</td>
                  <td className="py-2.5 px-4 font-bold text-[#005CB8]">{r.machineId}</td>
                  <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                    {new Date(r.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px]">
                    {Object.entries(r.values || {})
                      .slice(0, 5)
                      .map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toFixed(2) : v}`)
                      .join(' | ')}
                  </td>
                  <td className="py-2.5 px-4 text-[#65676B]">{r.approvalNotes || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ApprovedDataView;
