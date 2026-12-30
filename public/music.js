// Background music, made up live in the browser, so there are no recordings to download or license.
// Each song schedules one bar at a time. A file in data/uploads/music named after a mood replaces that song.
const hz = (m) => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), pick = (list) => list[Math.floor(Math.random() * list.length)], chance = (p) => Math.random() < p;
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10] };

const shared = new WeakMap();
/** Sounds that are slow to make, kept for the life of the audio context. */
function store(ctx) {
  if (shared.has(ctx)) return shared.get(ctx);
  const sr = ctx.sampleRate, fill = (seconds, channels, fn) => { const b = ctx.createBuffer(channels, sr * seconds, sr); for (let c = 0; c < channels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = fn(i / sr); } return b; };
  const s = { strings: new Map(), noise: fill(4, 1, () => rnd(-1, 1)), hall: fill(2.6, 2, (t) => rnd(-1, 1) * Math.exp(-t * 2.6)) };
  shared.set(ctx, s);
  return s;
}
/** A plucked string (Karplus-Strong): a burst of noise going round a loop that softens it each time. */
function string(ctx, m) {
  const { strings } = store(ctx), sr = ctx.sampleRate, n = Math.round(sr / hz(m));
  if (!strings.has(m)) {
    const buffer = ctx.createBuffer(1, sr * 2, sr), d = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) d[i] = last = last * 0.5 + rnd(-0.5, 0.5);
    for (let i = n + 1; i < d.length; i++) d[i] = (d[i - n] + d[i - n - 1]) * 0.4985;
    for (let i = d.length - 2000; i < d.length; i++) d[i] *= (d.length - i) / 2000;
    strings.set(m, { buffer, rate: (hz(m) * (n + 0.5)) / sr });
  }
  return strings.get(m);
}

