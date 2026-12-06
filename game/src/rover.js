// 行星地表着陆探测车：地形剖面、震波地层扫描与三选一勘探决策
import { MUTATIONS, RING_SPECS, WORLD_WIDTH } from './config.js';
import { createRng } from './starfield.js';

function hashSiteSeed(siteId) {
  let h = 2166136261;
  for (let i = 0; i < siteId.length; i += 1) {
    h ^= siteId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 根据 x 坐标线性插值查询当前行星地形高度 y */
export function getTerrainY(terrain, x) {
  if (!terrain || terrain.length === 0) return 500;
  const clamped = Math.max(0, Math.min(WORLD_WIDTH, x));
  const step = WORLD_WIDTH / (terrain.length - 1);
  const idx = Math.min(terrain.length - 2, Math.floor(clamped / step));
  const t = (clamped - idx * step) / step;
  return terrain[idx].y * (1 - t) + terrain[idx + 1].y * t;
}

/** 初始化行星地表探测车勘探会话 */
export function enterSurfaceSurvey(state, site) {
  const rng = createRng(state.seed ^ hashSiteSeed(site.id));
  const baseElevation = 472 + (site.ring - 1) * 10;
  const samples = 36;
  const terrain = [];

  for (let i = 0; i < samples; i += 1) {
    const x = (WORLD_WIDTH * i) / (samples - 1);
    const waveA = Math.sin(i * 0.42 + rng() * 0.5) * 26;
    const waveB = Math.cos(i * 0.19) * 18;
    const mesa = i > 10 && i < 24 ? -16 : 0;
    terrain.push({ x, y: baseElevation + waveA + waveB + mesa });
  }

  const ringSpec = RING_SPECS.find((r) => r.id === site.ring);
  const mult = ringSpec ? ringSpec.yieldMult : 1;
  const nodeXs = [275, 640, 1005];
  const nodes = site.strata.map((label, idx) => ({
    id: `${site.id}-stratum-${idx}`,
    index: idx,
    label,
    x: nodeXs[idx] + Math.round((rng() - 0.5) * 36),
    depth: 42 + idx * 34,
    scanned: site.surveyed || idx === 0,
    extracted: (idx === 0 && site.surfaceSwept) || (idx === 2 && site.coreDrilled),
    isMutationNode: idx === 2 && Boolean(site.mutationId),
    yieldData: Math.round((70 + idx * 55) * mult),
    pulse: 0,
  }));

  const vents = site.isHome
    ? []
    : [380 + Math.round(rng() * 140), 760 + Math.round(rng() * 140)].map((vx, i) => ({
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

/** 推进地表探测车驾驶与震波扫描 */
export function stepRover(state, input, dt) {
  const rover = state.rover;
  if (!rover) return;

  const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetVx = move * 235;
  rover.vx += (targetVx - rover.vx) * Math.min(1, dt * 10);
  if (Math.abs(move) > 0) rover.facing = move > 0 ? 1 : -1;

  rover.x = Math.max(120, Math.min(WORLD_WIDTH - 120, rover.x + rover.vx * dt));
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
    rover.beamTimer = 0.85;
    rover.seismicWaves.push({ x: rover.x, y: rover.y + 8, r: 10, maxR: 220, life: 0.85 });
    state.pendingSfx.push('scan');

    let newlyRevealed = 0;
    for (const node of rover.nodes) {
      if (Math.abs(node.x - rover.x) <= 185) {
        node.pulse = 1.2;
        if (!node.scanned) {
          node.scanned = true;
          newlyRevealed += 1;
          rover.surfaceBonusData += 25;
          state.data += 25;
        }
      }
    }
    if (newlyRevealed > 0) {
      state.toast = {
        text: `SEISMIC BEAM: ${newlyRevealed} SUBSURFACE STRATUM VERIFIED (+${newlyRevealed * 25} DATA)`,
        timer: 2.2,
      };
      state.pendingSfx.push('echo');
    }
  }

  if (rover.beamTimer > 0) rover.beamTimer = Math.max(0, rover.beamTimer - dt);
  if (rover.ventCooldown > 0) rover.ventCooldown = Math.max(0, rover.ventCooldown - dt);

  // 更新热/冰泉喷口周期与碰撞伤害判定
  for (const vent of rover.vents || []) {
    vent.phase = (vent.phase + dt) % vent.period;
    vent.warmup = vent.phase >= 1.5 && vent.phase < 2.25;
    vent.active = vent.phase >= 2.25;
    if (vent.active && rover.ventCooldown <= 0 && Math.abs(rover.x - vent.x) < 28) {
      state.hull = Math.max(5, state.hull - 3);
      rover.ventCooldown = 1.1;
      state.toast = { text: 'CRYO/THERMAL VENT PLUME! DRIVE CLEAR (-3% HULL)', timer: 1.8 };
      state.pendingSfx.push('echo');
    }
  }

  for (const node of rover.nodes) {
    if (node.pulse > 0) node.pulse = Math.max(0, node.pulse - dt);
  }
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

/** 执行地表三选一高价值科研勘探动作 */
export function executeSurveyAction(state, action) {
  const rover = state.rover;
  if (!rover || state.mode !== 'surface') return { ok: false };
  const site = state.sites.find((s) => s.id === rover.siteId);
  if (!site) return { ok: false };

  const ringSpec = RING_SPECS.find((r) => r.id === site.ring);
  const ringMult = ringSpec ? ringSpec.yieldMult : 1;
  const scannedCount = rover.nodes.filter((n) => n.scanned).length;
  const strataBonus = scannedCount >= 3 ? 1.25 : 1.0;

  if (action === 'surface_sweep') {
    if (site.surfaceSwept) {
      state.toast = { text: 'SURFACE RIDGE ALREADY SWEPT — TRY DEEP DRILL OR RELAY', timer: 2.0 };
      return { ok: false };
    }
    const fuelCost = 4;
    if (state.fuel < fuelCost) {
      state.toast = { text: 'NEED 4 FUEL FOR SURFACE SWEEP', timer: 2.0 };
      return { ok: false };
    }
    state.fuel -= fuelCost;
    state.fuelStats.directEquivalent += fuelCost;
    state.fuelStats.actualBurned += fuelCost;
    state.day = Math.min(state.eclipseDays, state.day + 0.5);

    const dataGain = Math.round(site.dataValue * 0.65 * ringMult * strataBonus);
    state.data += dataGain;
    site.surfaceSwept = true;
    site.discovered = true;
    site.surveyed = true;
    rover.nodes[0].scanned = true;
    rover.nodes[0].extracted = true;

    return {
      ok: true,
      action,
      site,
      dataGain,
      mutationId: null,
      headline: `Ridge sweep across ${site.strata[0]} (+${dataGain} Data).`,
      routeEffect: 'Zero hull wear · Surface stratum archived',
    };
  }

  if (action === 'deep_core_drill') {
    if (site.coreDrilled) {
      state.toast = { text: 'CORE ALREADY DRILLED ON THIS BODY', timer: 2.0 };
      return { ok: false };
    }
    const fuelCost = 12;
    if (state.fuel < fuelCost) {
      state.toast = { text: 'NEED 12 FUEL FOR DEEP CORE DRILL', timer: 2.0 };
      return { ok: false };
    }
    state.fuel -= fuelCost;
    state.fuelStats.directEquivalent += fuelCost;
    state.fuelStats.actualBurned += fuelCost;
    state.day = Math.min(state.eclipseDays, state.day + 1.2);

    const hullDamage = state.charterId === 'diver' ? 5 : scannedCount >= 3 ? 6 : 10;
    if (!site.isHome) {
      state.hull = Math.max(5, state.hull - hullDamage);
    }

    const warpBonus = state.mutations.warp_cartograph && site.ring === 3 ? 2.0 : 1.0;
    const dataGain = Math.round(site.dataValue * 1.35 * ringMult * strataBonus * warpBonus);
    state.data += dataGain;
    site.coreDrilled = true;
    site.discovered = true;
    site.surveyed = true;
    for (const node of rover.nodes) {
      node.scanned = true;
      node.extracted = true;
    }

    let unlockedMutation = null;
    if (site.mutationId && !state.mutations[site.mutationId]) {
      state.mutations[site.mutationId] = true;
      unlockedMutation = site.mutationId;
      // 解锁 Warp Cartograph 时立即可见全星系 Ring III 遗迹
      if (unlockedMutation === 'warp_cartograph') {
        for (const s of state.sites) {
          if (s.ring === 3) {
            s.scanned = true;
            s.signalStrength = 100;
          }
        }
      }
    }

    const mutSpec = unlockedMutation ? MUTATIONS[unlockedMutation] : null;
    return {
      ok: true,
      action,
      site,
      dataGain,
      mutationId: unlockedMutation,
      headline: site.finding,
      routeEffect: mutSpec
        ? `MUTATION UNLOCKED: ${mutSpec.label} (${mutSpec.short})`
        : `Deep core ${site.strata[2]} sampled (-${site.isHome ? 0 : hullDamage}% Hull)`,
    };
  }

  if (action === 'deploy_relay') {
    if (site.hasRelay) {
      state.toast = { text: 'RELAY SPIRE ALREADY ONLINE AT THIS WORLD', timer: 2.0 };
      return { ok: false };
    }
    const fuelCost = 8;
    if (state.fuel < fuelCost) {
      state.toast = { text: 'NEED 8 FUEL TO ANCHOR RELAY SPIRE', timer: 2.0 };
      return { ok: false };
    }
    state.fuel = Math.min(state.maxFuel, state.fuel - fuelCost + 35);
    state.hull = Math.min(state.maxHull, state.hull + 10);
    state.fuelStats.directEquivalent += fuelCost;
    state.fuelStats.actualBurned += fuelCost;
    state.fuelStats.coronaHarvested += 35;
    state.day = Math.min(state.eclipseDays, state.day + 0.8);

    const dataGain = Math.round(140 * ringMult);
    state.data += dataGain;
    site.hasRelay = true;
    site.discovered = true;
    site.surveyed = true;
    rover.nodes[1].scanned = true;
    rover.nodes[1].extracted = true;

    return {
      ok: true,
      action,
      site,
      dataGain,
      mutationId: null,
      headline: `Relay Spire anchored on ${site.name} (+35 Fuel, +10% Hull).`,
      routeEffect: 'Permanent Safe-Return Perimeter extended to this orbit',
    };
  }

  return { ok: false };
}
