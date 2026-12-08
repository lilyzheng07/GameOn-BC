import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useGames } from "../../store/GameContext";

/*
  Guided tour of the demo version (no database keys, sample data only).
  A button in the bottom-right corner says it's demo mode and starts the tour.
  Each step opens a screen, finds one part of it and points at it.
  If a part isn't on screen (say, the sample data changed), the step still
  shows, in the middle of the screen, so the tour never gets stuck.
*/

// hash: the screen to open. target: CSS selector for the part to point at.
const STEPS = [
  {
    hash: "#/",
    target: ".user-chip",
    title: "You’re Sam, a sample student",
    body: "This is the demo version: every game and player is sample data, saved only in this browser. Join, leave and host as much as you like.",
  },
  {
    hash: "#/",
    target: ".home-top .hero",
    title: "Home: your next game",
    body: "Once you’ve joined a game, this shows whether it’s on, how long until it starts and the latest from its chat. With nothing booked, it suggests two games picked for you.",
  },
  {
    hash: "#/find",
    target: ".when-tabs",
    title: "Find games by when you’re free",
    body: "Only games you can still join: in the next 2 hours, today or this week.",
  },
  {
    hash: "#/find",
    target: ".filter-button",
    title: "Filters",
    body: "Narrow it down by sport, vibe (chill, balanced or competitive) or games that welcome newcomers.",
  },
  {
    hash: "#/find",
    target: ".board .game",
    title: "Each game is a ticket",
    body: "Time on the left, then the sport, place, vibe, and how many spots are taken. Tap one to open it.",
  },
  {
    hash: "#/game/g09",
    target: ".detail-main .hero",
    title: "Is it on?",
    body: "The status comes first, in large type: Game on, Needs 2 more, Full or Cancelled. A game still below its minimum 30 minutes before the start cancels itself, so nobody walks to an empty court.",
  },
  {
    hash: "#/game/g09",
    target: ".join-panel",
    title: "Join with one tap",
    body: "Leave freely until 2 hours before; your spot goes to the next person on the waitlist. Leaving later counts as a late drop-out. From 15 minutes before the start, players tap “I’m here” to check in.",
  },
  {
    hash: "#/game/g09",
    target: ".signup",
    title: "Who’s playing",
    body: "Tap any name to see who they are, how they play and their record, such as “Showed up to 3 of 3 games”. Reliable players get a tag.",
  },
  {
    hash: "#/game/g09",
    target: ".chat",
    title: "A chat for every game",
    body: "Everyone in the game is in its chat automatically, for “running late” or “court 3”. Only the game’s players and host can read it.",
  },
  {
    hash: "#/host",
    target: ".host-form",
    title: "Host a game",
    body: "Pick the sport, time, place, player numbers and vibe, so people know what to expect before they join.",
  },
  {
    hash: "#/mine",
    target: ".mine-heading",
    title: "My games",
    body: "Updates come first: a game confirmed, cancelled, or a spot from the waitlist. Then the games you’re going to, waitlisted for and hosting.",
  },
  {
    hash: "#/history",
    target: ".picks",
    title: "History and picks",
    body: "Picks use simple rules: the sports you play most, your usual time and vibe, and who you’ve played with. Each one says why.",
  },
  {
    hash: null,
    target: ".footer .link-button",
    title: "That’s the tour",
    body: "Try it yourself: join Quick pickup run, send a chat message and check in. “Reset demo data” down here puts everything back.",
  },
];

const PAD = 8; // space between the highlight and the part it points at

