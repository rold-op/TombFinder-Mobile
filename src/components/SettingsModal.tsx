import React, { useState } from 'react';
import { X, Server, RefreshCw, FileText, ShieldCheck, LogOut, User, Shield } from 'lucide-react';
import { ThemeMode } from '../types';
import { checkServerHealth, resolveImageUrl } from '../services/api';
import { LegalModal, LegalDocType } from './LegalModal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  currentServerUrl?: string;
  onSaveServerUrl?: (url: string) => void;
  isOnline?: boolean;
  latencyMs?: number;
  currentUser?: any | null;
  onLogout?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  onChangeTheme,
  currentServerUrl = '',
  onSaveServerUrl,
  isOnline = false,
  latencyMs = 0,
  currentUser,
  onLogout
}) => {
  if (!isOpen) return null;

  const [inputUrl, setInputUrl] = useState(currentServerUrl);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const avatarSrc = currentUser?.avatar_url ? resolveImageUrl(currentUser.avatar_url) : '';

  const isDark =
    theme === 'dark' ||
    (theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const handleTestConnection = async (customUrl?: string) => {
    setTesting(true);
    setTestResult(null);
    const urlToTest = customUrl !== undefined ? customUrl : inputUrl;
    try {
      const res = await checkServerHealth(urlToTest);
      setTestResult({
        ok: res.ok,
        message: res.ok ? `Connected (${res.latencyMs}ms)` : (res.statusDetail || 'Server unreachable')
      });
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err.message || 'Connection failed'
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveUrl = () => {
    if (onSaveServerUrl) {
      onSaveServerUrl(inputUrl);
    }
    handleTestConnection(inputUrl);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-ios-fade select-none"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-[#1e1e20] border border-slate-200 dark:border-[#2f2f32] w-full max-w-md rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl animate-ios-sheet transition-colors max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between pb-3.5 border-b border-slate-200 dark:border-[#2f2f32]">
          <div>
            <h3 className="font-semibold text-base text-[#0f172a] dark:text-[#ebebeb]">App &amp; Server Settings</h3>
            <p className="text-xs text-[#64748b] dark:text-[#9b9a97] mt-0.5">Customize appearance and web server link</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-[#787774] dark:hover:text-[#ebebeb] hover:bg-slate-100 dark:hover:bg-[#2c2c2e] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Server Connection URL & Online/Offline Status */}
        {onSaveServerUrl && (
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#2f2f32] bg-slate-50 dark:bg-[#262629] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0f172a] dark:text-[#ebebeb]">
                <Server className="w-4 h-4 text-blue-600 dark:text-[#3b82f6]" />
                <span>Web Server Address (APK Host)</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white dark:bg-[#1a1a1c] border border-slate-200 dark:border-[#38383d]">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isOnline
                      ? 'bg-emerald-500 shadow-xs shadow-emerald-500/50'
                      : 'bg-rose-500 shadow-xs shadow-rose-500/50'
                  }`}
                />
                <span
                  className={`text-[11px] font-semibold leading-none ${
                    isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isOnline ? `Online${latencyMs > 0 ? ` (${latencyMs}ms)` : ''}` : 'Offline'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-[#9b9a97] leading-relaxed">
              When installed as an APK on Android, enter your computer's local Wi-Fi IP (e.g. <code className="font-mono text-blue-600 dark:text-blue-400">http://192.168.1.X:3000</code>) or public URL.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                data-no-capitalize="true"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck="false"
                value={inputUrl}
                onChange={e => setInputUrl(e.target.value)}
                placeholder="http://192.168.1.X:3000"
                className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#1a1a1c] border border-slate-200 dark:border-[#38383d] text-xs font-mono outline-none text-[#0f172a] dark:text-[#ebebeb] focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleSaveUrl}
                className="px-3 py-2 rounded-lg bg-[#2563eb] text-white text-xs font-semibold ios-press cursor-pointer shrink-0 shadow-xs"
              >
                Save
              </button>
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  const defaultUrl = 'http://192.168.1.10:3000';
                  setInputUrl(defaultUrl);
                  if (onSaveServerUrl) onSaveServerUrl(defaultUrl);
                  handleTestConnection(defaultUrl);
                }}
                className="text-[11px] text-blue-600 dark:text-blue-400 font-medium underline cursor-pointer"
              >
                Set to 192.168.1.10:3000
              </button>
              <button
                type="button"
                onClick={() => handleTestConnection()}
                disabled={testing}
                className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-[#3b82f6] font-medium ios-press cursor-pointer hover:underline"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
                <span>Test Connection</span>
              </button>
            </div>
            {testResult && (
              <div className="text-xs px-2.5 py-1.5 rounded-lg font-medium bg-blue-500/10 text-blue-700 dark:text-[#60a5fa] border border-blue-500/25">
                {testResult.message}
              </div>
            )}
          </div>
        )}


        {/* Display Appearance: Toggle Button between Light and Dark Mode (Text-only) */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#0f172a] dark:text-[#ebebeb]">
            Display Appearance
          </div>
          <div className="p-1 rounded-xl bg-slate-100 dark:bg-[#28282b] border border-slate-200 dark:border-[#333338] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                !isDark
                  ? 'bg-white dark:bg-[#38383e] text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200/80 dark:border-white/10'
                  : 'text-slate-600 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
              }`}
            >
              Light Mode
            </button>

            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                isDark
                  ? 'bg-white dark:bg-[#38383e] text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200/80 dark:border-white/10'
                  : 'text-slate-600 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-[#ebebeb]'
              }`}
            >
              Dark Mode
            </button>
          </div>
        </div>

        {/* Legal & Policies Section */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#0f172a] dark:text-[#ebebeb]">
            Legal &amp; Policies
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#262629] dark:hover:bg-[#2e2e32] text-[#0f172a] dark:text-[#ebebeb] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ios-press"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Terms</span>
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#262629] dark:hover:bg-[#2e2e32] text-[#0f172a] dark:text-[#ebebeb] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ios-press"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Privacy Policy</span>
            </button>
          </div>
        </div>

        {/* Account & Session (Synced Profile + Log Out) */}
        {currentUser && (
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#2f2f32] bg-slate-50 dark:bg-[#262629] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-blue-500/10 border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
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
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0f172a] dark:text-[#ebebeb] truncate">
                  {currentUser.name || currentUser.username || 'Account'}
                </div>
                <div className="inline-flex items-center gap-1 mt-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                  <Shield className="w-3 h-3 shrink-0" />
                  <span>{currentUser.role || 'Member'}</span>
                </div>
              </div>
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            )}
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs shadow-xs ios-press cursor-pointer transition-colors"
        >
          Done
        </button>
      </div>

      <LegalModal
        isOpen={legalDoc !== null}
        activeDoc={legalDoc || 'terms'}
        onChangeDoc={setLegalDoc}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
};