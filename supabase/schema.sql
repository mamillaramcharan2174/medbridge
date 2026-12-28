-- =============================================================================
-- MedBridge: Smart Medicine Reminder & Nearby Pharmacy Booking Platform
-- Target: PostgreSQL 15+ / Supabase
-- Follows Supabase Postgres best practices:
--   - bigint identity PKs (or uuid referencing auth.users for user accounts)
--   - text + CHECK constraints instead of rigid varchar(n) or brittle enums
--   - timestamptz everywhere, numeric(10,2) for money
--   - explicit indexes on all FK columns and hot filter paths
--   - Row Level Security (RLS) with (select auth.uid()) scalar caching
-- =============================================================================

-- 1. Profiles (extends Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'PATIENT'
    check (role in ('PATIENT', 'CAREGIVER', 'PHARMACY_MERCHANT', 'ADMIN')),
  full_name text not null,
  phone text,
  default_lat double precision,
  default_lng double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Medicines (patient medication cabinet + pill inventory)
create table if not exists public.medicines (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  generic_name text,
  dosage text not null,                -- e.g. '500 mg', '10 mg'
  form text not null default 'TABLET'
    check (form in ('TABLET', 'CAPSULE', 'SYRUP', 'INHALER', 'DROPS', 'INJECTION')),
  meal_timing text not null default 'AFTER_FOOD'
    check (meal_timing in ('BEFORE_FOOD', 'AFTER_FOOD', 'WITH_FOOD', 'ANYTIME')),
  remaining_qty integer not null default 0 check (remaining_qty >= 0),
  refill_threshold integer not null default 5 check (refill_threshold >= 0),
  pills_per_dose integer not null default 1 check (pills_per_dose >= 1),
  start_date date not null default current_date,
  end_date date,
  notes text,
  source text not null default 'MANUAL'
    check (source in ('MANUAL', 'ASSISTIVE_OCR')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint medicines_valid_date_range check (end_date is null or end_date >= start_date)
);

create index if not exists medicines_user_id_idx on public.medicines (user_id);
create index if not exists medicines_low_stock_idx on public.medicines (user_id, remaining_qty)
  where is_active = true;

-- 3. Reminder Schedules (1:N recurring times per medicine)
create table if not exists public.reminder_schedules (
  id bigint generated always as identity primary key,
  medicine_id bigint not null references public.medicines (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  time_of_day time not null,           -- local scheduled time e.g. '08:00:00'
  days_of_week smallint[] not null default array[0,1,2,3,4,5,6], -- 0=Sun..6=Sat
  timezone text not null default 'Asia/Kolkata',
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists reminder_schedules_medicine_id_idx on public.reminder_schedules (medicine_id);
create index if not exists reminder_schedules_user_id_idx on public.reminder_schedules (user_id);

-- 4. Dose Logs (adherence history + snooze queue)
create table if not exists public.dose_logs (
  id bigint generated always as identity primary key,
  schedule_id bigint references public.reminder_schedules (id) on delete set null,
  medicine_id bigint not null references public.medicines (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_for timestamptz not null,
  status text not null
    check (status in ('TAKEN', 'SNOOZED', 'SKIPPED', 'MISSED')),
  acted_at timestamptz not null default now(),
  snoozed_until timestamptz,
  skip_reason text,
  qty_deducted integer not null default 0 check (qty_deducted >= 0),
  created_at timestamptz not null default now(),
  unique (schedule_id, scheduled_for)
);

create index if not exists dose_logs_user_scheduled_idx on public.dose_logs (user_id, scheduled_for desc);
create index if not exists dose_logs_medicine_id_idx on public.dose_logs (medicine_id);

-- 5. Pharmacies (local partner storefronts)
create table if not exists public.pharmacies (
  id bigint generated always as identity primary key,
  owner_id uuid references public.profiles (id) on delete set null,
  name text not null,
  address text not null,
  phone text,
  lat double precision not null,
  lng double precision not null,
  is_open boolean not null default true,
  supports_delivery boolean not null default true,
  delivery_fee numeric(10,2) not null default 0.00 check (delivery_fee >= 0),
  avg_prep_mins integer not null default 15 check (avg_prep_mins >= 0),
  rating numeric(2,1) not null default 4.5 check (rating between 0 and 5),
  created_at timestamptz not null default now()
);

create index if not exists pharmacies_owner_id_idx on public.pharmacies (owner_id);
-- Note: For city-scale production, enable PostGIS and add a GIST index on geography(point).

-- 6. Pharmacy Inventory (per-pharmacy stock & pricing)
create table if not exists public.pharmacy_inventory (
  id bigint generated always as identity primary key,
  pharmacy_id bigint not null references public.pharmacies (id) on delete cascade,
  medicine_name text not null,
  generic_name text,
  dosage text not null,
  pack_size text not null default 'Strip of 10',
  stock_status text not null default 'IN_STOCK'
    check (stock_status in ('IN_STOCK', 'PARTIAL', 'OUT_OF_STOCK')),
  quantity_available integer not null default 0 check (quantity_available >= 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  requires_rx boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (pharmacy_id, medicine_name, dosage)
);

create index if not exists pharmacy_inventory_pharmacy_id_idx on public.pharmacy_inventory (pharmacy_id);
create index if not exists pharmacy_inventory_search_idx on public.pharmacy_inventory (lower(medicine_name), stock_status);

-- 7. Bookings / Reservations (strict lifecycle state machine)
create table if not exists public.bookings (
  id bigint generated always as identity primary key,
  booking_code text not null unique,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  pharmacy_id bigint not null references public.pharmacies (id) on delete restrict,
  fulfillment_type text not null default 'PICKUP'
    check (fulfillment_type in ('PICKUP', 'DELIVERY')),
  status text not null default 'PENDING'
    check (status in ('PENDING', 'CONFIRMED', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED')),
  total_price numeric(10,2) not null default 0.00 check (total_price >= 0),
  eta_mins integer,
  patient_note text,
  merchant_note text,
  prescription_ref text,               -- assistive reference / storage path only
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_patient_id_idx on public.bookings (patient_id, created_at desc);
create index if not exists bookings_pharmacy_status_idx on public.bookings (pharmacy_id, status, created_at desc);

create table if not exists public.booking_items (
  id bigint generated always as identity primary key,
  booking_id bigint not null references public.bookings (id) on delete cascade,
  inventory_id bigint references public.pharmacy_inventory (id) on delete set null,
  medicine_name text not null,
  dosage text not null,
  requested_qty integer not null check (requested_qty >= 1),
  confirmed_qty integer check (confirmed_qty is null or confirmed_qty >= 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  item_status text not null default 'PENDING'
    check (item_status in ('PENDING', 'IN_STOCK', 'PARTIAL', 'OUT_OF_STOCK'))
);

create index if not exists booking_items_booking_id_idx on public.booking_items (booking_id);
create index if not exists booking_items_inventory_id_idx on public.booking_items (inventory_id);

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.medicines enable row level security;
alter table public.reminder_schedules enable row level security;
alter table public.dose_logs enable row level security;
alter table public.pharmacies enable row level security;
alter table public.pharmacy_inventory enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;

-- Profiles: users read/insert/update only their own profile
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Medicines, Schedules, Dose Logs: private to the owning patient
create policy medicines_owner_all on public.medicines
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy reminder_schedules_owner_all on public.reminder_schedules
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy dose_logs_owner_all on public.dose_logs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Pharmacies & Inventory: public read for nearby discovery; write restricted to pharmacy owner
grant select on public.pharmacies, public.pharmacy_inventory to anon, authenticated;

create policy pharmacies_public_read on public.pharmacies
  for select to anon, authenticated using (true);
create policy pharmacies_owner_update on public.pharmacies
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy inventory_public_read on public.pharmacy_inventory
  for select to anon, authenticated using (true);
create policy inventory_owner_insert on public.pharmacy_inventory
  for insert to authenticated
  with check (
    exists (
      select 1 from public.pharmacies p
      where p.id = pharmacy_inventory.pharmacy_id
        and p.owner_id = (select auth.uid())
    )
  );
create policy inventory_owner_update on public.pharmacy_inventory
  for update to authenticated
  using (
    exists (
      select 1 from public.pharmacies p
      where p.id = pharmacy_inventory.pharmacy_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.pharmacies p
      where p.id = pharmacy_inventory.pharmacy_id
        and p.owner_id = (select auth.uid())
    )
  );
create policy inventory_owner_delete on public.pharmacy_inventory
  for delete to authenticated
  using (
    exists (
      select 1 from public.pharmacies p
      where p.id = pharmacy_inventory.pharmacy_id
        and p.owner_id = (select auth.uid())
    )
  );

-- Bookings: visible to the patient or the target pharmacy owner
create policy bookings_patient_or_merchant_select on public.bookings
  for select to authenticated
  using (
    patient_id = (select auth.uid())
    or exists (
      select 1 from public.pharmacies p
      where p.id = bookings.pharmacy_id
        and p.owner_id = (select auth.uid())
    )
  );

create policy bookings_patient_insert on public.bookings
  for insert to authenticated
  with check (patient_id = (select auth.uid()));

create policy bookings_patient_or_merchant_update on public.bookings
  for update to authenticated
  using (
    patient_id = (select auth.uid())
    or exists (
      select 1 from public.pharmacies p
      where p.id = bookings.pharmacy_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    patient_id = (select auth.uid())
    or exists (
      select 1 from public.pharmacies p
      where p.id = bookings.pharmacy_id
        and p.owner_id = (select auth.uid())
    )
  );

create policy booking_items_access on public.booking_items
  for all to authenticated
  using (
    exists (
      select 1 from public.bookings b
      left join public.pharmacies p on p.id = b.pharmacy_id
      where b.id = booking_items.booking_id
        and (b.patient_id = (select auth.uid()) or p.owner_id = (select auth.uid()))
    )
  )
  with check (
    exists (
      select 1 from public.bookings b
      left join public.pharmacies p on p.id = b.pharmacy_id
      where b.id = booking_items.booking_id
        and (b.patient_id = (select auth.uid()) or p.owner_id = (select auth.uid()))
    )
  );
