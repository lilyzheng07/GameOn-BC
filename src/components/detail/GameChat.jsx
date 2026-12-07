import { useEffect, useRef, useState } from "react";
import { useGames } from "../../store/GameContext";
import { markSeen } from "../../store/chatSeen";
import { chatOpen, formatDay, formatTime, isToday } from "../../store/gameUtils";

/*
  Each game's chat, for "running 5 late", "court changed to 3" or "who's
  bringing a ball?". Everyone who joins is in it automatically: no host has
  to add anyone. Only the game's players and host can read or post (the
  database enforces this), it closes 3 hours after the game ends, and two
  reports hide a message.
*/
export default function GameChat({ game, focus = false }) {
  const { currentUser, users, auth, postMessage, reportMessage, openPlayer, notify, now } = useGames();
  const [text, setText] = useState("");
  const [reporting, setReporting] = useState(null);
  const listRef = useRef(null);
  const sectionRef = useRef(null);
  const me = currentUser.id;
  const messages = game.messages ?? [];
  const member = auth.signedIn &&
    (game.hostId === me || game.playerIds.includes(me) || game.waitlistIds.includes(me));
  const open = chatOpen(game, now);

  // Keep the newest message in view, and count what's here as read (for Home's "new")
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
    if (member) markSeen(game.id);
  }, [messages.length, member, game.id]);

  // Opened from Home's "Open chat": bring the chat into view
  useEffect(() => {
    if (focus) sectionRef.current?.scrollIntoView({ block: "start" });
  }, [focus]);

  const head = (
    <div className="sheet-head">
      <h2>Game chat</h2>
      {member && <span className="muted small">{messages.filter(m => m.kind === "chat").length} messages</span>}
    </div>
  );

  if (!member) {
    return (
      <section className="sheet chat" ref={sectionRef} id="game-chat">
        {head}
        <p className="muted">
          {auth.signedIn
            ? "Join the game to see its chat and talk to the other players."
            : "Sign in and join the game to see its chat."}
        </p>
      </section>
    );
  }

  const send = e => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    postMessage(game.id, body);
    setText("");
  };

  const when = ts => (isToday(ts, now) ? formatTime(ts) : `${formatDay(ts, now)} ${formatTime(ts)}`);

  return (
    <section className="sheet chat" ref={sectionRef} id="game-chat">
      {head}
      <ul className="chat-list" ref={listRef} aria-live="polite">
        {messages.length === 0 && (
          <li className="chat-empty">No messages yet. Say hello, or ask who's bringing a ball.</li>
        )}
        {messages.map(m => {
          if (m.kind === "system") {
            return <li key={m.id} className="chat-system">{m.body}</li>;
          }
          const mine = m.userId === me;
          const name = users[m.userId]?.name ?? "Player";
          return (
            <li key={m.id} className={mine ? "chat-msg mine" : "chat-msg"}>
              <p className="chat-meta">
                {mine ? <strong>You</strong> : (
                  <button className="chat-name" onClick={() => openPlayer(m.userId)}>{name}</button>
                )}
                {m.userId === game.hostId && <span className="tag tag-host">Host</span>}
                <time>{when(m.at)}</time>
              </p>
              <p className="chat-body">{m.body}</p>
              {!mine && auth.online && (
                reporting === m.id ? (
                  <p className="chat-report-confirm">
                    Report this message?
                    <button className="link-button" onClick={() => {
                      reportMessage(game.id, m.id);
                      setReporting(null);
                      notify("Reported. It's hidden for you, and for everyone once someone else reports it too.");
                    }}>Report</button>
                    <button className="link-button" onClick={() => setReporting(null)}>Cancel</button>
                  </p>
                ) : (
                  <button className="chat-report" onClick={() => setReporting(m.id)}>Report</button>
                )
              )}
            </li>
          );
        })}
      </ul>
      {open ? (
        <form className="chat-form" onSubmit={send}>
          <label className="visually-hidden" htmlFor={`chat-${game.id}`}>Message the players</label>
          <input
            id={`chat-${game.id}`} value={text} maxLength={500} autoComplete="off"
            placeholder="Message the players" onChange={e => setText(e.target.value)}
          />
          <button className="btn btn-primary" disabled={!text.trim()}>Send</button>
        </form>
      ) : (
        <p className="muted small">This chat has closed.</p>
      )}
    </section>
  );
}
