// 行星地表探测车引擎：1280px 地质剖面、对齐锁定激光钻探、间歇泉周期与三选一科研动作
import { MUTATIONS, RING_SPECS, VIEW_WIDTH } from './config.js';
import { createRng } from './starfield.js';

/** 初始化行星地表探测车勘探会话 */
export function enterSurfaceSurvey(state, site) {
  const rng = createRng(state.seed ^ hashSiteSeed(site.id));
  const baseElevation = 474 + (site.ring - 1) * 8;
  const samples = 36;
  const terrain = [];
  for (let i = 0; i < samples; i += 1) {
    const x = (VIEW_WIDTH * i) / (samples - 1);
    const y = baseElevation + Math.sin(i * 0.42 + rng() * 0.5) * 24 + Math.cos(i * 0.19) * 16 + (i > 10 && i < 24 ? -15 : 0);
    terrain.push({ x, y });
  }

  const ringSpec = RING_SPECS.find((r) => r.id === site.ring);
  const mult = ringSpec ? ringSpec.yieldMult : 1;
  const nodeXs = [275, 640, 1005];
  const nodes = site.strata.map((label, idx) => ({
    id: `${site.id}-stratum-${idx}`,
    index: idx,
    label,
    x: nodeXs[idx] + Math.round((rng() - 0.5) * 32),
    depth: 42 + idx * 34,
    scanned: site.surveyed || idx === 0,
    extracted: (idx === 0 && site.surfaceSwept) || (idx === 2 && site.coreDrilled),
    isMutationNode: idx === 2 && Boolean(site.mutationId),
    yieldData: Math.round((70 + idx * 55) * mult),
    pulse: 0,
  }));

  const vents = site.isHome ? [] : [390 + Math.round(rng() * 120), 790 + Math.round(rng() * 130)].map((vx, i) => ({
    x: vx,
    phase: i * 1.9 + rng() * 1.4,
    period: 3.4,
    active: false,
    warmup: false,
  }));

  state.rover = {
    siteId: site.id,
    x: 495,
    y: getTerrainY(terrain, 495),
    vx: 0,
    facing: 1,
    wheelPhase: 0,
    beamTimer: 0,
    drillTimer: 0,
    drillTargetX: 495,
    ventCooldown: 0,
    terrain,
    nodes,
    vents,
    dust: [],
    seismicWaves: [],
    surfaceBonusData: 0,
  };
  state.mode = 'surface';
  state.pendingSfx.push('dock');
}

