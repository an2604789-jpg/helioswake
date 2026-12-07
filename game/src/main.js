// HELIOSWAKE 游戏主入口：纯净生产循环、视角与日志面板控制及音频驱动
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { stepOrbits } from './starfield.js';
import { predictRoute } from './flight.js';
import { triggerPulseScan } from './scanner.js';
import {
  createExpeditionState,
  cycleThrottleMode,
  performSurfaceSurvey,
  stepExpedition,
  toggleCameraMode,
  toggleLandingOrOrbit,
} from './expedition.js';
import { renderSpaceView, screenToWorld } from './render-space.js';
import { renderRoverView } from './render-rover.js';
import { renderCharterCards, syncHud } from './hud.js';
import { renderCodexModal } from './codex.js';
import { playSfx, updateFlightAudio } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const seedParam = Number(new URLSearchParams(window.location.search).get('seed') || 17) || 17;

let selectedCharterId = 'pathfinder';
let state = createExpeditionState(selectedCharterId, seedParam, 'title');

Object.defineProperty(window, '__HELIOS_STATE__', {
  get: () => state,
  configurable: true,
});

const keys = new Set();
let oneShotScan = false;

function buildInputSnapshot() {
  const input = {
    ship: {
      thrust: keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0,
      turn: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
      overburn: keys.has('KeyQ') || keys.has('ShiftLeft') || keys.has('ShiftRight'),
    },
    rover: {
      left: keys.has('KeyA') || keys.has('ArrowLeft'),
      right: keys.has('KeyD') || keys.has('ArrowRight'),
      scanPressed: oneShotScan,
    },
  };
  oneShotScan = false;
  return input;
}

function selectCharter(charterId) {
  selectedCharterId = charterId;
  if (state.mode === 'title') {
    const prevTime = state.time;
    state = createExpeditionState(charterId, state.seed, 'title');
    state.time = prevTime;
    stepOrbits(state, 0.01);
  }
  renderCharterCards(selectedCharterId, selectCharter);
}

function getWorldPoint(evt) {
  const rect = canvas.getBoundingClientRect();
  return screenToWorld(
    state.camera,
    ((evt.clientX - rect.left) / rect.width) * VIEW_WIDTH,
    ((evt.clientY - rect.top) / rect.height) * VIEW_HEIGHT,
  );
}

function findSiteUnderPointer(pt) {
  let hit = null;
  let best = Infinity;
  const pad = 24 / Math.max(0.4, state.camera.zoom);
  for (const s of state.sites) {
    const d = Math.hypot(pt.x - s.x, pt.y - s.y);
    if (d <= s.radius + pad && d < best) {
      hit = s;
      best = d;
    }
  }
  return hit;
}

function startPlay() {
  state = createExpeditionState(selectedCharterId, seedParam, 'play');
  playSfx('dock', state.muted);
}

function resetToTitle() {
  state = createExpeditionState(selectedCharterId, seedParam, 'title');
  renderCharterCards(selectedCharterId, selectCharter);
}

canvas.addEventListener('mousemove', (evt) => {
  if (state.mode !== 'play') return;
  const pt = getWorldPoint(evt);
  state.hoverPoint = pt;
  state.hoveredSiteId = findSiteUnderPointer(pt)?.id || null;
});

canvas.addEventListener('click', (evt) => {
  if (state.mode !== 'play' || state.codexOpen) return;
  const pt = getWorldPoint(evt);
  const hit = findSiteUnderPointer(pt);
  if (hit) {
    state.selectedSiteId = hit.id;
    state.autopilotTargetId = hit.id;
    const plan = predictRoute(state, hit.x, hit.y);
    state.toast = {
      text: `AUTOPILOT: ${hit.name} (${plan.estimatedFuel} FUEL${plan.hasSlingshot ? ' · -55% SLINGSHOT' : ''})`,
      timer: 2.0,
    };
  } else {
    state.autopilotTargetId = null;
    state.ship.angle = Math.atan2(pt.y - state.ship.y, pt.x - state.ship.x);
  }
});

canvas.addEventListener('wheel', (evt) => {
  if (state.mode !== 'play' || state.codexOpen) return;
  evt.preventDefault();
  const z = Math.max(0.40, Math.min(1.22, state.camera.targetZoom - evt.deltaY * 0.0012));
  state.camera.targetZoom = z;
  state.camera.mode = z < 0.65 ? 'sector' : 'follow';
}, { passive: false });

window.addEventListener('keydown', (evt) => {
  keys.add(evt.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(evt.code)) evt.preventDefault();
  if (evt.code === 'KeyM') { state.muted = !state.muted; return; }
  if (evt.code === 'KeyF' && state.mode === 'play' && !state.codexOpen) { state.logCollapsed = !state.logCollapsed; return; }
  if (evt.code === 'KeyV') { toggleCameraMode(state); return; }
  if (evt.code === 'KeyC') { cycleThrottleMode(state); return; }
  if (evt.code === 'KeyL' && (state.mode === 'play' || state.mode === 'surface' || state.codexOpen)) {
    state.codexOpen = !state.codexOpen;
    renderCodexModal(state);
    return;
  }
  if (evt.code === 'Escape' && state.codexOpen) { state.codexOpen = false; return; }
  if (state.mode === 'title' && (evt.code === 'Enter' || evt.code === 'Space')) { startPlay(); return; }
  if ((state.mode === 'victory' || state.mode === 'gameover') && evt.code === 'KeyR') { resetToTitle(); return; }
  if (evt.code === 'Space') {
    if (state.mode === 'play') triggerPulseScan(state);
    else if (state.mode === 'surface') oneShotScan = true;
    return;
  }
  if (evt.code === 'KeyE') { toggleLandingOrOrbit(state); return; }
  if (state.mode === 'surface' && !state.codexOpen) {
    if (evt.code === 'Digit1') performSurfaceSurvey(state, 'surface_sweep');
    if (evt.code === 'Digit2') performSurfaceSurvey(state, 'deep_core_drill');
    if (evt.code === 'Digit3') performSurfaceSurvey(state, 'deploy_relay');
  }
});

window.addEventListener('keyup', (evt) => keys.delete(evt.code));

const bindClick = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);
bindClick('btn-launch', startPlay);
bindClick('btn-restart', resetToTitle);
bindClick('btn-throttle', () => cycleThrottleMode(state));
bindClick('btn-map', () => toggleCameraMode(state));
bindClick('btn-toggle-log', () => { state.logCollapsed = !state.logCollapsed; });
bindClick('btn-scan', () => {
  if (state.mode === 'play') triggerPulseScan(state);
  else if (state.mode === 'surface') oneShotScan = true;
});
bindClick('btn-codex', () => { state.codexOpen = !state.codexOpen; renderCodexModal(state); });
bindClick('btn-close-codex', () => { state.codexOpen = false; });
bindClick('btn-mute', () => { state.muted = !state.muted; });
bindClick('btn-land', () => toggleLandingOrOrbit(state));
bindClick('btn-orbit', () => toggleLandingOrOrbit(state));
document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => performSurfaceSurvey(state, btn.dataset.action));
});

renderCharterCards(selectedCharterId, selectCharter);

let lastTs = performance.now();

function renderAndSync() {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (state.mode === 'surface' && state.rover) renderRoverView(ctx, state);
  else renderSpaceView(ctx, state);
  syncHud(state, selectedCharterId, selectCharter);
  renderCodexModal(state);
}

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  stepExpedition(state, buildInputSnapshot(), dt);
  while (state.pendingSfx.length > 0) playSfx(state.pendingSfx.shift(), state.muted);
  updateFlightAudio(state);
  renderAndSync();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
