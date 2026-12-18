// Generative WebAudio: no audio files, everything is oscillators. Music is a slow minor-key
// arpeggio over a sub bass; SFX are short pitched blips. Starts on first user gesture.

let ctx = null, master = null, muted = false, musicTimer = 0, step = 0;
const SCALE = [220, 261.63, 329.63, 392, 523.25, 392, 329.63, 293.66]; // A C E G C' G E D

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  play: () => { tone(520, 0.12, 'triangle', 0.22, 880); tone(1040, 0.08, 'sine', 0.1, null, 0.03); },
  hit: () => { tone(180, 0.16, 'sawtooth', 0.22, 60); tone(90, 0.2, 'square', 0.14, 45); },
  block: () => tone(340, 0.14, 'triangle', 0.2, 240),
  heal: () => { tone(523, 0.18, 'sine', 0.18); tone(784, 0.24, 'sine', 0.16, null, 0.09); },
  draw: () => tone(700, 0.07, 'triangle', 0.1, 980),
  resonance: () => [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.06)),
  counter: () => { tone(1175, 0.1, 'square', 0.13); tone(1568, 0.16, 'square', 0.13, null, 0.06); tone(2093, 0.2, 'sine', 0.1, null, 0.12); },
  hurt: () => tone(140, 0.22, 'sawtooth', 0.24, 70),
  coin: () => { tone(988, 0.09, 'square', 0.12); tone(1319, 0.16, 'square', 0.12, null, 0.07); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.2, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.2, null, i * 0.16)),
  click: () => tone(880, 0.05, 'sine', 0.1),
  deny: () => tone(160, 0.14, 'square', 0.14, 120),
};

// Called every frame with dt seconds; schedules one arp note every 0.42s while musicOn.
export function musicTick(dt, musicOn) {
  if (!ctx || muted || !musicOn) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = 0.42;
  const n = SCALE[step % SCALE.length];
  tone(n, 0.5, 'triangle', 0.055);
  tone(n * 2, 0.3, 'sine', 0.02);
  if (step % 4 === 0) tone(55, 1.6, 'sine', 0.16);       // sub root
  if (step % 8 === 4) tone(82.4, 1.6, 'sine', 0.1);      // fifth
  step++;
}
