import { useGames } from "../../store/GameContext";
import { countdown, formatDay, formatTime, gameEnd, gameStatus } from "../../store/gameUtils";
import Avatar from "../common/Avatar";
import { NewcomerTag, VibeTag } from "../common/Badges";
import JoinPanel from "./JoinPanel";
import PlayerList from "./PlayerList";

export default function GameDetail({ gameId, onBack, onNavigate }) {
  const { games, sports, vibes, locations, users } = useGames();
  const game = games.find(g => g.id === gameId);

  // The game may have been removed, or the link may be wrong
  if (!game) {
    return (
      <main className="page">
        <div className="empty">
          <h2>This game is no longer available</h2>
          <p>The host may have cancelled it. Have a look at what else is on this week.</p>
          <button className="btn btn-primary" onClick={() => onNavigate("find")}>See all games</button>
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
      <button className="back" onClick={onBack}>Back</button>

      <section className="detail-head">
        <p className="detail-sport">
          {sport.name}
          <VibeTag vibe={vibe} />
          {game.newcomersWelcome && <NewcomerTag />}
        </p>
        <h1>{game.title}</h1>
        {when && status.key !== "cancelled" && <p className="detail-soon">Starts {when}</p>}

        <dl className="facts">
          <div>
            <dt>When</dt>
            <dd>
              {formatDay(game.startsAt)}, {formatTime(game.startsAt)} to {formatTime(gameEnd(game))}
            </dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd>{place.name}, {place.spot}<span className="fact-sub">{place.area}</span></dd>
          </div>
          <div>
            <dt>Host</dt>
            <dd className="fact-host">
              <Avatar name={host.name} size={26} />
              {host.name}
            </dd>
          </div>
        </dl>
      </section>

      <div className="detail-layout">
        <div className="detail-main">
          <section className="sheet note">
            <h2>What to expect</h2>
            <blockquote>{game.vibeNote}</blockquote>
            <p className="muted small">
              {vibe.label} means: {vibe.description}
            </p>
          </section>

          <PlayerList game={game} />
        </div>

        <JoinPanel game={game} onNavigate={onNavigate} />
      </div>
    </main>
  );
}
