# GameOn @ BC

Find casual pickup games at Boston College that fit your schedule, your level and the vibe you want,
and know whether a game is actually happening before you walk over.

Live site: https://game-on-bc.vercel.app

Team: Vansh and Lily.

## What it does

- **Home**: your next game with a countdown and the latest from its chat (with a new-message count),
  the week at a glance, and what's coming up. With no next game, it suggests two picked for you.
- **Find games**: filter by time (next 2 hours, today, this week), sport, vibe and "Newcomers welcome".
- **Game details**: one status word (Game on, Needs 2 more, Full, Cancelled), the sign-up sheet,
  joining, leaving, the waitlist, add to calendar (with a 1-hour reminder) and copy link.
- **Host a game**: sport, time, place, minimum and maximum players, and the vibe, with a live preview.
- **My games**: updates, then the games you're going to, waitlisted for and hosting.
- **History**: what you've played in the last 60 days, and games picked for you, each with the reasons.
- **Player pop-ups**: tap any name to see who they are, how they play and their reliability record.
- **Game chat**: everyone in a game is in its chat automatically, for "running 5 late" or "court changed
  to 3". Only the game's players and host can read it, two reports hide a message, and it closes
  3 hours after the game.
- **Check-in and reliability**: tap "I'm here" from 15 minutes before the start. Profiles show
  "Showed up to 9 of 10 games" and late drop-outs, and reliable players get a tag. Leaving less than
  2 hours before the start asks for an optional reason, which the game's chat sees. No bans: the
  record is visible instead, so newcomers aren't scared off.
- A game below its minimum 30 minutes before the start is cancelled automatically, so nobody walks
  to an empty court.

The look follows the facility-hours screens at the Margot Connell Recreation Center.

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

The app runs in one of two modes:

- **Offline** (no setup): sample data, saved in your browser. You're the sample player Sam.
- **Online**: a shared Supabase database. Sign in with a @bc.edu email, and everyone sees the same
  games, updated live. See Database setup below.

## Database setup (online mode)

### 1. Create the database

1. Create a free project at supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it.
3. Then paste all of `supabase/seed.sql` and run it. This adds the sample players and games.

Both files are safe to run again (Supabase warns they're "destructive": that's expected). Running
`seed.sql` again puts the sample games back to how they started and never touches games students posted.

### 2. Turn on email sign-in

In **Authentication**:

- **Sign In / Providers**: make sure Email is enabled.
- **URL Configuration**: set **Site URL** to `https://game-on-bc.vercel.app`, and add
  `http://localhost:5173`, `https://game-on-bc.vercel.app` and `https://*.vercel.app` (branch previews)
  to **Redirect URLs**.
- **Emails** (optional): add `{{ .Token }}` to the **Confirm signup** and **Magic Link** templates. The
  email then has a 6-digit code as well as the link, so you can open it on your phone and sign in on a laptop.

Supabase's built-in email only sends a few emails an hour: fine for testing and a demo, but don't sign
in over and over just before presenting.

### 3. Add the keys

- **On your laptop**: copy `.env.example` to `.env.local`, fill in the two values from Supabase
  (Project Settings > API Keys, and Data API for the URL), then restart `npm run dev`.
- **On Vercel**: Settings > Environment Variables. Add the same two variables with **Preview** and
  **Production** ticked, then redeploy.

Use the publishable key (`sb_publishable_...`), never the secret one. `.env.local` is never committed.

## Structure

```
src/
  App.jsx                   screens, chosen by the URL (#/, #/find, #/game/<id>, #/host, #/mine, #/history)
  data/initialStore.json    sample data: players, sports, vibes, places, upcoming and past games
  lib/supabase.js           the database connection (none without keys: offline mode)
  store/
    GameContext.jsx         app state and actions (join, leave, waitlist, host, cancel, sign in)
    remote.js               reading from and writing to the database
    gameUtils.js            game status, times and formatting
    insights.js             history and picks for you
    storage.js              saving offline data in the browser
    calendar.js             the .ics calendar file
    useHashRoute.js         links and the Back button
  components/
    layout/                 Header, Footer
    common/                 Avatar, Badges, Toast
    home/                   Home
    find/                   FindGames, FilterBar, GameCard
    detail/                 GameDetail, Countdown, PlayerList, JoinPanel, GameChat
    host/                   HostGame
    mine/                   MyGames
    history/                History
    players/                PlayerSheet (the pop-up)
    auth/                   SignInSheet (sign in and your profile)
supabase/
  schema.sql                tables, security rules and the database functions every action goes through
  seed.sql                  the sample data (made from initialStore.json by scripts/make-seed.py)
  tests.sql                 checks every database rule, then undoes its changes
```

## How the backend keeps things fair

- Every change goes through a database function, never straight into a table. Anyone can read;
  only signed-in @bc.edu students can act.
- Joining locks the game first, so two people can't both take the last spot. In testing, 9 students
  tapping Join at once on a game with one spot left always gave 2 players; without the lock, 10.
- Leaving gives your spot to the first person on the waitlist. Only the host can cancel a game.
- A game's chat is readable only by its players and host, enforced by the database, not the app.
  A message you report disappears for you at once, and for everyone after two reports.
- Check-ins and late drop-outs are recorded by the database; the reason for leaving goes only into
  that game's chat, never into the public record.
- The app listens for changes to games, sign-ups and players, so everyone's screen updates live.
- A change shows on screen straight away. If the database refuses it (say someone just took the last
  spot), the app shows the reason and corrects itself.
- `supabase/seed.sql` is made from `src/data/initialStore.json` by `python3 scripts/make-seed.py`:
  edit the JSON, then run the script.

## Testing

- `supabase/tests.sql`: paste into the Supabase SQL Editor and run. It ends with an error on purpose
  (that's how it undoes its changes); the first line should read "GameOn tests: 54 passed, 0 failed."
- `npm run lint` checks the code.

## Demo tips

- Free Supabase projects pause after about a week without use. Open the site the day before you present.
- A new account has no history: on the History page, **Add sample history** copies the sample player
  Sam's past games onto your account.
- **Reset demo data** in the footer puts the sample games back for everyone and keeps games students posted.
- The sample game **Quick pickup run** always starts about 10 minutes after the data loads (or after
  Reset demo data), so check-in and leaving late can be shown live. Reset just before presenting.

## Credits

The GameOn × BC logo uses Boston College's athletics monogram and is a pitch concept only: anything
public needs BC's approval. Fonts: Barlow and Barlow Condensed (SIL Open Font License).
