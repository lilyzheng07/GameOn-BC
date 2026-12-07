// When you last looked at each game's chat, so Home can say "2 new".
// Kept in this browser only: it's about this device, not your account.
const KEY = "gameon-bc:chat-seen";

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

export const lastSeen = gameId => read()[gameId] ?? 0;

export function markSeen(gameId, at = Date.now()) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [gameId]: at }));
  } catch {
    // storage blocked: "new" counts just won't clear
  }
}
