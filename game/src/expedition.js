// 远征总控状态机：开局配置、探索-变异因果闭环、险境推进、停靠判据与胜负结算
import { CHARTERS, MUTATIONS, PHYSICS, STAR_CENTER, THROTTLE_MODES } from './config.js';
import { generateStarSystem, stepOrbits } from './starfield.js';
import { generateAsteroidBelt, stepAsteroidsAndFlares } from './hazards.js';
import { stepShipFlight } from './flight.js';
import { stepScanner, emitCallout, emitParticles } from './scanner.js';
import { enterSurfaceSurvey, stepRover, executeSurveyAction } from './rover.js';
import { recordRouteLeg } from './milestones.js';

/** 创建完整可序列化的远征状态 */
export function createExpeditionState(charterId = 'pathfinder', seed = 17, mode = 'title') {
  const charter = CHARTERS.find((c) => c.id === charterId) || CHARTERS[0];
  const system = generateStarSystem(seed);
  const home = system.sites.find((s) => s.isHome) || system.sites[0];
  const startAngle = home.angle + 0.25;

  return {
    mode,
    charterId: charter.id,
    charterName: charter.name,
    throttleMode: 'cruise',
    seed,
    time: 0,
    windPhase: 0,
    flarePhase: 0,
    impactCooldown: 0,
    hazardHits: 0,
    day: 1.0,
    eclipseDays: PHYSICS.eclipseDays,
    fuel: charter.fuel,
    maxFuel: charter.fuel,
    hull: charter.hull,
    maxHull: charter.hull,
    data: 0,
    muted: false,
    codexOpen: false,
    scanCooldown: 0,
    strandedTimer: 0,
    relayTopupCooldown: 0,

    stars: system.stars,
    sites: system.sites,
    slipstreams: system.slipstreams,
    squalls: system.squalls,
    asteroids: generateAsteroidBelt(seed),

    ship: {
      x: home.x + 28,
      y: home.y + 18,
      vx: -Math.sin(startAngle) * 32,
      vy: Math.cos(startAngle) * 26,
      angle: startAngle + Math.PI * 0.5,
      scanBonus: charter.scanBonus,
      sailEfficiency: charter.sailEfficiency,
      wake: [],
      wakeTimer: 0,
      thrusting: false,
      inSlingshot: false,
      burnRate: 0,
    },

    mutations: {
      corona_skim: false,
      ion_sail: false,
      echo_lens: false,
      warp_cartograph: false,
    },

    scanWaves: [],
    bearings: [],
    echoes: [],
    particles: [],
    callouts: [],
    pendingSfx: [],
    routeHistory: [],
    lastAnchorPos: { x: home.x, y: home.y },

    discoveryLog: [
      {
        day: 1,
        siteId: home.id,
        siteName: home.name,
        ring: 1,
        headline: 'Home beacon active. Dock here anytime for free hull seal & fuel recharge.',
        dataGain: 0,
        routeEffect: 'Ring I Anchor Online',
        mutationId: null,
      },
    ],

    fuelStats: {
      directEquivalent: 0,
      actualBurned: 0,
      slingshotSaved: 0,
      coronaHarvested: 0,
    },

    hoveredSiteId: null,
    selectedSiteId: null,
    autopilotTargetId: null,
    dockedSiteId: null,
    hoverPoint: null,
    rover: null,
    endReason: '',
    victory: false,
    toast: { text: '', timer: 0 },
  };
}

/** 查找飞船当前紧邻可着陆/停靠的天体 */
export function findNearestDockableSite(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    const dist = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
    const threshold = PHYSICS.dockRadius + site.radius * 0.45;
    if (dist <= threshold && dist < bestDist) {
      best = site;
      bestDist = dist;
    }
  }
  return best;
}

