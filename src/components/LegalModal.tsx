import React from 'react';
import { X, FileText, ShieldCheck } from 'lucide-react';

export type LegalDocType = 'terms' | 'privacy';

interface LegalModalProps {
  isOpen: boolean;
  activeDoc: LegalDocType;
  onChangeDoc: (doc: LegalDocType) => void;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  activeDoc,
  onChangeDoc,
  onClose
}) => {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-ios-fade select-none"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-[#1e1e20] border border-slate-200 dark:border-[#2f2f32] w-full max-w-md max-h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-ios-sheet"
      >
        {/* Header with Segmented Switcher */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2f2f32] bg-slate-50 dark:bg-[#242427] flex items-center justify-between gap-2 shrink-0">
          <div className="p-1 rounded-xl bg-slate-200/70 dark:bg-[#2e2e32] grid grid-cols-2 gap-1 flex-1">
            <button
              type="button"
              onClick={() => onChangeDoc('terms')}
              className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeDoc === 'terms'
                  ? 'bg-white dark:bg-[#38383e] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Terms</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDoc('privacy')}
              className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeDoc === 'privacy'
                  ? 'bg-white dark:bg-[#38383e] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-[#9b9a97] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Privacy Policy</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-[#787774] dark:hover:text-[#ebebeb] hover:bg-slate-200/60 dark:hover:bg-[#2c2c2e] cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-600 dark:text-[#9b9a97] leading-relaxed select-text">
          {activeDoc === 'terms' ? (
            <>
              <div className="pb-2.5 border-b border-slate-200 dark:border-[#2f2f32]">
                <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#ebebeb]">
                  TombFinder Terms &amp; Conditions
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-[#787774] mt-0.5">
                  Effective November 2026 · Field &amp; Registry Operations
                </p>
              </div>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">1. Authorized Use</h4>
                <p>
                  TombFinder Mobile is intended for cemetery visitors locating memorial sites and authorized staff capturing, verifying, and syncing tombstone records with the TombFinder server.
                </p>
              </section>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">2. OCR &amp; Field Verification</h4>
                <p>
                  Text extracted from tombstone photos via OCR is assistive. Staff must review names, dates, epitaphs, and GPS plot coordinates before publishing to the master directory.
                </p>
              </section>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">3. Accounts &amp; Audit Logs</h4>
                <p>
                  Staff actions (logins, registrations, scans, and record updates) are synced to the host server and recorded in the system audit log. Keep your credentials confidential.
                </p>
              </section>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">4. Map &amp; Street View Data</h4>
                <p>
                  Map tiles and street-level imagery are provided via OpenStreetMap, KartaView, Wikimedia Commons, and Mapillary for navigation reference, not legal land surveying.
                </p>
              </section>
            </>
          ) : (
            <>
              <div className="pb-2.5 border-b border-slate-200 dark:border-[#2f2f32]">
                <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#ebebeb]">
                  TombFinder Privacy Policy
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-[#787774] mt-0.5">
                  Effective November 2026 · Data Governance &amp; Permissions
                </p>
              </div>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">1. Information Collected</h4>
                <p>
                  The app stores your account profile (name, username, role), memorial records, tombstone photographs, GPS plot coordinates, and saved favorites.
                </p>
              </section>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">2. Camera &amp; GPS Permissions</h4>
                <p>
                  Camera access is used only to photograph tombstones for OCR scanning. Location (GPS) access is used only to tag grave coordinates and show your position on the cemetery map.
                </p>
              </section>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">3. Server Sync &amp; Offline Queue</h4>
                <p>
                  Data syncs directly with your configured TombFinder host server. Offline scans remain cached locally on your device until you sync or clear the queue.
                </p>
              </section>
              <section className="space-y-1">
                <h4 className="font-semibold text-[#0f172a] dark:text-[#ebebeb]">4. Third-Party Imagery</h4>
                <p>
                  When opening Street View or Online OCR, only the selected coordinates or scanned image are transmitted to the respective service provider.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-[#2f2f32] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs shadow-xs ios-press cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
