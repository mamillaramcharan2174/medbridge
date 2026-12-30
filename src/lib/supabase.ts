import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Pharmacy, PharmacyInventoryItem, StockStatus } from '../types/medbridge';

export type ProfileRole = 'PATIENT' | 'CAREGIVER' | 'PHARMACY_MERCHANT';

export interface UserProfile {
  id: string;
  role: ProfileRole;
  fullName: string;
  phone?: string;
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!)
  : null;

/**
 * Fetches or initializes the signed-in user's row in public.profiles.
 * Safe to call after sign-in / session restore (RLS enforces id = auth.uid()).
 */
export async function fetchOrCreateUserProfile(
  user: User,
  fallback?: { fullName?: string; role?: ProfileRole }
): Promise<UserProfile> {
  const defaultName =
    fallback?.fullName?.trim() ||
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    (user.user_metadata?.name as string | undefined)?.trim() ||
    user.email?.split('@')[0] ||
    'MedBridge User';
  const defaultRole: ProfileRole =
    fallback?.role ??
    (user.user_metadata?.requested_role === 'PHARMACY_MERCHANT'
      ? 'PHARMACY_MERCHANT'
      : user.user_metadata?.requested_role === 'CAREGIVER'
      ? 'CAREGIVER'
      : 'PATIENT');

  if (!supabase) {
    return { id: user.id, role: defaultRole, fullName: defaultName };
  }

  const { data: existing } = await supabase
    .from('profiles')
    .select('id, role, full_name, phone')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) {
    return {
      id: existing.id,
      role: (existing.role as ProfileRole) || 'PATIENT',
      fullName: existing.full_name || defaultName,
      phone: existing.phone ?? undefined,
    };
  }

  const { data: inserted } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      role: defaultRole,
      full_name: defaultName,
    })
    .select('id, role, full_name, phone')
    .maybeSingle();

  return {
    id: inserted?.id ?? user.id,
    role: (inserted?.role as ProfileRole) || defaultRole,
    fullName: inserted?.full_name ?? defaultName,
    phone: inserted?.phone ?? undefined,
  };
}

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
