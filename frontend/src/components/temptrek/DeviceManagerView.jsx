import React, { useState } from 'react';
import { Cpu, Plus, Trash2, Download, Upload, Save } from 'lucide-react';
import { useMachineConfig } from '../../contexts/machineConfigContext';
import api from '../../services/api';

const DeviceManagerView = () => {
  const { machinesList = [], refreshMachines } = useMachineConfig();
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('environmental');
  const [newInterval, setNewInterval] = useState(60);

  const [selectedDev, setSelectedDev] = useState(null);
  const [channelKey, setChannelKey] = useState('temperature');
  const [chUnit, setChUnit] = useState('°C');
  const [chDecimals, setChDecimals] = useState(2);
  const [chMin, setChMin] = useState('');
  const [chMax, setChMax] = useState('');
  const [importMode, setImportMode] = useState('merge');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleCreateDevice = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await api.createMachine({
      machineId: newId.trim(),
      displayName: newName.trim() || newId.trim(),
      category: newCategory.trim(),
    });
    if (res.success) {
      if (newInterval !== 60) {
        await api.toggleMachineLogging(newId.trim(), true, Number(newInterval));
      }
      setNewId('');
      setNewName('');
      setMsg('Device created.');
      refreshMachines?.();
    } else {
      setErr(res.error);
    }
  };

  const handleDeleteDevice = async (id) => {
    if (!window.confirm(`Delete device "${id}"?`)) return;
    const res = await api.deleteMachine(id);
    if (res.success) {
      setMsg(`Deleted ${id}`);
      if (selectedDev?.machineId === id) setSelectedDev(null);
      refreshMachines?.();
    } else {
      setErr(res.error);
    }
  };

  const handleSaveChannel = async (e) => {
    e.preventDefault();
    if (!selectedDev) return;
    setMsg('');
    setErr('');
    const nextChannelConfig = {
      ...(selectedDev.channelConfig || {}),
      [channelKey.trim()]: {
        unit: chUnit,
        decimals: Number(chDecimals),
        dataType: 'float',
        min: chMin === '' ? null : Number(chMin),
        max: chMax === '' ? null : Number(chMax),
      },
    };
    const res = await api.updateDeviceChannelConfig(selectedDev.machineId, {
      displayName: selectedDev.displayName,
      isLoggingEnabled: selectedDev.isLoggingEnabled,
      loggingIntervalSec: selectedDev.loggingIntervalSec,
      channelConfig: nextChannelConfig,
    });
    if (res.success) {
      setSelectedDev(res.data.machine);
      setMsg(`Channel "${channelKey}" saved for ${selectedDev.machineId}.`);
      refreshMachines?.();
    } else {
      setErr(res.error);
    }
  };

  const handleExportJson = async () => {
    const res = await api.exportDevicesJson();
    if (res.success) {
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `temptrek_devices_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg('Exported device JSON configuration.');
    }
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const devices = Array.isArray(parsed) ? parsed : parsed.devices || [];
      const res = await api.importDevicesJson(devices, importMode);
      if (res.success) {
        setMsg(res.data.message);
        refreshMachines?.();
      } else {
        setErr(res.error);
      }
    } catch {
      setErr('Invalid JSON file.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Add Device + JSON Import/Export */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#005CB8]" />
            <h3 className="text-[15px] font-bold text-[#1C1E21]">Cloud Endpoint / Device Manager (Super Admin)</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportJson}
              className="px-3 py-1.5 bg-[#E1F0FF] text-[#005CB8] text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
            <select
              value={importMode}
              onChange={(e) => setImportMode(e.target.value)}
              className="px-2 py-1.5 text-[12px] bg-[#F0F2F5] border border-[#E4E6EB] rounded"
            >
              <option value="merge">Import: Merge</option>
              <option value="replace">Import: Replace All</option>
            </select>
            <label className="px-3 py-1.5 bg-[#005CB8] text-white text-[12px] font-bold rounded flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import JSON
              <input type="file" accept=".json" className="hidden" onChange={handleImportJson} />
            </label>
          </div>
        </div>

        <form onSubmit={handleCreateDevice} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Device ID</label>
            <input
              type="text"
              required
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="TAP002"
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Display Name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Cleanroom Sensor 02"
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Category</label>
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#65676B] mb-1">Log Interval (sec)</label>
            <input
              type="number"
              min={1}
              value={newInterval}
              onChange={(e) => setNewInterval(Number(e.target.value))}
              className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-[#28A745] text-white text-[12px] font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Device
          </button>
        </form>

        {msg && <div className="text-[12px] font-bold text-[#28A745]">{msg}</div>}
        {err && <div className="text-[12px] font-bold text-[#D73A49]">{err}</div>}
      </div>

      {/* Devices Table */}
      <div className="bg-[#FFFFFF] rounded-lg border border-[#E4E6EB] shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#F0F2F5] border-b border-[#E4E6EB] text-[11px] font-bold uppercase text-[#65676B]">
              <th className="py-2.5 px-4">Device ID</th>
              <th className="py-2.5 px-4">Display Name</th>
              <th className="py-2.5 px-4">Category</th>
              <th className="py-2.5 px-4">Storage Interval</th>
              <th className="py-2.5 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB]">
            {machinesList.map((m) => (
              <tr key={m.machineId} className="hover:bg-[#F0F2F5]/60">
                <td className="py-2.5 px-4 font-mono font-bold text-[#005CB8]">{m.machineId}</td>
                <td className="py-2.5 px-4 font-semibold">{m.displayName}</td>
                <td className="py-2.5 px-4 text-[#65676B]">{m.category}</td>
                <td className="py-2.5 px-4 font-mono">{m.loggingIntervalSec || 60}s</td>
                <td className="py-2.5 px-4 flex items-center gap-2">
                  <button
                    onClick={() => setSelectedDev(m)}
                    className="px-2.5 py-1 bg-[#E1F0FF] text-[#005CB8] text-[11px] font-bold rounded cursor-pointer"
                  >
                    Configure Channels
                  </button>
                  <button
                    onClick={() => handleDeleteDevice(m.machineId)}
                    className="p-1.5 text-[#D73A49] hover:bg-[#D73A49]/10 rounded cursor-pointer"
                    title="Delete device"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Channel Precision, Units, and Thresholds Editor */}
      {selectedDev && (
        <form
          onSubmit={handleSaveChannel}
          className="bg-[#FFFFFF] rounded-lg border-2 border-[#E1F0FF] shadow-sm p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-[14px] font-bold text-[#1C1E21]">
              Channel & Threshold Config — {selectedDev.displayName} ({selectedDev.machineId})
            </h4>
            <label className="flex items-center gap-2 text-[12px] font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(selectedDev.isLoggingEnabled)}
                onChange={(e) => setSelectedDev({ ...selectedDev, isLoggingEnabled: e.target.checked })}
              />
              Enable Persistent Logging
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-[#65676B] mb-1">Channel Key</label>
              <input
                type="text"
                required
                value={channelKey}
                onChange={(e) => setChannelKey(e.target.value)}
                className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#65676B] mb-1">Unit</label>
              <input
                type="text"
                value={chUnit}
                onChange={(e) => setChUnit(e.target.value)}
                className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#65676B] mb-1">Decimals</label>
              <input
                type="number"
                min={0}
                max={6}
                value={chDecimals}
                onChange={(e) => setChDecimals(Number(e.target.value))}
                className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#65676B] mb-1">Min Threshold</label>
              <input
                type="number"
                step="any"
                value={chMin}
                onChange={(e) => setChMin(e.target.value)}
                className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#65676B] mb-1">Max Threshold</label>
              <input
                type="number"
                step="any"
                value={chMax}
                onChange={(e) => setChMax(e.target.value)}
                className="w-full px-3 py-2 text-[12px] bg-[#F0F2F5] border-b-2 border-[#005CB8] rounded-t"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#005CB8] text-white text-[12px] font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Channel
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default DeviceManagerView;
