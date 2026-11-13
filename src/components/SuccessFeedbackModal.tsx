import React, { useEffect } from 'react';

interface SuccessFeedbackModalProps {
  isOpen: boolean;
  title: string;
  message?: string;
  autoCloseMs?: number;
  onClose?: () => void;
}

export const SuccessFeedbackModal: React.FC<SuccessFeedbackModalProps> = ({
  isOpen,
  title,
  message,
  autoCloseMs = 3000,
  onClose
}) => {
  useEffect(() => {
    if (!isOpen || !autoCloseMs || !onClose) return;
    const timer = setTimeout(() => {
      onClose();
    }, autoCloseMs);
    return () => clearTimeout(timer);
  }, [isOpen, autoCloseMs, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-ios-fade select-none">
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1f1f1f] border border-slate-200/80 dark:border-white/10 shadow-2xl p-7 text-center animate-popup-micro"
      >
        {/* Blue Circle with Directional Left-to-Right Animated Checkmark */}
        <div className="w-16 h-16 rounded-full mx-auto mb-4 border-2 border-[#2563eb] bg-blue-500/10 dark:bg-blue-500/20 flex items-center justify-center shadow-lg shadow-blue-500/20 animate-checkmark-ltr">
          <svg
            className="w-8 h-8 text-[#2563eb] dark:text-[#60a5fa] stroke-current animate-checkmark-draw"
            viewBox="0 0 24 24"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="4 12 9 17 20 6" />
          </svg>
        </div>

        {/* Title */}
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
          {title}
        </h3>

        {/* Message */}
        {message && (
          <p className="text-xs text-slate-500 dark:text-[#9b9a97] leading-relaxed max-w-[270px] mx-auto">
            {message}
          </p>
        )}
      </div>
    </div>
  );
};

