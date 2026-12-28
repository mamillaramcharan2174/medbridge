import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Search,
  ShieldAlert,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { DEFAULT_LOCATION_LABEL } from '../data/seed';
import { formatCurrency, searchAndRankPharmacies } from '../lib/geo';
import type { CreateBookingInput } from '../store/useMedBridgeStore';
import type {
  Coordinates,
  FulfillmentType,
  Pharmacy,
  PharmacyInventoryItem,
  RankedPharmacyResult,
} from '../types/medbridge';

interface PharmacyFinderProps {
  initialQuery: string;
  pharmacies: Pharmacy[];
  inventory: PharmacyInventoryItem[];
  userLocation: Coordinates;
  locationLabel: string;
  onUseGps: () => void;
  gpsLoading: boolean;
  onCreateBooking: (input: CreateBookingInput) => void;
}

const QUICK_SEARCHES = ['Metformin', 'Amlodipine', 'Pantoprazole', 'Atorvastatin', 'Vitamin D3'];

export function PharmacyFinder({
  initialQuery,
  pharmacies,
  inventory,
  userLocation,
  locationLabel,
  onUseGps,
  gpsLoading,
  onCreateBooking,
}: PharmacyFinderProps) {
  const [query, setQuery] = useState(initialQuery);
  const [quantity, setQuantity] = useState(2);
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>('PICKUP');
  const [sortBy, setSortBy] = useState<'BEST_MATCH' | 'DISTANCE' | 'PRICE'>('BEST_MATCH');
  const [selected, setSelected] = useState<RankedPharmacyResult | null>(null);
  const [patientNote, setPatientNote] = useState('');
  const [prescriptionRef, setPrescriptionRef] = useState('');

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  const ranked = useMemo(
    () =>
      searchAndRankPharmacies({
        query,
        quantity,
        fulfillmentType,
        userLocation,
        pharmacies,
        inventory,
        sortBy,
      }),
    [query, quantity, fulfillmentType, userLocation, pharmacies, inventory, sortBy]
  );

  // Project lat/lng onto a clean 300x200 SVG radar map centered on the user
  const mapPins = useMemo(() => {
    const span = 0.022;
    return ranked.map((r) => {
      const dx = (r.pharmacy.location.lng - userLocation.lng) / span;
      const dy = (userLocation.lat - r.pharmacy.location.lat) / span;
      const x = Math.max(24, Math.min(276, 150 + dx * 120));
      const y = Math.max(24, Math.min(176, 100 + dy * 75));
      return { r, x, y };
    });
  }, [ranked, userLocation]);

  const handleConfirmBooking = () => {
    if (!selected) return;
    onCreateBooking({
      pharmacyId: selected.pharmacy.id,
      inventoryItem: selected.matchedItem,
      quantity,
      fulfillmentType,
      etaMins: selected.etaMins,
      patientNote,
      prescriptionRef,
    });
    setSelected(null);
    setPatientNote('');
    setPrescriptionRef('');
  };

  return (
    <div className="space-y-5">
      {/* Search & Controls Bar */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medicine name or molecule (e.g. Metformin)..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 bg-white">
              <span>Packs</span>
              <input
                type="number"
                min={1}
                max={20}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-10 text-center font-bold text-slate-900 focus:outline-none"
              />
            </label>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFulfillmentType('PICKUP')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 cursor-pointer transition ${
                  fulfillmentType === 'PICKUP' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Store className="h-3.5 w-3.5" /> Pickup
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('DELIVERY')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 cursor-pointer transition ${
                  fulfillmentType === 'DELIVERY' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Truck className="h-3.5 w-3.5" /> Delivery
              </button>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="BEST_MATCH">Best Match</option>
              <option value="DISTANCE">Nearest First</option>
              <option value="PRICE">Lowest Price</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400">Quick:</span>
            {QUICK_SEARCHES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setQuery(item)}
                className={`rounded-full px-2.5 py-1 font-medium border transition cursor-pointer ${
                  query.toLowerCase() === item.toLowerCase()
                    ? 'border-teal-500 bg-teal-50 text-teal-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onUseGps}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1 text-teal-700 font-semibold hover:underline cursor-pointer disabled:opacity-50"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {gpsLoading ? 'Locating…' : locationLabel || DEFAULT_LOCATION_LABEL}
          </button>
        </div>
      </div>

      {/* Main Grid: Results + Live Proximity Map */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Ranked Pharmacy Cards */}
        <div className="lg:col-span-2 space-y-3">
          {!query.trim() ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Search className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Search for a medicine to see nearby availability
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Enter a medicine name or generic molecule above, or tap a quick filter to compare stock and prices.
              </p>
            </div>
          ) : ranked.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <MapPin className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No matching stock found for &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try switching to Store Pickup or searching by generic molecule name.
              </p>
            </div>
          ) : (
            ranked.map((r, idx) => {
              const { pharmacy, matchedItem, distanceKm, etaMins, estimatedTotal, isGenericAlternative } = r;
              const stockStyle =
                matchedItem.stockStatus === 'IN_STOCK'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : matchedItem.stockStatus === 'PARTIAL'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200';

              const stockLabel =
                matchedItem.stockStatus === 'IN_STOCK'
                  ? `In Stock (${matchedItem.quantityAvailable})`
                  : matchedItem.stockStatus === 'PARTIAL'
                  ? `Partial Stock (${matchedItem.quantityAvailable} left)`
                  : 'Out of Stock';

              const canBook = pharmacy.isOpen && matchedItem.stockStatus !== 'OUT_OF_STOCK';

              return (
                <div
                  key={`${pharmacy.id}-${matchedItem.id}`}
                  className={`rounded-2xl bg-white border p-4 shadow-sm transition ${
                    idx === 0 && canBook ? 'border-teal-300 ring-1 ring-teal-100' : 'border-slate-200/80'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{pharmacy.name}</h3>
                        {idx === 0 && canBook && (
                          <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                            Best Match
                          </span>
                        )}
                        {!pharmacy.isOpen && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Closed Now
                          </span>
                        )}
                        {isGenericAlternative && (
                          <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            Same Molecule Alternative
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500">{pharmacy.address}</p>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${stockStyle}`}>
                          {stockLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {distanceKm.toFixed(1)} km
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          ~{etaMins} min {fulfillmentType === 'DELIVERY' ? 'delivery' : 'pickup'}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {pharmacy.rating.toFixed(1)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600">
                        <span className="font-semibold">{matchedItem.medicineName}</span> {matchedItem.dosage} •{' '}
                        {matchedItem.packSize} • {formatCurrency(matchedItem.unitPrice)}/pack
                        {matchedItem.requiresRx && (
                          <span className="ml-1.5 text-[10px] font-semibold text-rose-600">Rx Required</span>
                        )}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-right">
                        <p className="text-lg font-bold text-slate-900">{formatCurrency(estimatedTotal)}</p>
                        <p className="text-[11px] text-slate-500">
                          {quantity} pack{quantity > 1 ? 's' : ''}
                          {fulfillmentType === 'DELIVERY' ? ` + ${formatCurrency(pharmacy.deliveryFee)} fee` : ' • free pickup'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canBook}
                        onClick={() => setSelected(r)}
                        className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                          canBook
                            ? 'bg-teal-600 text-white hover:bg-teal-700 cursor-pointer shadow-sm'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {canBook ? 'Reserve Now' : !pharmacy.isOpen ? 'Closed' : 'Unavailable'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Proximity Radar Map */}
        <aside className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Nearby Proximity Map</h3>
            <p className="text-[11px] text-slate-500 mb-3">
              Haversine distance plot — swap in Google Maps / Leaflet when API key is configured.
            </p>
            <svg viewBox="0 0 300 200" className="w-full rounded-xl bg-slate-50 border border-slate-200">
              {/* Concentric radius rings */}
              <circle cx="150" cy="100" r="35" fill="none" stroke="#cbd5e1" strokeDasharray="3 3" />
              <circle cx="150" cy="100" r="70" fill="none" stroke="#cbd5e1" strokeDasharray="3 3" />
              <circle cx="150" cy="100" r="105" fill="none" stroke="#e2e8f0" strokeDasharray="3 3" />
              <text x="155" y="68" fontSize="8" fill="#64748b">~0.7 km</text>
              <text x="155" y="34" fontSize="8" fill="#64748b">~1.5 km</text>

              {/* Pharmacy pins */}
              {mapPins.map(({ r, x, y }) => {
                const color =
                  !r.pharmacy.isOpen
                    ? '#94a3b8'
                    : r.matchedItem.stockStatus === 'IN_STOCK'
                    ? '#059669'
                    : r.matchedItem.stockStatus === 'PARTIAL'
                    ? '#d97706'
                    : '#e11d48';
                return (
                  <g
                    key={r.pharmacy.id}
                    className="cursor-pointer"
                    onClick={() => {
                      if (r.pharmacy.isOpen && r.matchedItem.stockStatus !== 'OUT_OF_STOCK') {
                        setSelected(r);
                      }
                    }}
                  >
                    <circle cx={x} cy={y} r="7" fill={color} opacity="0.2" />
                    <circle cx={x} cy={y} r="4.5" fill={color} stroke="#fff" strokeWidth="1.5" />
                    <text x={x + 7} y={y + 3} fontSize="8" fill="#0f172a" fontWeight="600">
                      {r.pharmacy.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}

              {/* User center pin */}
              <circle cx="150" cy="100" r="10" fill="#0d9488" opacity="0.2" />
              <circle cx="150" cy="100" r="5" fill="#0d9488" stroke="#fff" strokeWidth="2" />
            </svg>
            <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-600" /> You
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> In Stock
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Partial
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Out
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
            <p>
              Alternative molecule suggestions match active ingredient text only. Always confirm any substitution with a licensed pharmacist before use.
            </p>
          </div>
        </aside>
      </div>

      {/* Booking Confirmation Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Confirm Reservation</h3>
                <p className="text-xs text-slate-500">{selected.pharmacy.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Medicine</span>
                  <span className="font-semibold text-slate-900">
                    {selected.matchedItem.medicineName} {selected.matchedItem.dosage}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Quantity</span>
                  <span className="font-semibold text-slate-900">
                    {quantity} × {selected.matchedItem.packSize}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Fulfillment</span>
                  <span className="font-semibold text-slate-900">
                    {fulfillmentType === 'DELIVERY' ? 'Fast Local Delivery' : 'Store Pickup'} (~{selected.etaMins} min)
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-1.5 flex justify-between text-sm">
                  <span className="font-semibold text-slate-700">Estimated Total</span>
                  <span className="font-bold text-teal-700">{formatCurrency(selected.estimatedTotal)}</span>
                </div>
              </div>

              {selected.matchedItem.requiresRx && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prescription note / ref ID (optional for demo)
                  </label>
                  <input
                    value={prescriptionRef}
                    onChange={(e) => setPrescriptionRef(e.target.value)}
                    placeholder="e.g. RX-2026-IND-442 (shown at pickup)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Note to Pharmacist</label>
                <textarea
                  rows={2}
                  value={patientNote}
                  onChange={(e) => setPatientNote(e.target.value)}
                  placeholder="e.g. Picking up in 15 mins / call on arrival"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={handleConfirmBooking}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Send Reservation Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
