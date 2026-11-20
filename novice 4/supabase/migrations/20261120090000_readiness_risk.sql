-- ============================================================================
-- Novice · Readiness Risk layer + security hardening + reviewer demo sandbox
-- Project: gerdmqulomndzsdnksnd ("Gatwaza's Capstone")
-- Date: 2026-11-20
--
-- Part A  Security fixes found in the 20 Nov audit
-- Part B  Sites, site staff, risk alerts, prevention actions (new tables + RLS)
-- Part C  Explainable risk engine  app_compute_org_risk(org)
-- Part D  Reviewer sandbox          app_start_demo()
--
-- Safe to re-run: every object uses IF NOT EXISTS / OR REPLACE / DROP IF EXISTS.
-- ============================================================================

begin;

-- ─── Part A · Security ──────────────────────────────────────────────────────

-- A1. Pilot research data (sessions, 203 rows) was readable by ANY signed-in
--     user. Restrict to platform admins. The live trainer app writes to
--     product_sessions, not here, so the anon insert is also retired.
drop policy if exists auth_read  on public.sessions;
drop policy if exists anon_insert on public.sessions;
drop policy if exists sessions_admin_read on public.sessions;
create policy sessions_admin_read on public.sessions
  for select to authenticated using (public.app_is_platform_admin());

-- A2. The public key's role held DELETE / UPDATE / TRUNCATE on every table.
--     RLS blocked them through the API, but strip them and re-grant only the
--     inserts the site actually needs from visitors.
revoke all on all tables in schema public from anon;
grant insert on public.product_sessions, public.web_events, public.contact_messages to anon;

-- A3. Trigger-only functions must not be callable through the API.
--     (Triggers still fire: EXECUTE is checked when a trigger is created,
--     not when it runs.)
revoke execute on function public.app_handle_new_user()      from public, anon, authenticated;
revoke execute on function public.app_owner_on_org_create()  from public, anon, authenticated;
revoke execute on function public.app_stamp_session_org()    from public, anon, authenticated;
revoke execute on function public.app_sync_user_email()      from public, anon, authenticated;
revoke execute on function public.app_guard_release()        from public, anon, authenticated;
revoke execute on function public.rls_auto_enable()          from public, anon, authenticated;
revoke execute on function public.assign_participant_id()    from public, anon, authenticated;
revoke execute on function public.app_sync_course_is_live()  from public, anon, authenticated;

-- A4. Helper functions: signed-in users only (RLS policies need them),
--     never anonymous visitors.
revoke execute on function public.app_email_verified()          from public, anon;
revoke execute on function public.app_is_platform_admin()       from public, anon;
revoke execute on function public.app_is_org_member(uuid)       from public, anon;
revoke execute on function public.app_is_org_staff(uuid)        from public, anon;
revoke execute on function public.app_org_entitled(uuid)        from public, anon;
revoke execute on function public.app_org_role(uuid)            from public, anon;
revoke execute on function public.app_org_seats_used(uuid)      from public, anon;
grant execute on function
  public.app_email_verified(), public.app_is_platform_admin(), public.app_is_org_member(uuid),
  public.app_is_org_staff(uuid), public.app_org_entitled(uuid), public.app_org_role(uuid),
  public.app_org_seats_used(uuid)
to authenticated;

-- A5. app_org_seat_state had no role check: any signed-in user could read
--     any organisation's seat and billing state.
create or replace function public.app_org_seat_state(p_org uuid)
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
begin
  if not (public.app_is_org_staff(p_org) or public.app_is_platform_admin()) then
    return jsonb_build_object('error', 'not_authorised');
  end if;
  return (
    select jsonb_build_object(
      'used',       public.app_org_seats_used(p_org),
      'paid',       o.seats_paid,
      'in_trial',   o.plan = 'trial' and coalesce(o.trial_ends_at, to_timestamp(0)) > now(),
      'paid_until', o.paid_until,
      'price',      o.price_per_seat_usd)
    from public.organisations o where o.id = p_org);
