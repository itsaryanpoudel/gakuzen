-- =====================================================================
-- Gakuzen — teachers and classes
--
-- A teacher can see the progress of the students in their own classes
-- (name, email, growth level, credits, quiz history and answers, Study
-- Notebook) and nothing else. Teachers can't change any student data.
-- Students join a class with its code; admins can also add/remove
-- students manually and make accounts teachers.
--
-- HOW TO RUN: Supabase → SQL Editor → paste → Run (after 0001–0004).
-- =====================================================================

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('student', 'teacher', 'admin'));

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  -- Join code: 6 characters, no easily confused ones (0/O, 1/I).
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);
create index classes_teacher_idx on public.classes (teacher_id);

create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  -- null = joined with the class code; otherwise the admin who added them
  added_by uuid references public.profiles (id) on delete set null,
  primary key (class_id, student_id)
);
create index class_members_student_idx on public.class_members (student_id);

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Caller is an active teacher or admin (raises otherwise). Returns the caller's id.
create function public.require_teacher()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  if not exists (select 1 from public.profiles where id = v_uid and role in ('teacher', 'admin')) then
    raise exception 'teacher_only' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- True when the caller is an active teacher with this student in one of
-- their classes. Used by the Row Level Security policies below.
create function public.teaches(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_members m
    join public.classes c on c.id = m.class_id
    join public.profiles t on t.id = c.teacher_id
    where m.student_id = p_student
      and c.teacher_id = auth.uid()
      and t.role in ('teacher', 'admin')
      and t.status = 'active'
  );
$$;

-- The caller owns the class (or is an admin); raises otherwise.
create function public._require_class_owner(p_class uuid)
returns public.classes
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_teacher();
  v_c public.classes;
begin
  select * into v_c from public.classes where id = p_class;
  if not found or (v_c.teacher_id <> v_uid and not public.is_admin()) then
    raise exception 'class_not_found';
  end if;
  return v_c;
end;
$$;

create function public._new_class_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := '';
    for i in 1 .. 6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.classes where code = v_code);
  end loop;
  return v_code;
end;
$$;

-- ---------------------------------------------------------------------
-- Teacher functions
-- ---------------------------------------------------------------------

