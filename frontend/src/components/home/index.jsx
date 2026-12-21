import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/authContext';
import { useMachineConfig } from '../../contexts/machineConfigContext';
import { doSignOut } from '../../services/auth';
import { getSocket, subscribeToMachine } from '../../services/socket';
import TempTrekShell from '../temptrek/TempTrekShell';
import DashboardView from '../temptrek/DashboardView';
import LiveLogView from '../temptrek/LiveLogView';
import ViewDataView from '../temptrek/ViewDataView';
import ApprovedDataView from '../temptrek/ApprovedDataView';
import AuditLogView from '../temptrek/AuditLogView';
import ExportDownloadView from '../temptrek/ExportDownloadView';
import HistoricTrendsView from '../temptrek/HistoricTrendsView';
import EmailConfigView from '../temptrek/EmailConfigView';
import SmsAlertView from '../temptrek/SmsAlertView';
import DeviceManagerView from '../temptrek/DeviceManagerView';
import SystemUsersView from '../temptrek/SystemUsersView';
import CompanyDetailsView from '../temptrek/CompanyDetailsView';
import BackupRestoreView from '../temptrek/BackupRestoreView';
import ChangePasswordView from '../temptrek/ChangePasswordView';

const Home = () => {
  const navigate = useNavigate();
  const { currentUser, setCurrentUser, isAdmin } = useAuth();
  const { machinesList = [] } = useMachineConfig();
  const [activeView, setActiveView] = useState('dashboard');
  const [isConnected, setIsConnected] = useState(false);

  // Maintain Socket.IO connection & join all allowed machine rooms
  useEffect(() => {
    const s = getSocket();
    setIsConnected(s.connected);
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);
    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
    };
  }, []);

  useEffect(() => {
    const unsubs = machinesList.map((m) =>
      subscribeToMachine(m.machineId, () => {})
    );
    return () => unsubs.forEach((u) => u());
  }, [machinesList]);

  const handleLogout = async () => {
    await doSignOut();
    navigate('/login');
  };

  const renderActiveView = () => {
    if (currentUser?.mustChangePassword) {
      return (
        <ChangePasswordView
          forced={true}
          onPasswordChanged={(updatedUser) => {
            if (updatedUser) setCurrentUser(updatedUser);
          }}
        />
      );
    }

    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'liveLog':
        return <LiveLogView />;
      case 'viewData':
        return <ViewDataView />;
      case 'approvedData':
        return <ApprovedDataView />;
      case 'auditLog':
        return <AuditLogView />;
      case 'exportDownload':
        return <ExportDownloadView />;
      case 'historicTrends':
        return <HistoricTrendsView />;
      case 'emailConfig':
        return <EmailConfigView />;
      case 'smsAlert':
        return <SmsAlertView />;
      case 'deviceManager':
        return <DeviceManagerView />;
      case 'systemUsers':
        return <SystemUsersView />;
      case 'companyDetails':
        return <CompanyDetailsView />;
      case 'backupRestore':
        return <BackupRestoreView />;
      case 'changePassword':
        return (
          <ChangePasswordView
            forced={false}
            onPasswordChanged={(updatedUser) => {
              if (updatedUser) setCurrentUser(updatedUser);
            }}
          />
        );
      default:
        return <DashboardView />;
    }
  };

  return (
    <TempTrekShell
      activeView={currentUser?.mustChangePassword ? 'changePassword' : activeView}
      onSelectView={setActiveView}
      currentUser={currentUser}
      isAdmin={isAdmin}
      isConnected={isConnected}
      onLogout={handleLogout}
    >
      {renderActiveView()}
    </TempTrekShell>
  );
};

export default Home;
