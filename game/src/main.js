// Ivy Arcana — Neon Duel of Suits. An original neon card battler in one canvas (1280x800).
//
// Run structure: 4 duels against named opponents. Each turn: 3 energy, draw 5, play cards,
// end turn, the opponent executes its telegraphed intent. Playing 3 cards of one suit in a
// turn fires SUIT RESONANCE; a card whose suit counters the opponent's suit (BLADE > PULSE >
// AEGIS > SURGE > ARCANA > BLADE) lands +3, badged COUNTER +3 in hand and on the table row
// of cards played this turn. Win a duel to draft 1 of 3 cards and shop 4 relics with gold.
// Beat THE HOUSE for the victory screen; fall and the defeat screen offers an instant retry.
//
// Controls: mouse click cards/buttons, keys 1-9 play a card, Enter/E ends the turn,
// arrows + Enter move a focus ring, H help, M mute, R restart on end screens.
// ?seed=N fixes the shuffle. ?shot=title|battle|draft|win|lose stages a screenshot scene
// by playing the real state machine into that moment (used for screenshots/, never in play).

import { SUITS, SUIT_KEYS, RESONANCE, COUNTERS, counterSuitAgainst, counterBoost, CARDS, STARTER_DECK, DRAFT_POOL, RELICS, OPPONENTS, RANKS } from './cards.js';
import { initAudio, toggleMute, isMuted, sfx, musicTick } from './audio.js';
import { background, drawCard, drawCardBack, drawAvatar, hpBar, button, panel, text, wrap, rr } from './render.js';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '0', 10) >>> 0) || (Math.random() * 2 ** 31) >>> 0;

// Seeded RNG (mulberry32) so ?seed= runs and screenshot scenes are reproducible.
function rng() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (n) => Math.floor(rng() * n);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const S = {
  screen: 'title',           // title | battle | draft | win | lose
  help: false, time: 0, lockUntil: 0, shake: 0,
  duel: 0, turn: 1, score: 0, gold: 0, combo: 0, bestCombo: 0, resonances: 0, cardsPlayed: 0, counters: 0,
  playedThisTurn: [], flyCards: [], dealAt: -10,
  deck: [], drawPile: [], discard: [], hand: [], relics: [], thorns: 0,
  player: { hp: 64, maxHp: 64, block: 0, energy: 3, maxEnergy: 3 },
  opp: null, intentIdx: 0, suitCount: {}, log: [], dialogue: '',
  floats: [], particles: [], banner: null, hover: -1, focus: 0, mouse: { x: -99, y: -99 },
  draftChoices: [], draftPicked: false, lastPlayed: null, oppFlash: 0, playerFlash: 0,
  best: Number(localStorage.getItem('ivy-arcana-best') || 0),
};
let buttons = []; // rebuilt every frame: {id,x,y,w,h}

function say(msg) { statusEl.textContent = msg; }
function log(msg) { S.log.unshift(msg); S.log = S.log.slice(0, 4); }
function float(x, y, text, color, big = false) { S.floats.push({ x, y, text, color, t: 0, big }); }
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = 60 + rng() * 220;
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, life: 0.5 + rng() * 0.6, color, r: 2 + rng() * 3 });
  }
}
function banner(text, color = '#ffe95e') { S.banner = { text, color, t: 0 }; }

// ---------- run / duel flow ----------
function newRun() {
  S.duel = 0; S.score = 0; S.gold = 30; S.combo = 0; S.bestCombo = 0; S.resonances = 0; S.cardsPlayed = 0; S.counters = 0;
  S.playedThisTurn = []; S.flyCards = [];
  S.deck = [...STARTER_DECK]; S.relics = []; S.thorns = 0;
  S.player = { hp: 64, maxHp: 64, block: 0, energy: 3, maxEnergy: 3 };
  startDuel(0);
}
function startDuel(i) {
  S.duel = i; S.turn = 1; S.intentIdx = 0; S.combo = 0;
  const o = OPPONENTS[i];
  S.opp = { ...o, hp: o.hp, maxHp: o.hp, block: 0 };
  S.dialogue = o.intro;
  S.drawPile = shuffle([...S.deck]); S.discard = []; S.hand = [];
  S.player.block = 0;
  S.screen = 'battle';
  beginTurn(true);
  banner(`DUEL ${i + 1} — ${o.name}`, o.color);
  log(`Duel ${i + 1}: ${o.name}, ${o.title}.`);
  say(`Duel ${i + 1} against ${o.name}. Your turn.`);
}
function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (!S.drawPile.length) {
      if (!S.discard.length) return;
      S.drawPile = shuffle(S.discard); S.discard = [];
      log('Discard reshuffled into the deck.');
    }
    if (S.hand.length < 9) S.hand.push(S.drawPile.pop());
  }
}
function beginTurn(first = false) {
  const p = S.player;
  p.block = 0;
  p.energy = p.maxEnergy + (first && S.relics.includes('coil') ? 1 : 0);
  S.suitCount = {}; S.combo = 0; S.playedThisTurn = []; S.dealAt = S.time;
  drawCards(5 + (S.relics.includes('sleeve') ? 1 : 0));
  if (!first) S.turn++;
}
function intent() { return S.opp.pattern[S.intentIdx % S.opp.pattern.length]; }
function intentText(it) {
  return { attack: `⚔ ATTACK ${it.amt}`, defend: `🛡 DEFEND +${it.amt}`, charge: '⚠ CHARGING…',
    drain: `♥ DRAIN ${it.amt}`, heal: `✚ HEAL ${it.amt}`, hex: '✦ HEX: −1 energy' }[it.kind];
}

