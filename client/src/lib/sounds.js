const AudioContext = window.AudioContext || window.webkitAudioContext;
let ctx = null;

function getCtx() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function createOscillator(frequency, type, duration, gainValue = 0.3) {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.connect(gain);
  gain.connect(c.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, c.currentTime);
  gain.gain.setValueAtTime(gainValue, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
  osc.start(c.currentTime);
  osc.stop(c.currentTime + duration);
}

function playDrum(time, freq, dur) {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.connect(gain);
  gain.connect(c.destination);
  osc.frequency.setValueAtTime(freq, time);
  osc.frequency.exponentialRampToValueAtTime(1, time + dur);
  gain.gain.setValueAtTime(1, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
  osc.start(time);
  osc.stop(time + dur);
}

export const sounds = {
  click() {
    createOscillator(800, 'sine', 0.1, 0.15);
  },

  success() {
    const c = getCtx();
    const t = c.currentTime;
    [523, 659, 784].forEach((freq, i) => {
      setTimeout(() => createOscillator(freq, 'sine', 0.3, 0.2), i * 100);
    });
  },

  error() {
    createOscillator(200, 'sawtooth', 0.3, 0.25);
  },

  cardFlip() {
    const c = getCtx();
    const noise = c.createOscillator();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    noise.type = 'sawtooth';
    noise.frequency.setValueAtTime(400, c.currentTime);
    noise.frequency.exponentialRampToValueAtTime(100, c.currentTime + 0.3);
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    gain.gain.setValueAtTime(0.2, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.3);
    noise.start(c.currentTime);
    noise.stop(c.currentTime + 0.3);
  },

  dramatic() {
    const c = getCtx();
    const t = c.currentTime;
    [130, 155, 185, 220].forEach((freq, i) => {
      setTimeout(() => createOscillator(freq, 'sawtooth', 0.5, 0.3), i * 80);
    });
  },

  nightStart() {
    const c = getCtx();
    const t = c.currentTime;
    [220, 196, 165, 147].forEach((freq, i) => {
      setTimeout(() => createOscillator(freq, 'sine', 0.8, 0.2), i * 150);
    });
    setTimeout(() => createOscillator(110, 'sine', 1.5, 0.15), 700);
  },

  dayStart() {
    const c = getCtx();
    [392, 440, 523, 587, 659].forEach((freq, i) => {
      setTimeout(() => createOscillator(freq, 'sine', 0.5, 0.25), i * 80);
    });
  },

  wolfHowl() {
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain);
    gain.connect(c.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, c.currentTime);
    osc.frequency.linearRampToValueAtTime(600, c.currentTime + 0.5);
    osc.frequency.linearRampToValueAtTime(400, c.currentTime + 1.2);
    osc.frequency.linearRampToValueAtTime(300, c.currentTime + 1.8);
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, c.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 2.0);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + 2.0);
  },

  death() {
    const c = getCtx();
    const t = c.currentTime;
    createOscillator(400, 'sawtooth', 0.1, 0.3);
    setTimeout(() => createOscillator(300, 'sawtooth', 0.2, 0.25), 100);
    setTimeout(() => createOscillator(200, 'sawtooth', 0.3, 0.2), 200);
    setTimeout(() => {
      playDrum(c.currentTime, 80, 0.5);
    }, 400);
  },

  vote() {
    createOscillator(600, 'sine', 0.15, 0.2);
    setTimeout(() => createOscillator(750, 'sine', 0.15, 0.2), 120);
  },

  alert() {
    [880, 0, 880].forEach((freq, i) => {
      if (freq > 0) setTimeout(() => createOscillator(freq, 'square', 0.2, 0.15), i * 150);
    });
  },

  timerTick() {
    createOscillator(1000, 'sine', 0.05, 0.05);
  },

  win() {
    const c = getCtx();
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => createOscillator(freq, 'sine', 0.6, 0.3), i * 120);
    });
    setTimeout(() => {
      [1047, 1175, 1319].forEach((freq, i) => {
        setTimeout(() => createOscillator(freq, 'triangle', 0.8, 0.35), i * 80);
      });
    }, 600);
  },
};

let ambientInterval = null;
let ambientActive = false;

export function startAmbient(phase) {
  stopAmbient();
  ambientActive = true;

  if (phase === 'night') {
    const playNightAmbient = () => {
      if (!ambientActive) return;
      const c = getCtx();
      const t = c.currentTime;
      if (Math.random() > 0.4) {
        const freq = 80 + Math.random() * 60;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(gain);
        gain.connect(c.destination);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.05, t + 1);
        gain.gain.linearRampToValueAtTime(0, t + 3);
        osc.start(t);
        osc.stop(t + 3);
      }
    };
    playNightAmbient();
    ambientInterval = setInterval(playNightAmbient, 4000);
  } else if (phase === 'day') {
    const playDayAmbient = () => {
      if (!ambientActive) return;
      const c = getCtx();
      const t = c.currentTime;
      if (Math.random() > 0.5) {
        const baseFreq = 800 + Math.random() * 800;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.value = baseFreq;
        osc.frequency.linearRampToValueAtTime(baseFreq * 1.2, t + 0.1);
        osc.frequency.linearRampToValueAtTime(baseFreq, t + 0.2);
        osc.connect(gain);
        gain.connect(c.destination);
        gain.gain.setValueAtTime(0.04, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.start(t);
        osc.stop(t + 0.5);
      }
    };
    playDayAmbient();
    ambientInterval = setInterval(playDayAmbient, 2000);
  }
}

export function stopAmbient() {
  ambientActive = false;
  if (ambientInterval) {
    clearInterval(ambientInterval);
    ambientInterval = null;
  }
}
