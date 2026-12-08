// Saves the games list in the browser so joins, waitlists and hosted games
// survive a refresh. Wrapped in try/catch because storage can be full,
// disabled (private browsing) or hold data from an older version of the app.

// v3: the sample data gained chat messages, check-ins and late drop-outs
const KEY = "gameon-bc:v3";
export const DEMO_KEY = "gameon-demo-state:v1";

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

// Demo state is deliberately separate from the live/offline prototype state.
export function loadDemoGames() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_KEY));
    if (Array.isArray(saved?.games)) return saved.games;
  } catch {
    // fall back to the bundled presentation data
  }
  return null;
}

export function saveDemoGames(games) {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify({ games, savedAt: Date.now() }));
  } catch {
    // The demo remains usable if storage is unavailable.
  }
}

export function clearDemoGames() {
  try {
    localStorage.removeItem(DEMO_KEY);
  } catch {
    // nothing to clear
  }
}
