import { useGames } from "../../store/GameContext";
import { confirmDeadline, formatDeadline, formatTime, gameEnd, gameStatus } from "../../store/gameUtils";

// "1h 20m", "45m", "2d 3h": the Rec screen's "CLOSES IN 6h 06m"
function duration(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(mins / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h === 0) return `${mins}m`;
  return `${h}h ${String(mins % 60).padStart(2, "0")}m`;
}

const clamp = n => Math.min(1, Math.max(0, n));
const DAY = 24 * 60 * 60 * 1000;

// Time left before the game, shown inside the status card, with a bar that
// fills over the last 24 hours.
// `now` comes from the store, which ticks every 30 seconds.
export default function Countdown({ game }) {
  const { now } = useGames();
  const status = gameStatus(game, now);
  const end = gameEnd(game);

  let label, value, fill, left, right;
  if (status.key === "cancelled") {
    label = "Cancelled at";
    value = formatTime(confirmDeadline(game));
    fill = 1;
    left = `Needed ${game.minPlayers} players`;
    right = "";
  } else if (status.key === "ended") {
    label = "Finished at";
    value = formatTime(end);
    fill = 1;
    left = "";
    right = "";
  } else if (status.key === "started") {
    label = "Ends in";
    value = duration(end - now);
    fill = clamp((now - game.startsAt) / (end - game.startsAt));
    left = `Started ${formatTime(game.startsAt)}`;
    right = formatTime(end);
  } else {
    label = "Starts in";
    value = duration(game.startsAt - now);
    fill = clamp(1 - (game.startsAt - now) / DAY);
    left = status.key === "needs" ? `Sign-ups close ${formatDeadline(game)}` : "Confirmed";
    right = formatTime(game.startsAt);
  }

  return (
    <section className="countdown" aria-label={`${label} ${value}`}>
      <p className="label">{label}</p>
      <p className="countdown-value">{value}</p>
      <div className="track" aria-hidden="true">
        <div className="track-fill" style={{ width: `${Math.round(fill * 100)}%` }} />
      </div>
      <p className="countdown-under">
        <span>{left}</span>
        <span>{right}</span>
      </p>
    </section>
  );
}
