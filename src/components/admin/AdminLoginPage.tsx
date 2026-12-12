import React, { useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { auth, requireFirebaseAuth } from '../../services/firebase';
import {
  AdminVerificationResult,
  logAdminAction,
  sendAdminPasswordReset,
  verifyAdminAccess
} from '../../services/adminService';

interface AdminLoginPageProps {
  initialNotice?: string | null;
  onAuthenticated: (verification: AdminVerificationResult) => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  initialNotice,
  onAuthenticated
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice || null);
  const [resetSentMessage, setResetSentMessage] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setIsSubmitting(true);
    setError(null);
    setResetSentMessage(null);

    try {
      const firebaseAuth = requireFirebaseAuth();
      await setPersistence(
        firebaseAuth,
        rememberSession ? browserLocalPersistence : browserSessionPersistence
      );

      await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      const verification = await verifyAdminAccess();

      if (!verification.isAdmin) {
        await signOut(firebaseAuth);
        setError(
          'Access denied. This account does not have administrator privileges. Contact your system owner to provision admin access.'
        );
        return;
      }

      await logAdminAction('ADMIN_LOGIN', 'system', firebaseAuth.currentUser?.uid || null, {
        source: verification.source,
        role: verification.role
      });
      onAuthenticated(verification);
    } catch (err: any) {
      switch (err?.code) {
        case 'auth/invalid-credential':
        case 'auth/user-not-found':
        case 'auth/wrong-password':
          setError('Invalid administrator email or password.');
          break;
        case 'auth/too-many-requests':
          setError('Too many failed sign-in attempts. Please wait and try again.');
          break;
        case 'auth/invalid-email':
          setError('Please enter a valid email address.');
          break;
        default:
          setError(err?.message || 'Unable to sign in. Please verify your Firebase configuration.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your administrator email address first.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setResetSentMessage(null);
    try {
      await sendAdminPasswordReset(email.trim());
      setResetSentMessage(
        'If an account exists for that email, a password reset link has been sent via Firebase Authentication.'
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to send password reset email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReturnToApp = () => {
    window.history.pushState({}, '', '/');
    window.location.assign('/');
  };

  return (
    <div className="min-h-screen bg-[#060a14] text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Subtle Navy / Electric Blue Ambient Glow */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full bg-blue-600/15 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-[520px] h-[520px] rounded-full bg-cyan-500/10 blur-3xl" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 px-6 py-4 border-b border-slate-800/80 bg-[#0a101f]/80 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-600/30">
            <Sparkles size={19} />
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-white flex items-center gap-2">
              CAREERLENS AI
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-blue-500/15 text-blue-300 border border-blue-500/30 rounded-full">
                Admin Control
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReturnToApp}
          className="px-3 py-1.5 rounded-xl bg-[#0f172a] hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to Platform</span>
        </button>
      </header>

      {/* Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#0b1222]/90 backdrop-blur-xl border border-slate-800/90 rounded-3xl p-7 shadow-2xl space-y-6">
          <div className="space-y-2 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
              {isForgotMode ? <KeyRound size={22} /> : <Lock size={22} />}
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isForgotMode ? 'Reset Admin Password' : 'Administrator Sign In'}
            </h1>
            <p className="text-xs text-slate-400">
              {isForgotMode
                ? 'Receive a Firebase password reset link for your verified admin email.'
                : 'Restricted to authorized CareerLens AI administrators only.'}
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {resetSentMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />
              <span>{resetSentMessage}</span>
            </div>
          )}

          {!auth && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
              <ShieldAlert size={16} className="text-amber-400 shrink-0 mt-0.5" />
              <span>Firebase Authentication is not configured in this environment.</span>
            </div>
          )}

          {isForgotMode ? (
            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Administrator Email</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="admin@careerlens.ai"
                    className="w-full bg-[#060a14] border border-slate-800 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-blue-600/25 transition-all"
              >
                {isSubmitting ? 'Sending Reset Link...' : 'Send Password Reset Email'}
              </button>

              <button
                type="button"
                onClick={() => { setIsForgotMode(false); setError(null); setResetSentMessage(null); }}
                className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-white"
              >
                Back to Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Admin Email</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="admin@careerlens.ai"
                    className="w-full bg-[#060a14] border border-slate-800 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => { setIsForgotMode(true); setError(null); }}
                    className="text-[11px] font-semibold text-blue-400 hover:text-blue-300"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-[#060a14] border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={e => setRememberSession(e.target.checked)}
                  className="rounded border-slate-700 bg-[#060a14] text-blue-600 focus:ring-blue-500"
                />
                <span>Remember session securely on this device</span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting || !auth}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-blue-600/25 transition-all"
              >
                {isSubmitting ? 'Verifying Admin Privileges...' : 'Sign In to Admin Portal'}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck size={14} className="text-emerald-400" />
            <span>Protected by Firebase Custom Claims & Firestore RBAC</span>
          </div>
        </div>
      </main>

      <footer className="relative z-10 px-6 py-4 border-t border-slate-800/60 text-center text-[11px] text-slate-500">
        CareerLens AI Administrative Security Perimeter • Unauthorized access attempts are logged
      </footer>
    </div>
  );
};
