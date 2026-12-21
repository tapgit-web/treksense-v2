import React, { useEffect, useState } from 'react';
import { Activity, Trash2 } from 'lucide-react';
import { onTelemetryUpdate } from '../../services/socket';

const LiveLogView = () => {
  const [rows, setRows] = useState([]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const unsub = onTelemetryUpdate((payload) => {
      if (paused || !payload?.machineId) return;
      const entry = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: payload.timestamp || new Date().toISOString(),
        machineId: payload.machineId,
        values: payload.values || {},
        status: 'LIVE',
      };
      setRows((prev) => [entry, ...prev].slice(0, 150));
    });
    return unsub;
  }, [paused]);

  return (
    <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm">
      <div className="px-5 py-4 border-b border-[#E4E6EB] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-[#005CB8]" />
          <h3 className="text-[14px] font-bold text-[#1C1E21]">
            Real-Time Telemetry Stream ({rows.length} entries)
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPaused((p) => !p)}
            className={`px-3 py-1.5 rounded text-[12px] font-bold cursor-pointer ${
              paused
                ? 'bg-[#28A745] text-white'
                : 'bg-[#E1F0FF] text-[#005CB8] hover:bg-[#005CB8] hover:text-white'
            }`}
          >
            {paused ? 'RESUME STREAM' : 'PAUSE STREAM'}
          </button>
          <button
            onClick={() => setRows([])}
            className="px-3 py-1.5 rounded text-[12px] font-bold bg-[#F0F2F5] text-[#65676B] hover:bg-[#E4E6EB] flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2.5 px-4">Timestamp</th>
              <th className="py-2.5 px-4">Device / Endpoint</th>
              <th className="py-2.5 px-4">Channel Values</th>
              <th className="py-2.5 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB] text-[12px]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-10 text-center text-[#65676B]">
                  Listening for live WebSocket / MQTT packets...
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#F0F2F5]/60">
                  <td className="py-2.5 px-4 font-mono text-[#1C1E21] whitespace-nowrap">
                    {new Date(r.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 font-bold text-[#005CB8]">{r.machineId}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#1C1E21]">
                    {Object.entries(r.values)
                      .map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toFixed(2) : v}`)
                      .join(' | ')}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#28A745]/10 text-[#28A745]">
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default LiveLogView;
