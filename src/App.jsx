import { useEffect } from "react";
import { GameProvider } from "./store/GameContext";
import { useHashRoute } from "./store/useHashRoute";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import Toast from "./components/common/Toast";
import Home from "./components/home/Home";
import FindGames from "./components/find/FindGames";
import GameDetail from "./components/detail/GameDetail";
import HostGame from "./components/host/HostGame";
import MyGames from "./components/mine/MyGames";

export default function App() {
  // The URL decides which screen shows (see useHashRoute.js)
  const { route, go, back } = useHashRoute();

  const navigate = page => go(page);
  const openGame = gameId => go("detail", gameId);

  // Braces matter: an effect must not return scrollTo's result (React would treat it as cleanup)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  return (
    <GameProvider>
      <Header page={route.page} onNavigate={navigate} />

      {route.page === "home" && <Home onOpenGame={openGame} onNavigate={navigate} />}
      {route.page === "find" && <FindGames onOpenGame={openGame} onNavigate={navigate} />}
      {route.page === "detail" && (
        <GameDetail gameId={route.gameId} onBack={back} onNavigate={navigate} />
      )}
      {route.page === "host" && <HostGame onOpenGame={openGame} onNavigate={navigate} />}
      {route.page === "mine" && <MyGames onOpenGame={openGame} onNavigate={navigate} />}

      <Footer onNavigate={navigate} />
      <Toast />
    </GameProvider>
  );
}
