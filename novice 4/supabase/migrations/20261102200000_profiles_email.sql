-- Give profiles an email, so a roster can identify someone.
--
-- full_name comes from sign-up metadata, and is null for any account created
-- in the dashboard — which includes the founder's. The team screen showed
-- "Unnamed" for the only member it had. auth.users is not readable from the
-- client, so the address has to be mirrored here to be displayable at all.
--
-- It is not extra exposure: profiles is readable by your own account, by
-- staff of an organisation you belong to, and by platform admins. Staff
-- invited these people by email in the first place.

alter table public.profiles
  add column if not exists email text;

update public.profiles p
   set email = u.email
  from auth.users u
 where u.id = p.user_id
   and (p.email is distinct from u.email);

-- Keep it current for accounts created from here on.
create or replace function public.app_handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (user_id, full_name, email)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''), new.email)
  on conflict (user_id) do update
    set email     = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.app_handle_new_user();

-- An address confirmed later, or changed, should not leave a stale row.
create or replace function public.app_sync_user_email()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.profiles set email = new.email where user_id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.app_sync_user_email();
