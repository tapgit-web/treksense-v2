import React, { useEffect, useState } from 'react';
import { useRoutes, Navigate } from 'react-router-dom';
import Login from './components/auth/login';
import Home from './components/home';
import SplashScreen from './components/temptrek/SplashScreen';
import LicenseScreen from './components/temptrek/LicenseScreen';
import { AuthProvider, useAuth } from './contexts/authContext';
import { MachineConfigProvider } from './contexts/machineConfigContext';
import api from './services/api';

const PrivateRoute = ({ children }) => {
  const { userLoggedIn } = useAuth();
  return userLoggedIn ? children : <Navigate to="/login" replace />;
};

function AppContent() {
  const routesArray = [
    { path: '*', element: <Login /> },
    { path: '/login', element: <Login /> },
    {
      path: '/home',
      element: (
        <PrivateRoute>
          <Home />
        </PrivateRoute>
      ),
    },
  ];
  const routesElement = useRoutes(routesArray);

  return (
    <AuthProvider>
      <MachineConfigProvider>
        <div className="min-h-screen w-full bg-[#F0F2F5] text-[#1C1E21]">
          {routesElement}
        </div>
      </MachineConfigProvider>
    </AuthProvider>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [license, setLicense] = useState({ isActivated: true });

  useEffect(() => {
    api.getLicenseStatus().then((res) => {
      if (res.success && res.data?.license) {
        setLicense(res.data.license);
      }
    });
  }, []);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  if (license && license.isActivated === false) {
    return (
      <LicenseScreen
        license={license}
        onActivated={(activated) => setLicense(activated)}
      />
    );
  }

  return <AppContent />;
}

export default App;
