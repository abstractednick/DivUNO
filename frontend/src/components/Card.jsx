const COLOR_MAP = {
  red: 'var(--uno-red)',
  blue: 'var(--uno-blue)',
  green: 'var(--uno-green)',
  yellow: 'var(--uno-yellow)',
};

const SKIP_SYMBOL = '⊘';
const REVERSE_SYMBOL = '⇄';
const DRAW2_SYMBOL = '+2';

export function Card({ card, small }) {
  if (!card) return <div className="uno-card uno-card-empty" />;
  const isWild = card.type === 'wild' || card.type === 'wild4';
  const color = card.color ? COLOR_MAP[card.color] : null;

  return (
    <div
      className={`uno-card ${small ? 'uno-card-small' : ''} ${isWild ? 'uno-card-wild' : ''}`}
      style={!isWild && color ? { ['--uno-color']: color } : undefined}
    >
      <div className="uno-card-inner">
        {isWild ? (
          <div className="uno-card-wild-content">
            <span className="uno-card-wild-title">{card.type === 'wild4' ? 'WILD DRAW 4' : 'WILD'}</span>
            <div className="uno-card-wild-dots">
              <span className="uno-dot uno-dot-red" />
              <span className="uno-dot uno-dot-blue" />
              <span className="uno-dot uno-dot-green" />
              <span className="uno-dot uno-dot-yellow" />
            </div>
          </div>
        ) : (
          <>
            <div className="uno-card-color-band" />
            <span className="uno-card-corner uno-card-tl">{card.type === 'number' ? card.value : (card.type === 'skip' ? SKIP_SYMBOL : card.type === 'reverse' ? REVERSE_SYMBOL : DRAW2_SYMBOL)}</span>
            <span className="uno-card-corner uno-card-br">{card.type === 'number' ? card.value : (card.type === 'skip' ? SKIP_SYMBOL : card.type === 'reverse' ? REVERSE_SYMBOL : DRAW2_SYMBOL)}</span>
            <span className={`uno-card-center ${card.type === 'number' ? 'uno-card-number' : 'uno-card-action'}`}>
              {card.type === 'number' && card.value}
              {card.type === 'skip' && <span className="uno-symbol-skip">{SKIP_SYMBOL}</span>}
              {card.type === 'reverse' && <span className="uno-symbol-reverse">{REVERSE_SYMBOL}</span>}
              {card.type === 'draw2' && <span className="uno-symbol-draw2">{DRAW2_SYMBOL}</span>}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
