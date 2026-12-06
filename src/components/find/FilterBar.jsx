import { useEffect, useRef, useState } from "react";
import { useGames } from "../../store/GameContext";

const WHEN = [
  { id: "soon", label: "Next 2 hours" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
];

// The time tabs stay on screen (that's the main choice). Sport, vibe and
// newcomers live behind one Filters button: a dropdown on a laptop, a panel
// from the bottom on a phone. Choices are drafted in the panel and only
// applied when you press "Show games", so the list doesn't jump while you pick.
export default function FilterBar({ filters, onChange, countFor }) {
  const { sportList, vibeList, sports, vibes } = useGames();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);

  const set = (key, value) => onChange({ ...filters, [key]: value });
  const setDraftKey = (key, value) => setDraft(d => ({ ...d, [key]: value }));

  // How many filters are on, not counting the time tabs
  const active = [filters.sport !== "all", filters.vibe !== "any", filters.newcomers].filter(Boolean).length;

  const openPanel = () => {
    setDraft(filters);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };
  const apply = () => {
    onChange(draft);
    close();
  };

  // Escape closes; focus moves into the panel when it opens
  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector("button")?.focus();
    const onKey = e => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const draftCount = countFor(draft);

  return (
    <section className="filters" aria-label="Filters">
      <div className="filters-top">
        <div className="when-tabs" role="group" aria-label="When">
          {WHEN.map(w => (
            <button key={w.id} aria-pressed={filters.when === w.id} onClick={() => set("when", w.id)}>
              {w.label}
            </button>
          ))}
        </div>

        <div className="filter-anchor">
          <button
            ref={buttonRef}
            className={`filter-button ${active ? "has-active" : ""}`}
            aria-expanded={open}
            aria-controls="filter-panel"
            onClick={() => (open ? close() : openPanel())}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            Filters{active > 0 && <span className="filter-count">{active}</span>}
          </button>

          {open && (
            <>
              <div className="filter-backdrop" onClick={close} />
              <div className="filter-panel" id="filter-panel" ref={panelRef} role="dialog" aria-label="Filter games">
                <div className="filter-group">
                  <h3>Sport</h3>
                  <div className="chips">
                    {[{ id: "all", name: "All sports" }, ...sportList].map(s => (
                      <button key={s.id} className="chip" aria-pressed={draft.sport === s.id} onClick={() => setDraftKey("sport", s.id)}>
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="filter-group">
                  <h3>Vibe</h3>
                  <div className="chips">
                    {[{ id: "any", label: "Any vibe" }, ...vibeList].map(v => (
                      <button key={v.id} className="chip" aria-pressed={draft.vibe === v.id} title={v.description} onClick={() => setDraftKey("vibe", v.id)}>
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="filter-group">
                  <button className="chip" aria-pressed={draft.newcomers} onClick={() => setDraftKey("newcomers", !draft.newcomers)}>
                    Newcomers welcome only
                  </button>
                </div>

                <div className="filter-actions">
                  <button className="link-button" onClick={() => setDraft({ ...draft, sport: "all", vibe: "any", newcomers: false })}>
                    Reset
                  </button>
                  <button className="btn btn-primary" onClick={apply}>
                    {draftCount === 0 ? "No games match" : `Show ${draftCount} game${draftCount === 1 ? "" : "s"}`}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* What's switched on, so a short list never looks like a bug */}
      {active > 0 && (
        <div className="active-filters">
          {filters.sport !== "all" && (
            <button className="active-tag" onClick={() => set("sport", "all")} aria-label={`Remove ${sports[filters.sport].name} filter`}>
              {sports[filters.sport].name} <span aria-hidden="true">×</span>
            </button>
          )}
          {filters.vibe !== "any" && (
            <button className="active-tag" onClick={() => set("vibe", "any")} aria-label={`Remove ${vibes[filters.vibe].label} filter`}>
              {vibes[filters.vibe].label} <span aria-hidden="true">×</span>
            </button>
          )}
          {filters.newcomers && (
            <button className="active-tag" onClick={() => set("newcomers", false)} aria-label="Remove newcomers welcome filter">
              Newcomers welcome <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
