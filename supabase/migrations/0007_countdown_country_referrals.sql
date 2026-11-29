-- =====================================================================
-- Gakuzen — JLPT exam countdown, country, referrals, staff-only Live Activity
--
-- 1. jlpt_exams: official JLPT dates and start times (Japan time), edited
--    in Admin → JLPT Exam Dates. The JLPT page counts down to the next one.
-- 2. countries + profiles.country_code: chosen at registration (or later
--    in Settings); shown as a flag next to the username.
-- 3. Referrals: every account gets a unique referral code; a new account
--    can be linked to ONE referrer, only when it is created (code or link).
--    Not a reward system: we only count people and add up their levels.
-- 4. Live Activity & Leaderboard: teachers and admins only.
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run
-- (after 0001–0006). Existing accounts get a referral code automatically.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. JLPT exam dates
-- ---------------------------------------------------------------------
create table public.jlpt_exams (
  id uuid primary key default gen_random_uuid(),
  exam_date date not null unique,
  -- Start times in Japan (in Japan N1/N2 are in the morning, N3–N5 in the afternoon).
  morning_start time not null default '09:10',   -- N1, N2
  afternoon_start time not null default '15:10', -- N3, N4, N5
  note text check (note is null or length(note) <= 200),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

-- Official date and start times for the December 2026 test (JEES, 2026年第2回実施案内).
insert into public.jlpt_exams (exam_date, morning_start, afternoon_start, note)
values ('2026-12-06', '09:10', '15:10', 'Official (JEES): N1/N2 start 9:10, N3–N5 start 15:10')
on conflict (exam_date) do nothing;

create function public.admin_save_jlpt_exam(
  p_id uuid, p_date date, p_morning time, p_afternoon time, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_id uuid := p_id;
begin
  if p_date is null or p_morning is null or p_afternoon is null then
    raise exception 'invalid_exam';
  end if;
  if exists (select 1 from public.jlpt_exams where exam_date = p_date and id is distinct from p_id) then
    raise exception 'exam_date_exists';
  end if;
  if v_id is null then
    insert into public.jlpt_exams (exam_date, morning_start, afternoon_start, note, updated_by)
    values (p_date, p_morning, p_afternoon, nullif(trim(coalesce(p_note, '')), ''), v_admin)
    returning id into v_id;
  else
    update public.jlpt_exams
    set exam_date = p_date, morning_start = p_morning, afternoon_start = p_afternoon,
        note = nullif(trim(coalesce(p_note, '')), ''), updated_at = now(), updated_by = v_admin
    where id = v_id;
    if not found then
      raise exception 'invalid_exam';
    end if;
  end if;
  perform public.log_admin_action('save_jlpt_exam', null, null,
    jsonb_build_object('date', p_date, 'morning', p_morning, 'afternoon', p_afternoon));
  return v_id;
end;
$$;

create function public.admin_delete_jlpt_exam(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date date;
begin
  perform public.require_admin();
  delete from public.jlpt_exams where id = p_id returning exam_date into v_date;
  if v_date is null then
    raise exception 'invalid_exam';
  end if;
  perform public.log_admin_action('delete_jlpt_exam', null, null, jsonb_build_object('date', v_date));
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Countries
-- ---------------------------------------------------------------------
create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name text not null
);

insert into public.countries (code, name) values
  ('AF', 'Afghanistan'),
  ('AX', 'Aland Islands'),
  ('AL', 'Albania'),
  ('DZ', 'Algeria'),
  ('AS', 'American Samoa'),
  ('AD', 'Andorra'),
  ('AO', 'Angola'),
  ('AI', 'Anguilla'),
  ('AQ', 'Antarctica'),
  ('AG', 'Antigua and Barbuda'),
  ('AR', 'Argentina'),
  ('AM', 'Armenia'),
  ('AW', 'Aruba'),
  ('AU', 'Australia'),
  ('AT', 'Austria'),
  ('AZ', 'Azerbaijan'),
  ('BS', 'Bahamas'),
  ('BH', 'Bahrain'),
  ('BD', 'Bangladesh'),
  ('BB', 'Barbados'),
  ('BY', 'Belarus'),
  ('BE', 'Belgium'),
  ('BZ', 'Belize'),
  ('BJ', 'Benin'),
  ('BM', 'Bermuda'),
  ('BT', 'Bhutan'),
  ('BO', 'Bolivia'),
  ('BQ', 'Bonaire, Sint Eustatius and Saba'),
  ('BA', 'Bosnia and Herzegovina'),
  ('BW', 'Botswana'),
  ('BV', 'Bouvet Island'),
  ('BR', 'Brazil'),
  ('IO', 'British Indian Ocean Territory'),
  ('BN', 'Brunei Darussalam'),
  ('BG', 'Bulgaria'),
  ('BF', 'Burkina Faso'),
  ('BI', 'Burundi'),
  ('CV', 'Cabo Verde'),
  ('KH', 'Cambodia'),
  ('CM', 'Cameroon'),
  ('CA', 'Canada'),
  ('KY', 'Cayman Islands'),
  ('CF', 'Central African Republic'),
  ('TD', 'Chad'),
  ('CL', 'Chile'),
  ('CN', 'China'),
  ('CX', 'Christmas Island'),
  ('CC', 'Cocos (Keeling) Islands'),
  ('CO', 'Colombia'),
  ('KM', 'Comoros'),
  ('CK', 'Cook Islands'),
  ('CR', 'Costa Rica'),
  ('HR', 'Croatia'),
  ('CU', 'Cuba'),
  ('CW', 'Curaçao'),
  ('CY', 'Cyprus'),
  ('CZ', 'Czech Republic'),
  ('CI', 'Côte d''Ivoire'),
  ('CD', 'Democratic Republic of the Congo'),
  ('DK', 'Denmark'),
  ('DJ', 'Djibouti'),
  ('DM', 'Dominica'),
  ('DO', 'Dominican Republic'),
  ('EC', 'Ecuador'),
  ('EG', 'Egypt'),
  ('SV', 'El Salvador'),
  ('GQ', 'Equatorial Guinea'),
  ('ER', 'Eritrea'),
  ('EE', 'Estonia'),
  ('SZ', 'Eswatini'),
  ('ET', 'Ethiopia'),
  ('FK', 'Falkland Islands'),
  ('FO', 'Faroe Islands'),
  ('FM', 'Federated States of Micronesia'),
  ('FJ', 'Fiji'),
  ('FI', 'Finland'),
  ('FR', 'France'),
  ('GF', 'French Guiana'),
  ('PF', 'French Polynesia'),
  ('TF', 'French Southern Territories'),
  ('GA', 'Gabon'),
  ('GM', 'Gambia'),
  ('GE', 'Georgia'),
  ('DE', 'Germany'),
  ('GH', 'Ghana'),
  ('GI', 'Gibraltar'),
  ('GR', 'Greece'),
  ('GL', 'Greenland'),
  ('GD', 'Grenada'),
  ('GP', 'Guadeloupe'),
  ('GU', 'Guam'),
  ('GT', 'Guatemala'),
  ('GG', 'Guernsey'),
  ('GN', 'Guinea'),
  ('GW', 'Guinea-Bissau'),
  ('GY', 'Guyana'),
  ('HT', 'Haiti'),
  ('HM', 'Heard Island and McDonald Islands'),
  ('VA', 'Holy See'),
  ('HN', 'Honduras'),
  ('HK', 'Hong Kong'),
  ('HU', 'Hungary'),
  ('IS', 'Iceland'),
  ('IN', 'India'),
  ('ID', 'Indonesia'),
  ('IR', 'Iran'),
  ('IQ', 'Iraq'),
  ('IE', 'Ireland'),
  ('IM', 'Isle of Man'),
  ('IL', 'Israel'),
  ('IT', 'Italy'),
  ('JM', 'Jamaica'),
  ('JP', 'Japan'),
  ('JE', 'Jersey'),
  ('JO', 'Jordan'),
  ('KZ', 'Kazakhstan'),
  ('KE', 'Kenya'),
  ('KI', 'Kiribati'),
  ('XK', 'Kosovo'),
  ('KW', 'Kuwait'),
  ('KG', 'Kyrgyzstan'),
  ('LA', 'Laos'),
  ('LV', 'Latvia'),
  ('LB', 'Lebanon'),
  ('LS', 'Lesotho'),
  ('LR', 'Liberia'),
  ('LY', 'Libya'),
  ('LI', 'Liechtenstein'),
  ('LT', 'Lithuania'),
  ('LU', 'Luxembourg'),
  ('MO', 'Macau'),
  ('MG', 'Madagascar'),
  ('MW', 'Malawi'),
  ('MY', 'Malaysia'),
  ('MV', 'Maldives'),
  ('ML', 'Mali'),
  ('MT', 'Malta'),
  ('MH', 'Marshall Islands'),
  ('MQ', 'Martinique'),
  ('MR', 'Mauritania'),
  ('MU', 'Mauritius'),
  ('YT', 'Mayotte'),
  ('MX', 'Mexico'),
  ('MD', 'Moldova'),
  ('MC', 'Monaco'),
  ('MN', 'Mongolia'),
  ('ME', 'Montenegro'),
  ('MS', 'Montserrat'),
  ('MA', 'Morocco'),
  ('MZ', 'Mozambique'),
  ('MM', 'Myanmar'),
  ('NA', 'Namibia'),
  ('NR', 'Nauru'),
  ('NP', 'Nepal'),
  ('NL', 'Netherlands'),
  ('NC', 'New Caledonia'),
  ('NZ', 'New Zealand'),
  ('NI', 'Nicaragua'),
  ('NE', 'Niger'),
  ('NG', 'Nigeria'),
  ('NU', 'Niue'),
  ('NF', 'Norfolk Island'),
  ('KP', 'North Korea'),
  ('MK', 'North Macedonia'),
  ('MP', 'Northern Mariana Islands'),
  ('NO', 'Norway'),
  ('OM', 'Oman'),
  ('PK', 'Pakistan'),
  ('PW', 'Palau'),
  ('PA', 'Panama'),
  ('PG', 'Papua New Guinea'),
  ('PY', 'Paraguay'),
  ('PE', 'Peru'),
  ('PH', 'Philippines'),
  ('PN', 'Pitcairn'),
  ('PL', 'Poland'),
  ('PT', 'Portugal'),
  ('PR', 'Puerto Rico'),
  ('QA', 'Qatar'),
  ('CG', 'Republic of the Congo'),
  ('RO', 'Romania'),
  ('RU', 'Russia'),
  ('RW', 'Rwanda'),
  ('RE', 'Réunion'),
  ('BL', 'Saint Barthélemy'),
  ('SH', 'Saint Helena, Ascension and Tristan da Cunha'),
  ('KN', 'Saint Kitts and Nevis'),
  ('LC', 'Saint Lucia'),
  ('MF', 'Saint Martin'),
  ('PM', 'Saint Pierre and Miquelon'),
  ('VC', 'Saint Vincent and the Grenadines'),
  ('WS', 'Samoa'),
  ('SM', 'San Marino'),
  ('ST', 'Sao Tome and Principe'),
  ('SA', 'Saudi Arabia'),
  ('SN', 'Senegal'),
  ('RS', 'Serbia'),
  ('SC', 'Seychelles'),
  ('SL', 'Sierra Leone'),
  ('SG', 'Singapore'),
  ('SX', 'Sint Maarten'),
  ('SK', 'Slovakia'),
  ('SI', 'Slovenia'),
  ('SB', 'Solomon Islands'),
  ('SO', 'Somalia'),
  ('ZA', 'South Africa'),
  ('GS', 'South Georgia and the South Sandwich Islands'),
  ('KR', 'South Korea'),
  ('SS', 'South Sudan'),
  ('ES', 'Spain'),
  ('LK', 'Sri Lanka'),
  ('PS', 'State of Palestine'),
  ('SD', 'Sudan'),
  ('SR', 'Suriname'),
  ('SJ', 'Svalbard and Jan Mayen'),
  ('SE', 'Sweden'),
  ('CH', 'Switzerland'),
  ('SY', 'Syria'),
  ('TW', 'Taiwan'),
  ('TJ', 'Tajikistan'),
  ('TZ', 'Tanzania'),
  ('TH', 'Thailand'),
  ('TL', 'Timor-Leste'),
  ('TG', 'Togo'),
  ('TK', 'Tokelau'),
  ('TO', 'Tonga'),
  ('TT', 'Trinidad and Tobago'),
  ('TN', 'Tunisia'),
  ('TM', 'Turkmenistan'),
  ('TC', 'Turks and Caicos Islands'),
  ('TV', 'Tuvalu'),
  ('TR', 'Türkiye'),
  ('UG', 'Uganda'),
  ('UA', 'Ukraine'),
  ('AE', 'United Arab Emirates'),
  ('GB', 'United Kingdom'),
  ('UM', 'United States Minor Outlying Islands'),
  ('US', 'United States of America'),
  ('UY', 'Uruguay'),
  ('UZ', 'Uzbekistan'),
  ('VU', 'Vanuatu'),
  ('VE', 'Venezuela'),
  ('VN', 'Vietnam'),
  ('VG', 'Virgin Islands (British)'),
  ('VI', 'Virgin Islands (U.S.)'),
  ('WF', 'Wallis and Futuna'),
  ('EH', 'Western Sahara'),
  ('YE', 'Yemen'),
  ('ZM', 'Zambia'),
  ('ZW', 'Zimbabwe')
on conflict (code) do update set name = excluded.name;

alter table public.profiles
  add column country_code text references public.countries (code);

-- Change your own country (Settings). Null clears it.
create function public.set_my_country(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_code text := upper(nullif(trim(coalesce(p_code, '')), ''));
begin
  if v_code is not null and not exists (select 1 from public.countries where code = v_code) then
    raise exception 'invalid_country';
  end if;
  update public.profiles set country_code = v_code where id = v_uid;
end;
$$;

-- Country of another (active) user, for public profiles.
create function public.get_user_country(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.country_code from public.profiles p
  where public.require_active_user() is not null
    and p.username = lower(p_username) and p.status = 'active';
$$;

-- ---------------------------------------------------------------------
-- 3. Referrals
-- ---------------------------------------------------------------------

-- 8 random characters without easily confused ones (0/O, 1/I).
create function public._new_referral_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
begin
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_code := '';
    for i in 0 .. 7 loop
      v_code := v_code || substr(v_alphabet, 1 + (get_byte(v_bytes, i) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
  end loop;
  return v_code;
end;
$$;

alter table public.profiles add column referral_code text;

-- Every existing account gets its own code.
do $$
declare
  r record;
begin
  for r in select id from public.profiles where referral_code is null loop
    update public.profiles set referral_code = public._new_referral_code() where id = r.id;
  end loop;
end $$;

alter table public.profiles alter column referral_code set not null;
alter table public.profiles add constraint profiles_referral_code_key unique (referral_code);
alter table public.profiles add constraint profiles_referral_code_format check (referral_code ~ '^[A-Z2-9]{8}$');

-- New accounts get a code automatically.
create function public._set_referral_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.referral_code is null then
    new.referral_code := public._new_referral_code();
  end if;
  return new;
end;
$$;

create trigger profiles_referral_code
  before insert on public.profiles
  for each row execute function public._set_referral_code();

-- The code can never be changed through the website.
create function public._keep_referral_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.referral_code := old.referral_code;
  return new;
end;
$$;

create trigger profiles_referral_code_fixed
  before update of referral_code on public.profiles
  for each row execute function public._keep_referral_code();

-- Who brought whom. One row per referred account (= at most one referrer),
-- written only when the account is created; nobody can change it later.
create table public.referrals (
  referred_id uuid primary key references public.profiles (id) on delete cascade,
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  via text not null check (via in ('link', 'code')),
  code_used text not null,
  created_at timestamptz not null default now(),
  constraint referrals_not_self check (referred_id <> referrer_id)
);
create index referrals_referrer_idx on public.referrals (referrer_id);

-- Profile creation on sign-up, now also saving the country and the referrer.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first text := coalesce(new.raw_user_meta_data ->> 'first_name', '');
  v_last text := coalesce(new.raw_user_meta_data ->> 'last_name', '');
  v_country text := upper(nullif(trim(coalesce(new.raw_user_meta_data ->> 'country_code', '')), ''));
  v_ref text := upper(trim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')));
  v_via text := case when new.raw_user_meta_data ->> 'referral_via' = 'link' then 'link' else 'code' end;
  v_referrer uuid;
begin
  if v_country is not null and not exists (select 1 from public.countries where code = v_country) then
    v_country := null;
  end if;
  insert into public.profiles (id, username, first_name, last_name, country_code)
  values (new.id, public.generate_username(v_first, v_last), left(v_first, 100), left(v_last, 100), v_country);

  if v_ref <> '' then
    select id into v_referrer from public.profiles where referral_code = v_ref;
    if v_referrer is not null and v_referrer <> new.id then
      insert into public.referrals (referred_id, referrer_id, via, code_used)
      values (new.id, v_referrer, v_via, v_ref)
      on conflict (referred_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

-- "Successfully registered" = the email address has been confirmed.
create function public._account_confirmed(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null);
$$;

-- A user's current growth level (the same level shown everywhere else).
create function public._current_level(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select (public.growth_for_credits(c.lifetime) ->> 'level')::int from public.credit_totals(p_user) c;
$$;

-- Total referrals and Referral Impact (sum of current levels) for one user.
create function public._referral_stats(p_user uuid)
returns table (total bigint, impact bigint, pending bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) filter (where public._account_confirmed(r.referred_id)),
         coalesce(sum(public._current_level(r.referred_id)) filter (where public._account_confirmed(r.referred_id)), 0),
         count(*) filter (where not public._account_confirmed(r.referred_id))
  from public.referrals r
  where r.referrer_id = p_user;
$$;

-- Registration page: is this code valid? Returns the inviter's username.
create function public.referral_code_owner(p_code text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.username from public.profiles p
  where p.referral_code = upper(trim(coalesce(p_code, ''))) and p.status = 'active';
$$;

-- The caller's own referral numbers.
create function public.my_referral_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_s record;
begin
  select * into v_s from public._referral_stats(v_uid);
  return jsonb_build_object(
    'code', (select referral_code from public.profiles where id = v_uid),
    'total', v_s.total,
    'impact', v_s.impact,
    'pending', v_s.pending
  );
end;
$$;

-- The caller's own referred people: only these four fields.
create function public.my_referrals()
returns table (full_name text, username text, joined_at timestamptz, level int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  return query
  select trim(p.first_name || ' ' || p.last_name), p.username, p.created_at, public._current_level(p.id)
  from public.referrals r
  join public.profiles p on p.id = r.referred_id
  where r.referrer_id = v_uid and public._account_confirmed(p.id)
  order by p.created_at desc;
end;
$$;

-- Email without dots/"+tags" for Gmail and without "+tags" elsewhere,
-- to spot the same person registering twice.
create function public._normalized_email(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(lower(p_email), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(p_email), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else split_part(split_part(lower(p_email), '@', 1), '+', 1) || '@' || split_part(lower(p_email), '@', 2)
  end;
$$;

-- Admin: every account with its referral numbers.
create function public.admin_referral_users(
  p_search text default null, p_from date default null, p_to date default null,
  p_limit int default 50, p_offset int default 0
)
returns table (
  user_id uuid, username text, full_name text, role text, status text, joined_at timestamptz,
  referral_code text, referred_by text, total_referrals bigint, referral_impact bigint,
  pending_referrals bigint, total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select p.id, p.username, trim(p.first_name || ' ' || p.last_name), p.role, p.status, p.created_at,
         p.referral_code,
         (select x.username from public.referrals r join public.profiles x on x.id = r.referrer_id where r.referred_id = p.id),
         s.total, s.impact, s.pending,
         count(*) over ()
  from public.profiles p
  cross join lateral public._referral_stats(p.id) s
  where (p_search is null or p_search = '' or p.username ilike '%' || p_search || '%'
         or p.referral_code = upper(trim(p_search)))
    and (p_from is null or (p.created_at at time zone 'Asia/Tokyo')::date >= p_from)
    and (p_to is null or (p.created_at at time zone 'Asia/Tokyo')::date <= p_to)
  order by s.total desc, s.impact desc, p.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Admin: who referred whom, with warning signs.
-- Flags: unconfirmed (email not confirmed, not counted), same_email (another
-- account with the same address apart from dots/+tags), same_name (another
-- account with the same full name), burst (the referrer brought 5+ accounts
-- within 24 hours), suspended, no_quiz (joined 7+ days ago, no quiz yet).
create function public.admin_referral_records(
  p_search text default null, p_from date default null, p_to date default null,
  p_flagged boolean default false, p_limit int default 50, p_offset int default 0
)
returns table (
  referred_id uuid, referred_username text, referred_name text, referred_email text,
  joined_at timestamptz, level int, referrer_id uuid, referrer_username text, via text,
  flags text[], total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  with base as (
    select r.referred_id as rid, r.referrer_id as fid, r.via as rvia, r.created_at as rat,
           p.username as runame, trim(p.first_name || ' ' || p.last_name) as rname, p.status as rstatus,
           p.created_at as rjoined, u.email::text as remail, u.email_confirmed_at as rconfirmed,
           f.username as funame
    from public.referrals r
    join public.profiles p on p.id = r.referred_id
    join auth.users u on u.id = r.referred_id
    join public.profiles f on f.id = r.referrer_id
  ),
  flagged as (
    select b.*, array_remove(array[
      case when b.rconfirmed is null then 'unconfirmed' end,
      case when exists (select 1 from auth.users u2 where u2.id <> b.rid
                        and public._normalized_email(u2.email) = public._normalized_email(b.remail)) then 'same_email' end,
      case when b.rname <> '' and exists (select 1 from public.profiles p2 where p2.id <> b.rid
                        and lower(trim(p2.first_name || ' ' || p2.last_name)) = lower(b.rname)) then 'same_name' end,
      case when (select count(*) from public.referrals r2 where r2.referrer_id = b.fid
                 and r2.created_at between b.rat - interval '24 hours' and b.rat + interval '24 hours') >= 5 then 'burst' end,
      case when b.rstatus <> 'active' then 'suspended' end,
      case when b.rjoined < now() - interval '7 days' and not exists (
             select 1 from public.quiz_sessions s where s.user_id = b.rid and s.status = 'completed') then 'no_quiz' end
    ], null) as fl
    from base b
  )
  select x.rid, x.runame, x.rname, x.remail, x.rjoined, public._current_level(x.rid), x.fid, x.funame, x.rvia,
         x.fl, count(*) over ()
  from flagged x
  where (p_search is null or p_search = '' or x.runame ilike '%' || p_search || '%' or x.funame ilike '%' || p_search || '%')
    and (p_from is null or (x.rjoined at time zone 'Asia/Tokyo')::date >= p_from)
    and (p_to is null or (x.rjoined at time zone 'Asia/Tokyo')::date <= p_to)
    and (not coalesce(p_flagged, false) or cardinality(x.fl) > 0)
  order by x.rjoined desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Live Activity & Leaderboard: teachers and admins only
-- ---------------------------------------------------------------------
create or replace function public.get_activity_feed(p_limit int default 30)
returns table (
  username text, section text, scope text, category text,
  score int, out_of int, completed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, s.section, s.scope, s.category, s.correct_count, s.question_count, s.completed_at
  from public.quiz_sessions s
  join public.profiles p on p.id = s.user_id
  where public.require_teacher() is not null
    and s.status = 'completed' and s.mode = 'standard'
    and p.show_in_community and p.status = 'active'
  order by s.completed_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

create or replace function public.get_leaderboard(p_filter text, p_ranking text, p_limit int default 50)
returns table (
  rank bigint, username text, quizzes bigint, best_percent numeric, average_percent numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_teacher();
  if p_filter not in ('all', 'N1', 'N2', 'N3', 'N4', 'N5', 'driving', 'daily_life') then
    raise exception 'invalid_filter';
  end if;
  if p_ranking not in ('highest', 'most', 'average') then
    raise exception 'invalid_ranking';
  end if;

  return query
  with done as (
    select s.user_id, s.completed_at, 100.0 * s.correct_count / nullif(s.question_count, 0) as pct
    from public.quiz_sessions s
    where s.status = 'completed' and s.mode = 'standard'
      and (
        p_filter = 'all'
        or (p_filter in ('N1', 'N2', 'N3', 'N4', 'N5') and s.section = 'jlpt' and s.scope = p_filter)
        or (p_filter = 'driving' and s.section = 'driving')
        or (p_filter = 'daily_life' and s.section = 'daily_life')
      )
  ),
  agg as (
    select d.user_id, count(*) as n, max(d.pct) as best, avg(d.pct) as avg_pct,
           max(d.completed_at) as last_at
    from done d group by d.user_id
  ),
  best_at as (
    select distinct on (d.user_id) d.user_id, d.completed_at as reached_at
    from done d join agg a on a.user_id = d.user_id and d.pct = a.best
    order by d.user_id, d.completed_at
  )
  select
    row_number() over (order by
      case p_ranking when 'highest' then a.best when 'most' then a.n::numeric else a.avg_pct end desc,
      a.n desc,
      case when p_ranking = 'highest' then b.reached_at else a.last_at end asc
    ),
    p.username, a.n, round(a.best, 1), round(a.avg_pct, 1)
  from agg a
  join public.profiles p on p.id = a.user_id
  join best_at b on b.user_id = a.user_id
  where p.show_in_community and p.status = 'active'
  order by 1
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security and permissions
-- ---------------------------------------------------------------------
alter table public.jlpt_exams enable row level security;
alter table public.countries enable row level security;
alter table public.referrals enable row level security;

create policy "exam dates readable by logged-in users" on public.jlpt_exams
  for select to authenticated using (true);
create policy "countries readable by everyone" on public.countries
  for select to anon, authenticated using (true);
create policy "own referrals (as referrer or referred) and admins" on public.referrals
  for select to authenticated using (referrer_id = auth.uid() or referred_id = auth.uid() or public.is_admin());

grant select on public.jlpt_exams, public.referrals to authenticated;
grant select on public.countries to anon, authenticated;

revoke execute on function
  public.admin_save_jlpt_exam(uuid, date, time, time, text), public.admin_delete_jlpt_exam(uuid),
  public.set_my_country(text), public.get_user_country(text),
  public._new_referral_code(), public._set_referral_code(), public._keep_referral_code(),
  public._account_confirmed(uuid), public._current_level(uuid), public._referral_stats(uuid),
  public.referral_code_owner(text), public.my_referral_summary(), public.my_referrals(),
  public._normalized_email(text),
  public.admin_referral_users(text, date, date, int, int),
  public.admin_referral_records(text, date, date, boolean, int, int),
  public.get_activity_feed(int), public.get_leaderboard(text, text, int)
from public, anon;

grant execute on function
  public.admin_save_jlpt_exam(uuid, date, time, time, text), public.admin_delete_jlpt_exam(uuid),
  public.set_my_country(text), public.get_user_country(text),
  public.my_referral_summary(), public.my_referrals(),
  public.admin_referral_users(text, date, date, int, int),
  public.admin_referral_records(text, date, date, boolean, int, int),
  public.get_activity_feed(int), public.get_leaderboard(text, text, int)
to authenticated;

-- Checking a referral code happens on the registration page (before login).
grant execute on function public.referral_code_owner(text) to anon, authenticated;
