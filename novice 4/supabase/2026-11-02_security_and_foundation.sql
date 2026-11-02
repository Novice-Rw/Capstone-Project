-- Novice — security remediation + platform foundation
-- Written 2026-11-02. NOT YET APPLIED. Review every statement before running.
--
-- Run in the Supabase SQL editor against project gerdmqulomndzsdnksnd.
-- Sections 1 and 2 are urgent; 3 and 4 are groundwork with no UI attached.
--
-- Context: the anon key ships inside the public page by design. That is normal
-- and safe ONLY where row-level security says it is. A probe on 2026-11-02
-- found `participants` fully readable with that key — 17 rows including
-- age_range, language_preference, prior_cpr_training and consent timestamps.
-- That is personal data about research subjects under Law No. 058/2021.

begin;

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Close the participants read leak
-- ─────────────────────────────────────────────────────────────────────────
-- The app needs exactly one thing from this table without a login: the list of
-- participant ids, so a returning participant can pick their own instead of
-- retyping it. It does not need their age band or training history to do that.
-- So expose a view with only the id, and stop exposing the base table.

alter table public.participants enable row level security;

-- Remove any policy that lets anon read the base table.
drop policy if exists "participants are viewable by everyone" on public.participants;
drop policy if exists "Enable read access for all users"      on public.participants;
drop policy if exists "anon_select_participants"              on public.participants;

create or replace view public.participants_public
  with (security_invoker = off) as
  select participant_id
  from public.participants
  order by participant_id;

revoke all on public.participants        from anon;
grant  select on public.participants_public to anon;

-- Enrolment still has to create rows, so keep insert — and only insert.
create policy "anon may enrol" on public.participants
  for insert to anon with check (true);

-- ACTION REQUIRED IN THE APP after this runs:
--   lib/services/participant_service.dart currently does
--     GET /rest/v1/participants?select=...
--   It must become
--     GET /rest/v1/participants_public?select=participant_id
--   Until that change ships, the returning-participant dropdown will come
--   back empty. Registration is unaffected.

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Website tables — insert-only, never readable with the anon key
-- ─────────────────────────────────────────────────────────────────────────
create table if not exists public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (length(name)    between 1 and 120),
  email       text not null check (length(email)   between 3 and 200),
  interest    text          check (length(interest) <= 120),
  message     text not null check (length(message) between 1 and 4000),
  source      text not null default 'website'
);

alter table public.contact_messages enable row level security;

create policy "anon may submit an enquiry" on public.contact_messages
  for insert to anon with check (true);
-- Deliberately no select/update/delete policy. An enquiry list readable with
-- the key printed in the page would be worse than having no form.

-- Consent-gated web analytics. Written only after the visitor accepts; see
-- website/src/consent.ts, which refuses to call this otherwise.
create table if not exists public.web_events (
  id            uuid primary key default gen_random_uuid(),
  occurred_at   timestamptz not null default now(),
  event         text not null check (length(event) <= 64),
  properties    jsonb not null default '{}'::jsonb,
  visitor_id    uuid,
  path          text check (length(path) <= 300),
  referrer_host text check (length(referrer_host) <= 200)
);

alter table public.web_events enable row level security;

create policy "anon may record a consented event" on public.web_events
  for insert to anon with check (true);

create index if not exists web_events_occurred_at_idx on public.web_events (occurred_at desc);

-- Product session summaries. Deliberately a new table rather than a reuse of
-- the study `sessions` table: that schema is built around participant_id and
-- the study metric columns, and FINDINGS 6.1 showed those columns never
-- carried ground truth (rate_accuracy and depth_accuracy constant at 1.0 in
-- all 13 field sessions; every precision/recall/F1 column zero in every row).
-- Keeping the pilot evidence intact and writing product data somewhere new is
-- cheaper than migrating a schema whose columns we would then have to explain.
create table if not exists public.product_sessions (
  id                 uuid primary key default gen_random_uuid(),
  received_at        timestamptz not null default now(),
  session_id         text not null,
  -- Anonymous device id (DeviceIdentity), not a study participant id.
  device_id          text not null check (length(device_id) <= 64),
  started_at         timestamptz,
  ended_at           timestamptz,
  duration_seconds   integer check (duration_seconds >= 0),
  language           text check (length(language) <= 8),
  total_compressions integer check (total_compressions >= 0),
  mean_bpm           numeric,
  mean_depth_cm      numeric,
  cpr_fraction       numeric,
  quality_score      numeric
);

alter table public.product_sessions enable row level security;

create policy "anon may record a session summary" on public.product_sessions
  for insert to anon with check (true);
-- No select policy: a device must not be able to read anyone else's sessions,
-- and with the anon key there is no way to tell devices apart safely.

create index if not exists product_sessions_device_idx
  on public.product_sessions (device_id, received_at desc);

-- ─────────────────────────────────────────────────────────────────────────
-- 3. Organisation foundation — schema only, no screens
-- ─────────────────────────────────────────────────────────────────────────
-- Enough structure that trainer and organisation features have somewhere to
-- land, with nothing readable until real auth exists. Individual users keep
-- working with organisation_id null.

create table if not exists public.organisations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(name) between 1 and 200),
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id         uuid not null references auth.users(id)          on delete cascade,
  role            text not null check (role in ('owner','trainer','trainee')),
  created_at      timestamptz not null default now(),
  primary key (organisation_id, user_id)
);

alter table public.sessions add column if not exists organisation_id uuid
  references public.organisations(id) on delete set null;

alter table public.organisations enable row level security;
alter table public.memberships   enable row level security;

-- No anon policy at all on either table: with the anon key there is no
-- authenticated user, so there is no safe way to scope a read. These open up
-- only once Supabase Auth is in place.
revoke all on public.organisations from anon;
revoke all on public.memberships   from anon;

-- ─────────────────────────────────────────────────────────────────────────
-- 4. The rule that has to hold before any trainer screen is built
-- ─────────────────────────────────────────────────────────────────────────
-- A trainer must never read another organisation's rows. Written now so the
-- policy exists before the UI that depends on it; it is inert until users
-- authenticate, because auth.uid() is null for the anon key.

create policy "members read their own organisation" on public.organisations
  for select to authenticated
  using (exists (
    select 1 from public.memberships m
    where m.organisation_id = organisations.id
      and m.user_id = auth.uid()
  ));

create policy "members read their own memberships" on public.memberships
  for select to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.memberships m2
    where m2.organisation_id = memberships.organisation_id
      and m2.user_id = auth.uid()
      and m2.role in ('owner','trainer')
  ));

commit;

-- ── Verify after running ────────────────────────────────────────────────
--   With the anon key, these must now hold:
--     GET /rest/v1/participants          -> 401/empty, NOT a row list
--     GET /rest/v1/participants_public   -> ids only, no demographics
--     GET /rest/v1/contact_messages      -> empty or error, never rows
--     POST /rest/v1/contact_messages     -> 201
--     GET /rest/v1/organisations         -> empty or error
