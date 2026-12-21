import React from 'react';
import {
  LayoutDashboard,
  Activity,
  Eye,
  CheckSquare,
  ShieldAlert,
  Download,
  TrendingUp,
  Mail,
  MessageSquare,
  Cpu,
  Users,
  Building2,
  DatabaseBackup,
  KeyRound,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'DASHBOARD', type: 'item', icon: LayoutDashboard, perm: 'dashboard' },
  { id: 'liveLog', label: 'Live Log', type: 'item', icon: Activity, perm: 'liveLog' },

  { id: 'hdr_fda', label: 'FDA 21 CFR', type: 'header' },
  { id: 'viewData', label: 'View Data', type: 'item', indent: true, icon: Eye, perm: 'viewData' },
  { id: 'approvedData', label: 'Approved Data', type: 'item', indent: true, icon: CheckSquare, perm: 'approvedData' },
  { id: 'auditLog', label: 'Audit Log', type: 'item', indent: true, icon: ShieldAlert, perm: 'auditLog' },

  { id: 'hdr_reports', label: 'REPORTS / PDF', type: 'header' },
  { id: 'exportDownload', label: 'Export / Download', type: 'item', indent: true, icon: Download, perm: 'exportDownload' },
  { id: 'historicTrends', label: 'Historic Trends', type: 'item', indent: true, icon: TrendingUp, perm: 'historicTrends' },

  { id: 'hdr_notif', label: 'NOTIFICATIONS', type: 'header' },
  { id: 'emailConfig', label: 'Email Configuration', type: 'item', indent: true, icon: Mail, perm: 'emailConfig' },
  { id: 'smsAlert', label: 'SMS Alert', type: 'item', indent: true, icon: MessageSquare, perm: 'smsAlert' },

  { id: 'hdr_admin', label: 'ADMINISTRATION', type: 'header' },
  { id: 'deviceManager', label: 'Device Manager', type: 'item', indent: true, icon: Cpu, perm: 'deviceManager', superAdminOnly: true },
  { id: 'systemUsers', label: 'System Users', type: 'item', indent: true, icon: Users, perm: 'systemUsers' },
  { id: 'companyDetails', label: 'Company Details', type: 'item', indent: true, icon: Building2, perm: 'companyDetails' },
  { id: 'backupRestore', label: 'Backup & Restore', type: 'item', indent: true, icon: DatabaseBackup, perm: 'backupRestore' },

  { id: 'changePassword', label: 'Change Password', type: 'item', icon: KeyRound, perm: 'changePassword' },
];

export const VIEW_TITLES = {
  dashboard: 'Live Dashboard',
  liveLog: 'Live Telemetry Log',
  viewData: 'FDA 21 CFR — View Data',
  approvedData: 'FDA 21 CFR — Approved Data',
  auditLog: 'FDA 21 CFR — Tamper-Evident Audit Log',
  exportDownload: 'Reports / PDF — Export & Download',
  historicTrends: 'Reports / PDF — Historic Trends',
  emailConfig: 'Notifications — Email Configuration',
  smsAlert: 'Notifications — SMS Alert',
  deviceManager: 'Administration — Device Manager',
  systemUsers: 'Administration — System Users',
  companyDetails: 'Administration — Company Details',
  backupRestore: 'Administration — Backup & Restore',
  changePassword: 'Account Security — Change Password',
};

const TempTrekShell = ({
  activeView,
  onSelectView,
  currentUser,
  isAdmin,
  isConnected,
  onLogout,
  children,
}) => {
  const isSuper = Boolean(currentUser?.isSuperAdmin || isAdmin);
  const perms = currentUser?.permissions || {};

  const canSeeItem = (item) => {
    if (item.superAdminOnly) return isSuper;
    if (isSuper) return true;
    return perms[item.perm] !== false && Boolean(perms[item.perm]);
  };

  // Hide section headers if none of their child items are visible
  const visibleItems = NAV_ITEMS.filter((entry, idx) => {
    if (entry.type !== 'header') return canSeeItem(entry);
    for (let i = idx + 1; i < NAV_ITEMS.length; i++) {
      if (NAV_ITEMS[i].type === 'header') break;
      if (canSeeItem(NAV_ITEMS[i])) return true;
    }
    return false;
  });

  const displayUsername = (
    currentUser?.username ||
    currentUser?.email?.split('@')[0] ||
    'USER'
  ).toUpperCase();

  return (
    <div className="min-h-screen w-full flex bg-[#F0F2F5] text-[#1C1E21]">
      {/* Left Sidebar: 240px fixed width, #FFFFFF */}
      <aside className="w-[240px] shrink-0 bg-[#FFFFFF] border-r border-[#E4E6EB] flex flex-col h-screen sticky top-0 select-none">
        {/* Top Brand Logo (210x65) */}
        <div className="px-4 py-3 border-b border-[#E4E6EB] flex items-center justify-center">
          <div className="w-[210px] h-[65px] flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-lg bg-[#005CB8] flex items-center justify-center text-white font-bold text-lg shadow-sm shrink-0">
              TT
            </div>
            <div className="min-w-0">
              <div className="text-[19px] font-bold tracking-tight text-[#1C1E21] leading-none">
                Temp<span className="text-[#005CB8]">Trek</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#65676B] mt-1 truncate">
                21 CFR Compliance
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Nav Area */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {visibleItems.map((item) => {
            if (item.type === 'header') {
              return (
                <div
                  key={item.id}
                  className="pt-4 pb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-[#65676B]"
                >
                  {item.label}
                </div>
              );
            }

            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectView(item.id)}
                className={`w-full flex items-center gap-2.5 py-2 pr-3 rounded text-left text-[13px] transition-colors cursor-pointer ${
                  item.indent ? 'pl-6' : 'pl-3'
                } ${
                  isActive
                    ? 'bg-[#E1F0FF] text-[#005CB8] font-bold border-l-4 border-[#005CB8]'
                    : 'text-[#1C1E21] hover:bg-[#E4E6EB] font-medium border-l-4 border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#005CB8]' : 'text-[#65676B]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Green dot + UPPERCASE username on left, LOGOUT in #D73A49 on right */}
        <div className="px-3 py-3 border-t border-[#E4E6EB] bg-[#FFFFFF] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0" title={currentUser?.email || ''}>
            <span className="text-[#28A745] text-[12px] leading-none">●</span>
            <span className="text-[11px] font-bold uppercase text-[#1C1E21] truncate">
              {displayUsername}
            </span>
          </div>
          <button
            onClick={onLogout}
            className="flex items-center gap-1 text-[11px] font-bold text-[#D73A49] hover:underline shrink-0 cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>LOGOUT</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area (#F0F2F5) */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (60px height) */}
        <header className="h-[60px] shrink-0 bg-[#FFFFFF] border-b border-[#E4E6EB] px-6 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-[#1C1E21] truncate">
            {VIEW_TITLES[activeView] || 'TempTrek'}
          </h2>

          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                isConnected
                  ? 'bg-[#E8F5E9] text-[#28A745] border-[#28A745]/30'
                  : 'bg-[#FFF3E0] text-[#F29900] border-[#F29900]/30'
              }`}
            >
              {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isConnected ? 'CLOUD STREAM LIVE' : 'CONNECTING...'}</span>
            </div>
          </div>
        </header>

        {/* Content Frame */}
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
};

export default TempTrekShell;
