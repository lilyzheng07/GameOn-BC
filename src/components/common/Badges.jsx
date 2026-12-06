import { gameStatus } from "../../store/gameUtils";

export function VibeTag({ vibe }) {
  return <span className={`vibe vibe-${vibe.id}`}>{vibe.label}</span>;
}

// Status as a coloured dot + words, not a filled pill: easier to scan in a list
export function StatusBadge({ game }) {
  const status = gameStatus(game);
  return <span className={`status status-${status.key}`}>{status.label}</span>;
}

export function NewcomerTag() {
  return <span className="tag-newcomer">Newcomers welcome</span>;
}

// One dot per spot, like names on a sign-up sheet. A gap marks the minimum:
// every dot before it must be filled for the game to go ahead.
export function SlotPips({ game, size = "small" }) {
  const status = gameStatus(game);
  const pips = Array.from({ length: game.maxPlayers }, (_, i) => (
    <span
      key={i}
      className={`pip ${i < game.playerIds.length ? "filled" : ""} ${i === game.minPlayers - 1 && game.minPlayers < game.maxPlayers ? "min" : ""}`}
    />
  ));
  return (
    <span
      className={`pips pips-${size} pips-${status.key}`}
      role="img"
      aria-label={`${game.playerIds.length} of ${game.maxPlayers} spots taken, ${game.minPlayers} needed to play`}
    >
      {pips}
    </span>
  );
}
