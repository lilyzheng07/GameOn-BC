import { useCallback, useEffect, useState } from "react";

/*
  Tiny router: live screens keep their existing hash URLs, while the
  presentation demo uses real /demo/* paths so it can be opened directly and
  refreshed on a static host.

    #/            -> Home (summary)
    #/find        -> Find games
    #/game/g03    -> Game details for g03
    #/game/g03/chat -> the same, scrolled to its chat
    #/host        -> Host a game
    #/mine        -> My games
    #/history     -> Game history and picks for you

  Hash URLs need no server setup, so they work on any static host.
    /demo/home     -> Home (presentation demo)
    /demo/game/g03 -> Game details in the presentation demo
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

function parseDemo(pathname) {
  const parts = pathname.replace(/^\/demo\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "game" && parts[1]) {
    return { page: "detail", gameId: parts[1], section: parts[2] === "chat" ? "chat" : null };
  }
  if (["host", "mine", "history", "find"].includes(parts[0])) {
    return { page: parts[0], gameId: null };
  }
  return { page: "home", gameId: null };
}

const toHash = (page, gameId, section) =>
  page === "detail" ? `#/game/${gameId}${section ? `/${section}` : ""}` : page === "home" ? "#/" : `#/${page}`;

export function isDemoPath(pathname = window.location.pathname) {
  return pathname === "/demo" || pathname.startsWith("/demo/");
}

export function useHashRoute(isDemo = false) {
  const [route, setRoute] = useState(() => isDemo ? parseDemo(window.location.pathname) : parse(window.location.hash));
  // Did we get here by clicking inside the app? Then Back can use the browser history.
  const [inAppSteps, setInAppSteps] = useState(0);

  useEffect(() => {
    const onChange = () => setRoute(isDemo ? parseDemo(window.location.pathname) : parse(window.location.hash));
    const event = isDemo ? "popstate" : "hashchange";
    window.addEventListener(event, onChange);
    return () => window.removeEventListener(event, onChange);
  }, [isDemo]);

  const go = useCallback((page, gameId = null, section = null) => {
    const next = isDemo
      ? `/demo/${page === "detail" ? `game/${gameId}${section ? `/${section}` : ""}` : page}`
      : toHash(page, gameId, section);
    const current = isDemo ? `${window.location.pathname}${window.location.search}` : window.location.hash;
    if (current !== next) {
      if (isDemo) window.history.pushState({}, "", next);
      else window.location.hash = next; // fires hashchange, which updates route
      setRoute(isDemo ? parseDemo(window.location.pathname) : parse(window.location.hash));
      setInAppSteps(n => n + 1);
    }
  }, [isDemo]);

  // Back to where the user came from; if they opened a shared link directly, go to Find
  const back = useCallback(() => {
    if (inAppSteps > 0) {
      setInAppSteps(n => n - 1);
      window.history.back();
    } else {
      go("find");
    }
  }, [inAppSteps, go]);

  // /demo is a friendly entry point; make its canonical presentation URL
  // explicit so copied links and refreshes always stay inside demo mode.
  useEffect(() => {
    if (!isDemo || window.location.pathname !== "/demo") return;
    window.history.replaceState({}, "", "/demo/home");
  }, [isDemo]);

  return { route, go, back };
}
