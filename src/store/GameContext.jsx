import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import initialStore from "../data/initialStore.json";
import { supabase } from "../lib/supabase";
import { firstName, hydrateGames, isLateDrop } from "./gameUtils";
import { call, fetchAll, hostArgs, subscribe } from "./remote";
import { clearDemoGames, clearSavedGames, loadDemoGames, loadGames, saveDemoGames, saveGames } from "./storage";

/*
  The single source of truth for the app.
  Screens read data with useGames() and change it ONLY through the actions below,
  so Find, Details, Host and My games always agree with each other.

  Two modes, same screens:
  - Online (Supabase keys set): games live in the shared database. Changes show
    straight away here, are saved by the database, and reach everyone else live.
  - Offline (no keys): the sample data, saved in this browser, as before.
*/

const ONLINE = Boolean(supabase);
const GameContext = createContext(null);

// Who you are before signing in. Never matches a real player id.
const GUEST = { id: "guest", name: "Guest", year: "", exchange: false, home: "", gamesPlayed: 0 };

function byId(list) {
  return Object.fromEntries(list.map(item => [item.id, item]));
}

const SAMPLE_USERS = byId(initialStore.users);

function reducer(state, action) {
  const { gameId, userId } = action;
  const update = fn => ({
    ...state,
    games: state.games.map(g => (g.id === gameId ? fn(g) : g)),
  });

  switch (action.type) {
    // The database's latest copy replaces ours
    case "LOAD":
      return { ...state, games: action.games };

    case "JOIN":
      return update(g => ({
        ...g,
        playerIds: g.playerIds.includes(userId) ? g.playerIds : [...g.playerIds, userId],
        waitlistIds: g.waitlistIds.filter(id => id !== userId),
      }));

    case "LEAVE":
      // The first person on the waitlist takes the freed spot automatically.
      // Less than 2 hours before the start, it's a late drop-out and the chat is told.
      return update(g => {
        const playerIds = g.playerIds.filter(id => id !== userId);
        const [next, ...rest] = g.waitlistIds;
        const left = next
          ? {
            ...g, playerIds: [...playerIds, next], waitlistIds: rest,
            // The chat (and their My games) tells them they got the spot
            messages: [...(g.messages ?? []), {
              id: `local-${action.at}-spot`, userId: next, kind: "system", at: action.at,
              body: `${action.firstNameOf(next)} got a spot from the waitlist.`,
            }],
          }
          : { ...g, playerIds };
        if (!isLateDrop(g, action.at)) return left;
        const reason = action.reason?.trim();
        return {
          ...left,
          lateDropIds: [...(g.lateDropIds ?? []).filter(id => id !== userId), userId],
          messages: [...(g.messages ?? []), {
            id: `local-${action.at}`, userId, kind: "system", at: action.at,
            body: `${action.name} can't make it${reason ? ` (${reason})` : ""}.`,
          }],
        };
      });

    case "POST_MESSAGE":
      return update(g => ({ ...g, messages: [...(g.messages ?? []), action.message] }));

    // Reported messages disappear for you straight away
    case "HIDE_MESSAGE":
      return update(g => ({ ...g, messages: (g.messages ?? []).filter(m => m.id !== action.messageId) }));

    case "CHECK_IN":
      return update(g => ({ ...g, checkedInIds: [...new Set([...(g.checkedInIds ?? []), userId])] }));

    case "JOIN_WAITLIST":
      return update(g => ({ ...g, waitlistIds: [...g.waitlistIds, userId] }));

    case "LEAVE_WAITLIST":
      return update(g => ({ ...g, waitlistIds: g.waitlistIds.filter(id => id !== userId) }));

    case "HOST":
      return { ...state, games: [{ messages: [], checkedInIds: [], lateDropIds: [], ...action.game }, ...state.games] };

    case "CANCEL":
      return { ...state, games: state.games.filter(g => g.id !== gameId) };

    case "RESET":
      return { ...state, games: hydrateGames(initialStore.games) };

    default:
      return state;
  }
}

