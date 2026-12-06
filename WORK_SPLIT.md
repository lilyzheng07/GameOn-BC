# GameOn @ BC: Midway work split

Stack: React + Vite, plain CSS (`src/index.css`), no backend. All data lives in
`src/data/initialStore.json` and is managed by one store (`src/store/GameContext.jsx`).

## Vansh: data, shell, Find games, Game details (done)

| Area | Files |
| --- | --- |
| Project setup | `package.json`, `vite.config.js`, `index.html`, `src/main.jsx`, `src/App.jsx` |
| Sample data store | `src/data/initialStore.json` (30 users, 6 sports, 3 vibes, 6 locations, 8 games) |
| Store + logic | `src/store/GameContext.jsx` (state + actions), `src/store/gameUtils.js` (status, dates, formatting) |
| Layout + shared UI | `src/components/layout/Header.jsx`, `src/components/common/*` (Avatar, Badges, Toast) |
| Find games | `src/components/find/FindGames.jsx`, `FilterBar.jsx`, `GameCard.jsx` |
| Game details | `src/components/detail/GameDetail.jsx`, `PlayerList.jsx`, `JoinPanel.jsx` |
| Visual design | `src/index.css` (colours, cards, badges, mobile layout) |

## Lily: Host a game, My games, deployment, document (done)

### 1. Host a game (`src/components/host/HostGame.jsx`)
A form that creates a new game and adds it to the store.
- Fields: sport (chips with emoji, from `sportList`), title, day + start time, duration,
  location (from `locationList`), vibe (3 cards from `vibeList`, each showing its description),
  a short "What to expect" note, min and max players, "Newcomers welcome" checkbox.
- Validation: title and note required; max must be at least min; min at least 2; time in the future.
- Nice to have: a live preview of the game card next to the form (reuse `GameCard`).
- On submit: build the game object (shape in the comment at the top of the file),
  call `hostGame(game)`, then `notify("Game posted ...")` and `onOpenGame(game.id)`.

### 2. My games (`src/components/mine/MyGames.jsx`)
- "Updates" feed at the top, one line per game, e.g. "Sunday volleyball is confirmed",
  "Casual doubles night still needs 2 more by 5:30 PM", "You're #1 on the waitlist for 3v3 run".
  Use `gameStatus(game)` and `formatTime` from `src/store/gameUtils.js`.
- Sections: Going, Waitlisted, Hosting. Reuse `<GameCard game={g} onOpen={onOpenGame} />`.
- Empty state with a button to `onNavigate("find")`.

### 3. Deploy (Online URL for the report)
Import the GitHub repo on vercel.com (or netlify.com). It detects Vite automatically:
build command `npm run build`, output folder `dist`. Every push redeploys.

### 4. Project document, section 6.0
Online URL, screenshots of the key screens, screenshot of the `src` folder tree,
`initialStore.json`, and the GitHub Insights > Contributors graph.

## Store API (what both halves share)

```js
const {
  games, users, sports, vibes, locations,          // lookups by id
  sportList, vibeList, locationList, currentUser,  // arrays for forms
  joinGame, leaveGame, joinWaitlist, leaveWaitlist,
  hostGame, cancelGame, notify,
} = useGames();
```

Never change a game object directly; always go through an action so every screen updates.

## Git
- Work on your own files to avoid merge conflicts. Only Lenor touches `GameContext.jsx`
  and `index.css` structure; add new CSS at the bottom of `index.css` under a
  `/* Host + My games */` comment.
- Pull before you start, commit small and often (the Contributors graph is part of the grade).

## Final version

### Vansh (done)
- Saved state: joins, waitlists and hosted games survive a refresh (`src/store/storage.js`, localStorage),
  with "Reset demo data" in the footer (`src/components/layout/Footer.jsx`) to restart before each usability test.
- Routing: every screen has its own URL (`#/`, `#/game/g03`, `#/host`, `#/mine`), so the browser's
  Back and Forward work and games can be shared as links (`src/store/useHashRoute.js`).
- Live clock: countdowns and "Starting soon" update every 30 s without a refresh.
- Automatic cancellation: a game that hasn't reached its minimum 30 minutes before the start is
  marked Cancelled, leaves Find games and shows in My games updates. Started games close joining.
- Game details: "Add to calendar" (.ics file with a 1-hour reminder, `src/store/calendar.js`) and "Copy link".
- Fixes: "You're hosting" tag on your own games, deadlines show the day, weekly games land on their weekday,
  Join panel moves up on phones, Find filters are kept when you come back from a game.

### Lily
- Deploy the final build and check the Online URL on a phone and a laptop.
- Slides (motivation, problem, interviews, prototypes, future work) and the 1-2 min walkthrough video.
- Document: 7.0 Final Version screenshots and 8.0 Final Presentation links.

### Both
- Technical description in the document (each writes up their own components).
- Rehearse the 15-minute presentation; both speak.