export default function Tour() {
  const { auth } = useGames();
  const [step, setStep] = useState(null); // null = closed
  // Where the current step's part is on screen; until it's measured, the card sits in the middle
  const [spot, setSpot] = useState({ step: null, rect: null });
  const rect = spot.step === step ? spot.rect : null;
  const cardRef = useRef(null);
  const openerRef = useRef(null);

  const close = useCallback(() => setStep(null), []);
  const next = useCallback(() => setStep(s => (s < STEPS.length - 1 ? s + 1 : null)), []);
  const prev = useCallback(() => setStep(s => Math.max(0, s - 1)), []);

  // Open the step's screen, then wait for its part to appear and bring it into view
  useEffect(() => {
    if (step === null) return;
    const { hash, target } = STEPS[step];
    if (hash && window.location.hash !== hash && !(hash === "#/" && window.location.hash === "")) {
      window.location.hash = hash;
    }
    let tries = 0;
    let timer;
    const find = () => {
      const el = document.querySelector(target);
      if (el) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Phones: bring the part near the top, leaving the bottom of the screen for the card
        const phone = window.innerWidth <= 560;
        const top = el.getBoundingClientRect().top + window.scrollY;
        const y = phone ? top - 72 : top - (window.innerHeight - el.offsetHeight) / 2;
        window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
        // Measure after the scroll settles
        timer = setTimeout(() => setSpot({ step, rect: el.getBoundingClientRect() }), reduce ? 0 : 350);
      } else if (tries++ < 20) {
        timer = setTimeout(find, 100);
      }
    };
    find();
    return () => clearTimeout(timer);
  }, [step]);

  // Keep the highlight on its part when the page scrolls or resizes
  useEffect(() => {
    if (step === null) return;
    const update = () => {
      const el = document.querySelector(STEPS[step].target);
      if (el) setSpot({ step, rect: el.getBoundingClientRect() });
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [step]);

  // Keyboard: arrows step through, Escape closes
  useEffect(() => {
    if (step === null) return;
    const onKey = e => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, close, next, prev]);

  // Move focus into the card so screen readers announce each step,
  // and back to the corner button when the tour ends
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (step !== null) cardRef.current?.focus();
    else if (wasOpen.current) openerRef.current?.focus();
    wasOpen.current = step !== null;
  }, [step]);

  // Only the demo version gets the tour: online, the games are real
  if (auth.online) return null;

  const current = step === null ? null : STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <>
      <button ref={openerRef} className="tour-button" hidden={step !== null} onClick={() => setStep(0)} aria-label="Demo mode: take the guided tour">
        <span className="tour-button-label">Demo mode</span>
        <span className="tour-button-action">Take the tour</span>
      </button>

      {current && (
        <div className="tour-layer">
          {/* Blocks clicks on the page while the tour runs; clicking outside closes it */}
          <div className="tour-shade" onClick={close} style={rect ? { background: "transparent" } : undefined} />
          {rect && (
            <div
              className="tour-spot"
              style={{
                top: rect.top - PAD,
                left: rect.left - PAD,
                width: rect.width + PAD * 2,
                height: rect.height + PAD * 2,
              }}
            />
          )}
          <div
            ref={cardRef}
            className="tour-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-title"
            aria-describedby="tour-body"
            tabIndex={-1}
            style={cardPosition(rect)}
          >
            <p className="tour-count">{step + 1} of {STEPS.length}</p>
            <h2 id="tour-title" className="tour-title">{current.title}</h2>
            <p id="tour-body" className="tour-body">{current.body}</p>
            <div className="tour-actions">
              <button className="link-button" onClick={close}>{last ? "Close" : "Skip tour"}</button>
              <span className="tour-nav">
                {step > 0 && <button className="btn btn-ghost" onClick={prev}>Back</button>}
                <button className="btn btn-primary" onClick={next}>{last ? "Done" : "Next"}</button>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Put the card below the part if there's room, otherwise above it, otherwise beside it;
// centred if there's no part. Phones: the card fills the bottom of the screen, or the top
// when the part is down there (see .tour-card in index.css).
function cardPosition(rect) {
  if (!rect) return undefined;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw <= 560) return rect.top > vh / 2 ? { top: "0.75rem", bottom: "auto" } : undefined;

  const width = Math.min(380, vw - 32);
  const gap = PAD + 12;
  const left = Math.min(Math.max(16, rect.left), vw - width - 16);
  if (rect.bottom + gap + 230 < vh) return { top: rect.bottom + gap, left, width, transform: "none" };
  if (rect.top - gap > 250) return { top: rect.top - gap, left, width, transform: "translateY(-100%)" };
  // Tall part: beside it, level with its top
  const top = Math.min(Math.max(16, rect.top), vh - 260);
  if (rect.left - gap - width > 16) return { top, left: rect.left - gap - width, width, transform: "none" };
  if (rect.right + gap + width < vw - 16) return { top, left: rect.right + gap, width, transform: "none" };
  return { top: 16, left: vw - width - 16, width, transform: "none" };
}
