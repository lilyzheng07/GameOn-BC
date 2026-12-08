import { useEffect } from "react";
import { GameProvider, useGames } from "./store/GameContext";
import { isDemoPath, useHashRoute } from "./store/useHashRoute";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import Toast from "./components/common/Toast";
import Home from "./components/home/Home";
import FindGames from "./components/find/FindGames";
import GameDetail from "./components/detail/GameDetail";
import HostGame from "./components/host/HostGame";
import MyGames from "./components/mine/MyGames";
import History from "./components/history/History";
import SignInSheet from "./components/auth/SignInSheet";
import PlayerSheet from "./components/players/PlayerSheet";

export default function App() {
  // Select demo mode from the pathname before mounting the provider. This is
  // intentionally above GameProvider so auth, database loading, and realtime
  // subscriptions never start for a /demo URL.
  const isDemo = isDemoPath();
  const { route, go, back } = useHashRoute(isDemo);

  const navigate = page => go(page);
  const openGame = gameId => go("detail", gameId);
  const openChat = gameId => go("detail", gameId, "chat");

  // Braces matter: an effect must not return scrollTo's result (React would treat it as cleanup)
  // (Opening a game's chat scrolls to the chat instead: GameChat does that)
  useEffect(() => {
    if (!route.section) window.scrollTo(0, 0);
  }, [route]);

  return (
    <GameProvider mode={isDemo ? "demo" : "live"}>
      <Header page={route.page} onNavigate={navigate} />

      <Screens route={route} openGame={openGame} openChat={openChat} navigate={navigate} back={back} />

      <Footer onNavigate={navigate} />
      <Toast />
      <SignInSheet />
      <PlayerSheet onNavigate={navigate} onOpenGame={openGame} />
    </GameProvider>
  );
}

// Online, the games come from the database: wait for the first load
// rather than flashing "no games" empty states
function Screens({ route, openGame, openChat, navigate, back }) {
  const { loadState, reload } = useGames();

  if (loadState === "loading") {
    return <main className="page"><p className="muted load-note">Loading games…</p></main>;
  }
  if (loadState === "error") {
    return (
      <main className="page">
        <div className="empty">
          <h2>Can't reach the games</h2>
          <p>GameOn couldn't connect to its database. Check your connection and try again.</p>
          <button className="btn btn-primary" onClick={reload}>Try again</button>
        </div>
      </main>
    );
  }

  return (
    <>
      {route.page === "home" && <Home onOpenGame={openGame} onOpenChat={openChat} onNavigate={navigate} />}
      {route.page === "find" && <FindGames onOpenGame={openGame} onNavigate={navigate} />}
      {route.page === "detail" && (
        <GameDetail gameId={route.gameId} section={route.section} onBack={back} onNavigate={navigate} />
      )}
      {route.page === "host" && <HostGame onOpenGame={openGame} onNavigate={navigate} />}
      {route.page === "mine" && <MyGames onOpenGame={openGame} onNavigate={navigate} />}
      {route.page === "history" && <History onOpenGame={openGame} onNavigate={navigate} />}
    </>
  );
}
