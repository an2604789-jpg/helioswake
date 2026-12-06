// HELIOSWAKE v3 截图场景预置器：通过真实物理与探测仿真构建 voyage / map / surface / codex 四大高信号画面
import {
  createExpeditionState,
  findNearestDockableSite,
  performSurfaceSurvey,
  stepExpedition,
  toggleLandingOrOrbit,
} from './expedition.js';
import { STAR_CENTER } from './config.js';
import { enterSurfaceSurvey } from './rover.js';
import { triggerPulseScan } from './scanner.js';

const IDLE = { ship: { thrust: 0, turn: 0, overburn: false }, rover: { left: false, right: false, scanPressed: false } };
const stepFrames = (state, frames, input = IDLE) => { for (let i = 0; i < frames; i += 1) stepExpedition(state, input, 1 / 60); };

function flyAndSurvey(state, siteId, action) {
  const site = state.sites.find((s) => s.id === siteId);
  if (!site) return;
  site.scanned = true;
  state.autopilotTargetId = siteId;
  for (let i = 0; i < 650; i += 1) {
    stepExpedition(state, IDLE, 1 / 60);
    if (findNearestDockableSite(state)?.id === siteId) break;
  }
  state.autopilotTargetId = null;
  enterSurfaceSurvey(state, site);
  stepExpedition(state, { ship: IDLE.ship, rover: { left: false, right: true, scanPressed: true } }, 1 / 60);
  stepFrames(state, 28, { ship: IDLE.ship, rover: { left: false, right: true, scanPressed: false } });
  performSurfaceSurvey(state, action);
  toggleLandingOrOrbit(state);
  state.pendingSfx.length = 0;
}

function triangulateReliquary(state) {
  const sr = state.anomalies.find((a) => a.id === 'solar-reliquary') || state.sites.find((s) => s.id === 'solar-reliquary');
  if (!sr) return;
  for (const pt of [{ x: sr.x - 255, y: sr.y - 195 }, { x: sr.x - 140, y: sr.y + 270 }]) {
    state.ship.wake.length = 0;
    state.ship.x = pt.x;
    state.ship.y = pt.y;
    state.scanCooldown = 0;
    triggerPulseScan(state);
    state.scanWaves.length = 0;
  }
  state.bearings.length = 0;
  state.ship.wake.length = 0;
}

