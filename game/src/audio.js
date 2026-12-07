// WebAudio 程序化太空音效合成器与太阳帆推进低噪环境音
let audioCtx = null, droneNodes = null;

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) try { audioCtx = new Ctx(); } catch { return null; }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playTone(freq, dur, type = 'sine', peak = 0.08, delay = 0, freqEnd = null) {
  const ctx = ensureContext(); if (!ctx) return;
  const now = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, now);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
  gain.gain.setValueAtTime(0.0001, now); gain.gain.linearRampToValueAtTime(peak, now + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain); gain.connect(ctx.destination); osc.start(now); osc.stop(now + dur + 0.02);
}

export function playSfx(kind, muted = false) {
  if (muted) return;
  const tones = {
    scan: [[460, 0.28, 'sine', 0.07, 0, 740]], echo: [[680, 0.22, 'triangle', 0.06, 0.02, 880]],
    dock: [[210, 0.16, 'triangle', 0.08, 0, 320], [320, 0.18, 'sine', 0.06, 0.08, 420]],
    drill: [[150, 0.35, 'sawtooth', 0.06, 0, 95], [620, 0.28, 'triangle', 0.05, 0.05, 920]],
    discovery: [[523.25, 0.18, 'sine', 0.07, 0], [659.25, 0.22, 'sine', 0.07, 0.09]],
    mutation: [[440, 0.2, 'triangle', 0.08, 0], [554.37, 0.22, 'triangle', 0.08, 0.08], [659.25, 0.3, 'sine', 0.09, 0.16], [880, 0.35, 'sine', 0.08, 0.25]],
    victory: [[523.25, 0.22, 'sine', 0.08, 0], [659.25, 0.22, 'sine', 0.08, 0.12], [783.99, 0.24, 'sine', 0.08, 0.24], [1046.5, 0.4, 'triangle', 0.09, 0.36]],
    gameover: [[260, 0.32, 'sawtooth', 0.05, 0, 140]],
  };
  for (const args of tones[kind] || []) playTone(...args);
}

export function updateFlightAudio(state) {
  const ctx = audioCtx; if (!ctx || ctx.state !== 'running') return;
  if (!droneNodes) {
    try {
      const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = 68; filter.type = 'lowpass'; filter.frequency.value = 210; gain.gain.value = 0.0001;
      osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination); osc.start();
      droneNodes = { osc, filter, gain };
    } catch { return; }
  }
  const act = state.mode === 'play' && !state.muted && !state.codexOpen && (state.ship.thrusting || state.ship.inSlingshot), now = ctx.currentTime;
  droneNodes.gain.gain.setTargetAtTime(!act ? 0.0001 : state.throttleMode === 'overburn' ? 0.028 : state.ship.inSlingshot ? 0.022 : 0.015, now, 0.08);
  droneNodes.osc.frequency.setTargetAtTime(state.ship.inSlingshot ? 96 : state.throttleMode === 'overburn' ? 112 : 72, now, 0.1);
}
