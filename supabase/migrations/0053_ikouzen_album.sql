-- =====================================================================
-- 0053: Ikouzen photo album (Dec 2026)
-- =====================================================================
-- Each member's outing photos, private to them (not even admins can see
-- them). The phone makes every photo smaller before uploading (about
-- 0.3 MB + a small preview), so the free 1 GB of storage holds about
-- 3,000 photos.
--   * storage bucket "ikouzen-photos" (private): files at
--     <user id>/<photo id>.jpg and <user id>/<photo id>_t.jpg (preview).
--     A member may only read, add and delete files in their own folder.
--   * ikouzen_photos: category, place, note, date, size of each photo.
--
-- Needs 0050. Safe to run more than once. No existing data changed.

create table if not exists public.ikouzen_photos (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  cat text not null check (cat in ('onsen', 'park', 'food', 'festival', 'drive', 'garden', 'other')),
  place text check (place is null or length(place) <= 60),
  note text check (note is null or length(note) <= 300),
  taken date not null,
  w smallint not null check (w between 1 and 4000),
  h smallint not null check (h between 1 and 4000),
  bytes integer not null check (bytes between 1 and 2097152),
  created_at timestamptz not null default now()
);
create index if not exists ikouzen_photos_user on public.ikouzen_photos (user_id, taken desc, created_at desc);

alter table public.ikouzen_photos enable row level security;
revoke all on public.ikouzen_photos from anon, authenticated;

-- My photos (newest first) and how much space they use.
create or replace function public.ikouzen_album()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  return jsonb_build_object(
    'photos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'path', p.user_id || '/' || p.id || '.jpg', 'thumb', p.user_id || '/' || p.id || '_t.jpg',
        'cat', p.cat, 'place', p.place, 'note', p.note, 'taken', p.taken, 'w', p.w, 'h', p.h)
        order by p.taken desc, p.created_at desc)
      from public.ikouzen_photos p where p.user_id = v_me), '[]'::jsonb),
    'bytes', coalesce((select sum(bytes) from public.ikouzen_photos where user_id = v_me), 0));
end;
$$;

-- Record a photo whose files were just uploaded to my folder (at most 3,000).
create or replace function public.ikouzen_add_photo(
  p_id uuid, p_cat text, p_place text, p_note text, p_taken date, p_w integer, p_h integer, p_bytes integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if p_id is null or p_cat is null or p_cat not in ('onsen', 'park', 'food', 'festival', 'drive', 'garden', 'other')
     or length(coalesce(p_place, '')) > 60 or length(coalesce(p_note, '')) > 300
     or p_taken is null or p_taken < date '1990-01-01' or p_taken > v_today + 1
     or p_w is null or p_w not between 1 and 4000 or p_h is null or p_h not between 1 and 4000
     or p_bytes is null or p_bytes not between 1 and 2097152 then
    raise exception 'invalid_request';
  end if;
  if (select count(*) from public.ikouzen_photos where user_id = v_me) >= 3000 then
    raise exception 'ikz_too_many_items';
  end if;
  insert into public.ikouzen_photos (id, user_id, cat, place, note, taken, w, h, bytes)
  values (p_id, v_me, p_cat, nullif(btrim(p_place), ''), nullif(btrim(p_note), ''), p_taken, p_w, p_h, p_bytes);
exception when unique_violation then
  raise exception 'invalid_request';
end;
$$;

-- Change the category, place, note or date of one of my photos.
create or replace function public.ikouzen_edit_photo(p_id uuid, p_cat text, p_place text, p_note text, p_taken date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  if p_cat is null or p_cat not in ('onsen', 'park', 'food', 'festival', 'drive', 'garden', 'other')
     or length(coalesce(p_place, '')) > 60 or length(coalesce(p_note, '')) > 300
     or p_taken is null or p_taken < date '1990-01-01' or p_taken > (now() at time zone 'Asia/Tokyo')::date + 1 then
    raise exception 'invalid_request';
  end if;
  update public.ikouzen_photos set cat = p_cat, place = nullif(btrim(p_place), ''), note = nullif(btrim(p_note), ''), taken = p_taken
  where id = p_id and user_id = v_me;
  if not found then raise exception 'invalid_request'; end if;
end;
$$;

-- Delete one of my photos. Answers the folder/file name so the app can
-- remove the two files from storage.
create or replace function public.ikouzen_delete_photo(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  delete from public.ikouzen_photos where id = p_id and user_id = v_me;
  if not found then raise exception 'invalid_request'; end if;
  return v_me || '/' || p_id;
end;
$$;

revoke all on function public.ikouzen_album(), public.ikouzen_add_photo(uuid, text, text, text, date, integer, integer, integer),
  public.ikouzen_edit_photo(uuid, text, text, text, date), public.ikouzen_delete_photo(uuid) from public, anon;
grant execute on function public.ikouzen_album(), public.ikouzen_add_photo(uuid, text, text, text, date, integer, integer, integer),
  public.ikouzen_edit_photo(uuid, text, text, text, date), public.ikouzen_delete_photo(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Photo storage: private bucket "ikouzen-photos" (max 2 MB, JPG only).
-- Each member reads/adds/deletes only in their own folder (<user id>/).
-- (Skipped automatically on databases without Supabase Storage, e.g. the
-- local test database.)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('ikouzen-photos', 'ikouzen-photos', false, 2097152, array['image/jpeg'])
    on conflict (id) do nothing;

    execute $p$drop policy if exists "ikouzen members read own photos" on storage.objects$p$;
    execute $p$drop policy if exists "ikouzen members add own photos" on storage.objects$p$;
    execute $p$drop policy if exists "ikouzen members delete own photos" on storage.objects$p$;
    execute $p$create policy "ikouzen members read own photos" on storage.objects
      for select to authenticated using (bucket_id = 'ikouzen-photos'
        and (storage.foldername(name))[1] = (select auth.uid())::text and public.is_ikouzen_member())$p$;
    execute $p$create policy "ikouzen members add own photos" on storage.objects
      for insert to authenticated with check (bucket_id = 'ikouzen-photos'
        and (storage.foldername(name))[1] = (select auth.uid())::text and public.is_ikouzen_member())$p$;
    execute $p$create policy "ikouzen members delete own photos" on storage.objects
      for delete to authenticated using (bucket_id = 'ikouzen-photos'
        and (storage.foldername(name))[1] = (select auth.uid())::text and public.is_ikouzen_member())$p$;
  end if;
end;
$$;
