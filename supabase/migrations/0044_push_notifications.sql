-- =====================================================================
-- 0044: Phone notifications (web push) for iPhone and Android (owner, Dec 2026)
-- =====================================================================
-- Students tap "Turn on notifications" once; their phone's push address is
-- kept here. Three kinds of pushes (owner chose "C without daily goals"):
--   * admin messages   (Admin -> Phone notifications -> Send)
--   * fish hungry      (once a Japan day, when a fish has under 12 hours left)
--   * friend requests  (a request, and when a request is accepted)
-- Pushes wait in push_queue; the website sends them with its own keys
-- (Vercel settings). The website can only take queued pushes with a secret
-- whose fingerprint (sha256) the admin saved here. No Supabase secret key is
-- used by the website.
--
-- Needs 0001, 0026, 0030. Safe to run more than once. No existing data is
-- changed.

-- ---------- phones that said yes ----------
create table if not exists public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 8 and 100),
  lang text not null default 'en' check (lang in ('en', 'ja', 'ne')),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- ---------- pushes waiting to be sent ----------
create table if not exists public.push_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('admin', 'fish_hungry', 'friend_request', 'friend_accepted')),
  -- admin: {title, body, url}; fish_hungry: {word, n}; friend_*: {username}
  data jsonb not null default '{}'::jsonb,
  -- one fish reminder per Japan day
  day date,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_queue_waiting on public.push_queue (created_at) where sent_at is null;
create unique index if not exists push_queue_one_hungry on public.push_queue (user_id, day) where kind = 'fish_hungry';
alter table public.push_queue enable row level security;
revoke all on public.push_queue from anon, authenticated;

-- ---------- the website's secret (only its sha256 fingerprint) ----------
create table if not exists public.push_settings (
  id boolean primary key default true check (id),
  secret_sha256 text check (secret_sha256 ~ '^[0-9a-f]{64}$'),
  public_key text check (public_key ~ '^[A-Za-z0-9_-]{80,100}$'),
  updated_at timestamptz not null default now()
);
insert into public.push_settings (id) values (true) on conflict (id) do nothing;
alter table public.push_settings enable row level security;
revoke all on public.push_settings from anon, authenticated;

-- ---------- students ----------
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_lang text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(length(p_p256dh), 0) not between 20 and 200 or coalesce(length(p_auth), 0) not between 8 and 100 then
    raise exception 'invalid_request';
  end if;
  -- a phone belongs to whoever signed in on it last
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, lang)
  values (v_me, p_endpoint, p_p256dh, p_auth, case when p_lang in ('en', 'ja', 'ne') then p_lang else 'en' end)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang;
  -- at most 10 phones per person (the oldest go)
  delete from public.push_subscriptions
  where user_id = v_me and id not in (select id from public.push_subscriptions where user_id = v_me order by created_at desc limit 10);
  return jsonb_build_object('on', true, 'phones', (select count(*) from public.push_subscriptions where user_id = v_me));
end;
$$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  delete from public.push_subscriptions where user_id = v_me and endpoint = p_endpoint;
  return jsonb_build_object('on', false, 'phones', (select count(*) from public.push_subscriptions where user_id = v_me));
end;
$$;

-- ---------- friend requests -> push ----------
create or replace function public._push_from_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind in ('friend_request', 'friend_accepted')
     and exists (select 1 from public.push_subscriptions where user_id = new.user_id) then
    insert into public.push_queue (user_id, kind, data)
    values (new.user_id, new.kind,
            jsonb_build_object('username', (select username from public.profiles where id = new.actor)));
  end if;
  return new;
end;
$$;
drop trigger if exists push_from_notification on public.notifications;
create trigger push_from_notification after insert on public.notifications
  for each row execute function public._push_from_notification();

-- ---------- fish hungry: once a Japan day, fish with under 12 hours left ----------
create or replace function public._push_queue_hungry()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Asia/Tokyo')::date;
  n int;
