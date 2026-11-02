-- Novice platform — tenancy, entitlement and competence model
--
-- Decisions this encodes, so they are legible later:
--
--   Trainees are invited, never self-serve. An account only becomes useful
--   through an organisation that Novice has verified.
--
--   A competence record belongs to two parties at once: the person, forever
--   and across every employer, and the organisation it was earned under, for
--   good. Leaving an employer does not erase what you proved there, and does
--   not take it with you either — it stays attributed to that organisation
--   specifically. training_sessions.organisation_id is therefore a snapshot
--   taken at the moment of training and never rewritten.
--
--   An employer sees its people's scores immediately. There is no per-trainee
--   consent step. That is a product decision and it is defensible — they are
--   paying to know who can respond — but it does make the signup notice the
--   only place a trainee learns of it, so that notice is load-bearing.
--
--   Organisations decide which courses their people can train on, which is
--   also where per-sector curation will hang later.
--
--   Superadmin is a Novice-side cross-tenant role for support, billing and
--   oversight. It is a row in platform_admins, not a flag on a user, so it
--   is explicit, grantable and auditable.

-- ─────────────────────────────────────────────────────────────────────────
-- 1. People
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  full_name  text check (length(full_name) <= 160),
  locale     text not null default 'en' check (locale in ('en','rw')),
  created_at timestamptz not null default now()
);

-- Cross-tenant Novice staff. A table rather than a boolean column: granting
-- it is an insert someone can see, and revoking it is a delete.
create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  note       text
);

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Organisations
-- ─────────────────────────────────────────────────────────────────────────

alter table public.organisations
  add column if not exists slug          text,
  add column if not exists status        text not null default 'pending',
  add column if not exists verified_at   timestamptz,
  add column if not exists verified_by   uuid references auth.users(id),
  add column if not exists plan          text not null default 'trial',
  add column if not exists trial_ends_at timestamptz,
  add column if not exists seats         integer,
  add column if not exists created_by    uuid references auth.users(id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'organisations_status_check') then
    alter table public.organisations add constraint organisations_status_check
      check (status in ('pending','active','suspended'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'organisations_plan_check') then
    alter table public.organisations add constraint organisations_plan_check
      check (plan in ('trial','starter','pro','enterprise'));
  end if;
end $$;

create unique index if not exists organisations_slug_key
  on public.organisations (slug) where slug is not null;

-- ─────────────────────────────────────────────────────────────────────────
-- 3. Membership and invitations
-- ─────────────────────────────────────────────────────────────────────────

alter table public.memberships
  add column if not exists status     text not null default 'active',
  add column if not exists invited_by uuid references auth.users(id),
  add column if not exists joined_at  timestamptz not null default now(),
  add column if not exists left_at    timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'memberships_status_check') then
    alter table public.memberships add constraint memberships_status_check
      check (status in ('invited','active','removed'));
  end if;
end $$;

create table if not exists public.invitations (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  email           text not null check (position('@' in email) > 1),
  role            text not null check (role in ('owner','trainer','trainee')),
  -- Random, single-use, and compared server-side. Never the invitee's email.
  token           text not null unique,
  invited_by      uuid references auth.users(id),
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null default (now() + interval '14 days'),
  accepted_at     timestamptz,
  accepted_by     uuid references auth.users(id)
);

create index if not exists invitations_email_idx on public.invitations (lower(email));
create index if not exists invitations_org_idx   on public.invitations (organisation_id);

-- ─────────────────────────────────────────────────────────────────────────
-- 4. Course catalogue, and what each organisation has released
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.courses (
  id              text primary key,
  name            text not null,
  eshs_module     integer,
  assessment_mode text not null check (assessment_mode in ('continuous','sequence','guidance')),
  -- False until the model behind it is actually trained and deployed.
  is_live         boolean not null default false,
  created_at      timestamptz not null default now()
);

insert into public.courses (id, name, eshs_module, assessment_mode, is_live) values
  ('cpr',      'CPR',                     5,  'continuous', true),
  ('recovery', 'Recovery position',       3,  'sequence',   false),
  ('bleeding', 'Severe bleeding control', 10, 'sequence',   false)
on conflict (id) do nothing;

