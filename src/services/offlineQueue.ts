import { OfflineScan } from '../types';

const STORAGE_KEY_OFFLINE_SCANS = 'tombfinder_offline_scans';

export function getOfflineScans(): OfflineScan[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OFFLINE_SCANS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveOfflineScan(scan: Omit<OfflineScan, 'id' | 'timestamp' | 'status'>): OfflineScan {
  const scans = getOfflineScans();
  const newScan: OfflineScan = {
    ...scan,
    id: `scan_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: Date.now(),
    status: 'pending'
  };
  scans.unshift(newScan);
  localStorage.setItem(STORAGE_KEY_OFFLINE_SCANS, JSON.stringify(scans));
  return newScan;
}

export function updateOfflineScan(id: string, updates: Partial<OfflineScan>): void {
  const scans = getOfflineScans();
  const index = scans.findIndex(s => s.id === id);
  if (index !== -1) {
    scans[index] = { ...scans[index], ...updates };
    localStorage.setItem(STORAGE_KEY_OFFLINE_SCANS, JSON.stringify(scans));
  }
}

export function deleteOfflineScan(id: string): void {
  const scans = getOfflineScans().filter(s => s.id !== id);
  localStorage.setItem(STORAGE_KEY_OFFLINE_SCANS, JSON.stringify(scans));
}

export function clearOfflineScans(): void {
  localStorage.removeItem(STORAGE_KEY_OFFLINE_SCANS);
}