/** 推进探测车驾驶、震波扫描与间歇泉喷发 */
export function stepRover(state, input, dt) {
  const rover = state.rover;
  if (!rover) return;

  const move = rover.drillTimer > 0 ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetVx = move * 245;
  rover.vx = rover.drillTimer > 0 ? 0 : rover.vx + (targetVx - rover.vx) * Math.min(1, dt * 10);
  if (Math.abs(move) > 0) rover.facing = move > 0 ? 1 : -1;

  rover.x = Math.max(120, Math.min(VIEW_WIDTH - 120, rover.x + rover.vx * dt));
  rover.y = getTerrainY(rover.terrain, rover.x);
  rover.wheelPhase += (rover.vx * dt) / 14;

  if (Math.abs(rover.vx) > 25 && Math.random() < 0.45) {
    rover.dust.push({
      x: rover.x - rover.facing * 24,
      y: rover.y - 2,
      vx: -rover.vx * 0.25 + (Math.random() - 0.5) * 24,
      vy: -14 - Math.random() * 24,
      r: 2 + Math.random() * 3,
      life: 0.55,
    });
  }

  if (input.scanPressed && rover.beamTimer <= 0.15) {
    rover.beamTimer = 0.9;
    rover.seismicWaves.push({ x: rover.x, y: rover.y + 8, r: 10, maxR: 225, life: 0.85 });
    state.pendingSfx.push('scan');
    let newly = 0;
    for (const node of rover.nodes) {
      if (Math.abs(node.x - rover.x) <= 185) {
        node.pulse = 1.2;
        if (!node.scanned) {
          node.scanned = true;
          newly += 1;
          rover.surfaceBonusData += 25;
          state.data += 25;
        }
      }
    }
    if (newly > 0) {
      state.toast = { text: `SEISMIC BEAM: ${newly} STRATUM VERIFIED (+${newly * 25} DATA)`, timer: 2.2 };
      state.pendingSfx.push('echo');
    }
  }

  if (rover.beamTimer > 0) rover.beamTimer = Math.max(0, rover.beamTimer - dt);
  if (rover.drillTimer > 0) rover.drillTimer = Math.max(0, rover.drillTimer - dt);
  if (rover.ventCooldown > 0) rover.ventCooldown = Math.max(0, rover.ventCooldown - dt);

  for (const vent of rover.vents || []) {
    vent.phase = (vent.phase + dt) % vent.period;
    vent.warmup = vent.phase >= 1.5 && vent.phase < 2.25;
    vent.active = vent.phase >= 2.25;
    if (vent.active && !state.mutations.seismic_amp && rover.ventCooldown <= 0 && Math.abs(rover.x - vent.x) < 28) {
      state.hull = Math.max(5, state.hull - 3);
      rover.ventCooldown = 1.1;
      state.toast = { text: 'CRYO/THERMAL VENT PLUME! DRIVE CLEAR (-3% HULL)', timer: 1.8 };
      state.pendingSfx.push('echo');
    }
  }

  for (const node of rover.nodes) if (node.pulse > 0) node.pulse = Math.max(0, node.pulse - dt);
  for (let i = rover.seismicWaves.length - 1; i >= 0; i -= 1) {
    const w = rover.seismicWaves[i];
    w.r += 240 * dt;
    w.life -= dt;
    if (w.life <= 0) rover.seismicWaves.splice(i, 1);
  }
  for (let i = rover.dust.length - 1; i >= 0; i -= 1) {
    const d = rover.dust[i];
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.life -= dt;
    if (d.life <= 0) rover.dust.splice(i, 1);
  }
}

