import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  LogOut,
  MapPin,
  Pill,
  RotateCcw,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { AddMedicineModal } from './components/AddMedicineModal';
import { HomeAuthPage } from './components/HomeAuthPage';
import { MerchantConsole } from './components/MerchantConsole';
import { PatientDashboard } from './components/PatientDashboard';
import { PharmacyFinder } from './components/PharmacyFinder';
import { DEFAULT_LOCATION_LABEL, DEFAULT_USER_LOCATION } from './data/seed';
import { requestBrowserLocation } from './lib/geo';
import { evaluateTodayDoses, playReminderChime } from './lib/reminders';
import {
  fetchOrCreateUserProfile,
  supabase,
  type ProfileRole,
  type UserProfile,
} from './lib/supabase';
import { useMedBridgeStore } from './store/useMedBridgeStore';
import type { Coordinates, DueDoseInstance, UserRole } from './types/medbridge';

interface ToastMessage {
  id: string;
  title: string;
  body: string;
  tone: 'teal' | 'amber' | 'emerald' | 'rose';
}

export default function App() {
  const {
    state,
    dataSource,
    addMedicine,
    deleteMedicine,
    restockMedicine,
    logDoseAction,
    createBooking,
    updateBookingStatus,
    updateInventoryItem,
    addInventoryItem,
    setActiveMerchantPharmacy,
    resetDemoData,
  } = useMedBridgeStore();

  const [role, setRole] = useState<UserRole>('PATIENT');
  const [patientTab, setPatientTab] = useState<'DASHBOARD' | 'PHARMACIES'>('DASHBOARD');
  const [searchQuery, setSearchQuery] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [userLocation, setUserLocation] = useState<Coordinates>(DEFAULT_USER_LOCATION);
  const [locationLabel, setLocationLabel] = useState(DEFAULT_LOCATION_LABEL);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [alarmDose, setAlarmDose] = useState<DueDoseInstance | null>(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const pendingAuthFallbackRef = useRef<{
    fullName?: string;
    role?: ProfileRole;
  } | null>(null);
  const suppressAutoAuthRef = useRef(false);

  // Sync Supabase Auth session & profile
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const hydrateSession = async () => {
      const { data } = await supabase!.auth.getSession();
      if (!active) return;
      if (data.session?.user) {
        const userProfile = await fetchOrCreateUserProfile(
          data.session.user,
          pendingAuthFallbackRef.current ?? undefined
        );
        if (!active) return;
        setProfile(userProfile);
        setRole(userProfile.role === 'PHARMACY_MERCHANT' ? 'MERCHANT' : 'PATIENT');
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    };

    void hydrateSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (suppressAutoAuthRef.current) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
        return;
      }
      if (!session?.user) {
        setProfile(null);
        return;
      }
      void fetchOrCreateUserProfile(
        session.user,
        pendingAuthFallbackRef.current ?? undefined
      ).then((userProfile) => {
        if (!active) return;
        pendingAuthFallbackRef.current = null;
        setProfile(userProfile);
        setRole(userProfile.role === 'PHARMACY_MERCHANT' ? 'MERCHANT' : 'PATIENT');
      });
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    if (supabase && profile) {
      await supabase.auth.signOut();
    }
    setProfile(null);
    pendingAuthFallbackRef.current = null;
  };

  const pushToast = (toast: Omit<ToastMessage, 'id'>) => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  };

  // Reminder ticker every 15 seconds so snooze expirations & due alarms fire cleanly
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleUseGps = async () => {
    setGpsLoading(true);
    try {
      const coords = await requestBrowserLocation();
      setUserLocation(coords);
      setLocationLabel(`GPS (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`);
      pushToast({
        title: 'Location updated',
        body: 'Nearby pharmacies re-ranked using your live GPS coordinates.',
        tone: 'teal',
      });
    } catch {
      setUserLocation(DEFAULT_USER_LOCATION);
      setLocationLabel(DEFAULT_LOCATION_LABEL);
      pushToast({
        title: 'Using demo location fallback',
        body: 'Location permission was unavailable, so Indiranagar coordinates are active.',
        tone: 'amber',
      });
    } finally {
      setGpsLoading(false);
    }
  };

  const handleDoseAction = (
    dose: DueDoseInstance,
    action: 'TAKEN' | 'SNOOZED' | 'SKIPPED',
    options?: { snoozeMinutes?: number; skipReason?: string }
  ) => {
    const res = logDoseAction({
      scheduleId: dose.schedule.id,
      medicineId: dose.medicine.id,
      scheduledFor: dose.scheduledAt.toISOString(),
      action,
      snoozeMinutes: options?.snoozeMinutes,
      skipReason: options?.skipReason,
    });
    setAlarmDose(null);

    if (action === 'TAKEN') {
      if (res.lowStockTriggered) {
        pushToast({
          title: `Dose logged — Low stock on ${res.medicineName ?? dose.medicine.name}!`,
          body: `Only ${res.remainingQty} left. Tap "Refill Nearby" to reserve from a local pharmacy.`,
          tone: 'amber',
        });
      } else {
        pushToast({
          title: `${dose.medicine.name} marked Taken`,
          body: 'Adherence streak and remaining pill count updated.',
          tone: 'emerald',
        });
      }
    } else if (action === 'SNOOZED') {
      pushToast({
        title: `${dose.medicine.name} snoozed`,
        body: `We will remind you again in ${options?.snoozeMinutes ?? 15} minutes.`,
        tone: 'amber',
      });
    } else {
      pushToast({
        title: `${dose.medicine.name} skipped`,
        body: 'Logged in your adherence history.',
        tone: 'rose',
      });
    }
  };

  const handleSimulateDueAlarm = () => {
    const doses = evaluateTodayDoses(state.medicines, state.schedules, state.doseLogs, now);
    const candidate =
      doses.find((d) => d.state === 'DUE_NOW' || d.state === 'OVERDUE') ??
      doses.find((d) => d.state !== 'TAKEN') ??
      doses[0];

    if (!candidate) {
      pushToast({
        title: 'No medicines yet',
        body: 'Add a medicine first to test reminders.',
        tone: 'amber',
      });
      return;
    }

    playReminderChime();
    setAlarmDose(candidate);
  };

  const pendingMerchantBookings = state.bookings.filter((b) => b.status === 'PENDING').length;

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Loading MedBridge…
      </div>
    );
  }

  if (!profile || passwordRecovery) {
    return (
      <HomeAuthPage
        key={passwordRecovery ? 'reset' : 'auth'}
        initialMode={passwordRecovery ? 'RESET' : 'LOGIN'}
        onAuthSuccess={(fallback) => {
          if (fallback) pendingAuthFallbackRef.current = fallback;
        }}
        onSignUpStateChange={(isSigningUp) => {
          suppressAutoAuthRef.current = isSigningUp;
        }}
        onPasswordUpdated={() => {
          setPasswordRecovery(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <Pill className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">MedBridge</span>
              <span className="hidden sm:block text-[11px] text-slate-500 -mt-1">
                {profile ? `Hi, ${profile.fullName}` : 'Adherence × Instant Local Refill'}
              </span>
            </div>
          </div>

          {/* Role Switcher */}
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setRole('PATIENT')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition cursor-pointer ${
                  role === 'PATIENT' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>Patient</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('MERCHANT')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition cursor-pointer ${
                  role === 'MERCHANT' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Store className="h-3.5 w-3.5" />
                <span>Pharmacy</span>
                {pendingMerchantBookings > 0 && (
                  <span className="ml-0.5 rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {pendingMerchantBookings}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                resetDemoData();
                pushToast({
                  title: 'Demo data reset',
                  body: 'Cleared personal medicines and restored nearby pharmacy catalog.',
                  tone: 'teal',
                });
              }}
              title="Reset local data"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title={`Signed in as ${profile.fullName}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Log out</span>
            </button>
          </div>
        </div>

        {/* Patient Sub-navigation */}
        {role === 'PATIENT' && (
          <div className="mx-auto max-w-7xl px-4 sm:px-6 flex gap-6 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPatientTab('DASHBOARD')}
              className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition cursor-pointer ${
                patientTab === 'DASHBOARD'
                  ? 'border-teal-600 text-teal-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Reminders &amp; Adherence
            </button>
            <button
              type="button"
              onClick={() => setPatientTab('PHARMACIES')}
              className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition cursor-pointer ${
                patientTab === 'PHARMACIES'
                  ? 'border-teal-600 text-teal-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              Nearby Pharmacies &amp; Booking
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6">
        {role === 'PATIENT' ? (
          patientTab === 'DASHBOARD' ? (
            <PatientDashboard
              medicines={state.medicines}
              schedules={state.schedules}
              doseLogs={state.doseLogs}
              bookings={state.bookings}
              now={now}
              onAddMedicine={() => setAddModalOpen(true)}
              onDoseAction={handleDoseAction}
              onFindRefill={(medicineName) => {
                setSearchQuery(medicineName);
                setPatientTab('PHARMACIES');
              }}
              onDeleteMedicine={(id) => {
                deleteMedicine(id);
                pushToast({
                  title: 'Medicine removed',
                  body: 'Associated reminder schedules have been cleared.',
                  tone: 'teal',
                });
              }}
              onRestockMedicine={(id, addQty) => {
                restockMedicine(id, addQty);
                pushToast({
                  title: 'Cabinet restocked',
                  body: `Added ${addQty} units to your home supply.`,
                  tone: 'emerald',
                });
              }}
              onSimulateDueAlarm={handleSimulateDueAlarm}
            />
          ) : (
            <PharmacyFinder
              initialQuery={searchQuery}
              pharmacies={state.pharmacies}
              inventory={state.inventory}
              userLocation={userLocation}
              locationLabel={locationLabel}
              onUseGps={handleUseGps}
              gpsLoading={gpsLoading}
              onCreateBooking={(input) => {
                const bk = createBooking(input);
                if (bk) {
                  pushToast({
                    title: `Reservation ${bk.bookingCode} sent!`,
                    body: `Switch to the Pharmacy tab to confirm & fulfill it live.`,
                    tone: 'emerald',
                  });
                  setPatientTab('DASHBOARD');
                }
              }}
            />
          )
        ) : (
          <MerchantConsole
            pharmacies={state.pharmacies}
            activePharmacyId={state.activeMerchantPharmacyId}
            onSelectPharmacy={setActiveMerchantPharmacy}
            bookings={state.bookings}
            inventory={state.inventory}
            onUpdateBookingStatus={(bookingId, nextStatus, options) => {
              updateBookingStatus(bookingId, nextStatus, options);
              pushToast({
                title: `Booking updated → ${nextStatus.replace(/_/g, ' ')}`,
                body: 'Patient dashboard reflects this status immediately.',
                tone: nextStatus === 'CANCELLED' ? 'rose' : 'emerald',
              });
            }}
            onUpdateInventory={updateInventoryItem}
            onAddInventoryItem={(item) => {
              addInventoryItem(item);
              pushToast({
                title: `${item.medicineName} added to stock`,
                body: 'Now searchable by nearby patients.',
                tone: 'teal',
              });
            }}
          />
        )}
      </main>

      {/* Footer Safety Disclaimer */}
      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
            <span>
              <strong>Medical Disclaimer:</strong> Assistive prescription entry is not medical advice — verify prescriptions with your doctor or pharmacist.
            </span>
          </div>
          <span className="shrink-0 flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                dataSource === 'supabase' ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
            {dataSource === 'supabase'
              ? 'Supabase catalog live'
              : 'Offline local catalog'}
          </span>
        </div>
      </footer>

      {/* Add Medicine Modal */}
      <AddMedicineModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSave={(input) => {
          const med = addMedicine(input);
          pushToast({
            title: `${med.name} added`,
            body: `Scheduled at ${input.times.join(', ')} with refill alert at ${input.refillThreshold} left.`,
            tone: 'emerald',
          });
        }}
      />

      {/* Simulated Due-Dose Alarm Overlay */}
      {alarmDose && (
        <div className="fixed bottom-5 left-5 z-50 w-full max-w-sm rounded-2xl bg-slate-900 text-white p-4 shadow-2xl border border-teal-500/40">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-teal-500/20 p-2 text-teal-300">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-300">
                  Time for your dose
                </p>
                <p className="text-sm font-bold">
                  {alarmDose.medicine.name} {alarmDose.medicine.dosage}
                </p>
                <p className="text-xs text-slate-300">
                  Scheduled {alarmDose.schedule.timeOfDay} • {alarmDose.medicine.remainingQty} left in cabinet
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAlarmDose(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleDoseAction(alarmDose, 'TAKEN')}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-teal-500 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Mark Taken
            </button>
            <button
              type="button"
              onClick={() => handleDoseAction(alarmDose, 'SNOOZED', { snoozeMinutes: 15 })}
              className="rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              Snooze 15m
            </button>
            <button
              type="button"
              onClick={() =>
                handleDoseAction(alarmDose, 'SKIPPED', { skipReason: 'Skipped from reminder alarm' })
              }
              className="rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/20 cursor-pointer"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 w-full max-w-xs pointer-events-none">
        {toasts.map((t) => {
          const border =
            t.tone === 'emerald'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : t.tone === 'amber'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : t.tone === 'rose'
              ? 'border-rose-300 bg-rose-50 text-rose-950'
              : 'border-teal-300 bg-teal-50 text-teal-950';
          return (
            <div key={t.id} className={`pointer-events-auto rounded-xl border p-3 shadow-lg ${border}`}>
              <p className="text-xs font-bold">{t.title}</p>
              <p className="text-[11px] opacity-90 mt-0.5">{t.body}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
