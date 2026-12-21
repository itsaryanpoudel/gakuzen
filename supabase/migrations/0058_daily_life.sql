-- =====================================================================
-- Gakuzen — Daily life section (日常): themes, lessons, quiz progress
--
-- 10 themes (fixed order). Each theme has lesson parts; each part has
-- items (a word or phrase with reading, meaning en/ne, an example
-- sentence and a tip). Every item starts as a DRAFT: students only see
-- PUBLISHED items, and the owner publishes them in Admin → Daily life
-- after reviewing them. The theme quiz is made in the app from the
-- published items (meaning, listening, fill-in), so only the items need
-- reviewing.
--
-- Progress per theme: reading the lesson parts = up to 50 %, passing the
-- quiz = the other 50 %. Food has no quiz: its lesson is 100 %.
-- Credits (first time only, admin can change): lesson finished +2,
-- quiz passed +5. Pass mark: 70 %.
--
-- New tables only (+ one more credit kind). Safe to run twice.
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run.
-- =====================================================================

-- 1. Themes ---------------------------------------------------------------
create table if not exists public.daily_themes (
  code text primary key check (code in ('numbers_time', 'greetings', 'factory_safety', 'disaster', 'work_manners',
                                        'health', 'living', 'transport', 'food', 'money')),
  position int not null unique,
  emoji text not null,
  has_quiz boolean not null default true
);
insert into public.daily_themes (code, position, emoji, has_quiz) values
  ('numbers_time', 1, '🔢', true),
  ('greetings', 2, '👋', true),
  ('factory_safety', 3, '🦺', true),
  ('disaster', 4, '🆘', true),
  ('work_manners', 5, '🤝', true),
  ('health', 6, '🏥', true),
  ('living', 7, '🏠', true),
  ('transport', 8, '🚃', true),
  ('food', 9, '🍙', false),
  ('money', 10, '💴', true)
on conflict (code) do nothing;

-- 2. Lesson parts and items ------------------------------------------------
create table if not exists public.daily_parts (
  id uuid primary key default gen_random_uuid(),
  theme text not null references public.daily_themes (code) on delete cascade,
  position int not null,
  title_en text not null check (length(title_en) between 1 and 80),
  title_ja text not null check (length(title_ja) between 1 and 80),
  title_ne text not null check (length(title_ne) between 1 and 120),
  unique (theme, position)
);

create table if not exists public.daily_items (
  id uuid primary key default gen_random_uuid(),
  part_id uuid not null references public.daily_parts (id) on delete cascade,
  theme text not null references public.daily_themes (code) on delete cascade,
  position int not null,
  ja text not null check (length(ja) between 1 and 60),
  kana text check (kana is null or length(kana) <= 80),
  meaning_en text not null check (length(meaning_en) between 1 and 120),
  meaning_ne text check (meaning_ne is null or length(meaning_ne) <= 160),
  example_ja text check (example_ja is null or length(example_ja) <= 120),
  example_en text check (example_en is null or length(example_en) <= 200),
  example_ne text check (example_ne is null or length(example_ne) <= 260),
  note_en text check (note_en is null or length(note_en) <= 240),
  note_ne text check (note_ne is null or length(note_ne) <= 320),
  status text not null default 'draft' check (status in ('draft', 'published')),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  unique (part_id, position)
);
create index if not exists daily_items_theme_idx on public.daily_items (theme, status);

-- 3. Settings and progress -------------------------------------------------
create table if not exists public.daily_settings (
  id boolean primary key default true check (id),
  credits_lesson int not null default 2 check (credits_lesson between 0 and 1000),
  credits_quiz int not null default 5 check (credits_quiz between 0 and 1000),
  pass_pct int not null default 70 check (pass_pct between 10 and 100),
  updated_at timestamptz not null default now()
);
insert into public.daily_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.daily_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  theme text not null references public.daily_themes (code) on delete cascade,
  read_parts uuid[] not null default '{}',
  lesson_done_at timestamptz,
  quiz_best int not null default 0 check (quiz_best between 0 and 100),
  quiz_tries int not null default 0,
  quiz_passed_at timestamptz,
  last_at timestamptz not null default now(),
  primary key (user_id, theme)
);

