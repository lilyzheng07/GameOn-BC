import { useEffect, useState } from "react";
import { useGames } from "../../store/GameContext";
import { firstName, formatDay, greeting, isCancelled, isToday, startsSoon } from "../../store/gameUtils";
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

  // Group the board by day, like a weekly schedule on the gym door
  const days = [];
  for (const g of results) {
    const label = formatDay(g.startsAt);
    const last = days.at(-1);
    if (last && last.label === label) last.games.push(g);
    else days.push({ label, date: g.startsAt, games: [g] });
  }
  const fullDate = ts => new Date(ts).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <main className="page">
      <section className="intro">
        <p className="hello">{greeting()}, {firstName(currentUser.name)}</p>
        <h1>Pickup at the Rec</h1>
        <p className="intro-sub">
          {soonCount > 0 ? (
            <>
              {soonCount} game{soonCount === 1 ? " starts" : "s start"} in the next 2 hours.{" "}
              <button className="link-button" onClick={() => setFilters({ ...DEFAULT_FILTERS, when: "soon" })}>
                Show {soonCount === 1 ? "it" : "them"}
              </button>
            </>
          ) : (
            "Nothing starts in the next 2 hours. Here's the rest of the week."
          )}
        </p>
      </section>

      <FilterBar filters={filters} onChange={setFilters} />

      <div className="results-head">
        <p>{results.length} game{results.length === 1 ? "" : "s"}</p>
        {isFiltered && (
          <button className="link-button" onClick={() => setFilters(DEFAULT_FILTERS)}>Clear filters</button>
        )}
      </div>

      {days.length > 0 ? (
        days.map(day => (
          <section className="day" key={day.label}>
            <h2 className="day-head">
              {day.label}
              {(day.label === "Today" || day.label === "Tomorrow") && <span>{fullDate(day.date)}</span>}
            </h2>
            <div className="board">
              {day.games.map(g => <GameCard key={g.id} game={g} onOpen={onOpenGame} showDay={false} />)}
            </div>
          </section>
        ))
      ) : (
        <div className="empty">
          <h2>No games match</h2>
          <p>Try another sport or time, or start one yourself. Other students see it straight away.</p>
          <button className="btn btn-primary" onClick={() => onNavigate("host")}>Host a game</button>
        </div>
      )}
    </main>
  );
}
