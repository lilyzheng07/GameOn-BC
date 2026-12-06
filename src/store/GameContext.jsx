import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import initialStore from "../data/initialStore.json";
import { hydrateGames } from "./gameUtils";
import { clearSavedGames, loadGames, saveGames } from "./storage";

/*
  The single source of truth for the app.
  Screens read data with useGames() and change it ONLY through the actions below,
  so Find, Details, Host and My games always agree with each other.
*/

const GameContext = createContext(null);

function byId(list) {
  return Object.fromEntries(list.map(item => [item.id, item]));
}

function reducer(state, action) {
  const { gameId, userId } = action;
  const update = fn => ({
    ...state,
    games: state.games.map(g => (g.id === gameId ? fn(g) : g)),
  });

  switch (action.type) {
    case "JOIN":
      return update(g => ({ ...g, playerIds: [...g.playerIds, userId] }));

    case "LEAVE":
      // The first person on the waitlist takes the freed spot automatically.
      return update(g => {
        const playerIds = g.playerIds.filter(id => id !== userId);
        const [next, ...rest] = g.waitlistIds;
        return next
          ? { ...g, playerIds: [...playerIds, next], waitlistIds: rest }
          : { ...g, playerIds };
      });

    case "JOIN_WAITLIST":
      return update(g => ({ ...g, waitlistIds: [...g.waitlistIds, userId] }));

    case "LEAVE_WAITLIST":
      return update(g => ({ ...g, waitlistIds: g.waitlistIds.filter(id => id !== userId) }));

    case "HOST":
      return { ...state, games: [action.game, ...state.games] };

    case "CANCEL":
      return { ...state, games: state.games.filter(g => g.id !== gameId) };

    case "RESET":
      return { ...state, games: hydrateGames(initialStore.games) };

    default:
      return state;
  }
}

export function GameProvider({ children }) {
  // Start from what this browser saved last time, else from the sample data
  const [state, dispatch] = useReducer(reducer, null, () => ({
    games: loadGames() ?? hydrateGames(initialStore.games),
  }));

  // Save after every change
  useEffect(() => {
    saveGames(state.games);
  }, [state.games]);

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

  const me = initialStore.currentUserId;

  const actions = useMemo(() => ({
    joinGame: gameId => dispatch({ type: "JOIN", gameId, userId: me }),
    leaveGame: gameId => dispatch({ type: "LEAVE", gameId, userId: me }),
    joinWaitlist: gameId => dispatch({ type: "JOIN_WAITLIST", gameId, userId: me }),
    leaveWaitlist: gameId => dispatch({ type: "LEAVE_WAITLIST", gameId, userId: me }),
    hostGame: game => dispatch({ type: "HOST", game }),
    cancelGame: gameId => dispatch({ type: "CANCEL", gameId }),
    // Back to the original sample games (used before each usability test)
    resetDemo: () => {
      clearSavedGames();
      dispatch({ type: "RESET" });
    },
  }), [me]);

  const value = useMemo(() => ({
    games: state.games,
    users: byId(initialStore.users),
    sports: byId(initialStore.sports),
    vibes: byId(initialStore.vibes),
    locations: byId(initialStore.locations),
    sportList: initialStore.sports,
    vibeList: initialStore.vibes,
    locationList: initialStore.locations,
    currentUser: initialStore.users.find(u => u.id === me),
    ...actions,
    toast,
    notify,
    now,
  }), [state.games, actions, toast, notify, me, now]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGames() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGames must be used inside <GameProvider>");
  return ctx;
}