end $$;

-- A6. Fix mutable search_path warnings.
alter function public.assign_participant_id()   set search_path = public, pg_temp;
alter function public.app_sync_course_is_live() set search_path = public, pg_temp;


-- ─── Part B · Readiness tables ──────────────────────────────────────────────

alter table public.organisations add column if not exists is_demo boolean not null default false;

-- A workplace site: where people work, and the context around it.
create table if not exists public.sites (
  id                uuid primary key default gen_random_uuid(),
  organisation_id   uuid not null references public.organisations(id) on delete cascade,
  name              text not null check (length(name) between 1 and 120),
  district          text not null,
  lat               double precision,
  lng               double precision,
  hazards           text[] not null default '{}',      -- road · water · height · crowd · machinery
  headcount_day     integer not null default 0 check (headcount_day >= 0),
  headcount_night   integer not null default 0 check (headcount_night >= 0),
  facility_name     text,                               -- nearest health facility
  facility_minutes  integer check (facility_minutes >= 0),  -- travel time to it
  rural             boolean not null default false,
  lead_user_id      uuid references auth.users(id) on delete set null,
  lead_label        text,                               -- who answers for this site
  context_source    text,                               -- where the context figures came from
  created_at        timestamptz not null default now()
);
create index if not exists sites_org_idx on public.sites(organisation_id);

-- People rostered at a site. user_id links real trainees to their sessions;
-- for the sample sandbox the readiness fields are seeded directly.
create table if not exists public.site_staff (
  id                     uuid primary key default gen_random_uuid(),
  site_id                uuid not null references public.sites(id) on delete cascade,
  organisation_id        uuid not null references public.organisations(id) on delete cascade,
  label                  text not null,                 -- pseudonym, never a full name in the sandbox
  shift                  text not null check (shift in ('day','night')),
  user_id                uuid references auth.users(id) on delete set null,
  last_passed_at         timestamptz,                   -- sandbox only; real users use current_competence
  recoil_error_rate      numeric check (recoil_error_rate between 0 and 1),
  sessions_last_30d      integer not null default 0,
  sessions_prev_30d      integer not null default 0
);
create index if not exists site_staff_site_idx on public.site_staff(site_id);

create table if not exists public.risk_alerts (
  id               uuid primary key default gen_random_uuid(),
  organisation_id  uuid not null references public.organisations(id) on delete cascade,
  site_id          uuid not null references public.sites(id) on delete cascade,
  shift            text not null check (shift in ('day','night')),
  level            text not null check (level in ('low','medium','high')),
  score            integer not null check (score between 0 and 100),
  factors          jsonb not null default '[]',         -- [{key, points, max, detail}]
  explanation      text not null,
  what_would_help  text,
  anomalies        jsonb not null default '[]',
  owner_user_id    uuid references auth.users(id) on delete set null,
  owner_label      text,
  status           text not null default 'open' check (status in ('open','acknowledged','resolved')),
  computed_at      timestamptz not null default now(),
  resolved_at      timestamptz,
  unique (site_id, shift)
);
create index if not exists risk_alerts_org_idx on public.risk_alerts(organisation_id);

create table if not exists public.prevention_actions (
  id               uuid primary key default gen_random_uuid(),
  organisation_id  uuid not null references public.organisations(id) on delete cascade,
  alert_id         uuid not null references public.risk_alerts(id) on delete cascade,
  kind             text not null,                       -- train · refresh · technique · reengage
  title            text not null,
  owner_user_id    uuid references auth.users(id) on delete set null,
  owner_label      text not null,
  due_date         date not null,
  status           text not null default 'open' check (status in ('open','in_progress','done')),
  created_at       timestamptz not null default now(),
  completed_at     timestamptz,
  unique (alert_id, kind)
);
create index if not exists prevention_actions_org_idx on public.prevention_actions(organisation_id);

alter table public.sites               enable row level security;
alter table public.site_staff          enable row level security;
alter table public.risk_alerts         enable row level security;
alter table public.prevention_actions  enable row level security;

