// Canvas rendering for Ivy Arcana: neon-noir table, high-contrast cards, geometric portraits.
// Everything is drawn with paths and text — no image files — so the game is fully offline.

import { SUITS, SUIT_KEYS } from './cards.js';

export const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function panel(ctx, x, y, w, h, fill = 'rgba(10,14,34,0.88)', stroke = 'rgba(90,140,255,0.35)') {
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
export function text(ctx, str, x, y, size, color = '#eaf2ff', align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
export function wrap(ctx, str, x, y, maxW, size, color, lineH = size * 1.25, align = 'center') {
  ctx.font = `600 ${size}px ${FONT}`;
  const words = str.split(' '); const lines = []; let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineH, size, color, align, 600));
  return lines.length;
}

// Neon-noir backdrop: deep gradient, perspective grid floor, suit watermarks, glow orbs.
export function background(ctx, W, H, time, accent = '#37e6ff') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#070818'); g.addColorStop(0.55, '#0a0d2b'); g.addColorStop(1, '#05060f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, c] of [[220, 130, 300, 'rgba(55,230,255,0.13)'], [1060, 110, 320, 'rgba(255,77,126,0.12)'],
                              [640, 760, 420, 'rgba(192,123,255,0.10)']]) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.strokeStyle = 'rgba(80,120,255,0.10)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(i * 80, 470); ctx.lineTo(640 + (i - 8) * 150, H); ctx.stroke(); }
  for (let i = 0; i < 6; i++) { const y = 470 + i * i * 9 + i * 22; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = '#ffffff';
  SUIT_KEYS.forEach((k, i) => {
    ctx.font = `900 190px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(SUITS[k].glyph, 150 + i * 245, 300 + Math.sin(time * 0.5 + i) * 8);
  });
  ctx.restore();
  ctx.strokeStyle = accent; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, W - 12, H - 12); ctx.globalAlpha = 1;
}

const RARITY = { common: '#7fa6d9', rare: '#37e6ff', epic: '#c07bff' };

// One playable card. Big cost orb, huge suit, readable name/numbers/effect at thumbnail size.
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const suit = SUITS[card.suit];
  const { affordable = true, hover = false, focus = false, dim = false, keyHint = null, counter = false } = opts;
  ctx.save();
  if (dim) ctx.globalAlpha = 0.55;
  ctx.shadowColor = hover ? suit.color : 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = hover ? 26 : 12; ctx.shadowOffsetY = hover ? 0 : 6;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#18204a'); g.addColorStop(0.45, suit.dark); g.addColorStop(1, '#0a0e28');
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = focus ? '#ffe95e' : RARITY[card.rarity];
  ctx.lineWidth = focus ? 4 : card.rarity === 'epic' ? 3 : 2; ctx.stroke();
  rr(ctx, x + 5, y + 5, w - 10, h - 10, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();

  // cost orb
  ctx.beginPath(); ctx.arc(x + 24, y + 24, 19, 0, Math.PI * 2);
  ctx.fillStyle = affordable ? '#ffe95e' : '#5a5a6e'; ctx.fill();
  ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(card.cost), x + 24, y + 25, 24, '#1a1400', 'center', 900);
  text(ctx, card.rarity.toUpperCase(), x + w - 10, y + 20, 11, RARITY[card.rarity], 'right', 800);

  if (w < 90) { // mini mode (last-played slot): glyph + headline only, stays legible
    text(ctx, suit.glyph, x + w / 2, y + h * 0.42, h * 0.34, suit.color, 'center', 900);
    const mini = card.dmg ? `${card.dmg} DMG` : card.block ? `${card.block} BLK` : card.heal ? `+${card.heal} HP` : suit.name;
    text(ctx, mini, x + w / 2, y + h * 0.78, 13, '#ffffff', 'center', 900);
    ctx.restore(); return;
  }
  // suit medallion + headline number (counter cards show the boosted number, badged).
  // Compact cards (the played-this-turn row) drop the effect text so nothing overlaps.
  const compact = h < 150;
  ctx.save(); ctx.shadowColor = suit.color; ctx.shadowBlur = 18;
  text(ctx, suit.glyph, x + w / 2, y + h * (compact ? 0.25 : 0.27), h * (compact ? 0.22 : 0.27), suit.color, 'center', 900);
  ctx.restore();
  const boost = counter ? 3 : 0;
  const headline = card.dmg ? `${card.dmg + boost}${card.hits ? `×${card.hits}` : ''} DMG`
    : card.block ? `${card.block + boost} BLOCK` : card.heal ? `+${card.heal + boost} HP`
    : card.draw ? `DRAW ${card.draw + (counter ? 1 : 0)}` : card.energy ? `+${card.energy} ENERGY` : '';
  text(ctx, headline, x + w / 2, y + h * 0.445, compact ? 15.5 : Math.max(17, w * 0.14), counter ? '#ffe95e' : '#ffffff', 'center', 900);
  if (counter) {
    const bx = compact ? x + w / 2 - 44 : x + w - 96, by = compact ? y + h * 0.68 : y + 34;
    rr(ctx, bx, by, 88, 24, 12);
    ctx.fillStyle = '#ffe95e'; ctx.fill();
    ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, '⚔ COUNTER +3', bx + 44, by + 13, 12, '#1a1400', 'center', 900);
  }

  // name band + effect text
  rr(ctx, x + 8, y + h * 0.50, w - 16, h * 0.13, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  let nameSize = w * 0.12;
  ctx.font = `900 ${nameSize}px ${FONT}`;
  while (ctx.measureText(card.name).width > w - 20 && nameSize > 11) { nameSize -= 1; ctx.font = `900 ${nameSize}px ${FONT}`; }
  text(ctx, card.name, x + w / 2, y + h * 0.565, nameSize, '#ffe95e', 'center', 900);
  if (!compact) {
    const fxSize = h < 175 ? 11.5 : Math.max(12.5, w * 0.09);
    wrap(ctx, card.text, x + w / 2, y + h * 0.685, w - 22, fxSize, '#dbe7ff', fxSize * 1.28);
  }
  text(ctx, `${suit.glyph} ${suit.name}`, x + w / 2, y + h - 13, 12, suit.color, 'center', 800);
  if (keyHint) {
    rr(ctx, x + w / 2 - 13, y - 13, 26, 26, 7);
    ctx.fillStyle = '#ffe95e'; ctx.fill();
    text(ctx, keyHint, x + w / 2, y, 16, '#1a1400', 'center', 900);
  }
  ctx.restore();
}

// Face-down opponent card back with ivy emblem.
export function drawCardBack(ctx, x, y, w, h, color = '#37e6ff', angle = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(angle); ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1b2456'); g.addColorStop(1, '#0a0e28');
  rr(ctx, 0, 0, w, h, 12); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  rr(ctx, 7, 7, w - 14, h - 14, 9); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, '❦', w / 2, h / 2 - 6, h * 0.34, color, 'center', 900);
  text(ctx, 'IVY', w / 2, h / 2 + h * 0.24, 13, '#dbe7ff', 'center', 900);
  ctx.restore();
}

// Geometric portrait per opponent: hooded figure, glowing eyes, suit emblem, distinct headgear.
export function drawAvatar(ctx, opp, index, x, y, r, flash = 0, time = 0) {
  const c = opp.color;
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 1.6 + index) * 3);
  const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.5);
  halo.addColorStop(0, flash > 0 ? 'rgba(255,80,80,0.55)' : 'rgba(120,160,255,0.20)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2); ctx.fill();
  // shoulders / cloak with a V collar and a suit gem at the throat
  ctx.beginPath();
  ctx.moveTo(-r * 1.02, r * 1.08); ctx.quadraticCurveTo(-r * 0.88, r * 0.22, -r * 0.4, r * 0.14);
  ctx.lineTo(r * 0.4, r * 0.14); ctx.quadraticCurveTo(r * 0.88, r * 0.22, r * 1.02, r * 1.08);
  ctx.closePath();
  const cg = ctx.createLinearGradient(0, 0, 0, r * 1.1);
  cg.addColorStop(0, '#2a3470'); cg.addColorStop(1, '#0a0e28');
  ctx.fillStyle = cg; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r * 0.4, r * 0.14); ctx.lineTo(0, r * 0.52); ctx.lineTo(r * 0.4, r * 0.14);
  ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.translate(0, r * 0.34); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 10;
  ctx.fillRect(-r * 0.09, -r * 0.09, r * 0.18, r * 0.18); ctx.restore();
  // hair mass behind the face, falling to the shoulders
  ctx.beginPath();
  ctx.arc(0, -r * 0.3, r * 0.64, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(r * 0.72, r * 0.3, r * 0.5, r * 0.42);
  ctx.lineTo(-r * 0.5, r * 0.42); ctx.quadraticCurveTo(-r * 0.72, r * 0.3, -r * 0.64, -r * 0.3);
  ctx.closePath();
  ctx.fillStyle = '#141a3d'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
  // head
  ctx.beginPath(); ctx.arc(0, -r * 0.28, r * 0.5, 0, Math.PI * 2);
  const fg = ctx.createRadialGradient(-r * 0.15, -r * 0.45, r * 0.1, 0, -r * 0.28, r * 0.55);
  fg.addColorStop(0, flash > 0 ? '#ffe3e3' : '#f4e8d2'); fg.addColorStop(1, flash > 0 ? '#ffc9c9' : '#d9c39c');
  ctx.fillStyle = fg; ctx.fill();
  ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke();
  // fringe sweep + hood rim
  ctx.beginPath(); ctx.arc(0, -r * 0.34, r * 0.62, Math.PI * 1.04, Math.PI * 1.96);
  ctx.strokeStyle = c; ctx.lineWidth = r * 0.15; ctx.stroke();
  ctx.beginPath(); ctx.arc(-r * 0.08, -r * 0.52, r * 0.42, Math.PI * 1.08, Math.PI * 1.72);
  ctx.strokeStyle = '#141a3d'; ctx.lineWidth = r * 0.17; ctx.stroke();
  // brows, glowing eyes, nose, mouth, cheek glow
  ctx.strokeStyle = '#4a3826'; ctx.lineWidth = Math.max(2, r * 0.045); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * r * 0.3, -r * 0.44); ctx.lineTo(s * r * 0.1, -r * 0.4); ctx.stroke();
  }
  ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 12; ctx.fillStyle = c;
  for (const dx of [-0.2, 0.2]) { ctx.beginPath(); ctx.ellipse(dx * r, -r * 0.3, r * 0.075, r * 0.095, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.17, Math.PI * 0.18, Math.PI * 0.82);
  ctx.strokeStyle = '#7a4a3a'; ctx.lineWidth = Math.max(2.5, r * 0.05); ctx.stroke();
  ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = c;
  for (const dx of [-0.34, 0.34]) { ctx.beginPath(); ctx.ellipse(dx * r, -r * 0.13, r * 0.1, r * 0.055, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // headgear per duelist
  ctx.fillStyle = c; ctx.strokeStyle = c;
  if (index === 0) { // cardsharp: tilted mini top hat + a held ace
    ctx.save(); ctx.translate(r * 0.3, -r * 0.92); ctx.rotate(0.28);
    ctx.fillRect(-r * 0.3, -r * 0.42, r * 0.6, r * 0.42); ctx.fillRect(-r * 0.48, -r * 0.05, r * 0.96, r * 0.1);
    ctx.restore();
    ctx.save(); ctx.translate(r * 0.78, r * 0.52); ctx.rotate(0.22);
    rr(ctx, -r * 0.17, -r * 0.26, r * 0.34, r * 0.52, 4);
    ctx.fillStyle = '#f4e8d2'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '♠', 0, 0, r * 0.34, c, 'center', 900); ctx.restore();
  } else if (index === 1) { // baron: lightning crest + monocle on a chain
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.35); ctx.lineTo(r * 0.22, -r * 0.95); ctx.lineTo(r * 0.02, -r * 0.95);
    ctx.lineTo(r * 0.3, -r * 0.55); ctx.lineTo(-r * 0.18, -r * 0.9); ctx.lineTo(r * 0.02, -r * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.2, -r * 0.3, r * 0.17, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffe95e'; ctx.lineWidth = Math.max(2.5, r * 0.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.34, -r * 0.18); ctx.quadraticCurveTo(r * 0.55, r * 0.25, r * 0.3, r * 0.55);
    ctx.strokeStyle = 'rgba(255,233,94,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  } else if (index === 2) { // oracle: crescent veil pins + translucent veil
    ctx.beginPath(); ctx.arc(0, -r * 1.02, r * 0.3, Math.PI * 0.2, Math.PI * 1.5); ctx.lineWidth = r * 0.12; ctx.stroke();
    for (const dx of [-0.62, 0.62]) { ctx.beginPath(); ctx.arc(dx * r, -r * 0.55, r * 0.09, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-r * 0.58, -r * 0.62);
    ctx.quadraticCurveTo(0, -r * 0.2, r * 0.58, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.66, r * 0.35, r * 0.44, r * 0.5);
    ctx.lineTo(-r * 0.44, r * 0.5); ctx.quadraticCurveTo(-r * 0.66, r * 0.35, -r * 0.58, -r * 0.62);
    ctx.closePath(); ctx.fill(); ctx.restore();
  } else { // the house: crown of suits + half mask
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.78); ctx.lineTo(-r * 0.55, -r * 1.2); ctx.lineTo(-r * 0.2, -r * 0.92);
    ctx.lineTo(0, -r * 1.32); ctx.lineTo(r * 0.2, -r * 0.92); ctx.lineTo(r * 0.55, -r * 1.2);
    ctx.lineTo(r * 0.55, -r * 0.78); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.arc(0, -r * 0.3, r * 0.5, Math.PI * 1.06, Math.PI * 1.94);
    ctx.quadraticCurveTo(0, -r * 0.02, -r * 0.5, -r * 0.3); ctx.closePath();
    ctx.fillStyle = '#1b1050'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 14; ctx.fillStyle = '#ffffff';
    for (const dx of [-0.2, 0.2]) { ctx.beginPath(); ctx.ellipse(dx * r, -r * 0.3, r * 0.07, r * 0.09, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  // suit emblem on cloak
  text(ctx, SUITS[opp.suit].glyph, 0, r * 0.62, r * 0.52, c, 'center', 900);
  ctx.restore();
}

export function hpBar(ctx, x, y, w, h, hp, maxHp, color, label) {
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fill();
  const frac = clamp(hp / maxHp, 0, 1);
  if (frac > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, color); g.addColorStop(1, '#ffffff');
    rr(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fillStyle = g; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, h / 2); ctx.stroke();
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 5;
  text(ctx, label, x + w / 2, y + h / 2 + 1, h * 0.72, '#ffffff', 'center', 900);
  ctx.restore();
}

export function button(ctx, x, y, w, h, label, opts = {}) {
  const { color = '#37e6ff', hover = false, disabled = false, size = 20 } = opts;
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  ctx.shadowColor = hover && !disabled ? color : 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = hover && !disabled ? 22 : 8; ctx.shadowOffsetY = 4;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, hover && !disabled ? '#2a3a8f' : '#1b2456'); g.addColorStop(1, '#0a0e28');
  rr(ctx, x, y, w, h, 13); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = color; ctx.lineWidth = hover && !disabled ? 3.5 : 2.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, '#ffffff', 'center', 900);
  ctx.restore();
}
