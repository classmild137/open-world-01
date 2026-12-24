// Emberfall Vale — all sound is synthesized with WebAudio: a soft pentatonic
// pad that follows the time of day, pickup chimes, quest fanfares, footsteps,
// a puttering buggy engine and rain. Nothing loads; sound starts on the
// first key or click, as browsers require.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let padTimer = 0;
let chordStep = 0;
export let soundOn = true;

const CHORDS = [
  [261.6, 329.6, 392.0, 493.9],   // C major 7
  [220.0, 261.6, 329.6, 392.0],   // A minor 7
  [174.6, 220.0, 261.6, 329.6],   // F major 7
  [196.0, 246.9, 293.7, 392.0],   // G add
];

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Buggy engine: a low saw through a muffling filter, gain follows speed.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 55;
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(muffle).connect(engineGain).connect(master);
  engineOsc.start();
}

export function toggleSound() {
  soundOn = !soundOn;
  if (master) master.gain.value = soundOn ? 0.5 : 0;
  return soundOn;
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || !soundOn) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function sfxPickup() { tone(880, 0.18, 'sine', 0.14); tone(1318, 0.28, 'sine', 0.12, null, 0.07); }
export function sfxCoin() { tone(1568, 0.12, 'triangle', 0.12); tone(2093, 0.2, 'triangle', 0.1, null, 0.06); }
export function sfxStep(run) { tone(run ? 130 : 105, 0.07, 'triangle', 0.035, 70); }
export function sfxSplash() { tone(420, 0.16, 'sine', 0.05, 180); }
export function sfxHorn() { tone(392, 0.32, 'square', 0.05); tone(494, 0.32, 'square', 0.04); }
export function sfxLantern() { tone(659, 0.4, 'sine', 0.13); tone(988, 0.55, 'sine', 0.11, null, 0.1); }
export function sfxLevelUp() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, null, i * 0.09)); }
export function sfxQuestDone() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.42, 'triangle', 0.15, null, i * 0.11)); }
export function sfxWin() {
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.55, 'triangle', 0.16, null, i * 0.16));
  [261, 329, 392].forEach((f) => tone(f, 1.8, 'sine', 0.08, null, 0.2));
}
export function sfxBump() { tone(90, 0.14, 'triangle', 0.12, 55); }

// Called every frame: pad chords drift by, engine follows the buggy.
export function updateAudio(dt, driving, speedRatio, raining) {
  if (!ctx || !soundOn) return;
  padTimer -= dt;
  if (padTimer <= 0) {
    padTimer = 4.2;
    const chord = CHORDS[chordStep % CHORDS.length];
    chordStep++;
    for (const f of chord) tone(f, 4.6, 'sine', 0.028);
    tone(chord[0] / 2, 4.6, 'triangle', 0.02);
    if (raining) tone(1200 + Math.random() * 800, 0.5, 'sine', 0.006, 700);
  }
  if (engineGain) {
    const target = driving ? 0.028 + speedRatio * 0.05 : 0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
    engineOsc.frequency.setTargetAtTime(52 + speedRatio * 95, ctx.currentTime, 0.1);
  }
}
