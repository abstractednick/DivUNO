/**
 * UNO game engine: deck, deal, play validation, turn order.
 * Standard 108-card deck; 7 cards per player; 2–6 players.
 */

const COLORS = ['red', 'blue', 'green', 'yellow'];
const WILD_COLORS = [...COLORS];

function buildDeck() {
  const deck = [];
  for (const color of COLORS) {
    deck.push({ type: 'number', color, value: 0 });
    for (let i = 1; i <= 9; i++) {
      deck.push({ type: 'number', color, value: i });
      deck.push({ type: 'number', color, value: i });
    }
    deck.push({ type: 'skip', color });
    deck.push({ type: 'skip', color });
    deck.push({ type: 'reverse', color });
    deck.push({ type: 'reverse', color });
    deck.push({ type: 'draw2', color });
    deck.push({ type: 'draw2', color });
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ type: 'wild' });
    deck.push({ type: 'wild4' });
  }
  return deck;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function canPlay(card, topCard, currentColor) {
  const effectiveColor = topCard.color || currentColor;
  if (card.type === 'wild' || card.type === 'wild4') return true;
  if (card.color === effectiveColor) return true;
  if (topCard.type === 'number' && card.type === 'number' && card.value === topCard.value) return true;
  if (card.type === topCard.type && card.type !== 'number') return true;
  return false;
}

export class GameEngine {
  constructor() {
    this.deck = [];
    this.discard = [];
    this.players = [];
    this.currentPlayerIndex = 0;
    this.direction = 1;
    this.currentColor = null;
    this.drawAccumulator = 0;
    this.started = false;
    this.winnerId = null;
  }

  addPlayer(id, name) {
    if (this.players.length >= 6) return false;
    this.players.push({ id, name, cards: [], saidUno: false });
    return true;
  }

  removePlayer(id) {
    const idx = this.players.findIndex((p) => p.id === id);
    if (idx === -1) return;
    this.players.splice(idx, 1);
    if (this.started) {
      if (this.currentPlayerIndex >= this.players.length) this.currentPlayerIndex = 0;
      if (this.players.length < 2) this.started = false;
    }
  }

  start() {
    if (this.players.length < 2 || this.started) return false;
    this.deck = shuffle(buildDeck());
    this.discard = [];
    this.currentPlayerIndex = 0;
    this.direction = 1;
    this.drawAccumulator = 0;
    this.started = true;
    this.winnerId = null;

    const cardsPerPlayer = 7;
    for (const p of this.players) {
      p.cards = this.deck.splice(0, cardsPerPlayer);
      p.saidUno = false;
    }

    let top = this.deck.pop();
    while (top.type === 'wild' || top.type === 'wild4') {
      this.deck.push(top);
      this.deck = shuffle(this.deck);
      top = this.deck.pop();
    }
    this.discard.push(top);
    this.currentColor = top.color;
    if (top.type === 'reverse') this.direction = -1;
    if (top.type === 'skip') this.advanceTurn();
    if (top.type === 'draw2') this.drawAccumulator += 2;
    return true;
  }

  advanceTurn() {
    this.currentPlayerIndex = (this.currentPlayerIndex + this.direction + this.players.length) % this.players.length;
  }

  drawFromDeck(count = 1) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (this.deck.length === 0) {
        const top = this.discard.pop();
        this.deck = shuffle(this.discard);
        this.discard = [top];
      }
      if (this.deck.length > 0) drawn.push(this.deck.pop());
    }
    return drawn;
  }

  playCard(playerId, cardIndex, wildColor = null) {
    const player = this.players.find((p) => p.id === playerId);
    if (!player || this.currentPlayerIndex !== this.players.findIndex((p) => p.id === playerId)) return { ok: false, reason: 'not your turn' };
    if (cardIndex < 0 || cardIndex >= player.cards.length) return { ok: false, reason: 'invalid card' };

    const card = player.cards[cardIndex];
    const topCard = this.discard[this.discard.length - 1];
    if (!canPlay(card, topCard, this.currentColor)) return { ok: false, reason: 'card cannot be played' };

    if (card.type === 'wild' || card.type === 'wild4') {
      if (!wildColor || !WILD_COLORS.includes(wildColor)) return { ok: false, reason: 'choose a color for wild' };
    }

    player.cards.splice(cardIndex, 1);
    player.saidUno = false;

    const played = { ...card };
    if (played.type === 'wild' || played.type === 'wild4') played.color = wildColor;
    this.discard.push(played);
    this.currentColor = played.color;

    if (player.cards.length === 0) {
      this.winnerId = playerId;
      return { ok: true, winnerId: playerId, played };
    }

    if (played.type === 'skip') this.advanceTurn();
    else if (played.type === 'reverse') this.direction *= -1;
    else if (played.type === 'draw2') this.drawAccumulator += 2;
    else if (played.type === 'wild4') this.drawAccumulator += 4;

    this.advanceTurn();

    if (this.drawAccumulator > 0) {
      const next = this.players[this.currentPlayerIndex];
      const toDraw = this.drawAccumulator;
      this.drawAccumulator = 0;
      next.cards.push(...this.drawFromDeck(toDraw));
      this.advanceTurn();
    }

    return { ok: true, played };
  }

  drawCard(playerId) {
    const idx = this.players.findIndex((p) => p.id === playerId);
    if (idx === -1 || this.currentPlayerIndex !== idx) return { ok: false };
    const player = this.players[idx];
    if (this.drawAccumulator > 0) {
      const toDraw = this.drawAccumulator;
      this.drawAccumulator = 0;
      player.cards.push(...this.drawFromDeck(toDraw));
      this.advanceTurn();
      return { ok: true, drew: toDraw, mustSkipPlay: true };
    }
    const drawn = this.drawFromDeck(1);
    player.cards.push(...drawn);
    this.advanceTurn();
    return { ok: true, drew: 1, cards: drawn };
  }

  /** Public state only exposes card counts for others; actual hands are sent per-socket in getHand(). */
  getPublicState() {
    const topCard = this.discard[this.discard.length - 1];
    return {
      discardTop: topCard,
      currentColor: this.currentColor,
      currentPlayerIndex: this.currentPlayerIndex,
      direction: this.direction,
      drawAccumulator: this.drawAccumulator,
      deckCount: this.deck.length,
      started: this.started,
      winnerId: this.winnerId,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        cardCount: p.cards.length,
        saidUno: p.saidUno,
      })),
    };
  }

  getHand(playerId) {
    const p = this.players.find((x) => x.id === playerId);
    return p ? p.cards : [];
  }

  setUno(playerId) {
    const p = this.players.find((x) => x.id === playerId);
    if (p && p.cards.length === 1) p.saidUno = true;
  }
}
