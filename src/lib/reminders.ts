import type {
  DoseLog,
  DueDoseInstance,
  MealTiming,
  Medicine,
  ReminderSchedule,
} from '../types/medbridge';

export function buildDoseKey(scheduleId: string, date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${scheduleId}_${yyyy}-${mm}-${dd}_${hh}:${min}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Computes today's reminder queue with real-time states:
 * DUE_NOW (within -30m..+10m), OVERDUE (>30m late), SNOOZED (until snoozedUntil),
 * UPCOMING (>10m away), TAKEN, or SKIPPED.
 */
export function evaluateTodayDoses(
  medicines: Medicine[],
  schedules: ReminderSchedule[],
  doseLogs: DoseLog[],
  now: Date = new Date()
): DueDoseInstance[] {
  const todayDow = now.getDay();
  const medMap = new Map(medicines.filter((m) => m.isActive).map((m) => [m.id, m]));
  const instances: DueDoseInstance[] = [];

  for (const schedule of schedules) {
    if (!schedule.isEnabled) continue;
    if (!schedule.daysOfWeek.includes(todayDow)) continue;
    const medicine = medMap.get(schedule.medicineId);
    if (!medicine) continue;

    const [hh, mm] = schedule.timeOfDay.split(':').map(Number);
    const scheduledAt = new Date(now);
    scheduledAt.setHours(hh, mm, 0, 0);

    const key = buildDoseKey(schedule.id, scheduledAt);
    const matchingLog = doseLogs
      .filter((l) => l.scheduleId === schedule.id && isSameDay(new Date(l.scheduledFor), now))
      .sort((a, b) => new Date(b.actedAt).getTime() - new Date(a.actedAt).getTime())[0];

    let state: DueDoseInstance['state'];
    if (matchingLog?.status === 'TAKEN') {
      state = 'TAKEN';
    } else if (matchingLog?.status === 'SKIPPED') {
      state = 'SKIPPED';
    } else if (
      matchingLog?.status === 'SNOOZED' &&
      matchingLog.snoozedUntil &&
      new Date(matchingLog.snoozedUntil).getTime() > now.getTime()
    ) {
      state = 'SNOOZED';
    } else if (matchingLog?.status === 'SNOOZED') {
      // Snooze timer elapsed — surface immediately as DUE_NOW
      state = 'DUE_NOW';
    } else {
      const diffMins = (scheduledAt.getTime() - now.getTime()) / 60_000;
      if (diffMins <= 10 && diffMins >= -30) state = 'DUE_NOW';
      else if (diffMins < -30) state = 'OVERDUE';
      else state = 'UPCOMING';
    }

    instances.push({ key, schedule, medicine, scheduledAt, state, log: matchingLog });
  }

  return instances.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
}

/** Calculates low-stock medicines whose remaining count is at or below refillThreshold. */
export function getLowStockMedicines(medicines: Medicine[]): Medicine[] {
  return medicines
    .filter((m) => m.isActive && m.remainingQty <= m.refillThreshold)
    .sort((a, b) => a.remainingQty - b.remainingQty);
}

/** Computes days left at current daily schedule rate. */
export function estimateDaysRemaining(
  medicine: Medicine,
  schedules: ReminderSchedule[]
): number | null {
  const active = schedules.filter((s) => s.medicineId === medicine.id && s.isEnabled);
  if (active.length === 0) return null;
  const dosesPerWeek = active.reduce((sum, s) => sum + s.daysOfWeek.length, 0);
  const dailyDoseQty = (dosesPerWeek / 7) * medicine.pillsPerDose;
  if (dailyDoseQty <= 0) return null;
  return Math.max(0, Math.floor(medicine.remainingQty / dailyDoseQty));
}

export interface AdherenceMetrics {
  rate7d: number;
  taken7d: number;
  total7d: number;
  streakDays: number;
  dailyBars: { label: string; date: string; taken: number; total: number; pct: number }[];
}

export function computeAdherenceMetrics(doseLogs: DoseLog[], now: Date = new Date()): AdherenceMetrics {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 6);
  cutoff.setHours(0, 0, 0, 0);

  const actionable = doseLogs.filter(
    (l) => l.status === 'TAKEN' || l.status === 'SKIPPED' || l.status === 'MISSED'
  );
  const recent = actionable.filter((l) => new Date(l.scheduledFor) >= cutoff);
  const taken7d = recent.filter((l) => l.status === 'TAKEN').length;
  const total7d = recent.length;
  const rate7d = total7d > 0 ? Math.round((taken7d / total7d) * 100) : 100;

  // Daily breakdown for last 7 days
  const dailyBars: AdherenceMetrics['dailyBars'] = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now);
    day.setDate(now.getDate() - i);
    const dayLogs = actionable.filter((l) => isSameDay(new Date(l.scheduledFor), day));
    const taken = dayLogs.filter((l) => l.status === 'TAKEN').length;
    const total = dayLogs.length;
    const pct = total > 0 ? Math.round((taken / total) * 100) : 100;
    dailyBars.push({
      label: day.toLocaleDateString('en-US', { weekday: 'short' }),
      date: day.toISOString().slice(0, 10),
      taken,
      total,
      pct,
    });
  }

  // Consecutive days with >= 80% adherence (counting backward from yesterday if today incomplete)
  let streakDays = 0;
  for (let i = dailyBars.length - 1; i >= 0; i--) {
    const bar = dailyBars[i];
    if (bar.total === 0) continue;
    if (bar.pct >= 80) streakDays += 1;
    else break;
  }

  return { rate7d, taken7d, total7d, streakDays, dailyBars };
}

