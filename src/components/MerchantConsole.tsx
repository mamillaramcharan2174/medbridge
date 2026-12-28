import { useState } from 'react';
import {
  CheckCircle2,
  PackageCheck,
  Plus,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { formatCurrency } from '../lib/geo';
import type {
  Booking,
  BookingStatus,
  Pharmacy,
  PharmacyInventoryItem,
  StockStatus,
} from '../types/medbridge';

interface MerchantConsoleProps {
  pharmacies: Pharmacy[];
  activePharmacyId: string;
  onSelectPharmacy: (id: string) => void;
  bookings: Booking[];
  inventory: PharmacyInventoryItem[];
  onUpdateBookingStatus: (
    bookingId: string,
    nextStatus: BookingStatus,
    options?: { itemStatus?: StockStatus; confirmedQty?: number; merchantNote?: string }
  ) => void;
  onUpdateInventory: (
    itemId: string,
    patch: Partial<Pick<PharmacyInventoryItem, 'stockStatus' | 'quantityAvailable' | 'unitPrice'>>
  ) => void;
  onAddInventoryItem: (item: Omit<PharmacyInventoryItem, 'id' | 'updatedAt'>) => void;
}

const STATUS_BADGE: Record<BookingStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  CONFIRMED: 'bg-sky-100 text-sky-800',
  READY: 'bg-emerald-100 text-emerald-800',
  OUT_FOR_DELIVERY: 'bg-indigo-100 text-indigo-800',
  COMPLETED: 'bg-slate-200 text-slate-700',
  CANCELLED: 'bg-rose-100 text-rose-700',
};

