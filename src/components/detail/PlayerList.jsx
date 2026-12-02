import { useGames } from "../../store/GameContext";
import { isFirstTimer } from "../../store/gameUtils";
import Avatar from "../common/Avatar";

export default function PlayerList({ game }) {
  const { users, currentUser } = useGames();
  const players = game.playerIds.map(id => users[id]);
  const firstTimers = players.filter(isFirstTimer).length;
  const open = game.maxPlayers - players.length;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Who's going</h2>
        <span className="muted">
          {players.length}/{game.maxPlayers}
          {firstTimers > 0 && ` · ${firstTimers} first game${firstTimers === 1 ? "" : "s"}`}
        </span>
      </div>

      <ul className="player-list">
        {players.map(p => (
          <li key={p.id}>
            <Avatar name={p.name} size={38} />
            <div>
              <p className="player-name">
                {p.id === currentUser.id ? `${p.name} (you)` : p.name}
              </p>
              <p className="muted small">{p.year} · {p.home}</p>
            </div>
            <span className="player-tags">
              {p.id === game.hostId && <span className="tag tag-host">Host</span>}
              {isFirstTimer(p) && <span className="tag tag-new">First game</span>}
            </span>
          </li>
        ))}
        {Array.from({ length: Math.max(0, open) }, (_, i) => (
          <li key={`open-${i}`} className="open-spot">
            <span className="open-circle" />
            <p className="muted">Open spot</p>
          </li>
        ))}
      </ul>

      {game.waitlistIds.length > 0 && (
        <p className="muted small waitlist-note">
          Waitlist: {game.waitlistIds.map(id => (id === currentUser.id ? "You" : users[id].name)).join(", ")}
        </p>
      )}
    </section>
  );
}
