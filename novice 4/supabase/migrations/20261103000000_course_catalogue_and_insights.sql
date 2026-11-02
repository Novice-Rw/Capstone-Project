-- Course catalogue, templates, paid release, and organisation insights.

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Templates
-- ─────────────────────────────────────────────────────────────────────────
-- A template is the shape of an assessment, not a course. Three exist
-- because there are three ways this system can judge a technique, and a new
-- course has to be one of them — otherwise there is no model to score it.

create table if not exists public.course_templates (
  id              text primary key,
  name            text not null,
  description     text not null,
  assessment_mode text not null check (assessment_mode in ('continuous','sequence','guidance')),
  default_rubric  jsonb not null default '{}'::jsonb
);

insert into public.course_templates (id, name, description, assessment_mode, default_rubric) values
  ('continuous-technique',
   'Continuous technique',
   'Scored every frame while the trainee performs: rate, depth, recoil, posture. For techniques that are done repeatedly until help arrives.',
   'continuous',
   '{"targets":{"rate_bpm":[100,120],"depth_cm":[5,6]},"pass_score":70}'::jsonb),
  ('ordered-sequence',
   'Ordered sequence',
   'Scored as a series of positions that must happen in order. For techniques that are a procedure rather than a rhythm.',
   'sequence',
   '{"pass_score":70,"allow_out_of_order":false}'::jsonb),
  ('guided-checklist',
   'Guided checklist',
   'Coaching and recognition without a numeric score. For knowledge a responder needs before they touch anyone.',
   'guidance',
   '{"pass_score":0}'::jsonb)
on conflict (id) do nothing;

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Courses become a real catalogue
-- ─────────────────────────────────────────────────────────────────────────
-- is_live was a boolean, which cannot express "announced but not ready".
-- A trainee should see what is coming, not an empty list.

alter table public.courses
  add column if not exists description text,
  add column if not exists status      text not null default 'draft',
  add column if not exists sort_order  integer not null default 100,
  add column if not exists template_id text references public.course_templates(id),
  add column if not exists rubric      jsonb not null default '{}'::jsonb,
  add column if not exists created_by  uuid references auth.users(id),
  add column if not exists created_at_tz timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'courses_status_check') then
    alter table public.courses add constraint courses_status_check
      check (status in ('draft','coming_soon','live'));
  end if;
end $$;

-- Carry the old boolean across, then keep the two in step so anything still
-- reading is_live cannot disagree with status.
update public.courses set status = case when is_live then 'live' else 'coming_soon' end
 where status = 'draft';

update public.courses set
  template_id = case assessment_mode
                  when 'continuous' then 'continuous-technique'
                  when 'sequence'   then 'ordered-sequence'
                  else 'guided-checklist' end,
  description = coalesce(description, case id
      when 'cpr'      then 'Chest compressions scored on rate, depth, recoil and posture, with spoken coaching in English or Kinyarwanda.'
      when 'recovery' then 'Placing an unresponsive but breathing person on their side, scored as an ordered sequence.'
      when 'bleeding' then 'Direct pressure, packing and tourniquet use for life-threatening bleeding.'
      else null end),
  sort_order = case id when 'cpr' then 10 when 'recovery' then 20 when 'bleeding' then 30 else 100 end
 where template_id is null;

create or replace function public.app_sync_course_is_live()
returns trigger language plpgsql as $$
begin
  new.is_live := (new.status = 'live');
  return new;
end $$;

drop trigger if exists on_course_status_change on public.courses;
create trigger on_course_status_change
  before insert or update on public.courses
  for each row execute function public.app_sync_course_is_live();

-- Everyone signed in may read the catalogue, but a draft is Novice's
-- working copy and should not appear to anyone else.
drop policy if exists courses_read on public.courses;
create policy courses_read on public.courses
  for select to authenticated
  using (status <> 'draft' or public.app_is_platform_admin());

grant insert, update, delete on public.courses to authenticated;
grant select on public.course_templates to authenticated;

alter table public.course_templates enable row level security;
drop policy if exists course_templates_read on public.course_templates;
create policy course_templates_read on public.course_templates
  for select to authenticated using (true);

-- ─────────────────────────────────────────────────────────────────────────
-- 3. Releasing a course requires a paying organisation
-- ─────────────────────────────────────────────────────────────────────────
-- app_can_train already refuses to start a session for an unentitled
-- organisation. Blocking the release itself as well means the owner finds
-- out when they try to release, not when a trainee cannot start.

