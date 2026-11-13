import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface NoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  type?: 'success' | 'info' | 'warning' | 'error';
  confirmText?: string;
}

export const NoticeModal: React.FC<NoticeModalProps> = ({
  isOpen,
  onClose,
  title,
  message,
  type = 'success',
  confirmText = 'OK'
}) => {
  if (!isOpen) return null;

  const icons = {
    success: <CheckCircle2 className="w-7 h-7 text-blue-600 dark:text-[#60a5fa]" />,
    info: <Info className="w-7 h-7 text-blue-600 dark:text-[#60a5fa]" />,
    warning: <AlertCircle className="w-7 h-7 text-blue-600 dark:text-[#60a5fa]" />,
    error: <AlertCircle className="w-7 h-7 text-blue-600 dark:text-[#60a5fa]" />
  };

  const badgeBg = {
    success: 'bg-blue-500/10 dark:bg-blue-500/15 border-blue-500/20',
    info: 'bg-blue-500/10 dark:bg-blue-500/15 border-blue-500/20',
    warning: 'bg-blue-500/10 dark:bg-blue-500/15 border-blue-500/20',
    error: 'bg-blue-500/10 dark:bg-blue-500/15 border-blue-500/20'
  };

  const defaultTitles = {
    success: 'Success',
    info: 'Notice',
    warning: 'Attention',
    error: 'Error'
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-ios-fade select-none"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-[#202022] border border-slate-200/90 dark:border-white/10 w-full max-w-sm rounded-[24px] p-6 shadow-2xl relative transition-all animate-ios-alert text-center"
      >
        {/* Close "X" Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 ios-press cursor-pointer transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Themed Icon Badge */}
        <div className={`mx-auto w-14 h-14 rounded-2xl border flex items-center justify-center mb-3.5 shadow-xs ${badgeBg[type]}`}>
          {icons[type]}
        </div>

        {/* Title */}
        <h3 className="font-bold text-[17px] text-slate-900 dark:text-[#f3f4f6] tracking-tight">
          {title || defaultTitles[type]}
        </h3>

        {/* Body Message */}
        <p className="text-[13px] text-slate-600 dark:text-[#9ca3af] mt-1.5 leading-relaxed">
          {message}
        </p>

        {/* Action Button */}
        <div className="mt-5">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-500/25 ios-press active:scale-[0.98] transition-all cursor-pointer"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