export function GameProvider({ children, mode = "live" }) {
  const online = mode === "live" && ONLINE;
  // Offline: start from what this browser saved last time, else from the sample data.
  // Online: start empty and load from the database.
  const [state, dispatch] = useReducer(reducer, null, () => ({
    games: online
      ? []
      : mode === "demo"
        ? loadDemoGames() ?? hydrateGames(initialStore.games)
        : loadGames() ?? hydrateGames(initialStore.games),
  }));

  // Offline: save after every change
  useEffect(() => {
    if (online) return;
    if (mode === "demo") saveDemoGames(state.games);
    else saveGames(state.games);
  }, [mode, online, state.games]);

  // A clock that ticks every 30 s, so countdowns, "Starting soon" and
  // games that have already started update without a refresh
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef();
  const notify = useCallback(message => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  // ---- Online only -------------------------------------------------------

  const [remoteUsers, setRemoteUsers] = useState({});
  const [loadState, setLoadState] = useState(online ? "loading" : "ready"); // loading | ready | error
  const [session, setSession] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  // The player whose pop-up is open (tap a name anywhere), or null
  const [playerId, setPlayerId] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchAll();
      dispatch({ type: "LOAD", games: data.games });
      setRemoteUsers(data.users);
      setLoadState("ready");
    } catch (error) {
      console.error("GameOn: could not load games", error);
      setLoadState(current => (current === "ready" ? current : "error"));
    }
  }, []);

  // Who is signed in. Opening the email link signs you in on this page.
  // A link that's expired or already used comes back with an error: say so,
  // and clear it from the address so a refresh doesn't show it again.
  useEffect(() => {
    if (!online) return;
    const linkError = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("error_code")
      || new URLSearchParams(window.location.search).get("error_code");
    if (linkError) window.history.replaceState(null, "", window.location.pathname + "#/");
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (linkError) {
        notify(linkError === "otp_expired"
          ? "That sign-in link has expired or was already used. Send yourself a new one."
          : "That sign-in link didn't work. Send yourself a new one.");
      }
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, [online, notify]);

  // Load once, then again whenever anyone changes something (a short pause
  // groups the several changes one action makes into one reload)
  useEffect(() => {
    if (!online) return;
    let timer;
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 250);
    };
    reload();
    const unsubscribe = subscribe(reload);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [load, online]);

  // ---- Who you are -------------------------------------------------------

  const users = online ? remoteUsers : SAMPLE_USERS;
  const profile = online
    ? (session && Object.values(remoteUsers).find(u => u.userId === session.user.id)) || null
    : SAMPLE_USERS[initialStore.currentUserId];
  const currentUser = profile ?? GUEST;
  const signedIn = Boolean(profile);
  // Signed in with email but hasn't told us their name yet
  const needsProfile = online && Boolean(session) && !profile && loadState === "ready";
  const me = currentUser.id;

  // Show the change at once; online, also send it to the database. If the
  // database says no (say someone took the last spot), show its reason and reload.
  const act = useCallback((change, fn, args) => {
    if (!signedIn) {
      setAuthOpen(true);
      return false;
    }
    if (change) dispatch(change);
    if (online) {
      call(fn, args)
        .catch(error => notify(error.message))
        .finally(load);
    }
    return true;
  }, [online, signedIn, notify, load]);

  const actions = useMemo(() => ({
    joinGame: gameId => act({ type: "JOIN", gameId, userId: me }, "join_game", { p_game: gameId }),
    // reason: optional, only asked for when leaving less than 2 hours before the start
    leaveGame: (gameId, reason = null) => act(
      { type: "LEAVE", gameId, userId: me, reason, name: firstName(currentUser.name), at: Date.now(),
        firstNameOf: id => firstName(users[id]?.name ?? "A player") },
      "leave_game", { p_game: gameId, p_reason: reason }),
    postMessage: (gameId, body) => act(
      { type: "POST_MESSAGE", gameId, message: { id: `local-${Date.now()}`, userId: me, kind: "chat", body: body.trim(), at: Date.now() } },
      "post_message", { p_game: gameId, p_body: body }),
    reportMessage: (gameId, messageId) => act({ type: "HIDE_MESSAGE", gameId, messageId }, "report_message", { p_message: messageId }),
    checkIn: gameId => act({ type: "CHECK_IN", gameId, userId: me }, "check_in", { p_game: gameId }),
    joinWaitlist: gameId => act({ type: "JOIN_WAITLIST", gameId, userId: me }, "join_waitlist", { p_game: gameId }),
    leaveWaitlist: gameId => act({ type: "LEAVE_WAITLIST", gameId, userId: me }, "leave_waitlist", { p_game: gameId }),
    hostGame: game => act({ type: "HOST", game }, "host_game", hostArgs(game)),
    cancelGame: gameId => act({ type: "CANCEL", gameId }, "cancel_game", { p_game: gameId }),
    // Back to the original sample games (used before each usability test).
    // Online, games students posted are kept.
    resetDemo: () => {
      if (online) return act(null, "reset_demo", {});
      if (mode === "demo") clearDemoGames();
      else clearSavedGames();
      dispatch({ type: "RESET" });
      return true;
    },
    // Online demo: copy the sample player's past games to your account, so
    // the history page has something to show
    addSampleHistory: () => {
      if (!online || !signedIn) return;
      call("demo_add_history", {})
        .then(added => notify(added > 0 ? `Added ${added} past games to your history.` : "Your history already has the sample games."))
        .catch(error => notify(error.message))
        .finally(load);
    },
  }), [act, me, currentUser.name, users, signedIn, notify, load, mode, online]);

  const auth = useMemo(() => ({
    online,
    signedIn,
    email: session?.user?.email ?? null,
    needsProfile,
    open: authOpen,
    editing,
    openSignIn: () => setAuthOpen(true),
    // Change your name, year or where you're from
    editProfile: () => { setEditing(true); setAuthOpen(true); },
    close: () => { setAuthOpen(false); setEditing(false); },
    // Emails a sign-in link that brings you back to this page, signed in
    sendLink: email => supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    }),
    saveProfile: async ({ name, year, exchange, home }) => {
      await call("save_my_profile", { p_name: name, p_year: year, p_exchange: exchange, p_home: home });
      await load();
    },
    signOut: async () => {
      await supabase.auth.signOut();
      setAuthOpen(false);
      setPlayerId(null);
    },
  }), [online, signedIn, session, needsProfile, authOpen, editing, load]);

  const value = useMemo(() => ({
    games: state.games,
    users,
    sports: byId(initialStore.sports),
    vibes: byId(initialStore.vibes),
    locations: byId(initialStore.locations),
    sportList: initialStore.sports,
    vibeList: initialStore.vibes,
    locationList: initialStore.locations,
    currentUser,
    ...actions,
    auth,
    playerId,
    openPlayer: setPlayerId,
    closePlayer: () => setPlayerId(null),
    loadState,
    reload: load,
    toast,
    notify,
    now,
    mode,
    isDemo: mode === "demo",
  }), [state.games, users, currentUser, actions, auth, playerId, loadState, load, toast, notify, now, mode]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGames() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGames must be used inside <GameProvider>");
  return ctx;
}
