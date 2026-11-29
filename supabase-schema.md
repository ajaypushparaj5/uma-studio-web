# Uma Studio Munnar — Supabase Database Schema

Copy and paste the SQL blocks below into your **Supabase Dashboard → SQL Editor** and click **Run**.

> Follows Supabase & PostgreSQL best practices: `bigint identity` primary keys, `timestamptz`, `numeric(10,2)` for currency, partial indexes for active bookings, strict least-privilege grants, and Row Level Security (RLS) separating anonymous enquiry submissions from authenticated studio admin access.

---

## Step 1: Create Types, Tables, Indexes & RLS Policies

```sql
-- ============================================================
-- Uma Studio Munnar — Database Schema
-- Paste & run in Supabase SQL Editor
-- ============================================================

-- 1. Custom ENUM types
create type public.shoot_type as enum (
  'couple',
  'family',
  'individual'
);

create type public.slot_duration as enum (
  '1hr',
  '3hr_halfday',
  'fullday'
);

create type public.slot_timing as enum (
  'morning',
  'evening',
  'day_shoot'
);

create type public.service_scope as enum (
  'photography',
  'videography',
  'drone_shoot',
  'photo_video',
  'photo_drone',
  'video_drone',
  'photo_drone_video'
);

create type public.booking_status as enum (
  'new',
  'contacted',
  'quote_sent',
  'booked',
  'in_progress',
  'editing',
  'completed',
  'delivered',
  'cancelled'
);

-- 2. Studio Admins allowlist (ensures ONLY your authorized account(s) can read/edit bookings)
create table public.studio_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null unique,
  created_at timestamptz not null default now()
);

alter table public.studio_admins enable row level security;

-- Authenticated users can only verify their own admin membership row
create policy "Admins can view own membership"
  on public.studio_admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Enquiries & Bookings table (single source of truth)
create table public.enquiries (
  id                  bigint generated always as identity primary key,

  -- Client & Shoot Details (collected from Enquire Now form)
  name                text not null check (char_length(trim(name)) between 2 and 120),
  whatsapp            text not null check (whatsapp ~ '^\+[1-9][0-9]{6,14}$'),
  shoot_date          date,
  slot_duration       public.slot_duration not null,
  slot_timing         public.slot_timing not null,
  shoot_type          public.shoot_type not null,
  service_scope       public.service_scope not null,
  location_preference text,
  people_count        smallint check (people_count is null or (people_count >= 1 and people_count <= 100)),
  stay_location       text,
  notes               text check (
    notes is null
    or trim(notes) = ''
    or (
      char_length(notes) <= 3000
      and array_length(regexp_split_to_array(trim(notes), '\s+'), 1) <= 200
    )
  ),
  source              text not null default 'web',
  consent_given       boolean not null default true check (consent_given = true),

  -- Admin-only Project Management Fields
  status              public.booking_status not null default 'new',
  quoted_price        numeric(10,2) check (quoted_price is null or quoted_price >= 0),
  advance_paid        numeric(10,2) not null default 0 check (advance_paid >= 0),
  admin_notes         text,

  -- Timestamps
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- 4. Indexes (including partial index for fast Active Bookings dashboard load)
create index idx_enquiries_active_created
  on public.enquiries (created_at desc)
  where status not in ('completed', 'delivered', 'cancelled');

create index idx_enquiries_past_created
  on public.enquiries (created_at desc)
  where status in ('completed', 'delivered', 'cancelled');

create index idx_enquiries_shoot_date
  on public.enquiries (shoot_date)
  where shoot_date is not null;

create index idx_enquiries_whatsapp
  on public.enquiries (whatsapp);

-- 5. Auto-update updated_at trigger (safe empty search_path)
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger on_enquiry_updated
  before update on public.enquiries
  for each row
  execute function public.handle_updated_at();

-- 6. Row Level Security on Enquiries
alter table public.enquiries enable row level security;

-- Public website visitors (anon) can ONLY submit new enquiries (never read, update, or delete)
create policy "Public can submit enquiries"
  on public.enquiries
  for insert
  to anon
  with check (
    status = 'new'
    and quoted_price is null
    and advance_paid = 0
    and admin_notes is null
    and consent_given = true
  );

-- Only verified studio admins (non-anonymous, listed in studio_admins) can read bookings
create policy "Studio admins can view all enquiries"
  on public.enquiries
  for select
  to authenticated
  using (
    coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
    and exists (
      select 1 from public.studio_admins a
      where a.user_id = (select auth.uid())
    )
  );

-- Studio admins can also manually create enquiries if needed
create policy "Studio admins can insert enquiries"
  on public.enquiries
  for insert
  to authenticated
  with check (
    coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
    and exists (
      select 1 from public.studio_admins a
      where a.user_id = (select auth.uid())
    )
  );

-- Studio admins can update progress, quoted_price, advance_paid, admin_notes
create policy "Studio admins can update enquiries"
  on public.enquiries
  for update
  to authenticated
  using (
    coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
    and exists (
      select 1 from public.studio_admins a
      where a.user_id = (select auth.uid())
    )
  )
  with check (
    coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
    and exists (
      select 1 from public.studio_admins a
      where a.user_id = (select auth.uid())
    )
  );

-- Studio admins can delete spam/test enquiries
create policy "Studio admins can delete enquiries"
  on public.enquiries
  for delete
  to authenticated
  using (
    coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
    and exists (
      select 1 from public.studio_admins a
      where a.user_id = (select auth.uid())
    )
  );

-- 7. Least-privilege Data API Grants
grant usage on schema public to anon, authenticated;
grant insert on public.enquiries to anon;
grant select, insert, update, delete on public.enquiries to authenticated;
grant select on public.studio_admins to authenticated;
```