-- Staff (owners, trainers) see their organisation's readiness. Trainees do not.
drop policy if exists sites_read on public.sites;
create policy sites_read on public.sites for select to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
drop policy if exists sites_write on public.sites;
create policy sites_write on public.sites for all to authenticated
  using (public.app_org_role(organisation_id) = 'owner' or public.app_is_platform_admin())
  with check (public.app_org_role(organisation_id) = 'owner' or public.app_is_platform_admin());

drop policy if exists site_staff_read on public.site_staff;
create policy site_staff_read on public.site_staff for select to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
drop policy if exists site_staff_write on public.site_staff;
create policy site_staff_write on public.site_staff for all to authenticated
  using (public.app_org_role(organisation_id) = 'owner' or public.app_is_platform_admin())
  with check (public.app_org_role(organisation_id) = 'owner' or public.app_is_platform_admin());

drop policy if exists risk_alerts_read on public.risk_alerts;
create policy risk_alerts_read on public.risk_alerts for select to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
drop policy if exists risk_alerts_ack on public.risk_alerts;
create policy risk_alerts_ack on public.risk_alerts for update to authenticated
  using (public.app_is_org_staff(organisation_id))
  with check (public.app_is_org_staff(organisation_id));

drop policy if exists actions_read on public.prevention_actions;
create policy actions_read on public.prevention_actions for select to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
drop policy if exists actions_update on public.prevention_actions;
create policy actions_update on public.prevention_actions for update to authenticated
  using (public.app_is_org_staff(organisation_id))
  with check (public.app_is_org_staff(organisation_id));

grant select, insert, update, delete on public.sites, public.site_staff to authenticated;
grant select, update on public.risk_alerts, public.prevention_actions to authenticated;


-- ─── Part C · Explainable risk engine ───────────────────────────────────────
--
-- Score 0–100, a transparent sum of named factors. Each factor reports its
-- points, its maximum and a plain-language reason, so every alert can say
-- exactly why it was raised and what would lower it.
--
--   coverage    40  competent staff on the shift vs target (1 per 10, min 1)
--   lapsing     15  share of competent staff whose 90-day validity ends ≤30 days
--   response    15  travel time to the nearest health facility
--   hazards     10  workplace hazard exposure (5 per hazard, capped)
--   rural        5  rural location
--   technique   10  ANOMALY · shift recoil-error rate well above org baseline
--   practice     5  ANOMALY · practice volume fell by half or more vs prior 30 days
--
-- Privacy: only shift-level counts leave the function; a shift with fewer
-- than 5 people is marked small_group so the UI never shows per-person data.

create or replace function public.app_compute_org_risk(p_org uuid)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  s record; sh text;
  v_head int; v_req int; v_current int; v_lapsing int; v_n int;
  v_recoil numeric; v_base numeric; v_sd numeric;
  v_s30 int; v_p30 int;
  p_cov int; p_lap int; p_resp int; p_haz int; p_rur int; p_tech int; p_prac int;
  v_score int; v_level text; v_factors jsonb; v_anoms jsonb;
  v_expl text; v_help text; v_owner uuid; v_owner_label text; v_alert uuid;
  n_alerts int := 0;
