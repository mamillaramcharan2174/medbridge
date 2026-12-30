import { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Pill } from 'lucide-react';
import { isSupabaseConfigured, supabase, type ProfileRole } from '../lib/supabase';

interface HomeAuthPageProps {
  onAuthSuccess: (fallback?: { fullName?: string; role?: ProfileRole }) => void;
  onSignUpStateChange?: (isSigningUp: boolean) => void;
}

export function HomeAuthPage({ onAuthSuccess, onSignUpStateChange }: HomeAuthPageProps) {
  const [mode, setMode] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<ProfileRole>('PATIENT');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);

    if (!isSupabaseConfigured || !supabase) {
      setError('Authentication service is unavailable right now. Please try again later.');
      return;
    }

    setGoogleLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setGoogleLoading(false);
      }
    } catch {
      setError('Unable to start Google sign-in. Please try again.');
      setGoogleLoading(false);
    }
  };

  const handleSwitchMode = (next: 'LOGIN' | 'SIGNUP') => {
    setMode(next);
    setShowPassword(false);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isSupabaseConfigured || !supabase) {
      setError('Authentication service is unavailable right now. Please try again later.');
      return;
    }

    if (mode === 'SIGNUP' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'LOGIN') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        onAuthSuccess();
      } else {
        onSignUpStateChange?.(true);
        try {
          const { data, error: signUpError } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                full_name: fullName.trim(),
                requested_role: role,
              },
            },
          });
          if (signUpError) {
            setError(signUpError.message);
            return;
          }

          // Require explicit login with email and password after creating an account.
          if (data.session) {
            await supabase.auth.signOut();
            setNotice('Account created. Please log in with your email and password.');
          } else {
            setNotice(
              'Account created. Please check your email to confirm your address, then log in with your email and password.'
            );
          }

          setMode('LOGIN');
          setPassword('');
          setShowPassword(false);
        } finally {
          onSignUpStateChange?.(false);
        }
      }
    } catch {
      setError('Unable to reach authentication service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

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
              {mode === 'LOGIN' ? 'Sign in to MedBridge' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Medicine reminders and nearby pharmacy booking.
            </p>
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

            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'SIGNUP' ? 'new-password' : 'current-password'}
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
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? mode === 'LOGIN'
                    ? 'Signing in…'
                    : 'Creating account…'
                  : mode === 'LOGIN'
                  ? 'Log in'
                  : 'Create account'}
              </button>
            </form>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-[11px] text-slate-400">
                <span className="bg-white px-2">or</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              {googleLoading ? 'Connecting to Google…' : 'Continue with Google'}
            </button>
          </div>

          <p className="mt-4 text-center text-xs text-slate-600">
            {mode === 'LOGIN' ? 'New to MedBridge? ' : 'Already have an account? '}
            <button
              type="button"
              onClick={() => handleSwitchMode(mode === 'LOGIN' ? 'SIGNUP' : 'LOGIN')}
              className="font-medium text-teal-700 hover:underline cursor-pointer"
            >
              {mode === 'LOGIN' ? 'Create account' : 'Log in'}
            </button>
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