/** 写入发现日志并在主视图弹出奖励反馈 */
export function recordDiscoveryResult(state, result) {
  if (!result || !result.ok) return;
  const { site, dataGain, mutationId, headline, routeEffect } = result;
  recordRouteLeg(state, state.lastAnchorPos.x, state.lastAnchorPos.y, site);
  state.lastAnchorPos = { x: site.x, y: site.y };

  state.discoveryLog.unshift({
    day: Math.min(state.eclipseDays, Math.floor(state.day)),
    siteId: site.id,
    siteName: site.name,
    ring: site.ring,
    headline,
    dataGain,
    routeEffect,
    mutationId,
  });

  emitCallout(
    state,
    site.x,
    site.y - site.radius - 20,
    mutationId ? `MUTATION: ${MUTATIONS[mutationId].label}` : `+${dataGain} DATA`,
    mutationId ? '#33d6c8' : '#fde68a',
  );
  emitParticles(state, site.x, site.y, mutationId ? 24 : 14, mutationId ? '#33d6c8' : '#f59e0b');

  if (mutationId) {
    const mut = MUTATIONS[mutationId];
    state.toast = { text: `ROUTE MUTATION UNLOCKED: ${mut.label} — ${mut.short}`, timer: 3.6 };
    state.pendingSfx.push('mutation');
  } else {
    state.toast = { text: `${site.name} ARCHIVED (+${dataGain} DATA)`, timer: 2.3 };
    state.pendingSfx.push('discovery');
  }
}

/** 切换巡航节油/常规/强推档位 */
export function cycleThrottleMode(state) {
  if (state.mode !== 'play') return;
  const order = ['thrift', 'cruise', 'overburn'];
  const next = order[(order.indexOf(state.throttleMode) + 1) % order.length];
  state.throttleMode = next;
  const spec = THROTTLE_MODES[next];
  state.toast = { text: `THROTTLE: ${spec.label} MODE (${Math.round(spec.burnMult * 100)}% FUEL RATE)`, timer: 1.9 };
  state.pendingSfx.push('echo');
}

/** 玩家按 [E] 或点击按钮着陆/返回轨道 */
export function toggleLandingOrOrbit(state) {
  if (state.codexOpen) {
    state.codexOpen = false;
    return;
  }

  if (state.mode === 'surface') {
    const dockedSite = state.rover ? state.sites.find((s) => s.id === state.rover.siteId) : null;
    state.mode = 'play';
    state.rover = null;
    if (dockedSite) {
      state.ship.x = dockedSite.x + Math.cos(state.ship.angle) * (dockedSite.radius + 20);
      state.ship.y = dockedSite.y + Math.sin(state.ship.angle) * (dockedSite.radius + 20);
      state.ship.vx *= 0.2;
      state.ship.vy *= 0.2;
    }
    state.pendingSfx.push('echo');
    return;
  }

  if (state.mode === 'play') {
    const target = findNearestDockableSite(state);
    if (!target) {
      state.toast = { text: 'FLY WITHIN DOCK RING OF A CELESTIAL BODY TO DEPLOY ROVER', timer: 2.0 };
      return;
    }
    target.scanned = true;
    target.signalStrength = 100;
    state.autopilotTargetId = null;
    enterSurfaceSurvey(state, target);
  }
}

/** 执行地表科研动作并更新航线日志 */
export function performSurfaceSurvey(state, action) {
  const result = executeSurveyAction(state, action);
  if (result.ok) {
    recordDiscoveryResult(state, result);
  }
  return result;
}

