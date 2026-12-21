import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, ShieldAlert, RefreshCw } from 'lucide-react';
import api from '../../services/api';

const AuditLogView = () => {
  const [logs, setLogs] = useState([]);
  const [integrity, setIntegrity] = useState({ chainValid: true, verifiedCount: 0, totalChained: 0 });
  const [actionFilter, setActionFilter] = useState('ALL');
  const [emailFilter, setEmailFilter] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api.getComplianceAuditLog({ action: actionFilter, email: emailFilter, limit: 200 });
    setLoading(false);
    if (res.success) {
      setLogs(res.data.logs || []);
      if (res.data.integrity) setIntegrity(res.data.integrity);
    }
  }, [actionFilter, emailFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {integrity.chainValid ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#28A745]/10 text-[#28A745] text-[12px] font-bold">
              <ShieldCheck className="w-4 h-4" />
              SHA-256 Hash Chain Verified ({integrity.verifiedCount}/{integrity.totalChained} chained entries)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#D73A49]/10 text-[#D73A49] text-[12px] font-bold">
              <ShieldAlert className="w-4 h-4" />
              Hash Chain Mismatch Detected!
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Filter by user email..."
            value={emailFilter}
            onChange={(e) => setEmailFilter(e.target.value)}
            className="px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          />
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          >
            <option value="ALL">All Actions</option>
            <option value="LOGIN">LOGIN</option>
            <option value="LOGIN_FAILED">LOGIN_FAILED</option>
            <option value="APPROVE_DATA">APPROVE_DATA</option>
            <option value="REVIEW_DATA">REVIEW_DATA</option>
            <option value="EXPORT_PDF">EXPORT_PDF</option>
            <option value="EXPORT_CSV">EXPORT_CSV</option>
            <option value="CREATE_BACKUP">CREATE_BACKUP</option>
            <option value="RESTORE_BACKUP">RESTORE_BACKUP</option>
          </select>
          <button
            onClick={load}
            className="px-3.5 py-1.5 bg-[#005CB8] text-white text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2.5 px-3">Seq</th>
              <th className="py-2.5 px-3">Timestamp</th>
              <th className="py-2.5 px-3">User</th>
              <th className="py-2.5 px-3">Action</th>
              <th className="py-2.5 px-3">Target</th>
              <th className="py-2.5 px-3">Details</th>
              <th className="py-2.5 px-3">Entry Hash (SHA-256)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB] text-[12px]">
            {logs.map((l) => (
              <tr key={l._id} className="hover:bg-[#F0F2F5]/60">
                <td className="py-2 px-3 font-mono text-[#65676B]">{l.sequence || '-'}</td>
                <td className="py-2 px-3 font-mono whitespace-nowrap">
                  {new Date(l.timestamp).toLocaleString()}
                </td>
                <td className="py-2 px-3 font-semibold">{l.userEmail}</td>
                <td className="py-2 px-3">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      l.action?.includes('FAIL') || l.action?.includes('BLOCK')
                        ? 'bg-[#D73A49]/10 text-[#D73A49]'
                        : 'bg-[#E1F0FF] text-[#005CB8]'
                    }`}
                  >
                    {l.action}
                  </span>
                </td>
                <td className="py-2 px-3 font-mono text-[11px]">{l.target || '-'}</td>
                <td className="py-2 px-3 text-[#65676B]">{l.details || '-'}</td>
                <td className="py-2 px-3 font-mono text-[10px] text-[#65676B]">
                  {l.entryHash ? `${l.entryHash.slice(0, 14)}...` : 'legacy'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AuditLogView;
