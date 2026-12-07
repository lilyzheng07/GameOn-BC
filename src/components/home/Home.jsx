import { useGames } from "../../store/GameContext";
import {
  firstName, formatDay, formatTime, gameEnd, gameStatus, greeting, isCancelled, isToday, startsSoon,
} from "../../store/gameUtils";
import { lastSeen } from "../../store/chatSeen";
import { habits, playedGames, recommend } from "../../store/insights";
import { StatusBadge } from "../common/Badges";
import Countdown from "../detail/Countdown";

// Home: a summary of the week, laid out like the Rec Center's facility-hours
// screen. Your next game is the big status card, the next few games are the
// "Upcoming hours" list, and the dark panel on the right counts the week.
export default function Home({ onOpenGame, onOpenChat, onNavigate }) {
  const { games, currentUser, users, sports, vibes, locations, now } = useGames();
  const me = currentUser.id;

  const upcoming = games
    .filter(g => g.startsAt > now && !isCancelled(g, now))
    .sort((a, b) => a.startsAt - b.startsAt);

  const isMine = g => g.hostId === me || g.playerIds.includes(me) || g.waitlistIds.includes(me);
  const next = upcoming.find(isMine);
  const coming = upcoming.slice(0, 6);

  const needCount = upcoming.filter(g => gameStatus(g, now).key === "needs").length;
  const newcomerCount = upcoming.filter(g => g.newcomersWelcome).length;
  const soonCount = upcoming.filter(g => startsSoon(g, now)).length;

  // Your next game's chat: the latest message, and how many arrived since you last looked
  const chat = next?.messages ?? [];
  const latest = chat[chat.length - 1];
  const seen = next ? lastSeen(next.id) : 0;
  const newCount = chat.filter(m => m.at > seen && m.userId !== me).length;
  const author = m => (m.userId === me ? "You" : users[m.userId]?.name ?? "Player");
  const when = ts => (isToday(ts, now) ? formatTime(ts) : `${formatDay(ts, now)} ${formatTime(ts)}`);

  // No next game: suggest two, from how you play
  const picks = next ? [] : recommend(games, me, now, habits(playedGames(games, me, now), me), { sports, vibes }, 2);

  let role = null;
  if (next) {
    if (next.hostId === me) role = "You're hosting";
    else if (next.playerIds.includes(me)) role = "You're going";
    else role = `Waitlist #${next.waitlistIds.indexOf(me) + 1}`;
  }

  return (
    <main className="page">
      <section className="intro">
        <p className="hello">{greeting(now)}, {firstName(currentUser.name)}</p>
        <h1>This week at the Rec</h1>
      </section>

      {/* Top row: your next game and the week panel, the same height, like the Rec screen */}
      <div className="home-top">
        {next ? (
          <section className="hero stripes-sand">
            <p className="label">Your next game · {role}</p>
            <p className="hero-word">{gameStatus(next, now).label}</p>
            <p className="hero-range">
              {formatDay(next.startsAt, now)} · {formatTime(next.startsAt)} – {formatTime(gameEnd(next))}
            </p>
            <p className="hero-say">
              {next.title} · {sports[next.sportId].name} · {locations[next.locationId].name}, {locations[next.locationId].spot}
            </p>
            <Countdown game={next} />
            {/* The latest from the game's chat: "court changed", "running late", who dropped out */}
            <div className="home-chat">
              <p className="home-mini-title">
                Game chat
                {newCount > 0 && <span className="home-chat-new">{newCount} new</span>}
              </p>
              {latest ? (
                latest.kind === "system" ? (
                  <p className="home-chat-line is-system">{latest.body} <time>{when(latest.at)}</time></p>
                ) : (
                  <p className="home-chat-line">
                    <strong>{author(latest)}:</strong> {latest.body} <time>{when(latest.at)}</time>
                  </p>
                )
              ) : (
                <p className="home-chat-line muted">No messages yet. Say hello to the other players.</p>
              )}
            </div>
            <div className="hero-actions">
              <button className="btn btn-primary" onClick={() => onOpenGame(next.id)}>View game</button>
              <button className="btn btn-ghost" onClick={() => onOpenChat(next.id)}>Open chat</button>
            </div>
          </section>
        ) : (
          <section className="hero stripes-sand">
            <p className="label">Your next game</p>
            <p className="hero-word">None yet</p>
            <p className="hero-say">
              Join a game with a spot open, or host one at a time that suits you. Other students see it straight away.
            </p>
            {picks.length > 0 && (
              <div className="home-picks">
                <p className="home-mini-title">Picked for you</p>
                <ul>
                  {picks.map(({ game, reasons }) => (
                    <li key={game.id}>
                      <button className="home-pick" onClick={() => onOpenGame(game.id)}>
                        <span className="sched-day">{formatDay(game.startsAt, now)}</span>
                        <span className="sched-time">{formatTime(game.startsAt)}</span>
                        <span className="home-pick-name">
                          {game.title}
                          <small>{sports[game.sportId].name} · {reasons[0]}</small>
                        </span>
                        <svg className="sched-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="hero-actions">
              <button className="btn btn-primary" onClick={() => onNavigate("find")}>Find a game</button>
              <button className="btn btn-ghost" onClick={() => onNavigate("host")}>Host a game</button>
            </div>
          </section>
        )}

        {/* The Rec screen's dark right-hand column, counting the week */}
        <aside className="week-panel stripes-deep">
          <h2 className="join-title">This <span>week</span></h2>
          <p className="week-big">
            <strong>{upcoming.length}</strong>
            <span>game{upcoming.length === 1 ? "" : "s"} you can join</span>
          </p>
          <ul className="week-stats">
            <li><strong>{soonCount}</strong> starting in the next 2 hours</li>
            <li><strong>{needCount}</strong> still need players</li>
            <li><strong>{newcomerCount}</strong> welcome newcomers</li>
          </ul>
          <button className="btn btn-block btn-primary" onClick={() => onNavigate("find")}>Find a game</button>
          <button className="btn btn-block btn-ghost" onClick={() => onNavigate("host")}>Host a game</button>
        </aside>
      </div>

      <p className="heads-up">
        <strong>Heads up</strong>
        <span>A game that hasn't reached its minimum 30 minutes before the start is cancelled automatically, and shows as Cancelled for everyone who joined.</span>
      </p>

      {/* Like the Rec screen's "Upcoming hours" list */}
      <section className="sheet coming">
        <div className="sheet-head">
          <h2>Coming up</h2>
          <button className="link-button" onClick={() => onNavigate("find")}>See all games</button>
        </div>
        {coming.length > 0 ? (
          <ul className="sched">
            {coming.map(g => (
              <li key={g.id} className={isToday(g.startsAt, now) ? "is-today" : ""}>
                <button className="sched-row" onClick={() => onOpenGame(g.id)}>
                  <span className="sched-day">{formatDay(g.startsAt, now)}</span>
                  <span className="sched-time">{formatTime(g.startsAt)}</span>
                  <span className="sched-name">
                    {g.title}
                    <small>{sports[g.sportId].name}</small>
                  </span>
                  <StatusBadge game={g} />
                  <svg className="sched-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No games are coming up. Be the first to host one this week.</p>
        )}
      </section>
    </main>
  );
}
