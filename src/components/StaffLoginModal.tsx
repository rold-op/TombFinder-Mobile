import React, { useState } from 'react';
import { X, ShieldCheck, Mail, Lock, Eye, EyeOff, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { authenticateStaff } from '../services/api';

interface StaffLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user?: any) => void;
}

export const StaffLoginModal: React.FC<StaffLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  if (!isOpen) return null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const result = await authenticateStaff(email, password);

    setLoading(false);

    if (result.success) {
      onSuccess(result.user);
      onClose();
    } else {
      setErrorMessage(result.error || 'Invalid credentials. Only accounts registered in the web system are accepted.');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-ios-fade select-none"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] w-full max-w-sm rounded-2xl p-6 shadow-2xl relative transition-colors animate-ios-alert"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-[#9b9a97] dark:hover:text-[#ebebeb] hover:bg-slate-100 dark:hover:bg-[#262626] ios-press cursor-pointer transition-colors"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Brand Shield Badge */}
        <div className="mx-auto w-12 h-12 mb-3.5 rounded-2xl bg-blue-500/10 dark:bg-blue-500/20 text-[#2563eb] dark:text-[#60a5fa] border border-blue-500/25 flex items-center justify-center shadow-xs">
          <ShieldCheck className="w-6 h-6 stroke-[2]" />
        </div>

        {/* Header Text */}
        <div className="mb-4 text-center">
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <h3 className="font-bold text-[17px] tracking-tight text-slate-900 dark:text-[#ebebeb]">
              Staff Authentication
            </h3>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
              Field Mode
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#9b9a97] leading-relaxed max-w-[270px] mx-auto">
            Log in with your registered TombFinder web system account to unlock field scanning tools.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Email Input */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-[#9b9a97] mb-1 text-left">
              Registered Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 dark:text-[#787774] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={e => {
                  setEmail(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="staff@tombfinder.com"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#262626] text-slate-900 dark:text-[#ebebeb] text-xs border border-slate-200 dark:border-[#2f2f2f] outline-none focus:border-[#2563eb] focus:ring-1 focus:ring-[#2563eb] transition-all placeholder:text-slate-400 dark:placeholder:text-[#787774]"
              />
            </div>
          </div>

          {/* Password Input */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-[#9b9a97] mb-1 text-left">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 dark:text-[#787774] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="••••••••"
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-[#262626] text-slate-900 dark:text-[#ebebeb] text-xs border border-slate-200 dark:border-[#2f2f2f] outline-none focus:border-[#2563eb] focus:ring-1 focus:ring-[#2563eb] transition-all placeholder:text-slate-400 dark:placeholder:text-[#787774]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-[#787774] dark:hover:text-[#ebebeb] transition-colors p-0.5"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-500 dark:text-red-400 text-xs flex items-center gap-1.5 text-left">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#262626] dark:hover:bg-[#2c2c2c] text-slate-700 dark:text-[#ebebeb] font-medium text-xs border border-slate-200 dark:border-[#2f2f2f] ios-press cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="py-2.5 px-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs shadow-md shadow-blue-500/20 flex items-center justify-center gap-1.5 ios-press disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
