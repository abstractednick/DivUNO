import { useState, useEffect } from 'react';
import { PokerTable } from '../components/PokerTable';
import { UNOBoard } from '../components/UNOBoard';

export function TableScreen({
  socket,
  stream,
  tableId,
  playerId,
  playerName,
  peers,
  roomState,
  gameState,
  hand,
  lastSignal,
  gameOverResult,
}) {
  const [playError, setPlayError] = useState(null);
  const [networkUrl, setNetworkUrl] = useState('');
  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
      fetch('/api/network-url')
        .then((r) => r.json())
        .then((d) => {
          let url = d.url;
          if (url && typeof window !== 'undefined' && window.location.protocol === 'https:') {
            url = url.replace(/^http:\/\//, 'https://');
          }
          url && setNetworkUrl(url);
        })
        .catch(() => {});
    } else {
      setNetworkUrl(origin);
    }
  }, []);

  useEffect(() => {
    if (!socket?.socket) return;
    const onPlayError = (data) => setPlayError(data?.reason || 'Cannot play');
    socket.socket.on('play-error', onPlayError);
    return () => socket.socket?.off('play-error', onPlayError);
  }, [socket?.socket]);

  useEffect(() => {
    if (playError) {
      const t = setTimeout(() => setPlayError(null), 3000);
      return () => clearTimeout(t);
    }
  }, [playError]);

  const players = (gameState?.players ?? roomState?.players ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    cardCount: p.cardCount ?? 0,
  }));

  const currentIndex = gameState?.currentPlayerIndex ?? -1;

  return (
    <div className="screen table-screen">
      {gameOverResult && (
        <div className="game-over-overlay">
          <div className="game-over-banner">
            {gameOverResult.winnerId === playerId ? 'You win!' : 'Game over'}
            <p className="game-over-sub">Finding a new table…</p>
          </div>
        </div>
      )}
      <header className="table-header table-header-minimal">
        <h1 className="table-logo">DivUNO</h1>
        <div className="table-header-right">
          {networkUrl && (
            <span className="table-network-url" title="Share with others on your Wi‑Fi">
              Share: {networkUrl}
            </span>
          )}
          <span className="table-id-minimal">Table {tableId?.slice(0, 8)}</span>
        </div>
      </header>

      <main className="table-main">
        <div className="table-felt">
          <PokerTable
            localStream={stream}
            peerIds={peers || []}
            socketId={playerId}
            sendSignal={socket.sendSignal}
            lastSignal={lastSignal}
            socket={socket}
            players={players}
            playerId={playerId}
            currentPlayerIndex={currentIndex}
          />
          <section className="table-game">
            {gameState ? (
              <UNOBoard
                gameState={gameState}
                hand={hand}
                playerId={playerId}
                onPlayCard={socket.playCard}
                onDrawCard={socket.drawCard}
                onSayUno={socket.sayUno}
                playError={playError}
              />
            ) : (
              <p className="table-waiting">Starting game…</p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
