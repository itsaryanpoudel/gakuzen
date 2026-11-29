-- =====================================================================
-- Gakuzen — Events & Announcements
--
-- * Admins manage challenges, events and announcements for everyone,
--   selected classes or selected students (Admin → Events & Announcements).
-- * Teachers can send announcements ("messages") to their own classes or
--   to students in their classes — nothing else.
-- * Students see only published entries meant for them, and press
--   "OK, got it" when confirmation is required. Senders see who has
--   confirmed and who hasn't yet.
--
-- HOW TO RUN: Supabase → SQL Editor → paste → Run (after 0001–0005).
-- =====================================================================

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 150),
  description text not null default '' check (length(description) <= 5000),
  category text not null check (category in ('challenge', 'event', 'announcement')),
  -- Path of the optional image in the "event-images" storage bucket.
  image_path text check (image_path is null or image_path ~ '^[A-Za-z0-9/_.-]{1,200}$'),
  reward_credits int check (reward_credits is null or reward_credits between 1 and 100000),
  starts_at timestamptz,
  ends_at timestamptz,
  publish_at timestamptz not null default now(),
  audience text not null check (audience in ('everyone', 'classes', 'students')),
  requires_confirmation boolean not null default false,
  confirm_by timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'completed')),
  created_by uuid references public.profiles (id) on delete set null,
  created_by_role text not null check (created_by_role in ('admin', 'teacher')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  constraint events_dates_ok check (ends_at is null or starts_at is null or ends_at >= starts_at)
);
create index events_list_idx on public.events (status, publish_at desc);
create index events_creator_idx on public.events (created_by);

-- Which classes / students an entry is for (audience = classes / students).
create table public.event_targets (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  student_id uuid references public.profiles (id) on delete cascade,
  constraint event_targets_one_kind check ((class_id is null) <> (student_id is null))
);
create unique index event_targets_class_uq on public.event_targets (event_id, class_id) where class_id is not null;
create unique index event_targets_student_uq on public.event_targets (event_id, student_id) where student_id is not null;
create index event_targets_student_idx on public.event_targets (student_id) where student_id is not null;
create index event_targets_class_idx on public.event_targets (class_id) where class_id is not null;

