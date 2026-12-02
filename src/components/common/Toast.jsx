import { useGames } from "../../store/GameContext";

export default function Toast() {
  const { toast } = useGames();
  if (!toast) return null;
  return (
    <div className="toast" role="status">
      <span className="toast-icon">✓</span>
      {toast}
    </div>
  );
}
