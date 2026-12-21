import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { doSignInWithEmailAndPassword } from '../../../services/auth';
import { useAuth } from '../../../contexts/authContext';

const Login = () => {
  const { userLoggedIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!isSigningIn) {
      setIsSigningIn(true);
      try {
        await doSignInWithEmailAndPassword(email, password);
      } catch (error) {
        console.error('Sign in failed:', error);
        setErrorMessage(error.message || 'Authentication failed. Check credentials.');
        setIsSigningIn(false);
      }
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F0F2F5] flex items-center justify-center px-4">
      {userLoggedIn && <Navigate to="/home" replace={true} />}

      <main className="w-full max-w-md bg-[#FFFFFF] rounded-lg shadow-lg border border-[#E4E6EB] p-8">
        <div className="text-center mb-6">
          <div className="mx-auto w-12 h-12 rounded-lg bg-[#005CB8] text-white font-bold text-xl flex items-center justify-center shadow-sm mb-3">
            TT
          </div>
          <h1 className="text-[22px] font-bold text-[#1C1E21]">
            Temp<span className="text-[#005CB8]">Trek</span> System Login
          </h1>
          <p className="text-[12px] text-[#65676B] mt-1">
            FDA 21 CFR Part 11 Compliant Cloud Monitoring
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">
              Username or Email
            </label>
            <input
              type="text"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tapcloud10@gmail.com"
              className="w-full px-3 py-2.5 text-[13px] bg-[#F0F2F5] text-[#1C1E21] border-0 border-b-2 border-[#005CB8] rounded-t focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#1C1E21] mb-1">
              Password
            </label>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3 py-2.5 text-[13px] bg-[#F0F2F5] text-[#1C1E21] border-0 border-b-2 border-[#005CB8] rounded-t focus:outline-none"
            />
          </div>

          {errorMessage && (
            <div className="text-[12px] font-bold text-[#D73A49] bg-[#D73A49]/10 px-3 py-2 rounded border border-[#D73A49]/20">
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSigningIn}
            className="w-full py-2.5 bg-[#005CB8] hover:bg-[#004A94] text-white text-[13px] font-bold tracking-wide rounded transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSigningIn ? 'AUTHENTICATING...' : 'AUTHENTICATE'}
          </button>
        </form>
      </main>
    </div>
  );
};

export default Login;
