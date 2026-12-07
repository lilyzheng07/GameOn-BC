import { useState } from "react";
import { useGames } from "../../store/GameContext";
import {
  canCheckIn, formatDeadline, gameStatus, isConfirmed, isFull, isLateDrop, isOpen, playersNeeded, spotsLeft,
} from "../../store/gameUtils";
import { downloadIcs } from "../../store/calendar";
import { SlotPips } from "../common/Badges";

// The decision panel: is this game happening, and what can I do about it?
export default function JoinPanel({ game, onNavigate }) {
  const {
    currentUser, users, sports, locations, auth,
    joinGame, leaveGame, joinWaitlist, leaveWaitlist, cancelGame, checkIn, notify, now,
  } = useGames();
  // Leaving less than 2 hours before the start: ask for an optional reason first
  const [leaving, setLeaving] = useState(false);
  const [reason, setReason] = useState(null);
  const me = currentUser.id;
  const hosting = game.hostId === me;
  const going = game.playerIds.includes(me);
  const checkedIn = (game.checkedInIds ?? []).includes(me);
  const checkInOpen = (going || hosting) && canCheckIn(game, now);
  const waitPos = game.waitlistIds.indexOf(me) + 1;
  const status = gameStatus(game);
  const deadline = formatDeadline(game);

  const open = isOpen(game);

  let explanation;
  if (status.key === "cancelled") {
    explanation = `This game didn't reach its minimum of ${game.minPlayers} by ${deadline}, so it was cancelled automatically. Try another game or host one at a time that suits you.`;
  } else if (status.key === "started" || status.key === "ended") {
    explanation = "This game has already started, so joining and leaving are closed.";
  } else if (isFull(game)) {
    explanation = "This game is full. Join the waitlist: if a spot opens, it's yours automatically, and the game chat says so.";
  } else if (isConfirmed(game)) {
    explanation = `Confirmed: it has reached its minimum of ${game.minPlayers}. Any changes show here and in the game chat.`;
  } else {
    explanation = `Needs ${playersNeeded(game)} more by ${deadline}. If not, it's cancelled automatically and shows as Cancelled here, so nobody walks to an empty court.`;
  }

  const handleJoin = () => {
    joinGame(game.id);
    const stillNeeded = playersNeeded(game) - 1;
    notify(stillNeeded > 0
      ? `You're in! It needs ${stillNeeded} more to go ahead. My games and the game chat keep you posted.`
      : "You're in! The game is confirmed. Add it to your calendar for a reminder 1 hour before.");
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

  const leave = why => {
    leaveGame(game.id, why);
    setLeaving(false);
    setReason(null);
    notify(game.waitlistIds.length > 0
      ? "Spot released and passed to the next person on the waitlist."
      : isLateDrop(game, now)
        ? "Spot released. The game chat has been told, no awkward messages needed."
        : "Spot released. The sign-up sheet shows it straight away, no awkward messages needed.");
  };
  const handleLeave = () => (isLateDrop(game, now) ? setLeaving(true) : leave(null));

  const handleCheckIn = () => {
    checkIn(game.id);
    notify("Checked in. Have a good game!");
  };

  const checkInButton = checkInOpen && (checkedIn ? (
    <button className="btn btn-block btn-done" disabled>✓ Checked in</button>
  ) : (
    <button className="btn btn-block btn-primary" onClick={handleCheckIn}>I'm here: check in</button>
  ));

  const REASONS = ["Sick", "Class or work", "Running too late", "Something came up"];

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

      {leaving ? (
        <div className="leave-reason">
          <p>
            It's less than 2 hours to the start, so this shows on your profile as a late drop-out.
            Tell the group why? (optional)
          </p>
          <div className="chips">
            {REASONS.map(r => (
              <button key={r} className="chip" aria-pressed={reason === r} onClick={() => setReason(reason === r ? null : r)}>{r}</button>
            ))}
          </div>
          <button className="btn btn-block btn-primary" onClick={() => leave(reason)}>Leave game</button>
          <button className="btn btn-block btn-ghost" onClick={() => { setLeaving(false); setReason(null); }}>Stay in</button>
        </div>
      ) : !open ? (
        status.key === "cancelled" ? (
          <button className="btn btn-block btn-primary" onClick={() => onNavigate("find")}>Find another game</button>
        ) : checkInButton || (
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
          {checkInButton || <button className="btn btn-block btn-done" disabled>You're hosting</button>}
          <button
            className="btn btn-block btn-ghost danger"
            onClick={() => { cancelGame(game.id); notify("Game cancelled. It's gone from everyone's list."); onNavigate("find"); }}
          >
            Cancel game
          </button>
        </>
      ) : going ? (
        <>
          {checkInButton || <button className="btn btn-block btn-done" disabled>✓ You're going</button>}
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
        <button className="btn btn-block btn-primary" onClick={() => { joinWaitlist(game.id); notify("You're on the waitlist. If a spot opens, it's yours automatically."); }}>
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