/** The instruments, all playing into `bus`. */
export function band(ctx, bus) {
  const loops = [], { noise, hall } = store(ctx), room = ctx.createConvolver(), wet = ctx.createGain();
  room.buffer = hall;
  wet.gain.value = 0.35;
  room.connect(wet).connect(bus);
  const gain = (v = 0, dry = 1) => { const g = ctx.createGain(); g.gain.value = v; if (dry) g.connect(bus); g.connect(room); return g; };
  const filter = (type, f, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const osc = (type, f, t, end, to, cents = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o; };
  const hiss = (t, dur, to) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(t, rnd(0, 3)); s.stop(t + dur); };
  const shape = (g, t, v, attack, hold, release) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.setValueAtTime(v, t + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release); };
  const hit = (g, t, v, decay) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay); };
  return {
    loops,
    pluck(t, m, v = 0.4) { const { buffer, rate } = string(ctx, m), s = ctx.createBufferSource(); s.buffer = buffer; s.playbackRate.value = rate; s.connect(gain(v)); s.start(t); },
    pad(t, dur, notes, v = 0.05, cutoff = 700) { const g = gain(), f = filter('lowpass', cutoff); f.connect(g); shape(g, t, v, dur * 0.35, dur * 0.35, dur * 0.6); for (const m of notes) for (const c of [-6, 6]) osc('sawtooth', hz(m), t, t + dur * 1.35, f, c); },
    flute(t, dur, m, v = 0.12) {
      const g = gain(), air = filter('bandpass', hz(m) * 2, 2), puff = ctx.createGain(), o = osc('sine', hz(m), t, t + dur + 0.2, g), wobble = ctx.createGain();
      osc('triangle', hz(m), t, t + dur + 0.2, g, 4);
      wobble.gain.value = 9;
      osc('sine', 5.2, t, t + dur + 0.2, wobble);
      wobble.connect(o.detune);
      puff.gain.value = 0.25;
      hiss(t, dur + 0.2, air);
      air.connect(puff).connect(g);
      shape(g, t, v, 0.06, Math.max(0.02, dur - 0.1), 0.2);
    },
    bell(t, m, v = 0.1) { for (const [k, a, d] of [[1, 1, 2.4], [2.76, 0.4, 1.2], [5.4, 0.18, 0.6]]) { const g = gain(); hit(g, t, v * a, d); osc('sine', hz(m) * k, t, t + d, g); } },
    bow(t, dur, m, v = 0.1) { const g = gain(), f = filter('lowpass', 1100, 1.5); f.connect(g); shape(g, t, v, 0.015, dur * 0.5, dur * 0.5); for (const c of [-7, 7]) osc('sawtooth', hz(m), t, t + dur + 0.05, f, c); },
    brass(t, dur, m, v = 0.09) { const g = gain(), f = filter('lowpass', 400, 1); f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1700, t + 0.12); f.frequency.linearRampToValueAtTime(900, t + dur); f.connect(g); shape(g, t, v, 0.05, dur * 0.7, dur * 0.4 + 0.1); for (const c of [-5, 5]) osc('sawtooth', hz(m), t, t + dur * 1.2 + 0.2, f, c); },
    drum(t, v = 0.5, f = 95) { const g = gain(), o = osc('sine', f, t, t + 0.6, g); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.3); hit(g, t, v, 0.5); const s = gain(), low = filter('lowpass', 900); low.connect(s); hit(s, t, v * 0.35, 0.06); hiss(t, 0.08, low); },
    tick(t, v = 0.04) { const g = gain(), f = filter('highpass', 5000); f.connect(g); hit(g, t, v, 0.05); hiss(t, 0.06, f); },
    drip(t, v = 0.12) { const f = rnd(900, 1800); for (const [late, k] of [[0, 1], [0.31, 0.45], [0.62, 0.2]]) { const g = gain(), o = osc('sine', f, t + late, t + late + 0.12, g); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + late + 0.07); g.gain.value = 0; hit(g, t + late, v * k, 0.11); } },
    bird(t, v = 0.03) { const f = rnd(2300, 3800), n = 2 + Math.floor(rnd(0, 4)); for (let i = 0; i < n; i++) { const at = t + i * 0.13, g = gain(), o = osc('sine', f, at, at + 0.11, g); o.frequency.exponentialRampToValueAtTime(f * rnd(0.75, 1.35), at + 0.09); hit(g, at, v, 0.1); } },
    thunder(t, v = 0.5) { const g = gain(), f = filter('lowpass', 160); f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(60, t + 4); f.connect(g); shape(g, t, v, 0.12, 0.7, 3.6); hiss(t, 4.6, f); },
    crackle(t, v = 0.1) { const g = gain(), f = filter('bandpass', rnd(1500, 4500), 3); f.connect(g); hit(g, t, v, 0.03); hiss(t, 0.04, f); },
    /** A rush of air that slides from one pitch to another, for sound effects. */
    gust(t, from, to, dur, v) { const g = gain(), f = filter('bandpass', from, 0.9); f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); f.connect(g); shape(g, t, v, dur * 0.25, dur * 0.15, dur * 0.6); hiss(t, dur + 0.05, f); },
    slide(t, type, from, to, dur, v) { const g = gain(), o = osc(type, from, t, t + dur + 0.05, g); o.frequency.exponentialRampToValueAtTime(to, t + dur); shape(g, t, v, 0.008, dur * 0.4, dur * 0.6); },
    clack(t, v = 0.4) { const g = gain(), f = filter('bandpass', rnd(1800, 3200), 2.5), body = gain(); f.connect(g); hit(g, t, v, 0.045); hiss(t, 0.05, f); hit(body, t, v * 0.4, 0.05); osc('sine', rnd(700, 1100), t, t + 0.06, body); },
    /** Noise that never stops, swelling slowly: wind, rain or a fire's rumble. */
    bed(type, f, v, swell = 0, every = 9) { const s = ctx.createBufferSource(), x = filter(type, f, 0.8), g = gain(v); s.buffer = noise; s.loop = true; s.connect(x).connect(g); s.start(); loops.push(s); if (swell) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = 1 / every; a.gain.value = v * swell; o.connect(a).connect(g.gain); o.start(); loops.push(o); } },
  };
}

/** A one-bar tune: steps along `slots`, landing on notes of the chord when the beat is strong. */
function phrase(slots, busy) {
  const out = [];
  let step = pick([0, 2, 4]);
  slots.forEach((at, i) => { const strong = i % 2 === 0; if (!i || chance(strong ? busy : busy * 0.7)) { step = strong ? pick([0, 2, 4, 7].filter((n) => Math.abs(n - step) <= 4)) : step + pick([-1, 1]); out.push({ at, step, len: 0 }); } });
  out.forEach((n, i) => { n.len = (out[i + 1]?.at ?? slots.at(-1) + (slots[1] - slots[0])) - n.at; });
  return out;
}

