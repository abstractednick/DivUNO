import { useState } from 'react';
import { Card } from './Card';

const COLORS = { red: 'var(--uno-red)', blue: 'var(--uno-blue)', green: 'var(--uno-green)', yellow: 'var(--uno-yellow)' };

export function UNOBoard({
  gameState,
  hand,
  playerId,
  onPlayCard,
  onDrawCard,
  onSayUno,
  playError,
}) {
  const [wildCardIndex, setWildCardIndex] = useState(null);

  if (!gameState) return null;

  const topCard = gameState.discardTop;
  const currentColor = gameState.currentColor;
  const currentIndex = gameState.currentPlayerIndex;
  const players = gameState.players || [];
  const isMyTurn = players[currentIndex]?.id === playerId;
  const drawAccumulator = gameState.drawAccumulator || 0;
  const winnerId = gameState.winnerId;

  const canPlay = (card) => {
    if (card.type === 'wild' || card.type === 'wild4') return true;
    if (card.color === currentColor) return true;
    if (topCard.type === 'number' && card.type === 'number' && card.value === topCard.value) return true;
    if (card.type !== 'number' && card.type === topCard.type) return true;
    return false;
  };

  const handlePlay = (cardIndex, card) => {
    if (card.type === 'wild' || card.type === 'wild4') {
      setWildCardIndex(cardIndex);
      return;
    }
    onPlayCard(cardIndex, null);
  };

  const confirmWild = (color) => {
    if (wildCardIndex != null) {
      onPlayCard(wildCardIndex, color);
      setWildCardIndex(null);
    }
  };

  return (
    <div className="uno-board">
      <div className="board-center">
        <div className="board-top">
          <div className="discard-pile">
            {topCard && (
              <Card card={topCard} />
            )}
          </div>
          <div className="current-color" style={{ ['--color']: COLORS[currentColor] || '#888' }}>
            {currentColor && <span>Current color</span>}
          </div>
          {drawAccumulator > 0 && (
            <div className="draw-accumulator">+{drawAccumulator}</div>
          )}
        </div>

        {winnerId && (
          <div className="winner-banner">
            {winnerId === playerId ? 'You win!' : 'Game over'}
          </div>
        )}
      </div>

      {wildCardIndex != null && (
        <div className="wild-overlay">
          <p>Choose color</p>
          <div className="wild-colors">
            {['red', 'blue', 'green', 'yellow'].map((c) => (
              <button
                key={c}
                type="button"
                className="wild-btn"
                style={{ background: COLORS[c] }}
                onClick={() => confirmWild(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <button type="button" className="wild-cancel" onClick={() => setWildCardIndex(null)}>Cancel</button>
        </div>
      )}

      <div className="hand-area">
        {playError && <p className="play-error">{playError}</p>}
        <div className={`hand ${hand.length > 12 ? 'hand-large' : ''}`}>
          {hand.map((card, i) => {
            const cardPlayable = isMyTurn && canPlay(card);
            return (
              <button
                key={i}
                type="button"
                className="card-btn"
                disabled={!isMyTurn || !cardPlayable}
                onClick={() => handlePlay(i, card)}
              >
                <Card card={card} />
              </button>
            );
          })}
        </div>
        <div className="hand-actions">
          {isMyTurn && (
            <>
              <button type="button" className="draw-btn" onClick={onDrawCard}>
                Draw
              </button>
              {hand.length === 2 && (
                <button type="button" className="uno-btn" onClick={onSayUno}>
                  UNO
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
