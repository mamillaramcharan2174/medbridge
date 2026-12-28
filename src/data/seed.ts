import type {
  Booking,
  Coordinates,
  DoseLog,
  MedBridgeState,
  Medicine,
  Pharmacy,
  PharmacyInventoryItem,
  ReminderSchedule,
} from '../types/medbridge';

/** Default fallback location: Indiranagar, Bengaluru (used when Geolocation is denied/unavailable). */
export const DEFAULT_USER_LOCATION: Coordinates = {
  lat: 12.9716,
  lng: 77.6412,
};

export const DEFAULT_LOCATION_LABEL = 'Indiranagar, Bengaluru (Demo Fallback)';

function daysAgoDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function isoAtDaysAgo(daysAgo: number, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

function currentHourPlus(offsetMins: number): string {
  const d = new Date(Date.now() + offsetMins * 60_000);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function buildSeedState(): MedBridgeState {
  const nowIso = new Date().toISOString();

  const medicines: Medicine[] = [
    {
      id: 'med-metformin',
      name: 'Metformin',
      genericName: 'Metformin Hydrochloride',
      dosage: '500 mg',
      form: 'TABLET',
      mealTiming: 'AFTER_FOOD',
      remainingQty: 3,
      refillThreshold: 6,
      pillsPerDose: 1,
      startDate: daysAgoDate(60),
      notes: 'Take with a full glass of water after meal.',
      source: 'MANUAL',
      isActive: true,
    },
    {
      id: 'med-amlodipine',
      name: 'Amlodipine',
      genericName: 'Amlodipine Besylate',
      dosage: '5 mg',
      form: 'TABLET',
      mealTiming: 'ANYTIME',
      remainingQty: 4,
      refillThreshold: 5,
      pillsPerDose: 1,
      startDate: daysAgoDate(90),
      notes: 'Blood pressure maintenance — try to take at the same hour daily.',
      source: 'MANUAL',
      isActive: true,
    },
    {
      id: 'med-pantoprazole',
      name: 'Pantoprazole',
      genericName: 'Pantoprazole Sodium',
      dosage: '40 mg',
      form: 'TABLET',
      mealTiming: 'BEFORE_FOOD',
      remainingQty: 12,
      refillThreshold: 5,
      pillsPerDose: 1,
      startDate: daysAgoDate(20),
      notes: 'Take 30 minutes before breakfast.',
      source: 'ASSISTIVE_OCR',
      isActive: true,
    },
    {
      id: 'med-atorvastatin',
      name: 'Atorvastatin',
      genericName: 'Atorvastatin Calcium',
      dosage: '10 mg',
      form: 'TABLET',
      mealTiming: 'AFTER_FOOD',
      remainingQty: 16,
      refillThreshold: 5,
      pillsPerDose: 1,
      startDate: daysAgoDate(45),
      notes: 'Best taken in the evening after dinner.',
      source: 'MANUAL',
      isActive: true,
    },
    {
      id: 'med-vitd3',
      name: 'Vitamin D3',
      genericName: 'Cholecalciferol',
      dosage: '60000 IU',
      form: 'CAPSULE',
      mealTiming: 'WITH_FOOD',
      remainingQty: 4,
      refillThreshold: 2,
      pillsPerDose: 1,
      startDate: daysAgoDate(30),
      notes: 'Weekly supplement — take with a meal containing healthy fats.',
      source: 'MANUAL',
      isActive: true,
    },
  ];

  // Put Metformin close to "now" so the live demo always feels active immediately
  const demoDueTime = currentHourPlus(-5);

  const schedules: ReminderSchedule[] = [
    { id: 'sch-panto-am', medicineId: 'med-pantoprazole', timeOfDay: '07:30', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], isEnabled: true },
    { id: 'sch-met-am', medicineId: 'med-metformin', timeOfDay: demoDueTime, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], isEnabled: true },
    { id: 'sch-met-pm', medicineId: 'med-metformin', timeOfDay: '20:30', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], isEnabled: true },
    { id: 'sch-amlo-am', medicineId: 'med-amlodipine', timeOfDay: '09:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], isEnabled: true },
    { id: 'sch-atorva-pm', medicineId: 'med-atorvastatin', timeOfDay: '21:15', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], isEnabled: true },
    { id: 'sch-vitd-sun', medicineId: 'med-vitd3', timeOfDay: '13:00', daysOfWeek: [0], isEnabled: true },
  ];

  // Generate 7 days of realistic adherence logs (high streak with 1 skipped dose 5 days ago)
  const doseLogs: DoseLog[] = [];
  for (let d = 1; d <= 7; d++) {
    doseLogs.push({
      id: `log-panto-${d}`,
      scheduleId: 'sch-panto-am',
      medicineId: 'med-pantoprazole',
      scheduledFor: isoAtDaysAgo(d, '07:30'),
      status: 'TAKEN',
      actedAt: isoAtDaysAgo(d, '07:34'),
      qtyDeducted: 1,
    });
    doseLogs.push({
      id: `log-met-am-${d}`,
      scheduleId: 'sch-met-am',
      medicineId: 'med-metformin',
      scheduledFor: isoAtDaysAgo(d, '08:30'),
      status: d === 5 ? 'SKIPPED' : 'TAKEN',
      actedAt: isoAtDaysAgo(d, '08:40'),
      skipReason: d === 5 ? 'Ran out briefly before refill' : undefined,
      qtyDeducted: d === 5 ? 0 : 1,
    });
    doseLogs.push({
      id: `log-amlo-${d}`,
      scheduleId: 'sch-amlo-am',
      medicineId: 'med-amlodipine',
      scheduledFor: isoAtDaysAgo(d, '09:00'),
      status: 'TAKEN',
      actedAt: isoAtDaysAgo(d, '09:06'),
      qtyDeducted: 1,
    });
    doseLogs.push({
      id: `log-atorva-${d}`,
      scheduleId: 'sch-atorva-pm',
      medicineId: 'med-atorvastatin',
      scheduledFor: isoAtDaysAgo(d, '21:15'),
      status: 'TAKEN',
      actedAt: isoAtDaysAgo(d, '21:20'),
      qtyDeducted: 1,
    });
  }

  const pharmacies: Pharmacy[] = [
    {
      id: 'ph-wellness',
      name: 'Wellness Corner Pharmacy',
      address: '100 Feet Road, 12th Main, Indiranagar',
      phone: '+91 80 4123 8801',
      location: { lat: 12.9739, lng: 77.6406 },
      isOpen: true,
      supportsDelivery: true,
      deliveryFee: 25,
      avgPrepMins: 10,
      rating: 4.8,
    },
    {
      id: 'ph-medplus',
      name: 'CareFirst Meds & Surgicals',
      address: 'CMH Road, Near Metro Gate B',
      phone: '+91 80 4156 2219',
      location: { lat: 12.9781, lng: 77.6458 },
      isOpen: true,
      supportsDelivery: true,
      deliveryFee: 20,
      avgPrepMins: 12,
      rating: 4.6,
    },
    {
      id: 'ph-apollo-lite',
      name: 'GreenLeaf 24x7 Chemist',
      address: 'HAL 2nd Stage, 6th Cross',
      phone: '+91 80 4199 0042',
      location: { lat: 12.9668, lng: 77.6484 },
      isOpen: true,
      supportsDelivery: true,
      deliveryFee: 35,
      avgPrepMins: 8,
      rating: 4.7,
    },
    {
      id: 'ph-jan-aushadhi',
      name: 'City Generics & Wellness Hub',
      address: 'Domlur Layout, 2nd Main Rd',
      phone: '+91 80 4110 7320',
      location: { lat: 12.9612, lng: 77.6382 },
      isOpen: true,
      supportsDelivery: false,
      deliveryFee: 0,
      avgPrepMins: 15,
      rating: 4.4,
    },
    {
      id: 'ph-sanjeevani',
      name: 'Sanjeevani Family Pharmacy',
      address: 'Ulsoor Lake Road, East Gate',
      phone: '+91 80 4180 5511',
      location: { lat: 12.9799, lng: 77.6245 },
      isOpen: true,
      supportsDelivery: true,
      deliveryFee: 40,
      avgPrepMins: 18,
      rating: 4.5,
    },
    {
      id: 'ph-prime-rx',
      name: 'PrimeRx Express Dispensary',
      address: 'Thippasandra Main Rd',
      phone: '+91 80 4172 9088',
      location: { lat: 12.9722, lng: 77.6561 },
      isOpen: false,
      supportsDelivery: true,
      deliveryFee: 30,
      avgPrepMins: 14,
      rating: 4.3,
    },
  ];

  const inv = (
    id: string,
    pharmacyId: string,
    medicineName: string,
    genericName: string,
    dosage: string,
    packSize: string,
    stockStatus: PharmacyInventoryItem['stockStatus'],
    quantityAvailable: number,
    unitPrice: number,
    requiresRx: boolean
  ): PharmacyInventoryItem => ({
    id,
    pharmacyId,
    medicineName,
    genericName,
    dosage,
    packSize,
    stockStatus,
    quantityAvailable,
    unitPrice,
    requiresRx,
    updatedAt: nowIso,
  });

  const inventory: PharmacyInventoryItem[] = [
    // Wellness Corner Pharmacy (Partner Demo View)
    inv('inv-1', 'ph-wellness', 'Metformin', 'Metformin Hydrochloride', '500 mg', 'Strip of 15', 'IN_STOCK', 42, 34, true),
    inv('inv-2', 'ph-wellness', 'Amlodipine', 'Amlodipine Besylate', '5 mg', 'Strip of 15', 'IN_STOCK', 28, 48, true),
    inv('inv-3', 'ph-wellness', 'Pantoprazole', 'Pantoprazole Sodium', '40 mg', 'Strip of 10', 'IN_STOCK', 19, 86, true),
    inv('inv-4', 'ph-wellness', 'Atorvastatin', 'Atorvastatin Calcium', '10 mg', 'Strip of 15', 'PARTIAL', 4, 112, true),
    inv('inv-5', 'ph-wellness', 'Vitamin D3', 'Cholecalciferol', '60000 IU', 'Strip of 4', 'IN_STOCK', 16, 128, false),
    inv('inv-6', 'ph-wellness', 'Paracetamol', 'Acetaminophen', '650 mg', 'Strip of 15', 'IN_STOCK', 85, 32, false),

    // CareFirst Meds
    inv('inv-7', 'ph-medplus', 'Metformin', 'Metformin Hydrochloride', '500 mg', 'Strip of 15', 'IN_STOCK', 30, 31, true),
    inv('inv-8', 'ph-medplus', 'Amlodipine', 'Amlodipine Besylate', '5 mg', 'Strip of 15', 'PARTIAL', 2, 46, true),
    inv('inv-9', 'ph-medplus', 'Pantoprazole', 'Pantoprazole Sodium', '40 mg', 'Strip of 10', 'IN_STOCK', 24, 82, true),
    inv('inv-10', 'ph-medplus', 'Atorvastatin', 'Atorvastatin Calcium', '10 mg', 'Strip of 15', 'IN_STOCK', 22, 108, true),
    inv('inv-11', 'ph-medplus', 'Paracetamol', 'Acetaminophen', '650 mg', 'Strip of 15', 'IN_STOCK', 60, 30, false),

    // GreenLeaf 24x7
    inv('inv-12', 'ph-apollo-lite', 'Metformin', 'Metformin Hydrochloride', '500 mg', 'Strip of 15', 'PARTIAL', 2, 36, true),
    inv('inv-13', 'ph-apollo-lite', 'Amlodipine', 'Amlodipine Besylate', '5 mg', 'Strip of 15', 'IN_STOCK', 35, 52, true),
    inv('inv-14', 'ph-apollo-lite', 'Atorvastatin', 'Atorvastatin Calcium', '10 mg', 'Strip of 15', 'IN_STOCK', 18, 118, true),
    inv('inv-15', 'ph-apollo-lite', 'Vitamin D3', 'Cholecalciferol', '60000 IU', 'Strip of 4', 'IN_STOCK', 12, 132, false),

    // City Generics (lowest price, pickup only)
    inv('inv-16', 'ph-jan-aushadhi', 'Metformin', 'Metformin Hydrochloride', '500 mg', 'Strip of 15', 'IN_STOCK', 60, 18, true),
    inv('inv-17', 'ph-jan-aushadhi', 'Amlodipine', 'Amlodipine Besylate', '5 mg', 'Strip of 15', 'OUT_OF_STOCK', 0, 22, true),
    inv('inv-18', 'ph-jan-aushadhi', 'Pantoprazole', 'Pantoprazole Sodium', '40 mg', 'Strip of 10', 'IN_STOCK', 40, 38, true),
    inv('inv-19', 'ph-jan-aushadhi', 'Atorvastatin', 'Atorvastatin Calcium', '10 mg', 'Strip of 15', 'IN_STOCK', 55, 45, true),

    // Sanjeevani Family Pharmacy
    inv('inv-20', 'ph-sanjeevani', 'Metformin', 'Metformin Hydrochloride', '500 mg', 'Strip of 15', 'OUT_OF_STOCK', 0, 33, true),
    inv('inv-21', 'ph-sanjeevani', 'Amlodipine', 'Amlodipine Besylate', '5 mg', 'Strip of 15', 'IN_STOCK', 15, 49, true),
    inv('inv-22', 'ph-sanjeevani', 'Glycomet-GP (Generic Alt)', 'Metformin Hydrochloride', '500 mg', 'Strip of 15', 'IN_STOCK', 20, 39, true),
    inv('inv-23', 'ph-sanjeevani', 'Vitamin D3', 'Cholecalciferol', '60000 IU', 'Strip of 4', 'PARTIAL', 1, 125, false),

    // PrimeRx (closed right now — tests open/closed ranking!)
    inv('inv-24', 'ph-prime-rx', 'Metformin', 'Metformin Hydrochloride', '500 mg', 'Strip of 15', 'IN_STOCK', 50, 29, true),
    inv('inv-25', 'ph-prime-rx', 'Amlodipine', 'Amlodipine Besylate', '5 mg', 'Strip of 15', 'IN_STOCK', 40, 44, true),
  ];

  const bookings: Booking[] = [
    {
      id: 'bk-seed-1',
      bookingCode: 'MB-4821',
      patientName: 'Rohan Kulkarni',
      pharmacyId: 'ph-wellness',
      pharmacyName: 'Wellness Corner Pharmacy',
      fulfillmentType: 'PICKUP',
      status: 'PENDING',
      items: [
        {
          inventoryId: 'inv-3',
          medicineName: 'Pantoprazole',
          dosage: '40 mg',
          requestedQty: 2,
          unitPrice: 86,
          itemStatus: 'PENDING',
        },
      ],
      subtotal: 172,
      deliveryFee: 0,
      totalPrice: 172,
      etaMins: 10,
      patientNote: 'Will pick up around 5:30 PM on the way home.',
      createdAt: new Date(Date.now() - 8 * 60_000).toISOString(),
      updatedAt: new Date(Date.now() - 8 * 60_000).toISOString(),
    },
  ];

  return {
    medicines,
    schedules,
    doseLogs,
    pharmacies,
    inventory,
    bookings,
    activeMerchantPharmacyId: 'ph-wellness',
  };
}
