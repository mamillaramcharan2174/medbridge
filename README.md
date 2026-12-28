# MedBridge

**Smart Medicine Reminder & Nearby Pharmacy Booking Platform** — a hackathon MVP bridging medication adherence with instant local pharmacy fulfillment.

## Features

### Patient / Caregiver View
- **Medicine Schedules & Reminders:** Add medicines manually or via **Prescription Note** assistive parsing (with explicit non-medical-advice disclaimer).
- **Live Alarm & Dose Logging:** 15-second reminder ticker with gentle chime, *Test Alarm* trigger, and *Taken* / *Snooze (+15m)* / *Skip* actions.
- **Adherence & Low-Stock Alerts:** 7-day consistency chart, daily streak calculation, automatic pill decrement, and low-stock refill banners.
- **Nearby Pharmacy Discovery & Booking:** Browser Geolocation with graceful Indiranagar demo fallback, **Haversine** distance ranking (stock, open status, price, ETA), generic-molecule alternatives, interactive proximity radar map, and instant **Pickup / Delivery** reservations.

### Pharmacy Partner (Merchant) View
- **Live Reservation Queue:** Incoming requests sync across tabs via `localStorage` storage events.
- **Strict Booking Lifecycle:** `PENDING` → `CONFIRMED` → `READY` / `OUT_FOR_DELIVERY` → `COMPLETED` / `CANCELLED`, with *In Stock*, *Partial Stock*, and *Out of Stock* handling.
- **Quick Inventory Manager:** Update stock status, quantities, prices, and add new items reflected immediately in patient search.

## Tech Stack
- **Frontend:** React 18, Vite 6, TypeScript (strict), Tailwind CSS v4, `lucide-react`
- **State (Demo):** `localStorage` persisted store with cross-tab sync + realistic seeded dataset (5 medicines, 6 nearby pharmacies, 7-day logs)
- **Database Schema (Production Ready):** PostgreSQL / Supabase migration with RLS and FK indexes in [`supabase/schema.sql`](./supabase/schema.sql)

## Quick Start

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd` instead of `npm`.)*

## Safety Disclaimer
MedBridge is a hackathon MVP for medication adherence and pharmacy reservation workflows. Assistive prescription note parsing and generic-name matching are **not medical advice** — always confirm medications, dosages, and substitutions with a doctor or licensed pharmacist.
