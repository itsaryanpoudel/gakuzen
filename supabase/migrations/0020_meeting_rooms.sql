-- =====================================================================
-- 0020: Meeting rooms (owner, Dec 2026)
-- =====================================================================
-- Group chat rooms that only admins can create and close.
--
-- - Who is in a room: whole roles (students, teachers, admins and any role
--   added later) and/or chosen people (username search). Roles are "live":
--   someone who gets the role later is in the room too. Admins can always
--   open every room.
-- - Text and emoji only, up to 1,000 characters per message (no pictures,
--   to keep the database small). At most 20 messages a minute per person
--   and 5,000 messages per room.
-- - Messages stay until an admin closes the room. Closing locks it: nobody
--   can write and members no longer see it. The admin then downloads the
--   PDF, and only after that can "Erase from server" delete the room and all
--   its messages for good. Until it is erased, a closed room can be reopened.
--   After erasing, one line stays in the Admin Log (title, dates, counts),
--   never the messages themselves.
-- - Admins can delete a single message and change who is in an open room.
-- - No table access for users: everything goes through these functions.
--
-- Safe to run more than once. Changes no existing data.

create table if not exists public.meeting_rooms (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  description text check (description is null or char_length(description) <= 500),
  -- role keys (public.roles) whose members are in the room, "live"
  audience_roles text[] not null default '{}' check (cardinality(audience_roles) <= 50),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references public.profiles (id) on delete set null,
  -- when the admin downloaded the PDF after closing (needed before erasing)
  exported_at timestamptz
);

