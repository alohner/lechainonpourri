// Sons du jeu, synthétisés avec la Web Audio API : rien à télécharger, marche hors ligne.
// Musique originale (ré mineur), pas une reprise de l'émission.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let muted = false;

function ac(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05);
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

type Voice = { type?: OscillatorType; freq: number; t: number; dur: number; gain: number; attack?: number; release?: number; cutoff?: number; detune?: number; out?: AudioNode };

function tone({ type = 'sine', freq, t, dur, gain, attack = 0.01, release = 0.15, cutoff, detune = 0, out }: Voice) {
  const c = ac();
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detune;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc;
  if (cutoff) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff * 0.4, t);
    f.frequency.linearRampToValueAtTime(cutoff, t + attack + 0.05);
    f.Q.value = 2;
    osc.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(out ?? master!);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

let noiseBuf: AudioBuffer | null = null;
function noise(t: number, dur: number, gain: number, freq: number, type: BiquadFilterType = 'highpass', out?: AudioNode) {
  const c = ac();
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out ?? master!);
  src.start(t);
  src.stop(t + dur + 0.05);
}

/** Cuivres synthétiques : deux dents de scie désaccordées, filtre qui s'ouvre. */
function brass(notes: number[], t: number, dur: number, gain: number) {
  for (const n of notes) {
    tone({ type: 'sawtooth', freq: midi(n), t, dur, gain, attack: 0.04, release: 0.25, cutoff: 2600, detune: -7 });
    tone({ type: 'sawtooth', freq: midi(n), t, dur, gain, attack: 0.04, release: 0.25, cutoff: 2600, detune: 7 });
  }
}

function timpani(t: number, note: number, gain = 0.6) {
  const c = ac();
  const osc = c.createOscillator();
  osc.frequency.setValueAtTime(midi(note) * 1.5, t);
  osc.frequency.exponentialRampToValueAtTime(midi(note), t + 0.08);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  osc.connect(g).connect(master!);
  osc.start(t);
  osc.stop(t + 1.3);
  noise(t, 0.12, gain * 0.3, 400, 'lowpass');
}

// ───────── Générique ─────────

let themeStop: number | null = null;

/** Générique d'environ 9 s ; `victory` finit en majeur. */
export function playTheme(victory = false) {
  const c = ac();
  stopTheme();
  const t0 = c.currentTime + 0.05;
  const beat = 0.42;
  // roulement de timbales qui monte
  for (let i = 0; i < 12; i++) timpani(t0 + i * 0.07, 38, 0.08 + i * 0.03);
  const start = t0 + 0.9;
  // i – VI – VII – V, accords tenus + arpège en haut
  const chords = [
    [50, 53, 57], // Dm
    [46, 50, 53], // Bb
    [48, 52, 55], // C
    [45, 49, 52], // A
  ];
  const arps = [
    [74, 77, 81, 77],
    [70, 74, 77, 74],
    [72, 76, 79, 76],
    [69, 73, 76, 79],
  ];
  chords.forEach((ch, i) => {
    const t = start + i * beat * 4;
    brass(ch, t, beat * 4, 0.05);
    timpani(t, ch[0] - 12, 0.5);
    tone({ type: 'sawtooth', freq: midi(ch[0] - 24), t, dur: beat * 4, gain: 0.12, cutoff: 500 });
    arps[i].forEach((n, k) => tone({ type: 'square', freq: midi(n), t: t + k * beat, dur: beat * 0.9, gain: 0.05, cutoff: 3500 }));
  });
  const end = start + 16 * beat;
  const last = victory ? [50, 54, 57, 62, 66] : [50, 53, 57, 62, 65];
  brass(last, end, 2.6, 0.06);
  timpani(end, 38, 0.8);
  tone({ type: 'sawtooth', freq: midi(26), t: end, dur: 2.6, gain: 0.15, cutoff: 500 });
  noise(end, 1.8, 0.15, 6000); // cymbale
  themeStop = end + 2.6;
}

export function stopTheme() {
  if (!ctx || themeStop === null || ctx.currentTime > themeStop) return;
  // couper net : on recrée la sortie générale
  const g = master!;
  g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
  const old = g;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  musicBus!.disconnect();
  musicBus!.connect(master);
  setTimeout(() => old.disconnect(), 400);
  themeStop = null;
}

// ───────── Ambiances en boucle ─────────

export type Ambience = 'round' | 'vote';
let loop: { kind: Ambience; timer: number; next: number; step: number; out: GainNode } | null = null;

const ROUND_BASS = [38, 38, 50, 38, 41, 38, 50, 38, 36, 36, 48, 36, 37, 37, 49, 37]; // ré … do … do# : tension
const VOTE_PAD = [[50, 53, 57], [46, 50, 53], [48, 51, 55], [45, 49, 52]];

