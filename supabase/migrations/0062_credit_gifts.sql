-- =====================================================================
-- 0062: Send credits as a gift (owner, 2026-12-31)
-- =====================================================================
-- Admin → Send credits: give credits straight to one or more people (by
-- username), with an optional short message. The admin chooses whether the
-- person sees who sent them ("from aryan_poudel") or not ("from the Gakuzen
-- team"). The next time the person opens Home they get a
-- "Congratulations! You got 500 credits" pop-up (once), and a 🔔 notification.
--
-- Coupon codes (0045) get the same choice: a code can show the admin's name
-- and a message when someone uses it (the person also gets a 🔔 line).
--
-- Credits are spendable, like coupons. Every send is logged.
-- Needs 0001, 0026, 0045. Safe to run more than once. No existing data changed.

create table if not exists public.credit_gifts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  sent_by uuid references public.profiles (id) on delete set null,
  credits int not null check (credits between 1 and 100000),
  message text check (message is null or length(message) <= 200),
  show_name boolean not null default false,
  -- when the "Congratulations" pop-up was shown (null = not yet)
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists credit_gifts_unseen on public.credit_gifts (user_id) where seen_at is null;
create index if not exists credit_gifts_time on public.credit_gifts (created_at desc);
alter table public.credit_gifts enable row level security;
revoke all on public.credit_gifts from anon, authenticated;

alter table public.coupons add column if not exists show_name boolean not null default false;
alter table public.coupons add column if not exists message text;
alter table public.coupons drop constraint if exists coupons_message_check;
alter table public.coupons add constraint coupons_message_check check (message is null or length(message) <= 200);

-- Admin: send credits to people by username (up to 50 at once).
-- Answers {sent: number, missing: [usernames not found or not active]}.
create or replace function public.admin_send_credits(p_usernames text[], p_credits int, p_message text, p_show_name boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_admin();
  v_msg text := nullif(btrim(coalesce(p_message, '')), '');
  v_names text[];
  v_name text;
  v_user uuid;
  v_gift bigint;
  v_sent int := 0;
  v_missing text[] := '{}';
begin
  select coalesce(array_agg(distinct lower(btrim(x))) filter (where btrim(x) <> ''), '{}')
    into v_names from unnest(coalesce(p_usernames, '{}')) x;
  if cardinality(v_names) = 0 or cardinality(v_names) > 50
     or p_credits is null or p_credits not between 1 and 100000 or length(coalesce(v_msg, '')) > 200 then
    raise exception 'invalid_request';
  end if;
  foreach v_name in array v_names loop
    select id into v_user from public.profiles where lower(username) = ltrim(v_name, '@') and status = 'active';
    if v_user is null then
      v_missing := v_missing || v_name;
      continue;
    end if;
    insert into public.credit_gifts (user_id, sent_by, credits, message, show_name)
    values (v_user, v_me, p_credits, v_msg, coalesce(p_show_name, false))
    returning id into v_gift;
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, admin_id, idempotency_key)
    values (v_user, p_credits, 0, 'admin_add', 'Gift' || coalesce(': ' || v_msg, ''), 'gift:' || v_gift, v_me, 'gift:' || v_gift);
    insert into public.notifications (user_id, kind, actor, data)
    values (v_user, 'credit_gift', case when p_show_name then v_me end,
            jsonb_build_object('credits', p_credits, 'message', v_msg));
    v_sent := v_sent + 1;
  end loop;
  perform public.log_admin_action('credits_gift', null, v_msg,
    jsonb_build_object('credits', p_credits, 'sent', v_sent, 'show_name', coalesce(p_show_name, false), 'to', to_jsonb(v_names)));
  return jsonb_build_object('sent', v_sent, 'missing', to_jsonb(v_missing));
end;
$$;

-- Admin: the latest 100 gifts (who got them, seen yet or not).
create or replace function public.admin_credit_gifts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(x.j order by x.created_at desc, x.id desc)
    from (
      select g.created_at, g.id, jsonb_build_object(
        'id', g.id, 'to', p.username, 'credits', g.credits, 'message', g.message,
        'show_name', g.show_name, 'seen', g.seen_at is not null, 'created_at', g.created_at,
        'from', (select s.username from public.profiles s where s.id = g.sent_by)) j
      from public.credit_gifts g join public.profiles p on p.id = g.user_id
      order by g.created_at desc, g.id desc
      limit 100
    ) x), '[]'::jsonb);
end;
$$;

