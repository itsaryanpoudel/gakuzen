-- =====================================================================
-- 0027: Contact Us messages (owner, Dec 2026)
-- =====================================================================
-- The Contact page has a form (name, email, topic, message). Anyone can
-- send one, logged in or not. Each message is saved here and every admin
-- gets a 🔔 notification; admins read them in Admin → Messages, reply from
-- their own email, and mark them done (or delete spam). No email is sent
-- by Gakuzen.
--
-- Limits against spam: the same email address (or account) can send 3
-- messages an hour, and the whole site takes at most 30 messages in 10
-- minutes. Only admins can read the messages.
--
-- Safe to run more than once. Changes no existing data. Needs 0026.

create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  -- the account, when the sender was logged in (kept if the account is deleted, without the link)
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) between 3 and 200),
  topic text not null check (topic in ('question', 'problem', 'school', 'partnership', 'other')),
  message text not null check (char_length(message) between 10 and 3000),
  -- the language the page was in (so the reply can be in the same one)
  lang text not null default 'en' check (lang in ('en', 'ja', 'ne')),
  status text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  done_by uuid references public.profiles (id) on delete set null
);
create index if not exists contact_messages_time on public.contact_messages (created_at desc);
create index if not exists contact_messages_email_time on public.contact_messages (email, created_at desc);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;

-- Send a message from the Contact page (anyone). Returns the message number.
create or replace function public.send_contact_message(
  p_name text, p_email text, p_topic text, p_message text, p_lang text default 'en'
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select id from public.profiles where id = auth.uid());
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_message text := btrim(coalesce(p_message, ''));
  v_lang text := case when p_lang in ('en', 'ja', 'ne') then p_lang else 'en' end;
  v_id bigint;
begin
  if char_length(v_name) not between 1 and 80 then
    raise exception 'contact_invalid_name';
  end if;
  if char_length(v_email) > 200 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'contact_invalid_email';
  end if;
  if p_topic is null or p_topic not in ('question', 'problem', 'school', 'partnership', 'other') then
    raise exception 'invalid_request';
  end if;
  if char_length(v_message) not between 10 and 3000 then
    raise exception 'contact_message_length';
  end if;
  -- spam limits: 3 an hour from the same address or account; 30 in 10 minutes for the whole site
  if (select count(*) from public.contact_messages
      where created_at > now() - interval '1 hour'
        and (email = v_email or (v_user is not null and user_id = v_user))) >= 3
     or (select count(*) from public.contact_messages where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'contact_too_many';
  end if;
  insert into public.contact_messages (user_id, name, email, topic, message, lang)
  values (v_user, v_name, v_email, p_topic, v_message, v_lang)
  returning id into v_id;
  perform public._notify_admins('contact_message', v_user,
    jsonb_build_object('id', v_id, 'name', v_name, 'topic', p_topic));
  return v_id;
end;
$$;

-- Admin → Messages: newest first (at most 200), with the numbers for the tabs.
-- p_status: 'new', 'done' or null (all).
create or replace function public.admin_contact_messages(p_status text default 'new')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'counts', (select jsonb_build_object(
                 'new', count(*) filter (where status = 'new'),
                 'done', count(*) filter (where status = 'done'),
                 'all', count(*))
               from public.contact_messages),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'name', m.name, 'email', m.email, 'topic', m.topic, 'message', m.message,
               'lang', m.lang, 'status', m.status, 'created_at', m.created_at, 'done_at', m.done_at,
               'username', u.username, 'role', u.role, 'done_by', d.username)
             order by m.created_at desc, m.id desc)
      from (
        select * from public.contact_messages c
        where p_status is null or c.status = p_status
        order by c.created_at desc, c.id desc
        limit 200
      ) m
      left join public.profiles u on u.id = m.user_id
      left join public.profiles d on d.id = m.done_by
    ), '[]'::jsonb)
  );
end;
$$;

-- Mark a message done (answered) or new again. Logged.
create or replace function public.admin_set_contact_status(p_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_user uuid;
begin
  if p_status is null or p_status not in ('new', 'done') then
    raise exception 'invalid_request';
  end if;
  update public.contact_messages
  set status = p_status,
      done_at = case when p_status = 'done' then now() end,
      done_by = case when p_status = 'done' then v_admin end
  where id = p_id
  returning user_id into v_user;
  if not found then
    raise exception 'message_not_found';
  end if;
  perform public.log_admin_action(case when p_status = 'done' then 'contact_message_done' else 'contact_message_reopened' end,
                                  v_user, null, jsonb_build_object('id', p_id));
end;
$$;

-- Delete a message (spam). Logged (without its text).
create or replace function public.admin_delete_contact_message(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.contact_messages;
begin
  perform public.require_admin();
  delete from public.contact_messages where id = p_id returning * into v_m;
  if v_m.id is null then
    raise exception 'message_not_found';
  end if;
  perform public.log_admin_action('contact_message_deleted', v_m.user_id, null,
                                  jsonb_build_object('id', p_id, 'topic', v_m.topic, 'sent_at', v_m.created_at));
end;
$$;

revoke all on function public.send_contact_message(text, text, text, text, text) from public;
revoke all on function public.admin_contact_messages(text) from public, anon;
revoke all on function public.admin_set_contact_status(bigint, text) from public, anon;
revoke all on function public.admin_delete_contact_message(bigint) from public, anon;
grant execute on function public.send_contact_message(text, text, text, text, text) to anon, authenticated;
grant execute on function
  public.admin_contact_messages(text), public.admin_set_contact_status(bigint, text), public.admin_delete_contact_message(bigint)
to authenticated;
