-- A guest reviewer's own CPR practice counts inside their sandbox.
--
-- The camera app (Flutter, /app/) uploads each session summary to
-- product_sessions under a random per-device id (dev_ + 32 hex). The React
-- product on the same origin can read that id, and this function copies the
-- guest's recent sessions into training_sessions for their sandbox, rosters
-- them on a real shift, and recomputes risk — so the reviewer sees their own
-- session move an alert. Only anonymous guests, only their own sandbox.

alter table public.training_sessions add column if not exists source_session_id text;
create unique index if not exists training_sessions_source_uidx
  on public.training_sessions (source_session_id) where source_session_id is not null;

create or replace function public.app_claim_guest_sessions(p_device text)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_new int := 0;
  v_latest jsonb;
begin
  if v_uid is null or not public.app_demo_guard() then
    return jsonb_build_object('error', 'guests_only');
  end if;

  select o.id into v_org from organisations o
    join memberships m on m.organisation_id = o.id and m.user_id = v_uid and m.status = 'active'
   where o.is_demo limit 1;
  if v_org is null then
    return jsonb_build_object('error', 'no_sandbox');
  end if;

  -- Roster the guest on the night shift of the site with no named lead.
  insert into site_staff (site_id, organisation_id, label, shift, user_id)
  select s.id, v_org, 'You (guest reviewer)', 'night', v_uid
    from sites s
   where s.organisation_id = v_org and s.name like 'Nyagatare%'
     and not exists (select 1 from site_staff x where x.user_id = v_uid and x.organisation_id = v_org)
   limit 1;

  if p_device ~ '^dev_[0-9a-f]{32}$' then
    insert into training_sessions (user_id, organisation_id, course_id, started_at, ended_at,
      duration_seconds, language, total_compressions, mean_bpm, mean_depth_cm, cpr_fraction,
      quality_score, score, passed, error_rates, source_session_id)
    select v_uid, v_org, 'cpr',
           coalesce(ps.started_at, ps.received_at), coalesce(ps.ended_at, ps.received_at),
           greatest(coalesce(ps.duration_seconds, 0), 0), ps.language,
           greatest(coalesce(ps.total_compressions, 0), 0), ps.mean_bpm, ps.mean_depth_cm, ps.cpr_fraction,
           ps.quality_score,
           least(100, greatest(0, round(coalesce(ps.quality_score, 0))))::int,
           coalesce(ps.quality_score, 0) >= 60,
           '{}'::jsonb, ps.session_id
      from product_sessions ps
     where ps.device_id = p_device
       and ps.received_at > now() - interval '6 hours'
       and ps.session_id is not null
    on conflict (source_session_id) where source_session_id is not null do nothing;
    get diagnostics v_new = row_count;
  end if;

  perform public.app_compute_org_risk(v_org);

  select to_jsonb(t) into v_latest from (
    select ts.score, ts.passed, ts.total_compressions, ts.mean_bpm, ts.duration_seconds, ts.ended_at
      from training_sessions ts
     where ts.user_id = v_uid and ts.organisation_id = v_org
     order by ts.ended_at desc limit 1) t;

  return jsonb_build_object('claimed', v_new, 'latest', v_latest);
end $$;

revoke execute on function public.app_claim_guest_sessions(text) from public, anon;
grant  execute on function public.app_claim_guest_sessions(text) to authenticated;
