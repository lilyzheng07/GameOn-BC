import { supabase } from "../lib/supabase";
import { gameEnd, isCancelled } from "./gameUtils";

/*
  Reading from and writing to the shared database.
  Rows come back in the database's shape (snake_case, one row per sign-up)
  and are turned into the app's shape here, so the screens don't change:
  each game still has playerIds and waitlistIds in the order people joined.
*/

const DAY = 24 * 60 * 60 * 1000;
// The history page looks back this far
const HISTORY_DAYS = 60;

function check({ data, error }) {
  if (error) throw error;
  return data;
}

export async function fetchAll(now = Date.now()) {
  const since = new Date(now - HISTORY_DAYS * DAY).toISOString();
  const [profiles, games, signups, messages, checkins, drops] = (await Promise.all([
    supabase.from("profiles").select("id, user_id, name, year, is_exchange, home, games_played, is_sample"),
    supabase.from("games").select("*").gte("starts_at", since).order("starts_at"),
    supabase.from("signups").select("game_id, profile_id, status").order("created_at"),
    // Only the chats of games you're in come back: the database's rules filter the rest
    supabase.from("messages").select("id, game_id, profile_id, kind, body, created_at").gte("created_at", since).order("created_at"),
    supabase.from("checkins").select("game_id, profile_id"),
    supabase.from("late_drops").select("game_id, profile_id"),
  ])).map(check);

  const byGame = (rows, map) => {
    const out = {};
    for (const r of rows) (out[r.game_id] ??= []).push(map(r));
    return out;
  };
  const chats = byGame(messages, m => ({
    id: m.id, userId: m.profile_id, kind: m.kind, body: m.body, at: Date.parse(m.created_at),
  }));
  const here = byGame(checkins, c => c.profile_id);
  const late = byGame(drops, d => d.profile_id);

  const lists = {};
  for (const s of signups) {
    lists[s.game_id] ??= { going: [], waiting: [] };
    lists[s.game_id][s.status === "going" ? "going" : "waiting"].push(s.profile_id);
  }

  const appGames = games.map(g => ({
    id: g.id,
    sportId: g.sport_id,
    title: g.title,
    locationId: g.location_id,
    startsAt: Date.parse(g.starts_at),
    durationMins: g.duration_mins,
    hostId: g.host_id,
    vibeId: g.vibe_id,
    vibeNote: g.vibe_note,
    minPlayers: g.min_players,
    maxPlayers: g.max_players,
    newcomersWelcome: g.newcomers_welcome,
    playerIds: lists[g.id]?.going ?? [],
    waitlistIds: lists[g.id]?.waiting ?? [],
    messages: chats[g.id] ?? [],
    checkedInIds: here[g.id] ?? [],
    lateDropIds: late[g.id] ?? [],
  }));

  // Games played: finished games that went ahead. Sample players keep the
  // number they were given, which already counts their past games.
  const played = {};
  for (const g of appGames) {
    if (gameEnd(g) <= now && !isCancelled(g, now)) {
      for (const id of g.playerIds) played[id] = (played[id] ?? 0) + 1;
    }
  }

  const users = Object.fromEntries(profiles.map(p => [p.id, {
    id: p.id,
    userId: p.user_id,
    name: p.name,
    year: p.year,
    exchange: p.is_exchange,
    home: p.home,
    gamesPlayed: p.is_sample ? p.games_played : p.games_played + (played[p.id] ?? 0),
  }]));

  return { games: appGames, users };
}

// Every change goes through a database function (see supabase/schema.sql).
// Its error message is written for players, so the app can show it as it is.
export const call = (fn, args) => supabase.rpc(fn, args).then(check);

export const hostArgs = game => ({
  p_id: game.id,
  p_sport: game.sportId,
  p_title: game.title,
  p_location: game.locationId,
  p_starts_at: new Date(game.startsAt).toISOString(),
  p_duration: game.durationMins,
  p_vibe: game.vibeId,
  p_vibe_note: game.vibeNote,
  p_min: game.minPlayers,
  p_max: game.maxPlayers,
  p_newcomers: game.newcomersWelcome,
});

// Tell the app whenever anyone changes a game, a sign-up or a profile
export function subscribe(onChange) {
  const channel = supabase.channel("gameon-live");
  for (const table of ["games", "signups", "profiles", "messages", "checkins", "late_drops"]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, onChange);
  }
  channel.subscribe();
  return () => supabase.removeChannel(channel);
}
