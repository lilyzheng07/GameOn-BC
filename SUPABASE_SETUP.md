# Setting up the shared database

GameOn runs in two modes:

- **Offline** (no keys): sample data saved in your browser. This is what you get with no setup.
- **Online** (keys set): games, sign-ups and players live in Supabase. Everyone signed in with a @bc.edu email sees the same games, and changes appear on everyone's screen live.

## 1. Create the database

1. Create a free project at supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it.
3. Then paste all of `supabase/seed.sql` and run it. This adds the sample players and games.

Both files are safe to run again. Running `seed.sql` again puts the sample games back to how they started. It never touches games that students posted.

## 2. Turn on email sign-in

In **Authentication**:

- **Sign In / Providers**: make sure Email is enabled.
- **URL Configuration**:
  - Set **Site URL** to `https://game-on-bc.vercel.app`.
  - Add each of these to **Redirect URLs**: `http://localhost:5173`, `https://game-on-bc.vercel.app`, and your branch's preview address (or `https://*.vercel.app`).
- **Emails**: optional, but in the **Magic Link** template, add `{{ .Token }}`. This puts a 6-digit code in the email as well as the link, so someone can open the email on their phone and sign in on a laptop.

Supabase's built-in email service only sends a few emails an hour. That's fine for testing and a demo, but don't sign in over and over just before presenting.

## 3. Add the keys

- **On your laptop**: copy `.env.example` to `.env.local` and fill in the two values, then restart `npm run dev`.
- **On Vercel**: Project, then Settings, then Environment Variables. Add the same two variables, with **Preview** and **Production** ticked. Then redeploy.

## How it works

- **The rules live in the database.** Every change goes through a function in `supabase/schema.sql`, never straight into a table. Row level security lets anyone read but nobody write directly.
  - **`join_game`** locks the game's row before counting players, so two people can't both take the last spot.
  - **`leave_game`** gives the freed spot to the first person on the waitlist.
  - **`cancel_game`** works only for the host.
  - **`require_me`** turns away anyone who isn't signed in with a @bc.edu email.
- **Live updates.** The app listens for changes to games, sign-ups and players, and reloads when anything changes.
- **The app updates at once.** A change shows on screen straight away. If the database refuses it (say someone just took the last spot), the app shows the reason and reloads.
- **No keys, no problem.** Without keys the app uses the sample data in `src/data/initialStore.json`, exactly as before.

`supabase/seed.sql` is generated from `src/data/initialStore.json` by `python3 scripts/make-seed.py`. Edit the JSON, then run the script.

## Testing the database

Paste `supabase/tests.sql` into the SQL Editor and run it. It makes test students and games, checks 33 rules (who can do what, the last spot, the waitlist, time limits, cancelling, the demo buttons), then undoes everything. It always ends with an error on purpose, because that's what rolls the changes back. Read the first line of the error:

```
ERROR: GameOn tests: 33 passed, 0 failed.
```

Any failures are listed underneath.

## Demo tips

- Free Supabase projects pause after about a week without use. Open the site the day before you present.
- A new account has no history. On the History page, **Add sample history** copies the sample player Sam's past games onto your account.
- **Reset demo data** in the footer puts the sample games back for everyone, and keeps games students posted.
