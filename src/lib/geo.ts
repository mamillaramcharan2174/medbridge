import type {
  Coordinates,
  FulfillmentType,
  Pharmacy,
  PharmacyInventoryItem,
  RankedPharmacyResult,
} from '../types/medbridge';

const EARTH_RADIUS_KM = 6371;

/** Computes great-circle distance in kilometers using the Haversine formula. */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Estimates pickup ready time or local bike delivery ETA in minutes. */
export function estimateEtaMins(
  pharmacy: Pharmacy,
  distanceKm: number,
  fulfillmentType: FulfillmentType
): number {
  if (fulfillmentType === 'PICKUP') return pharmacy.avgPrepMins;
  // Assume ~18 km/h average urban delivery speed + prep time
  const rideMins = Math.max(5, Math.round((distanceKm / 18) * 60));
  return pharmacy.avgPrepMins + rideMins;
}

/**
 * Ranks nearby pharmacies by:
 * 1) Open status & stock availability (IN_STOCK > PARTIAL > OUT_OF_STOCK)
 * 2) Distance / ETA
 * 3) Estimated total price (item price * qty + optional delivery fee)
 * Also surfaces generic-equivalent matches when searching by brand or molecule.
 */
export function searchAndRankPharmacies(params: {
  query: string;
  quantity: number;
  fulfillmentType: FulfillmentType;
  userLocation: Coordinates;
  pharmacies: Pharmacy[];
  inventory: PharmacyInventoryItem[];
  maxRadiusKm?: number;
  sortBy?: 'BEST_MATCH' | 'DISTANCE' | 'PRICE';
}): RankedPharmacyResult[] {
  const {
    query,
    quantity,
    fulfillmentType,
    userLocation,
    pharmacies,
    inventory,
    maxRadiusKm = 10,
    sortBy = 'BEST_MATCH',
  } = params;

  const q = query.trim().toLowerCase();
  if (!q) return [];

  const pharmacyMap = new Map(pharmacies.map((p) => [p.id, p]));
  const results: RankedPharmacyResult[] = [];

  for (const item of inventory) {
    const pharmacy = pharmacyMap.get(item.pharmacyId);
    if (!pharmacy) continue;
    if (fulfillmentType === 'DELIVERY' && !pharmacy.supportsDelivery) continue;

    const nameMatch = item.medicineName.toLowerCase().includes(q);
    const genericMatch = item.genericName.toLowerCase().includes(q);
    const fullMatch = `${item.medicineName} ${item.dosage}`.toLowerCase().includes(q);
    if (!nameMatch && !genericMatch && !fullMatch) continue;

    const distanceKm = haversineDistanceKm(userLocation, pharmacy.location);
    if (distanceKm > maxRadiusKm) continue;

    const etaMins = estimateEtaMins(pharmacy, distanceKm, fulfillmentType);
    const fee = fulfillmentType === 'DELIVERY' ? pharmacy.deliveryFee : 0;
    const estimatedTotal = item.unitPrice * Math.max(1, quantity) + fee;

    // Composite weighted score (higher is better)
    const stockScore =
      item.stockStatus === 'IN_STOCK' ? 60 : item.stockStatus === 'PARTIAL' ? 28 : 0;
    const openBonus = pharmacy.isOpen ? 25 : -40;
    const distanceScore = Math.max(0, 30 - distanceKm * 6);
    const priceScore = Math.max(0, 20 - estimatedTotal / 15);
    const ratingBonus = pharmacy.rating * 2;
    const sufficientQtyBonus = item.quantityAvailable >= quantity ? 10 : 0;

    const score =
      stockScore + openBonus + distanceScore + priceScore + ratingBonus + sufficientQtyBonus;

    results.push({
      pharmacy,
      distanceKm,
      etaMins,
      matchedItem: item,
      estimatedTotal,
      score,
      isGenericAlternative: !nameMatch && genericMatch,
    });
  }

  return results.sort((a, b) => {
    if (sortBy === 'DISTANCE') return a.distanceKm - b.distanceKm;
    if (sortBy === 'PRICE') return a.estimatedTotal - b.estimatedTotal;
    return b.score - a.score;
  });
}

export function requestBrowserLocation(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation not supported by this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60_000 }
    );
  });
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toFixed(0)}`;
}
