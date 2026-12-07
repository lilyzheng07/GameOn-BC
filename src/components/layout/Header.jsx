import { useGames } from "../../store/GameContext";
import Avatar from "../common/Avatar";
import lockup from "../../assets/gameon-bc-lockup.png";

// Simple line icons (inline SVG, so they look the same on every device, unlike emoji)
const icons = {
  home: <path d="M4 11l8-7 8 7M6 9.5V20h4.5v-5.5h3V20H18V9.5" />,
  find: <path d="M10.5 18a7.5 7.5 0 1 1 5.3-2.2L21 21" />,
  host: <path d="M12 5v14M5 12h14" />,
  mine: <path d="M4 7h16v13H4zM4 11h16M9 4v5M15 4v5" />,
};

const TABS = [
  { page: "home", label: "Home" },
  { page: "find", label: "Find games" },
  { page: "host", label: "Host a game" },
  { page: "mine", label: "My games" },
];

export default function Header({ page, onNavigate }) {
  // `now` is the store's clock, which ticks every 30 seconds
  const { currentUser, games, now, auth, openPlayer } = useGames();
  const me = currentUser.id;
  const myCount = games.filter(
    g => g.startsAt > now && (g.hostId === me || g.playerIds.includes(me) || g.waitlistIds.includes(me))
  ).length;

  // Details belongs to the Find tab, History to My games
  const active = page === "detail" ? "find" : page === "history" ? "mine" : page;

  return (
    <header className="header stripes">
      <div className="header-inner">
        {/* Logo plus a small subtitle, like CAMPUS RECREATION / FACILITY HOURS on the Rec screen.
            The logo uses BC's monogram: a pitch concept, not for public release. */}
        <button className="brand" onClick={() => onNavigate("home")} aria-label="GameOn home">
          <img className="brand-logo" src={lockup} alt="" />
          <span className="brand-sub">Pickup games at the Rec</span>
        </button>

        <nav className="tabs" aria-label="Main">
          {TABS.map(tab => (
            <button
              key={tab.page}
              className="tab"
              aria-current={active === tab.page ? "page" : undefined}
              onClick={() => onNavigate(tab.page)}
            >
              <svg className="tab-icon" viewBox="0 0 24 24" aria-hidden="true">{icons[tab.page]}</svg>
              <span>{tab.label}</span>
              {tab.page === "mine" && myCount > 0 && <span className="tab-count">{myCount}</span>}
            </button>
          ))}
        </nav>

        {/* Signed out: Sign in. Otherwise your name opens your player pop-up
            (offline, you're the sample player Sam) */}
        {auth.online && !auth.signedIn ? (
          <button className="sign-in-button" onClick={auth.openSignIn}>Sign in</button>
        ) : (
          <button className="user-chip user-chip-button" onClick={() => openPlayer(currentUser.id)} aria-label={`Your profile: ${currentUser.name}`}>
            <Avatar name={currentUser.name} size={30} />
            <span className="user-name">{currentUser.name}</span>
          </button>
        )}
      </div>
    </header>
  );
}
