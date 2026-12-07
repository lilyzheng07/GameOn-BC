import { useGames } from "../../store/GameContext";
import {
  formatDeadline, gameStatus, isConfirmed, isFull, isOpen, playersNeeded, spotsLeft,
} from "../../store/gameUtils";
import { downloadIcs } from "../../store/calendar";
import { SlotPips } from "../common/Badges";

// The decision panel: is this game happening, and what can I do about it?
export default function JoinPanel({ game, onNavigate }) {
  const {
    currentUser, users, sports, locations, auth,
    joinGame, leaveGame, joinWaitlist, leaveWaitlist, cancelGame, notify,
  } = useGames();
  const me = currentUser.id;
  const hosting = game.hostId === me;
  const going = game.playerIds.includes(me);
  const waitPos = game.waitlistIds.indexOf(me) + 1;
  const status = gameStatus(game);
  const deadline = formatDeadline(game);

  const open = isOpen(game);

  let explanation;
  if (status.key === "cancelled") {
    explanation = `This game didn't reach its minimum of ${game.minPlayers} by ${deadline}, so it was cancelled automatically and everyone was told. Try another game or host one at a time that suits you.`;
  } else if (status.key === "started" || status.key === "ended") {
    explanation = "This game has already started, so joining and leaving are closed.";
  } else if (isFull(game)) {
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

  // Every game has its own URL (#/game/<id>), so this link opens it directly
  const copyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      notify("Link copied. Send it to a friend so they can join too.");
    } catch {
      notify(`Copy this link: ${url}`);
    }
  };

  const handleLeave = () => {
    leaveGame(game.id);
    notify(game.waitlistIds.length > 0
      ? "Spot released and passed to the next person on the waitlist."
      : "Spot released. The group has been told, no awkward messages needed.");
  };

  return (
    <aside className="join-panel stripes-deep">
      {/* Like the Rec screen's FACILITY HOURS: the key word in light gold */}
      <h2 className="join-title">Player <span>spots</span></h2>
      <div className="join-count">
        <strong>{game.playerIds.length}</strong>
        <span>of {game.maxPlayers} taken</span>
      </div>
      <SlotPips game={game} size="large" />
      {game.minPlayers < game.maxPlayers && (
        <p className="pips-caption">Goes ahead with {game.minPlayers} players (the gold line)</p>
      )}

      <p className="join-explain">{explanation}</p>

      {!open ? (
        status.key === "cancelled" ? (
          <button className="btn btn-block btn-primary" onClick={() => onNavigate("find")}>Find another game</button>
        ) : (
          <button className="btn btn-block btn-done" disabled>
            {going || hosting ? "✓ You're playing" : "Joining is closed"}
          </button>
        )
      ) : !auth.signedIn ? (
        <button className="btn btn-block btn-primary" onClick={auth.openSignIn}>
          Sign in with your BC email to join
        </button>
      ) : hosting ? (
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

      <div className="join-extras">
        {(going || hosting) && status.key !== "cancelled" && status.key !== "ended" && (
          <button
            className="btn btn-ghost btn-small"
            onClick={() => {
              downloadIcs(game, { sport: sports[game.sportId], place: locations[game.locationId], host: users[game.hostId] });
              notify("Calendar file downloaded. Open it to add the game with a 1-hour reminder.");
            }}
          >
            Add to calendar
          </button>
        )}
        <button className="btn btn-ghost btn-small" onClick={copyLink}>Copy link</button>
      </div>

      <p className="join-foot">Free for BC students. Bring your BC ID to the Rec Center.</p>
    </aside>
  );
}
