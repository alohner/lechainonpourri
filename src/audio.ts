// Sons du jeu, synthétisés avec la Web Audio API : rien à télécharger, marche hors ligne.
// Musique originale, couleur Noël : célesta, clochettes, grelots, pizzicati, nappes douces.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let muted = false;
const LEVEL = 1;

function ac(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : LEVEL;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.connect(master);
    // petite réverbération de salle, pour arrondir les attaques
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    reverb.connect(wet).connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : LEVEL, ctx.currentTime, 0.05);
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Envoie un nœud vers la sortie (ou un bus) et un peu vers la réverbération. */
function route(node: AudioNode, out?: AudioNode, wet = 0.5) {
  node.connect(out ?? master!);
  if (wet > 0) {
    const send = ctx!.createGain();
    send.gain.value = wet;
    node.connect(send).connect(reverb!);
  }
}

type Voice = { type?: OscillatorType; freq: number; t: number; dur: number; gain: number; attack?: number; release?: number; cutoff?: number; detune?: number; out?: AudioNode; wet?: number };

function tone({ type = 'sine', freq, t, dur, gain, attack = 0.01, release = 0.15, cutoff, detune = 0, out, wet = 0.3 }: Voice) {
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
    f.frequency.value = cutoff;
    osc.connect(f);
    node = f;
  }
  node.connect(g);
  route(g, out, wet);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Célesta / glockenspiel : petite synthèse FM, attaque nette, extinction douce. */
function bell(note: number, t: number, gain: number, dur = 1.6, out?: AudioNode) {
  const c = ac();
  const f = midi(note);
  const car = c.createOscillator();
  car.frequency.value = f;
  const mod = c.createOscillator();
  mod.frequency.value = f * 3.5;
  const modGain = c.createGain();
  modGain.gain.setValueAtTime(f * 1.2, t);
  modGain.gain.exponentialRampToValueAtTime(f * 0.05, t + dur * 0.6);
  mod.connect(modGain).connect(car.frequency);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  car.connect(g);
  route(g, out, 0.7);
  car.start(t);
  mod.start(t);
  car.stop(t + dur + 0.05);
  mod.stop(t + dur + 0.05);
  // une octave en dessous, très douce, pour le corps
  tone({ freq: f / 2, t, dur: dur * 0.7, gain: gain * 0.3, attack: 0.005, release: dur * 0.6, out, wet: 0.4 });
}

/** Pizzicato de cordes : triangle filtré, très court. */
function pizz(note: number, t: number, gain: number, out?: AudioNode) {
  tone({ type: 'triangle', freq: midi(note), t, dur: 0.35, gain, attack: 0.005, release: 0.3, cutoff: 1400, out, wet: 0.4 });
}

/** Nappe de cordes douce : sinus et triangles désaccordés, attaque lente. */
function pad(notes: number[], t: number, dur: number, gain: number, out?: AudioNode) {
  for (const n of notes) {
    tone({ type: 'triangle', freq: midi(n), t, dur, gain, attack: dur * 0.3, release: dur * 0.4, cutoff: 1800, detune: -6, out, wet: 0.6 });
    tone({ type: 'sine', freq: midi(n), t, dur, gain, attack: dur * 0.3, release: dur * 0.4, detune: 6, out, wet: 0.6 });
  }
}

let noiseBuf: AudioBuffer | null = null;
function noise(t: number, dur: number, gain: number, freq: number, type: BiquadFilterType = 'highpass', out?: AudioNode, q = 1) {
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
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g);
  route(g, out, 0.2);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

/** Grelots de traîneau : quelques petites cloches très aiguës et un souffle métallique. */
function sleigh(t: number, gain: number, out?: AudioNode) {
  noise(t, 0.12, gain, 8000, 'bandpass', out, 3);
  for (let i = 0; i < 3; i++) {
    const f = 5200 + Math.random() * 3000;
    tone({ freq: f, t: t + i * 0.012, dur: 0.12, gain: gain * 0.35, attack: 0.002, release: 0.1, out, wet: 0.2 });
  }
}