function scheduleStep(l: NonNullable<typeof loop>, t: number) {
  if (l.kind === 'round') {
    const n = ROUND_BASS[l.step % 16];
    tone({ type: 'sawtooth', freq: midi(n), t, dur: 0.2, gain: 0.16, cutoff: 700, out: l.out });
    if (l.step % 2 === 1) noise(t, 0.04, 0.05, 7000, 'highpass', l.out);
    if (l.step % 4 === 0) {
      tone({ type: 'sine', freq: 55, t, dur: 0.25, gain: 0.35, out: l.out }); // pulsation grave
    }
    if (l.step % 16 === 0) tone({ type: 'triangle', freq: midi(74 + (l.step % 32 === 0 ? 0 : 1)), t, dur: 1.6, gain: 0.03, attack: 0.4, out: l.out });
  } else {
    if (l.step % 16 === 0) {
      const ch = VOTE_PAD[(l.step / 16) % VOTE_PAD.length];
      for (const n of ch) tone({ type: 'triangle', freq: midi(n - 12), t, dur: 4.2, gain: 0.05, attack: 1.2, release: 1.2, out: l.out });
      tone({ type: 'sine', freq: midi(ch[0] - 24), t, dur: 4.2, gain: 0.12, attack: 1, release: 1, out: l.out });
    }
    if (l.step % 8 === 0) tone({ type: 'sine', freq: 49, t, dur: 0.5, gain: 0.25, out: l.out }); // battement de cœur
    if (l.step % 8 === 2) tone({ type: 'sine', freq: 46, t, dur: 0.4, gain: 0.18, out: l.out });
  }
}

export function startAmbience(kind: Ambience) {
  if (loop?.kind === kind) return;
  stopAmbience();
  const c = ac();
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(1, c.currentTime + 1);
  out.connect(musicBus!);
  const stepDur = kind === 'round' ? 60 / 120 / 2 : 60 / 60 / 4; // croches à 120 BPM, ou doubles à 60
  const l = { kind, timer: 0, next: c.currentTime + 0.1, step: 0, out };
  l.timer = window.setInterval(() => {
    while (l.next < c.currentTime + 0.2) {
      scheduleStep(l, l.next);
      l.next += stepDur;
      l.step++;
    }
  }, 50);
  loop = l;
}

/** Baisse la musique (pour laisser la place au tic-tac). */
export function duckAmbience(on: boolean) {
  if (loop && ctx) loop.out.gain.setTargetAtTime(on ? 0.35 : 1, ctx.currentTime, 0.3);
}

export function stopAmbience() {
  if (!loop || !ctx) return;
  clearInterval(loop.timer);
  const out = loop.out;
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  setTimeout(() => out.disconnect(), 1500);
  loop = null;
}

// ───────── Bruitages ─────────

/** Tic-tac : bloc de bois aigu / grave en alternance. */
export function tick(high: boolean) {
  const c = ac();
  const t = c.currentTime + 0.01;
  tone({ type: 'sine', freq: high ? 1800 : 1250, t, dur: 0.06, gain: 0.5, attack: 0.002, release: 0.05 });
  noise(t, 0.03, 0.15, high ? 3000 : 2000, 'bandpass');
}

/** Fin du chrono : buzzer descendant. */
export function timeUp() {
  const c = ac();
  const t = c.currentTime + 0.02;
  stopAmbience();
  for (const [i, n] of [62, 58, 53, 46].entries()) tone({ type: 'square', freq: midi(n), t: t + i * 0.16, dur: i === 3 ? 0.9 : 0.18, gain: 0.08, cutoff: 1800 });
  timpani(t + 0.48, 34, 0.6);
}

/** Gong d'élimination : partiels inharmoniques, longue résonance. */
export function gong() {
  const c = ac();
  const t = c.currentTime + 0.02;
  const base = 82;
  const partials = [1, 1.47, 2.09, 2.56, 3.18, 4.07, 5.43];
  partials.forEach((p, i) => {
    const osc = c.createOscillator();
    osc.frequency.setValueAtTime(base * p * 1.02, t);
    osc.frequency.exponentialRampToValueAtTime(base * p, t + 0.4);
    const g = c.createGain();
    const peak = 0.28 / (i + 1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.01 + i * 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 6 - i * 0.6);
    osc.connect(g).connect(master!);
    osc.start(t);
    osc.stop(t + 6.2);
  });
  noise(t, 0.5, 0.25, 900, 'lowpass');
}

/** Petit carillon quand on banque. */
export function bankChime(amount: number) {
  const c = ac();
  const t = c.currentTime + 0.01;
  const top = amount >= 50 ? 3 : amount >= 10 ? 2 : 1;
  [81, 86, 93].slice(0, top + 1).forEach((n, i) => tone({ type: 'triangle', freq: midi(n), t: t + i * 0.07, dur: 0.5, gain: 0.12 }));
}
