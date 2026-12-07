-- GameOn @ BC: database tests
--
-- Paste into the Supabase SQL Editor and run, after schema.sql and seed.sql.
-- It makes three test students and some games, checks every rule, then undoes
-- everything: it ends with an error on purpose, because an error rolls back
-- every change. So the result shows as an error that reads, for example:
--
--   ERROR: GameOn tests: 54 passed, 0 failed.
--
-- Any failures are listed after that line. Nothing is ever saved.

do $tests$
declare
  a uuid := '0e2e0000-0000-4000-8000-00000000000a';   -- a@bc.edu
  b uuid := '0e2e0000-0000-4000-8000-00000000000b';   -- b@bc.edu
  c uuid := '0e2e0000-0000-4000-8000-00000000000c';   -- c@bc.edu
  x uuid := '0e2e0000-0000-4000-8000-0000000000ff';   -- outsider@gmail.com
  h1 uuid := '0e2e0000-0000-4000-8000-0000000000a1';  -- A's 2-player game
  h2 uuid := '0e2e0000-0000-4000-8000-0000000000a2';  -- A's 4-player game, room left
  h3 uuid := '0e2e0000-0000-4000-8000-0000000000a3';  -- kept through a demo reset
  h4 uuid := '0e2e0000-0000-4000-8000-0000000000a4';  -- starts within 2 hours: late drop-outs
  msg uuid;
  ended uuid;
  started uuid;
  soon uuid;
  pa uuid; pb uuid; pc uuid;
  r text;
  n integer;
  passed integer := 0;
  failures text := '';
