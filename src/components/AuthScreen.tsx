import React, { useState } from 'react';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Check,
  Shield,
  Sparkles
} from 'lucide-react';
import { authenticateStaff, registerUser } from '../services/api';
import { SuccessFeedbackModal } from './SuccessFeedbackModal';
import { LegalModal, LegalDocType } from './LegalModal';

export type AuthScreenMode = 'welcome' | 'signup' | 'login';

interface AuthScreenProps {
  onAuthenticated: (user: any) => void;
  onSkip: () => void;
  serverUrl?: string;
  isOnline?: boolean;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  onSkip,
  serverUrl,
  isOnline = true
}) => {
  const [mode, setMode] = useState<AuthScreenMode>('welcome');

  // Sign up fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

  // Automatically generate username: firstname.lastname (all lowercase, zero spaces, single period)
  const formatUsername = (first: string, last: string): string => {
    const cleanFirst = first.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanLast = last.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanFirst && !cleanLast) return '';
    if (!cleanFirst) return cleanLast;
    if (!cleanLast) return cleanFirst;
    return `${cleanFirst}.${cleanLast}`;
  };

  const handleFirstNameChange = (val: string) => {
    setFirstName(val);
    setSignupUsername(formatUsername(val, lastName));
  };

  const handleLastNameChange = (val: string) => {
    setLastName(val);
    setSignupUsername(formatUsername(firstName, val));
  };

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Status & modal states
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showRegisterSuccessModal, setShowRegisterSuccessModal] = useState(false);

  // Password validation rules: must contain special character, numbers, and letters
  const hasLetter = /[A-Za-z]/.test(signupPassword);
  const hasNumber = /[0-9]/.test(signupPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(signupPassword);
  const isPasswordValid = hasLetter && hasNumber && hasSpecial;

  // Handle Sign Up Submission
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!firstName.trim()) {
      setErrorMessage('Please enter your first name.');
      return;
    }
    if (!lastName.trim()) {
      setErrorMessage('Please enter your last name.');
      return;
    }
    const finalUsername = (signupUsername.trim() || formatUsername(firstName, lastName)).toLowerCase().replace(/\s+/g, '');
    if (!finalUsername) {
      setErrorMessage('Please enter your first and last name to generate your username.');
      return;
    }
    if (!isPasswordValid) {
      setErrorMessage('Password must contain letters, numbers, and special characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await registerUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: finalUsername,
        password: signupPassword
      });

      if (res.success) {
        // Pre-fill username for subsequent login
        setLoginIdentifier(finalUsername);
        setLoginPassword('');
        // Trigger popup modal "Registered Successfully" with left-to-right check animation for 3 seconds
        setShowRegisterSuccessModal(true);
      } else {
        setErrorMessage(res.error || 'Registration failed. Please try again.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred during registration.');
    } finally {
      setLoading(false);
    }
  };

  // Called after 3-second modal delay: proceed to login page
  const handleRegisterModalClose = () => {
    setShowRegisterSuccessModal(false);
    setMode('login');
    setErrorMessage(null);
  };

  // Handle Log In Submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!loginIdentifier.trim()) {
      setErrorMessage('Please enter your username.');
      return;
    }
    if (!loginPassword) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await authenticateStaff(loginIdentifier.trim().toLowerCase(), loginPassword);
      if (res.success && res.user) {
        onAuthenticated(res.user);
      } else {
        setErrorMessage(res.error || 'Invalid username or password.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Login failed. Please check server connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#121212] text-slate-900 dark:text-[#f4f4f5] flex flex-col justify-between p-6 select-none transition-colors duration-150">
      {/* Top Bar / Navigation - Flat minimalist surface */}
      <div className="relative z-10 flex items-center justify-between pt-2">
        {mode !== 'welcome' ? (
          <button
            type="button"
            onClick={() => {
              setMode('welcome');
              setErrorMessage(null);
            }}
            className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              isOnline ? 'bg-emerald-500 shadow-xs shadow-emerald-500/50' : 'bg-rose-500 shadow-xs shadow-rose-500/50'
            }`}
          />
          <span className={`text-[11px] font-semibold ${isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 max-w-sm w-full mx-auto my-auto py-6">
        {/* ===================== VIEW 1: WELCOME SCREEN ===================== */}
        {mode === 'welcome' && (
          <div className="text-center space-y-7 animate-popup-micro">
            {/* App Emblem / Logo */}
            <img
              src="/app-logo.png"
              alt="TombFinder Logo"
              className="mx-auto w-20 h-20 rounded-2xl object-contain shadow-lg shadow-blue-500/20"
            />

            {/* Title & Tagline - Nationwide Rebranding */}
            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                TombFinder
              </h1>
              <p className="text-xs text-slate-600 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
                Philippine Memorial Registry & Geospatial Navigation System
              </p>
            </div>

            {/* Action Buttons: Blue Sign Up box, Log in, & Washout gray Skip underneath */}
            <div className="space-y-3.5 pt-4">
              {/* Sign Up Button (Blue filled box) */}
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setMode('signup');
                }}
                className="w-full py-3.5 px-6 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-sm tracking-wide shadow-md shadow-blue-500/20 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Sign Up</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Log In Button (Flat minimalist surface without border stroke) */}
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setMode('login');
                }}
                className="w-full py-3 px-6 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-white/10 dark:hover:bg-white/15 text-slate-900 dark:text-white font-semibold text-xs transition-all cursor-pointer active:scale-[0.98]"
              >
                Already have an account? Log In
              </button>

              {/* Skip Button (Washout gray text only underneath the signup button) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onSkip}
                  className="w-full py-2.5 px-4 text-center text-xs text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 font-medium bg-transparent border-0 cursor-pointer transition-colors active:opacity-70"
                >
                  Skip
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================== VIEW 2: SIGN UP FORM ===================== */}
        {mode === 'signup' && (
          <div className="animate-ios-view space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Create Account
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Register to contribute and bookmark memorial records
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSignUp} className="space-y-3.5">
              {/* First Name & Last Name */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-200 mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={e => handleFirstNameChange(e.target.value)}
                    placeholder="e.g. Juan"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white dark:bg-[#1a1a1c] dark:hover:bg-[#202022] dark:focus:bg-[#1c1c1e] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-500 transition-colors leading-normal"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-200 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={e => handleLastNameChange(e.target.value)}
                    placeholder="e.g. Dela Cruz"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white dark:bg-[#1a1a1c] dark:hover:bg-[#202022] dark:focus:bg-[#1c1c1e] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-500 transition-colors leading-normal"
                  />
                </div>
              </div>

              {/* Username (Auto-generated as firstname.lastname) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-200">
                    Username
                  </label>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                    Auto-generated
                  </span>
                </div>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-slate-400 dark:text-zinc-400 absolute left-3.5 pointer-events-none shrink-0" />
                  <input
                    type="text"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={signupUsername}
                    onChange={e => setSignupUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                    placeholder="e.g. juan.delacruz"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white dark:bg-[#1a1a1c] dark:hover:bg-[#202022] dark:focus:bg-[#1c1c1e] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-500 transition-colors leading-normal"
                  />
                </div>
                <p className="mt-1 text-[10px] text-slate-500 dark:text-zinc-400">
                  Auto-formatted as <span className="font-mono text-blue-600 dark:text-blue-400">firstname.lastname</span>
                </p>
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-200 mb-1">
                  Password
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-400 absolute left-3.5 pointer-events-none shrink-0" />
                  <input
                    type={showSignupPassword ? 'text' : 'password'}
                    required
                    value={signupPassword}
                    onChange={e => setSignupPassword(e.target.value)}
                    placeholder="Letters, numbers & special character"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white dark:bg-[#1a1a1c] dark:hover:bg-[#202022] dark:focus:bg-[#1c1c1e] border border-slate-300 dark:border-white/15 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-500 focus:border-blue-600 dark:focus:border-blue-500 transition-colors leading-normal"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword(p => !p)}
                    className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                  >
                    {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Complexity Validation Pills */}
                <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
                  <div
                    className={`flex items-center gap-1 p-1 rounded-md border font-medium ${
                      hasLetter
                        ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-200 dark:border-white/10 text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    <Check className={`w-3 h-3 ${hasLetter ? 'opacity-100' : 'opacity-30'}`} />
                    <span>Letters</span>
                  </div>
                  <div
                    className={`flex items-center gap-1 p-1 rounded-md border font-medium ${
                      hasNumber
                        ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-200 dark:border-white/10 text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    <Check className={`w-3 h-3 ${hasNumber ? 'opacity-100' : 'opacity-30'}`} />
                    <span>Numbers</span>
                  </div>
                  <div
                    className={`flex items-center gap-1 p-1 rounded-md border font-medium ${
                      hasSpecial
                        ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-200 dark:border-white/10 text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    <Check className={`w-3 h-3 ${hasSpecial ? 'opacity-100' : 'opacity-30'}`} />
                    <span>Special (@$!#)</span>
                  </div>
                </div>
              </div>

              {/* Blue fill box Sign Up button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-4 py-3.5 px-6 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-sm tracking-wide shadow-md shadow-blue-500/20 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Sign Up</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Skip button washout gray text only underneath signup button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onSkip}
                  className="w-full py-2.5 text-center text-xs text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 font-medium bg-transparent border-0 cursor-pointer transition-colors active:opacity-70"
                >
                  Skip
                </button>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMessage(null);
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Already registered? Switch to Log In
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ===================== VIEW 3: LOG IN FORM ===================== */}
        {mode === 'login' && (
          <div className="animate-ios-view space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Log In
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Sign in with your registered username
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3.5">
              {/* Username */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-200 mb-1">
                  Username
                </label>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-slate-400 dark:text-zinc-400 absolute left-3.5 pointer-events-none shrink-0" />
                  <input
                    type="text"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={loginIdentifier}
                    onChange={e => setLoginIdentifier(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                    placeholder="e.g. juan.delacruz"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white dark:bg-[#1a1a1c] dark:hover:bg-[#202022] dark:focus:bg-[#1c1c1e] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-500 transition-colors leading-normal"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-200 mb-1">
                  Password
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-400 absolute left-3.5 pointer-events-none shrink-0" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white dark:bg-[#1a1a1c] dark:hover:bg-[#202022] dark:focus:bg-[#1c1c1e] border border-slate-300 dark:border-white/15 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:focus:ring-blue-500 focus:border-blue-600 dark:focus:border-blue-500 transition-colors leading-normal"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(p => !p)}
                    className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Blue fill box Log In button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-4 py-3.5 px-6 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-sm tracking-wide shadow-md shadow-blue-500/20 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <span>Log In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Skip button washout gray text only underneath button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onSkip}
                  className="w-full py-2.5 text-center text-xs text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 font-medium bg-transparent border-0 cursor-pointer transition-colors active:opacity-70"
                >
                  Skip
                </button>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMessage(null);
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Don't have an account? Sign Up
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Footer Info & Legal Links */}
      <div className="relative z-10 text-center space-y-1.5 text-[11px] text-slate-400 dark:text-zinc-500 font-medium">
        <div>
          By continuing, you agree to the{' '}
          <button
            type="button"
            onClick={() => setLegalDoc('terms')}
            className="underline text-slate-600 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 bg-transparent p-0 cursor-pointer"
          >
            Terms &amp; Conditions
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={() => setLegalDoc('privacy')}
            className="underline text-slate-600 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 bg-transparent p-0 cursor-pointer"
          >
            Privacy Policy
          </button>
        </div>
        <div className="text-[10px]">
          Philippine Memorial Registry &amp; Geospatial Navigation System • v2.0
        </div>
      </div>

      <LegalModal
        isOpen={legalDoc !== null}
        activeDoc={legalDoc || 'terms'}
        onChangeDoc={setLegalDoc}
        onClose={() => setLegalDoc(null)}
      />

      {/* Registration Success Modal with Left-to-Right Animated Checkmark and 3-second Auto Delay */}
      <SuccessFeedbackModal
        isOpen={showRegisterSuccessModal}
        title="Registered Successfully"
        message="Your account has been registered. Redirecting to the log in page..."
        autoCloseMs={3000}
        onClose={handleRegisterModalClose}
      />
    </div>
  );
};
export default AuthScreen;
