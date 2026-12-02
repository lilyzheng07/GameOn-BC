import { useEffect, useState } from "react";
import { GameProvider } from "./store/GameContext";
import Header from "./components/layout/Header";
import Toast from "./components/common/Toast";
import FindGames from "./components/find/FindGames";
import GameDetail from "./components/detail/GameDetail";
import HostGame from "./components/host/HostGame";
import MyGames from "./components/mine/MyGames";

// Simple view state instead of a router: 4 screens don't need one.
export default function App() {
  const [view, setView] = useState({ page: "find", gameId: null });
  const [lastTab, setLastTab] = useState("find");

  const navigate = page => {
    setView({ page, gameId: null });
    setLastTab(page);
  };
  const openGame = gameId => setView({ page: "detail", gameId });

  // Braces matter: an effect must not return scrollTo's result (React would treat it as cleanup)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  return (
    <GameProvider>
      <Header page={view.page} onNavigate={navigate} />

      {view.page === "find" && <FindGames onOpenGame={openGame} onNavigate={navigate} />}
      {view.page === "detail" && (
        <GameDetail gameId={view.gameId} onBack={() => navigate(lastTab)} onNavigate={navigate} />
      )}
      {view.page === "host" && <HostGame onOpenGame={openGame} onNavigate={navigate} />}
      {view.page === "mine" && <MyGames onOpenGame={openGame} onNavigate={navigate} />}

      <Toast />
    </GameProvider>
  );
}
