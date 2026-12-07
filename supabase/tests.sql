-- GameOn @ BC: database tests
--
-- Paste into the Supabase SQL Editor and run, after schema.sql and seed.sql.
-- It makes three test students and some games, checks every rule, then undoes
-- everything: it ends with an error on purpose, because an error rolls back
-- every change. So the result shows as an error that reads, for example:
--
--   ERROR: GameOn tests: 34 passed, 0 failed.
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

  perform pg_temp.be(b, 'b@bc.edu');
  n := public.demo_add_history();
  perform pg_temp.admin();
  if n = 0 then passed := passed + 1; else failures := failures || E'\n- Adding sample history twice adds nothing more'; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  perform public.host_game(h3, 'volleyball', 'E2E kept', 'l02', now() + interval '3 days', 60, 'chill', 'Test', 2, 12, true);
  perform public.reset_demo();
  perform pg_temp.admin();
  if exists (select 1 from games where id = h3) and (select count(*) from games where is_sample) = 16 then passed := passed + 1;
  else failures := failures || E'\n- Reset puts the 16 sample games back and keeps students'' games'; end if;

  perform pg_temp.be(null, null);
  r := pg_temp.try('select public.reset_demo()');
  perform pg_temp.admin();
  if r like '%permission denied%' then passed := passed + 1; else failures := failures || E'\n- Signed-out visitors cannot reset: ' || r; end if;

  perform pg_temp.be(a, 'a@bc.edu');
  r := pg_temp.try('select public.seed_sample_data()');
  perform pg_temp.admin();
  if r like '%permission denied%' then passed := passed + 1; else failures := failures || E'\n- Nobody can call the seed directly: ' || r; end if;

  -- 8. Set-up checks
  select count(*) into n from pg_class
  where relnamespace = 'public'::regnamespace and relname in ('profiles', 'games', 'signups') and relrowsecurity;
  if n = 3 then passed := passed + 1; else failures := failures || E'\n- Row level security is on for all three tables'; end if;

  select count(*) into n from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename in ('profiles', 'games', 'signups');
  if n = 3 then passed := passed + 1; else failures := failures || E'\n- Live updates are on for all three tables'; end if;

  raise exception 'GameOn tests: % passed, % failed.%', passed,
    (length(failures) - length(replace(failures, E'\n', ''))), failures
    using hint = 'This error is on purpose: it undoes every change the tests made. Nothing was saved.';
end
$tests$;
