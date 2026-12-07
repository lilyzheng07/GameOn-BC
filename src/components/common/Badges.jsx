import { gameStatus } from "../../store/gameUtils";

export function VibeTag({ vibe }) {
  return <span className={`tagpill vibe-${vibe.id}`}>{vibe.label}</span>;
}

// Status as a dot + words in a flat pill, tinted by state
export function StatusBadge({ game }) {
  const status = gameStatus(game);
  return <span className={`status pill status-${status.key}`}>{status.label}</span>;
}

export function NewcomerTag() {
  return <span className="tagpill tag-newcomer">Newcomers welcome</span>;
}

// One dot per spot, like names on a sign-up sheet. On the large version a
// thin line after the minimum-th dot marks where the game goes ahead (with a
// caption beside it in the Join panel). The small list version stays even:
// its status pill already says how many more are needed.
export function SlotPips({ game, size = "small" }) {
  const status = gameStatus(game);
  const markMin = size === "large" && game.minPlayers < game.maxPlayers;
  const pips = Array.from({ length: game.maxPlayers }, (_, i) => (
    <span
      key={i}
      className={`pip ${i < game.playerIds.length ? "filled" : ""} ${markMin && i === game.minPlayers - 1 ? "min" : ""}`}
    />
  ));
  return (
    <span
      className={`pips pips-${size} pips-${status.key} ${game.maxPlayers > 10 ? "pips-many" : ""}`}
      role="img"
      aria-label={`${game.playerIds.length} of ${game.maxPlayers} spots taken, ${game.minPlayers} needed to play`}
    >
      {pips}
    </span>
  );
}