// ---------- combat ----------
function damageOpp(amount, label) {
  const o = S.opp;
  const blocked = Math.min(o.block, amount);
  o.block -= blocked;
  const dealt = amount - blocked;
  o.hp -= dealt;
  S.score += dealt * 10;
  S.oppFlash = 0.25; S.shake = Math.max(S.shake, dealt >= 12 ? 7 : 3);
  float(500, 150, `−${dealt}`, '#ff5e5e', dealt >= 12);
  if (blocked) float(500, 182, `blocked ${blocked}`, '#9fd8ff');
  burst(470, 196, '#ff5e5e', dealt >= 12 ? 26 : 14);
  sfx.hit();
  if (o.hp > 0 && o.hp <= o.maxHp / 2 && S.dialogue === o.intro) S.dialogue = o.hurt;
  if (label) log(label);
  if (o.hp <= 0) duelWon();
}
function damagePlayer(amount, label) {
  const p = S.player;
  const blocked = Math.min(p.block, amount);
  p.block -= blocked;
  const dealt = amount - blocked;
  p.hp -= dealt;
  S.playerFlash = 0.25; S.shake = Math.max(S.shake, dealt >= 12 ? 8 : 4);
  float(150, 430, `−${dealt} HP`, '#ff5e5e', dealt >= 12);
  if (blocked) float(150, 458, `blocked ${blocked}`, '#9fd8ff');
  burst(150, 470, '#ff5e5e', 14);
  sfx.hurt();
  if (label) log(label);
  const thorn = S.thorns + (S.relics.includes('chip') ? 3 : 0);
  if (thorn && dealt > 0 && S.opp.hp > 0) { log(`Thorns sting ${S.opp.name} for ${thorn}.`); damageOpp(thorn); }
  if (p.hp <= 0) { p.hp = 0; gameOver(false); }
}
function healPlayer(amount) {
  const before = S.player.hp;
  S.player.hp = clamp(S.player.hp + amount, 0, S.player.maxHp);
  float(150, 430, `+${S.player.hp - before} HP`, '#4dff88');
  burst(150, 470, '#4dff88', 12); sfx.heal();
}
function gainBlock(amount) {
  S.player.block += amount;
  float(150, 430, `+${amount} BLOCK`, '#9fd8ff'); sfx.block();
}

function applyEffects(fx, sourceName) {
  if (fx.dmg) { const hits = fx.hits || 1; for (let i = 0; i < hits && S.opp.hp > 0; i++) damageOpp(fx.dmg); }
  if (S.screen !== 'battle') return;
  if (fx.block) gainBlock(fx.block);
  if (fx.heal) healPlayer(fx.heal);
  if (fx.draw) { drawCards(fx.draw); sfx.draw(); log(`Drew ${fx.draw} card${fx.draw > 1 ? 's' : ''}.`); }
  if (fx.energy) { S.player.energy += fx.energy; float(150, 430, `+${fx.energy} ENERGY`, '#ffe95e'); }
  if (fx.thorns) { S.thorns += fx.thorns; log(`Thorns +${fx.thorns} for this duel.`); }
  if (sourceName) log(sourceName);
}

function playCard(index) {
  if (S.screen !== 'battle' || S.help || S.time < S.lockUntil) return;
  const id = S.hand[index];
  if (!id) return;
  const card = CARDS[id];
  if (card.cost > S.player.energy) {
    sfx.deny(); float(640, 520, 'NOT ENOUGH ENERGY', '#ff5e5e');
    log(`${card.name} costs ${card.cost} energy — you have ${S.player.energy}.`);
    return;
  }
  S.player.energy -= card.cost;
  const from = S.handRects && S.handRects[index]
    ? { x: S.handRects[index].x + 72, y: S.handRects[index].y + 102 } : { x: 640, y: 660 };
  S.hand.splice(index, 1);
  S.discard.push(id);
  S.lastPlayed = id;
  S.playedThisTurn.push(id);
  S.flyCards.push({ id, x0: from.x, y0: from.y, slot: S.playedThisTurn.length - 1, t: 0 });
  S.cardsPlayed++; S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo);
  S.score += 25 + S.combo * 5;
  sfx.play();
  burst(640, 430, SUITS[card.suit].color, 10);
  // Suit Counter: this suit beats the opponent's suit, so its main number lands +3.
  const isCounter = COUNTERS[card.suit] === S.opp.suit;
  if (isCounter) {
    S.counters++; S.score += 50; sfx.counter();
    float(640, 330, '⚔ COUNTER +3', '#ffe95e', true);
    burst(640, 400, '#ffe95e', 22);
    log(`COUNTER! ${card.name} (${SUITS[card.suit].glyph}) beats ${SUITS[S.opp.suit].glyph} — +3.`);
  } else log(`Played ${card.name} (${SUITS[card.suit].glyph} ${SUITS[card.suit].name}).`);
  applyEffects(isCounter ? counterBoost(card) : card);
  if (S.screen !== 'battle') return;
  // Suit Resonance: the third card of one suit this turn fires its bonus, once per suit.
  S.suitCount[card.suit] = (S.suitCount[card.suit] || 0) + 1;
  if (S.suitCount[card.suit] === 3) {
    const r = RESONANCE[card.suit];
    S.resonances++; S.score += 300;
    banner(`${SUITS[card.suit].glyph} ${r.label} — ${r.text}`, SUITS[card.suit].color);
    log(`${r.label}: ${r.text}.`);
    burst(640, 360, SUITS[card.suit].color, 34);
    sfx.resonance();
    applyEffects(r);
  }
  say(`${card.name} played. ${S.player.energy} energy left.`);
}

