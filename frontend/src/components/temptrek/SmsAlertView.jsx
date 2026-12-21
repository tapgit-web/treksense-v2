import React, { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import api from '../../services/api';

const SmsAlertView = () => {
  const [cfg, setCfg] = useState({
    enabled: false,
    provider: 'webhook',
    endpointUrl: '',
    accountSid: '',
    authToken: '',
    senderNumber: '',
    recipients: '',
    alertOnBreach: true,
  });
  const [logs, setLogs] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const [cRes, lRes] = await Promise.all([api.getSmsConfig(), api.getNotificationLogs('sms', 50)]);
    if (cRes.success && cRes.data?.smsConfig) {
      const s = cRes.data.smsConfig;
      setCfg((prev) => ({
        ...prev,
        ...s,
        authToken: '',
        recipients: Array.isArray(s.recipients) ? s.recipients.join(', ') : '',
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
    const res = await api.updateSmsConfig(cfg);
    if (res.success) setMsg(res.data.message);
    else setErr(res.error);
  };

  const handleTest = async () => {
    setMsg('');
    setErr('');
    const firstRecipient = cfg.recipients.split(',')[0]?.trim();
    const res = await api.sendTestSms(firstRecipient);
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
            <MessageSquare className="w-5 h-5 text-[#005CB8]" />
            <h3 className="text-[15px] font-bold text-[#1C1E21]">SMS Alert Gateway Configuration</h3>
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
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Provider</label>
            <select
              value={cfg.provider}
              onChange={(e) => setCfg({ ...cfg, provider: e.target.value })}
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            >
              <option value="webhook">REST Webhook</option>
              <option value="twilio">Twilio API</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Gateway Endpoint URL</label>
            <input
              type="url"
              value={cfg.endpointUrl}
              onChange={(e) => setCfg({ ...cfg, endpointUrl: e.target.value })}
              placeholder="https://sms-gateway.example.com/send"
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Sender Number</label>
            <input
              type="text"
              value={cfg.senderNumber}
              onChange={(e) => setCfg({ ...cfg, senderNumber: e.target.value })}
              placeholder="+15550001234"
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Account SID / Key</label>
            <input
              type="text"
              value={cfg.accountSid}
              onChange={(e) => setCfg({ ...cfg, accountSid: e.target.value })}
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">
              Auth Token {cfg.hasAuthToken ? '(Encrypted & Stored)' : ''}
            </label>
            <input
              type="password"
              value={cfg.authToken}
              onChange={(e) => setCfg({ ...cfg, authToken: e.target.value })}
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Recipient Phone Numbers</label>
            <input
              type="text"
              value={cfg.recipients}
              onChange={(e) => setCfg({ ...cfg, recipients: e.target.value })}
              placeholder="+15551112222, +15553334444"
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
        </div>

        {msg && <div className="text-[12px] font-bold text-[#28A745]">{msg}</div>}
        {err && <div className="text-[12px] font-bold text-[#D73A49]">{err}</div>}

        <div className="flex items-center gap-3">
          <button type="submit" className="px-4 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded cursor-pointer">
            SAVE SMS SETTINGS
          </button>
          <button
            type="button"
            onClick={handleTest}
            className="px-4 py-2 bg-[#E1F0FF] text-[#005CB8] text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Send Test SMS
          </button>
        </div>
      </form>

      {/* SMS Logs History */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-[#E4E6EB] text-[13px] font-bold text-[#1C1E21]">
          SMS Logs History
        </div>
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2 px-4">Timestamp</th>
              <th className="py-2 px-4">Recipient</th>
              <th className="py-2 px-4">Message</th>
              <th className="py-2 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB]">
            {logs.length === 0 ? (
              <tr><td colSpan={4} className="py-6 text-center text-[#65676B]">No SMS logs yet.</td></tr>
            ) : (
              logs.map((l) => (
                <tr key={l._id}>
                  <td className="py-2 px-4 font-mono">{new Date(l.timestamp).toLocaleString()}</td>
                  <td className="py-2 px-4 font-mono">{l.recipient}</td>
                  <td className="py-2 px-4">{l.message}</td>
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

export default SmsAlertView;