---

## Step 2: Create Your Admin Account & Grant Dashboard Access

1. In Supabase Dashboard, go to **Authentication → Users → Add user → Create new user**.
2. Enter your email (matching `ADMIN_EMAIL` in `.env`) and a strong password, and check **Auto Confirm User**.
3. Run this SQL in the **SQL Editor** (replace the email with your actual admin email):

```sql
insert into public.studio_admins (user_id, email)
select id, email
from auth.users
where email = 'your-admin-email@gmail.com'
on conflict (user_id) do nothing;
```

4. Make sure **Authentication → Settings → User Signups** has **Allow new users to sign up** turned **OFF** (so strangers cannot register accounts on your project).

---

## Column Reference (`public.enquiries`)

| Column | Type | Visibility | Notes |
|---|---|---|---|
| `id` | `bigint` (PK, Identity) | Public insert / Admin | Auto-increment booking reference (`#1`, `#2`...) |
| `name` | `text` | Client + Admin | Client full name |
| `whatsapp` | `text` | Client + Admin | Normalized E.164 format (`+91...`) |
| `shoot_date` | `date` | Client + Admin | Preferred date (`NULL` if flexible / not sure) |
| `slot_duration` | `slot_duration` | Client + Admin | `1hr`, `3hr_halfday`, `fullday` |
| `slot_timing` | `slot_timing` | Client + Admin | `morning`, `evening`, `day_shoot` |
| `shoot_type` | `shoot_type` | Client + Admin | `couple`, `family`, `individual` |
| `service_scope` | `service_scope` | Client + Admin | `photography`, `videography`, `drone_shoot`, `photo_video`, `photo_drone`, `video_drone`, `photo_drone_video` |
| `location_preference` | `text` | Client + Admin | Munnar spot or `Suggest for me` |
| `people_count` | `smallint` | Client + Admin | Optional group size |
| `stay_location` | `text` | Client + Admin | Optional hotel/resort in Munnar |
| `notes` | `text` | Client + Admin | "Something we should know" — DB-enforced max **200 words** |
| `source` | `text` | System + Admin | `web`, `wa`, etc. |
| `consent_given` | `boolean` | Client + Admin | DPDP consent confirmation |
| `status` | `booking_status` | **Admin only** | `new`, `contacted`, `quote_sent`, `booked`, `in_progress`, `editing`, `completed`, `delivered`, `cancelled` |
| `quoted_price` | `numeric(10,2)` | **Admin only** | Editable price in ₹ (never visible to clients) |
| `advance_paid` | `numeric(10,2)` | **Admin only** | Advance received in ₹ |
| `admin_notes` | `text` | **Admin only** | Private notes |
| `created_at` | `timestamptz` | Auto | Creation timestamp |
| `updated_at` | `timestamptz` | Auto | Auto-updated via trigger |