begin
  insert into public.push_queue (user_id, kind, data, day)
  select f.user_id, 'fish_hungry',
         jsonb_build_object('word', (array_agg(f.word order by f.fed_until))[1], 'n', count(*)), v_day
  from public.aquarium_fish f
  where f.fed_until > now() and f.fed_until < now() + interval '12 hours'
    and f.sold_at is null
    and exists (select 1 from public.push_subscriptions s where s.user_id = f.user_id)
    and exists (select 1 from public.profiles p where p.id = f.user_id and p.status = 'active')
  group by f.user_id
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---------- the website takes queued pushes (needs the secret) ----------
create or replace function public._push_secret_ok(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_secret is not null and length(p_secret) between 32 and 200
     and exists (select 1 from public.push_settings
                 where secret_sha256 = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'));
$$;

create or replace function public.push_claim(p_secret text, p_hungry boolean default false, p_limit int default 500)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_items jsonb;
begin
  if not public._push_secret_ok(p_secret) then
    raise exception 'not_allowed';
  end if;
  if p_hungry then
    perform public._push_queue_hungry();
  end if;
  with picked as (
    select id from public.push_queue
    where sent_at is null and created_at > now() - interval '2 days'
    order by created_at
    limit greatest(1, least(coalesce(p_limit, 500), 2000))
    for update skip locked
  ), done as (
    update public.push_queue q set sent_at = now() from picked where q.id = picked.id
    returning q.id, q.user_id, q.kind, q.data
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'kind', d.kind, 'data', d.data,
           'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'lang', s.lang)), '[]'::jsonb)
  into v_items
  from done d join public.push_subscriptions s on s.user_id = d.user_id;
  return v_items;
end;
$$;

-- Phones that answered "gone" (404/410) are forgotten; the rest are marked OK.
create or replace function public.push_report(p_secret text, p_gone text[], p_ok text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public._push_secret_ok(p_secret) then
    raise exception 'not_allowed';
  end if;
  delete from public.push_subscriptions where endpoint = any (coalesce(p_gone, '{}'));
  update public.push_subscriptions set last_ok_at = now() where endpoint = any (coalesce(p_ok, '{}'));
end;
$$;

-- ---------- admin ----------
create or replace function public.admin_push_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'ready', (select secret_sha256 is not null from public.push_settings where id),
    'public_key', (select public_key from public.push_settings where id),
    'people', (select count(distinct user_id) from public.push_subscriptions),
    'phones', (select count(*) from public.push_subscriptions),
    'waiting', (select count(*) from public.push_queue where sent_at is null and created_at > now() - interval '2 days'),
    'sent_7d', (select count(*) from public.push_queue where sent_at > now() - interval '7 days'));
end;
$$;

-- Save the website secret's fingerprint and the public key (from the setup step).
create or replace function public.admin_set_push_keys(p_secret_sha256 text, p_public_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_secret_sha256 is null or p_secret_sha256 !~ '^[0-9a-f]{64}$' or p_public_key is null or p_public_key !~ '^[A-Za-z0-9_-]{80,100}$' then
    raise exception 'invalid_request';
  end if;
  update public.push_settings set secret_sha256 = p_secret_sha256, public_key = p_public_key, updated_at = now() where id;
  perform public.log_admin_action('push_keys', null, null, jsonb_build_object('public_key', p_public_key));
  return public.admin_push_overview();
end;
$$;

-- Send a message: p_to = 'everyone' | 'students' | 'me' (a test to my own phones).
create or replace function public.admin_push_send(p_title text, p_body text, p_url text, p_to text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  n int;
begin
  perform public.require_admin();
  p_title := btrim(coalesce(p_title, ''));
  p_body := btrim(coalesce(p_body, ''));
  p_url := nullif(btrim(coalesce(p_url, '')), '');
  if length(p_title) not between 1 and 60 or length(p_body) not between 1 and 200
     or (p_url is not null and p_url !~ '^/[A-Za-z0-9/_?=&.#%-]{0,200}$')
     or p_to not in ('everyone', 'students', 'me') then
    raise exception 'invalid_request';
  end if;
  insert into public.push_queue (user_id, kind, data)
  select distinct s.user_id, 'admin', jsonb_build_object('title', p_title, 'body', p_body, 'url', coalesce(p_url, '/dashboard'))
  from public.push_subscriptions s join public.profiles p on p.id = s.user_id
  where p.status = 'active'
    and (p_to = 'everyone' or (p_to = 'students' and p.role = 'student') or (p_to = 'me' and p.id = v_me));
  get diagnostics n = row_count;
  if p_to <> 'me' then
    perform public.log_admin_action('push_send', null, null, jsonb_build_object('title', p_title, 'to', p_to, 'people', n));
  end if;
  return n;
end;
$$;

revoke all on function public.push_subscribe(text, text, text, text), public.push_unsubscribe(text),
  public._push_from_notification(), public._push_queue_hungry(), public._push_secret_ok(text),
  public.push_claim(text, boolean, int), public.push_report(text, text[], text[]),
  public.admin_push_overview(), public.admin_set_push_keys(text, text),
  public.admin_push_send(text, text, text, text) from public, anon, authenticated;
grant execute on function public.push_subscribe(text, text, text, text), public.push_unsubscribe(text),
  public.admin_push_overview(), public.admin_set_push_keys(text, text),
  public.admin_push_send(text, text, text, text) to authenticated;
-- the website (signed in or not) takes queued pushes with its secret
grant execute on function public.push_claim(text, boolean, int), public.push_report(text, text[], text[]) to anon, authenticated;

-- ---------- "What's new" draft (the admin publishes it) ----------
-- Students who open it get "▶ Show me how" (tour "push" in src/lib/tours.ts).
insert into public.events (id, title, description, category, image_path, audience, status, created_by_role)
values (
  '0e5a0044-0000-4000-8000-000000000001',
  '📲 Notifications on your phone · スマホ通知 · फोनमा सूचना',
  $t$Never miss a thing! Gakuzen can now send notifications to your phone.

🔔 Go to Settings → "Phone notifications" → Turn on notifications, then tap Allow.
🐟 We remind you when your aquarium fish get hungry (once a day).
🤝 You hear about friend requests right away, plus news from Gakuzen.
📱 iPhone / iPad: first tap Share → "Add to Home Screen", open Gakuzen from the new icon, then turn it on.

――――――――――
Gakuzenからスマホに通知が届くようになりました!

🔔「設定」→「スマホ通知」→「通知をオンにする」をタップして「許可」。
🐟 水そうの魚がおなかをすかせたらお知らせします(1日1回)。
🤝 友達リクエストやGakuzenからのお知らせもすぐ届きます。
📱 iPhone・iPad:先に共有ボタン →「ホーム画面に追加」。新しいアイコンからGakuzenを開いてオンにしてください。

――――――――――
अब Gakuzen ले तपाईंको फोनमा सूचना पठाउन सक्छ!

🔔 सेटिङ → "फोन सूचना" → सूचना खोल्नुहोस् थिचेर Allow गर्नुहोस्।
🐟 एक्वेरियमका माछा भोका हुँदा सम्झाउँछौं (दिनमा एक पटक)।
🤝 साथी अनुरोध र Gakuzen का समाचार तुरुन्तै पाउनुहुन्छ।
📱 iPhone / iPad: पहिले Share → "Add to Home Screen" थिच्नुहोस्, नयाँ आइकनबाट Gakuzen खोलेर खोल्नुहोस्।$t$,
  'announcement', 'site/phone-notifications.jpg', 'everyone', 'draft', 'admin'
)
on conflict (id) do nothing;
