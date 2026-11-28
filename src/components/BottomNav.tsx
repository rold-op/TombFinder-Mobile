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
  const navItems: Array<{
    id: TabType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'search', label: 'Search', icon: Search },
    ...(!isGuest
      ? [
          { id: 'map' as TabType, label: 'Map', icon: MapPin },
          { id: 'scan' as TabType, label: 'Upload', icon: Camera }
        ]
      : []),
    { id: 'favorites', label: 'Favorites', icon: Heart },
    ...(!isGuest
      ? [
          {
            id: 'queue' as TabType,
            label: 'Queue',
            icon: Clock,
            badge: pendingQueueCount > 0 ? pendingQueueCount : undefined
          }
        ]
      : [])
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-white/10 px-2 py-1.5 flex items-center justify-around pb-safe transition-colors select-none">
      {navItems.map(item => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChangeTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex-1 flex flex-col items-center justify-center gap-1 py-1 px-2 rounded-xl ios-tab-item cursor-pointer transition-colors duration-150 ${
              isActive
                ? 'text-blue-600 dark:text-[#3b82f6] font-semibold'
                : 'text-slate-500 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
            }`}
          >
            <span
              className={`relative px-3.5 py-1 rounded-full flex items-center justify-center transition-colors duration-150 ${
                isActive ? 'bg-blue-50 dark:bg-blue-500/15' : 'bg-transparent'
              }`}
            >
              <Icon
                className={`w-5 h-5 transition-transform duration-150 ${
                  isActive ? 'animate-ios-pop text-blue-600 dark:text-[#3b82f6]' : ''
                } ${item.id === 'favorites' && isActive ? 'fill-blue-600 dark:fill-[#3b82f6]' : ''}`}
              />
              {item.badge !== undefined && (
                <span className="absolute -top-1 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-blue-600 dark:bg-blue-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                  {item.badge}
                </span>
              )}
            </span>
            <span className="text-[10px] tracking-tight leading-none">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
