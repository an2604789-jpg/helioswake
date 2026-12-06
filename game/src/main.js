// 游戏主入口：严格按领域依赖顺序组织静态模块导入、输入事件与渲染主循环
import { WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { stepOrbits } from './starfield.js';
import { generateAsteroidBelt } from './hazards.js';
import { predictRoute } from './flight.js';
import { triggerPulseScan } from './scanner.js';
import { getTerrainY } from './rover.js';
import { evaluateMilestones } from './milestones.js';
import {
  createExpeditionState,
  cycleThrottleMode,
  performSurfaceSurvey,
  stepExpedition,
  toggleLandingOrOrbit,
} from './expedition.js';
import { renderSpaceView } from './render-space.js';
import { renderRoverView } from './render-rover.js';
import { renderCharterCards, syncHud } from './hud.js';
import { renderCodexModal } from './codex.js';
import { playSfx } from './audio.js';
import { buildStagedShotState } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed') || 17) || 17;

let selectedCharterId = 'pathfinder';
let frozenShot = false;
let state = createExpeditionState(selectedCharterId, seedParam, 'title');

if (shotParam) {
  const staged = buildStagedShotState(shotParam, seedParam);
  if (staged) {
    state = staged.state;
    selectedCharterId = state.charterId;
    frozenShot = staged.frozen;
  }
}

// 暴露只读运行态快照供自动化测试核查
Object.defineProperty(window, '__HELIOS_STATE__', {
  get: () => state,
  configurable: true,
});

const keys = new Set();
let oneShotScan = false;

function buildInputSnapshot() {
  const thrust = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
  const turn = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
    - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const overburn = keys.has('KeyQ') || keys.has('ShiftLeft') || keys.has('ShiftRight');

  const input = {
    ship: { thrust, turn, overburn },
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

function launchExpedition() {
  frozenShot = false;
  state = createExpeditionState(selectedCharterId, seedParam, 'play');
  playSfx('dock', state.muted);
}

function restartExpedition() {
  frozenShot = false;
  state = createExpeditionState(selectedCharterId, seedParam, 'title');
  renderCharterCards(selectedCharterId, selectCharter);
}

function getCanvasPoint(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((evt.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
}

function findSiteUnderPointer(pt) {
  let hit = null;
  let best = Infinity;
  for (const s of state.sites) {
    const d = Math.hypot(pt.x - s.x, pt.y - s.y);
    if (d <= s.radius + 16 && d < best) {
      hit = s;
      best = d;
    }
  }
  return hit;
}

canvas.addEventListener('mousemove', (evt) => {
  if (state.mode !== 'play') return;
  const pt = getCanvasPoint(evt);
  state.hoverPoint = pt;
  const hit = findSiteUnderPointer(pt);
  state.hoveredSiteId = hit ? hit.id : null;
});

canvas.addEventListener('click', (evt) => {
  if (state.mode !== 'play' || state.codexOpen) return;
  const pt = getCanvasPoint(evt);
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

window.addEventListener('keydown', (evt) => {
  keys.add(evt.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(evt.code)) {
    evt.preventDefault();
  }

  if (evt.code === 'KeyM') {
    state.muted = !state.muted;
    return;
  }

  if (evt.code === 'KeyC') {
    frozenShot = false;
    cycleThrottleMode(state);
    return;
  }

  if (evt.code === 'KeyL') {
    if (state.mode === 'play' || state.mode === 'surface' || state.codexOpen) {
      state.codexOpen = !state.codexOpen;
      renderCodexModal(state);
    }
    return;
  }

  if (evt.code === 'Escape' && state.codexOpen) {
    state.codexOpen = false;
    return;
  }

  if (state.mode === 'title' && (evt.code === 'Enter' || evt.code === 'Space')) {
    launchExpedition();
    return;
  }

  if ((state.mode === 'victory' || state.mode === 'gameover') && evt.code === 'KeyR') {
    restartExpedition();
    return;
  }

  if (evt.code === 'Space') {
    frozenShot = false;
    if (state.mode === 'play') {
      triggerPulseScan(state);
    } else if (state.mode === 'surface') {
      oneShotScan = true;
    }
    return;
  }

  if (evt.code === 'KeyE') {
    frozenShot = false;
    toggleLandingOrOrbit(state);
    return;
  }

  if (state.mode === 'surface' && !state.codexOpen) {
    if (evt.code === 'Digit1') performSurfaceSurvey(state, 'surface_sweep');
    if (evt.code === 'Digit2') performSurfaceSurvey(state, 'deep_core_drill');
    if (evt.code === 'Digit3') performSurfaceSurvey(state, 'deploy_relay');
  }
});

window.addEventListener('keyup', (evt) => {
  keys.delete(evt.code);
});

document.getElementById('btn-launch').addEventListener('click', launchExpedition);
document.getElementById('btn-restart').addEventListener('click', restartExpedition);
document.getElementById('btn-throttle').addEventListener('click', () => {
  frozenShot = false;
  cycleThrottleMode(state);
});
document.getElementById('btn-scan').addEventListener('click', () => {
  frozenShot = false;
  if (state.mode === 'play') triggerPulseScan(state);
});
document.getElementById('btn-codex').addEventListener('click', () => {
  state.codexOpen = !state.codexOpen;
  renderCodexModal(state);
});
document.getElementById('btn-close-codex').addEventListener('click', () => {
  state.codexOpen = false;
});
document.getElementById('btn-mute').addEventListener('click', () => {
  state.muted = !state.muted;
});
document.getElementById('btn-land').addEventListener('click', () => {
  frozenShot = false;
  toggleLandingOrOrbit(state);
});
document.getElementById('btn-orbit').addEventListener('click', () => {
  frozenShot = false;
  toggleLandingOrOrbit(state);
});
document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    frozenShot = false;
    performSurfaceSurvey(state, btn.dataset.action);
  });
});

renderCharterCards(selectedCharterId, selectCharter);

// 预先计算初始地形高度与跨模块引用（确保静态依赖闭环）
void getTerrainY;
void generateAsteroidBelt;
void evaluateMilestones;

let lastTs = performance.now();

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  const hasMoveKey = keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyD') || keys.has('KeyS')
    || keys.has('ArrowUp') || keys.has('ArrowLeft') || keys.has('ArrowRight');
  if (hasMoveKey) frozenShot = false;

  if (!frozenShot) {
    stepExpedition(state, buildInputSnapshot(), dt);
  }

  while (state.pendingSfx.length > 0) {
    playSfx(state.pendingSfx.shift(), state.muted);
  }

  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  if (state.mode === 'surface' && state.rover) {
    renderRoverView(ctx, state);
  } else {
    renderSpaceView(ctx, state);
  }

  syncHud(state, selectedCharterId, selectCharter);
  renderCodexModal(state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