// ───────── Générique ─────────

let themeStop: number | null = null;

/** Générique d'environ 9 s ; `victory` finit sur un accord plus lumineux. */
export function playTheme(victory = false) {
  const c = ac();
  stopTheme();
  const t0 = c.currentTime + 0.08;
  const beat = 0.5;
  // petite cascade de clochettes en ouverture
  [96, 93, 89, 86, 84, 81].forEach((n, i) => bell(n, t0 + i * 0.07, 0.07, 1.2));
  const start = t0 + 0.8;
  // Fa – Rém – Si♭ – Do, mélodie de célesta (originale), pizzicati et grelots
  const chords = [
    [53, 57, 60],
    [50, 53, 57],
    [46, 50, 53],
    [48, 52, 55],
  ];
  const melody = [
    [81, 79, 77, 72],
    [74, 77, 81, 79],
    [77, 74, 70, 74],
    [76, 79, 84, 79],
  ];
  chords.forEach((ch, i) => {
    const t = start + i * beat * 4;
    pad(ch.map((n) => n + 12), t, beat * 4.2, 0.025);
    for (let k = 0; k < 4; k++) {
      pizz(ch[0] - 12 + (k % 2 ? 7 : 0), t + k * beat, 0.16);
      sleigh(t + k * beat + beat / 2, 0.06);
      bell(melody[i][k], t + k * beat, 0.11, 1.4);
    }
  });
  const end = start + 16 * beat;
  const last = victory ? [65, 69, 72, 76, 79] : [65, 69, 72, 77];
  pad(last, end, 3, 0.03);
  last.forEach((n, i) => bell(n + 12, end + i * 0.06, 0.09, 2.5));
  pizz(41, end, 0.2);
  for (let i = 0; i < 6; i++) sleigh(end + i * 0.11, 0.05 - i * 0.007);
  themeStop = end + 3;
}

export function stopTheme() {
  if (!ctx || themeStop === null || ctx.currentTime > themeStop) return;
  // couper : on remplace la sortie générale (la réverbération et la musique suivent)
  const old = master!;
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  master = ctx.createGain();
  master.gain.value = muted ? 0 : LEVEL;
  master.connect(ctx.destination);
  musicBus!.disconnect();
  musicBus!.connect(master);
  reverb!.disconnect();
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  reverb!.connect(wet).connect(master);
  setTimeout(() => old.disconnect(), 600);
  themeStop = null;
}

// ───────── Ambiances en boucle ─────────

export type Ambience = 'round' | 'vote';
let loop: { kind: Ambience; timer: number; next: number; step: number; out: GainNode } | null = null;

// manche : Rém – Si♭ – Do – La, un peu de suspense mais en douceur
const ROUND_CHORDS = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]];
const ROUND_TWINKLE = [81, 77, 74, 77, 82, 77, 74, 77, 79, 76, 72, 76, 81, 76, 73, 76];
// vote : Fa – Lam – Si♭ – Do, boîte à musique
const VOTE_CHORDS = [[53, 57, 60], [57, 60, 64], [58, 62, 65], [60, 64, 67]];

function scheduleStep(l: NonNullable<typeof loop>, t: number) {
  const out = l.out;
  if (l.kind === 'round') {
    const bar = Math.floor(l.step / 8) % 4;
    const ch = ROUND_CHORDS[bar];
    const s = l.step % 8;
    if (s === 0) pad(ch.map((n) => n + 12), t, 2.1, 0.012, out);
    if (s % 2 === 0) pizz(s % 4 === 0 ? ch[0] - 12 : ch[0] - 5, t, 0.13, out);
    if (s % 2 === 1) sleigh(t, 0.035, out);
    if (l.step % 2 === 0) bell(ROUND_TWINKLE[(l.step / 2) % 16], t, 0.025, 0.9, out);
  } else {
    const bar = Math.floor(l.step / 12) % 4;
    const ch = VOTE_CHORDS[bar];
    const s = l.step % 12;
    if (s === 0) {
      pad(ch, t, 3.4, 0.018, out);
      pizz(ch[0] - 12, t, 0.12, out);
    }
    // arpège de boîte à musique, en 3 temps
    const arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24];
    if (s % 3 === 0) bell(arp[(s / 3) % 4], t, 0.035, 1.6, out);
  }
}

