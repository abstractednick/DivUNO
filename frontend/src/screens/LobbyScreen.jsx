export function LobbyScreen({ tableId, roomState, playerName }) {
  const players = roomState?.players || [];
  const minPlayers = roomState?.minPlayers ?? 2;
  const maxPlayers = roomState?.maxPlayers ?? 6;
  const roomCode = roomState?.roomCode || '';
  const need = minPlayers - players.length;

  return (
    <div className="screen lobby-screen">
      <div className="panel lobby-panel">
        <h1>DivUNO</h1>
        {roomCode && (
          <p className="lobby-room-code">
            Room code: <strong className="room-code-value">{roomCode}</strong>
            <button
              type="button"
              className="copy-code-btn"
              onClick={() => {
                navigator.clipboard?.writeText(roomCode);
              }}
              title="Copy code"
            >
              Copy
            </button>
          </p>
        )}
        <p className="muted">Table {tableId?.slice(0, 8)} (up to {maxPlayers} players)</p>
        <p className="waiting">
          <span className="waiting-dot" aria-hidden />
          {players.length < minPlayers
            ? `Waiting for players… (${players.length}/${maxPlayers} at table). ${need > 0 ? `Need ${need} more to start.` : ''}`
            : 'Starting game…'}
        </p>
        <ul className="player-list">
          {players.map((p) => (
            <li key={p.id}>
              <span className="name">{p.name}</span>
              {p.id && <span className="id">{p.id.slice(0, 8)}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
