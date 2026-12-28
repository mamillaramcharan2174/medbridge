export type UserRole = 'PATIENT' | 'MERCHANT';

export type MedicineForm = 'TABLET' | 'CAPSULE' | 'SYRUP' | 'INHALER' | 'DROPS' | 'INJECTION';

export type MealTiming = 'BEFORE_FOOD' | 'AFTER_FOOD' | 'WITH_FOOD' | 'ANYTIME';

export type DoseStatus = 'TAKEN' | 'SNOOZED' | 'SKIPPED' | 'MISSED';

export type StockStatus = 'IN_STOCK' | 'PARTIAL' | 'OUT_OF_STOCK';

export type FulfillmentType = 'PICKUP' | 'DELIVERY';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'COMPLETED'
  | 'CANCELLED';

/** Allowed state transitions enforced by the booking service. */
export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['READY', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  dosage: string;
  form: MedicineForm;
  mealTiming: MealTiming;
  remainingQty: number;
  refillThreshold: number;
  pillsPerDose: number;
  startDate: string; // YYYY-MM-DD
  endDate?: string;  // YYYY-MM-DD
  notes?: string;
  source: 'MANUAL' | 'ASSISTIVE_OCR';
  isActive: boolean;
}

export interface ReminderSchedule {
  id: string;
  medicineId: string;
  timeOfDay: string;     // HH:mm (24h local)
  daysOfWeek: number[];  // 0=Sun..6=Sat
  isEnabled: boolean;
}

export interface DoseLog {
  id: string;
  scheduleId: string;
  medicineId: string;
  scheduledFor: string;  // ISO timestamp
  status: DoseStatus;
  actedAt: string;       // ISO timestamp
  snoozedUntil?: string; // ISO timestamp
  skipReason?: string;
  qtyDeducted: number;
}

export interface Pharmacy {
  id: string;
  name: string;
  address: string;
  phone: string;
  location: Coordinates;
  isOpen: boolean;
  supportsDelivery: boolean;
  deliveryFee: number;
  avgPrepMins: number;
  rating: number;
}

export interface PharmacyInventoryItem {
  id: string;
  pharmacyId: string;
  medicineName: string;
  genericName: string;
  dosage: string;
  packSize: string;
  stockStatus: StockStatus;
  quantityAvailable: number;
  unitPrice: number;
  requiresRx: boolean;
  updatedAt: string;
}

export interface BookingItem {
  inventoryId: string;
  medicineName: string;
  dosage: string;
  requestedQty: number;
  confirmedQty?: number;
  unitPrice: number;
  itemStatus: 'PENDING' | StockStatus;
}

export interface Booking {
  id: string;
  bookingCode: string;
  patientName: string;
  pharmacyId: string;
  pharmacyName: string;
  fulfillmentType: FulfillmentType;
  status: BookingStatus;
  items: BookingItem[];
  subtotal: number;
  deliveryFee: number;
  totalPrice: number;
  etaMins: number;
  patientNote?: string;
  merchantNote?: string;
  prescriptionRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RankedPharmacyResult {
  pharmacy: Pharmacy;
  distanceKm: number;
  etaMins: number;
  matchedItem: PharmacyInventoryItem;
  estimatedTotal: number;
  score: number;
  isGenericAlternative: boolean;
}

export interface DueDoseInstance {
  key: string; // `${scheduleId}_${YYYY-MM-DD}_${HH:mm}`
  schedule: ReminderSchedule;
  medicine: Medicine;
  scheduledAt: Date;
  state: 'DUE_NOW' | 'SNOOZED' | 'UPCOMING' | 'OVERDUE' | 'TAKEN' | 'SKIPPED';
  log?: DoseLog;
}

export interface MedBridgeState {
  medicines: Medicine[];
  schedules: ReminderSchedule[];
  doseLogs: DoseLog[];
  pharmacies: Pharmacy[];
  inventory: PharmacyInventoryItem[];
  bookings: Booking[];
  activeMerchantPharmacyId: string;
}
