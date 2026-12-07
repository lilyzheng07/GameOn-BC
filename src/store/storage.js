// Saves the games list in the browser so joins, waitlists and hosted games
// survive a refresh. Wrapped in try/catch because storage can be full,
// disabled (private browsing) or hold data from an older version of the app.

// v3: the sample data gained chat messages, check-ins and late drop-outs
const KEY = "gameon-bc:v3";

export function loadGames() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    // Saved times are absolute, so a save from days ago may hold only past games.
    // Then start fresh, or Find games would be empty.
    const hasUpcoming = saved?.games?.some(g => g.startsAt > Date.now());
    if (hasUpcoming) return saved.games;
  } catch {
    // corrupted or unavailable: fall back to the sample data
  }
  return null;
}

export function saveGames(games) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ games, savedAt: Date.now() }));
  } catch {
    // storage full or blocked: the app still works, it just won't remember
  }
}

export function clearSavedGames() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
