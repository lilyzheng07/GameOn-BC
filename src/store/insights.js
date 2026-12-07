// Game history and picks for you. Pure functions, no React, like gameUtils.
//
// The picks are simple, explainable rules rather than machine learning: with
// a handful of games per student, rules work better, and every pick can say
// in plain words why it was picked.

import { gameEnd, gameStatus, isCancelled, isFull, isOpen } from "./gameUtils";

export const TIMES = [
  { id: "morning", label: "Mornings", sentence: "in the morning" },
  { id: "afternoon", label: "Afternoons", sentence: "in the afternoon" },
  { id: "evening", label: "Evenings", sentence: "in the evening" },
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function timeOfDay(ts) {
  const h = new Date(ts).getHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

// [{ id, count }], most first; ties keep the order they first appeared in
function tally(ids) {
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}

// Games you played that finished and went ahead, newest first
export function playedGames(games, me, now) {
  return games
    .filter(g => g.playerIds.includes(me) && gameEnd(g) <= now && !isCancelled(g, now))
    .sort((a, b) => b.startsAt - a.startsAt);
}

export function habits(played, me) {
  const others = played.flatMap(g => g.playerIds.filter(id => id !== me));
  const sports = tally(played.map(g => g.sportId));
  const vibes = tally(played.map(g => g.vibeId));
  const times = tally(played.map(g => timeOfDay(g.startsAt)));
  const days = tally(played.map(g => new Date(g.startsAt).getDay()));
  return {
    total: played.length,
    hours: Math.round(played.reduce((sum, g) => sum + g.durationMins, 0) / 6) / 10,
    people: new Set(others).size,
    // People you've played with more than once
    regulars: tally(others).filter(p => p.count >= 2),
    sports,
    vibes,
    times,
    days,
    topSport: sports[0]?.id ?? null,
    topVibe: vibes[0]?.id ?? null,
    topTime: times[0]?.id ?? null,
    topDay: days[0] ? WEEKDAYS[days[0].id] : null,
  };
}

// Up to `limit` open games you haven't joined, best match first, each with
// the reasons it was picked
export function recommend(games, me, now, h, { sports, vibes }, limit = 3) {
  const regulars = new Set(h.regulars.map(r => r.id));
  const sportCount = Object.fromEntries(h.sports.map(s => [s.id, s.count]));
  const newcomer = h.total < 2; // not enough history yet: help them get started

  const picks = games
    .filter(g => isOpen(g, now) && !isFull(g) && g.hostId !== me
      && !g.playerIds.includes(me) && !g.waitlistIds.includes(me))
    .map(g => {
      let score = 0;
      const reasons = [];
      const sport = sports[g.sportId].name.toLowerCase();

      if (newcomer) {
        if (g.newcomersWelcome) { score += 2; reasons.push("Newcomers welcome"); }
        if (g.vibeId === "chill") { score += 1; reasons.push("Chill vibe, good for a first game"); }
      }

      // Sports you play most count most
      const played = sportCount[g.sportId] ?? 0;
      if (played > 0) {
        score += 4 * (played / h.total);
        reasons.push(played === 1 ? `You've played ${sport} before` : `You've played ${sport} ${played} times`);
      }

      if (h.topVibe && g.vibeId === h.topVibe) {
        score += 2;
        reasons.push(`${vibes[g.vibeId].label}, like most of your games`);
      } else if (h.topVibe === "chill" && g.vibeId === "competitive") {
        score -= 1; // a big jump in intensity
      }

      if (h.topTime && timeOfDay(g.startsAt) === h.topTime) {
        score += 1.5;
        reasons.push(`You usually play ${TIMES.find(t => t.id === h.topTime).sentence}`);
      }

      const friends = g.playerIds.filter(id => regulars.has(id)).length;
      if (friends > 0) {
        score += 1.5 * Math.min(friends, 2);
        reasons.push(friends === 1 ? "Someone you've played with is going" : `${friends} people you've played with are going`);
      }

      const status = gameStatus(g, now);
      if (status.key === "needs") {
        score += 0.5;
        reasons.push(`${status.label}: you'd help it go ahead`);
      }

      return { game: g, score, reasons: reasons.slice(0, 3) };
    })
    .filter(p => p.score >= 2)
    .sort((a, b) => b.score - a.score || a.game.startsAt - b.game.startsAt);

  return picks.slice(0, limit);
}

// One line that sums up how you play: "Mostly basketball, in the evening, usually chill."
export function summary(h, { sports, vibes }) {
  if (!h.total) return "";
  const time = TIMES.find(t => t.id === h.topTime);
  return `Mostly ${sports[h.topSport].name.toLowerCase()}, ${time.sentence}, usually ${vibes[h.topVibe].label.toLowerCase()}.`;
}

// The reliability record: did you turn up to the games you were in?
// Only games where check-in was used count (someone checked in), so nobody
// gets marked absent for a game where nobody used it.
export function reliability(games, id, now) {
  let showed = 0, missed = 0, late = 0;
  for (const g of games) {
    if (g.lateDropIds?.includes(id)) late += 1;
    if (gameEnd(g) > now || isCancelled(g, now) || !g.playerIds.includes(id)) continue;
    if (!g.checkedInIds?.length) continue;
    if (g.checkedInIds.includes(id)) showed += 1;
    else missed += 1;
  }
  const total = showed + missed;
  return { showed, total, late, reliable: total >= 3 && showed / total >= 0.8 && late <= 1 };
}

export function reliabilityLine(r) {
  if (r.total === 0 && r.late === 0) return "No check-ins yet";
  const parts = [];
  if (r.total > 0) parts.push(`Showed up to ${r.showed} of ${r.total} game${r.total === 1 ? "" : "s"}`);
  if (r.late > 0) parts.push(`${r.late} late drop-out${r.late === 1 ? "" : "s"}`);
  return parts.join(" · ");
}
