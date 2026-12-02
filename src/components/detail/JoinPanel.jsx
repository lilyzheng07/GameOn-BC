import { useGames } from "../../store/GameContext";
import {
  confirmDeadline, formatDay, formatTime, gameStatus, isConfirmed, isFull, playersNeeded, spotsLeft,
} from "../../store/gameUtils";
import { CapacityBar, StatusBadge } from "../common/Badges";

// The decision panel: is this game happening, and what can I do about it?
export default function JoinPanel({ game, onNavigate }) {
  const { currentUser, joinGame, leaveGame, joinWaitlist, leaveWaitlist, cancelGame, notify } = useGames();
  const me = currentUser.id;
  const hosting = game.hostId === me;
  const going = game.playerIds.includes(me);
  const waitPos = game.waitlistIds.indexOf(me) + 1;
  const status = gameStatus(game);
  const deadline = `${formatDay(confirmDeadline(game))} ${formatTime(confirmDeadline(game))}`;

  let explanation;
  if (isFull(game)) {
    explanation = "This game is full. Join the waitlist and you'll get the next free spot automatically.";
  } else if (isConfirmed(game)) {
    explanation = `Confirmed: it has reached its minimum of ${game.minPlayers}. You'll be told straight away if anything changes.`;
  } else {
    explanation = `Needs ${playersNeeded(game)} more by ${deadline}. If not, it's cancelled automatically and everyone is told, so nobody walks to an empty court.`;
  }

  const handleJoin = () => {
    joinGame(game.id);
    const stillNeeded = playersNeeded(game) - 1;
    notify(stillNeeded > 0
      ? `You're in! It needs ${stillNeeded} more to go ahead. We'll let you know either way.`
      : "You're in! The game is confirmed. Reminder 1 hour before.");
  };

  const handleLeave = () => {
    leaveGame(game.id);
    notify(game.waitlistIds.length > 0
      ? "Spot released and passed to the next person on the waitlist."
      : "Spot released. The group has been told, no awkward messages needed.");
  };

  return (
    <aside className="join-panel">
      <div className="join-status">
        <StatusBadge game={game} />
        <span className="muted">{status.detail}</span>
      </div>

      <div className="join-count">
        <strong>{game.playerIds.length}</strong>
        <span>/ {game.maxPlayers} players</span>
      </div>
      <CapacityBar game={game} />
      <p className="muted small">Minimum to go ahead: {game.minPlayers}</p>

      <p className="join-explain">{explanation}</p>

      {hosting ? (
        <>
          <button className="btn btn-block btn-done" disabled>You're hosting</button>
          <button
            className="btn btn-block btn-ghost danger"
            onClick={() => { cancelGame(game.id); notify("Game cancelled. Everyone who joined has been told."); onNavigate("find"); }}
          >
            Cancel game
          </button>
        </>
      ) : going ? (
        <>
          <button className="btn btn-block btn-done" disabled>✓ You're going</button>
          <button className="btn btn-block btn-ghost" onClick={handleLeave}>Can't make it</button>
        </>
      ) : waitPos > 0 ? (
        <>
          <button className="btn btn-block btn-done" disabled>#{waitPos} on the waitlist</button>
          <button className="btn btn-block btn-ghost" onClick={() => { leaveWaitlist(game.id); notify("Removed from the waitlist."); }}>
            Leave waitlist
          </button>
        </>
      ) : isFull(game) ? (
        <button className="btn btn-block btn-primary" onClick={() => { joinWaitlist(game.id); notify("You're on the waitlist. We'll add you if a spot opens."); }}>
          Join waitlist
        </button>
      ) : (
        <button className="btn btn-block btn-primary" onClick={handleJoin}>
          I'm in · {spotsLeft(game)} spot{spotsLeft(game) === 1 ? "" : "s"} left
        </button>
      )}

      <p className="muted small center">Free for BC students. Bring your BC ID to the Rec Center.</p>
    </aside>
  );
}