create function public.teacher_create_class(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_teacher();
  v_id uuid;
begin
  if nullif(trim(coalesce(p_name, '')), '') is null or length(trim(p_name)) > 80 then
    raise exception 'invalid_class_name';
  end if;
  insert into public.classes (teacher_id, name, code)
  values (v_uid, trim(p_name), public._new_class_code())
  returning id into v_id;
  return v_id;
end;
$$;

create function public.teacher_rename_class(p_class uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._require_class_owner(p_class);
  if nullif(trim(coalesce(p_name, '')), '') is null or length(trim(p_name)) > 80 then
    raise exception 'invalid_class_name';
  end if;
  update public.classes set name = trim(p_name) where id = p_class;
end;
$$;

-- Makes a new join code (e.g. if the old one was shared too widely).
-- Students already in the class stay in it.
create function public.teacher_new_class_code(p_class uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := public._new_class_code();
begin
  perform public._require_class_owner(p_class);
  update public.classes set code = v_code where id = p_class;
  return v_code;
end;
$$;

-- Deletes the class and its member list. Students' own data is untouched.
create function public.teacher_delete_class(p_class uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.classes := public._require_class_owner(p_class);
begin
  if v_c.teacher_id <> auth.uid() then
    perform public.log_admin_action('delete_class', null, null,
      jsonb_build_object('class', v_c.name, 'code', v_c.code, 'teacher_id', v_c.teacher_id));
  end if;
  delete from public.classes where id = p_class;
end;
$$;

create function public.teacher_remove_student(p_class uuid, p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.classes := public._require_class_owner(p_class);
begin
  delete from public.class_members where class_id = p_class and student_id = p_student;
  if v_c.teacher_id <> auth.uid() then
    perform public.log_admin_action('remove_from_class', p_student, null,
      jsonb_build_object('class', v_c.name, 'class_id', v_c.id));
  end if;
end;
$$;

-- The teacher's own classes.
create function public.teacher_classes()
returns table (id uuid, name text, code text, members bigint, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_teacher();
begin
  return query
  select c.id, c.name, c.code,
         (select count(*) from public.class_members m where m.class_id = c.id),
         c.created_at
  from public.classes c
  where c.teacher_id = v_uid
  order by c.created_at;
end;
$$;

create function public.teacher_class_info(p_class uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c public.classes := public._require_class_owner(p_class);
begin
  return jsonb_build_object(
    'id', v_c.id, 'name', v_c.name, 'code', v_c.code, 'created_at', v_c.created_at,
    'teacher_username', (select username from public.profiles where id = v_c.teacher_id)
  );
end;
$$;

-- Students in one class with a progress summary.
create function public.teacher_class_students(p_class uuid)
returns table (
  student_id uuid, username text, first_name text, last_name text, email text, status text,
  level int, level_name text, spendable_credits int, lifetime_credits int,
  completed_quizzes bigint, average_percent numeric, last_quiz_at timestamptz, joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_class_owner(p_class);
  return query
  select p.id, p.username, p.first_name, p.last_name, u.email::text, p.status,
         (g ->> 'level')::int, g ->> 'name', c.spendable, c.lifetime,
         (select count(*) from public.quiz_sessions s
           where s.user_id = p.id and s.status = 'completed' and s.mode = 'standard'),
         (select round(avg(100.0 * s.correct_count / nullif(s.question_count, 0)), 1) from public.quiz_sessions s
           where s.user_id = p.id and s.status = 'completed' and s.mode = 'standard'),
         (select max(s.completed_at) from public.quiz_sessions s
           where s.user_id = p.id and s.status = 'completed' and s.mode = 'standard'),
         m.joined_at
  from public.class_members m
  join public.profiles p on p.id = m.student_id
  join auth.users u on u.id = p.id
  cross join lateral public.credit_totals(p.id) c
  cross join lateral (select public.growth_for_credits(c.lifetime) as g) gl
  where m.class_id = p_class
  order by p.last_name, p.first_name, p.username;
end;
$$;

-- One student's details for their teacher (or an admin).
create function public.teacher_get_student(p_student uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_teacher();
  v_p public.profiles;
  v_spend int;
  v_life int;
begin
  if not (public.teaches(p_student) or public.is_admin()) then
    raise exception 'student_not_found';
  end if;
  select * into v_p from public.profiles where id = p_student;
  if not found then
    raise exception 'student_not_found';
  end if;
  select spendable, lifetime into v_spend, v_life from public.credit_totals(p_student);
  return jsonb_build_object(
    'id', v_p.id, 'username', v_p.username, 'first_name', v_p.first_name, 'last_name', v_p.last_name,
    'email', (select email from auth.users where id = p_student),
    'status', v_p.status, 'joined_at', v_p.created_at,
    'spendable_credits', v_spend,
    'growth', public.growth_for_credits(v_life),
    'notebook_count', (select count(*) from public.notebook_entries where user_id = p_student),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.class_members m join public.classes c on c.id = m.class_id
      where m.student_id = p_student and (c.teacher_id = v_uid or public.is_admin())
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Student functions
-- ---------------------------------------------------------------------

create function public.join_class(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_c public.classes;
begin
  select * into v_c from public.classes where code = upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  if not found then
    raise exception 'class_not_found';
  end if;
  insert into public.class_members (class_id, student_id) values (v_c.id, v_uid)
  on conflict do nothing;
  return jsonb_build_object(
    'class_name', v_c.name,
    'teacher_username', (select username from public.profiles where id = v_c.teacher_id)
  );
end;
$$;

create function public.leave_class(p_class uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  delete from public.class_members where class_id = p_class and student_id = v_uid;
end;
$$;

create function public.my_classes()
returns table (class_id uuid, name text, teacher_username text, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  return query
  select c.id, c.name, t.username, m.joined_at
  from public.class_members m
  join public.classes c on c.id = m.class_id
  join public.profiles t on t.id = c.teacher_id
  where m.student_id = v_uid
  order by m.joined_at;
end;
$$;

-- ---------------------------------------------------------------------
-- Admin functions
-- ---------------------------------------------------------------------

-- Make an account a teacher or a student. (Admin rights are still only
-- given from the SQL Editor.)
create function public.admin_set_role(p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_old text;
begin
  if p_role not in ('student', 'teacher') then
    raise exception 'invalid_role';
  end if;
  if p_user = v_admin then
    raise exception 'cannot_change_own_status';
  end if;
  select role into v_old from public.profiles where id = p_user;
  if v_old is null then
    raise exception 'student_not_found';
  end if;
  if v_old = 'admin' then
    raise exception 'cannot_change_admin';
  end if;
  update public.profiles set role = p_role where id = p_user;
  perform public.log_admin_action('set_role', p_user, null, jsonb_build_object('old', v_old, 'new', p_role));
end;
$$;

create function public.admin_list_classes()
returns table (id uuid, name text, code text, teacher_id uuid, teacher_username text, members bigint, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select c.id, c.name, c.code, c.teacher_id, t.username,
         (select count(*) from public.class_members m where m.class_id = c.id), c.created_at
  from public.classes c join public.profiles t on t.id = c.teacher_id
  order by t.username, c.name;
end;
$$;

create function public.admin_create_class(p_teacher uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.require_admin();
  if not exists (select 1 from public.profiles where id = p_teacher and role in ('teacher', 'admin')) then
    raise exception 'teacher_only';
  end if;
  if nullif(trim(coalesce(p_name, '')), '') is null or length(trim(p_name)) > 80 then
    raise exception 'invalid_class_name';
  end if;
  insert into public.classes (teacher_id, name, code)
  values (p_teacher, trim(p_name), public._new_class_code())
  returning id into v_id;
  perform public.log_admin_action('create_class', p_teacher, null, jsonb_build_object('class', trim(p_name)));
  return v_id;
end;
$$;

create function public.admin_class_add_student(p_class uuid, p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_student uuid;
  v_class text;
begin
  select name into v_class from public.classes where id = p_class;
  if v_class is null then
    raise exception 'class_not_found';
  end if;
  select id into v_student from public.profiles where username = lower(trim(coalesce(p_username, '')));
  if v_student is null then
    raise exception 'student_not_found';
  end if;
  insert into public.class_members (class_id, student_id, added_by) values (p_class, v_student, v_admin)
  on conflict do nothing;
  perform public.log_admin_action('add_to_class', v_student, null, jsonb_build_object('class', v_class, 'class_id', p_class));
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.classes enable row level security;
alter table public.class_members enable row level security;

-- (Helper functions avoid the two policies below querying each other.)
create function public._owns_class(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.classes where id = p_class and teacher_id = auth.uid()) $$;

create function public._in_class(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.class_members where class_id = p_class and student_id = auth.uid()) $$;

create policy "teacher reads own classes, students their classes, admin all" on public.classes
  for select to authenticated using (teacher_id = auth.uid() or public.is_admin() or public._in_class(id));
create policy "class members visible to their teacher, themselves, admin" on public.class_members
  for select to authenticated using (student_id = auth.uid() or public.is_admin() or public._owns_class(class_id));

-- Teachers can READ their students' profiles, quizzes, answers and notebook.
create policy "teacher reads students' profiles" on public.profiles
  for select to authenticated using (public.teaches(id));
create policy "teacher reads students' quizzes" on public.quiz_sessions
  for select to authenticated using (public.teaches(user_id));
create policy "teacher reads students' answered questions" on public.quiz_answers
  for select to authenticated using (
    outcome is not null and exists (
      select 1 from public.quiz_sessions s where s.id = session_id and public.teaches(s.user_id))
  );
create policy "teacher reads students' notebooks" on public.notebook_entries
  for select to authenticated using (public.teaches(user_id));

grant select on public.classes, public.class_members to authenticated;

revoke execute on function
  public.require_teacher(), public.teaches(uuid), public._owns_class(uuid), public._in_class(uuid), public._require_class_owner(uuid), public._new_class_code(),
  public.teacher_create_class(text), public.teacher_rename_class(uuid, text), public.teacher_new_class_code(uuid),
  public.teacher_delete_class(uuid), public.teacher_remove_student(uuid, uuid), public.teacher_classes(),
  public.teacher_class_info(uuid), public.teacher_class_students(uuid), public.teacher_get_student(uuid),
  public.join_class(text), public.leave_class(uuid), public.my_classes(),
  public.admin_set_role(uuid, text), public.admin_list_classes(), public.admin_create_class(uuid, text),
  public.admin_class_add_student(uuid, text)
from public, anon;

grant execute on function
  public.teaches(uuid), public._owns_class(uuid), public._in_class(uuid),
  public.teacher_create_class(text), public.teacher_rename_class(uuid, text), public.teacher_new_class_code(uuid),
  public.teacher_delete_class(uuid), public.teacher_remove_student(uuid, uuid), public.teacher_classes(),
  public.teacher_class_info(uuid), public.teacher_class_students(uuid), public.teacher_get_student(uuid),
  public.join_class(text), public.leave_class(uuid), public.my_classes(),
  public.admin_set_role(uuid, text), public.admin_list_classes(), public.admin_create_class(uuid, text),
  public.admin_class_add_student(uuid, text)
to authenticated;