begin
  -- Helpers live in this session's temporary schema and vanish with the rollback
  execute $f$
    create function pg_temp.be(p_user uuid, p_email text) returns void language plpgsql as $b$
    begin
      perform set_config('role', 'none', true);
      if p_user is null then
        perform set_config('request.jwt.claims', '', true);
        perform set_config('role', 'anon', true);
      else
        perform set_config('request.jwt.claims',
          json_build_object('sub', p_user, 'email', p_email, 'role', 'authenticated')::text, true);
        perform set_config('role', 'authenticated', true);
      end if;
    end $b$ $f$;
  -- Runs one statement as whoever we are now; returns 'ok' or the error message
  execute $f$
    create function pg_temp.try(p_sql text) returns text language plpgsql as $b$
    begin
      execute p_sql;
      return 'ok';
    exception when others then
      return sqlerrm;
    end $b$ $f$;
  execute $f$
    create function pg_temp.admin() returns void language sql as $b$
      select set_config('role', 'none', true), set_config('request.jwt.claims', '', true)
    $b$ $f$;

  insert into auth.users (id, email) values
    (a, 'a@bc.edu'), (b, 'b@bc.edu'), (c, 'c@bc.edu'), (x, 'outsider@gmail.com');

  -- A small helper pattern: run, go back to admin, then check
  -- 1. Reading is open; writing straight into tables is not
  perform pg_temp.be(null, null);
  r := pg_temp.try('select count(*) from public.games');
  perform pg_temp.admin();
  if r = 'ok' then passed := passed + 1; else failures := failures || E'\n- Anyone can read games: ' || r; end if;

  perform pg_temp.be(null, null);
  r := pg_temp.try($q$insert into public.games (sport_id) values ('tennis')$q$);
  perform pg_temp.admin();
  if r like '%permission denied%' or r like '%row-level security%' then passed := passed + 1;
  else failures := failures || E'\n- Signed-out insert into games is refused: ' || r; end if;

  perform pg_temp.be(null, null);
  r := pg_temp.try(format('select public.join_game(%L)', h1));
  perform pg_temp.admin();
  if r like '%permission denied%' then passed := passed + 1;
  else failures := failures || E'\n- Signed-out visitors cannot join: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try($q$update public.games set title = 'hacked'$q$);
  perform pg_temp.admin();
  select count(*) into n from games where title = 'hacked';
  if n = 0 then passed := passed + 1; else failures := failures || E'\n- Signed-in update of games is refused: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try($q$insert into public.signups (game_id, profile_id, status) select (select id from public.games limit 1), (select id from public.profiles limit 1), 'going'$q$);
  perform pg_temp.admin();
  if r <> 'ok' then passed := passed + 1; else failures := failures || E'\n- Signed-in insert into signups is refused'; end if;

  -- 2. Who can play
  perform pg_temp.be(x, 'outsider@gmail.com');
  r := pg_temp.try($q$select public.save_my_profile('Outsider', '2027', false, '')$q$);
  perform pg_temp.admin();
  if r like '%Boston College%' then passed := passed + 1; else failures := failures || E'\n- Non-BC email is refused: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try(format('select public.join_game(%L)', (select id from games limit 1)));
  perform pg_temp.admin();
  if r like '%Add your name%' then passed := passed + 1; else failures := failures || E'\n- Joining needs a profile first: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try($q$select public.save_my_profile('Test A', 'Junior', false, '')$q$);
  perform pg_temp.admin();
  if r like '%graduate%' then passed := passed + 1; else failures := failures || E'\n- Profile needs a graduating year: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  perform public.save_my_profile('Test A', '2027', true, 'Lyon, France');
  perform pg_temp.be(b, 'b@bc.edu');
  perform public.save_my_profile('Test B', '2028', false, '');
  perform pg_temp.be(c, 'c@bc.edu');
  perform public.save_my_profile('Test C', 'Graduate', false, 'Boston');
  perform pg_temp.admin();
  select id into pa from profiles where user_id = a;
  select id into pb from profiles where user_id = b;
  select id into pc from profiles where user_id = c;
  if pa is not null and pb is not null and pc is not null then passed := passed + 1;
  else failures := failures || E'\n- BC students can save a profile'; end if;

  -- Editing updates the same profile rather than making a second one
  perform pg_temp.be(a, 'a@bc.edu');
  perform public.save_my_profile('Test A2', '2027', false, 'Lyon, France');
  perform pg_temp.admin();
  select count(*) into n from profiles where user_id = a and name = 'Test A2' and not is_exchange;
  if n = 1 and (select count(*) from profiles where user_id = a) = 1 then passed := passed + 1;
  else failures := failures || E'\n- Editing a profile updates it in place'; end if;

  -- 3. Hosting
  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try(format($q$select public.host_game(%L, 'tennis', 'E2E doubles', 'l05', now() + interval '1 day', 60, 'chill', 'Test', 2, 2, true)$q$, h1));
  perform pg_temp.admin();
  if r = 'ok' and exists (select 1 from signups where game_id = h1 and profile_id = pa and status = 'going') then passed := passed + 1;
  else failures := failures || E'\n- Hosting a game makes the host its first player: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try($q$select public.host_game(gen_random_uuid(), 'tennis', 'Past', 'l05', now() - interval '1 hour', 60, 'chill', '', 2, 4, true)$q$);
  perform pg_temp.admin();
  if r like '%future%' then passed := passed + 1; else failures := failures || E'\n- Games in the past are refused: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try($q$select public.host_game(gen_random_uuid(), 'tennis', 'Bad', 'l05', now() + interval '1 day', 60, 'chill', '', 6, 4, true)$q$);
  perform pg_temp.admin();
  if r like '%check constraint%' then passed := passed + 1; else failures := failures || E'\n- Maximum below minimum is refused: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try($q$select public.host_game(gen_random_uuid(), 'golf', 'Bad', 'l05', now() + interval '1 day', 60, 'chill', '', 2, 4, true)$q$);
  perform pg_temp.admin();
  if r like '%check constraint%' then passed := passed + 1; else failures := failures || E'\n- Unknown sports are refused: ' || r; end if;

  -- 4. Joining, the last spot and the waitlist
  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.join_game(%L)', h1));
  perform pg_temp.admin();
  if r = 'ok' then passed := passed + 1; else failures := failures || E'\n- Joining a game with a spot: ' || r; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.join_game(%L)', h1));
  perform pg_temp.admin();
  if r = 'ok' and (select count(*) from signups where game_id = h1) = 2 then passed := passed + 1;
  else failures := failures || E'\n- Joining twice changes nothing: ' || r; end if;

  perform pg_temp.be(c, 'c@bc.edu');
  r := pg_temp.try(format('select public.join_game(%L)', h1));
  perform pg_temp.admin();
  if r like '%last spot%' then passed := passed + 1; else failures := failures || E'\n- A full game refuses another player: ' || r; end if;

  perform pg_temp.be(c, 'c@bc.edu');
  r := pg_temp.try(format('select public.join_waitlist(%L)', h1));
  perform pg_temp.admin();
  if r = 'ok' and exists (select 1 from signups where game_id = h1 and profile_id = pc and status = 'waitlist') then passed := passed + 1;
  else failures := failures || E'\n- Joining the waitlist of a full game: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  perform public.host_game(h2, 'basketball', 'E2E run', 'l01', now() + interval '2 days', 60, 'balanced', 'Test', 2, 4, true);
  perform pg_temp.be(c, 'c@bc.edu');
  r := pg_temp.try(format('select public.join_waitlist(%L)', h2));
  perform pg_temp.admin();
  if r like '%spot is free%' then passed := passed + 1; else failures := failures || E'\n- No waitlist while spots are free: ' || r; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.leave_game(%L)', h1));
  perform pg_temp.admin();
  if exists (select 1 from signups where game_id = h1 and profile_id = pc and status = 'going')
     and not exists (select 1 from signups where game_id = h1 and profile_id = pb) then passed := passed + 1;
  else failures := failures || E'\n- Leaving gives the spot to the first person on the waitlist'; end if;

  if exists (select 1 from messages where game_id = h1 and profile_id = pc and kind = 'system'
             and body = 'Test got a spot from the waitlist.') then passed := passed + 1;
  else failures := failures || E'\n- Getting a spot from the waitlist is announced in the game chat'; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.join_waitlist(%L)', h1));
  if r = 'ok' then r := pg_temp.try(format('select public.leave_waitlist(%L)', h1)); end if;
  perform pg_temp.admin();
  if r = 'ok' and not exists (select 1 from signups where game_id = h1 and profile_id = pb) then passed := passed + 1;
  else failures := failures || E'\n- Leaving the waitlist: ' || r; end if;

  -- 5. Time rules
  insert into games (sport_id, title, location_id, starts_at, duration_mins, vibe_id, min_players, max_players, host_id)
  values ('soccer', 'E2E started', 'l06', now() - interval '10 minutes', 60, 'balanced', 2, 10, pc) returning id into started;
  insert into signups values (started, pc, 'going', now());
  insert into games (sport_id, title, location_id, starts_at, duration_mins, vibe_id, min_players, max_players, host_id)
  values ('soccer', 'E2E soon', 'l06', now() + interval '20 minutes', 60, 'balanced', 6, 10, pc) returning id into soon;
  insert into signups values (soon, pc, 'going', now());

  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.join_game(%L)', started));
  perform pg_temp.admin();
  if r like '%already started%' then passed := passed + 1; else failures := failures || E'\n- Joining a game that started is refused: ' || r; end if;

  perform pg_temp.be(c, 'c@bc.edu');
  r := pg_temp.try(format('select public.leave_game(%L)', started));
  perform pg_temp.admin();
  if r like '%already started%' then passed := passed + 1; else failures := failures || E'\n- Leaving a game that started is refused: ' || r; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.join_game(%L)', soon));
  perform pg_temp.admin();
  if r like '%cancelled%' then passed := passed + 1;
  else failures := failures || E'\n- Below its minimum 30 minutes before, a game is cancelled: ' || r; end if;

  -- 6. Cancelling
  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.cancel_game(%L)', h1));
  perform pg_temp.admin();
  if r like '%Only the host%' then passed := passed + 1; else failures := failures || E'\n- Only the host can cancel: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try(format('select public.cancel_game(%L)', h1));
  perform pg_temp.admin();
  if r = 'ok' and not exists (select 1 from games where id = h1) and not exists (select 1 from signups where game_id = h1) then passed := passed + 1;
  else failures := failures || E'\n- The host cancels and the sign-ups go too: ' || r; end if;

  -- 7. Demo helpers
  perform pg_temp.be(b, 'b@bc.edu');
  n := public.demo_add_history();
  perform pg_temp.admin();
  if n > 0 then passed := passed + 1; else failures := failures || E'\n- Sample history is added to a new account'; end if;
  select count(*) into n from checkins where profile_id = pb;
  if n > 0 then passed := passed + 1; else failures := failures || E'\n- Sample history includes check-ins'; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  n := public.demo_add_history();
  perform pg_temp.admin();
  if n = 0 then passed := passed + 1; else failures := failures || E'\n- Adding sample history twice adds nothing more'; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  perform public.host_game(h3, 'volleyball', 'E2E kept', 'l02', now() + interval '3 days', 60, 'chill', 'Test', 2, 12, true);
  perform public.reset_demo();
  perform pg_temp.admin();
  if exists (select 1 from games where id = h3) and (select count(*) from games where is_sample) = 17 then passed := passed + 1;
  else failures := failures || E'\n- Reset puts the 17 sample games back and keeps students'' games'; end if;

  perform pg_temp.be(null, null);
  r := pg_temp.try('select public.reset_demo()');
  perform pg_temp.admin();
  if r like '%permission denied%' then passed := passed + 1; else failures := failures || E'\n- Signed-out visitors cannot reset: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try('select public.seed_sample_data()');
  perform pg_temp.admin();
  if r like '%permission denied%' then passed := passed + 1; else failures := failures || E'\n- Nobody can call the seed directly: ' || r; end if;

  -- 8. Game chat
  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try(format($q$select public.post_message(%L, 'Bring water, it''s warm in there')$q$, h2));
  perform pg_temp.admin();
  select id into msg from messages where game_id = h2 and kind = 'chat' limit 1;
  if r = 'ok' and msg is not null then passed := passed + 1; else failures := failures || E'\n- The host can post in the game chat: ' || r; end if;

  perform pg_temp.be(null, null);
  select count(*) into n from public.messages;
  perform pg_temp.admin();
  if n = 0 then passed := passed + 1; else failures := failures || E'\n- Signed-out visitors see no chat messages'; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  select count(*) into n from public.messages where game_id = h2;
  r := pg_temp.try(format($q$select public.post_message(%L, 'hi')$q$, h2));
  perform pg_temp.admin();
  if n = 0 and r like '%Join the game%' then passed := passed + 1;
  else failures := failures || E'\n- Students not in a game can''t read or post in its chat: ' || n || ' / ' || r; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  perform public.join_game(h2);
  select count(*) into n from public.messages where game_id = h2;
  r := pg_temp.try(format($q$select public.post_message(%L, 'See you there')$q$, h2));
  perform pg_temp.admin();
  if n = 1 and r = 'ok' then passed := passed + 1; else failures := failures || E'\n- After joining, a player reads and posts in the chat: ' || n || ' / ' || r; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format($q$select public.post_message(%L, '   ')$q$, h2));
  perform pg_temp.admin();
  if r like '%Write a message%' then passed := passed + 1; else failures := failures || E'\n- Empty messages are refused: ' || r; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.post_message(%L, %L)', h2, repeat('x', 501)));
  perform pg_temp.admin();
  if r like '%500%' then passed := passed + 1; else failures := failures || E'\n- Messages over 500 characters are refused: ' || r; end if;

  insert into games (sport_id, title, location_id, starts_at, duration_mins, vibe_id, min_players, max_players, host_id)
  values ('tennis', 'E2E long ago', 'l05', now() - interval '6 hours', 60, 'chill', 2, 4, pb) returning id into ended;
  insert into signups values (ended, pb, 'going', now() - interval '7 hours');
  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format($q$select public.post_message(%L, 'late')$q$, ended));
  perform pg_temp.admin();
  if r like '%closed%' then passed := passed + 1; else failures := failures || E'\n- The chat closes 3 hours after the game: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try(format('select public.report_message(%L)', msg));
  perform pg_temp.admin();
  if r like '%your own%' then passed := passed + 1; else failures := failures || E'\n- You can''t report your own message: ' || r; end if;

  perform pg_temp.be(c, 'c@bc.edu');
  r := pg_temp.try(format('select public.report_message(%L)', msg));
  perform pg_temp.admin();
  if r like '%isn''t available%' then passed := passed + 1;
  else failures := failures || E'\n- Only players in the game can report its messages: ' || r; end if;

  perform pg_temp.be(c, 'c@bc.edu');
  perform public.join_game(h2);
  perform public.report_message(msg);
  perform pg_temp.admin();
  if not (select hidden from messages where id = msg) then passed := passed + 1;
  else failures := failures || E'\n- One report alone doesn''t hide a message'; end if;

  perform pg_temp.be(c, 'c@bc.edu');
  select count(*) into n from public.messages where id = msg;
  perform pg_temp.be(b, 'b@bc.edu');
  select n * 10 + count(*) into n from public.messages where id = msg;
  perform pg_temp.admin();
  if n = 1 then passed := passed + 1;
  else failures := failures || E'\n- The reporter stops seeing a message they reported; others still do: ' || n; end if;

  perform pg_temp.be(b, 'b@bc.edu');
  perform public.report_message(msg);
  select count(*) into n from public.messages where id = msg;
  perform pg_temp.admin();
  if (select hidden from messages where id = msg) and n = 0 then passed := passed + 1;
  else failures := failures || E'\n- Two reports hide a message from everyone'; end if;

  -- 9. Check-in and late drop-outs
  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.check_in(%L)', h2));
  perform pg_temp.admin();
  if r like '%opens 15 minutes%' then passed := passed + 1; else failures := failures || E'\n- Check-in doesn''t open early: ' || r; end if;

  insert into signups values (started, pb, 'going', now() - interval '1 day');
  perform pg_temp.be(b, 'b@bc.edu');
  r := pg_temp.try(format('select public.check_in(%L)', started));
  perform pg_temp.admin();
  if r = 'ok' and exists (select 1 from checkins where game_id = started and profile_id = pb) then passed := passed + 1;
  else failures := failures || E'\n- A player checks in during the game: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try(format('select public.check_in(%L)', started));
  perform pg_temp.admin();
  if r like '%Only players%' then passed := passed + 1; else failures := failures || E'\n- Only the game''s players can check in: ' || r; end if;

  perform pg_temp.be(null, null);
  select count(*) into n from public.checkins;
  perform pg_temp.admin();
  if n > 0 then passed := passed + 1; else failures := failures || E'\n- Check-ins are public, for the reliability record'; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  perform public.host_game(h4, 'basketball', 'E2E tonight', 'l01', now() + interval '1 hour', 60, 'chill', 'Test', 2, 6, true);
  perform pg_temp.be(b, 'b@bc.edu');
  perform public.join_game(h4);
  r := pg_temp.try(format('select public.leave_game(%L, %L)', h4, 'Sick'));
  perform pg_temp.admin();
  if r = 'ok' and exists (select 1 from late_drops where game_id = h4 and profile_id = pb)
     and exists (select 1 from messages where game_id = h4 and kind = 'system' and body = 'Test can''t make it (Sick).') then passed := passed + 1;
  else failures := failures || E'\n- Leaving within 2 hours records a late drop-out and tells the chat: ' || r; end if;

  perform pg_temp.be(c, 'c@bc.edu');
  perform public.join_game(h3);
  r := pg_temp.try(format('select public.leave_game(%L)', h3));
  perform pg_temp.admin();
  if r = 'ok' and not exists (select 1 from late_drops where game_id = h3 and profile_id = pc) then passed := passed + 1;
  else failures := failures || E'\n- Leaving early is free: ' || r; end if;

  select count(*) into n from games
  where is_sample and title = 'Quick pickup run'
    and starts_at between now() + interval '9 minutes' and now() + interval '11 minutes';
  if n = 1 then passed := passed + 1;
  else failures := failures || E'\n- The demo game starts about 10 minutes after a reset, ready for check-in'; end if;

  -- 10. Set-up checks
  select count(*) into n from pg_class
  where relnamespace = 'public'::regnamespace and relrowsecurity
    and relname in ('profiles', 'games', 'signups', 'messages', 'checkins', 'late_drops', 'message_reports');
  if n = 7 then passed := passed + 1; else failures := failures || E'\n- Row level security is on for all seven tables'; end if;

  select count(*) into n from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public'
    and tablename in ('profiles', 'games', 'signups', 'messages', 'checkins', 'late_drops');
  if n = 6 then passed := passed + 1; else failures := failures || E'\n- Live updates are on for all six tables'; end if;

  raise exception 'GameOn tests: % passed, % failed.%', passed,
    (length(failures) - length(replace(failures, E'\n', ''))), failures
    using hint = 'This error is on purpose: it undoes every change the tests made. Nothing was saved.';
end
$tests$;
