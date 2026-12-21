import React, { useEffect, useState, useCallback } from 'react';
import { Eye, CheckSquare, ShieldCheck, RefreshCw } from 'lucide-react';
import { useMachineConfig } from '../../contexts/machineConfigContext';
import api from '../../services/api';

const ViewDataView = () => {
  const { machinesList = [] } = useMachineConfig();
  const [machineId, setMachineId] = useState('ALL');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [logs, setLogs] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Electronic sign-off modal state
  const [showSignModal, setShowSignModal] = useState(false);
  const [signPassword, setSignPassword] = useState('');
  const [signNotes, setSignNotes] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const res = await api.getViewData({ machineId, from, to, status, limit: 300 });
    setLoading(false);
    if (res.success) {
      setLogs(res.data.logs || []);
      setSelectedIds([]);
    }
  }, [machineId, from, to, status]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === logs.length) setSelectedIds([]);
    else setSelectedIds(logs.map((l) => l._id));
  };

  const handleMarkReviewed = async () => {
    if (selectedIds.length === 0) return;
    setFeedback({ type: '', text: '' });
    const res = await api.markDataReviewed(selectedIds);
    if (res.success) {
      setFeedback({ type: 'success', text: res.data.message });
      fetchLogs();
    } else {
      setFeedback({ type: 'error', text: res.error });
    }
  };

  const handleApproveSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    const res = await api.approveComplianceData(selectedIds, signPassword, signNotes);
    if (res.success) {
      setShowSignModal(false);
      setSignPassword('');
      setSignNotes('');
      setFeedback({ type: 'success', text: res.data.message });
      fetchLogs();
    } else {
      setFeedback({ type: 'error', text: res.error });
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Device</label>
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

        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
            <option value="approved">Approved</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">From</label>
          <input
            type="datetime-local"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">To</label>
          <input
            type="datetime-local"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          />
        </div>

        <button
          onClick={fetchLogs}
          className="px-3.5 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Filter
        </button>

        <div className="ml-auto flex items-center gap-2">
          <button
            disabled={selectedIds.length === 0}
            onClick={handleMarkReviewed}
            className="px-3.5 py-2 bg-[#E1F0FF] text-[#005CB8] text-[12px] font-bold rounded flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" /> Mark Reviewed ({selectedIds.length})
          </button>
          <button
            disabled={selectedIds.length === 0}
            onClick={() => setShowSignModal(true)}
            className="px-3.5 py-2 bg-[#28A745] text-white text-[12px] font-bold rounded flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5" /> Approve & Sign Off
          </button>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`px-4 py-2.5 rounded text-[12px] font-bold border ${
            feedback.type === 'success'
              ? 'bg-[#28A745]/10 text-[#28A745] border-[#28A745]/30'
              : 'bg-[#D73A49]/10 text-[#D73A49] border-[#D73A49]/30'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2.5 px-3">
                <input
                  type="checkbox"
                  checked={logs.length > 0 && selectedIds.length === logs.length}
                  onChange={toggleAll}
                />
              </th>
              <th className="py-2.5 px-3">Timestamp</th>
              <th className="py-2.5 px-3">Device</th>
              <th className="py-2.5 px-3">Telemetry Values</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Reviewed By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB] text-[12px]">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#65676B]">
                  No records found for selected filters.
                </td>
              </tr>
            ) : (
              logs.map((row) => (
                <tr key={row._id} className="hover:bg-[#F0F2F5]/60">
                  <td className="py-2 px-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(row._id)}
                      onChange={() => toggleSelect(row._id)}
                    />
                  </td>
                  <td className="py-2 px-3 font-mono whitespace-nowrap">
                    {new Date(row.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2 px-3 font-bold text-[#005CB8]">{row.machineId}</td>
                  <td className="py-2 px-3 font-mono text-[11px]">
                    {Object.entries(row.values || {})
                      .slice(0, 6)
                      .map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toFixed(2) : v}`)
                      .join(' | ')}
                  </td>
                  <td className="py-2 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        row.approvalStatus === 'approved'
                          ? 'bg-[#28A745]/10 text-[#28A745]'
                          : row.approvalStatus === 'reviewed'
                          ? 'bg-[#E1F0FF] text-[#005CB8]'
                          : 'bg-[#F29900]/15 text-[#F29900]'
                      }`}
                    >
                      {row.approvalStatus || 'pending'}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-[11px] text-[#65676B]">{row.reviewedBy || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* FDA 21 CFR Electronic Signature Modal */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleApproveSubmit}
            className="w-full max-w-md bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-[#005CB8]">
              <ShieldCheck className="w-6 h-6" />
              <h3 className="text-[16px] font-bold text-[#1C1E21]">
                FDA 21 CFR Electronic Sign-Off
              </h3>
            </div>
            <p className="text-[12px] text-[#65676B]">
              Re-enter your password to electronically approve <strong>{selectedIds.length}</strong> record(s).
            </p>
            <div>
              <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">Password</label>
              <input
                type="password"
                required
                value={signPassword}
                onChange={(e) => setSignPassword(e.target.value)}
                className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">Approval Notes</label>
              <input
                type="text"
                value={signNotes}
                onChange={(e) => setSignNotes(e.target.value)}
                placeholder="Batch verified within compliance limits"
                className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSignModal(false)}
                className="px-4 py-2 text-[12px] font-bold text-[#65676B] bg-[#F0F2F5] rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-[12px] font-bold text-white bg-[#28A745] rounded cursor-pointer"
              >
                SIGN & APPROVE
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ViewDataView;
