-- GameOn @ BC: database schema
-- Run this first in the Supabase SQL Editor, then seed.sql.
-- Safe to run again: it only creates what's missing and replaces the functions.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- A player. Signed-in students have a user_id; sample players don't.
create table if not exists public.profiles (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid unique references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  -- Graduating year ('2027') or 'Graduate' for graduate students
  year         text,
  -- Exchange students pick the year they graduate from their home university
  is_exchange  boolean not null default false,
  home         text not null default '' check (char_length(home) <= 60),
  -- Games played before GameOn kept a record (sample players only)
  games_played integer not null default 0 check (games_played >= 0),
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now()
);

create table if not exists public.games (
  id                uuid primary key default gen_random_uuid(),
  sport_id          text not null
                    check (sport_id in ('volleyball', 'basketball', 'soccer', 'tennis', 'badminton', 'table-tennis')),
  title             text not null check (char_length(title) between 1 and 80),
  location_id       text not null check (location_id in ('l01', 'l02', 'l03', 'l04', 'l05', 'l06')),
  starts_at         timestamptz not null,
  duration_mins     integer not null check (duration_mins between 15 and 300),
  vibe_id           text not null check (vibe_id in ('chill', 'balanced', 'competitive')),
  vibe_note         text not null default '' check (char_length(vibe_note) <= 280),
  min_players       integer not null check (min_players >= 2),
  max_players       integer not null check (max_players <= 40),
  newcomers_welcome boolean not null default true,
  host_id           uuid not null references public.profiles (id) on delete cascade,
  is_sample         boolean not null default false,
  created_at        timestamptz not null default now(),
  check (max_players >= min_players)
);

-- Who is going and who is waiting. The order of created_at is the order
-- people joined, so the first person on the waitlist gets the next spot.
create table if not exists public.signups (
  game_id    uuid not null references public.games (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  status     text not null check (status in ('going', 'waitlist')),
  created_at timestamptz not null default clock_timestamp(),
  primary key (game_id, profile_id)
);

-- Projects set up before graduating years: move the profiles table over.
-- Old year names ('Junior', 'Exchange') are cleared; seed.sql sets the sample
-- players' years again.
alter table public.profiles add column if not exists is_exchange boolean not null default false;
alter table public.profiles alter column year drop not null;
alter table public.profiles alter column year drop default;
alter table public.profiles drop constraint if exists profiles_year_check;
update public.profiles set is_exchange = true where year = 'Exchange';
update public.profiles set year = null where year !~ '^20[0-9]{2}$' and year <> 'Graduate';
alter table public.profiles add constraint profiles_year_check
  check (year is null or year ~ '^20[0-9]{2}$' or year = 'Graduate');

-- Each game's chat. Players and the host only (see the policy below).
-- 'system' messages are written by the app's rules, e.g. "Sam can't make it (Sick)".
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind       text not null default 'chat' check (kind in ('chat', 'system')),
  body       text not null check (char_length(body) between 1 and 500),
  hidden     boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);

