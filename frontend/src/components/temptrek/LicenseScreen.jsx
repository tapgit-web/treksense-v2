import React, { useState } from 'react';
import { ShieldCheck, KeyRound } from 'lucide-react';
import api from '../../services/api';

const LicenseScreen = ({ license, onActivated }) => {
  const [licenseKey, setLicenseKey] = useState('');
  const [tenantName, setTenantName] = useState(license?.tenantName || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleActivate = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await api.activateLicense(licenseKey, tenantName);
    setSubmitting(false);
    if (res.success) {
      onActivated?.(res.data.license);
    } else {
      setError(res.error || 'Activation failed');
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F0F2F5] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-[#FFFFFF] rounded-lg border-2 border-[#E1F0FF] shadow-lg p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-[#E1F0FF] text-[#005CB8] flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-[18px] font-bold text-[#1C1E21]">License / Tenant Activation</h2>
            <p className="text-[12px] text-[#65676B]">Activate your TempTrek Cloud instance</p>
          </div>
        </div>

        <div className="mb-4 p-3 rounded bg-[#F0F2F5] border border-[#E4E6EB]">
          <div className="text-[11px] font-semibold uppercase text-[#65676B]">Instance / Hardware ID</div>
          <div className="font-mono text-[13px] font-bold text-[#1C1E21] mt-0.5">
            {license?.instanceId || 'TT-CLOUD-2026-001'}
          </div>
        </div>

        <form onSubmit={handleActivate} className="space-y-4">
          <div>
            <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">Organization / Tenant Name</label>
            <input
              type="text"
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
              placeholder="TempTrek Cloud Organization"
              className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] text-[#1C1E21] border-b-2 border-[#005CB8] rounded-t focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">License Key</label>
            <div className="relative">
              <input
                type="text"
                required
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="TTK-PRO-2026-XXXX"
                className="w-full px-3 py-2 pr-9 font-mono text-[13px] bg-[#F0F2F5] text-[#1C1E21] border-b-2 border-[#005CB8] rounded-t focus:outline-none"
              />
              <KeyRound className="w-4 h-4 text-[#65676B] absolute right-3 top-2.5" />
            </div>
          </div>

          {error && <p className="text-[12px] font-bold text-[#D73A49]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-[#005CB8] hover:bg-[#004A94] text-white text-[13px] font-bold rounded transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'ACTIVATING...' : 'ACTIVATE SYSTEM'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LicenseScreen;
