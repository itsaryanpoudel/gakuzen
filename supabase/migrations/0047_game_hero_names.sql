-- =====================================================================
-- 0047: Game World hero names (owner, Dec 2026)
-- =====================================================================
-- Every player gives their game hero a name. Names are unique across all
-- of Gakuzen: capital and small letters count as the same name ("Aryan" =
-- "aryan"), and full-width letters count as normal ones.
-- Rules: 2–12 characters; English letters, numbers, Japanese (hiragana,
-- katakana, kanji) and Nepali (Devanagari) letters; no spaces or symbols.
-- Rude words and staff-looking names ("admin", "gakuzen", 運営 …) are
-- refused. The name can be changed later (at most 5 times a day).
-- Only through the two functions below; nobody can read the table directly.
--
-- Needs 0001. Safe to run more than once. No existing data changed.

create table if not exists public.game_heroes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 12),
  name_key text not null unique,
  changes_today int not null default 1,
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.game_heroes enable row level security;
revoke all on public.game_heroes from anon, authenticated;

-- Is a (lower-case) name rude or pretending to be staff? Checks the name and
-- a copy with look-alike numbers turned into letters (0→o, 1→i, 3→e …).
create or replace function public.game_name_blocked(p_key text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1
    from unnest(array[
      -- staff / site look-alikes
      'admin', 'gakuzen', 'staff', 'moderator', 'official', 'support', 'system', 'teacher',
      '運営', '管理', '公式', '先生', 'प्रशासक',
      -- English
      'fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'nigg',
      'fag', 'slut', 'whore', 'porn', 'sex', 'asshole', 'bastard', 'nazi', 'hitler',
      -- Japanese
      'しね', '死ね', '殺', 'ころす', 'まんこ', 'ちんこ', 'ちんぽ', 'セックス', 'エロ', 'くそ', 'クソ', '糞',
      -- Nepali (romanised and Devanagari)
      'muji', 'randi', 'machikne', 'chikne', 'puti', 'lado', 'geda',
      'मुजी', 'रन्डी', 'रण्डी', 'माचिकने', 'चिक्ने', 'पुती', 'लाडो', 'गेडा'
    ]) w
    where position(w in p_key) > 0
       or position(w in translate(p_key, '013457', 'oieast')) > 0
  );
$$;

/** The player's hero name, or null when they have not chosen one yet. */
create or replace function public.my_game_hero()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  return jsonb_build_object('name', (select name from public.game_heroes where user_id = v_me));
end;
$$;

/** Choose or change the hero name. Returns {ok, name} or {ok: false, error}. */
create or replace function public.set_game_hero_name(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_name text := normalize(btrim(coalesce(p_name, '')), NFKC);
  v_key text;
  v_old public.game_heroes;
begin
  if char_length(v_name) not between 2 and 12
     or v_name !~ '^[A-Za-z0-9぀-ゟ゠-ヿ一-鿿ऀ-ॿ]+$' then
    return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end if;
  v_key := lower(v_name);
  if public.game_name_blocked(v_key) then
    return jsonb_build_object('ok', false, 'error', 'name_not_allowed');
  end if;
  select * into v_old from public.game_heroes where user_id = v_me for update;
  if found and v_old.name = v_name then
    return jsonb_build_object('ok', true, 'name', v_name);
  end if;
  if exists (select 1 from public.game_heroes where name_key = v_key and user_id <> v_me) then
    return jsonb_build_object('ok', false, 'error', 'name_taken');
  end if;
  if found and v_old.changed_at > now() - interval '1 day' and v_old.changes_today >= 5 then
    return jsonb_build_object('ok', false, 'error', 'name_too_many');
  end if;
  begin
    insert into public.game_heroes (user_id, name, name_key)
    values (v_me, v_name, v_key)
    on conflict (user_id) do update set
      name = excluded.name,
      name_key = excluded.name_key,
      changes_today = case when public.game_heroes.changed_at > now() - interval '1 day'
                           then public.game_heroes.changes_today + 1 else 1 end,
      changed_at = case when public.game_heroes.changed_at > now() - interval '1 day'
                        then public.game_heroes.changed_at else now() end;
  exception when unique_violation then
    -- someone took it at the same moment
    return jsonb_build_object('ok', false, 'error', 'name_taken');
  end;
  return jsonb_build_object('ok', true, 'name', v_name);
end;
$$;

revoke all on function public.game_name_blocked(text), public.my_game_hero(), public.set_game_hero_name(text)
  from public, anon, authenticated;
grant execute on function public.my_game_hero(), public.set_game_hero_name(text) to authenticated;