-- "I'm here": who actually turned up
create table if not exists public.checkins (
  game_id    uuid not null references public.games (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (game_id, profile_id)
);

-- Leaving less than 2 hours before the start. The reason, if given, goes only
-- into the game's chat, never into this public record.
create table if not exists public.late_drops (
  game_id    uuid not null references public.games (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (game_id, profile_id)
);

-- Reports on chat messages. Two reports hide a message.
create table if not exists public.message_reports (
  message_id  uuid not null references public.messages (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (message_id, reporter_id)
);

create index if not exists games_starts_at_idx on public.games (starts_at);
create index if not exists messages_game_idx on public.messages (game_id, created_at);
create index if not exists signups_profile_idx on public.signups (profile_id);

-- ---------------------------------------------------------------------------
-- Security: anyone can read; nobody can write to a table directly.
-- Every change goes through one of the functions below, which check who is
-- asking and keep the rules (spots, waitlist order, host-only cancel).
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.games    enable row level security;
alter table public.signups  enable row level security;

drop policy if exists "Anyone can read profiles" on public.profiles;
create policy "Anyone can read profiles" on public.profiles for select to anon, authenticated using (true);

drop policy if exists "Anyone can read games" on public.games;
create policy "Anyone can read games" on public.games for select to anon, authenticated using (true);

drop policy if exists "Anyone can read signups" on public.signups;
create policy "Anyone can read signups" on public.signups for select to anon, authenticated using (true);

alter table public.messages        enable row level security;
alter table public.checkins        enable row level security;
alter table public.late_drops      enable row level security;
alter table public.message_reports enable row level security;

-- Check-ins and late drop-outs make up the reliability record, which is public
drop policy if exists "Anyone can read check-ins" on public.checkins;
create policy "Anyone can read check-ins" on public.checkins for select to anon, authenticated using (true);
drop policy if exists "Anyone can read late drop-outs" on public.late_drops;
create policy "Anyone can read late drop-outs" on public.late_drops for select to anon, authenticated using (true);
-- message_reports has no read policy: nobody reads reports through the app

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Only Boston College email addresses can play
create or replace function public.is_bc_user()
returns boolean
language sql stable
as $$
  select coalesce(lower(auth.jwt() ->> 'email') like '%@bc.edu', false)
$$;

-- The signed-in student's player id, or an error if they can't act yet
create or replace function public.require_me()
returns uuid
language plpgsql stable
security definer set search_path = public
as $$
declare
  me uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in with your BC email first.';
  end if;
  if not public.is_bc_user() then
    raise exception 'GameOn is for Boston College students: sign in with a @bc.edu email.';
  end if;
  select id into me from profiles where user_id = auth.uid();
  if me is null then
    raise exception 'Add your name first, so players know who is coming.';
  end if;
  return me;
end;
$$;

-- Same rule as the app: below its minimum 30 minutes before the start, a game is cancelled
create or replace function public.is_cancelled(g public.games)
returns boolean
language sql stable
as $$
  select now() >= g.starts_at - interval '30 minutes'
     and (select count(*) from public.signups s where s.game_id = g.id and s.status = 'going') < g.min_players
$$;

-- Is the signed-in student playing, waitlisted or hosting this game?
create or replace function public.in_game(p_game uuid)
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from profiles p
    where p.user_id = auth.uid()
      and (exists (select 1 from signups s where s.game_id = p_game and s.profile_id = p.id)
           or exists (select 1 from games g where g.id = p_game and g.host_id = p.id))
  )
$$;

-- Has the signed-in student reported this message? Then they stop seeing it.
create or replace function public.reported_by_me(p_message uuid)
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from message_reports r join profiles p on p.id = r.reporter_id
    where r.message_id = p_message and p.user_id = auth.uid()
  )
$$;

-- A game's chat is for its players and host only
drop policy if exists "Players read their game's chat" on public.messages;
create policy "Players read their game's chat" on public.messages
  for select to authenticated using (not hidden and public.in_game(game_id) and not public.reported_by_me(id));

-- ---------------------------------------------------------------------------
-- Actions (called from the app with supabase.rpc)
-- ---------------------------------------------------------------------------

-- Create or update your own player profile
drop function if exists public.save_my_profile(text, text, text);
create or replace function public.save_my_profile(p_name text, p_year text, p_exchange boolean, p_home text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in with your BC email first.';
  end if;
  if not public.is_bc_user() then
    raise exception 'GameOn is for Boston College students: sign in with a @bc.edu email.';
  end if;
  if p_year is null or not (p_year ~ '^20[0-9]{2}$' or p_year = 'Graduate') then
    raise exception 'Choose the year you graduate.';
  end if;
  insert into profiles (user_id, name, year, is_exchange, home)
  values (auth.uid(), trim(p_name), p_year, coalesce(p_exchange, false), trim(coalesce(p_home, '')))
  on conflict (user_id) do update
    set name = excluded.name, year = excluded.year, is_exchange = excluded.is_exchange, home = excluded.home
  returning id into me;
  return me;
end;
$$;

-- Take a spot. The game row is locked first, so two people can't both
-- take the last spot at the same moment.
create or replace function public.join_game(p_game uuid)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  me    uuid := public.require_me();
  g     games;
  going integer;
  mine  text;
begin
  select * into g from games where id = p_game for update;
  if not found then
    raise exception 'That game no longer exists.';
  end if;
  if now() >= g.starts_at then
    raise exception 'This game has already started.';
  end if;
  if public.is_cancelled(g) then
    raise exception 'This game was cancelled: it didn''t reach its minimum in time.';
  end if;

  select status into mine from signups where game_id = p_game and profile_id = me;
  if mine = 'going' then
    return 'going';
  end if;

  select count(*) into going from signups where game_id = p_game and status = 'going';
  if going >= g.max_players then
    raise exception 'Someone just took the last spot. Join the waitlist instead.';
  end if;

  -- Moving from the waitlist to a free spot, or joining fresh
  insert into signups (game_id, profile_id, status) values (p_game, me, 'going')
  on conflict (game_id, profile_id) do update set status = 'going', created_at = clock_timestamp();
  return 'going';
end;
$$;

-- Give up your spot. The first person on the waitlist takes it automatically.
-- Leaving less than 2 hours before the start goes on your record as a late
-- drop-out, and the game's chat is told (with your reason, if you gave one).
drop function if exists public.leave_game(uuid);
create or replace function public.leave_game(p_game uuid, p_reason text default null)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me     uuid := public.require_me();
  g      games;
  v_next uuid;
  v_name text;
begin
  select * into g from games where id = p_game for update;
  if not found then
    raise exception 'That game no longer exists.';
  end if;
  if now() >= g.starts_at then
    raise exception 'This game has already started.';
  end if;

  delete from signups where game_id = p_game and profile_id = me and status = 'going';
  if not found then
    return;
  end if;

  if now() >= g.starts_at - interval '2 hours' then
    insert into late_drops (game_id, profile_id) values (p_game, me) on conflict do nothing;
    select split_part(name, ' ', 1) into v_name from profiles where id = me;
    insert into messages (game_id, profile_id, kind, body)
    values (p_game, me, 'system', left(
      v_name || ' can''t make it' || coalesce(' (' || nullif(trim(p_reason), '') || ')', '') || '.', 500));
  end if;

  select profile_id into v_next from signups
  where game_id = p_game and status = 'waitlist'
  order by created_at
  limit 1;

  if v_next is not null then
    update signups set status = 'going', created_at = clock_timestamp()
    where game_id = p_game and profile_id = v_next;
    -- Tell them (and the game) in the chat; it also shows in their My games
    insert into messages (game_id, profile_id, kind, body)
    select p_game, v_next, 'system', split_part(name, ' ', 1) || ' got a spot from the waitlist.'
    from profiles where id = v_next;
  end if;
end;
$$;

create or replace function public.join_waitlist(p_game uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me    uuid := public.require_me();
  g     games;
  going integer;
begin
  select * into g from games where id = p_game for update;
  if not found then
    raise exception 'That game no longer exists.';
  end if;
  if now() >= g.starts_at then
    raise exception 'This game has already started.';
  end if;

  select count(*) into going from signups where game_id = p_game and status = 'going';
  if going < g.max_players then
    raise exception 'A spot is free: join the game instead.';
  end if;

  insert into signups (game_id, profile_id, status) values (p_game, me, 'waitlist')
  on conflict (game_id, profile_id) do nothing;
end;
$$;

create or replace function public.leave_waitlist(p_game uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := public.require_me();
begin
  delete from signups where game_id = p_game and profile_id = me and status = 'waitlist';
end;
$$;

-- Post a game. The host is its first player. The app makes the id, so it
-- can open the new game straight away.
create or replace function public.host_game(
  p_id uuid, p_sport text, p_title text, p_location text, p_starts_at timestamptz,
  p_duration integer, p_vibe text, p_vibe_note text, p_min integer, p_max integer,
  p_newcomers boolean
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := public.require_me();
begin
  if p_starts_at <= now() then
    raise exception 'Choose a future date and time.';
  end if;
  insert into games (id, sport_id, title, location_id, starts_at, duration_mins, vibe_id,
                     vibe_note, min_players, max_players, newcomers_welcome, host_id)
  values (p_id, p_sport, trim(p_title), p_location, p_starts_at, p_duration, p_vibe,
          trim(coalesce(p_vibe_note, '')), p_min, p_max, p_newcomers, me);
  insert into signups (game_id, profile_id, status) values (p_id, me, 'going');
  return p_id;
end;
$$;

-- Only the host can cancel. Deleting the game removes its sign-ups too.
create or replace function public.cancel_game(p_game uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := public.require_me();
begin
  delete from games where id = p_game and host_id = me;
  if not found then
    raise exception 'Only the host can cancel this game.';
  end if;
end;
$$;

-- Post in a game's chat. Open to its players and host until 3 hours after it ends.
create or replace function public.post_message(p_game uuid, p_body text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  me  uuid := public.require_me();
  g   games;
  id_ uuid;
begin
  select * into g from games where id = p_game;
  if not found then
    raise exception 'That game no longer exists.';
  end if;
  if not public.in_game(p_game) then
    raise exception 'Join the game to use its chat.';
  end if;
  if now() > g.starts_at + make_interval(mins => g.duration_mins) + interval '3 hours' then
    raise exception 'This chat has closed.';
  end if;
  if char_length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'Write a message first.';
  end if;
  if char_length(trim(p_body)) > 500 then
    raise exception 'Keep messages under 500 characters.';
  end if;
  insert into messages (game_id, profile_id, body) values (p_game, me, trim(p_body)) returning id into id_;
  return id_;
end;
$$;

-- Report a chat message. Two reports from different players hide it.
create or replace function public.report_message(p_message uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := public.require_me();
  m  messages;
begin
  select * into m from messages where id = p_message;
  if not found or not public.in_game(m.game_id) then
    raise exception 'That message isn''t available.';
  end if;
  if m.profile_id = me then
    raise exception 'You can''t report your own message.';
  end if;
  insert into message_reports (message_id, reporter_id) values (p_message, me) on conflict do nothing;
  update messages set hidden = true
  where id = p_message and (select count(*) from message_reports where message_id = p_message) >= 2;
end;
$$;

-- "I'm here": from 15 minutes before the start until the game ends
create or replace function public.check_in(p_game uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := public.require_me();
  g  games;
begin
  select * into g from games where id = p_game;
  if not found then
    raise exception 'That game no longer exists.';
  end if;
  if not exists (select 1 from signups where game_id = p_game and profile_id = me and status = 'going') then
    raise exception 'Only players in this game can check in.';
  end if;
  if now() < g.starts_at - interval '15 minutes' then
    raise exception 'Check-in opens 15 minutes before the start.';
  end if;
  if now() > g.starts_at + make_interval(mins => g.duration_mins) then
    raise exception 'This game has finished.';
  end if;
  insert into checkins (game_id, profile_id) values (p_game, me) on conflict do nothing;
end;
$$;

-- For the demo: copy the sample player Sam Carter's past games onto your own
-- profile, so the history page has something to show on a new account.
create or replace function public.demo_add_history()
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  me    uuid := public.require_me();
  added integer;
begin
  insert into signups (game_id, profile_id, status, created_at)
  select s.game_id, me, 'going', s.created_at
  from signups s
  join games g on g.id = s.game_id
  join profiles p on p.id = s.profile_id
  where p.is_sample and p.name = 'Sam Carter'
    and s.status = 'going' and g.starts_at < now()
  on conflict (game_id, profile_id) do nothing;
  get diagnostics added = row_count;
  -- and that you turned up to them, like Sam did
  insert into checkins (game_id, profile_id)
  select c.game_id, me from checkins c
  join profiles p on p.id = c.profile_id
  where p.is_sample and p.name = 'Sam Carter'
  on conflict do nothing;
  return added;
end;
$$;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke execute on function public.require_me() from public, anon;
revoke execute on function public.save_my_profile(text, text, boolean, text) from public, anon;
revoke execute on function public.join_game(uuid) from public, anon;
revoke execute on function public.leave_game(uuid, text) from public, anon;
revoke execute on function public.post_message(uuid, text) from public, anon;
revoke execute on function public.report_message(uuid) from public, anon;
revoke execute on function public.check_in(uuid) from public, anon;
revoke execute on function public.join_waitlist(uuid) from public, anon;
revoke execute on function public.leave_waitlist(uuid) from public, anon;
revoke execute on function public.host_game(uuid, text, text, text, timestamptz, integer, text, text, integer, integer, boolean) from public, anon;
revoke execute on function public.cancel_game(uuid) from public, anon;
revoke execute on function public.demo_add_history() from public, anon;

grant execute on function public.save_my_profile(text, text, boolean, text) to authenticated;
grant execute on function public.join_game(uuid) to authenticated;
grant execute on function public.leave_game(uuid, text) to authenticated;
grant execute on function public.post_message(uuid, text) to authenticated;
grant execute on function public.report_message(uuid) to authenticated;
grant execute on function public.check_in(uuid) to authenticated;
grant execute on function public.join_waitlist(uuid) to authenticated;
grant execute on function public.leave_waitlist(uuid) to authenticated;
grant execute on function public.host_game(uuid, text, text, text, timestamptz, integer, text, text, integer, integer, boolean) to authenticated;
grant execute on function public.cancel_game(uuid) to authenticated;
grant execute on function public.demo_add_history() to authenticated;

-- ---------------------------------------------------------------------------
-- Live updates: the app listens for changes to these tables
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'games', 'signups', 'messages', 'checkins', 'late_drops'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
