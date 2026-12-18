// Ivy Arcana — card pool, suits, opponents, relics. All names and art direction are original.
//
// Two named twists. SUIT RESONANCE: playing three cards of the same suit in a single turn
// fires that suit's resonance bonus (see RESONANCE). SUIT COUNTER: each suit beats the next
// in the cycle BLADE > PULSE > AEGIS > SURGE > ARCANA > BLADE (see COUNTERS) — a card whose
// suit counters the opponent's suit hits for +3 on its main number, badged COUNTER +3 in hand.
// The tracker and the weak-to chip on the table show both live, so every turn is a small
// puzzle: spend energy now, steer toward a resonance, or hold the counter card for the blow?

export const SUITS = {
  spade:   { glyph: '♠', name: 'BLADE',  color: '#37e6ff', dark: '#0b3d4d' },
  heart:   { glyph: '♥', name: 'PULSE',  color: '#ff4d7e', dark: '#4d0f26' },
  diamond: { glyph: '♦', name: 'AEGIS',  color: '#ffc53d', dark: '#4d3605' },
  club:    { glyph: '♣', name: 'SURGE',  color: '#4dff88', dark: '#0a3d1e' },
  star:    { glyph: '★', name: 'ARCANA', color: '#c07bff', dark: '#33104d' },
};
export const SUIT_KEYS = Object.keys(SUITS);

// COUNTERS[a] = the suit a beats. A counter card's main number (damage, block or heal)
// gains +3 against an opponent of the beaten suit; draw/energy cards gain +1 draw instead.
export const COUNTERS = { spade: 'heart', heart: 'diamond', diamond: 'club', club: 'star', star: 'spade' };
export const counterSuitAgainst = (suit) => SUIT_KEYS.find((k) => COUNTERS[k] === suit);
export const counterBoost = (card) => {
  const fx = { ...card };
  if (fx.dmg) fx.dmg += 3;
  else if (fx.block) fx.block += 3;
  else if (fx.heal) fx.heal += 3;
  else fx.draw = (fx.draw || 0) + 1;
  return fx;
};

export const RESONANCE = {
  spade:   { label: 'BLADE RESONANCE',  text: '+7 damage',        dmg: 7 },
  heart:   { label: 'PULSE RESONANCE',  text: 'heal 7',           heal: 7 },
  diamond: { label: 'AEGIS RESONANCE',  text: '+9 block',         block: 9 },
  club:    { label: 'SURGE RESONANCE',  text: 'draw 2, +1 energy', draw: 2, energy: 1 },
  star:    { label: 'ARCANA RESONANCE', text: '+5 dmg, heal 4, +5 block', dmg: 5, heal: 4, block: 5 },
};

// cost = energy. dmg may have hits (multi-strike). rarity: common | rare | epic (border + glow).
export const CARDS = {
  slash:    { name: 'Neon Slash',    suit: 'spade',   cost: 1, rarity: 'common', dmg: 7,  text: 'Deal 7 damage.' },
  fangs:    { name: 'Twin Fangs',    suit: 'spade',   cost: 1, rarity: 'common', dmg: 4, hits: 2, text: 'Deal 4 damage twice.' },
  guillotine:{ name: 'Glass Guillotine', suit: 'spade', cost: 2, rarity: 'rare', dmg: 16, text: 'Deal 16 damage.' },
  riposte:  { name: 'Riposte',       suit: 'spade',   cost: 1, rarity: 'rare',   dmg: 5, block: 5, text: 'Deal 5 damage. Gain 5 block.' },
  execution:{ name: 'Final Verdict', suit: 'spade',   cost: 3, rarity: 'epic',   dmg: 24, text: 'Deal 24 damage.' },
  mend:     { name: 'Pulse Mend',    suit: 'heart',   cost: 1, rarity: 'common', heal: 6, text: 'Heal 6 HP.' },
  siphon:   { name: 'Siphon Kiss',   suit: 'heart',   cost: 1, rarity: 'rare',   dmg: 6, heal: 4, text: 'Deal 6 damage. Heal 4 HP.' },
  secondwind:{ name: 'Second Wind',  suit: 'heart',   cost: 2, rarity: 'rare',   heal: 13, draw: 1, text: 'Heal 13 HP. Draw 1.' },
  aegis:    { name: 'Aegis Chip',    suit: 'diamond', cost: 1, rarity: 'common', block: 8, text: 'Gain 8 block.' },
  bulwark:  { name: 'Bulwark Prime', suit: 'diamond', cost: 2, rarity: 'rare',   block: 17, text: 'Gain 17 block.' },
  mirror:   { name: 'Mirror Ward',   suit: 'diamond', cost: 1, rarity: 'rare',   block: 6, thorns: 4, text: 'Gain 6 block. Thorns 4 this duel.' },
  surge:    { name: 'Surge Tap',     suit: 'club',    cost: 1, rarity: 'common', draw: 2, text: 'Draw 2 cards.' },
  overclock:{ name: 'Overclock',     suit: 'club',    cost: 0, rarity: 'rare',   energy: 1, text: 'Gain 1 energy.' },
  chain:    { name: 'Chain Lightning', suit: 'club',  cost: 2, rarity: 'rare',   dmg: 9, draw: 1, text: 'Deal 9 damage. Draw 1.' },
  wildfire: { name: 'Wildfire Waltz', suit: 'club',   cost: 2, rarity: 'epic',   dmg: 6, hits: 3, text: 'Deal 6 damage 3 times.' },
  starfall: { name: 'Starfall',      suit: 'star',    cost: 2, rarity: 'rare',   dmg: 12, draw: 1, text: 'Deal 12 damage. Draw 1.' },
  fortune:  { name: 'Wheel of Ivy',  suit: 'star',    cost: 1, rarity: 'epic',   dmg: 5, block: 5, heal: 3, draw: 1, text: 'Deal 5, gain 5 block, heal 3, draw 1.' },
  supernova:{ name: 'Supernova',     suit: 'star',    cost: 3, rarity: 'epic',   dmg: 20, heal: 6, text: 'Deal 20 damage. Heal 6 HP.' },
};