create table if not exists public.organisation_courses (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  course_id       text not null references public.courses(id) on delete cascade,
  released_at     timestamptz not null default now(),
  released_by     uuid references auth.users(id),
  -- Reserved for per-sector curation: pass marks, retest cadence, which
  -- rubric items an organisation cares about.
  settings        jsonb not null default '{}'::jsonb,
  primary key (organisation_id, course_id)
);

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Training sessions — the competence record itself
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.training_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  -- Snapshot of where this was earned. Never updated, even if the person
  -- leaves. Deleting an organisation nulls it, so the name below is what
  -- keeps the record meaningful to the trainee afterwards.
  organisation_id    uuid references public.organisations(id) on delete set null,
  organisation_name  text,
  course_id          text not null references public.courses(id),
  started_at         timestamptz not null,
  ended_at           timestamptz not null,
  duration_seconds   integer check (duration_seconds >= 0),
  language           text,
  total_compressions integer check (total_compressions >= 0),
  mean_bpm           numeric,
  mean_depth_cm      numeric,
  cpr_fraction       numeric,
  quality_score      numeric,
  score              integer check (score between 0 and 100),
  passed             boolean,
  created_at         timestamptz not null default now()
);

create index if not exists training_sessions_user_idx on public.training_sessions (user_id, created_at desc);
create index if not exists training_sessions_org_idx  on public.training_sessions (organisation_id, created_at desc);

-- ─────────────────────────────────────────────────────────────────────────
-- 6. Access helpers
-- ─────────────────────────────────────────────────────────────────────────
-- Every one of these is SECURITY DEFINER and deliberately so. A policy on
-- memberships that itself selects from memberships recurses until Postgres
-- gives up — the classic way multi-tenant RLS fails. A definer function runs
-- as the owner, skips RLS for its own lookup, and answers a closed question
-- about the *calling* user, so it leaks nothing it was not asked.
--
-- search_path is pinned on each: without it, a caller can prepend a schema
-- and have a definer function resolve to their own table.

