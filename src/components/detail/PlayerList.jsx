import { useGames } from "../../store/GameContext";
import { isFirstTimer, playerLine } from "../../store/gameUtils";
import { reliability } from "../../store/insights";
import Avatar from "../common/Avatar";

// The sign-up sheet: numbered lines in the order people joined, a line drawn
// where the game reaches its minimum, then open lines up to the maximum.
export default function PlayerList({ game }) {
  const { users, currentUser, openPlayer, games, now } = useGames();
  const players = game.playerIds.map(id => users[id]);
  const firstTimers = players.filter(isFirstTimer).length;

  const lines = Array.from({ length: game.maxPlayers }, (_, i) => players[i] ?? null);

  return (
    <section className="sheet signup">
      <div className="sheet-head">
        <h2>Sign-up sheet</h2>
        <p className="muted small">
          {players.length} signed up
          {firstTimers > 0 && `, ${firstTimers} playing for the first time`}
        </p>
      </div>

      <ol className="signup-lines">
        {lines.map((p, i) => (
          <li key={p ? p.id : `open-${i}`} className={p ? "" : "open"}>
            <span className="line-no">{i + 1}</span>
            {p ? (
              <>
                <Avatar name={p.name} size={28} />
                {/* Tap a name to see who they are and how they play */}
                <button className="line-name line-name-button" onClick={() => openPlayer(p.id)}>
                  {p.id === currentUser.id ? `${p.name} (you)` : p.name}
                  <small>{playerLine(p)}</small>
                </button>
                <span className="line-tags">
                  {p.id === game.hostId && <span className="tag tag-host">Host</span>}
                  {isFirstTimer(p) && <span className="tag tag-new">First game</span>}
                  {reliability(games, p.id, now).reliable && <span className="tag tag-reliable">Reliable</span>}
                  {(game.checkedInIds ?? []).includes(p.id) && <span className="tag tag-here">Checked in</span>}
                </span>
              </>
            ) : (
              <span className="line-name">Open</span>
            )}
            {i === game.minPlayers - 1 && game.minPlayers < game.maxPlayers && (
              <span className="min-line">Game goes ahead with {game.minPlayers}</span>
            )}
          </li>
        ))}
      </ol>

      {game.waitlistIds.length > 0 && (
        <div className="waitlist">
          <h3>Waitlist</h3>
          <ol>
            {game.waitlistIds.map(id => (
              <li key={id}>{id === currentUser.id ? "You" : users[id].name}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
