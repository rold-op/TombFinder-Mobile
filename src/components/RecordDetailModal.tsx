import React, { useEffect, useState } from 'react';
import { X, Calendar, MapPin, Navigation, Heart, Shield, LogIn } from 'lucide-react';
import { DeceasedRecord } from '../types';
import { resolveImageUrl } from '../services/api';

interface RecordDetailModalProps {
  record: DeceasedRecord | null;
  onClose: () => void;
  onViewOnMap: (record: DeceasedRecord) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: number) => void;
  isGuest?: boolean;
  onRequireAuth?: () => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  record,
  onClose,
  onViewOnMap,
  isFavorite = false,
  onToggleFavorite,
  isGuest = false,
  onRequireAuth
}) => {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [record?.id, record?.tombstone_image_url]);

  if (!record) return null;

  const resolvedTombImage = record.tombstone_image_url
    ? resolveImageUrl(record.tombstone_image_url)
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-[#1f1f1f] border border-slate-200 dark:border-[#2f2f2f] shadow-2xl p-5 overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header Close */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2a2a2a]">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#9b9a97]">
            <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6]" />
            <span className="font-mono">Record #{record.id}</span>
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-500 dark:bg-[#2a2a2a] dark:text-[#9b9a97] dark:hover:text-white ios-press cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hero Photo / Avatar */}
        <div className="mt-3.5 relative aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-[#121212] border border-slate-200 dark:border-[#2a2a2a] flex items-center justify-center">
          {resolvedTombImage && !imageError ? (
            <img
              src={resolvedTombImage}
              alt={record.full_name}
              onError={() => setImageError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-400 dark:text-[#787774] gap-1">
              <MapPin className="w-8 h-8 stroke-[1.5]" />
              <span className="text-[11px]">No Photo Available</span>
            </div>
          )}

          {/* Plot Number Badge */}
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[10px] font-mono font-bold text-white border border-white/20">
            Plot #{record.id || 'N/A'}
          </div>

          {/* Cemetery Location Badge */}
          <div className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded-md bg-black/60 backdrop-blur-md text-[10px] text-white/90 flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 text-blue-400 shrink-0" />
            <span className="truncate">
              {record.latitude && record.longitude
                ? `${record.latitude.toFixed(5)}° N, ${record.longitude.toFixed(5)}° E`
                : 'Coordinates pending survey'}
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="pt-3.5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-[#3b82f6]">
                In Loving Memory
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-[#ebebeb] mt-0.5 truncate">
                {record.prefix && !record.full_name?.toLowerCase().startsWith(record.prefix.toLowerCase()) ? `${record.prefix} ${record.full_name}` : record.full_name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#9b9a97] mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6] shrink-0" />
                <span className="truncate">{record.cemetery_name || 'Philippine Memorial Park'}</span>
              </p>
            </div>

            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(record.id)}
                className={`p-2.5 rounded-xl border ios-press transition-all shrink-0 cursor-pointer ${
                  isFavorite
                    ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-[#3b82f6] shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#262626] dark:hover:bg-[#2e2e2e] border-slate-200 dark:border-[#2f2f2f] text-slate-400 dark:text-[#787774] hover:text-blue-600 dark:hover:text-[#3b82f6]'
                }`}
                title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-blue-600 dark:fill-[#3b82f6] text-blue-600 dark:text-[#3b82f6] animate-ios-pop' : ''}`} />
              </button>
            )}
          </div>

          {/* Dates Card */}
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-[#262626] border border-slate-200 dark:border-[#2f2f2f]">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-[#9b9a97] block mb-0.5">
                Date of Birth
              </span>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-[#ebebeb] font-mono">
                <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6]" />
                <span>{record.birth_date || 'Unknown'}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-[#9b9a97] block mb-0.5">
                Date of Death
              </span>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-[#ebebeb] font-mono">
                <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6]" />
                <span>{record.death_date || 'Unknown'}</span>
              </div>
            </div>
          </div>

          {/* Epitaph */}
          {record.epitaph && (
            <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-[#262626]/60 border border-slate-200 dark:border-[#2f2f2f] text-center">
              <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-[#787774] tracking-wider block mb-1">
                Epitaph Inscription
              </span>
              <p className="text-xs italic text-slate-700 dark:text-[#ebebeb]">
                "{record.epitaph}"
              </p>
            </div>
          )}

          {/* Actions: Strictly hide/disable map entry for Guest mode */}
          <div className="pt-1">
            {!isGuest ? (
              <button
                onClick={() => {
                  onClose();
                  onViewOnMap(record);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md ios-press cursor-pointer"
              >
                <Navigation className="w-4 h-4 text-white" />
                <span>Get Directions (Map)</span>
              </button>
            ) : onRequireAuth ? (
              <button
                onClick={() => {
                  onClose();
                  onRequireAuth();
                }}
                className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-200 dark:hover:bg-white/15 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Sign in to unlock Map Navigation</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
