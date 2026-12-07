import { useMemo } from "react";
import { useGames } from "../../store/GameContext";
import { formatDay, formatTime } from "../../store/gameUtils";
import { TIMES, habits, playedGames, recommend, summary } from "../../store/insights";
import GameCard from "../find/GameCard";

// A row of bars: what share of your games each sport, time or vibe was
function Bars({ title, rows }) {
  const most = Math.max(...rows.map(r => r.count), 1);
  return (
    <section className="sheet habit">
      <h2>{title}</h2>
      <ul className="habit-bars">
        {rows.map(r => (
          <li key={r.id}>
            <span className="habit-name">{r.label}</span>
            <span className="habit-track" aria-hidden="true">
              <span className="habit-fill" style={{ width: `${(r.count / most) * 100}%` }} />
            </span>
            <span className="habit-count">{r.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function History({ onOpenGame, onNavigate }) {
  const { games, currentUser, sports, vibes, auth, addSampleHistory, now } = useGames();
  const me = currentUser.id;

  const played = useMemo(() => playedGames(games, me, now), [games, me, now]);
  const h = useMemo(() => habits(played, me), [played, me]);
  const picks = useMemo(() => recommend(games, me, now, h, { sports, vibes }), [games, me, now, h, sports, vibes]);

  const heading = (
    <section className="mine-heading">
      <p className="hero-kicker">Your games</p>
      <h1>History</h1>
      <p className="muted">What you've played in the last 60 days, and games picked for you from how you play.</p>
    </section>
  );

  const picksSection = (
    <section className="mine-section picks" aria-labelledby="picks-heading">
      <div className="mine-section-heading">
        <h2 id="picks-heading">Picked for you</h2>
      </div>
      {picks.length > 0 ? (
        <div className="card-grid">
          {picks.map(({ game, reasons }) => (
            <div key={game.id} className="pick">
              <GameCard game={game} onOpen={onOpenGame} />
              <ul className="pick-why" aria-label={`Why ${game.title} was picked`}>
                {reasons.map(r => <li key={r}>{r}</li>)}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="mine-empty">
          <p className="muted">Nothing coming up matches how you play right now. Find shows every game that's on.</p>
        </div>
      )}
    </section>
  );

  if (!auth.signedIn) {
    return (
      <main className="page">
        {heading}
        <div className="empty">
          <h2>Sign in to see your history</h2>
          <p>Your history and picks come from the games you play.</p>
          <button className="btn btn-primary" onClick={auth.openSignIn}>Sign in</button>
        </div>
      </main>
    );
  }

  if (h.total === 0) {
    return (
      <main className="page mine-page">
        {heading}
        <div className="empty">
          <h2>No games played yet</h2>
          <p>After your first game, this page shows what you play, when, and who with, and picks games to match.</p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => onNavigate("find")}>Find a game</button>
            {/* Demo only: a new account has no past games to show */}
            {auth.online && (
              <button className="btn btn-ghost" onClick={addSampleHistory}>Add sample history</button>
            )}
          </div>
        </div>
        {picksSection}
      </main>
    );
  }

  return (
    <main className="page mine-page">
      {heading}

      {/* The one sand card on this screen */}
      <section className="hero stripes-sand history-hero">
        <p className="label">Last 60 days</p>
        <div className="history-numbers">
          <p><strong>{h.total}</strong><span>game{h.total === 1 ? "" : "s"}</span></p>
          <p><strong>{h.hours}</strong><span>hour{h.hours === 1 ? "" : "s"} played</span></p>
          <p><strong>{h.people}</strong><span>player{h.people === 1 ? "" : "s"} met</span></p>
        </div>
        <p className="hero-say">{summary(h, { sports, vibes })}</p>
      </section>

      {picksSection}

      <div className="habit-grid">
        <Bars title="Sports" rows={h.sports.map(s => ({ ...s, label: sports[s.id].name }))} />
        <Bars
          title="When you play"
          rows={TIMES.map(t => ({ id: t.id, label: t.label, count: h.times.find(x => x.id === t.id)?.count ?? 0 }))}
        />
        <Bars title="Vibe" rows={h.vibes.map(v => ({ ...v, label: vibes[v.id].label }))} />
      </div>

      <section className="sheet coming">
        <div className="sheet-head">
          <h2>Played</h2>
          <span className="muted small">{h.total}</span>
        </div>
        <ul className="sched">
          {played.map(g => (
            <li key={g.id}>
              <button className="sched-row" onClick={() => onOpenGame(g.id)}>
                <span className="sched-day">{formatDay(g.startsAt, now)}</span>
                <span className="sched-time">{formatTime(g.startsAt)}</span>
                <span className="sched-name">
                  {g.title}
                  <small>{sports[g.sportId].name} · {vibes[g.vibeId].label}</small>
                </span>
                <span className="muted small sched-count">{g.playerIds.length} played</span>
                <svg className="sched-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
