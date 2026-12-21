import React, { useEffect, useState, useCallback } from 'react';
import { TrendingUp, RefreshCw } from 'lucide-react';
import { useMachineConfig } from '../../contexts/machineConfigContext';
import api from '../../services/api';

const SERIES_COLORS = ['#005CB8', '#28A745', '#F29900', '#D73A49', '#6F42C1', '#008B8B'];

const HistoricTrendsView = () => {
  const { machinesList = [] } = useMachineConfig();
  const [machineId, setMachineId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [precision, setPrecision] = useState(2);
  const [points, setPoints] = useState([]);
  const [machine, setMachine] = useState(null);
  const [selectedChannels, setSelectedChannels] = useState([]);
  const [hoverIdx, setHoverIdx] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!machineId && machinesList.length > 0) {
      setMachineId(machinesList[0].machineId);
    }
  }, [machinesList, machineId]);

  const loadTrends = useCallback(async () => {
    if (!machineId) return;
    setLoading(true);
    const res = await api.getHistoricTrends({ machineId, from, to, limit: 400 });
    setLoading(false);
    if (res.success) {
      const pts = res.data.points || [];
      setPoints(pts);
      setMachine(res.data.machine || null);
      const keys = new Set();
      pts.forEach((p) => {
        Object.entries(p.values || {}).forEach(([k, v]) => {
          if (typeof v === 'number' && !Number.isNaN(v)) keys.add(k);
        });
      });
      const allKeys = Array.from(keys);
      setSelectedChannels((prev) => (prev.length > 0 ? prev.filter((k) => allKeys.includes(k)) : allKeys.slice(0, 3)));
    }
  }, [machineId, from, to]);

  useEffect(() => {
    loadTrends();
  }, [loadTrends]);

  const availableChannels = Array.from(
    points.reduce((acc, p) => {
      Object.entries(p.values || {}).forEach(([k, v]) => {
        if (typeof v === 'number' && !Number.isNaN(v)) acc.add(k);
      });
      return acc;
    }, new Set())
  );

  const toggleChannel = (ch) => {
    setSelectedChannels((prev) => (prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]));
  };

  // Compute chart bounds
  const width = 880;
  const height = 320;
  const pad = { top: 20, right: 24, bottom: 36, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  let allVals = [];
  selectedChannels.forEach((ch) => {
    points.forEach((p) => {
      const v = p.values?.[ch];
      if (typeof v === 'number' && !Number.isNaN(v)) allVals.push(v);
    });
  });

  // Include active threshold lines in scale if single channel selected
  const primaryCh = selectedChannels[0];
  const primaryRule = primaryCh ? machine?.alertRules?.[primaryCh] : null;
  const primaryCfg = primaryCh ? machine?.channelConfig?.[primaryCh] : null;
  const threshMin = primaryCfg?.min ?? (primaryRule?.enabled ? primaryRule?.min : null);
  const threshMax = primaryCfg?.max ?? (primaryRule?.enabled ? primaryRule?.max : null);
  if (typeof threshMin === 'number') allVals.push(threshMin);
  if (typeof threshMax === 'number') allVals.push(threshMax);

  const minVal = allVals.length ? Math.min(...allVals) : 0;
  const maxVal = allVals.length ? Math.max(...allVals) : 100;
  const span = maxVal - minVal || 1;

  const yPos = (val) => pad.top + plotH - ((val - minVal) / span) * plotH;
  const xPos = (idx) => (points.length <= 1 ? pad.left : pad.left + (idx / (points.length - 1)) * plotW);

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Device</label>
          <select
            value={machineId}
            onChange={(e) => setMachineId(e.target.value)}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          >
            {machinesList.map((m) => (
              <option key={m.machineId} value={m.machineId}>
                {m.displayName || m.machineId}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">From</label>
          <input
            type="datetime-local"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">To</label>
          <input
            type="datetime-local"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#65676B] mb-1">Precision</label>
          <select
            value={precision}
            onChange={(e) => setPrecision(Number(e.target.value))}
            className="px-3 py-2 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
          >
            {[0, 1, 2, 3, 4].map((d) => (
              <option key={d} value={d}>{d} dec</option>
            ))}
          </select>
        </div>
        <button
          onClick={loadTrends}
          className="px-3.5 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Update Chart
        </button>
      </div>

      {/* Multi-channel selector */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm">
        <div className="text-[11px] font-bold uppercase text-[#65676B] mb-2">Select Channels</div>
        <div className="flex flex-wrap gap-2">
          {availableChannels.length === 0 ? (
            <span className="text-[12px] text-[#65676B]">No numeric telemetry points in range.</span>
          ) : (
            availableChannels.map((ch, idx) => {
              const active = selectedChannels.includes(ch);
              const color = SERIES_COLORS[idx % SERIES_COLORS.length];
              return (
                <button
                  key={ch}
                  onClick={() => toggleChannel(ch)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                    active ? 'text-white border-transparent' : 'bg-[#F0F2F5] text-[#1C1E21] border-[#E4E6EB]'
                  }`}
                  style={active ? { backgroundColor: color } : undefined}
                >
                  {machine?.customLabels?.[ch] || ch}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* SVG Interactive Time-Series Chart */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#005CB8]" />
            <h3 className="text-[14px] font-bold text-[#1C1E21]">
              Historic Telemetry Trend ({points.length} samples)
            </h3>
          </div>
          {hoverIdx !== null && points[hoverIdx] && (
            <div className="text-[11px] font-mono bg-[#E1F0FF] text-[#005CB8] px-3 py-1 rounded font-bold">
              {new Date(points[hoverIdx].timestamp).toLocaleString()} —{' '}
              {selectedChannels
                .map((c) => {
                  const v = points[hoverIdx].values?.[c];
                  return `${c}: ${typeof v === 'number' ? v.toFixed(precision) : '-'}`;
                })
                .join(' | ')}
            </div>
          )}
        </div>

        {points.length < 2 || selectedChannels.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-[#65676B] text-[13px]">
            Not enough data points to render chart.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[600px]">
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const v = minVal + t * span;
                const y = yPos(v);
                return (
                  <g key={t}>
                    <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#E4E6EB" strokeDasharray="3,3" />
                    <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#65676B">
                      {v.toFixed(precision)}
                    </text>
                  </g>
                );
              })}

              {/* Threshold Lines */}
              {typeof threshMax === 'number' && (
                <line
                  x1={pad.left}
                  y1={yPos(threshMax)}
                  x2={width - pad.right}
                  y2={yPos(threshMax)}
                  stroke="#D73A49"
                  strokeWidth="1.5"
                  strokeDasharray="6,4"
                />
              )}
              {typeof threshMin === 'number' && (
                <line
                  x1={pad.left}
                  y1={yPos(threshMin)}
                  x2={width - pad.right}
                  y2={yPos(threshMin)}
                  stroke="#F29900"
                  strokeWidth="1.5"
                  strokeDasharray="6,4"
                />
              )}

              {/* Data Polylines */}
              {selectedChannels.map((ch) => {
                const colorIdx = availableChannels.indexOf(ch);
                const color = SERIES_COLORS[(colorIdx >= 0 ? colorIdx : 0) % SERIES_COLORS.length];
                const polyPts = points
                  .map((p, i) => {
                    const v = p.values?.[ch];
                    if (typeof v !== 'number' || Number.isNaN(v)) return null;
                    return `${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`;
                  })
                  .filter(Boolean)
                  .join(' ');
                return <polyline key={ch} fill="none" stroke={color} strokeWidth="2" points={polyPts} />;
              })}

              {/* Hover columns */}
              {points.map((p, i) => (
                <rect
                  key={p._id || i}
                  x={xPos(i) - plotW / points.length / 2}
                  y={pad.top}
                  width={Math.max(plotW / points.length, 4)}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              ))}

              {/* X-axis start/end labels */}
              <text x={pad.left} y={height - 10} fontSize="10" fill="#65676B">
                {new Date(points[0].timestamp).toLocaleString()}
              </text>
              <text x={width - pad.right} y={height - 10} textAnchor="end" fontSize="10" fill="#65676B">
                {new Date(points[points.length - 1].timestamp).toLocaleString()}
              </text>
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoricTrendsView;