alter table public.daily_themes enable row level security;
alter table public.daily_parts enable row level security;
alter table public.daily_items enable row level security;
alter table public.daily_settings enable row level security;
alter table public.daily_progress enable row level security;
revoke all on public.daily_themes, public.daily_parts, public.daily_items, public.daily_settings, public.daily_progress
  from anon, authenticated;

drop policy if exists "daily themes readable" on public.daily_themes;
create policy "daily themes readable" on public.daily_themes for select to authenticated using (true);
drop policy if exists "daily parts readable" on public.daily_parts;
create policy "daily parts readable" on public.daily_parts for select to authenticated using (true);
-- Students see published items only; admins see drafts too (to review them).
drop policy if exists "daily items: published, or admin" on public.daily_items;
create policy "daily items: published, or admin" on public.daily_items for select to authenticated
  using (status = 'published' or public.is_admin());
drop policy if exists "daily settings readable" on public.daily_settings;
create policy "daily settings readable" on public.daily_settings for select to authenticated using (true);
drop policy if exists "own daily progress, or admin" on public.daily_progress;
create policy "own daily progress, or admin" on public.daily_progress for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
grant select on public.daily_themes, public.daily_parts, public.daily_items, public.daily_settings, public.daily_progress
  to authenticated;

alter table public.credit_transactions drop constraint if exists credit_transactions_kind_check;
alter table public.credit_transactions add constraint credit_transactions_kind_check check (kind in (
  'quiz_correct', 'quiz_wrong', 'quiz_skip', 'quiz_timeout',
  'daily_login', 'admin_add', 'admin_deduct', 'game', 'aquarium', 'species', 'daily_goals', 'coupon',
  'zero_course', 'daily_life'
));

-- 4. Progress helpers ------------------------------------------------------
/** Parts of a theme that have at least one published item. */
create or replace function public._daily_live_parts(p_theme text)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct i.part_id), '{}')
  from public.daily_items i
  where i.theme = p_theme and i.status = 'published';
$$;

/** One theme's progress for a user as jsonb (pct = lesson up to 50 + quiz 50; no quiz: lesson 100). */
create or replace function public._daily_theme_progress(p_user uuid, p_theme text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t public.daily_themes;
  p public.daily_progress;
  v_live uuid[] := public._daily_live_parts(p_theme);
  v_total int;
  v_read int;
  v_items int;
  v_pct int;
begin
  select * into t from public.daily_themes where code = p_theme;
  select * into p from public.daily_progress where user_id = p_user and theme = p_theme;
  v_total := coalesce(array_length(v_live, 1), 0);
  select count(*) into v_read from unnest(coalesce(p.read_parts, '{}')) r where r = any (v_live);
  select count(*) into v_items from public.daily_items where theme = p_theme and status = 'published';
  if v_total = 0 then
    v_pct := 0;
  elsif t.has_quiz then
    v_pct := floor(50.0 * v_read / v_total)::int + case when p.quiz_passed_at is not null then 50 else 0 end;
  else
    v_pct := floor(100.0 * v_read / v_total)::int;
  end if;
  return jsonb_build_object(
    'theme', p_theme,
    'has_quiz', t.has_quiz,
    'parts_total', v_total,
    'parts_read', v_read,
    'items', v_items,
    'lesson_done', p.lesson_done_at is not null,
    'quiz_best', coalesce(p.quiz_best, 0),
    'quiz_passed', p.quiz_passed_at is not null,
    'pct', least(v_pct, 100)
  );
end;
$$;

/** My progress in every theme (in order). */
create or replace function public.my_daily_progress()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(public._daily_theme_progress(auth.uid(), t.code) order by t.position), '[]'::jsonb)
  from public.daily_themes t
  where auth.uid() is not null;
$$;

