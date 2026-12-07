import { useEffect, useMemo } from "react";
import { useGames } from "../../store/GameContext";
import { formatDay, formatTime, isFirstTimer, playerLine } from "../../store/gameUtils";
import { habits, playedGames, reliability, reliabilityLine, summary } from "../../store/insights";
import Avatar from "../common/Avatar";

/*
  Tap any player's name (the sign-up sheet, the host, your own name in the
  header) and this pop-up shows who they are and how they play.

  It answers the newcomer's question from our interviews: "who will be there,
  and will they play like me?"

  Your own pop-up shows everything, with Edit and Sign out. Someone else's
  shows only the summary: their year, where they're from, the sports they play
  and how many games you've played together. Never the list of their games or
  their times: that would tell strangers where someone is and when.
*/
export default function PlayerSheet({ onNavigate, onOpenGame }) {
  const { users, games, currentUser, sports, vibes, auth, playerId, closePlayer, now } = useGames();
  const player = playerId ? users[playerId] : null;
  const isMe = player?.id === currentUser.id;

  const played = useMemo(() => (player ? playedGames(games, player.id, now) : []), [games, player, now]);
  const h = useMemo(() => habits(played, player?.id), [played, player]);
  const record = useMemo(() => (player ? reliability(games, player.id, now) : null), [games, player, now]);
  const together = auth.signedIn && !isMe ? played.filter(g => g.playerIds.includes(currentUser.id)).length : 0;

  useEffect(() => {
    if (!player) return;
    const onKey = e => { if (e.key === "Escape") closePlayer(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player, closePlayer]);

  if (!player) return null;

  const go = (page, gameId) => {
    closePlayer();
    if (gameId) onOpenGame(gameId);
    else onNavigate(page);
  };

  const most = Math.max(...h.sports.map(s => s.count), 1);

  return (
    <>
      <div className="auth-backdrop" onClick={closePlayer} />
      <section className="auth-sheet player-sheet" role="dialog" aria-modal="true" aria-labelledby="player-title">
        <button className="auth-close" onClick={closePlayer} aria-label="Close">×</button>

        <div className="player-head">
          <Avatar name={player.name} size={56} />
          <div>
            <h2 id="player-title">{player.name}{isMe && <span> (you)</span>}</h2>
            <p className="muted">{playerLine(player)}</p>
            {isFirstTimer(player) && <span className="tag tag-new">First game</span>}
          </div>
        </div>

        <div className="player-stats">
          <p><strong>{player.gamesPlayed}</strong><span>games played</span></p>
          {isMe ? (
            <>
              <p><strong>{h.hours}</strong><span>hours, last 60 days</span></p>
              <p><strong>{h.people}</strong><span>players met</span></p>
            </>
          ) : auth.signedIn && (
            <p><strong>{together}</strong><span>played with you</span></p>
          )}
        </div>

        {/* The reliability record: turning up, and dropping out late */}
        <p className="player-record">
          {record.reliable && <span className="tag tag-reliable">Reliable</span>}
          {reliabilityLine(record)}
        </p>

        {h.total > 0 ? (
          <>
            <p className="player-summary">{summary(h, { sports, vibes })}</p>
            <ul className="habit-bars">
              {h.sports.map(s => (
                <li key={s.id}>
                  <span className="habit-name">{sports[s.id].name}</span>
                  <span className="habit-track" aria-hidden="true">
                    <span className="habit-fill" style={{ width: `${(s.count / most) * 100}%` }} />
                  </span>
                  <span className="habit-count">{s.count}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">
            {isMe ? "No games in the last 60 days yet. Your history builds up as you play." : "No games here in the last 60 days."}
          </p>
        )}

        {isMe && (
          <>
            {played.length > 0 && (
              <div className="player-recent">
                <p className="label">Recent games</p>
                <ul className="sched">
                  {played.slice(0, 3).map(g => (
                    <li key={g.id}>
                      <button className="sched-row" onClick={() => go(null, g.id)}>
                        <span className="sched-day">{formatDay(g.startsAt, now)}</span>
                        <span className="sched-time">{formatTime(g.startsAt)}</span>
                        <span className="sched-name">{g.title}<small>{sports[g.sportId].name}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <button className="btn btn-primary btn-block" onClick={() => go("history")}>
              See your full history and picks
            </button>
            {auth.online && (
              <div className="player-actions">
                <button className="btn btn-ghost" onClick={() => { closePlayer(); auth.editProfile(); }}>Edit profile</button>
                <button className="btn btn-ghost" onClick={auth.signOut}>Sign out</button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