-- Student: gifts not shown yet (last 60 days). Hands each one out once:
-- they are marked as seen in the same step. "from" is empty when the sender
-- chose to stay hidden.
create or replace function public.take_credit_gifts()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_out jsonb;
begin
  with taken as (
    update public.credit_gifts g set seen_at = now()
    where g.user_id = v_me and g.seen_at is null and g.created_at > now() - interval '60 days'
    returning g.id, g.credits, g.message, g.show_name, g.sent_by, g.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', t.id, 'credits', t.credits, 'message', t.message,
           'from', case when t.show_name then (select p.username from public.profiles p where p.id = t.sent_by) end)
           order by t.created_at, t.id), '[]'::jsonb)
    into v_out from taken t;
  return v_out;
end;
$$;

-- Admin: make a code that can show the admin's name and a message (0045's
-- 4-argument version stays and still works).
create or replace function public.admin_create_coupon(p_code text, p_credits int, p_max_uses int, p_note text, p_show_name boolean, p_message text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_msg text := nullif(btrim(coalesce(p_message, '')), '');
begin
  if length(coalesce(v_msg, '')) > 200 then
    raise exception 'invalid_request';
  end if;
  v_id := public.admin_create_coupon(p_code, p_credits, p_max_uses, p_note);
  update public.coupons set show_name = coalesce(p_show_name, false), message = v_msg where id = v_id;
  return v_id;
end;
$$;

-- Admin: all codes, now also with show_name and message.
create or replace function public.admin_coupons()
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
      'id', c.id, 'code', c.code, 'credits', c.credits, 'max_uses', c.max_uses, 'uses', c.uses,
      'active', c.active, 'note', c.note, 'created_at', c.created_at,
      'show_name', c.show_name, 'message', c.message,
      'from', (select p.username from public.profiles p where p.id = c.created_by),
      'people', coalesce((select jsonb_agg(p.username order by r.created_at desc)
                          from public.coupon_redemptions r join public.profiles p on p.id = r.user_id
                          where r.coupon_id = c.id), '[]'::jsonb))
      order by c.created_at desc)
    from public.coupons c), '[]'::jsonb);
end;
$$;

-- Student: use a code (same rules as 0045). Now also answers "from" (the
-- admin's username, when the code shows it) and "message", and adds a 🔔 line.
create or replace function public.redeem_coupon(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
  v_c public.coupons;
  v_from text;
begin
  if (select count(*) from public.coupon_attempts where user_id = v_me and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'coupon_too_many');
  end if;
  select * into v_c from public.coupons where code = v_code for update;
  if v_c.id is null or not v_c.active then
    insert into public.coupon_attempts (user_id) values (v_me);
    return jsonb_build_object('ok', false, 'error', 'coupon_invalid');
  end if;
  if exists (select 1 from public.coupon_redemptions where coupon_id = v_c.id and user_id = v_me) then
    return jsonb_build_object('ok', false, 'error', 'coupon_used');
  end if;
  if v_c.uses >= v_c.max_uses then
    return jsonb_build_object('ok', false, 'error', 'coupon_full');
  end if;
  insert into public.coupon_redemptions (coupon_id, user_id) values (v_c.id, v_me);
  update public.coupons set uses = uses + 1 where id = v_c.id;
  insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
  values (v_me, v_c.credits, 0, 'coupon', 'Coupon ' || v_c.code, 'coupon:' || v_c.id, 'coupon:' || v_c.id || ':' || v_me);
  if v_c.show_name then
    select username into v_from from public.profiles where id = v_c.created_by;
  end if;
  insert into public.notifications (user_id, kind, actor, data)
  values (v_me, 'credit_gift', case when v_c.show_name then v_c.created_by end,
          jsonb_build_object('credits', v_c.credits, 'message', v_c.message, 'code', true));
  return jsonb_build_object('ok', true, 'credits', v_c.credits, 'from', v_from, 'message', v_c.message);
end;
$$;

revoke all on function public.admin_send_credits(text[], int, text, boolean), public.admin_credit_gifts(), public.take_credit_gifts(),
  public.admin_create_coupon(text, int, int, text, boolean, text), public.admin_coupons(), public.redeem_coupon(text)
  from public, anon, authenticated;
grant execute on function public.admin_send_credits(text[], int, text, boolean), public.admin_credit_gifts(), public.take_credit_gifts(),
  public.admin_create_coupon(text, int, int, text, boolean, text), public.admin_coupons(), public.redeem_coupon(text)
  to authenticated;