-- People added by name (on top of the roles).
create table if not exists public.meeting_room_people (
  room_id uuid not null references public.meeting_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists meeting_room_people_user on public.meeting_room_people (user_id);

create table if not exists public.meeting_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.meeting_rooms (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  -- kept with the message so the PDF still shows who wrote it
  username text not null,
  role text not null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists meeting_messages_room on public.meeting_messages (room_id, id);
create index if not exists meeting_messages_user_time on public.meeting_messages (user_id, created_at);

-- The last message each person has seen in a room (for the red dot).
create table if not exists public.meeting_reads (
  room_id uuid not null references public.meeting_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_id bigint not null default 0,
  primary key (room_id, user_id)
);

alter table public.meeting_rooms enable row level security;
alter table public.meeting_room_people enable row level security;
alter table public.meeting_messages enable row level security;
alter table public.meeting_reads enable row level security;
revoke all on public.meeting_rooms from anon, authenticated;
revoke all on public.meeting_room_people from anon, authenticated;
revoke all on public.meeting_messages from anon, authenticated;
revoke all on public.meeting_reads from anon, authenticated;

-- ---------------------------------------------------------------------
-- Helpers (internal)
-- ---------------------------------------------------------------------

-- Is this (active) person in the room: an admin, has one of its roles, or added by name?
create or replace function public._meeting_can_join(p_room uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.meeting_rooms r
    join public.profiles p on p.id = p_user
    where r.id = p_room and p.status = 'active'
      and (p.role = 'admin' or p.role = any (r.audience_roles)
           or exists (select 1 from public.meeting_room_people m where m.room_id = r.id and m.user_id = p_user))
  );
$$;

-- How many active people can open the room (admins included).
create or replace function public._meeting_people_count(p_room uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.meeting_rooms r
  join public.profiles p on p.status = 'active'
  where r.id = p_room
    and (p.role = 'admin' or p.role = any (r.audience_roles)
         or exists (select 1 from public.meeting_room_people m where m.room_id = r.id and m.user_id = p.id));
$$;

-- The room, if this person may read it: members only while it is open,
-- admins always. Raises meeting_not_found / meeting_closed.
create or replace function public._meeting_room_for(p_room uuid, p_me uuid)
returns public.meeting_rooms
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_room public.meeting_rooms;
begin
  select * into v_room from public.meeting_rooms where id = p_room;
  if not found or not public._meeting_can_join(p_room, p_me) then
    raise exception 'meeting_not_found';
  end if;
  if v_room.status <> 'open' and not exists (select 1 from public.profiles where id = p_me and role = 'admin') then
    raise exception 'meeting_closed';
  end if;
  return v_room;
end;
$$;

-- One message as the chat shows it.
create or replace function public._meeting_message_json(
  p_id bigint, p_username text, p_role text, p_body text, p_at timestamptz, p_user uuid, p_me uuid
)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object('id', p_id, 'username', p_username, 'role', p_role, 'body', p_body,
                            'at', p_at, 'mine', coalesce(p_user = p_me, false));
$$;

revoke all on function public._meeting_can_join(uuid, uuid) from public, anon, authenticated;
revoke all on function public._meeting_people_count(uuid) from public, anon, authenticated;
revoke all on function public._meeting_room_for(uuid, uuid) from public, anon, authenticated;
revoke all on function public._meeting_message_json(bigint, text, text, text, timestamptz, uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Members: my rooms, one room, send, mark as read, red dot
-- ---------------------------------------------------------------------

-- Open rooms I am in, most recent activity first.
create or replace function public.my_meeting_rooms()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  return coalesce((
    select jsonb_agg(x.j order by x.last_at desc)
    from (
      select coalesce(lm.created_at, r.created_at) as last_at,
             jsonb_build_object(
               'id', r.id, 'title', r.title, 'description', r.description, 'created_at', r.created_at,
               'last_at', lm.created_at, 'last_username', lm.username, 'last_body', left(lm.body, 90),
               'messages', (select count(*) from public.meeting_messages m where m.room_id = r.id)::int,
               'unread', (select count(*) from public.meeting_messages m
                          where m.room_id = r.id and m.id > coalesce(rd.last_read_id, 0)
                            and m.user_id is distinct from v_me)::int
             ) as j
      from public.meeting_rooms r
      left join public.meeting_reads rd on rd.room_id = r.id and rd.user_id = v_me
      left join lateral (
        select m.username, m.body, m.created_at from public.meeting_messages m
        where m.room_id = r.id order by m.id desc limit 1
      ) lm on true
      where r.status = 'open' and public._meeting_can_join(r.id, v_me)
    ) x
  ), '[]'::jsonb);
end;
$$;

-- A room and its messages: the latest 300, or (p_after > 0) the ones
-- newer than message p_after — the chat asks every few seconds.
create or replace function public.meeting_room(p_room uuid, p_after bigint default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_room public.meeting_rooms := public._meeting_room_for(p_room, v_me);
begin
  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room.id, 'title', v_room.title, 'description', v_room.description,
      'status', v_room.status, 'created_at', v_room.created_at,
      'people', public._meeting_people_count(v_room.id)
    ),
    'is_admin', exists (select 1 from public.profiles where id = v_me and role = 'admin'),
    'messages', coalesce((
      select jsonb_agg(public._meeting_message_json(m.id, m.username, m.role, m.body, m.created_at, m.user_id, v_me) order by m.id)
      from (
        select * from public.meeting_messages
        where room_id = v_room.id and id > greatest(coalesce(p_after, 0), 0)
        order by id desc limit 300
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

-- Send a message (text and emoji). Returns the saved message.
create or replace function public.send_meeting_message(p_room uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_room public.meeting_rooms := public._meeting_room_for(p_room, v_me);
  -- no control characters; at most one empty line in a row
  v_body text := btrim(regexp_replace(
                   regexp_replace(replace(coalesce(p_body, ''), E'\r', ''), E'[\\x01-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]', '', 'g'),
                   E'\n{3,}', E'\n\n', 'g'), E' \n\t');
  v_msg public.meeting_messages;
begin
  if v_room.status <> 'open' then
    raise exception 'meeting_closed';
  end if;
  if v_body = '' then
    raise exception 'invalid_request';
  end if;
  if char_length(v_body) > 1000 then
    raise exception 'message_too_long';
  end if;
  if (select count(*) from public.meeting_messages
      where user_id = v_me and room_id = p_room and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'meeting_slow_down';
  end if;
  if (select count(*) from public.meeting_messages where room_id = p_room) >= 5000 then
    raise exception 'meeting_full';
  end if;
  insert into public.meeting_messages (room_id, user_id, username, role, body)
  select p_room, v_me, p.username, p.role, v_body from public.profiles p where p.id = v_me
  returning * into v_msg;
  insert into public.meeting_reads (room_id, user_id, last_read_id) values (p_room, v_me, v_msg.id)
  on conflict (room_id, user_id) do update set last_read_id = greatest(public.meeting_reads.last_read_id, excluded.last_read_id);
  return public._meeting_message_json(v_msg.id, v_msg.username, v_msg.role, v_msg.body, v_msg.created_at, v_msg.user_id, v_me);
end;
$$;

-- "I have seen everything up to message p_last."
create or replace function public.mark_meeting_read(p_room uuid, p_last bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_room public.meeting_rooms := public._meeting_room_for(p_room, v_me);
  v_last bigint := least(greatest(coalesce(p_last, 0), 0),
                         coalesce((select max(id) from public.meeting_messages where room_id = v_room.id), 0));
begin
  insert into public.meeting_reads (room_id, user_id, last_read_id) values (v_room.id, v_me, v_last)
  on conflict (room_id, user_id) do update set last_read_id = greatest(public.meeting_reads.last_read_id, excluded.last_read_id);
end;
$$;

-- For the header: how many open rooms I am in, and how many have messages
-- I haven't seen (the red dot on MENU → Meeting rooms).
create or replace function public.my_meeting_counts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'rooms', count(*)::int,
    'unread', (count(*) filter (where exists (
      select 1 from public.meeting_messages m
      where m.room_id = r.id and m.user_id is distinct from auth.uid()
        and m.id > coalesce((select rd.last_read_id from public.meeting_reads rd
                             where rd.room_id = r.id and rd.user_id = auth.uid()), 0)
    )))::int
  )
  from public.meeting_rooms r
  where r.status = 'open' and auth.uid() is not null and public._meeting_can_join(r.id, auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Admins: find people, list, create / edit, close, reopen, PDF, erase
-- ---------------------------------------------------------------------

-- Username or name search for "Add people" (2+ letters; up to 20 people).
create or replace function public.admin_find_people(p_q text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(btrim(coalesce(p_q, '')));
begin
  perform public.require_admin();
  if char_length(v_q) < 2 or char_length(v_q) > 60 then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name), 'role', p.role)
                     order by (p.username = v_q) desc, (left(p.username, char_length(v_q)) = v_q) desc, p.username)
    from (
      select * from public.profiles p
      where p.status = 'active'
        and (position(v_q in p.username) > 0 or position(v_q in lower(p.first_name || ' ' || p.last_name)) > 0)
      order by (p.username = v_q) desc, (left(p.username, char_length(v_q)) = v_q) desc, p.username
      limit 20
    ) p
  ), '[]'::jsonb);
end;
$$;

-- Every room that has not been erased.
create or replace function public.admin_meeting_rooms()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'title', r.title, 'description', r.description, 'status', r.status,
      'roles', to_jsonb(r.audience_roles),
      'named', (select count(*) from public.meeting_room_people m where m.room_id = r.id)::int,
      'people', public._meeting_people_count(r.id),
      'messages', (select count(*) from public.meeting_messages m where m.room_id = r.id)::int,
      'last_at', (select max(m.created_at) from public.meeting_messages m where m.room_id = r.id),
      'created_at', r.created_at, 'closed_at', r.closed_at, 'exported_at', r.exported_at
    ) order by (r.status = 'open') desc, r.created_at desc)
    from public.meeting_rooms r
  ), '[]'::jsonb);
end;
$$;

-- One room for the edit form: title, description, roles and named people.
create or replace function public.admin_get_meeting_room(p_room uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_room public.meeting_rooms;
begin
  perform public.require_admin();
  select * into v_room from public.meeting_rooms where id = p_room;
  if not found then
    raise exception 'meeting_not_found';
  end if;
  return jsonb_build_object(
    'id', v_room.id, 'title', v_room.title, 'description', v_room.description, 'status', v_room.status,
    'roles', to_jsonb(v_room.audience_roles), 'created_at', v_room.created_at,
    'closed_at', v_room.closed_at, 'exported_at', v_room.exported_at,
    'people', public._meeting_people_count(v_room.id),
    'messages', (select count(*) from public.meeting_messages m where m.room_id = v_room.id)::int,
    'named', coalesce((
      select jsonb_agg(jsonb_build_object('username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name), 'role', p.role)
                       order by p.username)
      from public.meeting_room_people m join public.profiles p on p.id = m.user_id
      where m.room_id = v_room.id
    ), '[]'::jsonb)
  );
end;
$$;

-- Create (p_id null) or edit an open room. Returns the room id.
create or replace function public.admin_save_meeting_room(
  p_id uuid, p_title text, p_description text, p_roles text[], p_usernames text[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_title text := btrim(coalesce(p_title, ''));
  v_desc text := nullif(btrim(coalesce(p_description, '')), '');
  v_roles text[] := coalesce((select array_agg(distinct r order by r) from unnest(coalesce(p_roles, '{}'::text[])) r
                              where coalesce(r, '') <> ''), '{}'::text[]);
  v_names text[] := coalesce((select array_agg(distinct lower(btrim(u))) from unnest(coalesce(p_usernames, '{}'::text[])) u
                              where btrim(coalesce(u, '')) <> ''), '{}'::text[]);
  v_missing text;
  v_id uuid;
begin
  if char_length(v_title) not between 1 and 80 then
    raise exception 'invalid_title';
  end if;
  if v_desc is not null and char_length(v_desc) > 500 then
    raise exception 'meeting_description_too_long';
  end if;
  if exists (select 1 from unnest(v_roles) r where not exists (select 1 from public.roles x where x.key = r)) then
    raise exception 'meeting_invalid_role';
  end if;
  if cardinality(v_names) > 500 then
    raise exception 'meeting_too_many_people';
  end if;
  select string_agg(n, ', ' order by n) into v_missing
  from unnest(v_names) n where not exists (select 1 from public.profiles p where p.username = n);
  if v_missing is not null then
    raise exception 'user_not_found: %', v_missing;
  end if;
  if cardinality(v_roles) = 0 and cardinality(v_names) = 0 then
    raise exception 'meeting_needs_people';
  end if;

  if p_id is null then
    if (select count(*) from public.meeting_rooms where status = 'open') >= 30 then
      raise exception 'meeting_room_limit';
    end if;
    insert into public.meeting_rooms (title, description, audience_roles, created_by)
    values (v_title, v_desc, v_roles, v_admin)
    returning id into v_id;
  else
    update public.meeting_rooms set title = v_title, description = v_desc, audience_roles = v_roles
    where id = p_id and status = 'open'
    returning id into v_id;
    if v_id is null then
      if exists (select 1 from public.meeting_rooms where id = p_id) then
        raise exception 'meeting_closed';
      end if;
      raise exception 'meeting_not_found';
    end if;
  end if;

  delete from public.meeting_room_people m
  where m.room_id = v_id and m.user_id not in (select p.id from public.profiles p where p.username = any (v_names));
  insert into public.meeting_room_people (room_id, user_id)
  select v_id, p.id from public.profiles p where p.username = any (v_names)
  on conflict do nothing;

  perform public.log_admin_action(
    case when p_id is null then 'meeting_room_created' else 'meeting_room_updated' end, null, null,
    jsonb_build_object('room', v_id, 'title', v_title, 'roles', to_jsonb(v_roles), 'named_people', cardinality(v_names))
  );
  return v_id;
end;
$$;

-- Close: nobody can write any more and members no longer see the room.
create or replace function public.admin_close_meeting_room(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_title text;
begin
  update public.meeting_rooms set status = 'closed', closed_at = now(), closed_by = v_admin, exported_at = null
  where id = p_room and status = 'open'
  returning title into v_title;
  if v_title is null then
    if exists (select 1 from public.meeting_rooms where id = p_room) then
      raise exception 'meeting_closed';
    end if;
    raise exception 'meeting_not_found';
  end if;
  perform public.log_admin_action('meeting_room_closed', null, null, jsonb_build_object('room', p_room, 'title', v_title));
end;
$$;

-- Reopen a closed room (possible until it is erased).
create or replace function public.admin_reopen_meeting_room(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  perform public.require_admin();
  update public.meeting_rooms set status = 'open', closed_at = null, closed_by = null, exported_at = null
  where id = p_room and status = 'closed'
  returning title into v_title;
  if v_title is null then
    raise exception 'meeting_not_found';
  end if;
  perform public.log_admin_action('meeting_room_reopened', null, null, jsonb_build_object('room', p_room, 'title', v_title));
end;
$$;

-- Everything the PDF needs: the room, who was in it, every message.
create or replace function public.admin_meeting_transcript(p_room uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_room public.meeting_rooms;
begin
  perform public.require_admin();
  select * into v_room from public.meeting_rooms where id = p_room;
  if not found then
    raise exception 'meeting_not_found';
  end if;
  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room.id, 'title', v_room.title, 'description', v_room.description, 'status', v_room.status,
      'roles', to_jsonb(v_room.audience_roles), 'created_at', v_room.created_at, 'closed_at', v_room.closed_at,
      'created_by', (select username from public.profiles where id = v_room.created_by),
      'closed_by', (select username from public.profiles where id = v_room.closed_by),
      'people', public._meeting_people_count(v_room.id)
    ),
    'named', coalesce((
      select jsonb_agg(p.username order by p.username)
      from public.meeting_room_people m join public.profiles p on p.id = m.user_id
      where m.room_id = v_room.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'username', m.username, 'role', m.role, 'body', m.body, 'at', m.created_at)
                       order by m.id)
      from public.meeting_messages m where m.room_id = v_room.id
    ), '[]'::jsonb)
  );
end;
$$;

-- The admin's device saved the PDF of a closed room: erasing is now allowed.
create or replace function public.admin_mark_meeting_exported(p_room uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.meeting_rooms;
begin
  perform public.require_admin();
  select * into v_room from public.meeting_rooms where id = p_room;
  if not found then
    raise exception 'meeting_not_found';
  end if;
  if v_room.status <> 'closed' then
    raise exception 'meeting_not_closed';
  end if;
  update public.meeting_rooms set exported_at = now() where id = p_room;
  perform public.log_admin_action('meeting_room_pdf', null, null, jsonb_build_object(
    'room', p_room, 'title', v_room.title,
    'messages', (select count(*) from public.meeting_messages m where m.room_id = p_room)));
  return now();
end;
$$;

-- Erase a closed room whose PDF was downloaded: the room, its people,
-- messages and read marks are deleted. One line stays in the Admin Log.
create or replace function public.admin_erase_meeting_room(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.meeting_rooms;
  v_messages int;
  v_named int;
begin
  perform public.require_admin();
  select * into v_room from public.meeting_rooms where id = p_room for update;
  if not found then
    raise exception 'meeting_not_found';
  end if;
  if v_room.status <> 'closed' then
    raise exception 'meeting_not_closed';
  end if;
  if v_room.exported_at is null then
    raise exception 'meeting_pdf_first';
  end if;
  v_messages := (select count(*) from public.meeting_messages where room_id = p_room);
  v_named := (select count(*) from public.meeting_room_people where room_id = p_room);
  delete from public.meeting_rooms where id = p_room; -- people, messages and read marks go with it
  perform public.log_admin_action('meeting_room_erased', null, null, jsonb_build_object(
    'title', v_room.title, 'roles', to_jsonb(v_room.audience_roles), 'named_people', v_named,
    'messages', v_messages, 'created_at', v_room.created_at, 'closed_at', v_room.closed_at,
    'pdf_downloaded_at', v_room.exported_at));
  return jsonb_build_object('title', v_room.title, 'messages', v_messages);
end;
$$;

-- Delete one message (open or closed room).
create or replace function public.admin_delete_meeting_message(p_message bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_msg public.meeting_messages;
begin
  perform public.require_admin();
  delete from public.meeting_messages where id = p_message returning * into v_msg;
  if v_msg.id is null then
    raise exception 'message_not_found';
  end if;
  perform public.log_admin_action('meeting_message_deleted', v_msg.user_id, null, jsonb_build_object(
    'room', v_msg.room_id, 'title', (select title from public.meeting_rooms where id = v_msg.room_id),
    'author', v_msg.username, 'sent_at', v_msg.created_at));
end;
$$;

revoke all on function public.my_meeting_rooms() from public, anon;
revoke all on function public.meeting_room(uuid, bigint) from public, anon;
revoke all on function public.send_meeting_message(uuid, text) from public, anon;
revoke all on function public.mark_meeting_read(uuid, bigint) from public, anon;
revoke all on function public.my_meeting_counts() from public, anon;
revoke all on function public.admin_find_people(text) from public, anon;
revoke all on function public.admin_meeting_rooms() from public, anon;
revoke all on function public.admin_get_meeting_room(uuid) from public, anon;
revoke all on function public.admin_save_meeting_room(uuid, text, text, text[], text[]) from public, anon;
revoke all on function public.admin_close_meeting_room(uuid) from public, anon;
revoke all on function public.admin_reopen_meeting_room(uuid) from public, anon;
revoke all on function public.admin_meeting_transcript(uuid) from public, anon;
revoke all on function public.admin_mark_meeting_exported(uuid) from public, anon;
revoke all on function public.admin_erase_meeting_room(uuid) from public, anon;
revoke all on function public.admin_delete_meeting_message(bigint) from public, anon;
grant execute on function
  public.my_meeting_rooms(), public.meeting_room(uuid, bigint), public.send_meeting_message(uuid, text),
  public.mark_meeting_read(uuid, bigint), public.my_meeting_counts(),
  public.admin_find_people(text), public.admin_meeting_rooms(), public.admin_get_meeting_room(uuid),
  public.admin_save_meeting_room(uuid, text, text, text[], text[]), public.admin_close_meeting_room(uuid),
  public.admin_reopen_meeting_room(uuid), public.admin_meeting_transcript(uuid),
  public.admin_mark_meeting_exported(uuid), public.admin_erase_meeting_room(uuid),
  public.admin_delete_meeting_message(bigint)
to authenticated;
