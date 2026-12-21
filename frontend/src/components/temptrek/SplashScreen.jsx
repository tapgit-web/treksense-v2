import React, { useEffect, useState } from 'react';

const SplashScreen = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Initializing TempTrek Cloud Engine...');

  useEffect(() => {
    const steps = [
      { p: 25, text: 'Verifying security & PBKDF2-SHA256 modules...' },
      { p: 55, text: 'Connecting to MongoDB Atlas & MQTT Telemetry Stream...' },
      { p: 85, text: 'Loading FDA 21 CFR Part 11 Compliance Suite...' },
      { p: 100, text: 'Ready.' },
    ];
    let idx = 0;
    const timer = setInterval(() => {
      if (idx < steps.length) {
        setProgress(steps[idx].p);
        setStatus(steps[idx].text);
        idx++;
      } else {
        clearInterval(timer);
        setTimeout(() => onComplete?.(), 220);
      }
    }, 260);
    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <div className="min-h-screen w-full bg-[#F0F2F5] flex flex-col items-center justify-center px-4 select-none">
      <div className="w-full max-w-md bg-[#FFFFFF] rounded-lg shadow-lg border border-[#E4E6EB] p-8 text-center">
        <div className="mx-auto w-[210px] h-[65px] flex items-center justify-center mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-[#005CB8] flex items-center justify-center text-white font-bold text-xl shadow-sm">
              TT
            </div>
            <div className="text-left">
              <div className="text-[20px] font-bold tracking-tight text-[#1C1E21] leading-none">
                Temp<span className="text-[#005CB8]">Trek</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-[#65676B] mt-1">
                Environmental Monitor
              </div>
            </div>
          </div>
        </div>

        <h1 className="text-[20px] font-bold text-[#1C1E21] mb-1">
          TempTrek Compliance Platform
        </h1>
        <p className="text-[12px] text-[#65676B] mb-6">{status}</p>

        {/* Animated horizontal progress bar (#005CB8 on #FFFFFF track) */}
        <div className="w-full h-2.5 bg-[#FFFFFF] border border-[#E4E6EB] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#005CB8] transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 text-[11px] font-mono text-[#65676B]">{progress}%</div>
      </div>
    </div>
  );
};

export default SplashScreen;
