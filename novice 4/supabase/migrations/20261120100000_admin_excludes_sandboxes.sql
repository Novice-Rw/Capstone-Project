-- Reviewer sandboxes (organisations.is_demo) and their anonymous guests must
-- never appear in the platform admin's view of real customers and people.

create or replace function public.app_admin_overview()
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare result jsonb;
begin
  if not public.app_is_platform_admin() then
    return jsonb_build_object('error', 'not_authorised');
  end if;
  select jsonb_build_object(
    'organisations',        (select count(*) from public.organisations where not is_demo),
    'awaiting_verification',(select count(*) from public.organisations where not is_demo and verified_at is null),
    'suspended',            (select count(*) from public.organisations where not is_demo and status = 'suspended'),
    'people',               (select count(*) from public.profiles p join auth.users u on u.id = p.user_id
                              where not coalesce(u.is_anonymous, false)),
    'sessions',             (select count(*) from public.training_sessions s
                              where not exists (select 1 from public.organisations o where o.id = s.organisation_id and o.is_demo)),
    'sessions_7d',          (select count(*) from public.training_sessions s
                              where s.created_at > now() - interval '7 days'
                                and not exists (select 1 from public.organisations o where o.id = s.organisation_id and o.is_demo)),
    'trials_ending_14d',    (select count(*) from public.organisations
                              where not is_demo and plan = 'trial' and trial_ends_at is not null
                                and trial_ends_at between now() and now() + interval '14 days'),
    'sandboxes',            (select count(*) from public.organisations where is_demo)
  ) into result;
  return result;
end $$;

create or replace function public.app_admin_organisations()
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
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
             where s.organisation_id = o.id) as sessions
    from public.organisations o
    where not o.is_demo
    order by o.verified_at is not null, o.created_at desc
  ) t;
  return result;
end $$;

create or replace function public.app_admin_people(p_query text default null)
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare result jsonb;
begin
  if not public.app_is_platform_admin() then
    return '[]'::jsonb;
  end if;
  select coalesce(jsonb_agg(row_to_json(t) order by t.created_at desc), '[]'::jsonb) into result
  from (
    select p.user_id, p.full_name, p.email, p.locale, p.created_at,
           u.email_confirmed_at is not null as email_confirmed,
           u.phone, u.last_sign_in_at,
           exists (select 1 from public.platform_admins a where a.user_id = p.user_id) as is_platform_admin,
           coalesce((
             select jsonb_agg(jsonb_build_object(
                      'organisation_id', m.organisation_id,
                      'organisation', o.name,
                      'role', m.role,
                      'status', m.status))
             from public.memberships m
             join public.organisations o on o.id = m.organisation_id
             where m.user_id = p.user_id and not o.is_demo
           ), '[]'::jsonb) as memberships,
           (select count(*) from public.training_sessions s where s.user_id = p.user_id) as sessions,
           (select max(s.ended_at) from public.training_sessions s where s.user_id = p.user_id) as last_session
    from public.profiles p
    join auth.users u on u.id = p.user_id
    where not coalesce(u.is_anonymous, false)
      and (p_query is null
        or p.email ilike '%' || p_query || '%'
        or coalesce(p.full_name, '') ilike '%' || p_query || '%'
        or coalesce(u.phone, '') ilike '%' || p_query || '%')
    limit 500
  ) t;
  return result;
end $$;

-- Real accounts never get a sandbox: only anonymous guests (from /try) do.
-- This keeps sample organisations out of the founders' own workspace list.
create or replace function public.app_demo_guard()
returns boolean language sql stable security definer
set search_path = auth, pg_temp as $$
  select coalesce((select is_anonymous from auth.users where id = auth.uid()), false);
$$;
revoke execute on function public.app_demo_guard() from public, anon;
grant execute on function public.app_demo_guard() to authenticated;

create or replace function public.app_demo_guests_only()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if new.is_demo and not public.app_demo_guard() then
    raise exception 'Sample workspaces are for guest reviewers only.';
  end if;
  return new;
end $$;
revoke execute on function public.app_demo_guests_only() from public, anon, authenticated;
drop trigger if exists demo_guests_only on public.organisations;
create trigger demo_guests_only before insert on public.organisations
  for each row execute function public.app_demo_guests_only();
