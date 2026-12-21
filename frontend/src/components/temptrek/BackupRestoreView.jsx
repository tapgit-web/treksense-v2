import React, { useEffect, useState } from 'react';
import { DatabaseBackup, Download, Upload, ShieldCheck } from 'lucide-react';
import api from '../../services/api';

const BackupRestoreView = () => {
  const [cfg, setCfg] = useState({
    autoBackupEnabled: false,
    intervalHours: 24,
    maxBackupCount: 10,
    maxStorageMb: 500,
    destinationLabel: 'Cloud Encrypted Vault',
  });
  const [history, setHistory] = useState([]);
  const [backupPassword, setBackupPassword] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [restoreArchive, setRestoreArchive] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const res = await api.getBackupConfig();
    if (res.success) {
      if (res.data.backupConfig) setCfg(res.data.backupConfig);
      if (res.data.backupHistory) setHistory(res.data.backupHistory);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await api.updateBackupConfig(cfg);
    if (res.success) setMsg('Auto-backup policy saved.');
    else setErr(res.error);
  };

  const handleCreateBackup = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await api.createEncryptedBackup(backupPassword);
    if (res.success) {
      const blob = new Blob([JSON.stringify(res.data.archive, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.data.filename;
      a.click();
      URL.revokeObjectURL(url);
      setBackupPassword('');
      setMsg(`Encrypted backup ${res.data.backupId} created & downloaded.`);
      load();
    } else {
      setErr(res.error);
    }
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      setRestoreArchive(parsed);
      setMsg(`Loaded archive: ${file.name}`);
      setErr('');
    } catch {
      setErr('Invalid backup archive file.');
    }
  };

  const handleRestore = async (e) => {
    e.preventDefault();
    if (!restoreArchive) return;
    setMsg('');
    setErr('');
    const res = await api.restoreEncryptedBackup(restorePassword, restoreArchive);
    if (res.success) {
      setMsg(res.data.message);
      setRestorePassword('');
      setRestoreArchive(null);
    } else {
      setErr(res.error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Auto-Backup Policy */}
      <form onSubmit={handleSaveConfig} className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DatabaseBackup className="w-5 h-5 text-[#005CB8]" />
            <h3 className="text-[15px] font-bold text-[#1C1E21]">Automated Backup Policy</h3>
          </div>
          <label className="flex items-center gap-2 text-[12px] font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.autoBackupEnabled}
              onChange={(e) => setCfg({ ...cfg, autoBackupEnabled: e.target.checked })}
            />
            Enable Auto-Backup
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Interval (Hours)</label>
            <input
              type="number"
              min={1}
              value={cfg.intervalHours}
              onChange={(e) => setCfg({ ...cfg, intervalHours: Number(e.target.value) })}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Max Backup Count</label>
            <input
              type="number"
              min={1}
              value={cfg.maxBackupCount}
              onChange={(e) => setCfg({ ...cfg, maxBackupCount: Number(e.target.value) })}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Max Storage (MB)</label>
            <input
              type="number"
              min={10}
              value={cfg.maxStorageMb}
              onChange={(e) => setCfg({ ...cfg, maxStorageMb: Number(e.target.value) })}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Destination</label>
            <input
              type="text"
              value={cfg.destinationLabel}
              onChange={(e) => setCfg({ ...cfg, destinationLabel: e.target.value })}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
        </div>

        <button type="submit" className="px-4 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded cursor-pointer">
          SAVE BACKUP POLICY
        </button>
      </form>

      {/* Encrypted Backup & Validated Restore */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleCreateBackup} className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#005CB8]">
            <ShieldCheck className="w-5 h-5" />
            <h4 className="text-[14px] font-bold text-[#1C1E21]">Create Encrypted Backup (AES-256-GCM)</h4>
          </div>
          <p className="text-[12px] text-[#65676B]">
            Uses a dedicated backup password (separate from login password) and concurrency lock.
          </p>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Backup Encryption Password (min 8 chars)"
            value={backupPassword}
            onChange={(e) => setBackupPassword(e.target.value)}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#28A745] text-white text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Create & Download .ttbak Archive
          </button>
        </form>

        <form onSubmit={handleRestore} className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#D73A49]">
            <Upload className="w-5 h-5" />
            <h4 className="text-[14px] font-bold text-[#1C1E21]">Validated Restore (Atomic Swap + Rollback)</h4>
          </div>
          <input type="file" accept=".json,.ttbak" onChange={handleFileSelect} className="text-[12px]" />
          <input
            type="password"
            required
            placeholder="Backup Decryption Password"
            value={restorePassword}
            onChange={(e) => setRestorePassword(e.target.value)}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
          <button
            type="submit"
            disabled={!restoreArchive}
            className="px-4 py-2 bg-[#D73A49] text-white text-[12px] font-bold rounded disabled:opacity-40 cursor-pointer"
          >
            VERIFY & RESTORE ARCHIVE
          </button>
        </form>
      </div>

      {msg && <div className="text-[12px] font-bold text-[#28A745]">{msg}</div>}
      {err && <div className="text-[12px] font-bold text-[#D73A49]">{err}</div>}

      {/* Backup History */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-[#E4E6EB] text-[13px] font-bold">Backup Archive History</div>
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2 px-4">Backup ID</th>
              <th className="py-2 px-4">Created At</th>
              <th className="py-2 px-4">Created By</th>
              <th className="py-2 px-4">Size</th>
              <th className="py-2 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB]">
            {history.length === 0 ? (
              <tr><td colSpan={5} className="py-6 text-center text-[#65676B]">No backups created yet.</td></tr>
            ) : (
              history.map((h) => (
                <tr key={h.backupId}>
                  <td className="py-2 px-4 font-mono font-bold text-[#005CB8]">{h.backupId}</td>
                  <td className="py-2 px-4 font-mono">{new Date(h.createdAt).toLocaleString()}</td>
                  <td className="py-2 px-4">{h.createdBy}</td>
                  <td className="py-2 px-4 font-mono">{Math.round((h.sizeBytes || 0) / 1024)} KB</td>
                  <td className="py-2 px-4 font-bold uppercase text-[#28A745]">{h.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default BackupRestoreView;
