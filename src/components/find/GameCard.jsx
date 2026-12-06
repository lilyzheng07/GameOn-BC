import { useGames } from "../../store/GameContext";
import { countdown, formatWhen, startsSoon } from "../../store/gameUtils";
import { AvatarStack } from "../common/Avatar";
import { CapacityBar, NewcomerTag, StatusBadge, VibeTag } from "../common/Badges";

export default function GameCard({ game, onOpen }) {
  const { sports, vibes, locations, users, currentUser } = useGames();
  const sport = sports[game.sportId];
  const place = locations[game.locationId];
  const hosting = game.hostId === currentUser.id;
  const going = game.playerIds.includes(currentUser.id);
  const waiting = game.waitlistIds.includes(currentUser.id);
  const soon = startsSoon(game) && countdown(game.startsAt);

  return (
    <article
      className={`game-card ${going ? "is-going" : ""}`}
      onClick={() => onOpen(game.id)}
      onKeyDown={e => e.key === "Enter" && onOpen(game.id)}
      tabIndex={0}
      role="button"
      aria-label={`${sport.name}: ${game.title}`}
    >
      <div className="card-top">
        <span className="sport-pill">
          <span className="sport-emoji" aria-hidden="true">{sport.emoji}</span>
          {sport.name}
        </span>
        <VibeTag vibe={vibes[game.vibeId]} />
      </div>

      <h3 className="card-title">{game.title}</h3>

      <p className="card-when">
        {formatWhen(game)}
        {soon && <span className="soon-pill">{soon}</span>}
      </p>
      <p className="card-where">📍 {place.name} · {place.spot}</p>

      <div className="card-players">
        <AvatarStack names={game.playerIds.map(id => users[id].name)} />
        <span className="card-count">
          <strong>{game.playerIds.length}</strong>/{game.maxPlayers} going
        </span>
      </div>
      <CapacityBar game={game} />

      <div className="card-bottom">
        <StatusBadge game={game} />
        {hosting && <span className="mine-tag">★ You're hosting</span>}
        {going && !hosting && <span className="mine-tag">✓ You're going</span>}
        {waiting && <span className="mine-tag">On waitlist</span>}
        {!going && !waiting && game.newcomersWelcome && <NewcomerTag />}
      </div>
    </article>
  );
}
