import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import api from '../../services/api';

const ChangePasswordView = ({ forced = false, onPasswordChanged }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 12) {
      setError('New password must be at least 12 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    const res = await api.changePassword(currentPassword, newPassword);
    setSaving(false);

    if (res.success) {
      setSuccess('Password updated with salted PBKDF2-SHA256 hashing.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onPasswordChanged?.(res.data?.user);
    } else {
      setError(res.error || 'Failed to update password');
    }
  };

  return (
    <div className="max-w-lg mx-auto bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-[#E1F0FF] text-[#005CB8] flex items-center justify-center">
          <KeyRound className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-[16px] font-bold text-[#1C1E21]">
            {forced ? 'Password Change Required' : 'Change Account Password'}
          </h3>
          <p className="text-[12px] text-[#65676B]">
            {forced
              ? 'Your credentials have expired or require initial update before continuing.'
              : 'Minimum 12-character policy • Salted PBKDF2-SHA256'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">Current Password</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">
            New Password (min 12 characters)
          </label>
          <input
            type="password"
            required
            minLength={12}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">Confirm New Password</label>
          <input
            type="password"
            required
            minLength={12}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t focus:outline-none"
          />
        </div>

        {error && <div className="text-[12px] font-bold text-[#D73A49]">{error}</div>}
        {success && (
          <div className="flex items-center gap-2 text-[12px] font-bold text-[#28A745]">
            <ShieldCheck className="w-4 h-4" />
            <span>{success}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 bg-[#005CB8] hover:bg-[#004A94] text-white text-[13px] font-bold rounded transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? 'UPDATING...' : 'UPDATE PASSWORD'}
        </button>
      </form>
    </div>
  );
};

export default ChangePasswordView;