/** 推进一帧游戏主仿真 */
export function stepExpedition(state, input, dt) {
  state.time += dt;
  if (state.toast.timer > 0) {
    state.toast.timer = Math.max(0, state.toast.timer - dt);
  }
  if (state.relayTopupCooldown > 0) {
    state.relayTopupCooldown = Math.max(0, state.relayTopupCooldown - dt);
  }

  if (state.codexOpen) {
    stepOrbits(state, dt * 0.12);
    return;
  }

  if (state.mode === 'title') {
    stepOrbits(state, dt * 0.45);
    stepAsteroidsAndFlares(state, dt);
    // 标题视图下保持恒星周围微弱自转与优雅航迹感
    const ang = state.time * 0.22 - 0.55;
    state.ship.x = STAR_CENTER.x + Math.cos(ang) * 145;
    state.ship.y = STAR_CENTER.y + Math.sin(ang) * 145 * 0.84;
    state.ship.angle = ang + Math.PI * 0.5;
    state.ship.wakeTimer += dt;
    if (state.ship.wakeTimer >= 0.04) {
      state.ship.wakeTimer = 0;
      state.ship.wake.push({
        x: state.ship.x,
        y: state.ship.y,
        slingshot: true,
        thrusting: true,
        life: 1,
      });
      if (state.ship.wake.length > 36) state.ship.wake.shift();
    }
    for (const w of state.ship.wake) w.life = Math.max(0, w.life - dt * 0.7);
    return;
  }

  if (state.mode === 'surface') {
    stepOrbits(state, dt * 0.15);
    stepAsteroidsAndFlares(state, dt);
    stepRover(state, input.rover, dt);
    state.day = Math.min(state.eclipseDays, state.day + dt * PHYSICS.daysPerSec * 0.35);
    if (state.day >= state.eclipseDays) {
      finishExpedition(state, false, 'SOLAR ECLIPSE REACHED', 'The system entered total eclipse while on surface.');
    }
    return;
  }

  if (state.mode !== 'play') return;

  stepOrbits(state, dt);
  stepShipFlight(state, input.ship, dt);
  stepAsteroidsAndFlares(state, dt);
  stepScanner(state, dt);

  const dock = findNearestDockableSite(state);
  state.dockedSiteId = dock ? dock.id : null;

  // 母港/中继站自动补给
  if (dock && dock.isHome && (state.fuel < state.maxFuel || state.hull < state.maxHull)) {
    state.fuel = state.maxFuel;
    state.hull = state.maxHull;
    if (state.relayTopupCooldown <= 0) {
      state.relayTopupCooldown = 4.0;
      state.toast = { text: 'SOLARIS RELAY: FULL FUEL & HULL RESTORED', timer: 2.2 };
      state.pendingSfx.push('discovery');
    }
  } else if (dock && dock.hasRelay && state.fuel < state.maxFuel * 0.55) {
    state.fuel = Math.min(state.maxFuel, state.fuel + 18 * dt);
  }

  state.day = Math.min(state.eclipseDays, state.day + dt * PHYSICS.daysPerSec);

  const surveyedCount = state.sites.filter((s) => s.surveyed).length;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);

  if (state.fuel <= 0.01 && speed < 6 && (!dock || !dock.hasRelay)) {
    state.strandedTimer += dt;
  } else {
    state.strandedTimer = 0;
  }

  if (state.hull <= 0) {
    finishExpedition(state, false, 'HULL BREACH', 'Extreme solar heat fractured the clipper hull.');
  } else if (state.strandedTimer >= 1.2) {
    finishExpedition(state, false, 'FUEL EXHAUSTED', 'Drifting beyond relay tether before eclipse.');
  } else if (surveyedCount === state.sites.length) {
    finishExpedition(state, true, 'SYSTEM ATLAS COMPLETE', 'All 12 celestial sites across Rings I–III surveyed!');
  } else if (state.day >= state.eclipseDays) {
    const win = surveyedCount >= 6 || state.sites.find((s) => s.id === 'zenith-beacon')?.surveyed;
    finishExpedition(
      state,
      win,
      win ? 'ECLIPSE SURVEY ARCHIVED' : 'ECLIPSE WINDOW CLOSED',
      win
        ? `Archived ${surveyedCount}/12 celestial worlds and ${state.data} telemetry data before darkness.`
        : `Solar eclipse fell with ${surveyedCount}/12 sites charted.`,
    );
  }
}

function finishExpedition(state, victory, title, reason) {
  state.mode = victory ? 'victory' : 'gameover';
  state.victory = victory;
  state.endTitle = title;
  state.endReason = reason;
  state.pendingSfx.push(victory ? 'victory' : 'gameover');
}
