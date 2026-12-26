// Efek suara & musik latar sintetis (WebAudio) – offline, tanpa file eksternal.
import confetti from 'canvas-confetti';

let ctx = null;
let master = null;
let muted = false;
let bgmOn = false;
let bgmTimer = null;
let bgmStep = 0;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    comp.connect(master).connect(ctx.destination);
    master._in = comp;
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

// Buka kunci AudioContext seketika pada sentuhan/klik pertama di layar
if (typeof window !== 'undefined') {
  const unlock = () => {
    try {
      const c = ac();
      if (c.state === 'suspended') c.resume().catch(() => {});
    } catch {
      /* abaikan */
    }
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true, passive: true });
}

function scheduleTone(c, freq, dur, type, vol, delay) {
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master?._in || c.destination);
  o.start(t);
  o.stop(t + dur + 0.04);
}

function tone(freq, dur = 0.14, type = 'sine', vol = 0.25, delay = 0) {
  if (muted) return;
  try {
    const c = ac();
    if (c.state === 'suspended') {
      c.resume()
        .then(() => {
          if (!muted) scheduleTone(c, freq, dur, type, vol, delay);
        })
        .catch(() => {});
    } else {
      scheduleTone(c, freq, dur, type, vol, delay);
    }
  } catch {
    /* abaikan */
  }
}

export const sfx = {
  click: () => tone(740, 0.06, 'triangle', 0.22),
  pop: () => {
    tone(520, 0.08, 'triangle', 0.25);
    tone(780, 0.09, 'sine', 0.2, 0.04);
  },
  correct: () => {
    tone(587, 0.11, 'triangle', 0.3);
    tone(784, 0.12, 'triangle', 0.32, 0.08);
    tone(1046, 0.24, 'triangle', 0.34, 0.16);
  },
  wrong: () => {
    tone(240, 0.16, 'sawtooth', 0.2);
    tone(175, 0.28, 'sawtooth', 0.22, 0.13);
  },
  tick: () => tone(1180, 0.045, 'square', 0.14),
  coin: () => {
    tone(988, 0.08, 'square', 0.2);
    tone(1319, 0.22, 'triangle', 0.28, 0.075);
  },
  whistle: () => {
    tone(1250, 0.18, 'sine', 0.24);
    tone(1550, 0.26, 'sine', 0.26, 0.16);
  },
  buzz: () => {
    tone(360, 0.22, 'square', 0.24);
    tone(540, 0.24, 'triangle', 0.26, 0.05);
  },
  win: () => {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.3, i * 0.11));
  },
};

export const isMuted = () => muted;
export const setMuted = (m) => {
  muted = m;
  try {
    if (master && ctx) master.gain.setValueAtTime(m ? 0 : 0.9, ctx.currentTime);
  } catch {
    /* abaikan */
  }
  if (!m) sfx.pop();
};

// Musik latar ceria ringan (melodi C mayor pentatonik)
const MELODY = [523, 659, 784, 659, 880, 784, 659, 587, 523, 659, 784, 1046, 880, 784, 659, 587];
const BASS = [131, 0, 196, 0, 165, 0, 196, 0, 175, 0, 131, 0, 196, 0, 131, 0];

export const isBgmOn = () => bgmOn;
export const setBgmOn = (on) => {
  bgmOn = !!on;
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (bgmOn) {
    ac();
    bgmStep = 0;
    const playStep = () => {
      if (!bgmOn || muted) return;
      const n = MELODY[bgmStep % MELODY.length];
      const b = BASS[bgmStep % BASS.length];
      if (n) tone(n, 0.16, 'sine', 0.075);
      if (b) tone(b, 0.2, 'triangle', 0.06);
      bgmStep += 1;
    };
    playStep();
    bgmTimer = setInterval(playStep, 260);
  }
};

export function celebrate(side) {
  const x = side === 0 ? 0.25 : side === 1 ? 0.75 : 0.5;
  confetti({ particleCount: 120, spread: 80, origin: { x, y: 0.6 }, zIndex: 9999 });
}

export function bigCelebrate() {
  const end = Date.now() + 1200;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0 }, zIndex: 9999 });
    confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 }, zIndex: 9999 });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}
