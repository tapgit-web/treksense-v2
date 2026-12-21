import React, { useEffect, useState } from 'react';
import { Users, UserPlus, Edit3 } from 'lucide-react';
import api from '../../services/api';

const PERM_KEYS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'liveLog', label: 'Live Log' },
  { key: 'viewData', label: 'View Data' },
  { key: 'approvedData', label: 'Approved Data' },
  { key: 'auditLog', label: 'Audit Log' },
  { key: 'exportDownload', label: 'Export / Download' },
  { key: 'historicTrends', label: 'Historic Trends' },
  { key: 'emailConfig', label: 'Email Config' },
  { key: 'smsAlert', label: 'SMS Alert' },
  { key: 'systemUsers', label: 'System Users' },
  { key: 'companyDetails', label: 'Company Details' },
  { key: 'backupRestore', label: 'Backup & Restore' },
];

const SystemUsersView = () => {
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('user');
  const [expiryDays, setExpiryDays] = useState(90);
  const [permissions, setPermissions] = useState({
    dashboard: true,
    liveLog: true,
    viewData: true,
    approvedData: true,
    exportDownload: true,
    historicTrends: true,
    changePassword: true,
  });
  const [editingUser, setEditingUser] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadUsers = async () => {
    const res = await api.listUsers();
    if (res.success) setUsers(res.data.users || []);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const togglePerm = (k, targetSetter) => {
    targetSetter((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    if (password.length < 12) {
      setErr('Password must be at least 12 characters long (FDA 21 CFR policy).');
      return;
    }
    const res = await api.createExtendedUser({
      email,
      username,
      password,
      role,
      passwordExpiryDays: expiryDays,
      permissions,
      allMachines: role === 'admin',
    });
    if (res.success) {
      setMsg(`User ${email} created.`);
      setEmail('');
      setUsername('');
      setPassword('');
      loadUsers();
    } else {
      setErr(res.error);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;
    setMsg('');
    setErr('');
    const res = await api.updateExtendedUser(editingUser._id, {
      username: editingUser.username,
      role: editingUser.role,
      isActive: editingUser.isActive,
      passwordExpiryDays: editingUser.passwordExpiryDays,
      permissions: editingUser.permissions,
    });
    if (res.success) {
      setMsg(`Updated ${editingUser.email}`);
      setEditingUser(null);
      loadUsers();
    } else {
      setErr(res.error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Create User Form */}
      <form onSubmit={handleCreate} className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-[#005CB8]" />
          <h3 className="text-[15px] font-bold text-[#1C1E21]">Create System User (RBAC + 12-Char Policy)</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
          <input
            type="text"
            placeholder="Username (e.g. QA_LEAD)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
          <input
            type="password"
            required
            minLength={12}
            placeholder="Password (min 12 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          >
            <option value="user">Standard User</option>
            <option value="user_editor">Editor / QA</option>
            <option value="admin">Administrator</option>
          </select>
          <input
            type="number"
            min={1}
            value={expiryDays}
            onChange={(e) => setExpiryDays(Number(e.target.value))}
            title="Password expiry days"
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
        </div>

        <div>
          <div className="text-[11px] font-bold uppercase text-[#65676B] mb-2">Module Permissions</div>
          <div className="flex flex-wrap gap-3">
            {PERM_KEYS.map((p) => (
              <label key={p.key} className="flex items-center gap-1.5 text-[12px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(permissions[p.key])}
                  onChange={() => togglePerm(p.key, setPermissions)}
                />
                {p.label}
              </label>
            ))}
          </div>
        </div>

        {msg && <div className="text-[12px] font-bold text-[#28A745]">{msg}</div>}
        {err && <div className="text-[12px] font-bold text-[#D73A49]">{err}</div>}

        <button type="submit" className="px-4 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded cursor-pointer">
          CREATE SYSTEM USER
        </button>
      </form>

      {/* Users Table */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-[#E4E6EB] flex items-center gap-2 text-[14px] font-bold">
          <Users className="w-4 h-4 text-[#005CB8]" /> Registered System Users ({users.length})
        </div>
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2.5 px-4">Username</th>
              <th className="py-2.5 px-4">Email</th>
              <th className="py-2.5 px-4">Role</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Expiry</th>
              <th className="py-2.5 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB]">
            {users.map((u) => (
              <tr key={u._id} className="hover:bg-[#F0F2F5]/60">
                <td className="py-2.5 px-4 font-bold">{u.username || u.email.split('@')[0].toUpperCase()}</td>
                <td className="py-2.5 px-4">{u.email}</td>
                <td className="py-2.5 px-4 uppercase font-semibold text-[#005CB8]">{u.role}</td>
                <td className="py-2.5 px-4">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      u.isActive === false ? 'bg-[#D73A49]/10 text-[#D73A49]' : 'bg-[#28A745]/10 text-[#28A745]'
                    }`}
                  >
                    {u.isActive === false ? 'DEACTIVATED' : 'ACTIVE'}
                  </span>
                </td>
                <td className="py-2.5 px-4 font-mono">{u.passwordExpiryDays || 90}d</td>
                <td className="py-2.5 px-4">
                  <button
                    onClick={() => setEditingUser({ ...u, permissions: { ...(u.permissions || {}) } })}
                    className="px-2.5 py-1 bg-[#E1F0FF] text-[#005CB8] text-[11px] font-bold rounded inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-xl p-6 space-y-4">
            <h4 className="text-[16px] font-bold text-[#1C1E21]">Edit User — {editingUser.email}</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#65676B] mb-1">Role</label>
                <select
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                  className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
                >
                  <option value="user">Standard User</option>
                  <option value="user_editor">Editor / QA</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-[12px] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingUser.isActive !== false}
                    onChange={(e) => setEditingUser({ ...editingUser, isActive: e.target.checked })}
                  />
                  Account Active
                </label>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase text-[#65676B] mb-2">Module Permissions</div>
              <div className="grid grid-cols-2 gap-2">
                {PERM_KEYS.map((p) => (
                  <label key={p.key} className="flex items-center gap-1.5 text-[12px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingUser.permissions?.[p.key])}
                      onChange={() =>
                        setEditingUser((prev) => ({
                          ...prev,
                          permissions: { ...prev.permissions, [p.key]: !prev.permissions?.[p.key] },
                        }))
                      }
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 text-[12px] font-bold bg-[#F0F2F5] text-[#65676B] rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                className="px-4 py-2 text-[12px] font-bold bg-[#005CB8] text-white rounded cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SystemUsersView;
