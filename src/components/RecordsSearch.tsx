import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calendar, Heart, ChevronRight, User, RotateCw, X, Search, ArrowRight, WifiOff, ArrowLeft } from 'lucide-react';
import { DeceasedRecord } from '../types';
import { searchRecords, resolveImageUrl, getServerUrl } from '../services/api';

const REMEMBRANCE_QUOTES = [
  "Their memories live on. Find where they rest.",
  "Forever remembered, never forgotten.",
  "Find the ones who will always remain in your heart.",
  "Though gone, their love remains.",
  "Every name holds a lifetime of memories.",
  "Some bonds last beyond a lifetime.",
  "Remember those who will never be forgotten.",
  "Their stories live on in our hearts.",
  "Find your loved ones and honor their memory.",
  "Search for the ones you hold dear.",
  "A simple search, a meaningful remembrance.",
  "Find their resting place, keep their memory alive.",
  "Let every memory lead you back to them.",
  "Discover where your loved ones rest.",
  "Remember, reconnect, and honor."
];

export type NameFilterMode = 'all' | 'first_name' | 'last_name';

interface RecordsSearchProps {
  onSelectRecord: (record: DeceasedRecord) => void;
  onFocusMarkerOnMap?: (markerId: string) => void;
  onOpenSettings?: () => void;
}

/**
 * Utility helper to extract first name, last name (surname), and full name
 * from a DeceasedRecord, falling back to name string parsing when separate fields are missing.
 */
export function parseRecordNames(rec: DeceasedRecord): {
  firstName: string;
  lastName: string;
  fullName: string;
} {
  let firstName = (rec.first_name || '').trim();
  let lastName = (rec.surname || '').trim();
  const fullName = (rec.full_name || '').trim();

  if (!firstName || !lastName) {
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (!firstName && parts.length > 0) {
      firstName = parts[0];
    }
    if (!lastName && parts.length > 1) {
      lastName = parts[parts.length - 1];
    } else if (!lastName && parts.length === 1) {
      lastName = parts[0];
    }
  }

  return { firstName, lastName, fullName };
}

