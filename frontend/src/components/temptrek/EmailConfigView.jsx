import React, { useEffect, useState } from 'react';
import { Mail, Send } from 'lucide-react';
import api from '../../services/api';

const EmailConfigView = () => {
  const [cfg, setCfg] = useState({
    enabled: false,
    host: '',
    port: 587,
    secure: false,
    requireTLS: true,
    rejectUnauthorized: true,
    username: '',
    password: '',
    fromAddress: '',
    recipients: '',
    alertOnBreach: true,
  });
  const [logs, setLogs] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const [cRes, lRes] = await Promise.all([api.getEmailConfig(), api.getNotificationLogs('email', 50)]);
    if (cRes.success && cRes.data?.emailConfig) {
      const e = cRes.data.emailConfig;
      setCfg((prev) => ({
        ...prev,
        ...e,
        password: '',
        recipients: Array.isArray(e.recipients) ? e.recipients.join(', ') : '',
      }));
    }
    if (lRes.success) setLogs(lRes.data.logs || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await api.updateEmailConfig(cfg);
    if (res.success) setMsg(res.data.message);
    else setErr(res.error);
  };

  const handleTest = async () => {
    setMsg('');
    setErr('');
    const firstRecipient = cfg.recipients.split(',')[0]?.trim();
    const res = await api.sendTestEmail(firstRecipient);
    if (res.success) {
      setMsg(res.data.message);
      load();
    } else {
      setErr(res.error);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-[#005CB8]" />
            <h3 className="text-[15px] font-bold text-[#1C1E21]">SMTP Email Configuration (Strict TLS / STARTTLS)</h3>
          </div>
          <label className="flex items-center gap-2 text-[12px] font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
            />
            Enabled
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">SMTP Host</label>
            <input
              type="text"
              value={cfg.host}
              onChange={(e) => setCfg({ ...cfg, host: e.target.value })}
              placeholder="smtp.gmail.com"
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Port (465 SSL / 587 STARTTLS)</label>
            <input
              type="number"
              value={cfg.port}
              onChange={(e) => setCfg({ ...cfg, port: Number(e.target.value) })}
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">From Address</label>
            <input
              type="email"
              value={cfg.fromAddress}
              onChange={(e) => setCfg({ ...cfg, fromAddress: e.target.value })}
              placeholder="alerts@temptrek.io"
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">SMTP Username</label>
            <input
              type="text"
              value={cfg.username}
              onChange={(e) => setCfg({ ...cfg, username: e.target.value })}
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">
              SMTP Password {cfg.hasPassword ? '(Encrypted & Stored)' : ''}
            </label>
            <input
              type="password"
              value={cfg.password}
              onChange={(e) => setCfg({ ...cfg, password: e.target.value })}
              placeholder={cfg.hasPassword ? 'Leave blank to keep stored password' : 'Enter SMTP password'}
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Recipients (comma-separated)</label>
            <input
              type="text"
              value={cfg.recipients}
              onChange={(e) => setCfg({ ...cfg, recipients: e.target.value })}
              placeholder="qa@company.com, ops@company.com"
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-[12px]">
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.rejectUnauthorized}
              onChange={(e) => setCfg({ ...cfg, rejectUnauthorized: e.target.checked })}
            />
            Strict TLS Certificate Verification
          </label>
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.alertOnBreach}
              onChange={(e) => setCfg({ ...cfg, alertOnBreach: e.target.checked })}
            />
            Send Threshold Breach Alerts
          </label>
        </div>

        {msg && <div className="text-[12px] font-bold text-[#28A745]">{msg}</div>}
        {err && <div className="text-[12px] font-bold text-[#D73A49]">{err}</div>}

        <div className="flex items-center gap-3">
          <button type="submit" className="px-4 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded cursor-pointer">
            SAVE SMTP SETTINGS
          </button>
          <button
            type="button"
            onClick={handleTest}
            className="px-4 py-2 bg-[#E1F0FF] text-[#005CB8] text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Send Test Email
          </button>
        </div>
      </form>

      {/* Email Alerts History Log */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-[#E4E6EB] text-[13px] font-bold text-[#1C1E21]">
          Email Alerts / History Log
        </div>
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2 px-4">Timestamp</th>
              <th className="py-2 px-4">Recipient</th>
              <th className="py-2 px-4">Subject</th>
              <th className="py-2 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB]">
            {logs.length === 0 ? (
              <tr><td colSpan={4} className="py-6 text-center text-[#65676B]">No email logs yet.</td></tr>
            ) : (
              logs.map((l) => (
                <tr key={l._id}>
                  <td className="py-2 px-4 font-mono">{new Date(l.timestamp).toLocaleString()}</td>
                  <td className="py-2 px-4">{l.recipient}</td>
                  <td className="py-2 px-4">{l.subject || l.message}</td>
                  <td className="py-2 px-4 font-bold uppercase">{l.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default EmailConfigView;
