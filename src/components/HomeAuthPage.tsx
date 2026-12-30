import { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Pill } from 'lucide-react';
import { isSupabaseConfigured, supabase, type ProfileRole } from '../lib/supabase';

export type AuthMode = 'LOGIN' | 'SIGNUP' | 'FORGOT' | 'RESET';

interface HomeAuthPageProps {
  initialMode?: AuthMode;
  onAuthSuccess: (fallback?: { fullName?: string; role?: ProfileRole }) => void;
  onSignUpStateChange?: (isSigningUp: boolean) => void;
  onPasswordUpdated?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatAuthError(err: { message: string; code?: string }): string {
  const code = err.code ?? '';
  const msg = err.message.toLowerCase();
  if (code === 'over_email_send_rate_limit' || msg.includes('rate limit')) {
    return 'Too many emails sent in a short time. Please wait a few minutes before requesting another email.';
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'Your email is not verified yet. Check your inbox (and spam folder) or resend the verification email below.';
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return 'An account with this email already exists. Please log in instead.';
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please double-check and try again.';
  }
  return err.message;
}

export function HomeAuthPage({
  initialMode = 'LOGIN',
  onAuthSuccess,
  onSignUpStateChange,
  onPasswordUpdated,
}: HomeAuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<ProfileRole>('PATIENT');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetFeedback = () => {
    setError(null);
    setNotice(null);
    setNeedsVerification(false);
  };

  const handleSwitchMode = (next: AuthMode) => {
    setMode(next);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setConfirmPassword('');
    resetFeedback();
  };

  const handleResendVerification = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Enter a valid email address first.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) return;

    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: { emailRedirectTo: window.location.origin },
      });
      if (resendErr) {
        setError(formatAuthError(resendErr));
        return;
      }
      setNotice(`Verification email sent to ${cleanEmail}. Check your inbox and spam folder.`);
      setNeedsVerification(false);
    } catch {
      setError('Could not resend verification email right now. Please try again.');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (!isSupabaseConfigured || !supabase) {
      setError('Authentication service is unavailable right now. Please try again later.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();

    if (mode !== 'RESET' && !EMAIL_PATTERN.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'SIGNUP') {
      if (cleanName.length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    if (mode === 'RESET') {
      if (password.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'LOGIN') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) {
          const isUnconfirmed =
            signInError.code === 'email_not_confirmed' ||
            signInError.message.toLowerCase().includes('email not confirmed');
          setNeedsVerification(isUnconfirmed);
          setError(formatAuthError(signInError));
          return;
        }
        onAuthSuccess();
      } else if (mode === 'SIGNUP') {
        onSignUpStateChange?.(true);
        try {
          const { data, error: signUpError } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              emailRedirectTo: window.location.origin,
              data: {
                full_name: cleanName,
                requested_role: role,
              },
            },
          });
          if (signUpError) {
            setError(formatAuthError(signUpError));
            return;
          }

          // Supabase returns an empty identities list when an email is already registered with confirmations enabled.
          if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            setError('An account with this email already exists. Please log in instead.');
            setMode('LOGIN');
            setPassword('');
            setConfirmPassword('');
            return;
          }

          // Require explicit login with email and password after account creation.
          if (data.session) {
            await supabase.auth.signOut();
            setNotice('Account created successfully. Please log in with your email and password.');
          } else {
            setNeedsVerification(true);
            setNotice(
              'Account created. Check your email (and spam folder) to verify your address, then log in.'
            );
          }

          setEmail(cleanEmail);
          setMode('LOGIN');
          setPassword('');
          setConfirmPassword('');
          setShowPassword(false);
          setShowConfirmPassword(false);
        } finally {
          onSignUpStateChange?.(false);
        }
      } else if (mode === 'FORGOT') {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (resetErr) {
          setError(formatAuthError(resetErr));
          return;
        }
        setNotice(`Password reset link sent to ${cleanEmail}. Check your inbox and spam folder.`);
      } else if (mode === 'RESET') {
        const { error: updateErr } = await supabase.auth.updateUser({ password });
        if (updateErr) {
          setError(formatAuthError(updateErr));
          return;
        }
        setNotice('Password updated. You can now continue to MedBridge.');
        setPassword('');
        setConfirmPassword('');
        onPasswordUpdated?.();
      }
    } catch {
      setError('Unable to reach authentication service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'LOGIN'
      ? 'Sign in to MedBridge'
      : mode === 'SIGNUP'
      ? 'Create your account'
      : mode === 'FORGOT'
      ? 'Reset your password'
      : 'Set a new password';

  const subtitle =
    mode === 'LOGIN'
      ? 'Medicine reminders and nearby pharmacy booking.'
      : mode === 'SIGNUP'
      ? 'Register as a patient, caregiver, or pharmacy partner.'
      : mode === 'FORGOT'
      ? 'Enter your email to receive a password reset link.'
      : 'Choose a strong password for your account.';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Classic Minimal Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
              <Pill className="h-4 w-4" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              MedBridge
            </span>
          </div>

          <nav className="flex items-center gap-2 text-sm font-medium">
            <button
              type="button"
              onClick={() => handleSwitchMode('LOGIN')}
              className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                mode === 'LOGIN'
                  ? 'text-teal-700 bg-teal-50'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('SIGNUP')}
              className={`rounded-lg px-3.5 py-1.5 transition cursor-pointer ${
                mode === 'SIGNUP'
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              Create account
            </button>
          </nav>
        </div>
      </header>

      {/* Centered Classic Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
              {mode === 'SIGNUP' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Full name
                    </label>
                    <input
                      id="auth-fullname"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      autoComplete="name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-role"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Account type
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as ProfileRole)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    >
                      <option value="PATIENT">Patient / Caregiver</option>
                      <option value="PHARMACY_MERCHANT">Pharmacy Partner</option>
                    </select>
                  </div>
                </>
              )}

              {mode !== 'RESET' && (
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              )}

              {mode !== 'FORGOT' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      {mode === 'RESET' ? 'New password' : 'Password'}
                    </label>
                    {mode === 'LOGIN' && (
                      <button
                        type="button"
                        onClick={() => handleSwitchMode('FORGOT')}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      required
                      type={showPassword ? 'text' : 'password'}
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={
                        mode === 'LOGIN' ? 'current-password' : 'new-password'
                      }
                      className="w-full rounded-lg border border-slate-300 pl-3 pr-10 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {(mode === 'SIGNUP' || mode === 'RESET') && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Must be at least 6 characters.
                    </p>
                  )}
                </div>
              )}

              {(mode === 'SIGNUP' || mode === 'RESET') && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-confirm-password"
                      required
                      type={showConfirmPassword ? 'text' : 'password'}
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      className="w-full rounded-lg border border-slate-300 pl-3 pr-10 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      title={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? mode === 'LOGIN'
                    ? 'Signing in…'
                    : mode === 'SIGNUP'
                    ? 'Creating account…'
                    : mode === 'FORGOT'
                    ? 'Sending link…'
                    : 'Updating password…'
                  : mode === 'LOGIN'
                  ? 'Log in'
                  : mode === 'SIGNUP'
                  ? 'Create account'
                  : mode === 'FORGOT'
                  ? 'Send reset link'
                  : 'Update password'}
              </button>
            </form>

            {mode === 'LOGIN' && needsVerification && (
              <button
                type="button"
                disabled={resending}
                onClick={handleResendVerification}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer disabled:opacity-60"
              >
                {resending ? 'Sending verification email…' : 'Resend verification email'}
              </button>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-slate-600">
            {mode === 'LOGIN' ? (
              <>
                New to MedBridge?{' '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('SIGNUP')}
                  className="font-medium text-teal-700 hover:underline cursor-pointer"
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('LOGIN')}
                  className="font-medium text-teal-700 hover:underline cursor-pointer"
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </div>
      </main>

      {/* Simple Footer */}
      <footer className="border-t border-slate-200 bg-white py-3.5">
        <p className="mx-auto max-w-5xl px-4 sm:px-6 text-center text-[11px] text-slate-500">
          MedBridge — Medication reminders and nearby pharmacy reservations. Always verify prescriptions with your doctor or pharmacist.
        </p>
      </footer>
    </div>
  );
}
