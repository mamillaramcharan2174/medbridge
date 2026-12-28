import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Pharmacy, PharmacyInventoryItem, StockStatus } from '../types/medbridge';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!)
  : null;

interface DbPharmacyRow {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  lat: number;
  lng: number;
  is_open: boolean;
  supports_delivery: boolean;
  delivery_fee: number;
  avg_prep_mins: number;
  rating: number;
}

interface DbInventoryRow {
  id: number;
  pharmacy_id: number;
  medicine_name: string;
  generic_name: string | null;
  dosage: string;
  pack_size: string;
  stock_status: StockStatus;
  quantity_available: number;
  unit_price: number;
  requires_rx: boolean;
  updated_at: string;
}

/**
 * Fetches publicly readable pharmacies and live inventory from Supabase.
 * Private patient tables (medicines, dose_logs, bookings) remain gated behind
 * Supabase Auth + Row Level Security (RLS).
 */
export async function fetchPublicPharmacyCatalog(): Promise<{
  pharmacies: Pharmacy[];
  inventory: PharmacyInventoryItem[];
} | null> {
  if (!supabase) return null;

  const [phRes, invRes] = await Promise.all([
    supabase.from('pharmacies').select('*').order('id', { ascending: true }),
    supabase.from('pharmacy_inventory').select('*').order('id', { ascending: true }),
  ]);

  if (phRes.error || invRes.error || !phRes.data || phRes.data.length === 0) {
    return null;
  }

  const pharmacies: Pharmacy[] = (phRes.data as DbPharmacyRow[]).map((row) => ({
    id: `sb-ph-${row.id}`,
    name: row.name,
    address: row.address,
    phone: row.phone ?? '',
    location: { lat: Number(row.lat), lng: Number(row.lng) },
    isOpen: row.is_open,
    supportsDelivery: row.supports_delivery,
    deliveryFee: Number(row.delivery_fee),
    avgPrepMins: row.avg_prep_mins,
    rating: Number(row.rating),
  }));

  const inventory: PharmacyInventoryItem[] = (invRes.data as DbInventoryRow[]).map((row) => ({
    id: `sb-inv-${row.id}`,
    pharmacyId: `sb-ph-${row.pharmacy_id}`,
    medicineName: row.medicine_name,
    genericName: row.generic_name ?? row.medicine_name,
    dosage: row.dosage,
    packSize: row.pack_size,
    stockStatus: row.stock_status,
    quantityAvailable: row.quantity_available,
    unitPrice: Number(row.unit_price),
    requiresRx: row.requires_rx,
    updatedAt: row.updated_at,
  }));

  return { pharmacies, inventory };
}