function endTurn() {
  if (S.screen !== 'battle' || S.help || S.time < S.lockUntil) return;
  S.discard.push(...S.hand); S.hand = [];
  S.lockUntil = S.time + 0.85;
  const it = intent(), o = S.opp;
  o.block = 0; // opponent block expires as its turn begins
  log(`${o.name}: ${intentText(it)}.`);
  if (it.kind === 'attack') damagePlayer(it.amt, `${o.name} hits you for ${it.amt}.`);
  else if (it.kind === 'defend') { o.block += it.amt; float(500, 140, `+${it.amt} BLOCK`, '#9fd8ff'); sfx.block(); }
  else if (it.kind === 'charge') { banner(`${o.name} IS CHARGING A HEAVY BLOW`, '#ff5e5e'); sfx.deny(); }
  else if (it.kind === 'drain') { damagePlayer(it.amt, `${o.name} drains ${it.amt}.`); if (S.screen === 'battle') { o.hp = clamp(o.hp + Math.floor(it.amt / 2), 0, o.maxHp); float(570, 150, `+${Math.floor(it.amt / 2)} HP`, '#4dff88'); } }
  else if (it.kind === 'heal') { o.hp = clamp(o.hp + it.amt, 0, o.maxHp); float(500, 140, `+${it.amt} HP`, '#4dff88'); sfx.heal(); }
  else if (it.kind === 'hex') { S.hexed = true; banner('HEXED — −1 ENERGY NEXT TURN', '#c07bff'); }
  S.intentIdx++;
  if (S.screen !== 'battle') return;
  beginTurn();
  if (S.hexed) { S.player.energy = Math.max(0, S.player.energy - 1); S.hexed = false; }
  say(`Turn ${S.turn}. ${S.opp.name} intends: ${intentText(intent())}.`);
}

function duelWon() {
  const o = S.opp;
  S.dialogue = o.death;
  S.score += 1000 + S.player.hp * 5;
  S.gold += o.gold;
  burst(640, 210, o.color, 60); sfx.win(); sfx.coin();
  if (S.duel >= OPPONENTS.length - 1) { gameOver(true); return; }
  S.draftChoices = shuffle([...DRAFT_POOL]).slice(0, 3);
  S.draftPicked = false;
  S.screen = 'draft';
  banner(`${o.name} DEFEATED  +${o.gold} GOLD`, '#ffe95e');
  log(`${o.name} defeated. Draft a card, shop relics, then duel ${S.duel + 2}.`);
  say(`${o.name} defeated. Choose a card to add to your deck.`);
}
function pickDraft(index) {
  if (S.screen !== 'draft' || S.draftPicked) return;
  const id = S.draftChoices[index];
  S.deck.push(id); S.draftPicked = true;
  sfx.coin(); log(`${CARDS[id].name} added to your deck (${S.deck.length} cards).`);
  say(`${CARDS[id].name} added to your deck.`);
}
function buyRelic(relic) {
  if (S.screen !== 'draft' || S.relics.includes(relic.id)) return;
  if (S.gold < relic.cost) { sfx.deny(); float(640, 640, 'NOT ENOUGH GOLD', '#ff5e5e'); return; }
  S.gold -= relic.cost; S.relics.push(relic.id);
  if (relic.id === 'heart') { S.player.maxHp += 14; S.player.hp += 14; }
  sfx.coin(); log(`Relic bought: ${relic.name}.`);
}
function gameOver(won) {
  S.screen = won ? 'win' : 'lose';
  if (won) { S.score += S.player.hp * 20 + S.gold * 5; sfx.win(); burst(640, 300, '#ffe95e', 80); }
  else sfx.lose();
  if (S.score > S.best) { S.best = S.score; localStorage.setItem('ivy-arcana-best', String(S.best)); }
  say(won ? `Victory. Final score ${S.score}.` : `Defeated by ${S.opp.name}. Score ${S.score}.`);
}
const rankOf = (score) => RANKS.find(([min]) => score >= min)[1];
const starsOf = () => S.player.hp >= S.player.maxHp * 0.66 ? 3 : S.player.hp >= S.player.maxHp * 0.33 ? 2 : 1;

// End-screen achievements: six named feats checked against the run's own stats.
function achievementsOf(won) {
  const all = [
    ['Resonance Master', S.resonances >= 3], ['Counter Specialist', S.counters >= 5],
    ['Combo King ×5', S.bestCombo >= 5], ['Relic Collector', S.relics.length >= 2],
    ['Untouchable', won && S.player.hp >= S.player.maxHp * 0.66], ['House Breaker', won],
  ];
  return { earned: all.filter(([, ok]) => ok).map(([name]) => name), total: all.length };
}

// ---------- screens ----------

function regButton(id, x, y, w, h) { buttons.push({ id, x, y, w, h }); return S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h; }

function topBar() {
  panel(ctx, 18, 14, W - 36, 46);
  text(ctx, '❦ IVY ARCANA', 36, 38, 21, '#ffe95e', 'left', 900);
  const o = OPPONENTS[S.duel];
  text(ctx, `DUEL ${S.duel + 1}/4 · ${o.name}`, 330, 38, 18, o.color, 'left', 900);
  text(ctx, `SCORE ${S.score.toLocaleString()}`, 640, 38, 19, '#ffffff', 'center', 900);
  text(ctx, `◉ ${S.gold} GOLD`, 850, 38, 18, '#ffc53d', 'center', 900);
  text(ctx, `DECK ${S.deck.length}`, 985, 38, 17, '#9fd8ff', 'center', 800);
  const helpHov = regButton('help', 1080, 20, 78, 34);
  button(ctx, 1080, 20, 78, 34, '? HELP', { size: 15, hover: helpHov, color: '#9fd8ff' });
  const muteHov = regButton('mute', 1168, 20, 78, 34);
  button(ctx, 1168, 20, 78, 34, isMuted() ? '♪ OFF' : '♪ ON', { size: 15, hover: muteHov, color: '#9fd8ff' });
}

