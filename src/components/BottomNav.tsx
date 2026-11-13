import React from 'react';
import { Search, MapPin, Camera, Heart, Clock } from 'lucide-react';
import { TabType } from '../types';

interface BottomNavProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  pendingQueueCount: number;
  isGuest?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  pendingQueueCount,
  isGuest = false
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-white/10 px-4 py-1.5 flex items-center justify-around pb-safe shadow-lg transition-colors select-none">
      {/* 1. Search Section (Always Available) */}
      <button
        type="button"
        onClick={() => onChangeTab('search')}
        className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl ios-tab-item cursor-pointer transition-all ${
          activeTab === 'search'
            ? 'text-blue-600 dark:text-[#3b82f6] font-semibold'
            : 'text-slate-500 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
        }`}
      >
        <Search className={`w-5 h-5 transition-transform duration-200 ${activeTab === 'search' ? 'scale-110 text-blue-600 dark:text-[#3b82f6]' : ''}`} />
        <span className="text-[10px] tracking-tight">Search</span>
      </button>

      {/* Authenticated Mode: 2. Map Section */}
      {!isGuest && (
        <button
          type="button"
          onClick={() => onChangeTab('map')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl ios-tab-item cursor-pointer transition-all ${
            activeTab === 'map'
              ? 'text-blue-600 dark:text-[#3b82f6] font-semibold'
              : 'text-slate-500 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
          }`}
        >
          <MapPin className={`w-5 h-5 transition-transform duration-200 ${activeTab === 'map' ? 'scale-110 text-blue-600 dark:text-[#3b82f6]' : ''}`} />
          <span className="text-[10px] tracking-tight">Map</span>
        </button>
      )}

      {/* Authenticated Mode: 3. Upload Image Section */}
      {!isGuest && (
        <button
          type="button"
          onClick={() => onChangeTab('scan')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl ios-tab-item cursor-pointer transition-all ${
            activeTab === 'scan'
              ? 'text-blue-600 dark:text-[#3b82f6] font-semibold'
              : 'text-slate-500 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
          }`}
        >
          <div className={`p-1 rounded-lg ${activeTab === 'scan' ? 'bg-blue-600 text-white shadow-xs' : ''}`}>
            <Camera className={`w-4 h-4 transition-transform duration-200 ${activeTab === 'scan' ? 'scale-105' : ''}`} />
          </div>
          <span className="text-[10px] tracking-tight">Upload</span>
        </button>
      )}

      {/* Favorites Section (Always Available - Position 2 for Guest, Position 4 for Authenticated) */}
      <button
        type="button"
        onClick={() => onChangeTab('favorites')}
        className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl ios-tab-item cursor-pointer transition-all ${
          activeTab === 'favorites'
            ? 'text-blue-600 dark:text-[#3b82f6] font-semibold'
            : 'text-slate-500 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
        }`}
      >
        <Heart className={`w-5 h-5 transition-transform duration-200 ${activeTab === 'favorites' ? 'fill-blue-600 dark:fill-[#3b82f6] text-blue-600 dark:text-[#3b82f6] scale-110 animate-ios-pop' : ''}`} />
        <span className="text-[10px] tracking-tight">Favorites</span>
      </button>

      {/* Authenticated Mode: 5. Queue Section */}
      {!isGuest && (
        <button
          type="button"
          onClick={() => onChangeTab('queue')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl relative ios-tab-item cursor-pointer transition-all ${
            activeTab === 'queue'
              ? 'text-blue-600 dark:text-[#3b82f6] font-semibold'
              : 'text-slate-500 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
          }`}
        >
          <Clock className={`w-5 h-5 transition-transform duration-200 ${activeTab === 'queue' ? 'scale-110 text-blue-600 dark:text-[#3b82f6]' : ''}`} />
          <span className="text-[10px] tracking-tight">Queue</span>
          {pendingQueueCount > 0 && (
            <span className="absolute -top-0.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-blue-600 dark:bg-blue-500 text-white text-[9.5px] font-bold flex items-center justify-center animate-pulse shadow-sm">
              {pendingQueueCount}
            </span>
          )}
        </button>
      )}
    </nav>
  );
};