export const STARTER_DECK = [
  'slash', 'slash', 'slash', 'slash', 'fangs', 'fangs',
  'aegis', 'aegis', 'aegis', 'mend', 'mend',
  'surge', 'surge', 'starfall',
];
export const DRAFT_POOL = Object.keys(CARDS);

export const RELICS = [
  { id: 'chip',   name: 'Ivory Chip',    cost: 45, glyph: '◉', color: '#ffc53d', text: 'Thorns 3: attackers take 3.' },
  { id: 'heart',  name: 'Neon Heart',    cost: 55, glyph: '♥', color: '#ff4d7e', text: '+14 max HP, heal 14 now.' },
  { id: 'coil',   name: 'Overclock Coil', cost: 65, glyph: '⚡', color: '#4dff88', text: '+1 energy on turn 1 of each duel.' },
  { id: 'sleeve', name: 'Gilded Sleeve', cost: 70, glyph: '♣', color: '#37e6ff', text: 'Draw 1 extra card every turn.' },
];

// intent kinds: attack | defend | charge (big attack next) | drain | heal | hex (you lose energy)
export const OPPONENTS = [
  {
    name: 'MIRA', title: 'the Cardsharp', hp: 44, color: '#37e6ff', suit: 'spade', gold: 55,
    intro: '“Nice deck. Shame it is about to be mine.”',
    hurt: '“Hey! Those cards are marked — by me!”',
    death: '“Outplayed… deal me in again someday.”',
    pattern: [
      { kind: 'attack', amt: 7 }, { kind: 'attack', amt: 9 }, { kind: 'defend', amt: 8 },
      { kind: 'attack', amt: 11 }, { kind: 'charge', amt: 0 }, { kind: 'attack', amt: 16 },
    ],
  },
  {
    name: 'BARON VOLT', title: 'the Storm Broker', hp: 62, color: '#ffc53d', suit: 'club', gold: 70,
    intro: '“I trade in lightning. You are the lightning rod.”',
    hurt: '“My portfolio! My beautiful portfolio!”',
    death: '“The market… corrects… itself…”',
    pattern: [
      { kind: 'attack', amt: 10 }, { kind: 'hex', amt: 1 }, { kind: 'attack', amt: 12 },
      { kind: 'defend', amt: 12 }, { kind: 'charge', amt: 0 }, { kind: 'attack', amt: 19 },
      { kind: 'attack', amt: 10 },
    ],
  },
  {
    name: 'MADAME HEX', title: 'the Velvet Oracle', hp: 80, color: '#ff4d7e', suit: 'heart', gold: 85,
    intro: '“I have seen your hand, darling. All of it.”',
    hurt: '“The cards did not mention this part!”',
    death: '“So the ivy grows over the oracle too…”',
    pattern: [
      { kind: 'drain', amt: 9 }, { kind: 'attack', amt: 13 }, { kind: 'heal', amt: 10 },
      { kind: 'attack', amt: 15 }, { kind: 'defend', amt: 14 }, { kind: 'charge', amt: 0 },
      { kind: 'attack', amt: 22 },
    ],
  },
  {
    name: 'THE HOUSE', title: 'Sovereign of Suits', hp: 104, color: '#c07bff', suit: 'star', gold: 0,
    intro: '“The House always wins. Prove the exception.”',
    hurt: '“Impossible. The odds were engraved in stone.”',
    death: '“Then take the table, Ivy. It was always yours.”',
    pattern: [
      { kind: 'attack', amt: 14 }, { kind: 'defend', amt: 16 }, { kind: 'drain', amt: 12 },
      { kind: 'hex', amt: 1 }, { kind: 'charge', amt: 0 }, { kind: 'attack', amt: 26 },
      { kind: 'attack', amt: 16 }, { kind: 'heal', amt: 12 },
    ],
  },
];

export const RANKS = [
  [9000, 'S — SOVEREIGN OF SUITS'], [7000, 'A — NEON LEGEND'], [5200, 'B — TABLE TERROR'],
  [3600, 'C — CARD SHARK'], [2000, 'D — LUCKY ROOKIE'], [0, 'E — FRESH OFF THE DECK'],
];