/** root: lowest note (MIDI). beats: per bar. chords: scale steps, one per bar. play(k, bar): k has the band, plus t (start of the bar), b (length of a beat), note(step, octave) and tune. */
export const SONGS = {
  calm: { level: 1.8, bpm: 63, beats: 4, root: 50, scale: 'major', chords: [0, 5, 3, 4], slots: [0, 1, 2, 3], busy: 0.6, start: (k) => k.bed('lowpass', 320, 0.05, 0.5, 5), play(k, bar) {
    k.pad(k.t, k.b * 4, [k.note(0), k.note(4), k.note(9)], 0.02, 600);
    [0, 4, 7, 9, 11, 9, 7, 4].forEach((s, i) => k.pluck(k.t + (i * k.b) / 2, k.note(s), i ? 0.22 : 0.34));
    if (bar % 8 >= 4) for (const n of k.tune) k.flute(k.t + n.at * k.b, n.len * k.b * 0.95, k.note(n.step, 2), 0.05);
    for (let i = 0; i < 9; i++) if (chance(0.6)) k.crackle(k.t + rnd(0, k.b * 4), rnd(0.03, 0.16));
  } },
  tavern: { level: 0.63, bpm: 112, beats: 2, root: 55, scale: 'mixolydian', chords: [0, 0, 6, 0, 0, 3, 6, 0], slots: [0, 1 / 3, 2 / 3, 1, 4 / 3, 5 / 3], busy: 0.85, play(k, bar) {
    for (const i of [0, 1]) { const t = k.t + i * k.b; k.pluck(t, k.note(i ? 4 : 0, -1), 0.45); for (const s of [0, 2, 4]) k.pluck(t + (k.b * 2) / 3 + s * 0.006, k.note(s), 0.2); k.drum(t, i ? 0.22 : 0.34, i ? 130 : 95); k.tick(t + k.b / 3, 0.02); k.tick(t + (k.b * 2) / 3, 0.035); }
    if (bar % 16 >= 2) for (const n of k.tune) (bar % 32 < 16 ? k.flute(k.t + n.at * k.b, n.len * k.b * 0.85, k.note(n.step, 1), 0.075) : k.pluck(k.t + n.at * k.b, k.note(n.step, 1), 0.42));
  } },
  forest: { level: 1.45, bpm: 72, beats: 4, root: 52, scale: 'dorian', chords: [0, 6, 3, 0], slots: [0, 1, 2, 2.5, 3], busy: 0.65, start: (k) => k.bed('bandpass', 500, 0.05, 0.7, 11), play(k, bar) {
    k.pad(k.t, k.b * 4, [k.note(0), k.note(4)], 0.018, 800);
    [0, 4, 8, 9].forEach((s, i) => chance(0.8) && k.pluck(k.t + i * k.b, k.note(s), 0.24));
    if (bar % 4 < 3) for (const n of k.tune) k.flute(k.t + n.at * k.b, n.len * k.b, k.note(n.step, 1), 0.07);
    if (chance(0.6)) k.bird(k.t + rnd(0, k.b * 3), rnd(0.008, 0.03));
  } },
  cave: { level: 2.6, bpm: 50, beats: 4, root: 38, scale: 'minor', chords: [0, 0, 5, 0, 0, 3, 1, 0], slots: [0, 2, 3], busy: 0.5, start: (k) => k.bed('lowpass', 180, 0.12, 0.6, 13), play(k, bar) {
    k.pad(k.t, k.b * 4, [k.note(0), k.note(4), k.note(0, 1)], 0.045, 380);
    for (const n of k.tune) if (bar % 2) k.pluck(k.t + n.at * k.b, k.note(n.step, 1), 0.3);
    if (chance(0.7)) k.drip(k.t + rnd(0, k.b * 3), rnd(0.03, 0.1));
    if (bar % 4 === 3) k.bell(k.t + k.b * 2, k.note(4, 2), 0.035);
  } },
  spooky: { level: 2.1, bpm: 88, beats: 3, root: 45, scale: 'phrygian', chords: [0, 0, 1, 0, 0, 3, 1, 0], slots: [0, 1, 2], busy: 0.75, start: (k) => k.bed('bandpass', 420, 0.09, 0.85, 7), play(k, bar) {
    if (bar % 2 === 0) k.pad(k.t, k.b * 6, [k.note(0), k.note(4), k.note(8)], 0.026, 520);
    k.pluck(k.t, k.note(0), 0.28);
    for (const i of [1, 2]) k.bell(k.t + i * k.b, k.note(i * 2, 2), 0.018);
    if (bar % 8 < 6) for (const n of k.tune) k.bell(k.t + n.at * k.b, k.note(n.step, 3), 0.04);
  } },
  storm: { level: 2.1, bpm: 56, beats: 4, root: 40, scale: 'minor', chords: [0, 5, 0, 6], slots: [0, 2], busy: 0.6, start: (k) => { k.bed('highpass', 1800, 0.035, 0.35, 8); k.bed('bandpass', 380, 0.16, 0.8, 9); }, play(k, bar) {
    k.pad(k.t, k.b * 4, [k.note(0), k.note(4), k.note(7)], 0.04, 420);
    if (bar % 3 === 1) k.thunder(k.t + rnd(0, k.b * 2), rnd(0.4, 0.9));
    if (bar % 4 > 1) for (const n of k.tune) k.brass(k.t + n.at * k.b, n.len * k.b, k.note(n.step), 0.035);
  } },
  magic: { level: 2, bpm: 76, beats: 4, root: 53, scale: 'lydian', chords: [0, 1, 0, 4], slots: [0, 1.5, 2, 3], busy: 0.7, start: (k) => k.bed('highpass', 6000, 0.004, 0.9, 6), play(k, bar) {
    k.pad(k.t, k.b * 4, [k.note(0), k.note(4), k.note(9)], 0.02, 1100);
    [0, 2, 4, 7, 9, 11, 9, 7].forEach((s, i) => chance(0.85) && k.bell(k.t + (i * k.b) / 2, k.note(s, 1), 0.026));
    k.pluck(k.t, k.note(0, -1), 0.3);
    if (bar % 4 > 1) for (const n of k.tune) k.flute(k.t + n.at * k.b, n.len * k.b, k.note(n.step, 1), 0.045);
  } },
  battle: { level: 1.4, bpm: 138, beats: 4, root: 38, scale: 'minor', chords: [0, 0, 5, 6, 0, 0, 3, 4], slots: [0, 1, 1.5, 2, 3, 3.5], busy: 0.7, play(k, bar) {
    [0, 0, 7, 0, 4, 0, 7, 4].forEach((s, i) => k.bow(k.t + (i * k.b) / 2, k.b * 0.42, k.note(s, 1), i % 4 ? 0.055 : 0.085));
    for (const [at, v, f] of [[0, 0.6, 72], [1.5, 0.4, 85], [2, 0.5, 72], [3, 0.4, 100], [3.5, 0.35, 100]]) k.drum(k.t + at * k.b, v, f);
    for (let i = 0; i < 8; i++) k.tick(k.t + (i * k.b) / 2, i % 2 ? 0.045 : 0.02);
    if (bar % 8 === 7) for (let i = 0; i < 4; i++) k.drum(k.t + (3 + i / 4) * k.b, 0.35, 120);
    if (bar % 16 >= 4) for (const n of k.tune) k.brass(k.t + n.at * k.b, n.len * k.b * 0.9, k.note(n.step, 2), 0.06);
    else k.brass(k.t, k.b * 3.5, k.note(0, 1), 0.06);
  } },
  victory: { level: 1.35, bpm: 104, beats: 4, root: 50, scale: 'major', chords: [0, 3, 4, 0, 5, 3, 4, 0], slots: [0, 0.75, 1, 2, 3], busy: 0.8, play(k) {
    for (const s of [0, 2, 4]) k.brass(k.t, k.b * 3.6, k.note(s), 0.03);
    for (const n of k.tune) k.brass(k.t + n.at * k.b, n.len * k.b * 0.9, k.note(n.step, 1), 0.065);
    [0, 4, 7, 4].forEach((s, i) => { for (const extra of [0, 2]) k.pluck(k.t + (i + 0.5) * k.b, k.note(s + extra), 0.2); });
    for (const [at, v] of [[0, 0.45], [2, 0.35], [3, 0.25], [3.5, 0.25]]) k.drum(k.t + at * k.b, v, 85);
  } },
};

