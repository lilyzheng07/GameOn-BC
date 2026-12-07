import { useState } from "react";
import { useGames } from "../../store/GameContext";
import { formatDeadline, gameStatus, playersNeeded } from "../../store/gameUtils";
import GameCard from "../find/GameCard";

function updateFor(game, currentUser) {
  const status = gameStatus(game);
  const hosting = game.hostId === currentUser.id;
  if (status.key === "cancelled") return `${game.title} was cancelled: it didn't reach ${game.minPlayers} players.`;
  const waitPosition = game.waitlistIds.indexOf(currentUser.id) + 1;
  const promoted = (game.messages ?? []).some(m => m.kind === "system" && m.userId === currentUser.id && m.body.includes("got a spot"));
  if (promoted && game.playerIds.includes(currentUser.id) && !hosting) {
    return `You got a spot in ${game.title} from the waitlist.`;
  }

  if (hosting) {
    return status.key === "on"
      ? `${game.title} is confirmed — you're hosting.`
      : `${game.title} still needs ${playersNeeded(game)} more by ${formatDeadline(game)}.`;
  }

  if (waitPosition > 0) {
    return `You're #${waitPosition} on the waitlist for ${game.title}.`;
  }

  if (status.key === "on") return `${game.title} is confirmed.`;
  if (status.key === "full") return `${game.title} is full, and you're in.`;
  return `${game.title} still needs ${playersNeeded(game)} more by ${formatDeadline(game)}.`;
}

function Section({ title, games, emptyMessage, onOpenGame }) {
  return (
    <section className="mine-section" aria-labelledby={`mine-${title.toLowerCase()}`}>
      <div className="mine-section-heading">
        <h2 id={`mine-${title.toLowerCase()}`}>{title}</h2>
        <span className="muted small">{games.length}</span>
      </div>
      {games.length > 0 ? (
        <div className="card-grid">
          {games.map(game => <GameCard key={game.id} game={game} onOpen={onOpenGame} />)}
        </div>
      ) : (
        <div className="mine-empty">
          <p className="muted">{emptyMessage}</p>
        </div>
      )}
    </section>
  );
}

export default function MyGames({ onOpenGame, onNavigate }) {
  const { games, currentUser } = useGames();
  const [now] = useState(() => Date.now());
  const upcoming = games.filter(game => game.startsAt > now);
  const associated = upcoming.filter(game => (
    game.hostId === currentUser.id ||
    game.playerIds.includes(currentUser.id) ||
    game.waitlistIds.includes(currentUser.id)
  )).sort((a, b) => a.startsAt - b.startsAt);

  const hosting = associated.filter(game => game.hostId === currentUser.id);
  const going = associated.filter(game => (
    game.hostId !== currentUser.id && game.playerIds.includes(currentUser.id)
  ));
  const waitlisted = associated.filter(game => (
    game.hostId !== currentUser.id &&
    !game.playerIds.includes(currentUser.id) &&
    game.waitlistIds.includes(currentUser.id)
  ));

  if (associated.length === 0) {
    return (
      <main className="page">
        <section className="mine-heading">
          <p className="hero-kicker">Your plans</p>
          <h1>My games</h1>
          <p className="muted">Keep track of games you join, waitlists you are on, and games you host.</p>
        <button className="link-button history-link" onClick={() => onNavigate("history")}>See your history and picks</button>
        </section>
        <div className="empty">
          <p className="empty-emoji">📅</p>
          <h2>No games yet</h2>
          <p>Find a game to join or host one for other BC students.</p>
          <button className="btn btn-primary" onClick={() => onNavigate("find")}>Find a game</button>
        </div>
      </main>
    );
  }

  return (
    <main className="page mine-page">
      <section className="mine-heading">
        <p className="hero-kicker">Your plans</p>
        <h1>My games</h1>
        <p className="muted">Keep track of games you join, waitlists you are on, and games you host.</p>
        <button className="link-button history-link" onClick={() => onNavigate("history")}>See your history and picks</button>
      </section>

      <section className="updates-panel panel" aria-labelledby="updates-heading">
        <div className="mine-section-heading">
          <h2 id="updates-heading">Updates</h2>
          <span className="muted small">{associated.length} game{associated.length === 1 ? "" : "s"}</span>
        </div>
        <ul className="updates-list">
          {associated.map(game => (
            <li key={game.id}>
              <span className="update-dot" aria-hidden="true">✓</span>
              <span>{updateFor(game, currentUser)}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mine-sections">
        <Section title="Going" games={going} emptyMessage="Games you join will appear here." onOpenGame={onOpenGame} />
        <Section title="Waitlisted" games={waitlisted} emptyMessage="You are not on any waitlists." onOpenGame={onOpenGame} />
        <Section title="Hosting" games={hosting} emptyMessage="Games you host will appear here." onOpenGame={onOpenGame} />
      </div>
    </main>
  );
}
