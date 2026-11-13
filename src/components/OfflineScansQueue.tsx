import React, { useState, useEffect } from 'react';
import { Clock, UploadCloud, Trash2, CheckCircle2, RefreshCw, Check, CheckSquare, Square } from 'lucide-react';
import { OfflineScan } from '../types';
import { getOfflineScans, deleteOfflineScan, clearOfflineScans, updateOfflineScan } from '../services/offlineQueue';
import { uploadOcrImage } from '../services/api';

interface OfflineScansQueueProps {
  onQueueUpdated: () => void;
}

export const OfflineScansQueue: React.FC<OfflineScansQueueProps> = ({ onQueueUpdated }) => {
  const [scans, setScans] = useState<OfflineScan[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);

  const reload = () => {
    const list = getOfflineScans();
    setScans(list);
    // Remove selected ids that no longer exist
    setSelectedIds(prev => prev.filter(id => list.some(s => s.id === id)));
    onQueueUpdated();
  };

  useEffect(() => {
    reload();
  }, []);

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === scans.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(scans.map(s => s.id));
    }
  };

  const handleDelete = (id: string) => {
    deleteOfflineScan(id);
    setSelectedIds(prev => prev.filter(item => item !== id));
    reload();
  };

  const handleClearAll = () => {
    if (confirm('Clear all offline scans in queue?')) {
      clearOfflineScans();
      setSelectedIds([]);
      reload();
    }
  };

  const syncSingle = async (scan: OfflineScan) => {
    updateOfflineScan(scan.id, { status: 'uploading', error: undefined });
    reload();

    try {
      await uploadOcrImage(scan.imageDataUrl, 'img_.jpg', {
        latitude: scan.latitude || undefined,
        longitude: scan.longitude || undefined,
        captured_by: 'Field Staff (Offline Sync)'
      });

      updateOfflineScan(scan.id, { status: 'uploaded' });
      setTimeout(() => {
        deleteOfflineScan(scan.id);
        setSelectedIds(prev => prev.filter(item => item !== scan.id));
        reload();
      }, 800);
    } catch (err: any) {
      updateOfflineScan(scan.id, { status: 'failed', error: err.message || 'Sync failed' });
      reload();
    }
  };

  // Upload Selected items at once
  const handleUploadSelected = async () => {
    const targets = scans.filter(s => selectedIds.includes(s.id) && s.status !== 'uploaded');
    if (targets.length === 0) return;

    setIsSyncing(true);
    setSyncProgress({ current: 0, total: targets.length });

    for (let i = 0; i < targets.length; i++) {
      setSyncProgress({ current: i + 1, total: targets.length });
      await syncSingle(targets[i]);
    }

    setIsSyncing(false);
    setSyncProgress(null);
    reload();
  };

  // Upload All items
  const handleUploadAll = async () => {
    const pending = scans.filter(s => s.status !== 'uploaded');
    if (pending.length === 0) return;

    setIsSyncing(true);
    setSyncProgress({ current: 0, total: pending.length });

    for (let i = 0; i < pending.length; i++) {
      setSyncProgress({ current: i + 1, total: pending.length });
      await syncSingle(pending[i]);
    }

    setIsSyncing(false);
    setSyncProgress(null);
    reload();
  };

  const isAllSelected = scans.length > 0 && selectedIds.length === scans.length;

  return (
    <div className="pb-28 pt-3 px-3.5 max-w-lg mx-auto space-y-3.5 transition-colors">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-[#ebebeb] flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600 dark:text-[#3b82f6]" />
            <span>Field Offline Queue</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#9b9a97]">
            {scans.length} scan{scans.length === 1 ? '' : 's'} queued
            {selectedIds.length > 0 && ` • ${selectedIds.length} selected`}
          </p>
        </div>

        {scans.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              onClick={handleSelectAll}
              className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
            >
              {isAllSelected ? 'Deselect All' : 'Select All'}
            </button>
            <button
              onClick={handleClearAll}
              className="text-xs text-rose-500 hover:text-rose-600 font-medium cursor-pointer"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Upload Action Button */}
      {scans.length > 0 && (
        <div className="space-y-2">
          {selectedIds.length > 0 ? (
            <button
              onClick={handleUploadSelected}
              disabled={isSyncing}
              className="w-full py-3 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
            >
              <UploadCloud className={`w-4 h-4 ${isSyncing ? 'animate-bounce' : ''}`} />
              <span>
                {isSyncing
                  ? `Uploading Selected (${syncProgress?.current}/${syncProgress?.total})...`
                  : `Upload Selected Scans (${selectedIds.length})`}
              </span>
            </button>
          ) : (
            <button
              onClick={handleUploadAll}
              disabled={isSyncing}
              className="w-full py-3 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 ios-press disabled:opacity-50 cursor-pointer"
            >
              <UploadCloud className={`w-4 h-4 ${isSyncing ? 'animate-bounce' : ''}`} />
              <span>
                {isSyncing
                  ? `Syncing All (${syncProgress?.current}/${syncProgress?.total})...`
                  : `Sync All Scans to Server (${scans.length})`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Scans List */}
      <div className="space-y-2">
        {scans.map((s, idx) => {
          const isSelected = selectedIds.includes(s.id);
          return (
            <div
              key={s.id}
              style={{ animationDelay: `${Math.min(idx * 28, 220)}ms` }}
              className={`animate-ios-row p-3 rounded-xl bg-white dark:bg-[#202020] border transition-all flex items-center gap-2.5 shadow-xs select-none ${
                isSelected
                  ? 'border-blue-500/70 ring-1 ring-blue-500/30 bg-blue-50/20 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-[#2f2f2f]'
              }`}
            >
              {/* Select Button on the left side beside the image */}
              <button
                type="button"
                onClick={() => handleToggleSelect(s.id)}
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ios-press transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#2563eb] text-white border-[#2563eb] shadow-xs'
                    : 'border-slate-300 dark:border-[#404040] bg-slate-50 dark:bg-[#262626] text-transparent hover:border-blue-400'
                }`}
                title={isSelected ? 'Deselect scan' : 'Select scan'}
              >
                <Check className={`w-3.5 h-3.5 stroke-[3] ${isSelected ? 'text-white animate-ios-pop' : 'text-transparent'}`} />
              </button>

              {/* Thumbnail Image */}
              <div
                onClick={() => handleToggleSelect(s.id)}
                className="w-14 h-14 rounded-lg bg-slate-100 dark:bg-[#262626] overflow-hidden shrink-0 border border-slate-200 dark:border-[#2f2f2f] cursor-pointer ios-press"
              >
                <img
                  src={s.imageDataUrl}
                  alt="Queued scan"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Scan Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="text-xs font-semibold text-slate-800 dark:text-[#ebebeb] truncate">
                    {s.notes || 'Field Tombstone Scan'}
                  </span>
                  <span
                    className={`text-[9px] font-bold font-mono px-1.5 py-0.5 rounded ${
                      s.status === 'uploaded'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#34d399]'
                        : s.status === 'uploading'
                        ? 'bg-blue-500/15 text-blue-600 dark:text-[#60a5fa]'
                        : s.status === 'failed'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-[#f87171]'
                        : 'bg-amber-500/15 text-amber-600 dark:text-[#fbbf24]'
                    }`}
                  >
                    {s.status.toUpperCase()}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-[#9b9a97] space-y-0.5">
                  <div>{new Date(s.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                  {s.latitude && s.longitude && (
                    <div className="font-mono text-sky-600 dark:text-[#38bdf8] text-[10px] truncate">
                      GPS: {s.latitude.toFixed(4)}°, {s.longitude.toFixed(4)}°
                    </div>
                  )}
                  {s.error && <div className="text-rose-500 dark:text-[#f87171] truncate">{s.error}</div>}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1 shrink-0">
                {s.status !== 'uploaded' && (
                  <button
                    onClick={() => syncSingle(s)}
                    disabled={s.status === 'uploading' || isSyncing}
                    className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#262626] dark:hover:bg-[#2c2c2c] text-blue-600 dark:text-[#3b82f6] cursor-pointer disabled:opacity-40"
                    title="Upload this scan now"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${s.status === 'uploading' ? 'animate-spin' : ''}`} />
                  </button>
                )}

                <button
                  onClick={() => handleDelete(s.id)}
                  className="p-2 rounded-lg bg-slate-100 hover:bg-rose-500/15 dark:bg-[#262626] dark:hover:bg-rose-500/20 text-slate-400 dark:text-[#787774] hover:text-rose-500 dark:hover:text-[#f87171] cursor-pointer"
                  title="Delete from queue"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        {scans.length === 0 && (
          <div className="text-center py-14 px-4 rounded-2xl bg-white dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] text-slate-400 dark:text-[#787774] shadow-sm">
            <CheckCircle2 className="w-9 h-9 text-blue-600 dark:text-[#3b82f6] mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-[#ebebeb]">All Scans Synced</p>
            <p className="text-xs text-slate-500 dark:text-[#9b9a97] mt-1 max-w-xs mx-auto leading-relaxed">
              When working in low-signal areas of the cemetery, your photos and GPS coordinates will be saved here until you are ready to upload.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