create or replace function public.app_is_platform_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function public.app_org_role(p_org uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select role from public.memberships
   where organisation_id = p_org and user_id = auth.uid() and status = 'active'
   limit 1;
$$;

-- "Staff" is owner or trainer: the people entitled to see a roster and the
-- scores on it.
create or replace function public.app_is_org_staff(p_org uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(public.app_org_role(p_org) in ('owner','trainer'), false);
$$;

create or replace function public.app_is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.app_org_role(p_org) is not null;
$$;

create or replace function public.app_email_verified()
returns boolean language sql stable security definer set search_path = auth, pg_temp as $$
  select coalesce((select email_confirmed_at is not null from auth.users where id = auth.uid()), false);
$$;

-- Is this organisation currently entitled to deliver training at all?
-- Verified by Novice, not suspended, and either paying or inside its trial.
create or replace function public.app_org_entitled(p_org uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.organisations o
     where o.id = p_org
       and o.status = 'active'
       and o.verified_at is not null
       and (o.plan <> 'trial' or coalesce(o.trial_ends_at, to_timestamp(0)) > now())
  );
$$;

-- The single gate in front of a session. Every condition the product asks
-- for, in one place, so the UI and the database cannot disagree about who
-- may train.
create or replace function public.app_can_train(p_org uuid, p_course text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.app_email_verified()
     and public.app_is_org_member(p_org)
     and public.app_org_entitled(p_org)
     and exists (
       select 1 from public.organisation_courses oc
        join public.courses c on c.id = oc.course_id
        where oc.organisation_id = p_org and oc.course_id = p_course and c.is_live
     );
$$;

-- Same conditions, itemised, so a blocked trainee can be told which one
-- failed instead of being shown a locked door.
create or replace function public.app_training_gate(p_org uuid, p_course text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'email_verified',   public.app_email_verified(),
    'member',           public.app_is_org_member(p_org),
    'org_entitled',     public.app_org_entitled(p_org),
    'course_released',  exists (
                          select 1 from public.organisation_courses oc
                           join public.courses c on c.id = oc.course_id
                           where oc.organisation_id = p_org
                             and oc.course_id = p_course and c.is_live),
    'can_train',        public.app_can_train(p_org, p_course)
  );
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 7. Current competence — derived, never stored
-- ─────────────────────────────────────────────────────────────────────────
-- A second table kept in sync with sessions is a bug waiting to happen. This
-- is the latest passing attempt per person, per organisation, per course,
-- with the expiry the deck promises: a score that ages rather than a
-- certificate with an issue date.

create or replace view public.current_competence
with (security_invoker = on) as
select distinct on (ts.user_id, ts.organisation_id, ts.course_id)
  ts.user_id,
  ts.organisation_id,
  ts.organisation_name,
  ts.course_id,
  ts.score,
  ts.ended_at                        as assessed_at,
  ts.ended_at + interval '90 days'   as expires_at,
  (ts.ended_at + interval '90 days') > now() as is_current,
  ts.id                              as session_id
from public.training_sessions ts
where ts.passed
order by ts.user_id, ts.organisation_id, ts.course_id, ts.ended_at desc;

-- ─────────────────────────────────────────────────────────────────────────
-- 8. Triggers
-- ─────────────────────────────────────────────────────────────────────────

-- A profile row for every new account, so the rest of the app can assume one.
create or replace function public.app_handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (user_id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.app_handle_new_user();

-- Whoever creates an organisation owns it. Without this the creator cannot
-- see the row they just made, because every read policy goes through
-- membership.
create or replace function public.app_owner_on_org_create()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null then
    insert into public.memberships (organisation_id, user_id, role, status)
    values (new.id, auth.uid(), 'owner', 'active')
    on conflict (organisation_id, user_id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_organisation_created on public.organisations;
create trigger on_organisation_created
  after insert on public.organisations
  for each row execute function public.app_owner_on_org_create();

-- Stamp the organisation's name onto a session as it is written, so the
-- record still reads properly years later even if the organisation is gone.
create or replace function public.app_stamp_session_org()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.organisation_name is null and new.organisation_id is not null then
    select name into new.organisation_name
      from public.organisations where id = new.organisation_id;
  end if;
  return new;
end $$;

drop trigger if exists on_training_session_insert on public.training_sessions;
create trigger on_training_session_insert
  before insert on public.training_sessions
  for each row execute function public.app_stamp_session_org();

-- ─────────────────────────────────────────────────────────────────────────
-- 9. Row-level security
-- ─────────────────────────────────────────────────────────────────────────

alter table public.profiles             enable row level security;
alter table public.platform_admins      enable row level security;
alter table public.invitations          enable row level security;
alter table public.courses              enable row level security;
alter table public.organisation_courses enable row level security;
alter table public.training_sessions    enable row level security;

-- Start from a clean slate so re-running this file cannot leave a stale
-- policy behind next to its replacement.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
     where schemaname = 'public'
       and tablename in ('profiles','platform_admins','organisations','memberships',
                         'invitations','courses','organisation_courses','training_sessions')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- profiles: your own, plus anyone a staff member shares an organisation with.
create policy profiles_self on public.profiles
  for select to authenticated
  using (user_id = auth.uid() or public.app_is_platform_admin()
         or exists (select 1 from public.memberships m
                     where m.user_id = profiles.user_id
                       and public.app_is_org_staff(m.organisation_id)));
create policy profiles_update_self on public.profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- platform_admins: readable only by platform admins. Granting is done with
-- service_role, never from the client.
create policy platform_admins_read on public.platform_admins
  for select to authenticated using (public.app_is_platform_admin());

-- organisations
create policy organisations_read on public.organisations
  for select to authenticated
  using (public.app_is_org_member(id) or public.app_is_platform_admin());
create policy organisations_create on public.organisations
  for insert to authenticated with check (true);
create policy organisations_update on public.organisations
  for update to authenticated
  using (public.app_org_role(id) = 'owner' or public.app_is_platform_admin())
  with check (public.app_org_role(id) = 'owner' or public.app_is_platform_admin());

-- memberships: see your own rows, and staff see their organisation's roster.
create policy memberships_read on public.memberships
  for select to authenticated
  using (user_id = auth.uid() or public.app_is_org_staff(organisation_id)
         or public.app_is_platform_admin());
create policy memberships_write on public.memberships
  for insert to authenticated
  with check (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
create policy memberships_delete on public.memberships
  for delete to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
create policy memberships_update on public.memberships
  for update to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin())
  with check (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());

-- invitations: staff manage them; an invitee can see the one addressed to them.
create policy invitations_read on public.invitations
  for select to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin()
         or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
create policy invitations_create on public.invitations
  for insert to authenticated
  with check (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
-- No client-side UPDATE on invitations. An earlier draft let the invitee
-- update their own row with WITH CHECK (true), which would have let them
-- rewrite `role` to 'owner' before accepting. Acceptance goes through
-- app_accept_invitation() below, which decides the role from the stored row.
create policy invitations_revoke on public.invitations
  for update to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin())
  with check (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());

-- courses: the catalogue is readable by anyone signed in; only Novice edits it.
create policy courses_read on public.courses
  for select to authenticated using (true);
create policy courses_write on public.courses
  for all to authenticated
  using (public.app_is_platform_admin()) with check (public.app_is_platform_admin());

-- organisation_courses: members see what has been released to them; staff release it.
create policy org_courses_read on public.organisation_courses
  for select to authenticated
  using (public.app_is_org_member(organisation_id) or public.app_is_platform_admin());
create policy org_courses_write on public.organisation_courses
  for all to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin())
  with check (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());

-- training_sessions: the dual-ownership rule, written out.
--   the trainee sees every session they ever recorded, at any employer;
--   an organisation sees every session recorded under it, including those of
--   people who have since left — it does not lose its own record;
--   a former employer sees nothing the person does afterwards elsewhere.
create policy training_sessions_read on public.training_sessions
  for select to authenticated
  using (user_id = auth.uid()
         or public.app_is_org_staff(organisation_id)
         or public.app_is_platform_admin());

-- The gate. A trainee may only write a session for themselves, under an
-- organisation that may currently deliver it, on a course it has released.
create policy training_sessions_insert on public.training_sessions
  for insert to authenticated
  with check (user_id = auth.uid() and public.app_can_train(organisation_id, course_id));

-- Nobody edits a competence record after the fact.
create policy training_sessions_admin_write on public.training_sessions
  for update to authenticated
  using (public.app_is_platform_admin()) with check (public.app_is_platform_admin());

-- ─────────────────────────────────────────────────────────────────────────
-- 10. Grants
-- ─────────────────────────────────────────────────────────────────────────
-- anon gets nothing here. Every table in this file is behind a login.

revoke all on public.profiles, public.platform_admins, public.invitations,
              public.courses, public.organisation_courses, public.training_sessions
  from anon;

grant select on public.courses, public.organisation_courses, public.profiles,
                public.organisations, public.memberships, public.invitations,
                public.training_sessions, public.current_competence to authenticated;
grant insert on public.training_sessions, public.organisations,
                public.memberships, public.invitations, public.organisation_courses to authenticated;
grant update on public.profiles, public.organisations, public.memberships,
                public.invitations, public.training_sessions to authenticated;
grant delete on public.organisation_courses, public.memberships to authenticated;

-- ─────────────────────────────────────────────────────────────────────────
-- 11. Accepting an invitation
-- ─────────────────────────────────────────────────────────────────────────
-- Server-side on purpose. The role comes from the invitation row, never from
-- anything the caller sends, so an invitee cannot promote themselves on the
-- way in. The token is matched against the signed-in user's own email, so a
-- leaked token is useless to anyone else.

create or replace function public.app_accept_invitation(p_token text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  inv   public.invitations;
  email text := lower(coalesce(auth.jwt() ->> 'email', ''));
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

  insert into public.memberships (organisation_id, user_id, role, status, invited_by, joined_at)
  values (inv.organisation_id, auth.uid(), inv.role, 'active', inv.invited_by, now())
  on conflict (organisation_id, user_id)
  do update set status = 'active', role = excluded.role, left_at = null;

  update public.invitations
     set accepted_at = now(), accepted_by = auth.uid()
   where id = inv.id;

  return jsonb_build_object('ok', true, 'organisation_id', inv.organisation_id, 'role', inv.role);
end $$;

-- Be explicit about who may call these rather than relying on the default
-- EXECUTE grant to PUBLIC.
revoke all on function public.app_accept_invitation(text)       from anon, public;
revoke all on function public.app_can_train(uuid, text)         from anon, public;
revoke all on function public.app_training_gate(uuid, text)     from anon, public;
grant execute on function public.app_accept_invitation(text)    to authenticated;
grant execute on function public.app_can_train(uuid, text)      to authenticated;
grant execute on function public.app_training_gate(uuid, text)  to authenticated;
