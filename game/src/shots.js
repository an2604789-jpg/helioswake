// 截图演示场景预置器（通过真实仿真步进构建每个画面，绝不伪造静态假数据）
import {
  createExpeditionState,
  findNearestDockableSite,
  performSurfaceSurvey,
  stepExpedition,
  toggleLandingOrOrbit,
} from './expedition.js';
import { enterSurfaceSurvey } from './rover.js';
import { triggerPulseScan } from './scanner.js';

const IDLE_INPUT = {
  ship: { thrust: 0, turn: 0, overburn: false },
  rover: { left: false, right: false, scanPressed: false },
};

function stepFrames(state, frames, input = IDLE_INPUT) {
  for (let i = 0; i < frames; i += 1) {
    stepExpedition(state, input, 1 / 60);
  }
}

function flyAndSurvey(state, siteId, action) {
  const site = state.sites.find((s) => s.id === siteId);
  if (!site) return;
  site.scanned = true;
  state.autopilotTargetId = siteId;

  for (let i = 0; i < 420; i += 1) {
    stepExpedition(state, IDLE_INPUT, 1 / 60);
    const dock = findNearestDockableSite(state);
    if (dock && dock.id === siteId) break;
  }

  state.autopilotTargetId = null;
  enterSurfaceSurvey(state, site);
  stepExpedition(
    state,
    { ship: IDLE_INPUT.ship, rover: { left: false, right: true, scanPressed: true } },
    1 / 60,
  );
  stepFrames(state, 28, { ship: IDLE_INPUT.ship, rover: { left: false, right: true, scanPressed: false } });
  performSurfaceSurvey(state, action);
  toggleLandingOrOrbit(state);
  state.pendingSfx.length = 0;
}

/** 按 ?shot=title|voyage|surface|codex 构建高信号真实画面状态 */
export function buildStagedShotState(shotName, seed = 17) {
  if (shotName === 'title') {
    const state = createExpeditionState('pathfinder', seed, 'title');
    stepFrames(state, 135);
    return { state, frozen: true };
  }

  if (shotName === 'voyage') {
    const state = createExpeditionState('slingshot', seed, 'play');
    // 先沿内环完成 OCHRE MESA -> VERDANT RING -> BASALT ANVIL 解锁 Ion Sail 变异
    flyAndSurvey(state, 'ochre-mesa', 'surface_sweep');
    flyAndSurvey(state, 'verdant-ring', 'deploy_relay');
    flyAndSurvey(state, 'basalt-anvil', 'deep_core_drill');

    // 再从内环顺流切往 AETHER GIANT 引力弹弓带并主动发射雷达脉冲扫描 KHORA-IV
    flyAndSurvey(state, 'ochre-mesa', 'deploy_relay');
    const aether = state.sites.find((s) => s.id === 'aether-giant');
    const khora = state.sites.find((s) => s.id === 'khora-iv');
    if (aether && khora) {
      khora.scanned = false;
      khora.lidarLogged = false;
      state.callouts.length = 0;
      state.echoes.length = 0;
      // 将飞船置于 KHORA-IV 与 AETHER GIANT 之间更开阔的西南航道，留足船头净空与尾迹弧线
      state.ship.x = aether.x - 134;
      state.ship.y = aether.y + 56;
      state.ship.vx = 96;
      state.ship.vy = -76;
      state.ship.angle = Math.atan2(khora.y - state.ship.y, khora.x - state.ship.x);
      state.selectedSiteId = 'khora-iv';
      state.hoveredSiteId = 'khora-iv';

      // 先跑出柔和金色太阳风弧形尾迹，再触发扩散半径清晰可控的雷达脉冲波
      stepFrames(state, 20, { ship: { thrust: 1, turn: 0, overburn: false }, rover: IDLE_INPUT.rover });
      triggerPulseScan(state);
      stepFrames(state, 12, { ship: { thrust: 1, turn: 0, overburn: false }, rover: IDLE_INPUT.rover });
      state.toast = { text: 'SLINGSHOT CORRIDOR · PULSE LIDAR SWEEPING RING II', timer: 2.4 };
    }
    state.pendingSfx.length = 0;
    return { state, frozen: true };
  }

  if (shotName === 'surface') {
    const state = createExpeditionState('pathfinder', seed, 'play');
    flyAndSurvey(state, 'ochre-mesa', 'surface_sweep');
    flyAndSurvey(state, 'basalt-anvil', 'deep_core_drill');

    // 停靠 KHORA-IV 并放下六轮探测车，向前开进并启动地面垂直震波光锥
    const khora = state.sites.find((s) => s.id === 'khora-iv');
    if (khora) {
      khora.scanned = true;
      enterSurfaceSurvey(state, khora);
      stepFrames(state, 22, { ship: IDLE_INPUT.ship, rover: { left: false, right: true, scanPressed: false } });
      stepExpedition(
        state,
        { ship: IDLE_INPUT.ship, rover: { left: false, right: true, scanPressed: true } },
        1 / 60,
      );
      stepFrames(state, 18, { ship: IDLE_INPUT.ship, rover: { left: false, right: true, scanPressed: false } });
    }
    state.pendingSfx.length = 0;
    return { state, frozen: true };
  }

  if (shotName === 'codex') {
    const state = createExpeditionState('diver', seed, 'play');
    flyAndSurvey(state, 'ochre-mesa', 'surface_sweep');
    flyAndSurvey(state, 'verdant-ring', 'deploy_relay');
    flyAndSurvey(state, 'basalt-anvil', 'deep_core_drill');
    flyAndSurvey(state, 'khora-iv', 'deep_core_drill');
    flyAndSurvey(state, 'aether-giant', 'deep_core_drill');
    flyAndSurvey(state, 'glass-spires', 'deep_core_drill');

    // 额外通过顺流航道滑行一段，累积真实弹弓节油对比数据
    state.ship.x = state.sites.find((s) => s.id === 'aether-giant')?.x || 720;
    state.ship.y = state.sites.find((s) => s.id === 'aether-giant')?.y || 480;
    stepFrames(state, 55, { ship: { thrust: 1, turn: 0, overburn: false }, rover: IDLE_INPUT.rover });

    state.codexOpen = true;
    state.pendingSfx.length = 0;
    return { state, frozen: true };
  }

  return null;
}
