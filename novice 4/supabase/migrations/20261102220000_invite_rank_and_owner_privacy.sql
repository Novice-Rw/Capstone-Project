-- A trainer must not be able to create an owner, or see one.
--
-- invitations_create only asked "are you staff here", so a trainer could
-- invite an owner — and since app_accept_invitation() takes the role from
-- the stored row, that owner would be real. A trainer promoting someone
-- above themselves is privilege escalation, and hiding the option in the
-- dropdown fixes nothing: the insert goes straight to PostgREST, which
-- answers to the policy, not to the form.
--
-- Rank, written once:
--   owner   may invite owner, trainer, trainee
--   trainer may invite trainee only
--   trainee may invite nobody

create or replace function public.app_can_invite_role(p_org uuid, p_role text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select case public.app_org_role(p_org)
           when 'owner'   then p_role in ('owner', 'trainer', 'trainee')
           when 'trainer' then p_role = 'trainee'
           else false
         end;
$$;

revoke all on function public.app_can_invite_role(uuid, text) from anon, public;
grant execute on function public.app_can_invite_role(uuid, text) to authenticated;

drop policy if exists invitations_create on public.invitations;
create policy invitations_create on public.invitations
  for insert to authenticated
  with check (
    public.app_can_invite_role(organisation_id, role)
    or public.app_is_platform_admin()
  );

-- An outstanding invitation reveals the role it carries, so the same rank
-- applies to reading them: a trainer has no business seeing that an owner
-- seat has been offered to someone.
drop policy if exists invitations_read on public.invitations;
create policy invitations_read on public.invitations
  for select to authenticated
  using (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.app_is_platform_admin()
    or public.app_org_role(organisation_id) = 'owner'
    or (public.app_org_role(organisation_id) = 'trainer' and role = 'trainee')
  );

-- Owners are not part of a trainer's roster. A trainer manages the people
-- they train; who runs the organisation is above that line.
drop policy if exists memberships_read on public.memberships;
create policy memberships_read on public.memberships
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.app_is_platform_admin()
    or public.app_org_role(organisation_id) = 'owner'
    or (public.app_org_role(organisation_id) = 'trainer' and role <> 'owner')
  );

-- Same rank on changing a membership, for the same reason: a trainer who
-- could update an owner's row could make themselves one.
drop policy if exists memberships_update on public.memberships;
create policy memberships_update on public.memberships
  for update to authenticated
  using (
    public.app_is_platform_admin()
    or public.app_org_role(organisation_id) = 'owner'
    or (public.app_org_role(organisation_id) = 'trainer' and role = 'trainee')
  )
  with check (
    public.app_is_platform_admin()
    or public.app_org_role(organisation_id) = 'owner'
    or (public.app_org_role(organisation_id) = 'trainer' and role = 'trainee')
  );

drop policy if exists memberships_delete on public.memberships;
create policy memberships_delete on public.memberships
  for delete to authenticated
  using (
    public.app_is_platform_admin()
    or public.app_org_role(organisation_id) = 'owner'
    or (public.app_org_role(organisation_id) = 'trainer' and role = 'trainee')
  );

-- memberships_write had the same gap: any staff could insert any role
-- directly, bypassing invitations entirely.
drop policy if exists memberships_write on public.memberships;
create policy memberships_write on public.memberships
  for insert to authenticated
  with check (
    public.app_is_platform_admin()
    or public.app_org_role(organisation_id) = 'owner'
    or (public.app_org_role(organisation_id) = 'trainer' and role = 'trainee')
  );
