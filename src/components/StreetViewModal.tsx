import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  ArrowLeft,
  ExternalLink,
  Compass,
  Calendar,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Camera,
  Layers,
  Rotate3d
} from 'lucide-react';
import { StreetViewPhoto } from '../services/streetView';
import { MapillaryImage } from '../services/mapillary';

export interface StreetViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  photos: StreetViewPhoto[];
  mapillaryImage?: MapillaryImage | null;
  mapillaryToken?: string;
  initialIndex?: number;
  locationLabel?: string;
  radiusUsedMeters?: number;
}

export const StreetViewModal: React.FC<StreetViewModalProps> = ({
  isOpen,
  onClose,
  photos,
  mapillaryImage,
  mapillaryToken,
  initialIndex = 0,
  locationLabel,
  radiusUsedMeters
}) => {
  const [viewMode, setViewMode] = useState<'360' | 'photos'>('360');
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imageLoaded, setImageLoaded] = useState(false);

  const hasMapillary = Boolean(mapillaryImage && mapillaryImage.id && mapillaryToken);
  const hasPhotos = photos.length > 0;

  // Sync state whenever modal opens or image targets change
  useEffect(() => {
    if (hasMapillary) {
      setViewMode('360');
    } else {
      setViewMode('photos');
    }
    setCurrentIndex(initialIndex);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImageLoaded(false);
  }, [hasMapillary, photos, initialIndex, isOpen]);

  if (!isOpen) return null;

  // Empty state if neither 360° Mapillary nor photos exist
  if (!hasMapillary && !hasPhotos) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm select-none animate-in fade-in duration-200">
        <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#18181b] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/90 dark:bg-[#202022]/90 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white transition-colors cursor-pointer"
                title="Back to Map"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Street View
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
              <Camera className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
              No street-level imagery available at this location
            </h4>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed max-w-xs mb-5">
              Street view imagery is captured along public roadways and pedestrian thoroughfares. Internal cemetery walking paths may not yet have complete coverage.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer shadow-md shadow-blue-500/20"
            >
              Return to Cemetery Map
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentPhoto = photos[currentIndex] || photos[0];
  const hasSequence = photos.length > 1;

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setImageLoaded(false);
    }
  };

  const handleNext = () => {
    if (currentIndex < photos.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setImageLoaded(false);
    }
  };

  const handleZoomIn = () => setZoom(z => Math.min(z + 0.35, 3.5));
  const handleZoomOut = () => setZoom(z => Math.max(z - 0.35, 1));
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || zoom <= 1) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoom <= 1 || e.touches.length !== 1) return;
    setIsDragging(true);
    const touch = e.touches[0];
    setDragStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || zoom <= 1 || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setPan({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y
    });
  };

  const handleTouchEnd = () => setIsDragging(false);

  const formattedDate = currentPhoto?.capturedAt
    ? new Date(currentPhoto.capturedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm select-none animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg h-[88vh] max-h-[740px] rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header with Back, Title, Mode Switcher, and Close */}
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/90 dark:bg-[#202022]/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white transition-colors cursor-pointer shrink-0"
              title="Back to Map"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {viewMode === '360' ? '360° Street View' : 'Street Photos'}
                </h3>
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400">
                  {viewMode === '360' ? 'Mapillary 360°' : (currentPhoto?.provider === 'kartaview' ? 'KartaView' : 'Wikimedia')}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                {locationLabel && <span className="truncate">{locationLabel}</span>}
                {radiusUsedMeters && <span>• ~{radiusUsedMeters}m radius</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* View Mode Toggle Button if both 360° Mapillary and photo fallbacks exist */}
            {hasMapillary && hasPhotos && (
              <button
                type="button"
                onClick={() => setViewMode(m => m === '360' ? 'photos' : '360')}
                className="px-2 py-1 rounded-lg bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-zinc-300 text-[11px] font-semibold flex items-center gap-1 hover:bg-slate-300 dark:hover:bg-white/20 transition-colors"
                title="Switch between 360° Panorama and Photos"
              >
                {viewMode === '360' ? (
                  <>
                    <Layers className="w-3.5 h-3.5" />
                    <span>Photos</span>
                  </>
                ) : (
                  <>
                    <Rotate3d className="w-3.5 h-3.5 text-blue-400" />
                    <span>360°</span>
                  </>
                )}
              </button>
            )}

            {viewMode === 'photos' && currentPhoto?.externalUrl && (
              <a
                href={currentPhoto.externalUrl}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                title="View original photo on provider source"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Close Street View"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Area: 360° MapillaryJS WebView / Iframe OR Photo Carousel */}
        {viewMode === '360' && hasMapillary && mapillaryImage && mapillaryToken ? (
          <div className="relative flex-1 bg-[#0b0f19] overflow-hidden">
            <iframe
              src={`/assets/mapillary_viewer.html?accessToken=${encodeURIComponent(
                mapillaryToken
              )}&imageId=${encodeURIComponent(mapillaryImage.id)}`}
              title="Mapillary 360° Street View"
              className="w-full h-full border-0 select-none"
              allow="accelerometer; gyroscope; magnetometer; fullscreen"
            />
          </div>
        ) : (
          <div
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className={`relative flex-1 bg-black overflow-hidden flex items-center justify-center ${
              zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
            }`}
          >
            {!imageLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 text-white z-10 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                <span className="text-xs text-zinc-400 font-mono">
                  Loading street view frame...
                </span>
              </div>
            )}

            {currentPhoto?.imageUrl && (
              <img
                src={currentPhoto.imageUrl}
                alt={currentPhoto.title || 'Street View'}
                onLoad={() => setImageLoaded(true)}
                draggable={false}
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: isDragging ? 'none' : 'transform 120ms ease-out'
                }}
                className="w-full h-full object-contain pointer-events-none select-none max-h-full"
              />
            )}

            {/* Sequence Steppers */}
            {hasSequence && (
              <>
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={currentIndex === 0}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md text-white border border-white/20 flex items-center justify-center shadow-lg disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                  title="Step backward along sequence"
                >
                  <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={currentIndex === photos.length - 1}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md text-white border border-white/20 flex items-center justify-center shadow-lg disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                  title="Step forward along sequence"
                >
                  <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                </button>
              </>
            )}

            {/* Pan / Zoom Overlay Controls */}
            <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 p-1 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 text-white shadow-lg">
              <button
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                className="p-1 rounded-lg hover:bg-white/20 disabled:opacity-30 transition-colors"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleResetZoom}
                className="text-[11px] font-mono font-bold px-1 hover:text-blue-400 transition-colors"
                title="Reset Zoom (100%)"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                onClick={handleZoomIn}
                disabled={zoom >= 3.5}
                className="p-1 rounded-lg hover:bg-white/20 disabled:opacity-30 transition-colors"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Sequence Counter Indicator */}
            {hasSequence && (
              <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-white/15 text-white text-[11px] font-mono font-semibold">
                Frame {currentIndex + 1} of {photos.length}
              </div>
            )}
          </div>
        )}

        {/* Telemetry & Metadata Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-[#27272a] bg-slate-50 dark:bg-[#18181b] flex items-center justify-between text-[11px] text-slate-600 dark:text-zinc-400 font-mono shrink-0">
          <div className="flex items-center gap-3">
            {viewMode === '360' && mapillaryImage ? (
              <>
                {mapillaryImage.compassAngle != null && (
                  <span className="flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5 text-blue-500" />
                    <span>{Math.round(mapillaryImage.compassAngle)}°</span>
                  </span>
                )}
                {mapillaryImage.distanceMeters != null && (
                  <span>~{Math.round(mapillaryImage.distanceMeters)}m away</span>
                )}
                <span className="text-emerald-500 font-semibold">
                  {mapillaryImage.isPano ? '360° Spherical' : 'Perspective'}
                </span>
              </>
            ) : (
              <>
                {currentPhoto?.heading !== undefined && currentPhoto.heading !== 0 && (
                  <span className="flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5 text-blue-500" />
                    <span>{Math.round(currentPhoto.heading)}°</span>
                  </span>
                )}
                {formattedDate && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
                    <span>{formattedDate}</span>
                  </span>
                )}
                {currentPhoto?.distanceMeters !== undefined && (
                  <span>~{Math.round(currentPhoto.distanceMeters)}m away</span>
                )}
              </>
            )}
          </div>

          <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400 tracking-wider">
            {viewMode === '360' ? 'MapillaryJS 360°' : 'Open API'}
          </span>
        </div>
      </div>
    </div>
  );
};

export default StreetViewModal;
