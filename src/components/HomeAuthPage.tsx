import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Pill,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { isSupabaseConfigured, supabase, type ProfileRole } from '../lib/supabase';

interface HomeAuthPageProps {
  onAuthSuccess: (fallback?: { fullName?: string; role?: ProfileRole }) => void;
  onContinueAsGuest: () => void;
}

export function HomeAuthPage({ onAuthSuccess, onContinueAsGuest }: HomeAuthPageProps) {
  const [mode, setMode] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<ProfileRole>('PATIENT');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSwitchMode = (next: 'LOGIN' | 'SIGNUP') => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase Auth is not configured in this environment. Use "Continue as Guest" to explore.');
      return;
    }

    if (mode === 'SIGNUP' && password.length < 6) {
      setError('Password must be at least 6 characters long.');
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

        if (data.session) {
          onAuthSuccess({ fullName: fullName.trim(), role });
        } else {
          setNotice(
            'Account created! Check your email inbox to verify your address, then come back and log in.'
          );
          setMode('LOGIN');
          setPassword('');
        }
      }
    } catch {
      setError('Something went wrong while connecting to authentication. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-white to-teal-50/50 text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <Pill className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">MedBridge</span>
              <span className="hidden sm:block text-[11px] text-slate-500 -mt-1">
                Adherence × Instant Local Refill
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleSwitchMode('LOGIN')}
              className="rounded-xl px-3.5 py-2 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('SIGNUP')}
              className="rounded-xl bg-teal-600 px-3.5 py-2 text-white shadow-sm hover:bg-teal-700 transition cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Hero + Auth Card */}
      <main className="flex-1 flex items-center">
        <div className="mx-auto max-w-6xl w-full px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Hero Value Proposition */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
              Smart Medication Adherence &amp; Local Pharmacy Booking
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Never miss a dose —{' '}
              <span className="text-teal-600">or run out of stock</span> again.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              MedBridge pairs timely medication reminders and pill-count alerts with real-time nearby pharmacy availability, so patients and caregivers can reserve refills in seconds.
            </p>

            {/* 3 Core Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="inline-flex rounded-xl bg-teal-50 p-2 text-teal-700">
                  <Bell className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">Smart Reminders</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Log taken, snoozed, or skipped doses with automatic streak tracking.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="inline-flex rounded-xl bg-amber-50 p-2 text-amber-700">
                  <MapPin className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">Nearby Refills</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Compare local pharmacies by live stock, distance, ETA, and price.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="inline-flex rounded-xl bg-indigo-50 p-2 text-indigo-700">
                  <Store className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">Partner Console</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Local pharmacies confirm stock and update pickup/delivery status live.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Login / Create Account Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-xl shadow-slate-200/60 space-y-5">
              {/* Mode Toggle */}
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('LOGIN')}
                  className={`rounded-xl py-2.5 transition cursor-pointer ${
                    mode === 'LOGIN'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('SIGNUP')}
                  className={`rounded-xl py-2.5 transition cursor-pointer ${
                    mode === 'SIGNUP'
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'LOGIN' ? 'Welcome back' : 'Create your MedBridge account'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {mode === 'LOGIN'
                    ? 'Sign in to manage your medication reminders and pharmacy reservations.'
                    : 'Set up your account as a patient, caregiver, or pharmacy partner.'}
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{notice}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'SIGNUP' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Account Type
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRole('PATIENT')}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition cursor-pointer ${
                            role === 'PATIENT'
                              ? 'border-teal-500 bg-teal-50 text-teal-800'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <User className="h-3.5 w-3.5" />
                          Patient / Caregiver
                        </button>
                        <button
                          type="button"
                          onClick={() => setRole('PHARMACY_MERCHANT')}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition cursor-pointer ${
                            role === 'PHARMACY_MERCHANT'
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Store className="h-3.5 w-3.5" />
                          Pharmacy Partner
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'SIGNUP' ? 'At least 6 characters' : 'Enter your password'}
                      autoComplete={mode === 'SIGNUP' ? 'new-password' : 'current-password'}
                      className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition cursor-pointer disabled:opacity-60"
                >
                  {loading
                    ? mode === 'LOGIN'
                      ? 'Signing in…'
                      : 'Creating account…'
                    : mode === 'LOGIN'
                    ? 'Log in'
                    : 'Create Account'}
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                  <span className="bg-white px-2 text-slate-400">or</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onContinueAsGuest}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                Explore Demo Without Account
              </button>

              <p className="text-center text-[11px] text-slate-500">
                {mode === 'LOGIN' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode(mode === 'LOGIN' ? 'SIGNUP' : 'LOGIN')}
                  className="font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  {mode === 'LOGIN' ? 'Create one' : 'Log in'}
                </button>
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white/80 py-4">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
            <span>
              <strong>Medical Disclaimer:</strong> Assistive medication entry is not medical advice. Verify prescriptions with your doctor or pharmacist.
            </span>
          </div>
          <span className="shrink-0">Secured with Supabase Auth</span>
        </div>
      </footer>
    </div>
  );
}
