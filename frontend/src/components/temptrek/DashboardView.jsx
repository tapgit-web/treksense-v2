import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Cpu, Activity } from 'lucide-react';
import { useMachineConfig } from '../../contexts/machineConfigContext';
import { onTelemetryUpdate, onAlertTriggered } from '../../services/socket';
import api from '../../services/api';

const Sparkline = ({ points = [], color = '#005CB8' }) => {
  if (!points || points.length < 2) {
    return <div className="h-8 flex items-center text-[10px] text-[#65676B]">Awaiting trend...</div>;
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const w = 140;
  const h = 32;
  const coords = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="2" points={coords} />
    </svg>
  );
};

const DashboardView = () => {
  const { machinesConfig, machinesList = [] } = useMachineConfig();
  const [liveSnapshots, setLiveSnapshots] = useState({});
  const [historyMap, setHistoryMap] = useState({});
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [, setTick] = useState(0);

  // 1-second live UI tick for relative timestamps & live polling
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // Load initial machine snapshots and recent alerts
  useEffect(() => {
    const init = async () => {
      const mRes = await api.listMachines();
      if (mRes.success && Array.isArray(mRes.data?.machines)) {
        const map = {};
        mRes.data.machines.forEach((m) => {
          map[m.machineId] = {
            values: m.latestValues || {},
            timestamp: m.lastSeen || m.updatedAt,
            machine: m,
          };
        });
        setLiveSnapshots(map);
      }
      const aRes = await api.getRecentAlerts(10);
      if (aRes.success && Array.isArray(aRes.data?.alerts)) {
        setRecentAlerts(aRes.data.alerts);
      }
    };
    init();
  }, []);

  // Subscribe to real-time WebSocket telemetry & alerts
  useEffect(() => {
    const unsubTel = onTelemetryUpdate((payload) => {
      if (!payload?.machineId) return;
      setLiveSnapshots((prev) => ({
        ...prev,
        [payload.machineId]: {
          ...prev[payload.machineId],
          values: payload.values || {},
          timestamp: payload.timestamp || new Date().toISOString(),
        },
      }));

      // Append numeric values for micro-trend sparklines
      setHistoryMap((prev) => {
        const mHist = { ...(prev[payload.machineId] || {}) };
        Object.entries(payload.values || {}).forEach(([k, v]) => {
          if (typeof v === 'number' && !Number.isNaN(v)) {
            const arr = [...(mHist[k] || []), v].slice(-20);
            mHist[k] = arr;
          }
        });
        return { ...prev, [payload.machineId]: mHist };
      });
    });

    const unsubAlert = onAlertTriggered((alert) => {
      if (alert) {
        setRecentAlerts((prev) => [alert, ...prev].slice(0, 10));
      }
    });

    return () => {
      unsubTel();
      unsubAlert();
    };
  }, []);

  const devices = machinesList.length > 0
    ? machinesList
    : Object.values(machinesConfig || {}).flatMap((cat) =>
        (cat.allowed || []).map((id) => ({
          machineId: String(id),
          displayName: cat.names?.[id] || String(id),
          category: cat.label || 'Power Meters',
          customLabels: cat.customLabels?.[id] || {},
          alertRules: {},
          channelConfig: {},
          loggingIntervalSec: 60,
        }))
      );

  const evaluateBreach = (val, rule, chCfg) => {
    if (typeof val !== 'number' || Number.isNaN(val)) return false;
    const min = chCfg?.min ?? (rule?.enabled ? rule?.min : null);
    const max = chCfg?.max ?? (rule?.enabled ? rule?.max : null);
    if (min !== null && min !== undefined && val < Number(min)) return true;
    if (max !== null && max !== undefined && val > Number(max)) return true;
    return false;
  };

  return (
    <div className="space-y-6">
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-[#65676B]">Monitored Endpoints</div>
          <div className="text-[24px] font-bold text-[#1C1E21] mt-1">{devices.length}</div>
        </div>
        <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-[#65676B]">Polling / UI Refresh</div>
          <div className="text-[24px] font-bold text-[#005CB8] mt-1">1.0 sec</div>
        </div>
        <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-[#65676B]">Active Alarms</div>
          <div className="text-[24px] font-bold text-[#D73A49] mt-1">
            {recentAlerts.filter((a) => !a.acknowledged).length}
          </div>
        </div>
        <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-[#65676B]">Compliance Mode</div>
          <div className="text-[16px] font-bold text-[#28A745] mt-2 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> FDA 21 CFR Part 11
          </div>
        </div>
      </div>

      {/* Device Monitoring Cards */}
      {devices.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] p-10 text-center text-[#65676B]">
          No cloud devices configured yet. Open <strong>Administration → Device Manager</strong> to add an endpoint.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {devices.map((dev) => {
            const snap = liveSnapshots[dev.machineId] || {};
            const values = snap.values || dev.latestValues || {};
            const entries = Object.entries(values).filter(([, v]) => v !== null && v !== undefined);
            const hasBreach = entries.some(([k, v]) =>
              evaluateBreach(v, dev.alertRules?.[k], dev.channelConfig?.[k])
            );

            return (
              <div
                key={dev.machineId}
                className={`bg-[#FFFFFF] rounded-lg border-2 shadow-sm transition-colors ${
                  hasBreach ? 'border-[#D73A49]' : 'border-[#E4E6EB]'
                }`}
              >
                <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        hasBreach ? 'bg-[#D73A49]/10 text-[#D73A49]' : 'bg-[#E1F0FF] text-[#005CB8]'
                      }`}
                    >
                      <Cpu className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[14px] font-bold text-[#1C1E21] truncate">
                        {dev.displayName || dev.machineId}
                      </h3>
                      <div className="text-[11px] font-mono text-[#65676B]">
                        ID: {dev.machineId} • Log Interval: {dev.loggingIntervalSec || 60}s
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {hasBreach ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#D73A49] text-white">
                        <AlertTriangle className="w-3.5 h-3.5" /> ALARM
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#28A745]/10 text-[#28A745]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> NORMAL
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5">
                  {entries.length === 0 ? (
                    <div className="text-[12px] text-[#65676B] py-4 flex items-center gap-2">
                      <Activity className="w-4 h-4" /> Waiting for live telemetry payload...
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {entries.slice(0, 12).map(([key, val]) => {
                        const chCfg = dev.channelConfig?.[key] || {};
                        const rule = dev.alertRules?.[key] || {};
                        const label = dev.customLabels?.[key] || key;
                        const dec = chCfg.decimals !== undefined ? Number(chCfg.decimals) : 2;
                        const unit = chCfg.unit || '';
                        const breached = evaluateBreach(val, rule, chCfg);
                        const formatted =
                          typeof val === 'number' && !Number.isNaN(val) ? val.toFixed(dec) : String(val);
                        const sparkPoints = historyMap[dev.machineId]?.[key] || [];

                        return (
                          <div
                            key={key}
                            className={`p-3 rounded border ${
                              breached
                                ? 'bg-[#D73A49]/5 border-[#D73A49]'
                                : 'bg-[#F0F2F5] border-[#E4E6EB]'
                            }`}
                          >
                            <div className="text-[11px] font-semibold text-[#65676B] truncate" title={label}>
                              {label}
                            </div>
                            <div
                              className={`text-[18px] font-bold font-mono mt-0.5 ${
                                breached ? 'text-[#D73A49]' : 'text-[#1C1E21]'
                              }`}
                            >
                              {formatted}
                              {unit && <span className="text-[11px] font-sans ml-1 text-[#65676B]">{unit}</span>}
                            </div>
                            <div className="mt-1">
                              <Sparkline points={sparkPoints} color={breached ? '#D73A49' : '#005CB8'} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-3 pt-2.5 border-t border-[#E4E6EB] flex items-center justify-between text-[11px] text-[#65676B]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Last Update: {snap.timestamp ? new Date(snap.timestamp).toLocaleTimeString() : 'Never'}
                    </span>
                    <span>Storage: {dev.isLoggingEnabled ? 'Recording' : 'Live Only'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DashboardView;
