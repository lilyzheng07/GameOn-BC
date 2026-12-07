import { useMemo, useState } from "react";
import { useGames } from "../../store/GameContext";
import GameCard from "../find/GameCard";

// "YYYY-MM-DD" in the user's own time zone. (toISOString uses UTC, which in
// Boston after 7 PM is already tomorrow, so tonight couldn't be picked.)
const localDate = date =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const getTomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return localDate(date);
};

const initialForm = sportList => ({
  sportId: sportList[0]?.id || "",
  title: "",
  date: getTomorrow(),
  time: "18:00",
  duration: "60",
  locationId: "",
  vibeId: "",
  vibeNote: "",
  minPlayers: "2",
  maxPlayers: "8",
  newcomersWelcome: true,
});

function localTimestamp(dateValue, timeValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hours, minutes] = timeValue.split(":").map(Number);
  const date = new Date();
  date.setFullYear(year, month - 1, day);
  date.setHours(hours, minutes, 0, 0);
  return date.getTime();
}

export default function HostGame({ onOpenGame }) {
  const { sportList, vibeList, locationList, currentUser, hostGame, notify, auth } = useGames();
  const [form, setForm] = useState(() => initialForm(sportList));
  const [errors, setErrors] = useState({});
  const [previewNow] = useState(() => Date.now());
  const [today] = useState(() => localDate(new Date()));

  const update = (field, value) => {
    setForm(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: "", form: "" }));
  };

  const previewGame = useMemo(() => ({
    id: "preview",
    sportId: form.sportId || sportList[0]?.id,
    title: form.title.trim() || "Your game title",
    locationId: form.locationId || locationList[0]?.id,
    hostId: currentUser.id,
    startsAt: form.date && form.time ? localTimestamp(form.date, form.time) : previewNow + 86400000,
    durationMins: Number(form.duration) > 0 ? Number(form.duration) : 60,
    vibeId: form.vibeId || vibeList[0]?.id,
    vibeNote: form.vibeNote.trim() || "Add a note about what players can expect.",
    minPlayers: Number(form.minPlayers) >= 2 ? Number(form.minPlayers) : 2,
    maxPlayers: Number(form.maxPlayers) >= 2 ? Number(form.maxPlayers) : 8,
    playerIds: [currentUser.id],
    waitlistIds: [],
    newcomersWelcome: form.newcomersWelcome,
  }), [currentUser.id, form, locationList, previewNow, sportList, vibeList]);

  const validate = () => {
    const nextErrors = {};
    const integer = value => /^\d+$/.test(value);
    const minValid = integer(form.minPlayers) && Number(form.minPlayers) >= 2;
    const maxValid = integer(form.maxPlayers) && Number(form.maxPlayers) >= 2;

    if (!form.sportId) nextErrors.sportId = "Choose a sport.";
    if (!form.title.trim()) nextErrors.title = "Add a title for your game.";
    if (!form.date) nextErrors.date = "Choose a date.";
    if (!form.time) nextErrors.time = "Choose a start time.";
    if (form.date && form.time && localTimestamp(form.date, form.time) <= Date.now()) {
      nextErrors.date = "Choose a future date and time.";
      nextErrors.time = "Choose a future date and time.";
    }
    if (!form.duration || !integer(form.duration) || Number(form.duration) <= 0) {
      nextErrors.duration = "Duration must be a positive whole number of minutes.";
    }
    if (!form.locationId) nextErrors.locationId = "Choose a location.";
    if (!form.vibeId) nextErrors.vibeId = "Choose a game vibe.";
    if (!form.vibeNote.trim()) nextErrors.vibeNote = "Tell players what to expect.";
    if (!minValid) nextErrors.minPlayers = "Minimum must be a whole number of at least 2.";
    if (!maxValid) nextErrors.maxPlayers = "Maximum must be a whole number of at least 2.";
    if (minValid && maxValid && Number(form.maxPlayers) < Number(form.minPlayers)) {
      nextErrors.maxPlayers = "Maximum must be at least the minimum.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submit = event => {
    event.preventDefault();
    if (!validate()) return;
    if (!auth.signedIn) {
      auth.openSignIn();
      return;
    }

    const game = {
      // A real unique id: online, the database stores the game under it
      id: globalThis.crypto?.randomUUID?.() ?? `g${Date.now()}`,
      sportId: form.sportId,
      title: form.title.trim(),
      locationId: form.locationId,
      hostId: currentUser.id,
      startsAt: localTimestamp(form.date, form.time),
      durationMins: Number(form.duration),
      vibeId: form.vibeId,
      vibeNote: form.vibeNote.trim(),
      minPlayers: Number(form.minPlayers),
      maxPlayers: Number(form.maxPlayers),
      playerIds: [currentUser.id],
      waitlistIds: [],
      newcomersWelcome: form.newcomersWelcome,
    };

    hostGame(game);
    notify(`Game posted: ${game.title}`);
    onOpenGame(game.id);
  };

  const error = field => errors[field] && <p className="field-error" role="alert">{errors[field]}</p>;

  return (
    <main className="page host-page">
      <section className="host-heading">
        <p className="hero-kicker">Bring people together</p>
        <h1>Host a game</h1>
        <p className="muted">Set the details, choose the vibe, and let BC students know what to expect.</p>
      </section>

      <div className="host-layout">
        <form className="panel host-form" onSubmit={submit} noValidate>
          <fieldset>
            <legend>What are you playing?</legend>
            <div className="host-sport-grid">
              {sportList.map(sport => (
                <button type="button" key={sport.id} className={`host-option ${form.sportId === sport.id ? "selected" : ""}`} aria-pressed={form.sportId === sport.id} onClick={() => update("sportId", sport.id)}>
                  <span aria-hidden="true">{sport.emoji}</span>{sport.name}
                </button>
              ))}
            </div>
            {error("sportId")}
          </fieldset>

          <div className="host-field">
            <label htmlFor="game-title">Game title</label>
            <input id="game-title" value={form.title} onChange={e => update("title", e.target.value)} placeholder="e.g. Friday night volleyball" />
            {error("title")}
          </div>

          <div className="host-field-grid">
            <div className="host-field">
              <label htmlFor="game-date">Date</label>
              <input id="game-date" type="date" min={today} value={form.date} onChange={e => update("date", e.target.value)} />
              {error("date")}
            </div>
            <div className="host-field">
              <label htmlFor="game-time">Start time</label>
              <input id="game-time" type="time" value={form.time} onChange={e => update("time", e.target.value)} />
              {error("time")}
            </div>
            <div className="host-field">
              <label htmlFor="game-duration">Duration <span className="muted">(minutes)</span></label>
              <input id="game-duration" type="number" min="1" step="1" value={form.duration} onChange={e => update("duration", e.target.value)} />
              {error("duration")}
            </div>
          </div>

          <div className="host-field">
            <label htmlFor="game-location">Location</label>
            <select id="game-location" value={form.locationId} onChange={e => update("locationId", e.target.value)}>
              <option value="">Choose a location</option>
              {locationList.map(location => <option key={location.id} value={location.id}>{location.name} · {location.spot}</option>)}
            </select>
            {error("locationId")}
          </div>

          <fieldset>
            <legend>Choose the vibe</legend>
            <div className="host-vibe-grid">
              {vibeList.map(vibe => (
                <button type="button" key={vibe.id} className={`host-vibe ${form.vibeId === vibe.id ? "selected" : ""}`} aria-pressed={form.vibeId === vibe.id} onClick={() => update("vibeId", vibe.id)}>
                  <strong>{vibe.label}</strong>
                  <span>{vibe.description}</span>
                </button>
              ))}
            </div>
            {error("vibeId")}
          </fieldset>

          <div className="host-field">
            <label htmlFor="game-note">What to expect</label>
            <textarea id="game-note" rows="3" value={form.vibeNote} onChange={e => update("vibeNote", e.target.value)} placeholder="Tell players about the format, skill level, or anything to bring." />
            {error("vibeNote")}
          </div>

          <div className="host-field-grid host-player-fields">
            <div className="host-field">
              <label htmlFor="min-players">Minimum players</label>
              <input id="min-players" type="number" min="2" step="1" value={form.minPlayers} onChange={e => update("minPlayers", e.target.value)} />
              {error("minPlayers")}
            </div>
            <div className="host-field">
              <label htmlFor="max-players">Maximum players</label>
              <input id="max-players" type="number" min="2" step="1" value={form.maxPlayers} onChange={e => update("maxPlayers", e.target.value)} />
              {error("maxPlayers")}
            </div>
          </div>

          <label className="host-check">
            <input type="checkbox" checked={form.newcomersWelcome} onChange={e => update("newcomersWelcome", e.target.checked)} />
            <span><strong>Newcomers welcome</strong><small>Make it easier for someone new to join.</small></span>
          </label>

          <button className="btn btn-primary host-submit" type="submit">{auth.signedIn ? "Post game" : "Sign in to post your game"}</button>
        </form>

        <aside className="host-preview">
          <div className="host-preview-heading">
            <h2>Live preview</h2>
            <p className="muted small">This is how your game will appear in Find games.</p>
          </div>
          <GameCard game={previewGame} onOpen={() => {}} />
        </aside>
      </div>
    </main>
  );
}