export const RecordsSearch: React.FC<RecordsSearchProps> = ({
  onSelectRecord,
  onOpenSettings
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [filterMode, setFilterMode] = useState<NameFilterMode>('all');
  const [records, setRecords] = useState<DeceasedRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Typewriter animation state
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    // Only cycle typewriter when search is idle to save CPU cycles
    if (isSearchActive) return;

    const currentQuote = REMEMBRANCE_QUOTES[quoteIndex];
    let timer: any;

    if (!isDeleting) {
      // Typing forward
      if (displayedText.length < currentQuote.length) {
        timer = setTimeout(() => {
          setDisplayedText(currentQuote.slice(0, displayedText.length + 1));
        }, 40);
      } else {
        // Pause for 5 seconds before next text
        timer = setTimeout(() => {
          setIsDeleting(true);
        }, 5000);
      }
    } else {
      // Deleting
      if (displayedText.length > 0) {
        timer = setTimeout(() => {
          setDisplayedText(currentQuote.slice(0, displayedText.length - 1));
        }, 20);
      } else {
        setIsDeleting(false);
        setQuoteIndex(prev => (prev + 1) % REMEMBRANCE_QUOTES.length);
      }
    }

    return () => clearTimeout(timer);
  }, [displayedText, isDeleting, quoteIndex, isSearchActive]);

  // Pull-to-refresh state
  const [pullY, setPullY] = useState(0);
  const touchStartY = useRef<number | null>(null);

  const fetchList = async (isPullRefresh = false) => {
    if (isPullRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await searchRecords('');
      setRecords(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load records');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setPullY(0);
    }
  };

  useEffect(() => {
    fetchList();
  }, []);

  // Touch gesture handlers for pull-down refresh
  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 5 && !refreshing && !isSearchActive) {
      touchStartY.current = e.touches[0].clientY;
    } else {
      touchStartY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null || refreshing || isSearchActive) return;
    const currentY = e.touches[0].clientY;
    const deltaY = currentY - touchStartY.current;
    if (deltaY > 0 && window.scrollY <= 5) {
      const damped = Math.min(Math.pow(deltaY, 0.85) * 2, 70);
      setPullY(damped);
    } else {
      setPullY(0);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartY.current !== null && pullY >= 50 && !refreshing) {
      fetchList(true);
    } else {
      setPullY(0);
    }
    touchStartY.current = null;
  };

  /**
   * Activate search: smooth transition to top of screen and auto-focus soft keyboard
   */
  const handleActivateSearch = () => {
    if (!isSearchActive) {
      setIsSearchActive(true);
    }
    // Auto-focus the input field with slight delay to ensure smooth transition
    setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  };

  /**
   * Cancel / Dismiss search: hide keyboard, clear input, and return smoothly to idle centered position
   */
  const handleCancelSearch = () => {
    inputRef.current?.blur();
    setSearchQuery('');
    setIsSearchActive(false);
  };

  /**
   * Real-time prefix search matching (as-you-type starting from the first letter)
   */
  const matchingRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    return records.filter(rec => {
      const { firstName, lastName, fullName } = parseRecordNames(rec);
      const f = firstName.toLowerCase();
      const l = lastName.toLowerCase();
      const full = fullName.toLowerCase();

      if (filterMode === 'first_name') {
        // Strict prefix matching against First Name
        return f.startsWith(q);
      }

      if (filterMode === 'last_name') {
        // Strict prefix matching against Surname / Last Name
        return l.startsWith(q);
      }

      // 'all' mode: evaluates prefix against first name, last name, full name, or individual name words
      const nameParts = full.split(/\s+/).filter(Boolean);
      return (
        full.startsWith(q) ||
        f.startsWith(q) ||
        l.startsWith(q) ||
        nameParts.some(part => part.startsWith(q))
      );
    });
  }, [records, searchQuery, filterMode]);

  const hasSearch = searchQuery.trim().length > 0;

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`px-4 max-w-lg mx-auto select-none transition-all duration-300 ease-out ${
        isSearchActive
          ? 'pt-2 pb-28 min-h-[90vh]'
          : 'min-h-[75vh] flex flex-col justify-center items-center pb-20'
      }`}
      style={{
        transform: pullY > 0 ? `translateY(${pullY * 0.5}px)` : 'none'
      }}
    >
      {/* Pull-to-refresh indicator (idle state only) */}
      {!isSearchActive && (pullY > 0 || refreshing) && (
        <div className="flex items-center justify-center gap-2 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 transition-all w-full mb-2">
          <RotateCw
            className={`w-4 h-4 ${refreshing ? 'animate-spin' : pullY >= 50 ? 'rotate-180 transition-transform' : ''}`}
          />
          <span>{refreshing ? 'Refreshing...' : pullY >= 50 ? 'Release to refresh' : 'Pull down to refresh'}</span>
        </div>
      )}

      {/* Main Container: Smoothly translates from center to top */}
      <div className={`w-full flex flex-col transition-all duration-300 ease-out ${isSearchActive ? 'mb-2' : 'my-auto items-center text-center'}`}>
        
        {/* H2 Title with Typewriter Animation - Fades out & collapses smoothly when search activates */}
        <div
          className={`w-full overflow-hidden transition-all duration-300 ease-out ${
            isSearchActive
              ? 'max-h-0 opacity-0 -translate-y-4 pointer-events-none mb-0'
              : 'max-h-36 opacity-100 translate-y-0 mb-5'
          }`}
        >
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-[#ebebeb] px-4 max-w-md mx-auto leading-snug text-center min-h-[56px] sm:min-h-[64px] flex items-center justify-center select-none">
            {displayedText}
          </h2>
        </div>

        {/* Docked / Centered Search Bar & Cancel Action */}
        <div className="w-full relative max-w-md mx-auto">
          <div className="flex items-center gap-2 w-full">
            {/* Optional Back button when search is docked */}
            {isSearchActive && (
              <button
                type="button"
                onClick={handleCancelSearch}
                aria-label="Back"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-[#ebebeb] hover:bg-slate-200/60 dark:hover:bg-white/10 shrink-0 ios-press cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
            )}

            {/* Search Input Box */}
            <form
              onSubmit={e => {
                e.preventDefault();
                inputRef.current?.blur();
              }}
              onClick={handleActivateSearch}
              className={`flex-1 bg-white dark:bg-[#202022] border rounded-2xl p-1.5 pl-3.5 shadow-sm shadow-slate-200/60 dark:shadow-black/30 transition-all flex items-center gap-2 ${
                isSearchActive
                  ? 'border-blue-500 ring-2 ring-blue-500/20'
                  : 'border-slate-200/80 dark:border-white/10 hover:shadow-md'
              }`}
            >
              <Search className="w-4 h-4 text-slate-400 dark:text-[#787774] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onFocus={handleActivateSearch}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  if (!isSearchActive) setIsSearchActive(true);
                }}
                placeholder={
                  filterMode === 'first_name'
                    ? 'Type first name (e.g. David)...'
                    : filterMode === 'last_name'
                    ? 'Type last name (e.g. Santos)...'
                    : 'Search deceased records by name...'
                }
                autoCapitalize="words"
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
                className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-[#ebebeb] placeholder-slate-400 dark:placeholder-[#787774] outline-none"
              />

              {/* Clear Query Button */}
              {searchQuery && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setSearchQuery('');
                    inputRef.current?.focus();
                  }}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0 cursor-pointer"
                  aria-label="Clear search input"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Enter / Action Button */}
              {!isSearchActive ? (
                <button
                  type="button"
                  onClick={handleActivateSearch}
                  aria-label="Search"
                  title="Search records"
                  className="w-9 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-500/30 ios-press cursor-pointer transition-all"
                >
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              ) : null}
            </form>

            {/* Cancel Action Text Button */}
            {isSearchActive && (
              <button
                type="button"
                onClick={handleCancelSearch}
                className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 active:opacity-70 px-1 py-2 shrink-0 ios-press cursor-pointer transition-opacity"
              >
                Cancel
              </button>
            )}
          </div>

          {/* Name Attribute Filtering Controls (Segmented Toggle Pills) */}
          {isSearchActive && (
            <div className="flex items-center gap-1.5 mt-2.5 px-0.5 animate-in fade-in slide-in-from-top-1 duration-200">
              <span className="text-[11px] font-semibold text-slate-400 dark:text-[#787774] mr-1 uppercase tracking-wider shrink-0 select-none">
                Filter:
              </span>
              {[
                { id: 'all', label: 'All Names' },
                { id: 'first_name', label: 'First Name' },
                { id: 'last_name', label: 'Last Name' },
              ].map(tab => {
                const active = filterMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMode(tab.id as NameFilterMode)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 ios-press cursor-pointer select-none ${
                      active
                        ? 'bg-blue-600 text-white shadow-xs shadow-blue-500/30'
                        : 'bg-white dark:bg-[#202022] text-slate-600 dark:text-[#9b9a97] border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-[#28282a]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Centered Modal for Connection Error (Failed to fetch) */}
      {error && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-ios-fade">
          <div className="w-full max-w-sm bg-white dark:bg-[#202022] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-2xl flex flex-col items-center text-center animate-ios-sheet">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-[#60a5fa] flex items-center justify-center mb-3.5">
              <WifiOff className="w-6 h-6 stroke-[2.2]" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-[#ebebeb] mb-1.5">
              Connection Error
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#9b9a97] leading-relaxed mb-3">
              {error.toLowerCase().includes('fetch') || error.toLowerCase().includes('network')
                ? 'Unable to connect to the server. Please verify your phone is on the same Wi-Fi network and check your server IP address.'
                : error}
            </p>
            <div className="text-[11px] font-mono text-slate-500 dark:text-[#888888] bg-slate-100 dark:bg-[#18181a] px-2.5 py-1.5 rounded-lg mb-4 truncate w-full">
              Target: {getServerUrl()}
            </div>
            <div className="flex flex-col gap-2 w-full">
              <div className="flex gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-[#383838] text-xs font-semibold text-slate-700 dark:text-[#ebebeb] hover:bg-slate-100 dark:hover:bg-[#2c2c2c] ios-press transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={() => fetchList()}
                  disabled={loading || refreshing}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-xs font-semibold text-white shadow-sm shadow-blue-500/30 flex items-center justify-center gap-1.5 ios-press transition-all cursor-pointer"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${loading || refreshing ? 'animate-spin' : ''}`} />
                  <span>Retry</span>
                </button>
              </div>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    onOpenSettings();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#28282b] dark:hover:bg-[#323236] text-xs font-medium text-slate-700 dark:text-[#ebebeb] flex items-center justify-center gap-1.5 ios-press transition-colors cursor-pointer"
                >
                  Configure Server Settings
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Results & Real-Time Prefix Feedback */}
      {isSearchActive && (
        <div className="w-full space-y-2 mt-3 animate-in fade-in slide-in-from-top-2 duration-200">
          {/* Active Search Context Indicator */}
          {!hasSearch ? (
            <div className="text-center py-12 px-4 rounded-2xl bg-white/60 dark:bg-[#202022]/60 border border-dashed border-slate-300 dark:border-white/10 mt-2">
              <Search className="w-8 h-8 text-blue-500/70 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800 dark:text-[#ebebeb]">
                {filterMode === 'first_name'
                  ? 'Prefix search by First Name'
                  : filterMode === 'last_name'
                  ? 'Prefix search by Last Name'
                  : 'Real-time Name Prefix Search'}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#9b9a97] mt-1 max-w-xs mx-auto">
                Type the first letter (e.g. "{filterMode === 'last_name' ? 'S' : 'D'}") to instantly filter matching deceased records.
              </p>
            </div>
          ) : matchingRecords.length === 0 ? (
            <div className="text-center py-10 px-4 rounded-2xl bg-white dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] shadow-xs">
              <Heart className="w-8 h-8 text-slate-300 dark:text-[#787774] mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800 dark:text-[#ebebeb]">
                No deceased records found
              </p>
              <p className="text-xs text-slate-500 dark:text-[#9b9a97] mt-1">
                No names starting with "{searchQuery}" under {filterMode === 'first_name' ? 'First Name' : filterMode === 'last_name' ? 'Last Name' : 'All Names'}.
              </p>
            </div>
          ) : (
            <>
              {/* Match Count Header */}
              <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-[#9b9a97]">
                <span>
                  Prefix <strong className="text-blue-600 dark:text-blue-400">"{searchQuery}"</strong> ({matchingRecords.length} {matchingRecords.length === 1 ? 'record' : 'records'})
                </span>
                <span className="capitalize text-[11px] font-medium bg-slate-100 dark:bg-[#202022] px-2 py-0.5 rounded-md">
                  {filterMode === 'all' ? 'All' : filterMode === 'first_name' ? 'First' : 'Last'}
                </span>
              </div>

              {/* Records List */}
              {matchingRecords.map(rec => (
                <div
                  key={rec.id}
                  onClick={() => onSelectRecord(rec)}
                  className="p-3 rounded-xl bg-white dark:bg-[#202022] border border-slate-200/80 dark:border-[#2f2f2f] hover:border-blue-500/50 hover:bg-slate-50 dark:hover:bg-[#262626] cursor-pointer ios-card flex items-center gap-3 shadow-xs hover:shadow-sm select-none transition-all"
                >
                  {/* Thumbnail */}
                  <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-[#262626] overflow-hidden shrink-0 flex items-center justify-center border border-slate-200/80 dark:border-[#2f2f2f]">
                    {rec.tombstone_image_url ? (
                      <img
                        src={resolveImageUrl(rec.tombstone_image_url)}
                        alt={rec.full_name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        onError={e => {
                          const target = e.currentTarget;
                          target.style.display = 'none';
                          if (target.parentElement) {
                            target.parentElement.innerHTML = '<span class="text-xs text-slate-400 font-bold">TF</span>';
                          }
                        }}
                      />
                    ) : (
                      <User className="w-5 h-5 text-slate-400 dark:text-[#787774]" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-[#ebebeb] truncate flex items-center gap-1.5">
                      {rec.prefix && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-semibold shrink-0">
                          {rec.prefix}
                        </span>
                      )}
                      <span className="truncate">{rec.full_name}</span>
                    </h3>

                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#9b9a97] mt-0.5">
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
                      <p className="text-[11px] text-slate-500/90 dark:text-[#9b9a97]/90 italic truncate mt-0.5">
                        "{rec.epitaph}"
                      </p>
                    )}
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-[#787774] shrink-0" />
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};
