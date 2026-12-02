import { useGames } from "../../store/GameContext";

const WHEN = [
  { id: "soon", label: "Starting soon" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
];

export default function FilterBar({ filters, onChange }) {
  const { sportList, vibeList } = useGames();
  const set = (key, value) => onChange({ ...filters, [key]: value });

  return (
    <section className="filter-bar" aria-label="Filters">
      <div className="segmented" role="group" aria-label="When">
        {WHEN.map(w => (
          <button key={w.id} className={filters.when === w.id ? "on" : ""} onClick={() => set("when", w.id)}>
            {w.label}
          </button>
        ))}
      </div>

      <div className="chip-row" role="group" aria-label="Sport">
        <button className={`chip ${filters.sport === "all" ? "on" : ""}`} onClick={() => set("sport", "all")}>
          All sports
        </button>
        {sportList.map(s => (
          <button key={s.id} className={`chip ${filters.sport === s.id ? "on" : ""}`} onClick={() => set("sport", s.id)}>
            <span aria-hidden="true">{s.emoji}</span> {s.name}
          </button>
        ))}
      </div>

      <div className="chip-row" role="group" aria-label="Vibe">
        <span className="chip-row-label">Vibe</span>
        {[{ id: "any", label: "Any" }, ...vibeList].map(v => (
          <button
            key={v.id}
            className={`chip chip-small ${filters.vibe === v.id ? "on" : ""}`}
            title={v.description}
            onClick={() => set("vibe", v.id)}
          >
            {v.label}
          </button>
        ))}
        <label className="toggle">
          <input
            type="checkbox"
            checked={filters.newcomers}
            onChange={e => set("newcomers", e.target.checked)}
          />
          <span>Newcomers welcome only</span>
        </label>
      </div>
    </section>
  );
}
