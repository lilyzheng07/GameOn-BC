/*
  OWNER: Lily
  Host a game screen. See WORK_SPLIT.md for the full brief.

  You get from useGames():
    sportList, vibeList, locationList   -> options for the form
    currentUser                         -> the host
    hostGame(game)                      -> adds the game to the store
    notify(message)                     -> shows a toast

  The game object you pass to hostGame() must have this shape:
  {
    id: "g" + Date.now(),
    sportId, title, locationId,
    hostId: currentUser.id,
    startsAt: <timestamp in ms>,
    durationMins: 60,
    vibeId, vibeNote,
    minPlayers, maxPlayers,
    playerIds: [currentUser.id],
    waitlistIds: [],
    newcomersWelcome: true
  }
  After posting, call onOpenGame(newGame.id) to show it in Game details.
*/

export default function HostGame() {
  return (
    <main className="page">
      <div className="empty">
        <p className="empty-emoji">🛠️</p>
        <h2>Host a game</h2>
        <p>In progress (Lily). The form will let you pick sport, time, place, vibe and player limits.</p>
      </div>
    </main>
  );
}
