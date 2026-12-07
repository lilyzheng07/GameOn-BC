import { useCallback, useEffect, useState } from "react";

/*
  Tiny hash router: every screen has its own URL, so the browser's Back and
  Forward buttons work and a game can be shared as a link.

    #/            -> Home (summary)
    #/find        -> Find games
    #/game/g03    -> Game details for g03
    #/game/g03/chat -> the same, scrolled to its chat
    #/host        -> Host a game
    #/mine        -> My games
    #/history     -> Game history and picks for you

  Hash URLs need no server setup, so they work on any static host.
*/

function parse(hash) {
  const parts = hash.replace(/^#\/?/, "").split("/");
  if (parts[0] === "game" && parts[1]) return { page: "detail", gameId: parts[1], section: parts[2] === "chat" ? "chat" : null };
  if (parts[0] === "host") return { page: "host", gameId: null };
  if (parts[0] === "mine") return { page: "mine", gameId: null };
  if (parts[0] === "history") return { page: "history", gameId: null };
  if (parts[0] === "find") return { page: "find", gameId: null };
  return { page: "home", gameId: null };
}

const toHash = (page, gameId, section) =>
  page === "detail" ? `#/game/${gameId}${section ? `/${section}` : ""}` : page === "home" ? "#/" : `#/${page}`;

export function useHashRoute() {
  const [route, setRoute] = useState(() => parse(window.location.hash));
  // Did we get here by clicking inside the app? Then Back can use the browser history.
  const [inAppSteps, setInAppSteps] = useState(0);

  useEffect(() => {
    const onChange = () => setRoute(parse(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  const go = useCallback((page, gameId = null, section = null) => {
    const next = toHash(page, gameId, section);
    if (window.location.hash !== next) {
      window.location.hash = next; // fires hashchange, which updates route
      setInAppSteps(n => n + 1);
    }
  }, []);

  // Back to where the user came from; if they opened a shared link directly, go to Find
  const back = useCallback(() => {
    if (inAppSteps > 0) {
      setInAppSteps(n => n - 1);
      window.history.back();
    } else {
      go("find");
    }
  }, [inAppSteps, go]);

  return { route, go, back };
}
