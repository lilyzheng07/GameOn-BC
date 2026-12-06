import { useEffect, useState } from "react";
import { useGames } from "../../store/GameContext";
import { firstName, greeting, isCancelled, isToday, startsSoon } from "../../store/gameUtils";
import FilterBar from "./FilterBar";
import GameCard from "./GameCard";

const DEFAULT_FILTERS = { when: "week", sport: "all", vibe: "any", newcomers: false };
const FILTER_KEY = "gameon-bc:filters";

// Keep filters for this tab, so going into a game and back doesn't reset them
function loadFilters() {
  try {
    return { ...DEFAULT_FILTERS, ...JSON.parse(sessionStorage.getItem(FILTER_KEY)) };
  } catch {
    return DEFAULT_FILTERS;
  }
}

export default function FindGames({ onOpenGame, onNavigate }) {
  const { games, currentUser } = useGames();
  const [filters, setFilters] = useState(loadFilters);
  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters));
    } catch {
      // not critical
    }
  }, [filters]);

  // Only games you can still join: not started, not auto-cancelled
  const upcoming = games
    .filter(g => g.startsAt > Date.now() && !isCancelled(g))
    .sort((a, b) => a.startsAt - b.startsAt);

  const results = upcoming.filter(g =>
    (filters.when === "week" ||
      (filters.when === "today" && isToday(g.startsAt)) ||
      (filters.when === "soon" && startsSoon(g))) &&
    (filters.sport === "all" || g.sportId === filters.sport) &&
    (filters.vibe === "any" || g.vibeId === filters.vibe) &&
    (!filters.newcomers || g.newcomersWelcome)
  );

  const soonCount = upcoming.filter(g => startsSoon(g)).length;
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <main className="page">
      <section className="hero">
        <div>
          <p className="hero-kicker">{greeting()}, {firstName(currentUser.name)}</p>
          <h1>Find a game that fits your day</h1>
          <p className="hero-sub">
            Casual pickup games at Connell Rec Center and Shea Field. See the vibe, who's going,
            and whether it's actually happening before you walk over.
          </p>
        </div>
        <button className="hero-stat" onClick={() => setFilters({ ...DEFAULT_FILTERS, when: "soon" })}>
          <strong>{soonCount}</strong>
          <span>game{soonCount === 1 ? "" : "s"} starting in the next 2 hours</span>
        </button>
      </section>

      <FilterBar filters={filters} onChange={setFilters} />

      <div className="results-head">
        <p>
          <strong>{results.length}</strong> game{results.length === 1 ? "" : "s"} found
        </p>
        {isFiltered && (
          <button className="link-button" onClick={() => setFilters(DEFAULT_FILTERS)}>Clear filters</button>
        )}
      </div>

      {results.length > 0 ? (
        <div className="card-grid">
          {results.map(g => <GameCard key={g.id} game={g} onOpen={onOpenGame} />)}
        </div>
      ) : (
        <div className="empty">
          <p className="empty-emoji">🏟️</p>
          <h2>No games match right now</h2>
          <p>Try another sport or time, or start one yourself. Others will see it straight away.</p>
          <button className="btn btn-primary" onClick={() => onNavigate("host")}>Host a game</button>
        </div>
      )}
    </main>
  );
}