export function buildStagedShotState(shotName, seed = 17) {
  if (shotName === 'title') {
    const state = createExpeditionState('pathfinder', seed, 'title');
    stepFrames(state, 135);
    return { state, frozen: true };
  }

  if (shotName === 'voyage') {
    const state = createExpeditionState('slingshot', seed, 'play');
    state.throttleMode = 'thrift';
    flyAndSurvey(state, 'ochre-mesa', 'surface_sweep');
    flyAndSurvey(state, 'verdant-ring', 'deploy_relay');
    flyAndSurvey(state, 'basalt-anvil', 'deep_core_drill');
    flyAndSurvey(state, 'ochre-mesa', 'deploy_relay');

    const aether = state.sites.find((s) => s.id === 'aether-giant');
    const khora = state.sites.find((s) => s.id === 'khora-iv');
    if (aether && khora) {
      khora.scanned = true;
      state.callouts.length = 0;
      state.echoes.length = 0;
      state.ship.wake.length = 0;
      state.throttleMode = 'thrift';

      // 从 OCHRE MESA 东南侧安全切入 AETHER GIANT 弹弓通道，保持距 KHORA-IV ~270px 以完整展现弧形跃迁线
      state.ship.x = STAR_CENTER.x + 280;
      state.ship.y = STAR_CENTER.y + 190;
      state.ship.vx = 72;
      state.ship.vy = -58;
      state.ship.angle = Math.atan2(state.ship.vy, state.ship.vx);
      state.selectedSiteId = 'khora-iv';
      state.hoveredSiteId = 'khora-iv';
      state.camera.mode = 'follow';
      state.camera.zoom = 1.0;
      state.camera.targetZoom = 1.0;

      stepFrames(state, 42, { ship: { thrust: 1, turn: -0.05, overburn: false }, rover: IDLE.rover });
      state.callouts.length = 0;
      triggerPulseScan(state);
      stepFrames(state, 12, { ship: { thrust: 1, turn: -0.04, overburn: false }, rover: IDLE.rover });
      state.callouts.length = 0;
      state.camera.x = Math.min(1760, state.ship.x + 150);
      state.camera.y = state.ship.y - 55;
      state.toast = { text: 'COAST SAIL · GRAVITY SLINGSHOT CORRIDOR & LIDAR SCAN', timer: 2.4 };
    }
    state.pendingSfx.length = 0;
    return { state, frozen: true };
  }

  if (shotName === 'map') {
    const state = createExpeditionState('slingshot', seed, 'play');
    state.throttleMode = 'thrift';
    flyAndSurvey(state, 'ochre-mesa', 'surface_sweep');
    flyAndSurvey(state, 'verdant-ring', 'deploy_relay');
    flyAndSurvey(state, 'basalt-anvil', 'deep_core_drill');
    flyAndSurvey(state, 'khora-iv', 'deep_core_drill');
    state.callouts.length = 0;
    state.echoes.length = 0;

    triangulateReliquary(state);
    state.callouts.length = 0;

    const sundial = state.sites.find((s) => s.id === 'sundial-vault');
    if (sundial) {
      sundial.scanned = true;
      state.ship.wake.length = 0;
      state.ship.x = STAR_CENTER.x + 530;
      state.ship.y = STAR_CENTER.y + 340;
      state.ship.vx = 95;
      state.ship.vy = -75;
      state.ship.angle = Math.atan2(state.ship.vy, state.ship.vx);
      state.selectedSiteId = 'sundial-vault';
      state.hoveredSiteId = 'sundial-vault';
      stepFrames(state, 36, { ship: { thrust: 1, turn: -0.05, overburn: false }, rover: IDLE.rover });
    }
    Object.assign(state.camera, { mode: 'sector', zoom: 0.42, targetZoom: 0.42, x: STAR_CENTER.x + 260, y: STAR_CENTER.y - 30 });
    state.toast = { text: 'SECTOR ATLAS [V] · TRIANGULATION LOCK & BELT PASS α/β', timer: 2.6 };
    state.pendingSfx.length = 0;
    return { state, frozen: true };
  }

  if (shotName === 'surface') {
    const state = createExpeditionState('pathfinder', seed, 'play');
    state.throttleMode = 'thrift';
    flyAndSurvey(state, 'ochre-mesa', 'surface_sweep');
    flyAndSurvey(state, 'basalt-anvil', 'deep_core_drill');

    const khora = state.sites.find((s) => s.id === 'khora-iv');
    if (khora) {
      khora.scanned = true;
      enterSurfaceSurvey(state, khora);
      const crystalNode = state.rover.nodes.find((n) => n.isMutationNode) || state.rover.nodes[2];
      for (let i = 0; i < 320; i += 1) {
        const moveRight = state.rover.x < crystalNode.x - 2;
        const moveLeft = state.rover.x > crystalNode.x + 2;
        stepFrames(state, 1, { ship: IDLE.ship, rover: { left: moveLeft, right: moveRight, scanPressed: i === 6 } });
        if (Math.abs(state.rover.x - crystalNode.x) <= 4 && i > 45) break;
      }
      state.rover.vx = 0;
      state.rover.x = crystalNode.x;
      for (let t = 0; t < 240; t += 1) {
        if ((state.rover.vents || []).some((v) => v.active && Math.abs(v.x - state.rover.x) > 80)) break;
        stepFrames(state, 1, IDLE);
      }
      state.rover.vx = 0;
      state.rover.x = crystalNode.x;
      state.rover.drillTimer = 1.15;
      state.rover.drillTargetX = crystalNode.x;
      stepExpedition(state, { ship: IDLE.ship, rover: { left: false, right: false, scanPressed: true } }, 1 / 60);
      stepFrames(state, 6, IDLE);
      state.rover.vx = 0;
      state.rover.x = crystalNode.x;
      state.rover.drillTargetX = crystalNode.x;
      state.rover.beamTimer = 0.85;
      state.toast = { text: 'ALIGNED LASER CORE DRILL (+30%) · CRYO-SPORE STRATUM', timer: 2.5 };
    }
    state.pendingSfx.length = 0;
    return { state, frozen: true };
  }

  if (shotName === 'codex') {
    const state = createExpeditionState('slingshot', seed, 'play');
    state.throttleMode = 'thrift';
    flyAndSurvey(state, 'ochre-mesa', 'surface_sweep');
    flyAndSurvey(state, 'verdant-ring', 'deploy_relay');
    flyAndSurvey(state, 'basalt-anvil', 'deep_core_drill');
    flyAndSurvey(state, 'khora-iv', 'deep_core_drill');
    flyAndSurvey(state, 'aether-giant', 'deep_core_drill');
    flyAndSurvey(state, 'glass-spires', 'deep_core_drill');
    triangulateReliquary(state);
    flyAndSurvey(state, 'solar-reliquary', 'deep_core_drill');
    flyAndSurvey(state, 'sundial-vault', 'deep_core_drill');

    const aether = state.sites.find((s) => s.id === 'aether-giant');
    if (aether) {
      state.ship.x = aether.x - 16;
      state.ship.y = aether.y + 12;
      state.ship.angle = Math.atan2(-aether.y + STAR_CENTER.y, -aether.x + STAR_CENTER.x) + Math.PI * 0.5;
      stepFrames(state, 120, { ship: { thrust: 1, turn: 0.12, overburn: false }, rover: IDLE.rover });
    }
    state.ship.x = STAR_CENTER.x + 195;
    state.ship.y = STAR_CENTER.y;
    stepFrames(state, 80, IDLE);
    state.codexOpen = true;
    state.pendingSfx.length = 0;
    return { state, frozen: true };
  }

  return null;
}
