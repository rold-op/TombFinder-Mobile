import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Compass,
  CheckCircle2,
  AlertCircle,
  Save,
  Send,
  UploadCloud,
  X,
  Plus,
  Loader2,
  Image as ImageIcon
} from 'lucide-react';
import { OCRAnalysisResult } from '../types';
import { compressImage } from '../services/cameraCompressor';
import { uploadOcrImage, updateOcrTaskDraft } from '../services/api';
import { saveOfflineScan, getOfflineScans, deleteOfflineScan } from '../services/offlineQueue';
import { NoticeModal } from './NoticeModal';
import { SuccessFeedbackModal } from './SuccessFeedbackModal';

export interface SelectedImageItem {
  id: string;
  dataUrl: string;
  origSizeBytes: number;
  compSizeBytes: number;
  compressionRatio: string;
  filename: string;
}

interface TombstoneScannerProps {
  onScanPublished: () => void;
  onSaveToQueue: () => void;
  pendingQueueCount?: number;
  onDirectSyncQueue?: () => void;
}

export const TombstoneScanner: React.FC<TombstoneScannerProps> = ({
  onScanPublished,
  onSaveToQueue,
  pendingQueueCount = 0,
  onDirectSyncQueue
}) => {
  // Single/Active image preview
  const [selectedImages, setSelectedImages] = useState<SelectedImageItem[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  // Sync state
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);
  const [showSyncSuccessModal, setShowSyncSuccessModal] = useState(false);

  const [scanResult, setScanResult] = useState<OCRAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publishedSuccess, setPublishedSuccess] = useState(false);
  const [notice, setNotice] = useState<{ isOpen: boolean; message: string; title?: string; type?: 'success' | 'info' | 'warning' | 'error' } | null>(null);

  // Form fields for active image OCR
  const [formName, setFormName] = useState('');
  const [formDob, setFormDob] = useState('');
  const [formDod, setFormDod] = useState('');
  const [formEpitaph, setFormEpitaph] = useState('');

  const fileInputCameraRef = useRef<HTMLInputElement>(null);
  const fileInputGalleryRef = useRef<HTMLInputElement>(null);

  const activeImage = selectedImages[activeImageIndex] || null;

  const acquireGPS = () => {
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy)
        });
        setIsLocating(false);
      },
      err => {
        console.warn('GPS location error:', err);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    acquireGPS();
  }, []);

  // Single Camera Photo
  const handleCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setScanResult(null);
    setPublishedSuccess(false);

    try {
      acquireGPS();
      const res = await compressImage(file, 2048, 0.85);
      const newItem: SelectedImageItem = {
        id: `img_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        dataUrl: res.dataUrl,
        origSizeBytes: res.originalSizeBytes,
        compSizeBytes: res.compressedSizeBytes,
        compressionRatio: res.compressionRatio,
        filename: file.name || 'camera_shot.jpg'
      };
      setSelectedImages([newItem]);
      setActiveImageIndex(0);

      // If device is offline, automatically store to Queue
      if (!navigator.onLine) {
        saveOfflineScan({
          imageDataUrl: newItem.dataUrl,
          latitude: coords?.lat || null,
          longitude: coords?.lng || null,
          accuracy: coords?.accuracy || null,
          cemeteryName: 'Philippine Memorial Park',
          notes: `Offline camera capture (${newItem.filename})`
        });
        onSaveToQueue();
        setNotice({
          isOpen: true,
          title: 'Stored to Queue (Offline)',
          message: 'No internet connection detected. The image was automatically stored to your Queue for later sync.',
          type: 'info'
        });
      }
    } catch (err: any) {
      setError(`Failed to prepare photo: ${err.message}`);
    }
  };

  // Multiple Gallery Photos Picker
  const handleGalleryFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError(null);
    setScanResult(null);
    setPublishedSuccess(false);

    try {
      acquireGPS();
      const newItems: SelectedImageItem[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await compressImage(file, 2048, 0.85);
        newItems.push({
          id: `img_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`,
          dataUrl: res.dataUrl,
          origSizeBytes: res.originalSizeBytes,
          compSizeBytes: res.compressedSizeBytes,
          compressionRatio: res.compressionRatio,
          filename: file.name || `photo_${i + 1}.jpg`
        });
      }

      setSelectedImages(prev => [...prev, ...newItems]);
      // If none was selected previously, set active to 0
      if (selectedImages.length === 0) {
        setActiveImageIndex(0);
      }

      // If device is offline, automatically store images to Queue
      if (!navigator.onLine && newItems.length > 0) {
        for (const itm of newItems) {
          saveOfflineScan({
            imageDataUrl: itm.dataUrl,
            latitude: coords?.lat || null,
            longitude: coords?.lng || null,
            accuracy: coords?.accuracy || null,
            cemeteryName: 'Philippine Memorial Park',
            notes: `Offline gallery import (${itm.filename})`
          });
        }
        onSaveToQueue();
        setNotice({
          isOpen: true,
          title: 'Stored to Queue (Offline)',
          message: `Device is offline. ${newItems.length} image(s) automatically stored to your Queue.`,
          type: 'info'
        });
      }
    } catch (err: any) {
      setError(`Failed to process selected gallery photos: ${err.message}`);
    } finally {
      if (fileInputGalleryRef.current) fileInputGalleryRef.current.value = '';
    }
  };


  // Submit OCR verified draft for admin verification
  const handleSubmitForReview = async () => {
    setIsPublishing(true);
    setError(null);

    try {
      if (scanResult?.id) {
        await updateOcrTaskDraft(scanResult.id, {
          suggested_name: formName || undefined,
          suggested_birth_date: formDob || undefined,
          suggested_death_date: formDod || undefined,
          suggested_epitaph: formEpitaph || undefined,
          status: 'Pending Review'
        });
      }

      setPublishedSuccess(true);
      onScanPublished();
    } catch (err: any) {
      setError(err.message || 'Failed to submit for verification');
    } finally {
      setIsPublishing(false);
    }
  };

  // Save selected image(s) to local offline queue
  const handleSaveToOfflineQueue = () => {
    if (selectedImages.length === 0) return;

    for (const item of selectedImages) {
      saveOfflineScan({
        imageDataUrl: item.dataUrl,
        latitude: coords?.lat || null,
        longitude: coords?.lng || null,
        accuracy: coords?.accuracy || null,
        cemeteryName: 'Philippine Memorial Park',
        notes: formName ? `Insc: ${formName}` : `Field scan (${item.filename})`
      });
    }

    setNotice({
      isOpen: true,
      title: 'Saved to Queue',
      message: `${selectedImages.length} photo${selectedImages.length === 1 ? '' : 's'} saved to local queue! You can sync them when connected.`,
      type: 'success'
    });

    resetAll();
    onSaveToQueue();
  };

  // Direct Sync of all selected images directly to the server
  const handleDirectSyncSelectedImages = async () => {
    if (selectedImages.length === 0 || isSyncing) return;

    // If device is offline, automatically store to Queue directly
    if (!navigator.onLine) {
      for (const item of selectedImages) {
        saveOfflineScan({
          imageDataUrl: item.dataUrl,
          latitude: coords?.lat || null,
          longitude: coords?.lng || null,
          accuracy: coords?.accuracy || null,
          cemeteryName: 'Philippine Memorial Park',
          notes: formName ? `Insc: ${formName}` : `Field scan (${item.filename})`
        });
      }
      onSaveToQueue();
      setNotice({
        isOpen: true,
        title: 'Offline - Stored to Queue',
        message: `Device is offline. All ${selectedImages.length} image(s) have been automatically stored to your Queue.`,
        type: 'info'
      });
      resetAll();
      return;
    }

    setIsSyncing(true);
    setError(null);
    setSyncProgress({ current: 0, total: selectedImages.length });

    try {
      for (let i = 0; i < selectedImages.length; i++) {
        setSyncProgress({ current: i + 1, total: selectedImages.length });
        const item = selectedImages[i];
        await uploadOcrImage(item.dataUrl, item.filename, {
          latitude: coords?.lat || undefined,
          longitude: coords?.lng || undefined,
          captured_by: 'Staff Mobile (Direct Sync)'
        });
      }

      resetAll();
      onScanPublished();

      // Trigger the 2-second Sync Success Modal with left-to-right checkmark
      setShowSyncSuccessModal(true);
    } catch (err: any) {
      // Auto-fallback: store to queue on network failure
      for (const item of selectedImages) {
        saveOfflineScan({
          imageDataUrl: item.dataUrl,
          latitude: coords?.lat || null,
          longitude: coords?.lng || null,
          accuracy: coords?.accuracy || null,
          cemeteryName: 'Philippine Memorial Park',
          notes: formName ? `Insc: ${formName}` : `Field scan (${item.filename})`
        });
      }
      onSaveToQueue();
      setNotice({
        isOpen: true,
        title: 'Network Issue - Stored to Queue',
        message: `Could not reach server. ${selectedImages.length} image(s) were automatically saved to your Queue.`,
        type: 'warning'
      });
      resetAll();
    } finally {
      setIsSyncing(false);
      setSyncProgress(null);
    }
  };

  // Direct Sync of pending offline scans queue
  const handleDirectSyncOfflineQueue = async () => {
    if (isSyncing) return;
    const pendingScans = getOfflineScans();
    if (pendingScans.length === 0) return;

    setIsSyncing(true);
    setError(null);
    setSyncProgress({ current: 0, total: pendingScans.length });

    try {
      for (let i = 0; i < pendingScans.length; i++) {
        setSyncProgress({ current: i + 1, total: pendingScans.length });
        const scan = pendingScans[i];
        await uploadOcrImage(scan.imageDataUrl, 'img_.jpg', {
          latitude: scan.latitude || undefined,
          longitude: scan.longitude || undefined,
          captured_by: 'Staff Mobile (Queue Sync)'
        });
        deleteOfflineScan(scan.id);
      }

      onSaveToQueue();
      setShowSyncSuccessModal(true);
    } catch (err: any) {
      setError(err.message || 'Failed to sync offline queue.');
    } finally {
      setIsSyncing(false);
      setSyncProgress(null);
    }
  };

  const resetAll = () => {
    setSelectedImages([]);
    setActiveImageIndex(0);
    setScanResult(null);
    setError(null);
    setPublishedSuccess(false);
    if (fileInputCameraRef.current) fileInputCameraRef.current.value = '';
    if (fileInputGalleryRef.current) fileInputGalleryRef.current.value = '';
  };

  return (
    <div className="pb-28 pt-3 px-3.5 max-w-lg mx-auto space-y-3.5 select-none">
      {/* Hidden file inputs: Single Camera & Multiple Gallery */}
      <input
        ref={fileInputCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleCameraCapture}
        className="hidden"
      />
      <input
        ref={fileInputGalleryRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleGalleryFilesSelected}
        className="hidden"
      />

      {/* Direct Sync Banner on Primary Dashboard when Offline Queue has pending photos */}
      {pendingQueueCount > 0 && selectedImages.length === 0 && (
        <div className="p-3.5 rounded-2xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/25 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                {pendingQueueCount} Pending Offline {pendingQueueCount === 1 ? 'Scan' : 'Scans'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#9b9a97] truncate">
                Ready to sync with server master registry
              </div>
            </div>
          </div>
          <button
            onClick={onDirectSyncQueue || handleDirectSyncOfflineQueue}
            disabled={isSyncing}
            className="px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Syncing...</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Sync</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Camera Capture & Multiple Gallery View (Idle State) */}
      {selectedImages.length === 0 ? (
        <div className="py-8 px-4 text-center max-w-sm mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-[#2563eb]/15 text-[#3b82f6] border border-[#2563eb]/30 flex items-center justify-center mx-auto mb-3.5 shadow-sm">
            <Camera className="w-7 h-7" />
          </div>

          <h2 className="text-lg font-bold text-slate-900 dark:text-[#ebebeb] mb-1">
            Staff Field Scanner
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#9b9a97] mb-6 max-w-xs mx-auto leading-relaxed">
            Snap photos in the cemetery or select multiple images from your photo gallery. High-res images are automatically optimized and GPS tagged.
          </p>

          <div className="space-y-2.5">
            <button
              onClick={() => fileInputCameraRef.current?.click()}
              className="w-full py-3 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Take Tombstone Photo</span>
            </button>

            <button
              onClick={() => fileInputGalleryRef.current?.click()}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 dark:bg-[#202020] dark:hover:bg-[#262626] text-slate-700 dark:text-[#ebebeb] font-medium text-xs border border-slate-200 dark:border-[#2f2f2f] flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer shadow-xs"
            >
              <Upload className="w-4 h-4 text-slate-500 dark:text-[#9b9a97]" />
              <span>Choose from Photo Gallery (Multiple)</span>
            </button>
          </div>
        </div>
      ) : (
        /* Image Preview Workbench (with Multiple Thumbnails & Direct Sync) */
        <div className="space-y-3">
          {/* Action Row with Frameless Add More & Clear */}
          <div className="flex items-center justify-end gap-2 pb-1">
            <button
              onClick={() => fileInputGalleryRef.current?.click()}
              className="py-1.5 px-2 flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 active:opacity-60 transition-opacity cursor-pointer bg-transparent border-0 shadow-none"
              title="Add more photos"
            >
              <Plus className="w-4 h-4 stroke-[2.2]" />
              <span>Add More</span>
            </button>
            <button
              onClick={resetAll}
              className="py-1.5 px-2 text-slate-400 hover:text-red-500 active:opacity-60 text-xs font-medium cursor-pointer transition-opacity bg-transparent border-0 shadow-none"
              title="Clear all"
            >
              Clear
            </button>
          </div>

          {/* Multiple Thumbnails Strip (if more than 1 image selected) */}
          {selectedImages.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              {selectedImages.map((img, idx) => (
                <div
                  key={img.id}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                    idx === activeImageIndex
                      ? 'border-[#2563eb] shadow-md scale-105'
                      : 'border-slate-200 dark:border-[#333333] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.dataUrl} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/60 text-[9px] text-white font-mono leading-tight">
                    {idx + 1}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Large Image Preview */}
          {activeImage && (
            <div className="relative rounded-2xl bg-[#191919] border border-[#2f2f2f] overflow-hidden shadow-lg max-h-72 flex items-center justify-center">
              <img
                src={activeImage.dataUrl}
                alt="Active Preview"
                className="w-full h-auto max-h-72 object-contain"
              />
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#38bdf8] border border-[#38bdf8]/30 backdrop-blur-sm">
                {(activeImage.compSizeBytes / 1024).toFixed(0)}KB • {activeImage.compressionRatio}
              </div>
            </div>
          )}

          {/* GPS Telemetry Pill */}
          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-500 dark:text-[#9b9a97]">
              <Compass className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin text-[#f59e0b]' : 'text-[#10b981]'}`} />
              <span className="font-mono text-[11px]">
                {coords
                  ? `GPS: ${coords.lat.toFixed(5)}°, ${coords.lng.toFixed(5)}° (±${coords.accuracy}m)`
                  : 'GPS: Acquiring coordinates...'}
              </span>
            </div>
            <button
              onClick={acquireGPS}
              className="text-[11px] font-semibold text-[#2563eb] hover:text-[#1d4ed8] cursor-pointer"
            >
              {coords ? 'Refresh' : 'Get GPS'}
            </button>
          </div>

          {/* Action Row: Direct Sync & Save to Queue */}
          {!scanResult && !publishedSuccess && (
            <div className="space-y-2 pt-1">
              {/* Direct Sync Button */}
              <button
                onClick={handleDirectSyncSelectedImages}
                disabled={isSyncing}
                className="w-full py-3.5 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-500/25 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                {isSyncing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      Syncing {syncProgress?.current || 1} of {syncProgress?.total || selectedImages.length} to Server...
                    </span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4" />
                    <span>Sync {selectedImages.length} Photo{selectedImages.length === 1 ? '' : 's'} to Server</span>
                  </>
                )}
              </button>

              <button
                onClick={handleSaveToOfflineQueue}
                disabled={isSyncing}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#202020] dark:hover:bg-[#262626] text-slate-700 dark:text-[#ebebeb] text-xs font-medium border border-slate-200 dark:border-[#2f2f2f] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5 text-slate-500 dark:text-[#9b9a97]" />
                <span>Save to Queue</span>
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-[#ef4444]/10 border border-[#ef4444]/30 text-[#ef4444] dark:text-[#fca5a5] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {publishedSuccess && (
            <div className="p-4 rounded-xl bg-[#2563eb]/15 border border-[#2563eb]/30 text-center space-y-2 animate-in zoom-in-95">
              <CheckCircle2 className="w-8 h-8 text-[#3b82f6] mx-auto" />
              <h3 className="font-bold text-sm text-[#ebebeb]">Submitted for Admin Verification!</h3>
              <p className="text-xs text-[#9b9a97]">
                Tombstone data has been uploaded to the web admin queue. The administrator will review and verify before publishing to the registry.
              </p>
              <button
                onClick={resetAll}
                className="mt-1 py-2 px-4 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs shadow-sm cursor-pointer"
              >
                Scan Next Tombstone
              </button>
            </div>
          )}

          {/* OCR Extracted Data Card */}
          {scanResult && !publishedSuccess && (
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] space-y-3 shadow-lg animate-in fade-in duration-150 transition-colors">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[#2f2f2f]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-[#60a5fa]"></span>
                  <span className="text-xs font-bold text-slate-800 dark:text-[#ebebeb] uppercase tracking-wider">
                    Extracted Data
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-[#60a5fa] border border-blue-500/30 text-[11px] font-semibold font-mono">
                  {scanResult.confidence_score}% · {scanResult.ocr_engine?.includes('Online') ? 'Online' : 'Offline'}
                </span>
              </div>

              {/* Form Fields */}
              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-slate-500 dark:text-[#9b9a97] block mb-1 font-medium">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    autoCapitalize="words"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#ebebeb] border border-slate-200 dark:border-[#2f2f2f] outline-none focus:border-[#2563eb] font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-500 dark:text-[#9b9a97] block mb-1 font-medium">
                      Date of Birth
                    </label>
                    <input
                      type="text"
                      value={formDob}
                      onChange={e => setFormDob(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#ebebeb] border border-slate-200 dark:border-[#2f2f2f] outline-none focus:border-[#2563eb] font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-slate-500 dark:text-[#9b9a97] block mb-1 font-medium">
                      Date of Death
                    </label>
                    <input
                      type="text"
                      value={formDod}
                      onChange={e => setFormDod(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#ebebeb] border border-slate-200 dark:border-[#2f2f2f] outline-none focus:border-[#2563eb] font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-slate-500 dark:text-[#9b9a97] block mb-1 font-medium">
                    Epitaph
                  </label>
                  <input
                    type="text"
                    value={formEpitaph}
                    onChange={e => setFormEpitaph(e.target.value)}
                    placeholder="e.g. In God's Loving Care"
                    autoCapitalize="sentences"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#ebebeb] border border-slate-200 dark:border-[#2f2f2f] outline-none focus:border-[#2563eb] italic"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-1.5 space-y-2">
                <button
                  onClick={handleSubmitForReview}
                  disabled={isPublishing}
                  className="w-full py-3 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Send className={`w-4 h-4 ${isPublishing ? 'animate-spin' : ''}`} />
                  <span>{isPublishing ? 'Submitting to Admin Queue...' : 'Submit for Admin Verification'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sync Success Modal with Directional Left-to-Right Animation (2-second auto-close) */}
      <SuccessFeedbackModal
        isOpen={showSyncSuccessModal}
        title="Sync Successful!"
        message="All pending tombstone photos and records have been uploaded to the server master registry."
        autoCloseMs={2000}
        onClose={() => setShowSyncSuccessModal(false)}
      />

      {/* Custom Theme Alert Modal */}
      {notice && (
        <NoticeModal
          isOpen={notice.isOpen}
          onClose={() => setNotice(null)}
          title={notice.title}
          message={notice.message}
          type={notice.type}
          confirmText="OK"
        />
      )}
    </div>
  );
};