drop policy if exists org_courses_write on public.organisation_courses;
create policy org_courses_release on public.organisation_courses
  for insert to authenticated
  with check (
    public.app_is_platform_admin()
    or (public.app_is_org_staff(organisation_id) and public.app_org_entitled(organisation_id))
  );
create policy org_courses_withdraw on public.organisation_courses
  for delete to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());
create policy org_courses_adjust on public.organisation_courses
  for update to authenticated
  using (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin())
  with check (public.app_is_org_staff(organisation_id) or public.app_is_platform_admin());

-- A draft or coming-soon course cannot be released by anyone.
create or replace function public.app_guard_release()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.courses c where c.id = new.course_id and c.status = 'live') then
    raise exception 'course % is not live and cannot be released', new.course_id;
  end if;
  return new;
end $$;

drop trigger if exists on_organisation_course_release on public.organisation_courses;
create trigger on_organisation_course_release
  before insert on public.organisation_courses
  for each row execute function public.app_guard_release();

-- app_can_train read is_live directly; point it at status so there is one
-- source of truth.
create or replace function public.app_can_train(p_org uuid, p_course text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.app_email_verified()
     and public.app_is_org_member(p_org)
     and public.app_org_entitled(p_org)
     and exists (
       select 1 from public.organisation_courses oc
        join public.courses c on c.id = oc.course_id
        where oc.organisation_id = p_org and oc.course_id = p_course
          and c.status = 'live'
     );
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 4. Insights
-- ─────────────────────────────────────────────────────────────────────────
-- The model already produces a distribution of what went wrong per session
-- (SessionModel.errorRates: bent_elbows, hand_too_high, and so on). Storing
-- it is what turns a list of scores into something an employer can act on —
-- "half your people lean instead of stacking over the chest" is a training
-- decision; "mean score 68" is not.

alter table public.training_sessions
  add column if not exists error_rates jsonb not null default '{}'::jsonb;

create or replace function public.app_org_insights(p_org uuid, p_days integer default 90)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  result jsonb;
  since  timestamptz := now() - make_interval(days => greatest(p_days, 1));
begin
  if not (public.app_is_org_staff(p_org) or public.app_is_platform_admin()) then
    return jsonb_build_object('error', 'not_authorised');
  end if;

  select jsonb_build_object(
    'sessions',      count(*),
    'people',        count(distinct user_id),
    'passed',        count(*) filter (where passed),
    'mean_score',    round(avg(score)::numeric, 1),
    'mean_bpm',      round(avg(mean_bpm)::numeric, 1),
    'mean_depth_cm', round(avg(mean_depth_cm)::numeric, 2),
    'bands', jsonb_build_object(
      'strong',   count(*) filter (where score >= 80),
      'adequate', count(*) filter (where score >= 60 and score < 80),
      'weak',     count(*) filter (where score < 60)
    ),
    'by_course', coalesce((
      select jsonb_agg(jsonb_build_object('course_id', t.course_id, 'sessions', t.n,
                                          'mean_score', round(t.avg_score::numeric, 1)))
        from (select course_id, count(*) n, avg(score) avg_score
                from public.training_sessions
               where organisation_id = p_org and created_at >= since
               group by course_id) t
    ), '[]'::jsonb),
    'weekly', coalesce((
      select jsonb_agg(jsonb_build_object('week', t.wk, 'sessions', t.n) order by t.wk)
        from (select date_trunc('week', created_at)::date wk, count(*) n
                from public.training_sessions
               where organisation_id = p_org and created_at >= since
               group by 1) t
    ), '[]'::jsonb),
    -- What the classifier actually flags, averaged across sessions. This is
    -- the part that tells a trainer what to teach next.
    'faults', coalesce((
      select jsonb_agg(jsonb_build_object('label', t.k, 'mean_rate', round(t.v::numeric, 3))
                       order by t.v desc)
        from (select e.key k, avg((e.value)::text::numeric) v
                from public.training_sessions s,
                     lateral jsonb_each(s.error_rates) e
               where s.organisation_id = p_org and s.created_at >= since
               group by e.key
               having avg((e.value)::text::numeric) > 0
               limit 8) t
    ), '[]'::jsonb)
  ) into result
  from public.training_sessions
  where organisation_id = p_org and created_at >= since;

  return result;
end $$;

revoke all on function public.app_org_insights(uuid, integer) from anon, public;
grant execute on function public.app_org_insights(uuid, integer) to authenticated;