-- "OK, got it" presses.
create table public.event_confirmations (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Is the entry addressed to this user (ignores status/dates)?
create function public._event_targets_user(p_event uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event
      and (
        e.audience = 'everyone'
        or exists (select 1 from public.event_targets t where t.event_id = e.id and t.student_id = p_user)
        or exists (
          select 1 from public.event_targets t
          join public.class_members m on m.class_id = t.class_id
          where t.event_id = e.id and m.student_id = p_user
        )
      )
  );
$$;

create function public._event_owner(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.events where id = p_event and created_by = auth.uid());
$$;

-- Can the caller see this entry? Admins: all. Senders: their own.
-- Everyone else: published/completed, publication date reached, and
-- addressed to them.
create function public.event_visible(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or public._event_owner(p_event)
    or exists (
      select 1 from public.events e
      where e.id = p_event
        and e.status in ('published', 'completed')
        and e.publish_at <= now()
        and public._event_targets_user(e.id, auth.uid())
    );
$$;

-- People an entry is addressed to (for "Confirmed X / Y").
-- "Everyone" means every active account except admins and the sender.
create function public._event_recipients(p_event uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.events e
  join public.profiles p on p.status = 'active'
  where e.id = p_event
    and p.id is distinct from e.created_by
    and (
      (e.audience = 'everyone' and p.role <> 'admin')
      or (e.audience <> 'everyone' and public._event_targets_user(e.id, p.id))
    );
$$;

-- Caller may manage (edit/publish/delete/see confirmations of) the entry.
create function public._can_manage_event(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1 from public.events e
    join public.profiles p on p.id = auth.uid()
    where e.id = p_event and e.created_by = auth.uid()
      and p.role = 'teacher' and p.status = 'active'
  );
$$;

create function public._parse_ts(p jsonb, p_key text)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select nullif(trim(coalesce(p ->> p_key, '')), '')::timestamptz;
$$;

-- ---------------------------------------------------------------------
-- Create / update (admins: anything; teachers: announcements to their
-- own classes or students only)
-- p: {title, description, category, image_path, reward_credits,
--     starts_at, ends_at, publish_at, audience, class_ids[], student_ids[],
--     requires_confirmation, confirm_by, status}
-- ---------------------------------------------------------------------
create function public.save_event(p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_role text;
  v_admin boolean;
  v_id uuid := p_id;
  v_title text := trim(coalesce(p ->> 'title', ''));
  v_desc text := coalesce(p ->> 'description', '');
  v_category text := coalesce(p ->> 'category', 'announcement');
  v_audience text := coalesce(p ->> 'audience', 'everyone');
  v_status text := coalesce(p ->> 'status', 'draft');
  v_image text := nullif(trim(coalesce(p ->> 'image_path', '')), '');
  v_reward int := nullif(trim(coalesce(p ->> 'reward_credits', '')), '')::int;
  v_starts timestamptz := public._parse_ts(p, 'starts_at');
  v_ends timestamptz := public._parse_ts(p, 'ends_at');
  v_publish timestamptz := coalesce(public._parse_ts(p, 'publish_at'), now());
  v_confirm boolean := coalesce((p ->> 'requires_confirmation')::boolean, false);
  v_confirm_by timestamptz := public._parse_ts(p, 'confirm_by');
  v_classes uuid[] := coalesce(array(select (jsonb_array_elements_text(coalesce(p -> 'class_ids', '[]'::jsonb)))::uuid), '{}');
  v_students uuid[] := coalesce(array(select (jsonb_array_elements_text(coalesce(p -> 'student_ids', '[]'::jsonb)))::uuid), '{}');
  v_old public.events;
begin
  select role into v_role from public.profiles where id = v_uid;
  v_admin := v_role = 'admin';
  if not v_admin and v_role <> 'teacher' then
    raise exception 'teacher_only' using errcode = '42501';
  end if;

  if length(v_title) < 1 or length(v_title) > 150 then
    raise exception 'invalid_title';
  end if;
  if v_status not in ('draft', 'published', 'completed') then
    raise exception 'invalid_status';
  end if;
  if v_audience not in ('everyone', 'classes', 'students') then
    raise exception 'invalid_audience';
  end if;
  if v_ends is not null and v_starts is not null and v_ends < v_starts then
    raise exception 'invalid_dates';
  end if;

  -- Teachers: plain messages to their own classes/students only.
  if not v_admin then
    v_category := 'announcement';
    v_image := null;
    v_reward := null;
    if v_audience = 'everyone' then
      raise exception 'teacher_audience';
    end if;
    if exists (
      select 1 from unnest(v_classes) c
      where not exists (select 1 from public.classes k where k.id = c and k.teacher_id = v_uid)
    ) then
      raise exception 'teacher_audience';
    end if;
    if exists (select 1 from unnest(v_students) s where not public.teaches(s)) then
      raise exception 'teacher_audience';
    end if;
  end if;

  if v_audience = 'classes' then
    v_students := '{}';
    if cardinality(v_classes) = 0 or exists (select 1 from unnest(v_classes) c where not exists (select 1 from public.classes k where k.id = c)) then
      raise exception 'choose_audience';
    end if;
  elsif v_audience = 'students' then
    v_classes := '{}';
    if cardinality(v_students) = 0 or exists (select 1 from unnest(v_students) s where not exists (select 1 from public.profiles x where x.id = s)) then
      raise exception 'choose_audience';
    end if;
  else
    v_classes := '{}';
    v_students := '{}';
  end if;

  if v_id is null then
    insert into public.events (title, description, category, image_path, reward_credits, starts_at, ends_at,
      publish_at, audience, requires_confirmation, confirm_by, status, created_by, created_by_role, updated_by)
    values (v_title, v_desc, v_category, v_image, v_reward, v_starts, v_ends, v_publish, v_audience,
      v_confirm, v_confirm_by, v_status, v_uid, case when v_admin then 'admin' else 'teacher' end, v_uid)
    returning id into v_id;
  else
    select * into v_old from public.events where id = v_id for update;
    if not found or not public._can_manage_event(v_id) then
      raise exception 'event_not_found';
    end if;
    -- A draft that is published now counts as new (unless it is scheduled for later).
    if v_old.status = 'draft' and v_status <> 'draft' and v_publish < now() then
      v_publish := now();
    end if;
    update public.events
    set title = v_title, description = v_desc,
        category = case when v_admin then v_category else v_old.category end,
        image_path = case when v_admin then v_image else v_old.image_path end,
        reward_credits = case when v_admin then v_reward else v_old.reward_credits end,
        starts_at = v_starts, ends_at = v_ends, publish_at = v_publish, audience = v_audience,
        requires_confirmation = v_confirm, confirm_by = v_confirm_by, status = v_status,
        updated_at = now(), updated_by = v_uid
    where id = v_id;
    delete from public.event_targets where event_id = v_id;
  end if;

  insert into public.event_targets (event_id, class_id) select v_id, c from unnest(v_classes) c;
  insert into public.event_targets (event_id, student_id) select v_id, s from unnest(v_students) s;

  if v_admin then
    perform public.log_admin_action(case when p_id is null then 'create_event' else 'update_event' end, null, null,
      jsonb_build_object('event_id', v_id, 'title', v_title, 'category', v_category, 'status', v_status, 'audience', v_audience));
  end if;
  return v_id;
end;
$$;

-- Publish / unpublish (back to draft) / complete.
create function public.set_event_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_user();
  if p_status not in ('draft', 'published', 'completed') then
    raise exception 'invalid_status';
  end if;
  if not public._can_manage_event(p_id) then
    raise exception 'event_not_found';
  end if;
  -- A draft that is published now counts as new (unless it is scheduled for later).
  update public.events
  set publish_at = case when status = 'draft' and p_status <> 'draft' and publish_at < now() then now() else publish_at end,
      status = p_status, updated_at = now(), updated_by = auth.uid()
  where id = p_id;
  if public.is_admin() then
    perform public.log_admin_action('set_event_status', null, null,
      jsonb_build_object('event_id', p_id, 'status', p_status, 'title', (select title from public.events where id = p_id)));
  end if;
end;
$$;

-- Deletes the entry; returns its image path so the image file can be removed too.
create function public.delete_event(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_e public.events;
begin
  perform public.require_active_user();
  if not public._can_manage_event(p_id) then
    raise exception 'event_not_found';
  end if;
  delete from public.events where id = p_id returning * into v_e;
  if public.is_admin() then
    perform public.log_admin_action('delete_event', null, null,
      jsonb_build_object('event_id', p_id, 'title', v_e.title, 'category', v_e.category));
  end if;
  return v_e.image_path;
end;
$$;

-- ---------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------

-- One entry with everything the detail page needs (null if not visible).
create function public.get_event(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_e public.events;
begin
  if not public.event_visible(p_id) then
    return null;
  end if;
  select * into v_e from public.events where id = p_id;
  return to_jsonb(v_e) || jsonb_build_object(
    'sender_username', (select username from public.profiles where id = v_e.created_by),
    'is_current', v_e.status = 'published' and (v_e.ends_at is null or v_e.ends_at >= now()),
    'is_recipient', v_e.publish_at <= now() and v_e.status <> 'draft' and public._event_targets_user(p_id, v_uid)
                    and v_e.created_by is distinct from v_uid,
    'confirmed_at', (select confirmed_at from public.event_confirmations where event_id = p_id and user_id = v_uid),
    'can_manage', public._can_manage_event(p_id),
    'class_ids', coalesce((select jsonb_agg(class_id) from public.event_targets where event_id = p_id and class_id is not null), '[]'::jsonb),
    'student_ids', coalesce((select jsonb_agg(student_id) from public.event_targets where event_id = p_id and student_id is not null), '[]'::jsonb)
  );
end;
$$;

-- The caller's own inbox. p_view: current | past | all.
create function public.my_events(p_view text default 'current', p_limit int default 50)
returns table (
  id uuid, title text, category text, image_path text, reward_credits int,
  starts_at timestamptz, ends_at timestamptz, publish_at timestamptz,
  requires_confirmation boolean, confirm_by timestamptz, status text,
  sender_role text, sender_username text, confirmed_at timestamptz, is_current boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  return query
  with mine as (
    select e.*, (e.status = 'published' and (e.ends_at is null or e.ends_at >= now())) as cur,
           c.confirmed_at as conf
    from public.events e
    left join public.event_confirmations c on c.event_id = e.id and c.user_id = v_uid
    where e.status in ('published', 'completed')
      and e.publish_at <= now()
      and e.created_by is distinct from v_uid
      and public._event_targets_user(e.id, v_uid)
  )
  select m.id, m.title, m.category, m.image_path, m.reward_credits, m.starts_at, m.ends_at, m.publish_at,
         m.requires_confirmation, m.confirm_by, m.status, m.created_by_role,
         (select pr.username from public.profiles pr where pr.id = m.created_by), m.conf, m.cur
  from mine m
  where coalesce(p_view, 'current') = 'all'
     or (p_view = 'current' and m.cur)
     or (p_view = 'past' and not m.cur)
  order by (m.cur and m.requires_confirmation and m.conf is null) desc,
           case when p_view = 'past' then coalesce(m.ends_at, m.publish_at) else m.publish_at end desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- Number of current entries still waiting for the caller's "OK".
create function public.my_pending_confirmations()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.my_events('current', 200) m
  where m.requires_confirmation and m.confirmed_at is null;
$$;

-- "OK, got it".
create function public.confirm_event(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_e public.events;
  v_at timestamptz;
begin
  select * into v_e from public.events where id = p_id;
  if not found or v_e.status = 'draft' or v_e.publish_at > now()
     or v_e.created_by is not distinct from v_uid
     or not public._event_targets_user(p_id, v_uid) then
    raise exception 'event_not_found';
  end if;
  if not v_e.requires_confirmation then
    raise exception 'confirmation_not_needed';
  end if;
  insert into public.event_confirmations (event_id, user_id) values (p_id, v_uid)
  on conflict do nothing;
  select confirmed_at into v_at from public.event_confirmations where event_id = p_id and user_id = v_uid;
  return v_at;
end;
$$;

-- Who has confirmed and who hasn't yet (admins, and the teacher who sent it).
create function public.event_confirmation_status(p_id uuid)
returns table (
  user_id uuid, username text, first_name text, last_name text, role text,
  class_names text, confirmed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_active_user();
  if not public._can_manage_event(p_id) then
    raise exception 'event_not_found';
  end if;
  return query
  select p.id, p.username, p.first_name, p.last_name, p.role,
         (select string_agg(k.name, ', ' order by k.name)
            from public.class_members m join public.classes k on k.id = m.class_id
            where m.student_id = p.id
              and (exists (select 1 from public.event_targets t where t.event_id = p_id and t.class_id = k.id)
                   or (public.is_admin() is false and k.teacher_id = auth.uid()))),
         c.confirmed_at
  from public._event_recipients(p_id) r
  join public.profiles p on p.id = r.user_id
  left join public.event_confirmations c on c.event_id = p_id and c.user_id = p.id
  order by c.confirmed_at is not null, p.last_name, p.first_name, p.username;
end;
$$;

-- Recipient / confirmed counts for a list of entries the caller manages.
create function public.event_counts(p_ids uuid[])
returns table (event_id uuid, recipients bigint, confirmed bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id,
         (select count(*) from public._event_recipients(e.id)),
         (select count(*) from public.event_confirmations c
            where c.event_id = e.id and c.user_id in (select user_id from public._event_recipients(e.id)))
  from public.events e
  where e.id = any (p_ids) and public._can_manage_event(e.id);
$$;

-- Admin: everything needed for the list page (filters + search).
create function public.admin_list_events(p_category text default null, p_status text default null, p_search text default null)
returns table (
  id uuid, title text, category text, status text, audience text, publish_at timestamptz,
  starts_at timestamptz, ends_at timestamptz, requires_confirmation boolean, reward_credits int,
  created_by_role text, sender_username text, target_summary text, image_path text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select e.id, e.title, e.category, e.status, e.audience, e.publish_at, e.starts_at, e.ends_at,
         e.requires_confirmation, e.reward_credits, e.created_by_role,
         (select pr.username from public.profiles pr where pr.id = e.created_by),
         case e.audience
           when 'everyone' then null
           when 'classes' then (select string_agg(k.name, ', ' order by k.name) from public.event_targets t
                                join public.classes k on k.id = t.class_id where t.event_id = e.id)
           else (select string_agg(p.username, ', ' order by p.username) from public.event_targets t
                 join public.profiles p on p.id = t.student_id where t.event_id = e.id)
         end,
         e.image_path
  from public.events e
  where (p_category is null or p_category = '' or e.category = p_category)
    and (p_status is null or p_status = '' or e.status = p_status)
    and (p_search is null or p_search = '' or e.title ilike '%' || p_search || '%')
  order by e.publish_at desc, e.created_at desc
  limit 500;
end;
$$;

-- Teacher: their own sent messages.
create function public.teacher_list_events()
returns table (
  id uuid, title text, status text, audience text, publish_at timestamptz,
  requires_confirmation boolean, confirm_by timestamptz, target_summary text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_teacher();
begin
  return query
  select e.id, e.title, e.status, e.audience, e.publish_at, e.requires_confirmation, e.confirm_by,
         case e.audience
           when 'classes' then (select string_agg(k.name, ', ' order by k.name) from public.event_targets t
                                join public.classes k on k.id = t.class_id where t.event_id = e.id)
           else (select string_agg(p.username, ', ' order by p.username) from public.event_targets t
                 join public.profiles p on p.id = t.student_id where t.event_id = e.id)
         end
  from public.events e
  where e.created_by = v_uid
  order by e.publish_at desc, e.created_at desc;
end;
$$;

-- Admin: give an entry's reward to chosen students (once each), using
-- the normal credit system. Returns {awarded, already, unknown[]}.
create function public.admin_award_event_reward(p_id uuid, p_usernames text[], p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_e public.events;
  v_name text;
  v_user uuid;
  v_awarded int := 0;
  v_already int := 0;
  v_unknown text[] := '{}';
begin
  select * into v_e from public.events where id = p_id;
  if not found then
    raise exception 'event_not_found';
  end if;
  if v_e.reward_credits is null then
    raise exception 'no_reward';
  end if;
  foreach v_name in array coalesce(p_usernames, '{}') loop
    v_name := lower(trim(v_name));
    continue when v_name = '';
    select id into v_user from public.profiles where username = v_name;
    if v_user is null then
      v_unknown := v_unknown || v_name;
      continue;
    end if;
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, admin_id, idempotency_key)
    values (v_user, v_e.reward_credits, v_e.reward_credits, 'admin_add',
            coalesce(nullif(trim(coalesce(p_reason, '')), ''), 'Reward: ' || v_e.title),
            'event:' || p_id, v_admin, 'event:' || p_id || ':' || v_user)
    on conflict (idempotency_key) do nothing;
    if found then
      v_awarded := v_awarded + 1;
      perform public.log_admin_action('award_event_reward', v_user, p_reason,
        jsonb_build_object('event_id', p_id, 'title', v_e.title, 'amount', v_e.reward_credits));
    else
      v_already := v_already + 1;
    end if;
  end loop;
  return jsonb_build_object('awarded', v_awarded, 'already', v_already, 'unknown', to_jsonb(v_unknown));
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security (reads only; all writes go through the functions)
-- ---------------------------------------------------------------------
alter table public.events enable row level security;
alter table public.event_targets enable row level security;
alter table public.event_confirmations enable row level security;

create policy "events visible to their audience, sender and admins" on public.events
  for select to authenticated using (public.event_visible(id));
create policy "targets visible to sender and admins" on public.event_targets
  for select to authenticated using (public.is_admin() or public._event_owner(event_id));
create policy "confirmations visible to self, sender and admins" on public.event_confirmations
  for select to authenticated using (user_id = auth.uid() or public._can_manage_event(event_id));

grant select on public.events, public.event_targets, public.event_confirmations to authenticated;

revoke execute on function
  public._event_targets_user(uuid, uuid), public._event_owner(uuid), public.event_visible(uuid),
  public._event_recipients(uuid), public._can_manage_event(uuid), public._parse_ts(jsonb, text),
  public.save_event(uuid, jsonb), public.set_event_status(uuid, text), public.delete_event(uuid),
  public.get_event(uuid), public.my_events(text, int), public.my_pending_confirmations(),
  public.confirm_event(uuid), public.event_confirmation_status(uuid), public.event_counts(uuid[]),
  public.admin_list_events(text, text, text), public.teacher_list_events(),
  public.admin_award_event_reward(uuid, text[], text)
from public, anon;

grant execute on function
  public.event_visible(uuid), public._event_owner(uuid), public._can_manage_event(uuid),
  public.save_event(uuid, jsonb), public.set_event_status(uuid, text), public.delete_event(uuid),
  public.get_event(uuid), public.my_events(text, int), public.my_pending_confirmations(),
  public.confirm_event(uuid), public.event_confirmation_status(uuid), public.event_counts(uuid[]),
  public.admin_list_events(text, text, text), public.teacher_list_events(),
  public.admin_award_event_reward(uuid, text[], text)
to authenticated;

-- ---------------------------------------------------------------------
-- Image storage: public bucket "event-images" (max 2 MB; JPG/PNG/WebP).
-- Anyone with the link can view an image; only admins can upload,
-- replace or delete. (Skipped automatically on databases without
-- Supabase Storage, e.g. the local test database.)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('event-images', 'event-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$create policy "admins upload event images" on storage.objects
      for insert to authenticated with check (bucket_id = 'event-images' and public.is_admin())$p$;
    execute $p$create policy "admins update event images" on storage.objects
      for update to authenticated using (bucket_id = 'event-images' and public.is_admin())$p$;
    execute $p$create policy "admins delete event images" on storage.objects
      for delete to authenticated using (bucket_id = 'event-images' and public.is_admin())$p$;
  end if;
end;
$$;
