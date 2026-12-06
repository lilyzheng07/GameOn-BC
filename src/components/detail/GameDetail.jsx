import { useGames } from "../../store/GameContext";
import { countdown, formatWhen, gameStatus } from "../../store/gameUtils";
import Avatar from "../common/Avatar";
import { NewcomerTag, VibeTag } from "../common/Badges";
import JoinPanel from "./JoinPanel";
import PlayerList from "./PlayerList";

export default function GameDetail({ gameId, onBack, onNavigate }) {
  const { games, sports, vibes, locations, users } = useGames();
  const game = games.find(g => g.id === gameId);

  // The game may have been cancelled while we were looking at it
  if (!game) {
    return (
      <main className="page">
        <div className="empty">
          <h2>This game is no longer available</h2>
          <button className="btn btn-primary" onClick={onBack}>Back to games</button>
        </div>
      </main>
    );
  }

  const sport = sports[game.sportId];
  const vibe = vibes[game.vibeId];
  const place = locations[game.locationId];
  const host = users[game.hostId];
  const when = countdown(game.startsAt);
  const status = gameStatus(game);

  return (
    <main className="page">
      <button className="back" onClick={onBack}>← All games</button>

      <section className={`detail-hero sport-${game.sportId}`}>
        <span className="detail-emoji" aria-hidden="true">{sport.emoji}</span>
        <div>
          <p className="detail-sport">{sport.name}</p>
          <h1>{game.title}</h1>
          <div className="detail-tags">
            <VibeTag vibe={vibe} />
            {game.newcomersWelcome && <NewcomerTag />}
            {when && status.key !== "cancelled" && <span className="soon-pill">Starts {when}</span>}
          </div>
        </div>
      </section>

      <div className="detail-layout">
        <div className="detail-main">
          <section className="panel facts">
            <div className="fact">
              <span className="fact-icon">🕒</span>
              <div><p className="fact-label">When</p><p>{formatWhen(game)}</p></div>
            </div>
            <div className="fact">
              <span className="fact-icon">📍</span>
              <div><p className="fact-label">Where</p><p>{place.name} · {place.spot}</p><p className="muted small">{place.area}</p></div>
            </div>
            <div className="fact">
              <Avatar name={host.name} size={36} />
              <div><p className="fact-label">Host</p><p>{host.name}</p><p className="muted small">{host.gamesPlayed} games hosted or played</p></div>
            </div>
          </section>

          <section className="panel vibe-panel">
            <div className="panel-head">
              <h2>What to expect</h2>
              <VibeTag vibe={vibe} />
            </div>
            <blockquote>"{game.vibeNote}"</blockquote>
            <p className="muted small">{host.name}, host · {vibe.label} means: {vibe.description}</p>
          </section>

          <PlayerList game={game} />
        </div>

        <JoinPanel game={game} onNavigate={onNavigate} />
      </div>
    </main>
  );
}