export function MerchantConsole({
  pharmacies,
  activePharmacyId,
  onSelectPharmacy,
  bookings,
  inventory,
  onUpdateBookingStatus,
  onUpdateInventory,
  onAddInventoryItem,
}: MerchantConsoleProps) {
  const [merchantNotes, setMerchantNotes] = useState<Record<string, string>>({});
  const [newMedName, setNewMedName] = useState('');
  const [newDosage, setNewDosage] = useState('500 mg');
  const [newQty, setNewQty] = useState(20);
  const [newPrice, setNewPrice] = useState(45);

  const activePharmacy = pharmacies.find((p) => p.id === activePharmacyId) ?? pharmacies[0];
  const myBookings = bookings.filter((b) => b.pharmacyId === activePharmacy.id);
  const myInventory = inventory.filter((i) => i.pharmacyId === activePharmacy.id);

  const pendingCount = myBookings.filter((b) => b.status === 'PENDING').length;

  const handleQuickAddInventory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedName.trim()) return;
    onAddInventoryItem({
      pharmacyId: activePharmacy.id,
      medicineName: newMedName.trim(),
      genericName: newMedName.trim(),
      dosage: newDosage.trim() || '1 unit',
      packSize: 'Strip of 10',
      stockStatus: newQty === 0 ? 'OUT_OF_STOCK' : newQty <= 5 ? 'PARTIAL' : 'IN_STOCK',
      quantityAvailable: Math.max(0, newQty),
      unitPrice: Math.max(1, newPrice),
      requiresRx: false,
    });
    setNewMedName('');
  };

  return (
    <div className="space-y-6">
      {/* Partner Store Header */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{activePharmacy.name}</h2>
            <p className="text-xs text-slate-500">
              {activePharmacy.address} • {pendingCount} pending reservation{pendingCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <select
          value={activePharmacy.id}
          onChange={(e) => onSelectPharmacy(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          {pharmacies.map((p) => (
            <option key={p.id} value={p.id}>
              Switch Store: {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Incoming Reservations */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Incoming Reservations &amp; Fulfillment Queue</h3>
        {myBookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No bookings for this store yet. Place a reservation in the Patient view to see it arrive live!
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {myBookings.map((bk) => {
              const note = merchantNotes[bk.id] ?? bk.merchantNote ?? '';
              return (
                <div key={bk.id} className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{bk.bookingCode}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[bk.status]}`}>
                          {bk.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Patient: <span className="font-semibold text-slate-700">{bk.patientName}</span> •{' '}
                        {bk.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup'} (~{bk.etaMins} min)
                      </p>
                    </div>
                    <span className="text-base font-bold text-slate-900">{formatCurrency(bk.totalPrice)}</span>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs space-y-1">
                    {bk.items.map((item) => (
                      <div key={item.inventoryId} className="flex items-center justify-between">
                        <span className="font-medium text-slate-800">
                          {item.medicineName} {item.dosage} × {item.requestedQty}
                        </span>
                        <span className="text-slate-500">{item.itemStatus.replace(/_/g, ' ')}</span>
                      </div>
                    ))}
                    {bk.patientNote && (
                      <p className="pt-1 border-t border-slate-200 text-slate-600">
                        Note: &ldquo;{bk.patientNote}&rdquo;
                      </p>
                    )}
                    {bk.prescriptionRef && (
                      <p className="text-indigo-700 font-medium">Rx Ref: {bk.prescriptionRef}</p>
                    )}
                  </div>

                  {bk.status !== 'COMPLETED' && bk.status !== 'CANCELLED' && (
                    <input
                      value={note}
                      onChange={(e) => setMerchantNotes((prev) => ({ ...prev, [bk.id]: e.target.value }))}
                      placeholder="Optional note (e.g. '2 strips ready at counter B')"
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-400 focus:outline-none"
                    />
                  )}

                  {/* Lifecycle Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {bk.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingStatus(bk.id, 'CONFIRMED', {
                              itemStatus: 'IN_STOCK',
                              merchantNote: note || 'In stock and reserved for you.',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Confirm In Stock
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingStatus(bk.id, 'CONFIRMED', {
                              itemStatus: 'PARTIAL',
                              confirmedQty: 1,
                              merchantNote: note || 'Partial stock — 1 pack reserved.',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                        >
                          Partial Stock (1 pack)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookingStatus(bk.id, 'CANCELLED', {
                              itemStatus: 'OUT_OF_STOCK',
                              merchantNote: note || 'Out of stock right now.',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Out of Stock
                        </button>
                      </>
                    )}

                    {bk.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBookingStatus(
                            bk.id,
                            bk.fulfillmentType === 'DELIVERY' ? 'OUT_FOR_DELIVERY' : 'READY',
                            { merchantNote: note || undefined }
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        {bk.fulfillmentType === 'DELIVERY' ? (
                          <>
                            <Truck className="h-3.5 w-3.5" /> Mark Out for Delivery
                          </>
                        ) : (
                          <>
                            <PackageCheck className="h-3.5 w-3.5" /> Mark Ready for Pickup
                          </>
                        )}
                      </button>
                    )}

                    {(bk.status === 'READY' || bk.status === 'OUT_FOR_DELIVERY') && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBookingStatus(bk.id, 'COMPLETED', {
                            merchantNote: note || 'Handed over — thank you!',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete Handover
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Fast Inventory Editor */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Quick Local Inventory Manager</h3>
            <p className="text-xs text-slate-500">Updates reflect immediately in the patient nearby search.</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Medicine</th>
                <th className="py-2 px-3 font-semibold">Pack</th>
                <th className="py-2 px-3 font-semibold">Status</th>
                <th className="py-2 px-3 font-semibold">Qty</th>
                <th className="py-2 pl-3 font-semibold">Price (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myInventory.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">
                    {item.medicineName} <span className="font-normal text-slate-500">{item.dosage}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-500">{item.packSize}</td>
                  <td className="py-2.5 px-3">
                    <select
                      value={item.stockStatus}
                      onChange={(e) =>
                        onUpdateInventory(item.id, {
                          stockStatus: e.target.value as StockStatus,
                          quantityAvailable: e.target.value === 'OUT_OF_STOCK' ? 0 : Math.max(1, item.quantityAvailable),
                        })
                      }
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                        item.stockStatus === 'IN_STOCK'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : item.stockStatus === 'PARTIAL'
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      <option value="IN_STOCK">In Stock</option>
                      <option value="PARTIAL">Partial</option>
                      <option value="OUT_OF_STOCK">Out of Stock</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      min={0}
                      value={item.quantityAvailable}
                      onChange={(e) =>
                        onUpdateInventory(item.id, { quantityAvailable: Number(e.target.value) || 0 })
                      }
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="py-2.5 pl-3">
                    <input
                      type="number"
                      min={1}
                      value={item.unitPrice}
                      onChange={(e) =>
                        onUpdateInventory(item.id, { unitPrice: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Inventory Row */}
        <form onSubmit={handleQuickAddInventory} className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 items-center">
          <input
            value={newMedName}
            onChange={(e) => setNewMedName(e.target.value)}
            placeholder="Add medicine name…"
            className="flex-1 min-w-[160px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          <input
            value={newDosage}
            onChange={(e) => setNewDosage(e.target.value)}
            placeholder="Dosage"
            className="w-24 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          <input
            type="number"
            min={0}
            value={newQty}
            onChange={(e) => setNewQty(Number(e.target.value))}
            placeholder="Qty"
            className="w-20 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          <input
            type="number"
            min={1}
            value={newPrice}
            onChange={(e) => setNewPrice(Number(e.target.value))}
            placeholder="₹"
            className="w-20 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </button>
        </form>
      </section>
    </div>
  );
}
