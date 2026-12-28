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

export function buildSeedState(): MedBridgeState {
  const nowIso = new Date().toISOString();

  // Start with no pre-populated patient medicines, schedules, or logs.
  const medicines: Medicine[] = [];
  const schedules: ReminderSchedule[] = [];
  const doseLogs: DoseLog[] = [];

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

  const bookings: Booking[] = [];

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
