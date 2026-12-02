import { gameStatus } from "../../store/gameUtils";

export function VibeTag({ vibe }) {
  return <span className={`vibe-tag vibe-${vibe.id}`}>{vibe.label}</span>;
}

export function StatusBadge({ game }) {
  const status = gameStatus(game);
  return <span className={`status-badge status-${status.key}`}>{status.label}</span>;
}

export function NewcomerTag() {
  return <span className="newcomer-tag">👋 Newcomers welcome</span>;
}

// Players vs capacity, with a tick at the minimum needed for the game to go ahead.
export function CapacityBar({ game }) {
  const pct = n => `${Math.min(100, (n / game.maxPlayers) * 100)}%`;
  const status = gameStatus(game);
  return (
    <div className="capacity" aria-label={`${game.playerIds.length} of ${game.maxPlayers} players`}>
      <div className={`capacity-fill status-${status.key}`} style={{ width: pct(game.playerIds.length) }} />
      {game.minPlayers < game.maxPlayers && (
        <div className="capacity-min" style={{ left: pct(game.minPlayers) }} title={`Minimum ${game.minPlayers}`} />
      )}
    </div>
  );
}
