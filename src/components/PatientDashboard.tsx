import { useMemo } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  Package,
  Pill,
  Plus,
  SkipForward,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  computeAdherenceMetrics,
  estimateDaysRemaining,
  evaluateTodayDoses,
  formatMealTiming,
  getLowStockMedicines,
} from '../lib/reminders';
import type {
  Booking,
  DoseLog,
  DueDoseInstance,
  Medicine,
  ReminderSchedule,
} from '../types/medbridge';
import { formatCurrency } from '../lib/geo';

interface PatientDashboardProps {
  medicines: Medicine[];
  schedules: ReminderSchedule[];
  doseLogs: DoseLog[];
  bookings: Booking[];
  now: Date;
  onAddMedicine: () => void;
  onDoseAction: (
    dose: DueDoseInstance,
    action: 'TAKEN' | 'SNOOZED' | 'SKIPPED',
    options?: { snoozeMinutes?: number; skipReason?: string }
  ) => void;
  onFindRefill: (medicineName: string) => void;
  onDeleteMedicine: (medicineId: string) => void;
  onRestockMedicine: (medicineId: string, addQty: number) => void;
  onSimulateDueAlarm: () => void;
}

const BOOKING_BADGE: Record<Booking['status'], string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  CONFIRMED: 'bg-sky-50 text-sky-700 border-sky-200',
  READY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OUT_FOR_DELIVERY: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  COMPLETED: 'bg-slate-100 text-slate-600 border-slate-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const BOOKING_LABEL: Record<Booking['status'], string> = {
  PENDING: 'Pending Pharmacy',
  CONFIRMED: 'Confirmed',
  READY: 'Ready for Pickup',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function PatientDashboard({
  medicines,
  schedules,
  doseLogs,
  bookings,
  now,
  onAddMedicine,
  onDoseAction,
  onFindRefill,
  onDeleteMedicine,
  onRestockMedicine,
  onSimulateDueAlarm,
}: PatientDashboardProps) {
  const todayDoses = useMemo(
    () => evaluateTodayDoses(medicines, schedules, doseLogs, now),
    [medicines, schedules, doseLogs, now]
  );

  const lowStock = useMemo(() => getLowStockMedicines(medicines), [medicines]);
  const adherence = useMemo(() => computeAdherenceMetrics(doseLogs, now), [doseLogs, now]);

  const takenToday = todayDoses.filter((d) => d.state === 'TAKEN').length;
  const dueOrOverdue = todayDoses.filter((d) => d.state === 'DUE_NOW' || d.state === 'OVERDUE');
  const activeBookings = bookings.filter((b) => b.status !== 'COMPLETED' && b.status !== 'CANCELLED');

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>7-Day Adherence</span>
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {adherence.rate7d}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {adherence.taken7d}/{adherence.total7d} doses logged
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {adherence.streakDays} {adherence.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Target ≥80% daily</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today&apos;s Progress</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {takenToday}/{todayDoses.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {dueOrOverdue.length > 0
              ? `${dueOrOverdue.length} dose${dueOrOverdue.length > 1 ? 's' : ''} need action`
              : 'All caught up right now'}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Low-Stock Alerts</span>
            <AlertTriangle className={`h-4 w-4 ${lowStock.length > 0 ? 'text-rose-500' : 'text-slate-400'}`} />
          </div>
          <p className={`mt-2 text-2xl font-bold tracking-tight ${lowStock.length > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {lowStock.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {lowStock.length > 0 ? 'Ready for instant refill' : 'Stock levels healthy'}
          </p>
        </div>
      </div>

      {/* Low Stock Urgent Refill Banner */}
      {lowStock.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-amber-100 p-2 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-amber-950">
                  Refill needed soon — {lowStock.map((m) => `${m.name} (${m.remainingQty} left)`).join(', ')}
                </h3>
                <p className="text-xs text-amber-800/90 mt-0.5">
                  Check live local pharmacy stock and reserve for pickup or express delivery before your next missed dose.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onFindRefill(lowStock[0].name)}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              Refill {lowStock[0].name} Nearby
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left: Today's Reminder Timeline */}
        <section className="xl:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Today&apos;s Dose Schedule</h2>
              <p className="text-xs text-slate-500">
                Log doses to update adherence streaks and auto-decrement your pill count.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSimulateDueAlarm}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100 transition cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" />
                Test Alarm
              </button>
              <button
                type="button"
                onClick={onAddMedicine}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Medicine
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {todayDoses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <Pill className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="mt-2 text-sm font-medium text-slate-600">No reminders scheduled for today.</p>
                <button
                  type="button"
                  onClick={onAddMedicine}
                  className="mt-3 text-xs font-semibold text-teal-600 hover:underline cursor-pointer"
                >
                  + Add your first medication
                </button>
              </div>
            ) : (
              todayDoses.map((dose) => {
                const isDue = dose.state === 'DUE_NOW';
                const isOverdue = dose.state === 'OVERDUE';
                const isTaken = dose.state === 'TAKEN';
                const isSkipped = dose.state === 'SKIPPED';
                const isSnoozed = dose.state === 'SNOOZED';
                const isLow = dose.medicine.remainingQty <= dose.medicine.refillThreshold;

                return (
                  <div
                    key={dose.key}
                    className={`rounded-2xl border p-4 transition bg-white ${
                      isDue
                        ? 'border-teal-400 animate-soft-pulse'
                        : isOverdue
                        ? 'border-rose-300 bg-rose-50/30'
                        : isTaken
                        ? 'border-emerald-200 bg-emerald-50/20'
                        : 'border-slate-200/80'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-bold ${
                            isDue
                              ? 'bg-teal-600 text-white'
                              : isOverdue
                              ? 'bg-rose-600 text-white'
                              : isTaken
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <span>{dose.schedule.timeOfDay}</span>
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`font-semibold text-slate-900 ${isTaken ? 'line-through decoration-emerald-500/60' : ''}`}>
                              {dose.medicine.name}
                            </span>
                            <span className="text-xs font-medium text-slate-500">{dose.medicine.dosage}</span>
                            {isDue && (
                              <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                                Due now
                              </span>
                            )}
                            {isOverdue && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                Overdue
                              </span>
                            )}
                            {isSnoozed && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                Snoozed until{' '}
                                {dose.log?.snoozedUntil
                                  ? new Date(dose.log.snoozedUntil).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'soon'}
                              </span>
                            )}
                            {isTaken && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                Taken
                              </span>
                            )}
                            {isSkipped && (
                              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                Skipped
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span>{formatMealTiming(dose.medicine.mealTiming)}</span>
                            <span>•</span>
                            <span className={isLow ? 'font-semibold text-rose-600' : ''}>
                              {dose.medicine.remainingQty} {dose.medicine.form.toLowerCase()}
                              {dose.medicine.remainingQty === 1 ? '' : 's'} left
                            </span>
                            {dose.medicine.source === 'ASSISTIVE_OCR' && (
                              <>
                                <span>•</span>
                                <span className="inline-flex items-center gap-0.5 text-indigo-600">
                                  <Sparkles className="h-3 w-3" /> Rx Note
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Dose Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                        {!isTaken && !isSkipped && (
                          <>
                            <button
                              type="button"
                              onClick={() => onDoseAction(dose, 'TAKEN')}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Taken
                            </button>
                            <button
                              type="button"
                              onClick={() => onDoseAction(dose, 'SNOOZED', { snoozeMinutes: 15 })}
                              className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition cursor-pointer"
                            >
                              <Clock className="h-3.5 w-3.5" />
                              +15m
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onDoseAction(dose, 'SKIPPED', { skipReason: 'Skipped by patient' })
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            >
                              <SkipForward className="h-3.5 w-3.5" />
                              Skip
                            </button>
                          </>
                        )}
                        {isLow && (
                          <button
                            type="button"
                            onClick={() => onFindRefill(dose.medicine.name)}
                            className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 transition cursor-pointer"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            Book Refill
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 7-Day Adherence Bar Chart */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">7-Day Adherence Consistency</h3>
              <span className="text-xs text-slate-500">Goal: 80%+ daily</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-28">
              {adherence.dailyBars.map((bar) => (
                <div key={bar.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-medium text-slate-500">
                    {bar.total > 0 ? `${bar.pct}%` : '—'}
                  </span>
                  <div className="w-full max-w-[36px] flex-1 bg-slate-100 rounded-lg overflow-hidden flex items-end">
                    <div
                      className={`w-full rounded-lg transition-all ${
                        bar.total === 0
                          ? 'bg-slate-200'
                          : bar.pct >= 80
                          ? 'bg-teal-500'
                          : bar.pct >= 50
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                      style={{ height: `${bar.total > 0 ? Math.max(8, bar.pct) : 0}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-600">{bar.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Active Pharmacy Bookings + Medicine Cabinet */}
        <aside className="space-y-5">
          {/* Active Reservations */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Package className="h-4 w-4 text-teal-600" />
                Live Pharmacy Bookings
              </h3>
              <span className="text-xs font-semibold text-slate-500">{activeBookings.length} active</span>
            </div>
            {bookings.length === 0 ? (
              <p className="text-xs text-slate-500">No pharmacy reservations yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {bookings.slice(0, 4).map((bk) => (
                  <div key={bk.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{bk.bookingCode}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BOOKING_BADGE[bk.status]}`}>
                        {BOOKING_LABEL[bk.status]}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-700">{bk.pharmacyName}</p>
                    <p className="text-slate-500">
                      {bk.items.map((i) => `${i.medicineName} ${i.dosage} ×${i.requestedQty}`).join(', ')}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-slate-500">
                      <span>{bk.fulfillmentType === 'DELIVERY' ? 'Express delivery' : 'Store pickup'} • ~{bk.etaMins} min</span>
                      <span className="font-semibold text-slate-800">{formatCurrency(bk.totalPrice)}</span>
                    </div>
                    {bk.merchantNote && (
                      <p className="mt-1.5 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600 border border-slate-100">
                        Pharmacy: {bk.merchantNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Medicine Cabinet Inventory */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">Medicine Cabinet</h3>
              <span className="text-xs text-slate-500">{medicines.length} active</span>
            </div>
            <div className="space-y-2.5">
              {medicines.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No medicines added yet. Click &ldquo;Add Medicine&rdquo; to start tracking your supply and refill alerts.
                </p>
              ) : medicines.map((med) => {
                const daysLeft = estimateDaysRemaining(med, schedules);
                const isLow = med.remainingQty <= med.refillThreshold;
                const fillPct = Math.min(100, Math.round((med.remainingQty / Math.max(med.refillThreshold * 2.5, 10)) * 100));

                return (
                  <div key={med.id} className="rounded-xl border border-slate-200/80 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {med.name} <span className="text-xs font-normal text-slate-500">{med.dosage}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {med.remainingQty} left • threshold {med.refillThreshold}
                          {daysLeft !== null ? ` • ~${daysLeft}d supply` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onRestockMedicine(med.id, 15)}
                          title="Add 15 units to cabinet"
                          className="rounded-lg border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          +15
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMedicine(med.id)}
                          title="Remove medicine"
                          className="rounded-lg p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${isLow ? 'bg-rose-500' : 'bg-teal-500'}`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    {isLow && (
                      <button
                        type="button"
                        onClick={() => onFindRefill(med.name)}
                        className="mt-2 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                      >
                        Low stock — reserve nearby →
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
