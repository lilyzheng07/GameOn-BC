# GameOn @ BC

Find casual pickup games at Boston College that fit your schedule, your level and the vibe you want,
and know whether a game is actually happening before you walk over.

## Run locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

## Structure

```
src/
  App.jsx                 screen switching (Find, Details, Host, My games)
  data/initialStore.json  sample data: users, sports, vibes, locations, games
  store/
    GameContext.jsx       app state + actions (join, leave, waitlist, host, cancel)
    gameUtils.js          game status, dates and formatting helpers
  components/
    layout/Header.jsx
    common/               Avatar, Badges (vibe, status, capacity), Toast
    find/                 FindGames, FilterBar, GameCard
    detail/               GameDetail, PlayerList, JoinPanel
    host/                 HostGame
    mine/                 MyGames
```

Game times in the sample data are stored relative to today, so the demo always shows upcoming games.

Team: Lenor and Lily. See `WORK_SPLIT.md`.
