// Pure helpers: no React here, so both screens and the reducer can use them.

const HALF_HOUR = 30 * 60 * 1000;

// Games are stored relative to today (dayOffset + local time) so the demo never goes stale.
function atLocalTime(dayOffset, time, now) {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

const isDaytime = ts => {
  const h = new Date(ts).getHours();
  return h >= 7 && h < 22;
};

export function hydrateGames(rawGames, now = Date.now()) {
  return rawGames.map(({ dayOffset, time, startsInMinutes, ...game }) => {
    let startsAt;
    // "Starting soon" demo games: relative to now, rounded to the half hour,
    // but only during sensible hours. Otherwise use their normal slot.
    const soon = startsInMinutes && Math.round((now + startsInMinutes * 60000) / HALF_HOUR) * HALF_HOUR;
    if (soon && isDaytime(soon)) {
      startsAt = soon;
    } else {
      startsAt = atLocalTime(dayOffset, time, now);
      if (startsAt < now) startsAt = atLocalTime(dayOffset + 1, time, now); // today's slot already passed
    }
    return { ...game, startsAt };
  });
}

// The game is cancelled automatically if it hasn't reached its minimum by this time.
export const confirmDeadline = game => game.startsAt - 2 * 60 * 60 * 1000;

export const spotsLeft = game => game.maxPlayers - game.playerIds.length;
export const isFull = game => spotsLeft(game) <= 0;
export const isConfirmed = game => game.playerIds.length >= game.minPlayers;
export const playersNeeded = game => Math.max(0, game.minPlayers - game.playerIds.length);

// One status object drives every badge, banner and button label.
export function gameStatus(game) {
  if (isFull(game)) return { key: "full", label: "Full", detail: `${game.waitlistIds.length} on waitlist` };
  if (isConfirmed(game)) return { key: "on", label: "Game on", detail: `${spotsLeft(game)} spot${spotsLeft(game) === 1 ? "" : "s"} left` };
  const n = playersNeeded(game);
  return { key: "needs", label: `Needs ${n} more`, detail: `by ${formatTime(confirmDeadline(game))}` };
}

export const startsSoon = (game, now = Date.now()) =>
  game.startsAt > now && game.startsAt - now <= 2 * 60 * 60 * 1000;

export const isToday = (ts, now = Date.now()) =>
  new Date(ts).toDateString() === new Date(now).toDateString();

export function formatTime(ts) {
  return new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function formatDay(ts, now = Date.now()) {
  const d = new Date(ts);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (isToday(ts, now)) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export function formatWhen(game) {
  const end = game.startsAt + game.durationMins * 60000;
  return `${formatDay(game.startsAt)} · ${formatTime(game.startsAt)} – ${formatTime(end)}`;
}

// "in 45 min", "in 3 hr", or null when it's further away than today
export function countdown(ts, now = Date.now()) {
  const mins = Math.round((ts - now) / 60000);
  if (mins <= 0) return "now";
  if (mins < 60) return `in ${mins} min`;
  if (isToday(ts, now)) return `in ${Math.round(mins / 60)} hr`;
  return null;
}

export const isFirstTimer = user => user.gamesPlayed === 0;

export const firstName = name => name.split(" ")[0];

export function greeting(now = Date.now()) {
  const h = new Date(now).getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