/** 执行地表三选一高价值科研动作（对齐节点触发 +30% 激光精钻加成） */
export function executeSurveyAction(state, action) {
  const rover = state.rover;
  if (!rover || state.mode !== 'surface') return { ok: false };
  const site = state.sites.find((s) => s.id === rover.siteId);
  if (!site) return { ok: false };

  const ringSpec = RING_SPECS.find((r) => r.id === site.ring);
  const ringMult = ringSpec ? ringSpec.yieldMult : 1;
  const strataBonus = rover.nodes.filter((n) => n.scanned).length >= 3 ? 1.25 : 1.0;

  if (action === 'surface_sweep') {
    if (site.surfaceSwept) return failAction(state, 'SURFACE RIDGE ALREADY SWEPT — TRY DEEP DRILL OR RELAY');
    if (state.fuel < 4) return failAction(state, 'NEED 4 FUEL FOR SURFACE SWEEP');
    state.fuel -= 4;
    state.day = Math.min(state.eclipseDays, state.day + 0.5);
    const dataGain = Math.round(site.dataValue * 0.65 * ringMult * strataBonus);
    state.data += dataGain;
    site.surfaceSwept = true;
    site.discovered = true;
    site.surveyed = true;
    rover.nodes[0].scanned = true;
    rover.nodes[0].extracted = true;
    return {
      ok: true, action, site, dataGain, mutationId: null,
      headline: `Ridge sweep across ${site.strata[0]} (+${dataGain} Data).`,
      routeEffect: 'Zero hull wear · Surface stratum archived',
    };
  }

  if (action === 'deep_core_drill') {
    if (site.coreDrilled) return failAction(state, 'CORE ALREADY DRILLED ON THIS BODY');
    if (state.fuel < 12) return failAction(state, 'NEED 12 FUEL FOR DEEP CORE DRILL');
    state.fuel -= 12;
    state.day = Math.min(state.eclipseDays, state.day + 1.2);
    const aligned = getAlignedNode(rover);
    const hullDamage = state.charterId === 'diver' || aligned ? 5 : 9;
    if (!site.isHome) state.hull = Math.max(5, state.hull - hullDamage);

    const mult = (aligned ? 1.3 : 1) * (state.mutations.seismic_amp ? 1.4 : 1) * (state.mutations.warp_cartograph && site.ring === 3 ? 2 : 1);
    const dataGain = Math.round(site.dataValue * 1.35 * ringMult * strataBonus * mult);
    state.data += dataGain;
    site.coreDrilled = true;
    site.discovered = true;
    site.surveyed = true;
    rover.drillTimer = 1.45;
    rover.drillTargetX = aligned ? aligned.x : rover.x;
    for (const node of rover.nodes) { node.scanned = true; node.extracted = true; }

    let unlocked = null;
    if (site.mutationId && !state.mutations[site.mutationId]) {
      state.mutations[site.mutationId] = true;
      unlocked = site.mutationId;
      if (unlocked === 'warp_cartograph') {
        for (const s of state.sites) if (s.ring === 3) { s.scanned = true; s.signalStrength = 100; }
      }
    }
    const mutSpec = unlocked ? MUTATIONS[unlocked] : null;
    return {
      ok: true, action, site, dataGain, mutationId: unlocked, headline: site.finding,
      routeEffect: mutSpec ? `MUTATION UNLOCKED: ${mutSpec.label} (${mutSpec.short})` : `${aligned ? 'Aligned Laser Core +30% · ' : ''}-${site.isHome ? 0 : hullDamage}% Hull`,
    };
  }

  if (action === 'deploy_relay') {
    if (site.hasRelay) return failAction(state, 'RELAY SPIRE ALREADY ONLINE AT THIS WORLD');
    if (state.fuel < 8) return failAction(state, 'NEED 8 FUEL TO ANCHOR RELAY SPIRE');
    state.fuel = Math.min(state.maxFuel, state.fuel - 8 + 35);
    state.hull = Math.min(state.maxHull, state.hull + 10);
    state.day = Math.min(state.eclipseDays, state.day + 0.8);
    const dataGain = Math.round(140 * ringMult);
    state.data += dataGain;
    site.hasRelay = true;
    site.discovered = true;
    site.surveyed = true;
    rover.nodes[1].scanned = true;
    rover.nodes[1].extracted = true;
    return {
      ok: true, action, site, dataGain, mutationId: null,
      headline: `Relay Spire anchored on ${site.name} (+35 Fuel, +10% Hull).`,
      routeEffect: 'Safe-Return Perimeter extended to orbit',
    };
  }
  return { ok: false };
}

/** 返回探测车 ±84px 内最接近的地层矿脉节点 */
export function getAlignedNode(rover) {
  if (!rover) return null;
  let best = null;
  let bestDx = Infinity;
  for (const n of rover.nodes) {
    const dx = Math.abs(rover.x - n.x);
    if (dx <= 84 && dx < bestDx) { best = n; bestDx = dx; }
  }
  return best;
}

/** 线性插值查询地表地形高度 y */
export function getTerrainY(terrain, x) {
  if (!terrain || terrain.length === 0) return 500;
  const clamped = Math.max(0, Math.min(VIEW_WIDTH, x));
  const step = VIEW_WIDTH / (terrain.length - 1);
  const idx = Math.min(terrain.length - 2, Math.floor(clamped / step));
  const t = (clamped - idx * step) / step;
  return terrain[idx].y * (1 - t) + terrain[idx + 1].y * t;
}

function hashSiteSeed(siteId) {
  let h = 2166136261;
  for (let i = 0; i < siteId.length; i += 1) {
    h ^= siteId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function failAction(state, text) {
  state.toast = { text, timer: 2.0 };
  return { ok: false };
}
