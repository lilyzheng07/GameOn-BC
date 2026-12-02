import { useGames } from "../../store/GameContext";
import Avatar from "../common/Avatar";

const TABS = [
  { page: "find", label: "Find games", icon: "🔎" },
  { page: "host", label: "Host a game", icon: "＋" },
  { page: "mine", label: "My games", icon: "📅" },
];

export default function Header({ page, onNavigate }) {
  const { currentUser, games } = useGames();
  const myCount = games.filter(
    g => g.playerIds.includes(currentUser.id) || g.waitlistIds.includes(currentUser.id)
  ).length;

  // Details belongs to the Find tab
  const active = page === "detail" ? "find" : page;

  return (
    <header className="header">
      <div className="header-inner">
        <button className="brand" onClick={() => onNavigate("find")}>
          <span className="brand-mark">G</span>
          <span className="brand-name">GameOn <span>@ BC</span></span>
        </button>

        <nav className="tabs" aria-label="Main">
          {TABS.map(tab => (
            <button
              key={tab.page}
              className={`tab ${active === tab.page ? "active" : ""}`}
              onClick={() => onNavigate(tab.page)}
            >
              <span className="tab-icon">{tab.icon}</span>
              <span className="tab-label">{tab.label}</span>
              {tab.page === "mine" && myCount > 0 && <span className="tab-count">{myCount}</span>}
            </button>
          ))}
        </nav>

        <div className="user-chip">
          <Avatar name={currentUser.name} size={32} />
          <span className="user-name">{currentUser.name}</span>
        </div>
      </div>
    </header>
  );
}
