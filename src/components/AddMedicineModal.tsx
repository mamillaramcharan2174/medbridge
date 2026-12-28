import { useState } from 'react';
import { FileText, Plus, ShieldAlert, Sparkles, X } from 'lucide-react';
import { parsePrescriptionNote } from '../lib/reminders';
import type { AddMedicineInput } from '../store/useMedBridgeStore';
import type { MealTiming, MedicineForm } from '../types/medbridge';

interface AddMedicineModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (input: AddMedicineInput) => void;
}

export function AddMedicineModal({ open, onClose, onSave }: AddMedicineModalProps) {
  const [mode, setMode] = useState<'MANUAL' | 'RX_NOTE'>('MANUAL');
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('500 mg');
  const [form, setForm] = useState<MedicineForm>('TABLET');
  const [mealTiming, setMealTiming] = useState<MealTiming>('AFTER_FOOD');
  const [remainingQty, setRemainingQty] = useState(15);
  const [refillThreshold, setRefillThreshold] = useState(5);
  const [pillsPerDose, setPillsPerDose] = useState(1);
  const [timesText, setTimesText] = useState('08:30, 20:30');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [rxText, setRxText] = useState(
    'Tab. Azithromycin 500mg OD after food for 5 days\nCap. Rabeprazole 20mg before breakfast'
  );
  const [source, setSource] = useState<'MANUAL' | 'ASSISTIVE_OCR'>('MANUAL');

  if (!open) return null;

  const parsedDrafts = mode === 'RX_NOTE' ? parsePrescriptionNote(rxText) : [];

  const handleApplyDraft = (draft: ReturnType<typeof parsePrescriptionNote>[number]) => {
    setName(draft.name);
    setDosage(draft.dosage);
    setMealTiming(draft.mealTiming);
    setTimesText(draft.times.join(', '));
    setNotes(`Assistive entry from note: "${draft.rawLine}"`);
    setSource('ASSISTIVE_OCR');
    setMode('MANUAL');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const times = timesText
      .split(',')
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));

    onSave({
      name,
      dosage,
      form,
      mealTiming,
      remainingQty,
      refillThreshold,
      pillsPerDose,
      startDate,
      endDate: endDate || undefined,
      times: times.length > 0 ? times : ['09:00'],
      notes,
      source,
    });

    // Reset basic fields for next entry
    setName('');
    setNotes('');
    setSource('MANUAL');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Add Medicine &amp; Reminder</h2>
            <p className="text-xs text-slate-500">Set dosage schedule and automatic low-stock refill alert.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('MANUAL')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition cursor-pointer ${
                mode === 'MANUAL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Plus className="h-3.5 w-3.5" /> Manual Entry
            </button>
            <button
              type="button"
              onClick={() => setMode('RX_NOTE')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition cursor-pointer ${
                mode === 'RX_NOTE' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> Prescription Note
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {mode === 'RX_NOTE' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 flex items-start gap-2.5 text-xs text-indigo-900">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
                <p>
                  <strong>Assistive entry only:</strong> Parsing typed/OCR prescription text speeds up form filling and is{' '}
                  <strong>not medical advice</strong>. Always verify dosage &amp; timing against your doctor&apos;s prescription or pharmacist label.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Paste or type prescription lines
                </label>
                <textarea
                  rows={3}
                  value={rxText}
                  onChange={(e) => setRxText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  placeholder="e.g. Tab. Metformin 500mg BD after food"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" /> Detected drafts (click to review &amp; edit)
                </p>
                {parsedDrafts.map((d, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs hover:border-indigo-300"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {d.name} <span className="text-slate-500 font-normal">• {d.dosage}</span>
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {d.mealTiming.replace('_', ' ')} • Times: {d.times.join(', ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyDraft(d)}
                      className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      Use Draft
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <form id="add-med-form" onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Medicine Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Metformin"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Dosage *</label>
                  <input
                    required
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="500 mg"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Form</label>
                  <select
                    value={form}
                    onChange={(e) => setForm(e.target.value as MedicineForm)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-teal-500 focus:outline-none"
                  >
                    <option value="TABLET">Tablet</option>
                    <option value="CAPSULE">Capsule</option>
                    <option value="SYRUP">Syrup</option>
                    <option value="INHALER">Inhaler</option>
                    <option value="DROPS">Drops</option>
                    <option value="INJECTION">Injection</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Meal Timing</label>
                  <select
                    value={mealTiming}
                    onChange={(e) => setMealTiming(e.target.value as MealTiming)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-teal-500 focus:outline-none"
                  >
                    <option value="BEFORE_FOOD">Before food</option>
                    <option value="AFTER_FOOD">After food</option>
                    <option value="WITH_FOOD">With food</option>
                    <option value="ANYTIME">Anytime</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reminder Times (24h, comma-separated)
                </label>
                <input
                  value={timesText}
                  onChange={(e) => setTimesText(e.target.value)}
                  placeholder="08:30, 20:30"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Current Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={remainingQty}
                    onChange={(e) => setRemainingQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Refill Alert At</label>
                  <input
                    type="number"
                    min={0}
                    value={refillThreshold}
                    onChange={(e) => setRefillThreshold(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Qty / Dose</label>
                  <input
                    type="number"
                    min={1}
                    value={pillsPerDose}
                    onChange={(e) => setPillsPerDose(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date (optional)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional instructions"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          {mode === 'MANUAL' && (
            <button
              type="submit"
              form="add-med-form"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 shadow-sm cursor-pointer"
            >
              Save Reminder
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
