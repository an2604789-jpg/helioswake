// WebAudio 程序化太空探险音效合成器与巡航风帆持续环境音（无外部音频文件依赖）

let audioCtx = null;
let droneNodes = null;

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', gainPeak = 0.08, delay = 0, freqEnd = null) {
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** 根据事件类型播放对应星际反馈音 */
export function playSfx(kind, muted = false) {
  if (muted) return;
  switch (kind) {
    case 'scan':
      playTone(460, 0.28, 'sine', 0.07, 0, 740);
      break;
    case 'echo':
      playTone(680, 0.22, 'triangle', 0.06, 0.02, 880);
      break;
    case 'dock':
      playTone(210, 0.16, 'triangle', 0.08, 0, 320);
      playTone(320, 0.18, 'sine', 0.06, 0.08, 420);
      break;
    case 'drill':
      playTone(150, 0.35, 'sawtooth', 0.06, 0, 95);
      playTone(620, 0.28, 'triangle', 0.05, 0.05, 920);
      break;
    case 'discovery':
      playTone(523.25, 0.18, 'sine', 0.07, 0);
      playTone(659.25, 0.22, 'sine', 0.07, 0.09);
      break;
    case 'mutation':
      playTone(440, 0.2, 'triangle', 0.08, 0);
      playTone(554.37, 0.22, 'triangle', 0.08, 0.08);
      playTone(659.25, 0.3, 'sine', 0.09, 0.16);
      playTone(880, 0.35, 'sine', 0.08, 0.25);
      break;
    case 'victory':
      playTone(523.25, 0.22, 'sine', 0.08, 0);
      playTone(659.25, 0.22, 'sine', 0.08, 0.12);
      playTone(783.99, 0.24, 'sine', 0.08, 0.24);
      playTone(1046.5, 0.4, 'triangle', 0.09, 0.36);
      break;
    case 'gameover':
      playTone(260, 0.32, 'sawtooth', 0.05, 0, 140);
      break;
    default:
      break;
  }
}

/** 实时驱动太阳帆顺流与引擎推进的连续低噪 WebAudio 音景 */
export function updateFlightAudio(state) {
  const ctx = audioCtx;
  if (!ctx || ctx.state !== 'running') return;

  if (!droneNodes) {
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 68;
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      gain.gain.value = 0.0001;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      droneNodes = { osc, filter, gain };
    } catch {
      return;
    }
  }

  const active = state.mode === 'play' && !state.muted && !state.codexOpen && (state.ship.thrusting || state.ship.inSlingshot);
  const targetGain = !active ? 0.0001 : state.throttleMode === 'overburn' ? 0.028 : state.ship.inSlingshot ? 0.022 : 0.015;
  const targetFreq = state.ship.inSlingshot ? 96 : state.throttleMode === 'overburn' ? 112 : 72;
  const now = ctx.currentTime;
  droneNodes.gain.gain.setTargetAtTime(targetGain, now, 0.08);
  droneNodes.osc.frequency.setTargetAtTime(targetFreq, now, 0.1);
}