export function startAmbience(kind: Ambience) {
  if (loop?.kind === kind) return;
  stopAmbience();
  const c = ac();
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(1, c.currentTime + 1.5);
  out.connect(musicBus!);
  const stepDur = kind === 'round' ? 60 / 116 / 2 : 60 / 84 / 3; // croches à 116, ou valse lente à 84
  const l = { kind, timer: 0, next: c.currentTime + 0.1, step: 0, out };
  l.timer = window.setInterval(() => {
    while (l.next < c.currentTime + 0.25) {
      scheduleStep(l, l.next);
      l.next += stepDur;
      l.step++;
    }
  }, 50);
  loop = l;
}

/** Baisse la musique (pour laisser la place au tic-tac). */
export function duckAmbience(on: boolean) {
  if (loop && ctx) loop.out.gain.setTargetAtTime(on ? 0.4 : 1, ctx.currentTime, 0.3);
}

export function stopAmbience() {
  if (!loop || !ctx) return;
  clearInterval(loop.timer);
  const out = loop.out;
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  setTimeout(() => out.disconnect(), 2000);
  loop = null;
}

// ───────── Bruitages ─────────

/** Tic-tac : horloge douce, deux petites notes de boîte à musique en alternance. */
export function tick(high: boolean) {
  const c = ac();
  const t = c.currentTime + 0.01;
  bell(high ? 88 : 83, t, 0.08, 0.35);
  noise(t, 0.02, 0.05, high ? 3500 : 2500, 'bandpass', undefined, 4);
}

/** Fin du chrono : clochettes qui descendent, puis un accord posé. */
export function timeUp() {
  const c = ac();
  const t = c.currentTime + 0.02;
  stopAmbience();
  [96, 93, 89, 86, 84, 81, 77, 74].forEach((n, i) => bell(n, t + i * 0.06, 0.08, 1.2));
  pad([53, 57, 60, 65], t + 0.5, 2.2, 0.03);
  pizz(41, t + 0.5, 0.2);
}

/** Élimination : une cloche d'église grave, avec sa longue résonance. */
export function gong() {
  const c = ac();
  const t = c.currentTime + 0.02;
  const base = 110; // la grave
  // partiels typiques d'une cloche (bourdon, tierce mineure, quinte, octave…)
  const partials: [number, number][] = [[0.5, 0.13], [1, 0.15], [1.2, 0.08], [1.5, 0.06], [2, 0.07], [2.5, 0.04], [3, 0.03], [4.2, 0.02]];
  for (const [p, a] of partials) {
    const osc = c.createOscillator();
    osc.frequency.value = base * p;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(a, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5 / Math.sqrt(p + 0.5));
    osc.connect(g);
    route(g, undefined, 0.8);
    osc.start(t);
    osc.stop(t + 6);
  }
  noise(t, 0.06, 0.12, 1500, 'bandpass', undefined, 2);
}

/** Carillon quand on banque : plus la somme est grosse, plus il y a de clochettes. */
export function bankChime(amount: number) {
  const c = ac();
  const t = c.currentTime + 0.01;
  const notes = [84, 88, 91, 96].slice(0, amount >= 50 ? 4 : amount >= 10 ? 3 : 2);
  notes.forEach((n, i) => bell(n, t + i * 0.08, 0.1, 1.4));
  sleigh(t + notes.length * 0.08, 0.05);
}