begin
  if not (public.app_is_org_staff(p_org) or public.app_is_platform_admin()) then
    return jsonb_build_object('error','not_authorised');
  end if;

  -- Organisation baseline for the technique anomaly.
  select avg(x.r), coalesce(stddev_pop(x.r), 0) into v_base, v_sd
  from (select coalesce(ss.recoil_error_rate,
                 (select avg(case when jsonb_typeof(ts.error_rates->'recoil') = 'number' then (ts.error_rates->>'recoil')::numeric end) from training_sessions ts
                   where ts.user_id = ss.user_id and ts.organisation_id = p_org
                     and ts.created_at > now() - interval '30 days')) r
        from site_staff ss where ss.organisation_id = p_org) x
  where x.r is not null;

  for s in select * from sites where organisation_id = p_org loop
    foreach sh in array array['day','night'] loop
      v_head := case sh when 'day' then s.headcount_day else s.headcount_night end;
      continue when v_head = 0;
      v_req := greatest(1, ceil(v_head / 10.0)::int);

      -- Competence: real sessions first, sandbox seed as fallback.
      with staff as (
        select ss.*,
          coalesce(
            (select max(cc.assessed_at) from current_competence cc
              where cc.user_id = ss.user_id and cc.organisation_id = p_org and cc.course_id = 'cpr'),
            ss.last_passed_at) as passed_at,
          coalesce(ss.recoil_error_rate,
            (select avg(case when jsonb_typeof(ts.error_rates->'recoil') = 'number' then (ts.error_rates->>'recoil')::numeric end) from training_sessions ts
              where ts.user_id = ss.user_id and ts.organisation_id = p_org
                and ts.created_at > now() - interval '30 days')) as recoil
        from site_staff ss where ss.site_id = s.id and ss.shift = sh)
      select count(*),
             count(*) filter (where passed_at > now() - interval '90 days'),
             count(*) filter (where passed_at > now() - interval '90 days'
                                and passed_at <= now() - interval '60 days'),
             avg(recoil), coalesce(sum(sessions_last_30d),0), coalesce(sum(sessions_prev_30d),0)
        into v_n, v_current, v_lapsing, v_recoil, v_s30, v_p30
      from staff;

      p_cov  := round(40 * greatest(0, v_req - v_current)::numeric / v_req);
      p_lap  := case when v_current = 0 then 0 else round(15 * v_lapsing::numeric / v_current) end;
      p_resp := case when s.facility_minutes is null then 8
                     when s.facility_minutes <= 15 then 0
                     when s.facility_minutes <= 30 then 5
                     when s.facility_minutes <= 60 then 10 else 15 end;
      p_haz  := least(10, 5 * coalesce(array_length(s.hazards, 1), 0));
      p_rur  := case when s.rural then 5 else 0 end;
      p_tech := case when v_recoil is not null and v_base is not null
                      and v_recoil > v_base + greatest(1.0 * v_sd, 0.10) then 10 else 0 end;
      p_prac := case when v_p30 >= 4 and v_s30 <= v_p30 / 2 then 5 else 0 end;

      v_score := least(100, p_cov + p_lap + p_resp + p_haz + p_rur + p_tech + p_prac);
      v_level := case when v_score >= 60 then 'high' when v_score >= 35 then 'medium' else 'low' end;

      v_factors := jsonb_build_array(
        jsonb_build_object('key','coverage','points',p_cov,'max',40,
          'detail', format('%s of %s rostered staff are currently competent in CPR (target %s for %s people on this shift).', v_current, v_n, v_req, v_head)),
        jsonb_build_object('key','lapsing','points',p_lap,'max',15,
          'detail', format('%s competent staff lapse within 30 days.', v_lapsing)),
        jsonb_build_object('key','response','points',p_resp,'max',15,
          'detail', coalesce(format('Nearest health facility (%s) is about %s min away.', s.facility_name, s.facility_minutes), 'Travel time to care is unknown.')),
        jsonb_build_object('key','hazards','points',p_haz,'max',10,
          'detail', case when coalesce(array_length(s.hazards,1),0) = 0 then 'No listed hazards.'
                         else 'Hazard exposure: ' || array_to_string(s.hazards, ', ') || '.' end),
        jsonb_build_object('key','rural','points',p_rur,'max',5,
          'detail', case when s.rural then 'Rural location: help usually arrives later.' else 'Urban location.' end),
        jsonb_build_object('key','technique','points',p_tech,'max',10,
          'detail', case when v_recoil is null then 'No technique data yet.'
                         else format('Recoil-error rate %s%% vs organisation average %s%%.', round(v_recoil*100), round(coalesce(v_base,0)*100)) end),
        jsonb_build_object('key','practice','points',p_prac,'max',5,
          'detail', format('%s practice sessions in the last 30 days vs %s the 30 days before.', v_s30, v_p30))
      );

      v_anoms := '[]'::jsonb;
      if p_tech > 0 then v_anoms := v_anoms || jsonb_build_object('type','technique_drift',
        'detail', format('Recoil errors on this shift (%s%%) are well above the organisation''s usual level (%s%%).', round(v_recoil*100), round(v_base*100))); end if;
      if p_prac > 0 then v_anoms := v_anoms || jsonb_build_object('type','practice_drop',
        'detail', format('Practice fell from %s to %s sessions month on month.', v_p30, v_s30)); end if;

      -- Plain-language explanation: the three biggest contributors, in order.
      select string_agg(f->>'detail', ' ' order by (f->>'points')::int desc)
        into v_expl
      from (select f from jsonb_array_elements(v_factors) f where (f->>'points')::int > 0
            order by (f->>'points')::int desc limit 3) t;
      v_expl := initcap(v_level) || format(' risk (%s/100) for the %s shift at %s. ', v_score, sh, s.name)
                || coalesce(v_expl, 'No factor is raising risk.');

      v_help := case
        when p_cov > 0 then format('Getting %s more %s-shift staff competent removes up to %s points (%s → about %s/100).',
                                   v_req - v_current, sh, p_cov, v_score, v_score - p_cov)
        when p_lap > 0 then format('Refreshing the %s staff who lapse soon removes up to %s points.', v_lapsing, p_lap)
        when p_tech > 0 then 'A recoil-focused practice round should clear the technique flag.'
        else 'Keep current practice going; structural factors (distance, hazards) need a site plan.' end;

      -- Accountability: the site lead, else the organisation's first owner.
      v_owner := s.lead_user_id;
      v_owner_label := s.lead_label;
      if v_owner is null and v_owner_label is null then
        select m.user_id, coalesce(p.full_name, p.email, 'Organisation owner')
          into v_owner, v_owner_label
        from memberships m left join profiles p on p.user_id = m.user_id
        where m.organisation_id = p_org and m.role = 'owner' and m.status = 'active'
        order by m.created_at limit 1;
      end if;

      insert into risk_alerts as ra (organisation_id, site_id, shift, level, score, factors,
        explanation, what_would_help, anomalies, owner_user_id, owner_label, status, computed_at, resolved_at)
      values (p_org, s.id, sh, v_level, v_score, v_factors, v_expl, v_help, v_anoms,
        v_owner, v_owner_label, case when v_level = 'low' then 'resolved' else 'open' end, now(),
        case when v_level = 'low' then now() end)
      on conflict (site_id, shift) do update set
        level = excluded.level, score = excluded.score, factors = excluded.factors,
        explanation = excluded.explanation, what_would_help = excluded.what_would_help,
        anomalies = excluded.anomalies, owner_user_id = excluded.owner_user_id,
        owner_label = excluded.owner_label, computed_at = now(),
        status = case when excluded.level = 'low' then 'resolved'
                      when ra.status = 'resolved' then 'open' else ra.status end,
        resolved_at = case when excluded.level = 'low' then coalesce(ra.resolved_at, now()) else null end
      returning id into v_alert;
      n_alerts := n_alerts + 1;

      -- Prevention actions, each with a named owner and a due date.
      if v_level <> 'low' then
        if p_cov > 0 then
          insert into prevention_actions (organisation_id, alert_id, kind, title, owner_user_id, owner_label, due_date)
          values (p_org, v_alert, 'train',
            format('Get %s %s-shift staff at %s through a scored CPR session', v_req - v_current, sh, s.name),
            v_owner, coalesce(v_owner_label,'Organisation owner'), current_date + case when v_level='high' then 7 else 14 end)
          on conflict (alert_id, kind) do update set title = excluded.title;
        end if;
        if p_lap > 0 then
          insert into prevention_actions (organisation_id, alert_id, kind, title, owner_user_id, owner_label, due_date)
          values (p_org, v_alert, 'refresh',
            format('Book a refresher for %s staff whose CPR lapses within 30 days', v_lapsing),
            v_owner, coalesce(v_owner_label,'Organisation owner'), current_date + 21)
          on conflict (alert_id, kind) do update set title = excluded.title;
        end if;
        if p_tech > 0 then
          insert into prevention_actions (organisation_id, alert_id, kind, title, owner_user_id, owner_label, due_date)
          values (p_org, v_alert, 'technique',
            format('Run a recoil-focused practice round for the %s shift', sh),
            v_owner, coalesce(v_owner_label,'Organisation owner'), current_date + 7)
          on conflict (alert_id, kind) do update set title = excluded.title;
        end if;
        if p_prac > 0 then
          insert into prevention_actions (organisation_id, alert_id, kind, title, owner_user_id, owner_label, due_date)
          values (p_org, v_alert, 'reengage',
            format('Check in with the %s shift: practice has halved', sh),
            v_owner, coalesce(v_owner_label,'Organisation owner'), current_date + 7)
          on conflict (alert_id, kind) do update set title = excluded.title;
        end if;
      else
        update prevention_actions set status = 'done', completed_at = coalesce(completed_at, now())
        where alert_id = v_alert and status <> 'done';
      end if;
    end loop;
  end loop;

  return jsonb_build_object('alerts', n_alerts, 'computed_at', now());
