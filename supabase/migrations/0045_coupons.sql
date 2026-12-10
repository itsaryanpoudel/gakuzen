-- =====================================================================
-- 0045: Coupon codes for free credits (owner, Dec 2026)
-- =====================================================================
-- Admin → Coupons: make an 8-character code (letters A–Z and numbers),
-- choose how many credits it gives and how many people can use it, turn it
-- off any time. Students: Settings → "Redeem a code". Each person can use a
-- code once; 10 wrong tries an hour at most (stops guessing). Credits are
-- spendable (like selling fish); every new code and change is logged.
--
-- Needs 0001, 0039. Safe to run more than once. No existing data changed.

alter table public.credit_transactions drop constraint if exists credit_transactions_kind_check;
alter table public.credit_transactions add constraint credit_transactions_kind_check check (kind in (
  'quiz_correct', 'quiz_wrong', 'quiz_skip', 'quiz_timeout',
  'daily_login', 'admin_add', 'admin_deduct', 'game', 'aquarium', 'species', 'daily_goals', 'coupon'
));

create table if not exists public.coupons (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^[A-Z0-9]{8}$'),
  credits int not null check (credits between 1 and 100000),
  max_uses int not null check (max_uses between 1 and 100000),
  uses int not null default 0,
  active boolean not null default true,
  note text check (note is null or length(note) <= 100),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.coupon_redemptions (
  coupon_id bigint not null references public.coupons (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (coupon_id, user_id)
);
create table if not exists public.coupon_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists coupon_attempts_user on public.coupon_attempts (user_id, created_at);
alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.coupon_attempts enable row level security;
revoke all on public.coupons, public.coupon_redemptions, public.coupon_attempts from anon, authenticated;

-- Student: use a code. Answers {ok, credits} or {ok:false, error} (wrong tries
-- are remembered, so they are answered, not raised).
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
  return jsonb_build_object('ok', true, 'credits', v_c.credits);
end;
$$;

-- Admin: all codes (newest first) with who used them.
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
      'people', coalesce((select jsonb_agg(p.username order by r.created_at desc)
                          from public.coupon_redemptions r join public.profiles p on p.id = r.user_id
                          where r.coupon_id = c.id), '[]'::jsonb))
      order by c.created_at desc)
    from public.coupons c), '[]'::jsonb);
end;
$$;

create or replace function public.admin_create_coupon(p_code text, p_credits int, p_max_uses int, p_note text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_admin();
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_id bigint;
begin
  if v_code !~ '^[A-Z0-9]{8}$' or p_credits is null or p_credits not between 1 and 100000
     or p_max_uses is null or p_max_uses not between 1 and 100000 or length(coalesce(p_note, '')) > 100 then
    raise exception 'invalid_request';
  end if;
  if exists (select 1 from public.coupons where code = v_code) then
    raise exception 'coupon_exists';
  end if;
  insert into public.coupons (code, credits, max_uses, note, created_by)
  values (v_code, p_credits, p_max_uses, nullif(btrim(coalesce(p_note, '')), ''), v_me)
  returning id into v_id;
  perform public.log_admin_action('coupon_create', null, null,
    jsonb_build_object('code', v_code, 'credits', p_credits, 'max_uses', p_max_uses));
  return v_id;
end;
$$;

create or replace function public.admin_set_coupon_active(p_id bigint, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.coupons set active = coalesce(p_active, false) where id = p_id;
  if not found then
    raise exception 'invalid_request';
  end if;
  perform public.log_admin_action(case when p_active then 'coupon_on' else 'coupon_off' end, null, null,
    jsonb_build_object('code', (select code from public.coupons where id = p_id)));
end;
$$;

revoke all on function public.redeem_coupon(text), public.admin_coupons(), public.admin_create_coupon(text, int, int, text),
  public.admin_set_coupon_active(bigint, boolean) from public, anon, authenticated;
grant execute on function public.redeem_coupon(text), public.admin_coupons(), public.admin_create_coupon(text, int, int, text),
  public.admin_set_coupon_active(bigint, boolean) to authenticated;
