// Tiny synthesized sound effects (Web Audio), so the app needs no audio files.
let ctx = null;

export function audio() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// One oscillator sweeping from `from` to `to` Hz with a soft attack/decay.
function tone(ac, { type = 'sine', from, to, start = 0, dur = 0.12, vol = 0.15 }) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// Musical taps: every touch plays the next note of a slow walk along a pentatonic scale, so any
// tapping, however random, sounds like a gentle melody. A soft bell: a sine with a quiet octave
// shimmer and a long, low-volume tail.
const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: no note ever clashes with another
let step = 7;
let lastNote = 0;
function bell(ac, freq, vol) {
  const t0 = ac.currentTime;
  [
    [1, vol, 1.6],
    [2, vol * 0.25, 0.7],
    [3.01, vol * 0.08, 0.4],
  ].forEach(([mul, v, dur]) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * mul;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  });
}
function nextNote(low) {
  const now = performance.now();
  // After a pause the melody starts again near the middle; otherwise it wanders a step or two.
  if (now - lastNote > 4000) step = 6 + Math.floor(Math.random() * 3);
  else step = Math.max(2, Math.min(12, step + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
  lastNote = now;
  const octave = Math.floor(step / SCALE.length);
  const semis = SCALE[step % SCALE.length] + octave * 12 - (low ? 12 : 0);
  return 261.63 * 2 ** (semis / 12); // from middle C
}

const SOUNDS = {
  note: (ac) => bell(ac, nextNote(false), 0.05),
  noteLow: (ac) => bell(ac, nextNote(true), 0.06),
  pop: (ac) => tone(ac, { from: 500, to: 1300, dur: 0.09, vol: 0.12 }),
  plop: (ac) => tone(ac, { from: 420, to: 140, dur: 0.16, vol: 0.14 }),
  squeak: (ac) => {
    tone(ac, { from: 900, to: 1700, dur: 0.1, vol: 0.08 });
    tone(ac, { from: 1100, to: 2000, start: 0.11, dur: 0.1, vol: 0.07 });
  },
  chime: (ac) => {
    tone(ac, { type: 'triangle', from: 880, to: 880, dur: 0.25, vol: 0.12 });
    tone(ac, { type: 'triangle', from: 1320, to: 1320, start: 0.12, dur: 0.35, vol: 0.1 });
  },
  bubbles: (ac) => {
    for (let i = 0; i < 6; i++) {
      const f = 400 + Math.random() * 600;
      tone(ac, { from: f, to: f * 2.2, start: i * 0.06 + Math.random() * 0.03, dur: 0.07, vol: 0.07 });
    }
  },
  treasure: (ac) => {
    [660, 830, 990, 1320].forEach((f, i) => tone(ac, { type: 'triangle', from: f, to: f, start: i * 0.08, dur: 0.22, vol: 0.09 }));
  },
  giggle: (ac) => {
    [880, 1046, 932, 1175].forEach((f, i) => tone(ac, { type: 'triangle', from: f, to: f * 1.1, start: i * 0.09, dur: 0.08, vol: 0.06 }));
  },
  splash: (ac) => {
    for (let i = 0; i < 8; i++) {
      const f = 900 - i * 80 + Math.random() * 120;
      tone(ac, { from: f, to: f * 0.4, start: i * 0.03, dur: 0.12, vol: 0.06 });
    }
  },
  gasp: (ac) => tone(ac, { from: 260, to: 900, dur: 0.25, vol: 0.07 }),
  // Low "dun-dun... dun-dun" when the shark sneaks in.
  shark: (ac) => {
    [0, 0.42, 0.95, 1.25].forEach((start, i) =>
      tone(ac, { type: 'sawtooth', from: i % 2 ? 117 : 110, to: i % 2 ? 112 : 104, start, dur: 0.3, vol: 0.09 }),
    );
  },
  bonk: (ac) => {
    tone(ac, { type: 'square', from: 320, to: 120, dur: 0.12, vol: 0.07 });
    tone(ac, { from: 1400, to: 1900, start: 0.04, dur: 0.08, vol: 0.05 });
  },
  chomp: (ac) => {
    tone(ac, { type: 'square', from: 220, to: 70, dur: 0.1, vol: 0.06 });
    tone(ac, { type: 'square', from: 200, to: 60, start: 0.13, dur: 0.1, vol: 0.06 });
  },
  // Pufferfish gulping water as it blows up.
  puff: (ac) => {
    tone(ac, { from: 180, to: 520, dur: 0.22, vol: 0.1 });
    tone(ac, { type: 'triangle', from: 900, to: 1200, start: 0.2, dur: 0.06, vol: 0.05 });
  },
  // Octopus ink: a soft, low whoosh of bubbles.
  ink: (ac) => {
    for (let i = 0; i < 5; i++) tone(ac, { from: 300 - i * 30, to: 90, start: i * 0.04, dur: 0.18, vol: 0.05 });
  },
  // A distant whale song: two slow, low sweeps.
  // Soft rain on the surface above: a scatter of tiny high drips.
  rain: (ac) => {
    for (let i = 0; i < 5; i++) {
      const f = 2200 + Math.random() * 1800;
      tone(ac, { from: f, to: f * 0.6, start: Math.random() * 0.9, dur: 0.04, vol: 0.012 });
    }
  },
  // An underwater blast: a deep thump with a rumbling crackle.
  boom: (ac) => {
    tone(ac, { type: 'sine', from: 140, to: 35, dur: 0.7, vol: 0.22 });
    tone(ac, { type: 'triangle', from: 90, to: 30, start: 0.02, dur: 0.9, vol: 0.12 });
    for (let i = 0; i < 6; i++) {
      const f = 200 + Math.random() * 300;
      tone(ac, { type: 'sawtooth', from: f, to: 40, start: 0.03 + i * 0.05, dur: 0.25, vol: 0.025 });
    }
  },
  // A whoosh as a torpedo or missile leaves.
  launch: (ac) => {
    tone(ac, { type: 'sawtooth', from: 180, to: 700, dur: 0.28, vol: 0.03 });
    tone(ac, { type: 'sine', from: 600, to: 1500, start: 0.05, dur: 0.2, vol: 0.03 });
  },
  // Sonar: one long, clear ping.
  ping: (ac) => {
    tone(ac, { type: 'sine', from: 1320, to: 1300, dur: 1.1, vol: 0.07 });
    tone(ac, { type: 'sine', from: 1320, to: 1300, start: 0.6, dur: 0.9, vol: 0.02 });
  },
  // The grabber's motor and clack.
  claw: (ac) => {
    tone(ac, { type: 'square', from: 140, to: 180, dur: 0.18, vol: 0.03 });
    tone(ac, { type: 'square', from: 400, to: 300, start: 0.2, dur: 0.05, vol: 0.04 });
  },
  // A camera shutter.
  shutter: (ac) => {
    tone(ac, { type: 'square', from: 1800, to: 900, dur: 0.03, vol: 0.05 });
    tone(ac, { type: 'square', from: 1500, to: 700, start: 0.07, dur: 0.03, vol: 0.05 });
  },
  // A flower opening: a soft rising shimmer.
  bloom: (ac) => {
    [660, 880, 1046].forEach((f, i) => tone(ac, { type: 'sine', from: f, to: f * 1.02, start: i * 0.07, dur: 0.35, vol: 0.035 }));
  },
  // A petal touched: a tiny soft tick.
  petal: (ac) => tone(ac, { type: 'triangle', from: 1400, to: 1100, dur: 0.06, vol: 0.03 }),
  // A friendly two-note submarine toot.
  horn: (ac) => {
    tone(ac, { type: 'triangle', from: 220, to: 210, dur: 0.32, vol: 0.09 });
    tone(ac, { type: 'triangle', from: 294, to: 280, start: 0.34, dur: 0.45, vol: 0.09 });
  },
  whale: (ac) => {
    tone(ac, { type: 'sine', from: 160, to: 340, dur: 1.4, vol: 0.06 });
    tone(ac, { type: 'sine', from: 330, to: 180, start: 1.3, dur: 1.6, vol: 0.05 });
  },
  // "Happy Birthday to You" (public domain melody), played softly on a music-box tone.
  birthday: (ac) => {
    const N = { G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784 };
    const tune = [
      ['G4', 0.75], ['G4', 0.25], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2],
      ['G4', 0.75], ['G4', 0.25], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2],
      ['G4', 0.75], ['G4', 0.25], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 2],
      ['F5', 0.75], ['F5', 0.25], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 2.5],
    ];
    const beat = 0.34;
    let t = 0;
    for (const [note, len] of tune) {
      const f = N[note];
      tone(ac, { type: 'triangle', from: f, to: f, start: t, dur: Math.max(0.18, len * beat * 0.95), vol: 0.08 });
      tone(ac, { type: 'sine', from: f * 2, to: f * 2, start: t, dur: 0.12, vol: 0.025 });
      t += len * beat;
    }
  },
  // A soft breath of air.
  blow: (ac) => {
    for (let i = 0; i < 6; i++) tone(ac, { from: 260 - i * 20, to: 70, start: i * 0.03, dur: 0.22, vol: 0.035 });
  },
  // A match striking, then the little whoomph of a flame.
  light: (ac) => {
    tone(ac, { type: 'square', from: 2400, to: 1600, dur: 0.04, vol: 0.03 });
    tone(ac, { from: 300, to: 620, start: 0.05, dur: 0.14, vol: 0.06 });
  },
  song: (ac) => {
    // A humpback's song: long, slow glides up and down.
    [[180, 420, 0, 1.6], [420, 260, 1.5, 1.4], [240, 520, 3.0, 1.8], [500, 300, 4.7, 1.6]].forEach(([from, to, start, dur]) =>
      tone(ac, { type: 'sine', from, to, start, dur, vol: 0.05 }),
    );
  },
  pearl: (ac) => {
    [1320, 1760, 2350].forEach((f, i) => tone(ac, { type: 'sine', from: f, to: f, start: i * 0.07, dur: 0.22, vol: 0.06 }));
  },
  clam: (ac) => {
    tone(ac, { type: 'square', from: 240, to: 80, dur: 0.07, vol: 0.08 });
    tone(ac, { from: 520, to: 260, start: 0.05, dur: 0.12, vol: 0.05 });
  },
  balloon: (ac) => {
    tone(ac, { type: 'square', from: 700, to: 90, dur: 0.08, vol: 0.08 });
    tone(ac, { from: 1600, to: 2400, start: 0.05, dur: 0.06, vol: 0.04 });
  },
  sad: (ac) => {
    tone(ac, { type: 'triangle', from: 520, to: 440, dur: 0.35, vol: 0.08 });
    tone(ac, { type: 'triangle', from: 440, to: 330, start: 0.3, dur: 0.5, vol: 0.07 });
  },
};

export function playSound(name) {
  try {
    const ac = audio();
    if (ac && SOUNDS[name]) SOUNDS[name](ac);
  } catch {
    // Audio is a bonus; never let it break the game.
  }
}