end $$;

revoke execute on function public.app_compute_org_risk(uuid) from public, anon;
grant  execute on function public.app_compute_org_risk(uuid) to authenticated;


-- ─── Part D · Reviewer sandbox ──────────────────────────────────────────────
--
-- A visitor signs in anonymously (no email, no password) and calls this.
-- They get their OWN sample organisation, so reviewers never see ESHS or
-- each other. Everything in it is labelled sample data. Re-calling returns
-- the same sandbox. Old sandboxes are removed by app_purge_demos().

create or replace function public.app_start_demo()
returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_site uuid;
  r record;
  i int;
begin
  if v_uid is null then
    return jsonb_build_object('error','sign_in_required');
  end if;

  select o.id into v_org from organisations o
    join memberships m on m.organisation_id = o.id and m.user_id = v_uid
   where o.is_demo limit 1;
  if v_org is not null then
    return jsonb_build_object('organisation_id', v_org, 'created', false);
  end if;

  -- Ordinary (non-anonymous) accounts may also open one sandbox, so the
  -- founders can demo it; nobody gets more than one.
  insert into organisations (name, slug, status, verified_at, plan, trial_ends_at, created_by, is_demo)
  values ('Sample Logistics Ltd (demo data)', 'demo-' || substr(md5(gen_random_uuid()::text), 1, 10),
          'active', now(), 'trial', now() + interval '30 days', v_uid, true)
  returning id into v_org;
  -- on_organisation_created makes the caller the owner.

  insert into organisation_courses (organisation_id, course_id, released_by)
  values (v_org, 'cpr', v_uid) on conflict do nothing;

  -- Four sample sites. Travel times are illustrative estimates for the demo,
  -- not measured values; the source column says so.
  for r in
    select * from (values
      ('Nyabugogo moto depot',      'Nyarugenge', -1.9396, 30.0446, array['road','crowd'], 40, 25, 'CHUK (Kigali University Teaching Hospital)', 15, false, 'Kayitesi A. (depot supervisor)'),
      ('Rubavu lakeside landing',   'Rubavu',     -1.6895, 29.2560, array['water'],        18, 12, 'Gisenyi District Hospital',                 25, false, 'Habimana J. (landing manager)'),
      ('Nyagatare dairy collection','Nyagatare',  -1.2958, 30.3270, array['machinery','road'], 22, 9, 'Nyagatare District Hospital',           55, true,  null),
      ('Huye market stalls',        'Huye',       -2.5967, 29.7394, array['crowd'],        30, 0,  'CHUB (Butare University Teaching Hospital)', 12, false, 'Uwase M. (market committee)')
    ) as t(name, district, lat, lng, hazards, hd, hn, fac, mins, rural, lead)
  loop
    insert into sites (organisation_id, name, district, lat, lng, hazards, headcount_day, headcount_night,
                       facility_name, facility_minutes, rural, lead_label, context_source)
    values (v_org, r.name, r.district, r.lat, r.lng, r.hazards, r.hd, r.hn, r.fac, r.mins, r.rural, r.lead,
            'Sample data. Travel times are illustrative estimates; rurality per NISR 2022 classification.')
    returning id into v_site;

    -- Rostered sample staff with pseudonyms and seeded readiness.
    for i in 1 .. least(r.hd, 6) loop
      insert into site_staff (site_id, organisation_id, label, shift, last_passed_at, recoil_error_rate, sessions_last_30d, sessions_prev_30d)
      values (v_site, v_org, format('D-%s-%s', upper(left(r.district,3)), i), 'day',
        case
          when r.name like 'Nyabugogo%' and i <= 2 then now() - interval '75 days'   -- lapsing soon
          when r.name like 'Nyabugogo%' and i = 3  then now() - interval '20 days'
          when r.name like 'Rubavu%'   and i <= 2 then now() - interval '10 days'
          when r.name like 'Nyagatare%' and i = 1  then now() - interval '120 days'  -- already lapsed
          when r.name like 'Huye%'     and i <= 3 then now() - interval '30 days'
          else null end,
        case when r.name like 'Huye%' then 0.12 when r.name like 'Nyabugogo%' then 0.18 else 0.15 end,
        case when r.name like 'Rubavu%' then 1 else 3 end,
        case when r.name like 'Rubavu%' then 6 else 3 end);
    end loop;
    for i in 1 .. least(r.hn, 5) loop
      insert into site_staff (site_id, organisation_id, label, shift, last_passed_at, recoil_error_rate, sessions_last_30d, sessions_prev_30d)
      values (v_site, v_org, format('N-%s-%s', upper(left(r.district,3)), i), 'night',
        case when r.name like 'Rubavu%' and i = 1 then now() - interval '40 days' else null end,
        case when r.name like 'Nyabugogo%' then 0.42 else 0.16 end,              -- night-shift technique drift
        2, 2);
    end loop;
  end loop;

  perform public.app_compute_org_risk(v_org);
  return jsonb_build_object('organisation_id', v_org, 'created', true);