export interface ParsedPrescriptionDraft {
  name: string;
  dosage: string;
  mealTiming: MealTiming;
  times: string[];
  rawLine: string;
}

/**
 * Lightweight assistive parser for typed/pasted prescription notes.
 * Strictly for accelerating data entry — NOT clinical interpretation or medical advice.
 */
export function parsePrescriptionNote(text: string): ParsedPrescriptionDraft[] {
  const lines = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const dosageMatch = line.match(/(\d+(?:,\d+)?\s*(?:mg|mcg|g|ml|iu))/i);
    const dosage = dosageMatch ? dosageMatch[1].replace(/\s+/g, ' ').trim() : '1 tab';

    let mealTiming: MealTiming = 'AFTER_FOOD';
    if (/before\s*(food|meal|breakfast|lunch|dinner)|empty\s*stomach/i.test(line)) {
      mealTiming = 'BEFORE_FOOD';
    } else if (/with\s*(food|meal)/i.test(line)) {
      mealTiming = 'WITH_FOOD';
    } else if (/anytime/i.test(line)) {
      mealTiming = 'ANYTIME';
    }

    let times = ['09:00'];
    if (/\b(tid|tds|thrice|3\s*x|three\s*times)\b/i.test(line)) {
      times = ['08:00', '14:00', '20:30'];
    } else if (/\b(bid|bd|twice|2\s*x|morning\s*and\s*(night|evening))\b/i.test(line)) {
      times = ['08:30', '20:30'];
    } else if (/\b(hs|night|bedtime|dinner)\b/i.test(line)) {
      times = ['21:30'];
    } else if (/\b(morning|breakfast|od)\b/i.test(line)) {
      times = ['08:00'];
    }

    const cleanedName = line
      .replace(/(\d+(?:,\d+)?\s*(?:mg|mcg|g|ml|iu))/i, '')
      .replace(/\b(tab\.?|cap\.?|syp\.?|rx|od|bd|bid|tds|tid|hs|before|after|with|food|meal|breakfast|lunch|dinner|night|morning|once|twice|thrice|daily|times|x|days?)\b/gi, '')
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return {
      name: cleanedName || line.slice(0, 28),
      dosage,
      mealTiming,
      times,
      rawLine: line,
    };
  });
}

export function formatMealTiming(timing: MealTiming): string {
  switch (timing) {
    case 'BEFORE_FOOD':
      return 'Before food';
    case 'AFTER_FOOD':
      return 'After food';
    case 'WITH_FOOD':
      return 'With food';
    case 'ANYTIME':
      return 'Anytime';
  }
}

/** Optional gentle Web Audio chime for due medication reminders. */
export function playReminderChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.14); // G5
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Ignore audio autoplay blocks gracefully
  }
}
