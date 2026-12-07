import { useState } from "react";
import { useGames } from "../../store/GameContext";

// Reset lives here so each usability test can start from the same sample data
export default function Footer({ onNavigate }) {
  const { resetDemo, notify, auth } = useGames();
  const [confirming, setConfirming] = useState(false);

  const reset = () => {
    setConfirming(false);
    if (!resetDemo()) return;
    notify(auth.online ? "Sample games put back. Games students posted are still there." : "Demo data reset to the original sample games.");
    onNavigate("home");
  };

  return (
    <footer className="footer-wrap stripes-deep">
      <div className="footer">
      <p>
        {auth.online
          ? "GameOn is a class prototype. Games are shared live with every BC student who signs in."
          : "GameOn is a class prototype. Your changes are saved in this browser only."}
      </p>
      {auth.online && !auth.signedIn ? null : confirming ? (
        <span className="footer-confirm">
          {auth.online ? "Put the sample games back for everyone?" : "Undo all your joins and hosted games?"}
          <button className="link-button" onClick={reset}>Yes, reset</button>
          <button className="link-button" onClick={() => setConfirming(false)}>Cancel</button>
        </span>
      ) : (
        <button className="link-button" onClick={() => setConfirming(true)}>Reset demo data</button>
      )}
      </div>
    </footer>
  );
}
