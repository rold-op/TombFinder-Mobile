import React from 'react';
import { User, LogIn, LogOut, Settings, Shield } from 'lucide-react';

interface HeaderProps {
  currentUser?: any | null;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  serverUrl: string;
  isOnline: boolean;
  latencyMs: number;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  onOpenAuth,
  onLogout,
  serverUrl,
  isOnline,
  latencyMs,
  onOpenSettings
}) => {
  const displayHost = serverUrl ? serverUrl.replace(/^https?:\/\//, '').split('/')[0] : 'Local Server';

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between shadow-xs transition-colors select-none">
      {/* Title + live connection indicator */}
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-2">
          <img
            src="/app-logo.png"
            alt="TombFinder"
            className="w-6 h-6 rounded-lg object-contain shrink-0"
          />
          <span className="font-bold text-[16px] tracking-tight text-slate-900 dark:text-[#ebebeb] leading-tight">
            TombFinder
          </span>
          {currentUser && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium border border-blue-500/20">
              {currentUser.role || 'Member'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span
            className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
              isOnline
                ? 'bg-emerald-500 shadow-xs shadow-emerald-500/50'
                : 'bg-rose-500 shadow-xs shadow-rose-500/50'
            }`}
          />
          <span className={`text-[11px] font-semibold leading-none ${isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      {/* User Status / Auth & Settings Button */}
      <div className="flex items-center gap-2 shrink-0">
        {currentUser ? (
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-slate-100 dark:bg-white/10">
              {currentUser.avatar_url ? (
                <img
                  src={currentUser.avatar_url}
                  alt={currentUser.name}
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              )}
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 max-w-[90px] truncate">
                {currentUser.name ? currentUser.name.split(' ')[0] : currentUser.username || 'User'}
              </span>
            </div>

            {onLogout && (
              <button
                onClick={onLogout}
                title="Log Out"
                className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:bg-[#262626] dark:text-[#9b9a97] dark:hover:text-rose-400 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          onOpenAuth && (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 text-white font-semibold text-xs shadow-xs hover:bg-blue-700 active:scale-95 transition-all cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )
        )}

        <button
          onClick={onOpenSettings}
          className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:bg-[#262626] dark:text-[#9b9a97] dark:hover:text-[#ebebeb] dark:hover:bg-[#2c2c2c] ios-press cursor-pointer transition-colors"
          title="Theme & Server Settings"
          aria-label="Settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
