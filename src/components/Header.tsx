import React, { useEffect, useState } from 'react';
import { User, LogIn, Settings } from 'lucide-react';
import { resolveImageUrl } from '../services/api';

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
  onOpenSettings
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const avatarSrc = currentUser?.avatar_url ? resolveImageUrl(currentUser.avatar_url) : '';

  useEffect(() => {
    setAvatarFailed(false);
  }, [currentUser?.avatar_url]);

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xs transition-colors select-none">
      {/* App Logo & Title */}
      <div className="flex items-center gap-2 min-w-0">
        <img
          src="/app-logo.png"
          alt="TombFinder"
          className="w-7 h-7 rounded-lg object-contain shrink-0"
        />
        <span className="font-bold text-[16px] tracking-tight text-slate-900 dark:text-[#ebebeb] leading-none truncate">
          TombFinder
        </span>
      </div>

      {/* Profile Picture Only & Settings Button */}
      <div className="flex items-center gap-1.5 shrink-0">
        {currentUser ? (
          <div
            className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 flex items-center justify-center shrink-0"
            title={currentUser.name || currentUser.username || 'Profile'}
          >
            {avatarSrc && !avatarFailed ? (
              <img
                src={avatarSrc}
                alt={currentUser.name || 'Profile'}
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            )}
          </div>
        ) : (
          onOpenAuth && (
            <button
              onClick={onOpenAuth}
              className="h-8 flex items-center gap-1 px-2.5 rounded-xl bg-blue-600 text-white font-semibold text-xs shadow-xs hover:bg-blue-700 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )
        )}

        <button
          onClick={onOpenSettings}
          className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:bg-[#262626] dark:text-[#9b9a97] dark:hover:text-[#ebebeb] dark:hover:bg-[#2c2c2c] ios-press cursor-pointer transition-colors shrink-0"
          title="Theme & Server Settings"
          aria-label="Settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