/** Starts a song on `bus`. fill(until) writes the bars up to that time; stop() ends the noises. */
export function perform(ctx, bus, mood) {
  const song = SONGS[mood], k = band(ctx, bus), scale = SCALES[song.scale], b = 60 / song.bpm, tunes = [];
  let bar = 0, next = ctx.currentTime + 0.1, chord = 0;
  k.b = b;
  k.note = (step, octave = 0) => { const s = step + chord; return song.root + 12 * (octave + Math.floor(s / 7)) + scale[((s % 7) + 7) % 7]; };
  song.start?.(k);
  return {
    fill(until) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // The tablet was asleep.
      for (; next < until; next += b * song.beats, bar++) {
        // Two short tunes, played A A B A, with one swapped for a new one every 16 bars.
        if (bar % 16 === 0) tunes[(bar / 16) % 2] = phrase(song.slots, song.busy);
        tunes[1] ??= phrase(song.slots, song.busy);
        chord = song.chords[bar % song.chords.length];
        if (chord > 3) chord -= 7;
        Object.assign(k, { t: next, tune: tunes[bar % 4 === 2 ? 1 : 0] });
        song.play(k, bar);
      }
    },
    stop() { for (const s of k.loops) s.stop(); },
  };
}

let ctx, out, fx, now = null, effects = false;
const wake = () => { if (ctx && ctx.state !== 'running' && (now || effects)) ctx.resume(); };
function open() {
  // An iPhone or iPad in Lockdown Mode has no Web Audio. The game goes on without sound.
  if (ctx || !globalThis.AudioContext) return;
  // Without this, an iPad in silent mode plays nothing.
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  ctx = new AudioContext();
  out = ctx.createGain();
  fx = ctx.createGain();
  const limit = ctx.createDynamicsCompressor();
  limit.connect(ctx.destination);
  out.connect(limit);
  fx.connect(limit);
  // Browsers stay silent until someone touches the page.
  for (const type of ['pointerup', 'keydown']) document.addEventListener(type, wake, true);
  document.addEventListener('visibilitychange', wake);
}
/** Turns this device's sound effects on or off. */
export function setEffects(on, volume) {
  effects = on;
  if (on) open();
  if (ctx) fx.gain.setTargetAtTime(on ? volume : 0, ctx.currentTime, 0.05);
  wake();
}
/** Where effects play, or null while this device is silent. */
export const effectsBus = () => (effects && ctx?.state === 'running' ? { ctx, bus: fx } : null);
/** Fades to a mood, or to silence with null. `track` is the address of a sound file to play instead of the song. */
export function playMood(mood, volume, track) {
  if (!ctx) {
    if (!mood) return;
    open();
    if (!ctx) return;
  }
  out.gain.setTargetAtTime(volume, ctx.currentTime, 0.2);
  if (now?.mood === mood && now?.track === track) return;
  const old = now;
  if (old) {
    old.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
    clearInterval(old.timer);
    old.gone = true;
    setTimeout(() => { old.song?.stop(); old.audio?.pause(); if (old.audio) URL.revokeObjectURL(old.audio.src); old.bus.disconnect(); if (!now && !effects) ctx.suspend(); }, 3000);
  }
  now = null;
  if (!mood) return;
  const mine = now = { mood, track, bus: ctx.createGain() };
  mine.bus.connect(out);
  mine.bus.gain.setValueAtTime(0, ctx.currentTime);
  mine.bus.gain.setTargetAtTime(track ? 0.8 : SONGS[mood].level, ctx.currentTime, 0.8);
  wake();
  const live = () => { mine.song = perform(ctx, mine.bus, mood); const go = () => mine.song.fill(ctx.currentTime + 1.6); go(); mine.timer = setInterval(go, 400); };
  if (!track) return live();
  fetch(track).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('missing')))).then((blob) => {
    if (mine.gone) return;
    mine.audio = Object.assign(new Audio(URL.createObjectURL(blob)), { loop: true });
    ctx.createMediaElementSource(mine.audio).connect(mine.bus);
    return mine.audio.play();
  }).catch((e) => {
    if (mine.gone) return;
    // Not allowed to start yet: try again at the first touch. Anything else: play the built-in song.
    if (e.name === 'NotAllowedError') document.addEventListener('pointerup', () => mine.gone || mine.audio.play(), { once: true });
    else live();
  });
}
