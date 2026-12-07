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

// Days until the next given weekday (0 = Sunday ... 6 = Saturday), at least 1 day away
function daysUntil(weekday, now) {
  const diff = (weekday - new Date(now).getDay() + 7) % 7;
  return diff === 0 ? 7 : diff;
}

export function hydrateGames(rawGames, now = Date.now()) {
  return rawGames.map(({ dayOffset, daysAgo, weekday, time, startsInMinutes, demoStartsInMinutes, ...raw }) => {
    let startsAt;
    // Chat messages are stored as "minutes ago", so they stay recent too
    const game = {
      ...raw,
      messages: (raw.messages ?? []).map(({ minutesAgo, ...m }) => ({ ...m, at: now - minutesAgo * 60000 })),
    };
    // Past games (for the history page) stay in the past
    if (daysAgo !== undefined) return { ...game, startsAt: atLocalTime(-daysAgo, time, now) };
    // The demo game starts a set number of minutes after the data loads, at any
    // hour, so check-in and leaving late can always be shown. Reset demo data
    // before presenting to bring it back to "10 minutes from now".
    if (demoStartsInMinutes !== undefined) return { ...game, startsAt: now + demoStartsInMinutes * 60000 };
    // Weekly games named after their day ("Sunday volleyball") land on that weekday
    if (weekday !== undefined) dayOffset = daysUntil(weekday, now);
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
// 30 minutes gives everyone time to hear about it before walking over.
export const confirmDeadline = game => game.startsAt - 30 * 60 * 1000;

export const spotsLeft = game => game.maxPlayers - game.playerIds.length;
export const isFull = game => spotsLeft(game) <= 0;
export const isConfirmed = game => game.playerIds.length >= game.minPlayers;
export const playersNeeded = game => Math.max(0, game.minPlayers - game.playerIds.length);

export const gameEnd = game => game.startsAt + game.durationMins * 60000;
export const hasStarted = (game, now = Date.now()) => now >= game.startsAt;
// Missed its minimum by the deadline: the app's automatic cancellation
export const isCancelled = (game, now = Date.now()) => !isConfirmed(game) && now >= confirmDeadline(game);
// Can players still join or leave?
export const isOpen = (game, now = Date.now()) => !hasStarted(game, now) && !isCancelled(game, now);

// One status object drives every badge, banner and button label.
// Time-based states come first: they override the head count.
export function gameStatus(game, now = Date.now()) {
  if (isCancelled(game, now)) return { key: "cancelled", label: "Cancelled", detail: `Didn't reach ${game.minPlayers} players` };
  if (now >= gameEnd(game)) return { key: "ended", label: "Ended", detail: `Finished at ${formatTime(gameEnd(game))}` };
  if (hasStarted(game, now)) return { key: "started", label: "In progress", detail: `Until ${formatTime(gameEnd(game))}` };
  if (isFull(game)) return { key: "full", label: "Full", detail: `${game.waitlistIds.length} on waitlist` };
  if (isConfirmed(game)) return { key: "on", label: "Game on", detail: `${spotsLeft(game)} spot${spotsLeft(game) === 1 ? "" : "s"} left` };
  const n = playersNeeded(game);
  return { key: "needs", label: `Needs ${n} more`, detail: `by ${formatDeadline(game)}` };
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

// "Today 4:00 PM" / "Tomorrow 4:00 PM": a time alone is ambiguous for games days away
export function formatDeadline(game) {
  const ts = confirmDeadline(game);
  return `${formatDay(ts)} ${formatTime(ts)}`;
}

export function formatWhen(game) {
  const end = game.startsAt + game.durationMins * 60000;
  return `${formatDay(game.startsAt)} · ${formatTime(game.startsAt)} – ${formatTime(end)}`;
}

// "in 45 min", "in 3 hr", or null when it has started or is further away than today
export function countdown(ts, now = Date.now()) {
  const mins = Math.round((ts - now) / 60000);
  if (mins <= 0) return null;
  if (mins < 60) return `in ${mins} min`;
  if (isToday(ts, now)) return `in ${Math.round(mins / 60)} hr`;
  return null;
}

export const isFirstTimer = user => user.gamesPlayed === 0;

// Leaving less than 2 hours before the start counts as a late drop-out
export const LATE_DROP_MS = 2 * 60 * 60 * 1000;
export const isLateDrop = (game, now = Date.now()) => game.startsAt - now <= LATE_DROP_MS;
// "I'm here": from 15 minutes before the start until the game ends
export const canCheckIn = (game, now = Date.now()) =>
  now >= game.startsAt - 15 * 60 * 1000 && now <= gameEnd(game);
// A game's chat stays open until 3 hours after it ends
export const chatOpen = (game, now = Date.now()) => now <= gameEnd(game) + 3 * 60 * 60 * 1000;

// "Class of 2027", "Graduate student"
export const yearLabel = year =>
  /^\d{4}$/.test(year ?? "") ? `Class of ${year}` : year === "Graduate" ? "Graduate student" : "";

// The line under a player's name: "Exchange student · Class of 2027 · from Lyon, France"
export function playerLine(user) {
  return [
    user.exchange && "Exchange student",
    yearLabel(user.year),
    user.home && `from ${user.home}`,
  ].filter(Boolean).join(" · ");
}

// The years a current student can graduate in: this academic year's seniors to its freshmen
export function gradYears(now = Date.now()) {
  const d = new Date(now);
  const first = d.getFullYear() + (d.getMonth() >= 5 ? 1 : 0); // from June, seniors graduate next year
  return [0, 1, 2, 3].map(i => String(first + i));
}

export const firstName = name => name.split(" ")[0];

export function greeting(now = Date.now()) {
  const h = new Date(now).getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
