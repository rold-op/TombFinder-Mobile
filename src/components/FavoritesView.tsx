import React, { useState, useEffect } from 'react';
import { Heart, Calendar, ChevronRight, User, Search, RotateCw, ArrowRight } from 'lucide-react';
import { DeceasedRecord } from '../types';
import { searchRecords, resolveImageUrl } from '../services/api';

interface FavoritesViewProps {
  favoriteIds: number[];
  onSelectRecord: (record: DeceasedRecord) => void;
  onToggleFavorite: (id: number) => void;
  onBrowseRecords: () => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  favoriteIds,
  onSelectRecord,
  onToggleFavorite,
  onBrowseRecords
}) => {
  const [allRecords, setAllRecords] = useState<DeceasedRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRecords = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchRecords('');
      setAllRecords(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const favoriteRecords = allRecords.filter(r => favoriteIds.includes(r.id));

  return (
    <div className="pb-28 pt-3 px-3.5 max-w-lg mx-auto select-none transition-colors">
      {/* Header Banner */}
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200 dark:border-[#2f2f2f]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-[#3b82f6] flex items-center justify-center">
            <Heart className="w-4 h-4 fill-blue-600 dark:fill-[#3b82f6]" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#ebebeb]">
              Favorite Records
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-[#9b9a97]">
              {favoriteRecords.length} memorial{favoriteRecords.length === 1 ? '' : 's'} saved
            </p>
          </div>
        </div>

        {loading && (
          <RotateCw className="w-4 h-4 text-blue-600 dark:text-[#3b82f6] animate-spin" />
        )}
      </div>

      {error && (
        <div className="p-3 mb-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 dark:text-rose-300 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchRecords} className="underline font-semibold">Retry</button>
        </div>
      )}

      {/* List of Favorited Records */}
      {favoriteRecords.length > 0 ? (
        <div className="space-y-2">
          {favoriteRecords.map((rec, idx) => (
            <div
              key={rec.id}
              onClick={() => onSelectRecord(rec)}
              style={{ animationDelay: `${Math.min(idx * 28, 220)}ms` }}
              className="animate-ios-row p-3 rounded-xl bg-white dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] hover:border-blue-500/50 hover:bg-slate-50 dark:hover:bg-[#262626] cursor-pointer ios-card flex items-center gap-3 shadow-xs select-none"
            >
              {/* Thumbnail */}
              <div className="w-12 h-12 rounded-lg bg-slate-100 dark:bg-[#262626] overflow-hidden shrink-0 flex items-center justify-center border border-slate-200 dark:border-[#2f2f2f]">
                {rec.tombstone_image_url ? (
                  <img
                    src={resolveImageUrl(rec.tombstone_image_url)}
                    alt={rec.full_name}
                    className="w-full h-full object-cover"
                    onError={e => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <User className="w-5 h-5 text-slate-400 dark:text-[#787774]" />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm text-slate-900 dark:text-[#ebebeb] truncate mb-0.5 flex items-center gap-1.5">
                  {rec.prefix && (
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-semibold shrink-0">
                      {rec.prefix}
                    </span>
                  )}
                  <span className="truncate">{rec.full_name}</span>
                </h3>

                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#9b9a97] mb-0.5">
                  <span className="flex items-center gap-1 font-mono">
                    <Calendar className="w-3 h-3 text-slate-400 dark:text-[#787774]" />
                    <span>{rec.birth_date?.slice(0, 4) || '—'} – {rec.death_date?.slice(0, 4) || '—'}</span>
                  </span>
                  {rec.cemetery_name && (
                    <>
                      <span>•</span>
                      <span className="truncate">{rec.cemetery_name}</span>
                    </>
                  )}
                </div>

                {rec.epitaph && (
                  <p className="text-[11px] text-slate-500/90 dark:text-[#9b9a97]/90 italic truncate">
                    "{rec.epitaph}"
                  </p>
                )}
              </div>

              {/* Heart unfavorite button */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(rec.id);
                }}
                className="p-2 rounded-lg text-blue-600 dark:text-[#3b82f6] hover:bg-blue-500/10 ios-press cursor-pointer transition-all"
                title="Remove from favorites"
              >
                <Heart className="w-4 h-4 fill-blue-600 dark:fill-[#3b82f6] animate-ios-pop" />
              </button>

              <ChevronRight className="w-4 h-4 text-blue-600 dark:text-[#3b82f6] shrink-0" />
            </div>
          ))}
        </div>
      ) : !loading && (
        <div className="text-center py-14 px-4 rounded-2xl bg-white dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] shadow-sm animate-ios-alert">
          <div className="w-12 h-12 rounded-full bg-blue-500/10 text-blue-600 dark:text-[#3b82f6] flex items-center justify-center mx-auto mb-3">
            <Heart className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#ebebeb] mb-1">
            No Saved Favorites Yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#9b9a97] max-w-xs mx-auto mb-4 leading-relaxed">
            When viewing any deceased record, tap the heart icon beside their name to bookmark them here for fast retrieval.
          </p>
          <button
            onClick={onBrowseRecords}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-xs shadow-sm ios-press cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search Records</span>
            <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
          </button>
        </div>
      )}
    </div>
  );
};

