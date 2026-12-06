-- =====================================================================
-- 0021: Meeting room members list (owner, Dec 2026)
-- =====================================================================
-- The people in a meeting room, shown next to the chat to everyone in the
-- room (owner's choice): username, role and a green dot for people online
-- now (seen in the last 5 minutes, like the dashboards). People who turned
-- off "show me" in Settings never get the dot. Never real names or emails.
-- Online people first, then admins, teachers, students, by username; up to
-- 300 names plus the total.
--
-- Needs 0020. Safe to run more than once. Changes no data.

create or replace function public.meeting_room_members(p_room uuid)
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
  return (
    with m as (
      select p.username, p.role,
             (p.show_in_community and pr.last_seen_at > now() - interval '5 minutes') is true as online,
             (p.id = v_me) as me
      from public.profiles p
      left join public.user_presence pr on pr.user_id = p.id
      where p.status = 'active'
        and (p.role = 'admin' or p.role = any (v_room.audience_roles)
             or exists (select 1 from public.meeting_room_people x where x.room_id = v_room.id and x.user_id = p.id))
    ),
    sorted as (
      select * from m
      order by online desc,
               case role when 'admin' then 0 when 'teacher' then 1 when 'student' then 3 else 2 end,
               username
      limit 300
    )
    select jsonb_build_object(
      'total', (select count(*) from m)::int,
      'online', (select count(*) from m where online)::int,
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('username', s.username, 'role', s.role, 'online', s.online, 'me', s.me)
                         order by s.online desc,
                                  case s.role when 'admin' then 0 when 'teacher' then 1 when 'student' then 3 else 2 end,
                                  s.username)
        from sorted s
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.meeting_room_members(uuid) from public, anon;
grant execute on function public.meeting_room_members(uuid) to authenticated;
