import { useGames } from "../../store/GameContext";

const WHEN = [
  { id: "soon", label: "Next 2 hours" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
];

export default function FilterBar({ filters, onChange }) {
  const { sportList, vibeList } = useGames();
  const set = (key, value) => onChange({ ...filters, [key]: value });

  return (
    <section className="filters" aria-label="Filters">
      <div className="when-tabs" role="group" aria-label="When">
        {WHEN.map(w => (
          <button key={w.id} aria-pressed={filters.when === w.id} onClick={() => set("when", w.id)}>
            {w.label}
          </button>
        ))}
      </div>

      <div className="filter-row">
        <div className="chips" role="group" aria-label="Sport">
          <button className="chip" aria-pressed={filters.sport === "all"} onClick={() => set("sport", "all")}>
            All sports
          </button>
          {sportList.map(s => (
            <button key={s.id} className="chip" aria-pressed={filters.sport === s.id} onClick={() => set("sport", s.id)}>
              {s.name}
            </button>
          ))}
        </div>

        <div className="chips" role="group" aria-label="Vibe">
          {[{ id: "any", label: "Any vibe" }, ...vibeList].map(v => (
            <button
              key={v.id}
              className="chip"
              aria-pressed={filters.vibe === v.id}
              title={v.description}
              onClick={() => set("vibe", v.id)}
            >
              {v.label}
            </button>
          ))}
          <label className="toggle">
            <input type="checkbox" checked={filters.newcomers} onChange={e => set("newcomers", e.target.checked)} />
            Newcomers welcome
          </label>
        </div>
      </div>
    </section>
  );
}
