import { useEffect, useState } from "react";
import { useGames } from "../../store/GameContext";
import { gradYears, playerLine, yearLabel } from "../../store/gameUtils";

const isBcEmail = email => /^[^\s@]+@bc\.edu$/i.test(email.trim());

/*
  Signing in, online mode only. Three steps in one panel:
  1. Your BC email -> we email a sign-in link (no passwords to remember)
  2. Check your email: the link brings you back here, signed in
  3. First time only: your name, year and where you're from, which is what
     other players see on the sign-up sheet
  The same form edits your profile later (Edit, in your player pop-up).
*/
export default function SignInSheet() {
  const { auth, currentUser } = useGames();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const visible = auth.online && (auth.open || auth.needsProfile);
  const editing = auth.editing && auth.signedIn;
  const step = auth.needsProfile || editing ? "profile" : auth.signedIn ? "account" : sentTo ? "check" : "email";


  // Escape closes, like the Filters panel
  useEffect(() => {
    if (!visible) return;
    const onKey = e => { if (e.key === "Escape") auth.close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, auth]);

  if (!visible) return null;

  const run = async task => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(e.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const sendLink = e => {
    e.preventDefault();
    if (!isBcEmail(email)) {
      setError("Use your Boston College email, ending in @bc.edu.");
      return;
    }
    run(async () => {
      const { error: sendError } = await auth.sendLink(email.trim());
      if (sendError) throw sendError;
      setSentTo(email.trim());
    });
  };

  return (
    <>
      <div className="auth-backdrop" onClick={step === "profile" && !editing ? undefined : auth.close} />
      <section className="auth-sheet" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        {(step !== "profile" || editing) && (
          <button className="auth-close" onClick={auth.close} aria-label="Close">×</button>
        )}

        {step === "email" && (
          <form onSubmit={sendLink} className="auth-form" noValidate>
            <h2 id="auth-title">Sign <span>in</span></h2>
            <p className="muted">GameOn is for BC students. We'll email you a link to sign in, no password needed.</p>
            <div className="host-field">
              <label htmlFor="auth-email">BC email</label>
              <input
                id="auth-email" type="email" autoComplete="email" inputMode="email"
                placeholder="you@bc.edu" value={email} autoFocus
                onChange={e => { setEmail(e.target.value); setError(""); }}
              />
            </div>
            {error && <p className="field-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Sending…" : "Email me a sign-in link"}
            </button>
          </form>
        )}

        {step === "check" && (
          <div className="auth-form">
            <h2 id="auth-title">Check your <span>email</span></h2>
            <p>We sent a sign-in link to <strong>{sentTo}</strong>. Open it on the device you want to use GameOn on, and you'll arrive signed in.</p>
            <p className="muted small">The first time, the email asks you to confirm your address. That link signs you in too.</p>
            <button type="button" className="link-button" onClick={() => setSentTo(null)}>
              Use a different email
            </button>
          </div>
        )}

        {step === "profile" && (
          // A fresh form each time: blank the first time, your saved details when editing
          <ProfileForm key={editing ? "edit" : "new"} editing={editing} />
        )}

        {step === "account" && (
          <div className="auth-form">
            <h2 id="auth-title">Your <span>account</span></h2>
            <p><strong>{currentUser.name}</strong></p>
            <p className="muted">{playerLine(currentUser)}</p>
            <p className="muted small">{auth.email}</p>
            <button className="btn btn-ghost btn-block" onClick={auth.signOut}>Sign out</button>
          </div>
        )}
      </section>
    </>
  );
}

// Your name, graduating year, exchange or not, and where you're from
function ProfileForm({ editing }) {
  const { auth, currentUser, notify } = useGames();
  const [years] = useState(() => [...gradYears(), "Graduate"]);
  const [profile, setProfile] = useState(() => editing
    ? { name: currentUser.name, year: currentUser.year ?? "", exchange: Boolean(currentUser.exchange), home: currentUser.home ?? "" }
    : { name: "", year: "", exchange: false, home: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async e => {
    e.preventDefault();
    if (!profile.name.trim()) {
      setError("Add your name, so players know who is coming.");
      return;
    }
    if (!profile.year) {
      setError("Choose the year you graduate.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await auth.saveProfile({ ...profile, name: profile.name.trim(), home: profile.home.trim() });
      auth.close();
      notify(editing ? "Profile saved." : `You're signed in. Welcome, ${profile.name.trim().split(" ")[0]}.`);
    } catch (err) {
      setError(err.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, props = {}) => (
    <div className="host-field">
      <label htmlFor={`profile-${key}`}>{label}</label>
      <input
        id={`profile-${key}`}
        value={profile[key]}
        onChange={e => setProfile(p => ({ ...p, [key]: e.target.value }))}
        {...props}
      />
    </div>
  );

  return (
    <form onSubmit={save} className="auth-form" noValidate>
      <h2 id="auth-title">{editing ? <>Edit <span>profile</span></> : <>Who's <span>playing?</span></>}</h2>
      <p className="muted">This is what other players see on a game's sign-up sheet.</p>
      {field("name", "Your name", { autoComplete: "name", autoFocus: !editing, maxLength: 60 })}
      <div className="host-field">
        <label htmlFor="profile-year">Graduating year</label>
        <select id="profile-year" value={profile.year} onChange={e => { setProfile(p => ({ ...p, year: e.target.value })); setError(""); }}>
          <option value="" disabled>Choose a year</option>
          {years.map(y => <option key={y} value={y}>{yearLabel(y)}</option>)}
        </select>
      </div>
      <label className="host-check">
        <input
          type="checkbox" checked={profile.exchange}
          onChange={e => setProfile(p => ({ ...p, exchange: e.target.checked }))}
        />
        <span>
          I'm an exchange student
          <small>Pick the year you graduate from your home university.</small>
        </span>
      </label>
      {field("home", "Where you're from (optional)", { placeholder: "Lyon, France", maxLength: 60 })}
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Saving…" : editing ? "Save" : "Start playing"}
      </button>
      {!editing && <button type="button" className="link-button" onClick={auth.signOut}>Sign out</button>}
    </form>
  );
}
