// HELIOSWAKE 游戏主入口：纯净生产循环、视角/面板控制及音频驱动
import { playSfx, updateFlightAudio } from './audio.js';
import { renderCodexModal } from './codex.js';
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createExpeditionState, cycleThrottleMode, performSurfaceSurvey, stepExpedition, toggleCameraMode, toggleLandingOrOrbit } from './expedition.js';
import { predictRoute } from './flight.js';
import { renderCharterCards, syncHud } from './hud.js';
import { renderRoverView } from './render-rover.js';
import { renderSpaceView, screenToWorld } from './render-space.js';
import { triggerPulseScan } from './scanner.js';
import { stepOrbits } from './starfield.js';

const canvas = document.getElementById('game-canvas'), ctx = canvas.getContext('2d');
const seedParam = Number(new URLSearchParams(window.location.search).get('seed') || 17) || 17;
let selectedCharterId = 'pathfinder', state = createExpeditionState(selectedCharterId, seedParam, 'title'), oneShotScan = false, lastTs = performance.now();
const keys = new Set();

Object.defineProperty(window, '__HELIOS_STATE__', { get: () => state, configurable: true });

function selectCharter(id) {
  selectedCharterId = id;
  if (state.mode === 'title') { const t = state.time; state = createExpeditionState(id, state.seed, 'title'); state.time = t; stepOrbits(state, 0.01); }
  renderCharterCards(selectedCharterId, selectCharter);
}
const startPlay = () => { state = createExpeditionState(selectedCharterId, seedParam, 'play'); playSfx('dock', state.muted); };
const resetToTitle = () => { state = createExpeditionState(selectedCharterId, seedParam, 'title'); renderCharterCards(selectedCharterId, selectCharter); };
const pulseOrSeismic = () => { if (state.mode === 'play') triggerPulseScan(state); else if (state.mode === 'surface') oneShotScan = true; };

function getWorldPoint(evt) {
  const r = canvas.getBoundingClientRect();
  return screenToWorld(state.camera, ((evt.clientX - r.left) / r.width) * VIEW_WIDTH, ((evt.clientY - r.top) / r.height) * VIEW_HEIGHT);
}
function findSiteUnderPointer(pt) {
  let hit = null, best = Infinity, pad = 24 / Math.max(0.4, state.camera.zoom);
  for (const s of state.sites) { const d = Math.hypot(pt.x - s.x, pt.y - s.y); if (d <= s.radius + pad && d < best) { hit = s; best = d; } }
  return hit;
}

canvas.addEventListener('mousemove', (e) => { if (state.mode !== 'play') return; const p = getWorldPoint(e); state.hoverPoint = p; state.hoveredSiteId = findSiteUnderPointer(p)?.id || null; });
canvas.addEventListener('click', (e) => {
  if (state.mode !== 'play' || state.codexOpen) return;
  const pt = getWorldPoint(e), hit = findSiteUnderPointer(pt);
  if (hit) {
    state.selectedSiteId = hit.id; state.autopilotTargetId = hit.id;
    const plan = predictRoute(state, hit.x, hit.y);
    state.toast = { text: `AUTOPILOT: ${hit.name} (${plan.estimatedFuel} FUEL${plan.hasSlingshot ? ' · -55% SLINGSHOT' : ''})`, timer: 2.0 };
  } else { state.autopilotTargetId = null; state.ship.angle = Math.atan2(pt.y - state.ship.y, pt.x - state.ship.x); }
});
canvas.addEventListener('wheel', (e) => {
  if (state.mode !== 'play' || state.codexOpen) return; e.preventDefault();
  const z = Math.max(0.40, Math.min(1.22, state.camera.targetZoom - e.deltaY * 0.0012));
  state.camera.targetZoom = z; state.camera.mode = z < 0.65 ? 'sector' : 'follow';
}, { passive: false });

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') state.muted = !state.muted;
  else if (e.code === 'KeyF' && state.mode === 'play' && !state.codexOpen) state.logCollapsed = !state.logCollapsed;
  else if (e.code === 'KeyV') toggleCameraMode(state);
  else if (e.code === 'KeyC') cycleThrottleMode(state);
  else if (e.code === 'KeyL' && (state.mode === 'play' || state.mode === 'surface' || state.codexOpen)) { state.codexOpen = !state.codexOpen; renderCodexModal(state); }
  else if (e.code === 'Escape' && state.codexOpen) state.codexOpen = false;
  else if (state.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) startPlay();
  else if ((state.mode === 'victory' || state.mode === 'gameover') && e.code === 'KeyR') resetToTitle();
  else if (e.code === 'Space') pulseOrSeismic();
  else if (e.code === 'KeyE') toggleLandingOrOrbit(state);
  else if (state.mode === 'surface' && !state.codexOpen) {
    const acts = { Digit1: 'surface_sweep', Digit2: 'deep_core_drill', Digit3: 'deploy_relay' };
    if (acts[e.code]) performSurfaceSurvey(state, acts[e.code]);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

for (const [id, fn] of [
  ['btn-launch', startPlay], ['btn-restart', resetToTitle], ['btn-throttle', () => cycleThrottleMode(state)],
  ['btn-map', () => toggleCameraMode(state)], ['btn-toggle-log', () => { state.logCollapsed = !state.logCollapsed; }],
  ['btn-scan', pulseOrSeismic], ['btn-codex', () => { state.codexOpen = !state.codexOpen; renderCodexModal(state); }],
  ['btn-close-codex', () => { state.codexOpen = false; }], ['btn-mute', () => { state.muted = !state.muted; }],
  ['btn-land', () => toggleLandingOrOrbit(state)], ['btn-orbit', () => toggleLandingOrOrbit(state)],
]) document.getElementById(id)?.addEventListener('click', fn);
document.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', () => performSurfaceSurvey(state, b.dataset.action)));

renderCharterCards(selectedCharterId, selectCharter);
function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)); lastTs = ts;
  const input = {
    ship: { thrust: keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0, turn: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), overburn: keys.has('KeyQ') || keys.has('ShiftLeft') || keys.has('ShiftRight') },
    rover: { left: keys.has('KeyA') || keys.has('ArrowLeft'), right: keys.has('KeyD') || keys.has('ArrowRight'), scanPressed: oneShotScan },
  };
  oneShotScan = false;
  stepExpedition(state, input, dt);
  while (state.pendingSfx.length > 0) playSfx(state.pendingSfx.shift(), state.muted);
  updateFlightAudio(state);
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (state.mode === 'surface' && state.rover) renderRoverView(ctx, state); else renderSpaceView(ctx, state);
  syncHud(state, selectedCharterId, selectCharter);
  renderCodexModal(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