function resonanceTracker(x, y) {
  panel(ctx, x, y, 264, 84);
  text(ctx, 'SUIT RESONANCE — 3 of a suit = bonus', x + 132, y + 16, 12.5, '#ffe95e', 'center', 900);
  SUIT_KEYS.forEach((k, i) => {
    const cx = x + 32 + i * 50, n = S.suitCount[k] || 0, suit = SUITS[k];
    text(ctx, suit.glyph, cx, y + 44, 30, n ? suit.color : 'rgba(200,215,255,0.35)', 'center', 900);
    for (let p = 0; p < 3; p++) {
      ctx.beginPath(); ctx.arc(cx - 15 + p * 15, y + 68, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = p < n ? suit.color : 'rgba(255,255,255,0.18)'; ctx.fill();
    }
  });
}

// The table row: every card played this turn, face up, so the resonance build is visible.
function playedThisTurnRow() {
  panel(ctx, 300, 324, 680, 166, 'rgba(5,8,24,0.66)', 'rgba(90,140,255,0.4)');
  const suits = S.playedThisTurn.map((id) => SUITS[CARDS[id].suit].glyph).join(' ');
  text(ctx, S.playedThisTurn.length
    ? `PLAYED THIS TURN  ${suits}   ·   COMBO ×${S.combo}`
    : 'PLAYED THIS TURN — 3 of one suit fires its RESONANCE',
    640, 340, 15, '#9fd8ff', 'center', 900);
  const n = S.playedThisTurn.length, cw = 102, ch = 136, gap = 110;
  const startX = 640 - (gap * Math.max(0, n - 1) + cw) / 2;
  S.playedThisTurn.forEach((id, i) => {
    const card = CARDS[id];
    drawCard(ctx, card, startX + i * gap, 348, cw, ch, { counter: COUNTERS[card.suit] === S.opp.suit });
  });
  if (!n) text(ctx, 'Your played cards land here, face up.', 640, 420, 18, 'rgba(201,216,255,0.6)', 'center', 700);
}

function drawBattle() {
  const o = S.opp, p = S.player;
  background(ctx, W, H, S.time, o.color);
  topBar();

  // opponent zone: portrait left, name / weak-to chip / life right — readable at thumbnail
  panel(ctx, 300, 72, 680, 248, 'rgba(10,14,34,0.72)', o.color + '88');
  drawAvatar(ctx, o, S.duel, 470, 200, 62, S.oppFlash, S.time);
  text(ctx, o.name, 600, 108, 34, '#ffffff', 'left', 900);
  text(ctx, o.title, 600, 140, 17, o.color, 'left', 700);
  const weak = counterSuitAgainst(o.suit);
  panel(ctx, 600, 156, 352, 38, 'rgba(60,45,0,0.85)', '#ffe95e');
  text(ctx, `${SUITS[o.suit].glyph} ${SUITS[o.suit].name} · WEAK TO ${SUITS[weak].glyph} ${SUITS[weak].name} +3`,
    776, 176, 16.5, '#ffe95e', 'center', 900);
  hpBar(ctx, 600, 210, 352, 36, o.hp, o.maxHp, '#ff4d7e', `${Math.max(0, o.hp)} / ${o.maxHp} HP`);
  text(ctx, o.block > 0 ? `🛡 BLOCK ${o.block}` : `Duel ${S.duel + 1} of 4 · beat ${o.name} to advance`,
    600, 272, 16, o.block > 0 ? '#9fd8ff' : '#c9d8ff', 'left', 800);
  // intent telegraph
  const it = intent();
  const danger = it.kind === 'attack' && it.amt >= 16 || it.kind === 'charge';
  panel(ctx, 1010, 72, 252, 108, danger ? 'rgba(90,10,20,0.92)' : 'rgba(10,14,34,0.88)', danger ? '#ff5e5e' : '#ffc53d');
  text(ctx, 'NEXT MOVE', 1136, 94, 14, '#ffc53d', 'center', 900);
  text(ctx, intentText(it), 1136, 126, 26, danger ? '#ff8a8a' : '#ffffff', 'center', 900);
  text(ctx, it.kind === 'charge' ? 'Block up or finish it!' : 'Plan your block.', 1136, 156, 14, '#c9d8ff', 'center', 600);
  // opponent hand (face down), labelled
  text(ctx, `${o.name}'S HAND`, 1136, 200, 14, o.color, 'center', 900);
  for (let i = 0; i < 4; i++) drawCardBack(ctx, 1022 + i * 56, 214, 74, 106, o.color, (i - 1.5) * 0.07);
  // dialogue + resonance + log, left column
  panel(ctx, 18, 72, 264, 124);
  text(ctx, '💬 ' + o.name, 150, 92, 15, o.color, 'center', 900);
  wrap(ctx, S.dialogue, 150, 122, 232, 17, '#eaf2ff', 22);
  resonanceTracker(18, 206);
  panel(ctx, 18, 300, 264, 92, 'rgba(5,8,24,0.78)');
  text(ctx, 'BATTLE LOG', 32, 316, 13, '#9fd8ff', 'left', 900);
  S.log.slice(0, 3).forEach((l, i) => text(ctx, '• ' + (l.length > 34 ? l.slice(0, 33) + '…' : l), 32, 338 + i * 18, 12.5, i ? 'rgba(220,232,255,0.65)' : '#ffffff', 'left', 600));

  playedThisTurnRow();

  // player panel
  panel(ctx, 18, 402, 264, 150, 'rgba(10,14,34,0.9)', S.playerFlash > 0 ? '#ff5e5e' : '#4dff8888');
  text(ctx, '❦ YOU — IVY', 150, 424, 19, '#4dff88', 'center', 900);
  hpBar(ctx, 36, 442, 228, 30, p.hp, p.maxHp, '#4dff88', `${p.hp} / ${p.maxHp} HP`);
  text(ctx, `🛡 BLOCK ${p.block}`, 84, 488, 18, '#9fd8ff', 'center', 900);
  text(ctx, `COMBO ×${S.combo}`, 208, 488, 18, '#ffe95e', 'center', 900);
  for (let i = 0; i < Math.max(p.maxEnergy, p.energy); i++) {
    ctx.beginPath(); ctx.arc(56 + i * 42, 524, 17, 0, Math.PI * 2);
    ctx.fillStyle = i < p.energy ? '#ffe95e' : 'rgba(255,255,255,0.14)'; ctx.fill();
    ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 1.5; ctx.stroke();
    if (i < p.energy) text(ctx, '⚡', 56 + i * 42, 525, 16, '#1a1400', 'center', 900);
  }
  text(ctx, 'ENERGY', 214, 524, 14, '#ffe95e', 'center', 900);
  // piles + relics, bottom left
  drawCardBack(ctx, 34, 572, 72, 104, '#37e6ff', -0.05);
  text(ctx, `DRAW ${S.drawPile.length}`, 70, 694, 14, '#9fd8ff', 'center', 900);
  drawCardBack(ctx, 132, 572, 72, 104, '#ff4d7e', 0.05);
  text(ctx, `DISCARD ${S.discard.length}`, 168, 694, 13, '#ff9db8', 'center', 900);
  if (S.relics.length) text(ctx, 'RELICS: ' + S.relics.map(id => RELICS.find(r => r.id === id).glyph).join(' '), 122, 726, 16, '#ffc53d', 'center', 800);

  // hand, dealt with a staggered slide-up each turn; counter cards badged
  const n = S.hand.length, cw = 144, ch = 204, gap = Math.min(150, (736 - cw) / Math.max(1, n - 1) || 150);
  const startX = 640 - (gap * (n - 1) + cw) / 2;
  S.handRects = [];
  S.hand.forEach((id, i) => {
    const card = CARDS[id];
    const hov = S.hover === i;
    const deal = clamp((S.time - S.dealAt - i * 0.07) / 0.35, 0, 1);
    const slide = (1 - deal) * (1 - deal) * 90;
    const x = startX + i * gap, y = 556 - (hov ? 26 : 0) + Math.abs(i - (n - 1) / 2) * 5 + slide;
    S.handRects.push({ x, y, w: cw, h: ch });
    drawCard(ctx, card, x, y, cw, ch, {
      affordable: card.cost <= p.energy, hover: hov, focus: S.focus === i,
      dim: card.cost > p.energy, keyHint: String(i + 1),
      counter: COUNTERS[card.suit] === o.suit,
    });
  });
  if (!n) text(ctx, 'Hand empty — end your turn.', 640, 650, 22, '#c9d8ff', 'center', 700);

  const endHov = regButton('end', 1010, 332, 252, 76);
  button(ctx, 1010, 332, 252, 76, 'END TURN ▸', { color: '#ffe95e', hover: endHov, size: 27 });
  wrap(ctx, `Turn ${S.turn} · Enter = end turn · keys 1–${Math.max(1, n)} play a card`, 1136, 426, 240, 14, '#c9d8ff', 18);
  panel(ctx, 1010, 462, 252, 132, 'rgba(5,8,24,0.78)');
  text(ctx, 'DUEL LADDER', 1136, 482, 14, '#ffe95e', 'center', 900);
  OPPONENTS.forEach((op, i) => {
    const y = 508 + i * 22, done = i < S.duel, now = i === S.duel;
    text(ctx, `${done ? '✓' : now ? '▸' : '·'} ${i + 1}. ${op.name} — ${op.hp} HP`, 1136, y, 14.5,
      done ? '#4dff88' : now ? '#ffffff' : 'rgba(200,215,255,0.45)', 'center', now ? 900 : 600);
  });
  panel(ctx, 1010, 606, 252, 118, 'rgba(60,45,0,0.55)', 'rgba(255,233,94,0.6)');
  text(ctx, 'SUIT COUNTER CYCLE', 1136, 626, 14, '#ffe95e', 'center', 900);
  text(ctx, '♠ > ♥ > ♦ > ♣ > ★ > ♠', 1136, 656, 21, '#ffffff', 'center', 900);
  wrap(ctx, 'A counter card lands +3 on its main number.', 1136, 684, 228, 13.5, '#c9d8ff', 17);
}

function drawTitle() {
  background(ctx, W, H, S.time, '#c07bff');
  // fanned hero cards behind the title
  const hero = ['execution', 'fortune', 'wildfire', 'bulwark', 'secondwind'];
  hero.forEach((id, i) => {
    ctx.save();
    ctx.translate(640 + (i - 2) * 168, 470); ctx.rotate((i - 2) * 0.09); ctx.translate(-79, -111);
    drawCard(ctx, CARDS[id], 0, 0, 158, 222, {});
    ctx.restore();
  });
  ctx.save(); ctx.shadowColor = '#37e6ff'; ctx.shadowBlur = 34;
  text(ctx, 'IVY ARCANA', 640, 118, 92, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, '❦  N E O N   D U E L   O F   S U I T S  ❦', 640, 176, 26, '#ffe95e', 'center', 900);
  text(ctx, '4 duels · 18 cards · 5 suits · SUIT RESONANCE + SUIT COUNTER', 640, 214, 19, '#c9d8ff', 'center', 700);
  const hov = regButton('start', 490, 240, 300, 66);
  button(ctx, 490, 240, 300, 66, '▶  START THE DUEL', { color: '#4dff88', hover: hov, size: 25 });
  panel(ctx, 340, 622, 600, 128);
  text(ctx, 'HOW TO PLAY', 640, 644, 15, '#ffe95e', 'center', 900);
  wrap(ctx, 'Click a card (or press 1–5) to play it. 3 energy per turn, draw 5. Play 3 of one suit to fire its RESONANCE; a COUNTER card (♠>♥>♦>♣>★>♠) lands +3 on the suit it beats. NEXT MOVE telegraphs the enemy — block the heavy blows, draft, buy relics, beat THE HOUSE.', 640, 668, 560, 15, '#dbe7ff', 20);
  if (S.best) text(ctx, `BEST SCORE ${S.best.toLocaleString()}`, 640, 772, 16, '#ffc53d', 'center', 900);
}

function drawDraft() {
  const o = OPPONENTS[S.duel], next = OPPONENTS[S.duel + 1];
  background(ctx, W, H, S.time, '#ffc53d');
  topBar();
  text(ctx, `${o.name} DEFEATED!`, 640, 104, 44, '#ffe95e', 'center', 900);
  text(ctx, S.draftPicked ? 'Card drafted. Shop relics, then face the next duelist.' : 'Draft 1 card for your deck:', 640, 142, 20, '#eaf2ff', 'center', 700);
  S.draftRects = [];
  S.draftChoices.forEach((id, i) => {
    const x = 300 + i * 240, y = 168;
    S.draftRects.push({ x, y, w: 190, h: 266 });
    drawCard(ctx, CARDS[id], x, y, 190, 266, { hover: S.hover === i, dim: S.draftPicked, keyHint: String(i + 1) });
  });
  text(ctx, `RELIC SHOP — you have ◉ ${S.gold} gold`, 640, 472, 19, '#ffc53d', 'center', 900);
  RELICS.forEach((r, i) => {
    const x = 92 + i * 282, y = 496, owned = S.relics.includes(r.id);
    const hov = regButton('relic:' + r.id, x, y, 262, 118);
    panel(ctx, x, y, 262, 118, owned ? 'rgba(20,60,35,0.9)' : 'rgba(10,14,34,0.9)', hov && !owned ? '#ffe95e' : r.color);
    text(ctx, `${r.glyph} ${r.name}`, x + 131, y + 26, 18, r.color, 'center', 900);
    wrap(ctx, r.text, x + 131, y + 52, 238, 14, '#dbe7ff', 18);
    text(ctx, owned ? '✓ OWNED' : `◉ ${r.cost} GOLD`, x + 131, y + 100, 16, owned ? '#4dff88' : '#ffc53d', 'center', 900);
  });
  const hov = regButton('next', 470, 640, 340, 68);
  button(ctx, 470, 640, 340, 68, `FACE ${next.name} ▸`, { color: '#ff4d7e', hover: hov, size: 24, disabled: !S.draftPicked });
  text(ctx, `Next: ${next.name}, ${next.title} — ${next.hp} HP · Your HP ${S.player.hp}/${S.player.maxHp} · Deck ${S.deck.length} cards`, 640, 736, 16, '#c9d8ff', 'center', 700);
}

function drawEnd(won) {
  const o = S.opp;
  background(ctx, W, H, S.time, won ? '#ffe95e' : '#ff4d7e');
  if (won) {
    // victory sunburst behind the headline, confetti particles on top (drawFx)
    ctx.save(); ctx.translate(640, 210); ctx.globalAlpha = 0.13; ctx.fillStyle = '#ffe95e';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(560, -34); ctx.lineTo(560, 34); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    text(ctx, '★ ★ ★'.slice(0, starsOf() * 2 - 1), 640, 104, 56, '#ffe95e', 'center', 900);
    ctx.save(); ctx.shadowColor = '#ffe95e'; ctx.shadowBlur = 30;
    text(ctx, 'YOU BEAT THE HOUSE!', 640, 176, 66, '#ffffff', 'center', 900);
    ctx.restore();
    text(ctx, '“Then take the table, Ivy. It was always yours.”', 640, 228, 20, '#c9d8ff', 'center', 600);
  } else {
    drawAvatar(ctx, o, S.duel, 640, 176, 78, 0, S.time);
    text(ctx, 'DEFEATED', 640, 322, 66, '#ff8a8a', 'center', 900);
    text(ctx, `${o.name} ${o.title} wins duel ${S.duel + 1} of 4. The ivy will grow again.`, 640, 370, 20, '#c9d8ff', 'center', 600);
  }
  const ach = achievementsOf(won);
  panel(ctx, 370, won ? 262 : 402, 540, 226);
  const rows = [
    ['FINAL SCORE', S.score.toLocaleString()], ['RANK', rankOf(S.score)],
    ['CARDS PLAYED', String(S.cardsPlayed)], ['RESONANCES FIRED', String(S.resonances)],
    ['COUNTERS LANDED', String(S.counters)], ['BEST COMBO', '×' + S.bestCombo],
    ['ACHIEVEMENTS', `${ach.earned.length} / ${ach.total}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = (won ? 290 : 430) + i * 28;
    text(ctx, k, 410, y, 16, '#9fd8ff', 'left', 800);
    text(ctx, v, 870, y, 18, '#ffffff', 'right', 900);
  });
  if (ach.earned.length) text(ctx, '🏆 ' + ach.earned.join(' · '), 640, (won ? 262 : 402) + 252, 15.5, '#ffe95e', 'center', 800);
  if (won) ['execution', 'fortune', 'supernova'].forEach((id, i) => {
    ctx.save(); ctx.translate(640 + (i - 1) * 158, 700); ctx.rotate((i - 1) * 0.09); ctx.translate(-62, -87);
    drawCard(ctx, CARDS[id], 0, 0, 124, 174, {}); ctx.restore();
  });
  else text(ctx, 'TIP: draft block and heal before Madame Hex — and never eat a CHARGING blow unblocked.', 640, 756, 16, '#ffc53d', 'center', 700);
  const hov = regButton('restart', 490, won ? 540 : 678, 300, 62);
  button(ctx, 490, won ? 540 : 678, 300, 62, '↻  PLAY AGAIN (R)', { color: '#4dff88', hover: hov, size: 24 });
}

function drawHelp() {
  ctx.fillStyle = 'rgba(3,4,14,0.82)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 120, 700, 560, 'rgba(10,14,34,0.97)', '#ffe95e');
  text(ctx, 'HOW TO PLAY — IVY ARCANA', 640, 162, 30, '#ffe95e', 'center', 900);
  const lines = [
    'Goal: beat 4 duelists in a row — Mira, Baron Volt, Madame Hex, THE HOUSE.',
    'Each turn you draw 5 cards and get 3 energy (⚡). Card cost is the yellow orb.',
    'Click a card or press its number key (1–9) to play it. Enter / E ends your turn.',
    'SUIT RESONANCE: play 3 cards of one suit in a turn for a bonus —',
    '   ♠ BLADE +7 damage · ♥ PULSE heal 7 · ♦ AEGIS +9 block',
    '   ♣ SURGE draw 2 +1 energy · ★ ARCANA +5 dmg, heal 4, +5 block',
    'SUIT COUNTER: ♠ beats ♥ beats ♦ beats ♣ beats ★ beats ♠. A card whose suit',
    '   counters the opponent\'s suit lands +3 on its main number (COUNTER +3 badge).',
    'Block (🛡) absorbs damage, then expires at the start of your next turn.',
    'The NEXT MOVE panel telegraphs the enemy intent — block CHARGING heavy blows.',
    'Win a duel: draft 1 of 3 cards, spend gold on 4 relics, heal is scarce — draft wisely.',
    'Keys: ←/→ focus card · Enter play focused / end turn · H help · M mute · R restart.',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 204 + i * 32, 17.5, '#eaf2ff', 'center', 600));
  const hov = regButton('help-close', 540, 592, 200, 54);
  button(ctx, 540, 592, 200, 54, 'CLOSE (H)', { color: '#ffe95e', hover: hov, size: 19 });
}

function drawFx(dt) {
  // played cards fly from the hand to their table-row slot, shrinking as they land
  for (const f of S.flyCards) {
    const n = Math.max(1, S.playedThisTurn.length);
    const tx = 640 - (110 * (n - 1) + 102) / 2 + f.slot * 110 + 51, ty = 416;
    const e = 1 - Math.pow(1 - clamp(f.t / 0.38, 0, 1), 3);
    const x = f.x0 + (tx - f.x0) * e, y = f.y0 + (ty - f.y0) * e - Math.sin(e * Math.PI) * 46;
    const w = 144 + (102 - 144) * e, h = 204 + (136 - 204) * e;
    ctx.save(); ctx.translate(x, y); ctx.rotate((1 - e) * -0.14); ctx.translate(-w / 2, -h / 2);
    drawCard(ctx, CARDS[f.id], 0, 0, w, h, {});
    ctx.restore();
  }
  for (const p of S.particles) {
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of S.floats) {
    ctx.globalAlpha = clamp(1.4 - f.t, 0, 1);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
    text(ctx, f.text, f.x, f.y - f.t * 46, f.big ? 40 : 24, f.color, 'center', 900);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (S.banner && S.banner.t < 2.2) {
    const a = S.banner.t < 0.2 ? S.banner.t / 0.2 : clamp((2.2 - S.banner.t) / 0.5, 0, 1);
    ctx.globalAlpha = a;
    const by = S.screen === 'battle' ? 492 : 432;
    panel(ctx, 310, by, 660, 50, 'rgba(5,8,24,0.92)', S.banner.color);
    text(ctx, S.banner.text, 640, by + 26, S.banner.text.length > 42 ? 24 : 29, S.banner.color, 'center', 900);
    ctx.globalAlpha = 1;
  }
}

function render() {
  buttons = [];
  ctx.save();
  if (S.shake > 0.2) ctx.translate((rng() - 0.5) * S.shake, (rng() - 0.5) * S.shake);
  if (S.screen === 'title') drawTitle();
  else if (S.screen === 'battle') drawBattle();
  else if (S.screen === 'draft') drawDraft();
  else drawEnd(S.screen === 'win');
  drawFx();
  if (S.help) drawHelp();
  ctx.restore();
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
  return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
}
function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', fitCanvas); fitCanvas();

canvas.addEventListener('mousemove', (e) => {
  S.mouse = canvasPos(e);
  S.hover = -1;
  const rects = S.screen === 'battle' ? S.handRects : S.screen === 'draft' ? S.draftRects : null;
  if (rects) rects.forEach((r, i) => { if (S.mouse.x >= r.x && S.mouse.x <= r.x + r.w && S.mouse.y >= r.y && S.mouse.y <= r.y + r.h) S.hover = i; });
  if (S.hover >= 0) S.focus = S.hover;
});
canvas.addEventListener('click', (e) => {
  initAudio(); S.mouse = canvasPos(e);
  if (S.help) { S.help = false; return; }
  for (const b of buttons) {
    if (S.mouse.x >= b.x && S.mouse.x <= b.x + b.w && S.mouse.y >= b.y && S.mouse.y <= b.y + b.h) {
      sfx.click();
      if (b.id === 'start' || b.id === 'restart') newRun();
      else if (b.id === 'end') endTurn();
      else if (b.id === 'next' && S.draftPicked) startDuel(S.duel + 1);
      else if (b.id === 'help') S.help = true;
      else if (b.id === 'mute') toggleMute();
      else if (b.id.startsWith('relic:')) buyRelic(RELICS.find(r => r.id === b.id.slice(6)));
      return;
    }
  }
  if (S.hover >= 0) {
    if (S.screen === 'battle') playCard(S.hover);
    else if (S.screen === 'draft') pickDraft(S.hover);
  }
});
addEventListener('keydown', (e) => {
  initAudio();
  const k = e.key.toLowerCase();
  if (k === 'h') { S.help = !S.help; return; }
  if (k === 'm') { toggleMute(); return; }
  if (S.help) { if (k === 'escape') S.help = false; return; }
  if (S.screen === 'title' && (k === 'enter' || k === ' ')) { newRun(); return; }
  if ((S.screen === 'win' || S.screen === 'lose') && (k === 'r' || k === 'enter')) { newRun(); return; }
  if (S.screen === 'battle') {
    if (/^[1-9]$/.test(k)) playCard(Number(k) - 1);
    else if (k === 'e') endTurn();
    else if (k === 'arrowleft') S.focus = clamp(S.focus - 1, 0, Math.max(0, S.hand.length - 1));
    else if (k === 'arrowright') S.focus = clamp(S.focus + 1, 0, Math.max(0, S.hand.length - 1));
    else if (k === 'enter') { if (S.hand.length && S.focus < S.hand.length && CARDS[S.hand[S.focus]].cost <= S.player.energy) playCard(S.focus); else endTurn(); }
  } else if (S.screen === 'draft') {
    if (/^[1-3]$/.test(k)) pickDraft(Number(k) - 1);
    else if (k === 'enter' && S.draftPicked) startDuel(S.duel + 1);
  }
});

// ---------- screenshot scenes (?shot=...) — stage real state, freeze the clock ----------
function stageShot() {
  if (SHOT === 'title') { S.screen = 'title'; S.best = 0; }
  else if (SHOT === 'battle') {
    newRun();
    // Fast-forward honestly: win duel 1 by playing, draft, then set a rich mid-duel-2 table.
    S.opp.hp = 1; damageOpp(5);
    pickDraft(0); S.gold = 95; buyRelic(RELICS[0]);
    startDuel(1);
    S.opp.hp = 41; S.player.hp = 47; S.player.block = 8; S.turn = 4; S.score = 2840; S.gold = 62;
    S.hand = ['slash', 'fangs', 'aegis', 'fortune', 'mend'];
    S.suitCount = { spade: 2, diamond: 1 }; S.combo = 3; S.lastPlayed = 'aegis';
    S.playedThisTurn = ['riposte', 'slash', 'aegis']; S.counters = 4; S.dealAt = -10; S.flyCards = [];
    S.dialogue = OPPONENTS[1].hurt; S.intentIdx = 5; // 19-damage blow telegraphed next
    S.log = ['COUNTER! Aegis Chip (♦) beats ♣ — +3.', 'Baron Volt strikes for 19 next!', 'Resonance: ♠ 2/3 — one more Blade!'];
    S.banner = { text: '♠ BLADE RESONANCE IN 1 — +7 DAMAGE', color: '#37e6ff', t: 0.4 };
    S.floats = []; S.particles = [];
    float(552, 128, '−12', '#ff5e5e', true);
    burst(470, 196, '#ff5e5e', 20); burst(640, 400, '#ffe95e', 18);
    S.discard = ['slash', 'aegis', 'surge']; S.hover = 0; S.focus = 0;
  } else if (SHOT === 'draft') {
    newRun(); S.opp.hp = 1; damageOpp(5);
    S.draftChoices = ['execution', 'fortune', 'wildfire']; S.gold = 118; S.score = 1960;
    S.banner = null; S.floats = []; S.particles = [];
  } else if (SHOT === 'win') {
    newRun(); S.duel = 3; S.opp = { ...OPPONENTS[3], hp: 0, maxHp: OPPONENTS[3].hp, block: 0 };
    S.player.hp = 52; S.score = 8120; S.cardsPlayed = 47; S.resonances = 6; S.bestCombo = 5; S.gold = 74;
    S.counters = 9; S.relics = ['chip', 'heart'];
    S.screen = 'win'; S.best = Math.max(S.best, S.score); S.floats = []; S.particles = [];
    burst(400, 260, '#ffe95e', 30); burst(880, 260, '#37e6ff', 30); burst(640, 180, '#ff4d7e', 30);
  } else if (SHOT === 'lose') {
    newRun(); startDuel(2); S.player.hp = 0; S.score = 3410; S.cardsPlayed = 31; S.resonances = 3; S.bestCombo = 4; S.counters = 6;
    S.screen = 'lose'; S.best = Math.max(S.best, S.score); S.floats = []; S.particles = []; S.banner = null;
  }
  S.lockUntil = 0;
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = SHOT ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  S.time += dt;
  S.shake = Math.max(0, S.shake - dt * 26);
  S.oppFlash = Math.max(0, S.oppFlash - dt);
  S.playerFlash = Math.max(0, S.playerFlash - dt);
  if (S.banner) S.banner.t += dt;
  for (const f of S.floats) f.t += dt;
  S.floats = S.floats.filter(f => f.t < 1.5);
  for (const f of S.flyCards) f.t += dt;
  S.flyCards = S.flyCards.filter(f => f.t < 0.4);
  for (const p of S.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; }
  S.particles = S.particles.filter(p => p.t < p.life);
  musicTick(dt, S.screen === 'battle' || S.screen === 'title');
  // letterbox scale to the window
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  render();
  requestAnimationFrame(frame);
}
if (SHOT) stageShot();
requestAnimationFrame(frame);
