-- Backfill profiles, and let PostgREST embed them.
--
-- Two gaps the tenancy migration left, both of which only show up once a
-- screen tries to list people.
--
-- 1. on_auth_user_created fires on INSERT into auth.users, so it covers
--    accounts made from here on. Any account that already existed — the
--    founder's, created in the dashboard to bootstrap the first superadmin —
--    has no profiles row at all. A roster would show a blank name for
--    exactly the person most likely to be looking at it first.
--
-- 2. memberships.user_id and profiles.user_id both reference auth.users, but
--    there is no foreign key between them, so PostgREST cannot resolve
--    memberships -> profiles and an embed silently returns null. Same for
--    training_sessions. The extra keys are redundant as constraints and are
--    there to describe the relationship to the API layer.

insert into public.profiles (user_id, full_name)
select u.id, nullif(u.raw_user_meta_data ->> 'full_name', '')
  from auth.users u
 where not exists (select 1 from public.profiles p where p.user_id = u.id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'memberships_profile_fk') then
    alter table public.memberships
      add constraint memberships_profile_fk
      foreign key (user_id) references public.profiles(user_id) on delete cascade;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'training_sessions_profile_fk') then
    alter table public.training_sessions
      add constraint training_sessions_profile_fk
      foreign key (user_id) references public.profiles(user_id) on delete cascade;
  end if;
end $$;

-- A superadmin needs counts across every tenant, and counting rows one
-- organisation at a time from the client would be both slow and a way to
-- leak which ids exist. One definer function, admin-only, returning the
-- whole picture.
create or replace function public.app_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare result jsonb;
begin
  if not public.app_is_platform_admin() then
    return jsonb_build_object('error', 'not_authorised');
  end if;

  select jsonb_build_object(
    'organisations',       (select count(*) from public.organisations),
    'awaiting_verification',(select count(*) from public.organisations where verified_at is null),
    'suspended',           (select count(*) from public.organisations where status = 'suspended'),
    'people',              (select count(*) from public.profiles),
    'sessions',            (select count(*) from public.training_sessions),
    'sessions_7d',         (select count(*) from public.training_sessions
                             where created_at > now() - interval '7 days'),
    'trials_ending_14d',   (select count(*) from public.organisations
                             where plan = 'trial' and trial_ends_at is not null
                               and trial_ends_at between now() and now() + interval '14 days')
  ) into result;

  return result;
end $$;

revoke all on function public.app_admin_overview() from anon, public;
grant execute on function public.app_admin_overview() to authenticated;

-- Per-organisation rollup for the admin table: member and session counts
-- without N round trips or exposing anything a non-admin could not see.
create or replace function public.app_admin_organisations()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare result jsonb;
begin
  if not public.app_is_platform_admin() then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into result
  from (
    select o.id, o.name, o.slug, o.status, o.plan,
           o.verified_at, o.trial_ends_at, o.created_at,
           (select count(*) from public.memberships m
             where m.organisation_id = o.id and m.status = 'active') as members,
           (select count(*) from public.training_sessions s
             where s.organisation_id = o.id)                          as sessions
      from public.organisations o
     order by o.verified_at is not null, o.created_at desc
  ) t;

  return result;
end $$;

revoke all on function public.app_admin_organisations() from anon, public;
grant execute on function public.app_admin_organisations() to authenticated;
