import { useGames } from "../../store/GameContext";
import { countdown, formatDay, formatTime, gameEnd, gameStatus, startsSoon } from "../../store/gameUtils";
import { NewcomerTag, SlotPips, StatusBadge, VibeTag } from "../common/Badges";

// One line on the board. It lays itself out as a row when there's room and
// stacks when it's narrow (CSS container query), so the same component works
// in Find games, My games and the Host preview.
export default function GameCard({ game, onOpen, showDay = true }) {
  const { sports, vibes, locations, currentUser } = useGames();
  const sport = sports[game.sportId];
  const place = locations[game.locationId];
  const hosting = game.hostId === currentUser.id;
  const going = game.playerIds.includes(currentUser.id);
  const waiting = game.waitlistIds.includes(currentUser.id);
  const soon = startsSoon(game) && countdown(game.startsAt);
  const [clock, ampm] = formatTime(game.startsAt).split(" ");
  const status = gameStatus(game);

  let mine = null;
  if (hosting) mine = "You're hosting";
  else if (going) mine = "You're going";
  else if (waiting) mine = `Waitlist #${game.waitlistIds.indexOf(currentUser.id) + 1}`;

  return (
    <article
      className={`game ${mine ? "is-mine" : ""} game-${status.key}`}
      onClick={() => onOpen(game.id)}
      onKeyDown={e => e.key === "Enter" && onOpen(game.id)}
      tabIndex={0}
      role="button"
      aria-label={`${sport.name}, ${game.title}, ${formatDay(game.startsAt)} at ${formatTime(game.startsAt)}`}
    >
      <div className="game-time">
        {showDay && <span className="game-day">{formatDay(game.startsAt)}</span>}
        <span className="game-clock">{clock}<small>{ampm}</small></span>
        <span className="game-until">
          {soon ? <strong>Starts {soon}</strong> : `until ${formatTime(gameEnd(game))}`}
        </span>
      </div>

      <div className="game-main">
        <p className="game-sport">
          {sport.name}
          <VibeTag vibe={vibes[game.vibeId]} />
        </p>
        <h3 className="game-title">{game.title}</h3>
        <p className="game-where">{place.name}, {place.spot}</p>
      </div>

      <div className="game-slots">
        <SlotPips game={game} />
        <p className="game-count">
          <strong>{game.playerIds.length}</strong> of {game.maxPlayers}
          <StatusBadge game={game} />
        </p>
        <p className="game-flags">
          {mine && <span className="tag-mine">{mine}</span>}
          {!mine && game.newcomersWelcome && <NewcomerTag />}
        </p>
      </div>
    </article>
  );
}
