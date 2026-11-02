-- Training is for trainees, and a superadmin can see who everyone is.

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Only a trainee trains
-- ─────────────────────────────────────────────────────────────────────────
-- app_can_train asked whether you were a member, not what kind. A trainer
-- could therefore record sessions against the roster they assess, which puts
-- the assessor's own scores in the evidence an employer reads. Role now
-- decides: trainee trains, staff do not.

create or replace function public.app_can_train(p_org uuid, p_course text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.app_org_role(p_org) = 'trainee'
     and public.app_email_verified()
     and public.app_org_entitled(p_org)
     and exists (
       select 1 from public.organisation_courses oc
        join public.courses c on c.id = oc.course_id
        where oc.organisation_id = p_org and oc.course_id = p_course
          and c.status = 'live'
     );
$$;

-- The gate reports each condition separately so a blocked person is told
-- which one failed; 'is_trainee' joins them.
create or replace function public.app_training_gate(p_org uuid, p_course text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'is_trainee',      public.app_org_role(p_org) = 'trainee',
    'email_verified',  public.app_email_verified(),
    'member',          public.app_is_org_member(p_org),
    'org_entitled',    public.app_org_entitled(p_org),
    'course_released', exists (
                         select 1 from public.organisation_courses oc
                          join public.courses c on c.id = oc.course_id
                          where oc.organisation_id = p_org
                            and oc.course_id = p_course and c.status = 'live'),
    'can_train',       public.app_can_train(p_org, p_course)
  );
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Everyone, for the superadmin
-- ─────────────────────────────────────────────────────────────────────────
-- Cross-tenant support means answering "who is this person, where do they
-- belong, and have they ever trained" without opening five screens.

create or replace function public.app_admin_people(p_query text default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare result jsonb;
begin
  if not public.app_is_platform_admin() then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(row_to_json(t) order by t.created_at desc), '[]'::jsonb) into result
  from (
    select p.user_id,
           p.full_name,
           p.email,
           p.locale,
           p.created_at,
           u.email_confirmed_at is not null as email_confirmed,
           u.phone,
           u.last_sign_in_at,
           exists (select 1 from public.platform_admins a where a.user_id = p.user_id) as is_platform_admin,
           coalesce((
             select jsonb_agg(jsonb_build_object(
                      'organisation_id', m.organisation_id,
                      'organisation',    o.name,
                      'role',            m.role,
                      'status',          m.status))
               from public.memberships m
               join public.organisations o on o.id = m.organisation_id
              where m.user_id = p.user_id
           ), '[]'::jsonb) as memberships,
           (select count(*) from public.training_sessions s where s.user_id = p.user_id) as sessions,
           (select max(s.ended_at) from public.training_sessions s where s.user_id = p.user_id) as last_session
      from public.profiles p
      join auth.users u on u.id = p.user_id
     where p_query is null
        or p.email ilike '%' || p_query || '%'
        or coalesce(p.full_name, '') ilike '%' || p_query || '%'
        or coalesce(u.phone, '') ilike '%' || p_query || '%'
     limit 500
  ) t;

  return result;
end $$;

revoke all on function public.app_admin_people(text) from anon, public;
grant execute on function public.app_admin_people(text) to authenticated;

-- Phone sign-in writes the number onto auth.users; mirror it so a roster can
-- show it without reading auth.
alter table public.profiles add column if not exists phone text;

update public.profiles p set phone = u.phone
  from auth.users u where u.id = p.user_id and p.phone is distinct from u.phone;

create or replace function public.app_sync_user_email()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.profiles
     set email = new.email, phone = new.phone
   where user_id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email, phone on auth.users
  for each row execute function public.app_sync_user_email();

create or replace function public.app_handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (user_id, full_name, email, phone)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''), new.email, new.phone)
  on conflict (user_id) do update
    set email     = excluded.email,
        phone     = excluded.phone,
        full_name = coalesce(public.profiles.full_name, excluded.full_name);
  return new;
end $$;
