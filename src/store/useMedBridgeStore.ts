import { useCallback, useEffect, useState } from 'react';
import { buildSeedState } from '../data/seed';
import { fetchPublicPharmacyCatalog } from '../lib/supabase';
import type {
  Booking,
  BookingStatus,
  DoseLog,
  FulfillmentType,
  MedBridgeState,
  Medicine,
  PharmacyInventoryItem,
  StockStatus,
} from '../types/medbridge';
import { BOOKING_TRANSITIONS } from '../types/medbridge';

const STORAGE_KEY = 'medbridge_mvp_state_v2';

function loadState(): MedBridgeState {
  if (typeof window === 'undefined') return buildSeedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildSeedState();
    const parsed = JSON.parse(raw) as MedBridgeState;
    if (!parsed.medicines || !parsed.pharmacies) return buildSeedState();
    return parsed;
  } catch {
    return buildSeedState();
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface AddMedicineInput {
  name: string;
  genericName?: string;
  dosage: string;
  form: Medicine['form'];
  mealTiming: Medicine['mealTiming'];
  remainingQty: number;
  refillThreshold: number;
  pillsPerDose: number;
  startDate: string;
  endDate?: string;
  times: string[];
  notes?: string;
  source?: Medicine['source'];
}

export interface CreateBookingInput {
  pharmacyId: string;
  inventoryItem: PharmacyInventoryItem;
  quantity: number;
  fulfillmentType: FulfillmentType;
  etaMins: number;
  patientNote?: string;
  prescriptionRef?: string;
}

export function useMedBridgeStore() {
  const [state, setState] = useState<MedBridgeState>(() => loadState());
  const [dataSource, setDataSource] = useState<'local' | 'supabase'>('local');

  // Hydrate public pharmacies & inventory from Supabase when configured
  useEffect(() => {
    let cancelled = false;
    fetchPublicPharmacyCatalog()
      .then((catalog) => {
        if (cancelled || !catalog) return;
        setState((prev) => {
          const activeName =
            prev.pharmacies.find((p) => p.id === prev.activeMerchantPharmacyId)?.name ??
            'Wellness Corner Pharmacy';
          const matchedActive =
            catalog.pharmacies.find((p) => p.name === activeName) ?? catalog.pharmacies[0];
          const pharmacyIdByName = new Map(catalog.pharmacies.map((p) => [p.name, p.id]));
          const remappedBookings = prev.bookings.map((b) => {
            const nextId = pharmacyIdByName.get(b.pharmacyName);
            return nextId ? { ...b, pharmacyId: nextId } : b;
          });
          return {
            ...prev,
            pharmacies: catalog.pharmacies,
            inventory: catalog.inventory,
            bookings: remappedBookings,
            activeMerchantPharmacyId: matchedActive.id,
          };
        });
        setDataSource('supabase');
      })
      .catch(() => {
        // Stay gracefully on local seed data if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist every update to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in demo mode
    }
  }, [state]);

  // Cross-tab sync: keep Patient tab and Merchant tab live in sync!
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as MedBridgeState);
        } catch {
          // Ignore malformed payloads
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addMedicine = useCallback((input: AddMedicineInput) => {
    const medId = makeId('med');
    const newMed: Medicine = {
      id: medId,
      name: input.name.trim(),
      genericName: input.genericName?.trim() || input.name.trim(),
      dosage: input.dosage.trim(),
      form: input.form,
      mealTiming: input.mealTiming,
      remainingQty: Math.max(0, input.remainingQty),
      refillThreshold: Math.max(0, input.refillThreshold),
      pillsPerDose: Math.max(1, input.pillsPerDose),
      startDate: input.startDate,
      endDate: input.endDate || undefined,
      notes: input.notes?.trim() || undefined,
      source: input.source || 'MANUAL',
      isActive: true,
    };

    const newSchedules = (input.times.length > 0 ? input.times : ['09:00']).map((time) => ({
      id: makeId('sch'),
      medicineId: medId,
      timeOfDay: time,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      isEnabled: true,
    }));

    setState((prev) => ({
      ...prev,
      medicines: [newMed, ...prev.medicines],
      schedules: [...prev.schedules, ...newSchedules],
    }));

    return newMed;
  }, []);

  const deleteMedicine = useCallback((medicineId: string) => {
    setState((prev) => ({
      ...prev,
      medicines: prev.medicines.filter((m) => m.id !== medicineId),
      schedules: prev.schedules.filter((s) => s.medicineId !== medicineId),
    }));
  }, []);

  const restockMedicine = useCallback((medicineId: string, addQty: number) => {
    setState((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) =>
        m.id === medicineId ? { ...m, remainingQty: Math.max(0, m.remainingQty + addQty) } : m
      ),
    }));
  }, []);

  /**
   * Logs TAKEN / SNOOZED / SKIPPED for a scheduled dose.
   * Returns `{ lowStockMedicine }` when a TAKEN dose pushes stock <= refillThreshold.
   */
  const logDoseAction = useCallback(
    (params: {
      scheduleId: string;
      medicineId: string;
      scheduledFor: string;
      action: 'TAKEN' | 'SNOOZED' | 'SKIPPED';
      snoozeMinutes?: number;
      skipReason?: string;
    }): { lowStockTriggered: boolean; remainingQty?: number; medicineName?: string } => {
      const { scheduleId, medicineId, scheduledFor, action, snoozeMinutes = 15, skipReason } = params;
      const med = state.medicines.find((m) => m.id === medicineId);
      if (!med) return { lowStockTriggered: false };

      const nowIso = new Date().toISOString();
      const qtyDeducted = action === 'TAKEN' ? Math.min(med.remainingQty, med.pillsPerDose) : 0;
      const nextQty = action === 'TAKEN' ? Math.max(0, med.remainingQty - med.pillsPerDose) : med.remainingQty;
      const lowStockTriggered = action === 'TAKEN' && nextQty <= med.refillThreshold;

      const log: DoseLog = {
        id: makeId('log'),
        scheduleId,
        medicineId,
        scheduledFor,
        status: action,
        actedAt: nowIso,
        snoozedUntil:
          action === 'SNOOZED'
            ? new Date(Date.now() + snoozeMinutes * 60_000).toISOString()
            : undefined,
        skipReason,
        qtyDeducted,
      };

      setState((prev) => ({
        ...prev,
        doseLogs: [log, ...prev.doseLogs],
        medicines: prev.medicines.map((m) =>
          m.id === medicineId ? { ...m, remainingQty: nextQty } : m
        ),
      }));

      return {
        lowStockTriggered,
        remainingQty: lowStockTriggered ? nextQty : undefined,
        medicineName: lowStockTriggered ? med.name : undefined,
      };
    },
    [state.medicines]
  );

  const createBooking = useCallback(
    (input: CreateBookingInput): Booking | null => {
      const pharmacy = state.pharmacies.find((p) => p.id === input.pharmacyId);
      if (!pharmacy) return null;

      const qty = Math.max(1, input.quantity);
      const subtotal = input.inventoryItem.unitPrice * qty;
      const deliveryFee = input.fulfillmentType === 'DELIVERY' ? pharmacy.deliveryFee : 0;
      const nowIso = new Date().toISOString();
      const codeNum = Math.floor(1000 + Math.random() * 9000);

      const created: Booking = {
        id: makeId('bk'),
        bookingCode: `MB-${codeNum}`,
        patientName: 'Ananya Rao',
        pharmacyId: pharmacy.id,
        pharmacyName: pharmacy.name,
        fulfillmentType: input.fulfillmentType,
        status: 'PENDING',
        items: [
          {
            inventoryId: input.inventoryItem.id,
            medicineName: input.inventoryItem.medicineName,
            dosage: input.inventoryItem.dosage,
            requestedQty: qty,
            unitPrice: input.inventoryItem.unitPrice,
            itemStatus: 'PENDING',
          },
        ],
        subtotal,
        deliveryFee,
        totalPrice: subtotal + deliveryFee,
        etaMins: input.etaMins,
        patientNote: input.patientNote?.trim() || undefined,
        prescriptionRef: input.prescriptionRef?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setState((prev) => ({
        ...prev,
        bookings: [created, ...prev.bookings],
        activeMerchantPharmacyId: pharmacy.id,
      }));
      return created;
    },
    [state.pharmacies]
  );

  const updateBookingStatus = useCallback(
    (
      bookingId: string,
      nextStatus: BookingStatus,
      options?: { itemStatus?: StockStatus; confirmedQty?: number; merchantNote?: string }
    ): boolean => {
      let ok = false;
      setState((prev) => {
        const target = prev.bookings.find((b) => b.id === bookingId);
        if (!target) return prev;
        if (!BOOKING_TRANSITIONS[target.status].includes(nextStatus)) return prev;
        ok = true;

        const nowIso = new Date().toISOString();
        const updatedBookings = prev.bookings.map((b) => {
          if (b.id !== bookingId) return b;
          const items = b.items.map((item) => ({
            ...item,
            itemStatus: options?.itemStatus ?? item.itemStatus,
            confirmedQty: options?.confirmedQty ?? item.confirmedQty ?? item.requestedQty,
          }));
          return {
            ...b,
            status: nextStatus,
            items,
            merchantNote: options?.merchantNote ?? b.merchantNote,
            updatedAt: nowIso,
          };
        });

        // Auto-decrement pharmacy stock on CONFIRMED and sync patient medicine cabinet on COMPLETED
        let nextInventory = prev.inventory;
        if (nextStatus === 'CONFIRMED') {
          nextInventory = prev.inventory.map((invItem) => {
            const booked = target.items.find((i) => i.inventoryId === invItem.id);
            if (!booked) return invItem;
            const deduct = options?.confirmedQty ?? booked.requestedQty;
            const nextQty = Math.max(0, invItem.quantityAvailable - deduct);
            const nextStock: StockStatus =
              nextQty === 0 ? 'OUT_OF_STOCK' : nextQty <= 5 ? 'PARTIAL' : 'IN_STOCK';
            return {
              ...invItem,
              quantityAvailable: nextQty,
              stockStatus: nextStock,
              updatedAt: nowIso,
            };
          });
        }

        return {
          ...prev,
          bookings: updatedBookings,
          inventory: nextInventory,
        };
      });
      return ok;
    },
    []
  );

  const updateInventoryItem = useCallback(
    (itemId: string, patch: Partial<Pick<PharmacyInventoryItem, 'stockStatus' | 'quantityAvailable' | 'unitPrice'>>) => {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) => {
          if (item.id !== itemId) return item;
          const quantityAvailable =
            patch.quantityAvailable !== undefined ? Math.max(0, patch.quantityAvailable) : item.quantityAvailable;
          let stockStatus = patch.stockStatus ?? item.stockStatus;
          if (patch.stockStatus === undefined && patch.quantityAvailable !== undefined) {
            stockStatus = quantityAvailable === 0 ? 'OUT_OF_STOCK' : quantityAvailable <= 5 ? 'PARTIAL' : 'IN_STOCK';
          }
          return {
            ...item,
            ...patch,
            quantityAvailable,
            stockStatus,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    []
  );

  const addInventoryItem = useCallback(
    (item: Omit<PharmacyInventoryItem, 'id' | 'updatedAt'>) => {
      const next: PharmacyInventoryItem = {
        ...item,
        id: makeId('inv'),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        inventory: [next, ...prev.inventory],
      }));
    },
    []
  );

  const setActiveMerchantPharmacy = useCallback((pharmacyId: string) => {
    setState((prev) => ({ ...prev, activeMerchantPharmacyId: pharmacyId }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = buildSeedState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  return {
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
  };
}
