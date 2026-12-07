import { useGames } from "../../store/GameContext";
import { formatDay, formatTime, gameEnd, gameStatus } from "../../store/gameUtils";
import Avatar from "../common/Avatar";
import { NewcomerTag, VibeTag } from "../common/Badges";
import Countdown from "./Countdown";
import GameChat from "./GameChat";
import JoinPanel from "./JoinPanel";
import PlayerList from "./PlayerList";

export default function GameDetail({ gameId, section, onBack, onNavigate }) {
  const { games, sports, vibes, locations, users, openPlayer } = useGames();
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
  const status = gameStatus(game);

  // One plain sentence under the big status word, like the Rec screen's
  // "The Margot Connell Recreation Center is currently open."
  const taken = `${game.playerIds.length} of ${game.maxPlayers} spots taken`;
  const sentence = {
    cancelled: `It didn't reach ${game.minPlayers} players in time, so it was cancelled automatically.`,
    ended: `This game has finished.`,
    started: `Happening now at ${place.name}.`,
    full: `${taken}. Join the waitlist for the next free spot.`,
    on: `${taken}. It's going ahead.`,
    needs: `${taken}. It goes ahead with ${game.minPlayers}.`,
  }[status.key];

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
      </section>

      <div className="detail-layout">
        <div className="detail-main">
          {/* Like the Rec screen's OPEN NOW card, with CLOSES IN tucked inside it */}
          <section className="hero stripes-sand">
            {/* The big word is the status; a pill repeating it would say it twice */}
            <p className="label">Game status</p>
            <p className="hero-word">{status.label}</p>
            <p className="hero-range">{formatTime(game.startsAt)} – {formatTime(gameEnd(game))}</p>
            <p className="hero-say">{sentence}</p>
            <Countdown game={game} />
          </section>

          <section className="detail-facts">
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
                  <button className="fact-host-button" onClick={() => openPlayer(host.id)}>
                    <Avatar name={host.name} size={26} />
                    {host.name}
                  </button>
                </dd>
              </div>
            </dl>
          </section>

          <section className="sheet note">
            <h2>What to expect</h2>
            <blockquote>{game.vibeNote}</blockquote>
            <p className="muted small">
              {vibe.label} means: {vibe.description}
            </p>
          </section>

          <PlayerList game={game} />
          <GameChat game={game} focus={section === "chat"} />
        </div>

        <JoinPanel game={game} onNavigate={onNavigate} />
      </div>
    </main>
  );
}
