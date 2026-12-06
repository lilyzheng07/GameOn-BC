import { useState } from "react";
import { useGames } from "../../store/GameContext";

// Reset lives here so each usability test can start from the same sample data
export default function Footer({ onNavigate }) {
  const { resetDemo, notify } = useGames();
  const [confirming, setConfirming] = useState(false);

  const reset = () => {
    resetDemo();
    setConfirming(false);
    notify("Demo data reset to the original sample games.");
    onNavigate("home");
  };

  return (
    <footer className="footer-wrap stripes-deep">
      <div className="footer">
      <p>GameOn is a class prototype. Your changes are saved in this browser only.</p>
      {confirming ? (
        <span className="footer-confirm">
          Undo all your joins and hosted games?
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
