-- Per-seat monthly billing, invoiced by hand.
--
-- No gateway yet, deliberately: a handful of institutions paying by invoice
-- does not need a payment integration, and adding one now would mean
-- choosing a provider before knowing how these organisations actually pay.
-- What has to exist regardless is the shape — seats, periods, what is owed,
-- and what access follows from payment — so the gateway later becomes a way
-- of settling an invoice rather than a new model.

alter table public.organisations
  add column if not exists seats_paid         integer not null default 0,
  add column if not exists price_per_seat_usd numeric not null default 15,
  add column if not exists paid_until         timestamptz,
  add column if not exists billing_email      text;

create table if not exists public.invoices (
  id                 uuid primary key default gen_random_uuid(),
  organisation_id    uuid not null references public.organisations(id) on delete cascade,
  -- Human reference people can quote in an email or a bank transfer.
  reference          text not null unique,
  seats              integer not null check (seats > 0),
  price_per_seat_usd numeric not null,
  months             integer not null default 1 check (months > 0),
  total_usd          numeric not null,
  period_start       timestamptz not null,
  period_end         timestamptz not null,
  status             text not null default 'pending'
                       check (status in ('pending','paid','void')),
  requested_by       uuid references auth.users(id),
  requested_at       timestamptz not null default now(),
  paid_at            timestamptz,
  marked_paid_by     uuid references auth.users(id),
  note               text
);

create index if not exists invoices_org_idx on public.invoices (organisation_id, requested_at desc);

alter table public.invoices enable row level security;

-- An owner sees their own organisation's invoices; Novice sees all. A
-- trainer does not: what the organisation pays is not part of running a
-- roster.
drop policy if exists invoices_read on public.invoices;
create policy invoices_read on public.invoices
  for select to authenticated
  using (public.app_org_role(organisation_id) = 'owner' or public.app_is_platform_admin());

-- Only Novice changes an invoice. An owner requests one through the
-- function below, and marking something paid is not the payer's call.
drop policy if exists invoices_write on public.invoices;
create policy invoices_write on public.invoices
  for update to authenticated
  using (public.app_is_platform_admin())
  with check (public.app_is_platform_admin());

grant select on public.invoices to authenticated;
grant update on public.invoices to authenticated;

-- ─────────────────────────────────────────────────────────────────────────
-- Entitlement now follows payment as well as the trial
-- ─────────────────────────────────────────────────────────────────────────

create or replace function public.app_org_entitled(p_org uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.organisations o
     where o.id = p_org
       and o.status = 'active'
       and o.verified_at is not null
       and (
         -- inside the trial …
         (o.plan = 'trial' and coalesce(o.trial_ends_at, to_timestamp(0)) > now())
         -- … or paid up to a date in the future.
         or coalesce(o.paid_until, to_timestamp(0)) > now()
       )
  );
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- Seats
-- ─────────────────────────────────────────────────────────────────────────
-- A seat is an active trainee. Staff are not billed: a trainer cannot train
-- (see app_can_train), so charging for them would be charging for nothing.

