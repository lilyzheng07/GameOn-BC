import { useGames } from "../../store/GameContext";
import { countdown, formatDay, formatTime, gameEnd, gameStatus, isFull, isOpen, startsSoon } from "../../store/gameUtils";
import { NewcomerTag, SlotPips, StatusBadge, VibeTag } from "../common/Badges";

// One game, as a ticket: a dark stub on the left with the start time, the
// details on the right. Stacked in a narrow space (phones, the Host preview),
// one row with the slot dots on a wide board (CSS container query), so the
// same component works in Find games, My games and the Host preview.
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

  // What tapping the card lets you do
  const cta = mine || !isOpen(game) ? "View" : isFull(game) ? "Waitlist" : "Join";

  return (
    <article
      className={`game ${mine ? "is-mine" : ""} game-${status.key}`}
      onClick={() => onOpen(game.id)}
      onKeyDown={e => e.key === "Enter" && onOpen(game.id)}
      tabIndex={0}
      role="button"
      aria-label={`${sport.name}, ${game.title}, ${formatDay(game.startsAt)} at ${formatTime(game.startsAt)}. ${status.label}. ${cta}`}
    >
      {/* The ticket stub */}
      <div className="game-stub">
        {showDay && <span className="stub-day">{formatDay(game.startsAt)}</span>}
        <span className="stub-time">{clock}</span>
        <span className="stub-ampm">{ampm}</span>
        {soon ? <span className="stub-soon">{soon}</span> : <span className="stub-until">to {formatTime(gameEnd(game))}</span>}
      </div>

      <div className="game-body">
        <p className="game-sport">{sport.name}</p>
        <StatusBadge game={game} />
        <h3 className="game-title">{game.title}</h3>
        <p className="game-where">{place.name}, {place.spot}</p>
        <div className="game-tags">
          <VibeTag vibe={vibes[game.vibeId]} />
          {game.newcomersWelcome && <NewcomerTag />}
        </div>
        <div className="game-pips"><SlotPips game={game} /></div>
        <p className="game-count"><strong>{game.playerIds.length}</strong> of {game.maxPlayers}</p>
        {mine && <p className="game-mine">{mine}</p>}
        <span className="game-cta" aria-hidden="true">
          {cta}
          <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
        </span>
      </div>
    </article>
  );
}
