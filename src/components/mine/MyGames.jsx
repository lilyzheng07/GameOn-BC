/*
  OWNER: Lily
  My games screen. See WORK_SPLIT.md for the full brief.

  Games I'm in:        games.filter(g => g.playerIds.includes(currentUser.id))
  Games I'm waiting on: games.filter(g => g.waitlistIds.includes(currentUser.id))
  Reuse <GameCard game={g} onOpen={onOpenGame} /> from ../find/GameCard
  and gameStatus(g) from ../../store/gameUtils for the Updates feed.
*/

export default function MyGames() {
  return (
    <main className="page">
      <div className="empty">
        <p className="empty-emoji">📅</p>
        <h2>My games</h2>
        <p>In progress (Lily). Your upcoming games, waitlists and updates will show here.</p>
      </div>
    </main>
  );
}