-- 5. Reading a part and finishing the quiz ----------------------------------
create or replace function public._daily_credit(p_user uuid, p_amount int, p_reason text, p_key text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_amount <= 0 then
    return 0;
  end if;
  insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
  values (p_user, p_amount, p_amount, 'daily_life', p_reason, 'daily:' || p_key, 'daily:' || p_user || ':' || p_key)
  on conflict do nothing;
  return case when found then p_amount else 0 end;
end;
$$;

/** Marks a lesson part as read; the whole lesson read = lesson done (+ credits once). */
create or replace function public.daily_read_part(p_part uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_theme text;
  v_live uuid[];
  v_row public.daily_progress;
  v_credits int := 0;
  s public.daily_settings;
begin
  select theme into v_theme from public.daily_parts where id = p_part;
  v_live := public._daily_live_parts(v_theme);
  if v_theme is null or not (p_part = any (v_live)) then
    raise exception 'daily_bad_part';
  end if;
  perform 1 from public.profiles where id = v_me for update;
  insert into public.daily_progress (user_id, theme, read_parts)
  values (v_me, v_theme, array[p_part])
  on conflict (user_id, theme) do update set
    read_parts = case when p_part = any (public.daily_progress.read_parts) then public.daily_progress.read_parts
                      else public.daily_progress.read_parts || p_part end,
    last_at = now()
  returning * into v_row;
  if v_row.lesson_done_at is null
     and not exists (select 1 from unnest(v_live) l where not (l = any (v_row.read_parts))) then
    update public.daily_progress set lesson_done_at = now() where user_id = v_me and theme = v_theme;
    select * into s from public.daily_settings where id;
    v_credits := public._daily_credit(v_me, coalesce(s.credits_lesson, 2), 'Daily life lesson: ' || v_theme, v_theme || ':lesson');
  end if;
  return public._daily_theme_progress(v_me, v_theme)
    || jsonb_build_object('credits', v_credits, 'balance', (select spendable from public.credit_totals(v_me)));
end;
$$;

/**
 * Finishes a theme quiz. The quiz is made and scored in the browser from
 * the published items (low stakes: credits only on the first pass).
 */
create or replace function public.daily_quiz_complete(p_theme text, p_correct int, p_total int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  t public.daily_themes;
  s public.daily_settings;
  v_row public.daily_progress;
  v_pct int;
  v_pass boolean;
  v_first boolean;
  v_credits int := 0;
begin
  select * into t from public.daily_themes where code = p_theme;
  if t.code is null or not t.has_quiz then
    raise exception 'daily_no_quiz';
  end if;
  if p_total is null or p_total < 4 or p_total > 30 or p_correct is null or p_correct < 0 or p_correct > p_total then
    raise exception 'daily_bad_score';
  end if;
  perform 1 from public.profiles where id = v_me for update;
  select * into v_row from public.daily_progress where user_id = v_me and theme = p_theme;
  if v_row.lesson_done_at is null then
    raise exception 'daily_lesson_first';
  end if;
  select * into s from public.daily_settings where id;
  v_pct := floor(100.0 * p_correct / p_total)::int;
  v_pass := v_pct >= coalesce(s.pass_pct, 70);
  v_first := v_pass and v_row.quiz_passed_at is null;
  update public.daily_progress set
    quiz_best = greatest(quiz_best, v_pct),
    quiz_tries = quiz_tries + 1,
    quiz_passed_at = coalesce(quiz_passed_at, case when v_pass then now() end),
    last_at = now()
  where user_id = v_me and theme = p_theme;
  if v_first then
    v_credits := public._daily_credit(v_me, coalesce(s.credits_quiz, 5), 'Daily life quiz: ' || p_theme, p_theme || ':quiz');
  end if;
  return public._daily_theme_progress(v_me, p_theme)
    || jsonb_build_object('passed', v_pass, 'score', v_pct, 'first', v_first, 'credits', v_credits,
                          'pass_pct', coalesce(s.pass_pct, 70),
                          'balance', (select spendable from public.credit_totals(v_me)));
end;
$$;

-- 6. Admin: review, edit, publish ------------------------------------------
create or replace function public.admin_daily_set_status(p_ids uuid[], p_status text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_n int;
begin
  if p_status not in ('draft', 'published') then
    raise exception 'daily_bad_status';
  end if;
  update public.daily_items set status = p_status, updated_at = now(), updated_by = v_admin
  where id = any (coalesce(p_ids, '{}')) and status <> p_status;
  get diagnostics v_n = row_count;
  perform public.log_admin_action('daily_' || p_status, null, null, jsonb_build_object('items', v_n));
  return v_n;
end;
$$;

create or replace function public.admin_daily_save_item(
  p_id uuid, p_ja text, p_kana text, p_meaning_en text, p_meaning_ne text,
  p_example_ja text, p_example_en text, p_example_ne text, p_note_en text, p_note_ne text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_clean text;
begin
  if nullif(trim(coalesce(p_ja, '')), '') is null or nullif(trim(coalesce(p_meaning_en, '')), '') is null then
    raise exception 'daily_item_required';
  end if;
  update public.daily_items set
    ja = trim(p_ja),
    kana = nullif(trim(coalesce(p_kana, '')), ''),
    meaning_en = trim(p_meaning_en),
    meaning_ne = nullif(trim(coalesce(p_meaning_ne, '')), ''),
    example_ja = nullif(trim(coalesce(p_example_ja, '')), ''),
    example_en = nullif(trim(coalesce(p_example_en, '')), ''),
    example_ne = nullif(trim(coalesce(p_example_ne, '')), ''),
    note_en = nullif(trim(coalesce(p_note_en, '')), ''),
    note_ne = nullif(trim(coalesce(p_note_ne, '')), ''),
    updated_at = now(),
    updated_by = v_admin
  where id = p_id;
  if not found then
    raise exception 'daily_bad_item';
  end if;
  perform public.log_admin_action('daily_edit_item', null, null, jsonb_build_object('item', p_id, 'ja', trim(p_ja)));
end;
$$;

/** Per theme: draft / published items and how many learners started, read the lesson, passed the quiz. */
create or replace function public.admin_daily_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'theme', t.code,
      'drafts', (select count(*) from public.daily_items i where i.theme = t.code and i.status = 'draft'),
      'published', (select count(*) from public.daily_items i where i.theme = t.code and i.status = 'published'),
      'started', (select count(*) from public.daily_progress p where p.theme = t.code),
      'lesson_done', (select count(*) from public.daily_progress p where p.theme = t.code and p.lesson_done_at is not null),
      'quiz_passed', (select count(*) from public.daily_progress p where p.theme = t.code and p.quiz_passed_at is not null)
    ) order by t.position), '[]'::jsonb)
    from public.daily_themes t
  );
end;
$$;

create or replace function public.admin_daily_save_settings(p_lesson int, p_quiz int, p_pass int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_lesson is null or p_lesson < 0 or p_lesson > 1000 or p_quiz is null or p_quiz < 0 or p_quiz > 1000
     or p_pass is null or p_pass < 10 or p_pass > 100 then
    raise exception 'daily_bad_settings';
  end if;
  update public.daily_settings set credits_lesson = p_lesson, credits_quiz = p_quiz, pass_pct = p_pass, updated_at = now() where id;
  perform public.log_admin_action('daily_settings', null, null,
    jsonb_build_object('lesson', p_lesson, 'quiz', p_quiz, 'pass', p_pass));
end;
$$;

-- 7. Permissions -------------------------------------------------------------
revoke all on function public._daily_live_parts(text) from public, anon, authenticated;
revoke all on function public._daily_theme_progress(uuid, text) from public, anon, authenticated;
revoke all on function public._daily_credit(uuid, int, text, text) from public, anon, authenticated;
revoke all on function public.my_daily_progress() from public, anon;
revoke all on function public.daily_read_part(uuid) from public, anon;
revoke all on function public.daily_quiz_complete(text, int, int) from public, anon;
revoke all on function public.admin_daily_set_status(uuid[], text) from public, anon;
revoke all on function public.admin_daily_save_item(uuid, text, text, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.admin_daily_overview() from public, anon;
revoke all on function public.admin_daily_save_settings(int, int, int) from public, anon;
grant execute on function public.my_daily_progress() to authenticated;
grant execute on function public.daily_read_part(uuid) to authenticated;
grant execute on function public.daily_quiz_complete(text, int, int) to authenticated;
grant execute on function public.admin_daily_set_status(uuid[], text) to authenticated;
grant execute on function public.admin_daily_save_item(uuid, text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_daily_overview() to authenticated;
grant execute on function public.admin_daily_save_settings(int, int, int) to authenticated;