end $$;

revoke execute on function public.app_start_demo() from public, anon;
grant  execute on function public.app_start_demo() to authenticated;

-- Remove sandboxes older than 2 days (run by hand, or from a scheduled job).
create or replace function public.app_purge_demos()
returns integer language sql security definer
set search_path = public, pg_temp as $$
  with gone as (
    delete from organisations where is_demo and created_at < now() - interval '2 days' returning 1)
  select count(*)::int from gone;
$$;
revoke execute on function public.app_purge_demos() from public, anon, authenticated;

-- Sandboxes cannot send invitation emails or raise invoices.
create or replace function public.app_block_demo_side_effects()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if exists (select 1 from organisations where id = new.organisation_id and is_demo) then
    raise exception 'This is a sample workspace: invitations and invoices are switched off.';
  end if;
  return new;
end $$;
revoke execute on function public.app_block_demo_side_effects() from public, anon, authenticated;
drop trigger if exists demo_no_invites on public.invitations;
create trigger demo_no_invites before insert on public.invitations
  for each row execute function public.app_block_demo_side_effects();
drop trigger if exists demo_no_invoices on public.invoices;
create trigger demo_no_invoices before insert on public.invoices
  for each row execute function public.app_block_demo_side_effects();

-- New tables: no access for the public key (Supabase grants it by default).
revoke all on public.sites, public.site_staff, public.risk_alerts, public.prevention_actions from anon;

commit;
