import React, { useEffect, useState } from 'react';
import { Building2, Upload } from 'lucide-react';
import api from '../../services/api';

const CompanyDetailsView = () => {
  const [company, setCompany] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
    logoDataUrl: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api.getCompanyDetails().then((res) => {
      if (res.success && res.data?.company) setCompany(res.data.company);
    });
  }, []);

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCompany((prev) => ({ ...prev, logoDataUrl: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await api.updateCompanyDetails(company);
    if (res.success) setMsg('Company details saved for PDF report headers.');
    else setErr(res.error);
  };

  return (
    <form onSubmit={handleSave} className="max-w-2xl bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-6 space-y-4">
      <div className="flex items-center gap-2.5">
        <Building2 className="w-5 h-5 text-[#005CB8]" />
        <h3 className="text-[15px] font-bold text-[#1C1E21]">Organization Branding & PDF Header Details</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Company Name</label>
          <input
            type="text"
            required
            value={company.name}
            onChange={(e) => setCompany({ ...company, name: e.target.value })}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Address</label>
          <input
            type="text"
            value={company.address}
            onChange={(e) => setCompany({ ...company, address: e.target.value })}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Phone</label>
          <input
            type="text"
            value={company.phone}
            onChange={(e) => setCompany({ ...company, phone: e.target.value })}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Compliance Email</label>
          <input
            type="email"
            value={company.email}
            onChange={(e) => setCompany({ ...company, email: e.target.value })}
            className="w-full px-3 py-2 text-[13px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
          />
        </div>
      </div>

      <div className="flex items-center gap-4 pt-2">
        {company.logoDataUrl && (
          <img src={company.logoDataUrl} alt="Company Logo" className="h-14 w-auto rounded border border-[#E4E6EB] p-1" />
        )}
        <label className="px-3.5 py-2 bg-[#E1F0FF] text-[#005CB8] text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-4 h-4" /> Upload Logo (PNG/JPG)
          <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleLogoUpload} />
        </label>
      </div>

      {msg && <div className="text-[12px] font-bold text-[#28A745]">{msg}</div>}
      {err && <div className="text-[12px] font-bold text-[#D73A49]">{err}</div>}

      <button type="submit" className="px-5 py-2.5 bg-[#005CB8] text-white text-[13px] font-bold rounded cursor-pointer">
        SAVE COMPANY DETAILS
      </button>
    </form>
  );
};

export default CompanyDetailsView;