create or replace function public.app_org_seats_used(p_org uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.memberships
   where organisation_id = p_org and status = 'active' and role = 'trainee';
$$;

create or replace function public.app_org_seat_state(p_org uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'used',      public.app_org_seats_used(p_org),
    'paid',      (select seats_paid from public.organisations where id = p_org),
    'in_trial',  (select plan = 'trial' and coalesce(trial_ends_at, to_timestamp(0)) > now()
                    from public.organisations where id = p_org),
    'paid_until',(select paid_until from public.organisations where id = p_org),
    'price',     (select price_per_seat_usd from public.organisations where id = p_org)
  );
$$;

-- Enforced where a seat is actually taken: accepting an invitation. During
-- the trial seats are unlimited, because the point of a trial is to find out
-- how many you need.
create or replace function public.app_accept_invitation(p_token text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  inv   public.invitations;
  email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  st    jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'not_signed_in');
  end if;
  if not public.app_email_verified() then
    return jsonb_build_object('ok', false, 'reason', 'email_not_verified');
  end if;

  select * into inv from public.invitations
   where token = p_token and accepted_at is null and expires_at > now()
   limit 1;

  if inv.id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_or_expired');
  end if;
  if lower(inv.email) <> email then
    return jsonb_build_object('ok', false, 'reason', 'wrong_account');
  end if;

  if inv.role = 'trainee' then
    st := public.app_org_seat_state(inv.organisation_id);
    if not (st ->> 'in_trial')::boolean
       and (st ->> 'used')::int >= coalesce((st ->> 'paid')::int, 0) then
      return jsonb_build_object('ok', false, 'reason', 'no_seats');
    end if;
  end if;

  insert into public.memberships (organisation_id, user_id, role, status, invited_by, joined_at)
  values (inv.organisation_id, auth.uid(), inv.role, 'active', inv.invited_by, now())
  on conflict (organisation_id, user_id)
  do update set status = 'active', role = excluded.role, left_at = null;

  update public.invitations
     set accepted_at = now(), accepted_by = auth.uid()
   where id = inv.id;

  return jsonb_build_object('ok', true, 'organisation_id', inv.organisation_id, 'role', inv.role);
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- Requesting an invoice
-- ─────────────────────────────────────────────────────────────────────────
-- The total is computed here, not sent by the client — a price the payer
-- can choose is not a price.

create or replace function public.app_request_invoice(
  p_org uuid, p_seats integer, p_months integer default 1
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o       public.organisations;
  ref     text;
  total   numeric;
  starts  timestamptz;
  inv_id  uuid;
begin
  if public.app_org_role(p_org) <> 'owner' and not public.app_is_platform_admin() then
    return jsonb_build_object('ok', false, 'reason', 'not_authorised');
  end if;
  if p_seats is null or p_seats < 1 then
    return jsonb_build_object('ok', false, 'reason', 'seats_must_be_at_least_one');
  end if;
  if p_months is null or p_months < 1 or p_months > 36 then
    return jsonb_build_object('ok', false, 'reason', 'months_out_of_range');
  end if;

  select * into o from public.organisations where id = p_org;
  total  := round(o.price_per_seat_usd * p_seats * p_months, 2);
  -- Extend from the end of whatever is already paid for, so buying early
  -- adds time instead of losing it.
  starts := greatest(coalesce(o.paid_until, now()), now());
  ref    := 'NV-' || to_char(now(), 'YYYYMM') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.invoices (organisation_id, reference, seats, price_per_seat_usd,
                               months, total_usd, period_start, period_end, requested_by)
  values (p_org, ref, p_seats, o.price_per_seat_usd, p_months, total,
          starts, starts + make_interval(months => p_months), auth.uid())
  returning id into inv_id;

  return jsonb_build_object('ok', true, 'id', inv_id, 'reference', ref, 'total_usd', total);
end $$;

-- Marking it paid is what grants the access, in one place, so the two can
-- never drift apart.
create or replace function public.app_mark_invoice_paid(p_invoice uuid, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare inv public.invoices;
begin
  if not public.app_is_platform_admin() then
    return jsonb_build_object('ok', false, 'reason', 'not_authorised');
  end if;

  select * into inv from public.invoices where id = p_invoice and status = 'pending';
  if inv.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_pending');
  end if;

  update public.invoices
     set status = 'paid', paid_at = now(), marked_paid_by = auth.uid(), note = p_note
   where id = inv.id;

  update public.organisations
     set seats_paid = greatest(seats_paid, inv.seats),
         paid_until = greatest(coalesce(paid_until, to_timestamp(0)), inv.period_end),
         plan       = case when plan = 'trial' then 'starter' else plan end
   where id = inv.organisation_id;

  return jsonb_build_object('ok', true);
end $$;

create or replace function public.app_admin_invoices()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare result jsonb;
begin
  if not public.app_is_platform_admin() then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(row_to_json(t) order by t.requested_at desc), '[]'::jsonb) into result
  from (select i.*, o.name as organisation from public.invoices i
          join public.organisations o on o.id = i.organisation_id) t;
  return result;
end $$;

revoke all on function public.app_request_invoice(uuid, integer, integer)   from anon, public;
revoke all on function public.app_mark_invoice_paid(uuid, text)             from anon, public;
revoke all on function public.app_admin_invoices()                          from anon, public;
revoke all on function public.app_org_seat_state(uuid)                      from anon, public;
grant execute on function public.app_request_invoice(uuid, integer, integer) to authenticated;
grant execute on function public.app_mark_invoice_paid(uuid, text)           to authenticated;
grant execute on function public.app_admin_invoices()                        to authenticated;
grant execute on function public.app_org_seat_state(uuid)                    to authenticated;
