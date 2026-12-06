// 远征总控状态机：大世界相机切换、探索-变异-三角定位闭环与胜负结算
import { CHARTERS, MUTATIONS, PHYSICS, STAR_CENTER, THROTTLE_MODES, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { generateStarSystem, stepOrbits } from './starfield.js';
import { generateAsteroidBelt, stepAsteroidsAndFlares } from './hazards.js';
import { stepShipFlight } from './flight.js';
import { stepScanner, emitCallout, emitParticles } from './scanner.js';
import { enterSurfaceSurvey, stepRover, executeSurveyAction } from './rover.js';
import { recordRouteLeg } from './milestones.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function createExpeditionState(charterId = 'pathfinder', seed = 17, mode = 'play') {
  const charter = CHARTERS.find((c) => c.id === charterId) || CHARTERS[0];
  const system = generateStarSystem(seed);
  const home = system.sites.find((s) => s.isHome) || system.sites[0];
  const startAngle = home.angle + 0.18;
  const shipX = home.x + 56;
  const shipY = home.y + 38;

  return {
    mode, charterId: charter.id, charterName: charter.name, throttleMode: 'cruise', seed,
    time: 0, windPhase: 0, flarePhase: 0, impactCooldown: 0, hazardHits: 0, beltClearPasses: 0,
    day: 1.0, eclipseDays: PHYSICS.eclipseDays, fuel: charter.fuel, maxFuel: charter.fuel,
    hull: charter.hull, maxHull: charter.hull, data: 0, muted: false, codexOpen: false,
    scanCooldown: 0, strandedTimer: 0, relayTopupCooldown: 0,
    stars: system.stars, sites: system.sites, anomalies: system.anomalies, slipstreams: system.slipstreams, squalls: system.squalls, asteroids: generateAsteroidBelt(seed),
    camera: { x: shipX, y: shipY, zoom: 1.0, targetZoom: 1.0, mode: 'follow' },
    ship: {
      x: shipX, y: shipY, vx: -Math.sin(startAngle) * 44, vy: Math.cos(startAngle) * 38, angle: startAngle + Math.PI * 0.5,
      scanBonus: charter.scanBonus, sailEfficiency: charter.sailEfficiency, wake: [], wakeTimer: 0, thrusting: false, inSlingshot: false, burnRate: 0,
    },
    mutations: { corona_skim: false, ion_sail: false, echo_lens: false, warp_cartograph: false, belt_deflector: false, seismic_amp: false },
    scanWaves: [], bearings: [], bearingHistory: [], triangulations: [], echoes: [], particles: [], callouts: [], pendingSfx: [], routeHistory: [],
    lastAnchorPos: { x: home.x, y: home.y },
    discoveryLog: [{ day: 1, siteId: home.id, siteName: home.name, ring: 1, headline: 'Home beacon active. Dock here anytime for free hull seal & fuel recharge.', dataGain: 0, routeEffect: 'Ring I Anchor Online', mutationId: null }],
    fuelStats: { directEquivalent: 0, actualBurned: 0, slingshotSaved: 0, coronaHarvested: 0 },
    hoveredSiteId: null, selectedSiteId: null, autopilotTargetId: null, dockedSiteId: null, hoverPoint: null, rover: null, endReason: '', victory: false, toast: { text: '', timer: 0 },
  };
}

export function toggleCameraMode(state) {
  if (state.mode !== 'play') return;
  const next = state.camera.mode === 'follow' ? 'sector' : 'follow';
  state.camera.mode = next;
  state.camera.targetZoom = next === 'sector' ? 0.42 : 1.0;
  state.toast = { text: next === 'sector' ? 'TACTICAL SECTOR ATLAS (PRESS [V] TO FOLLOW)' : 'FOLLOW CAM ENGAGED', timer: 1.8 };
  state.pendingSfx.push('echo');
}

export function findNearestDockableSite(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    const dist = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
    if (dist <= PHYSICS.dockRadius + site.radius * 0.72 && dist < bestDist) { best = site; bestDist = dist; }
  }
  return best;
}

export function recordDiscoveryResult(state, result) {
  if (!result || !result.ok) return;
  const { site, dataGain, mutationId, headline, routeEffect } = result;
  recordRouteLeg(state, state.lastAnchorPos.x, state.lastAnchorPos.y, site);
  state.lastAnchorPos = { x: site.x, y: site.y };
  state.discoveryLog.unshift({ day: Math.min(state.eclipseDays, Math.floor(state.day)), siteId: site.id, siteName: site.name, ring: site.ring, headline, dataGain, routeEffect, mutationId });
  emitCallout(state, site.x, site.y - site.radius - 28, mutationId ? `MUTATION: ${MUTATIONS[mutationId].label}` : `+${dataGain} DATA`, mutationId ? '#33d6c8' : '#fde68a');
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

export function cycleThrottleMode(state) {
  if (state.mode !== 'play') return;
  const order = ['thrift', 'cruise', 'overburn'];
  const next = order[(order.indexOf(state.throttleMode) + 1) % order.length];
  state.throttleMode = next;
  const spec = THROTTLE_MODES[next];
  state.toast = { text: `THROTTLE: ${spec.label} MODE (${Math.round(spec.burnMult * 100)}% FUEL RATE)`, timer: 1.9 };
  state.pendingSfx.push('echo');
}

export function toggleLandingOrOrbit(state) {
  if (state.codexOpen) { state.codexOpen = false; return; }
  if (state.mode === 'surface') {
    const dockedSite = state.rover ? state.sites.find((s) => s.id === state.rover.siteId) : null;
    state.mode = 'play'; state.rover = null;
    if (dockedSite) {
      state.ship.x = dockedSite.x + Math.cos(state.ship.angle) * (dockedSite.radius + 34);
      state.ship.y = dockedSite.y + Math.sin(state.ship.angle) * (dockedSite.radius + 34);
      state.ship.vx *= 0.2; state.ship.vy *= 0.2;
    }
    state.pendingSfx.push('echo'); return;
  }
  if (state.mode === 'play') {
    const target = findNearestDockableSite(state);
    if (!target) { state.toast = { text: 'FLY WITHIN DOCK RING OF A CELESTIAL BODY TO DEPLOY ROVER', timer: 2.0 }; return; }
    target.scanned = true; target.signalStrength = 100; state.autopilotTargetId = null; enterSurfaceSurvey(state, target);
  }
}

export function performSurfaceSurvey(state, action) {
  const result = executeSurveyAction(state, action);
  if (result.ok) recordDiscoveryResult(state, result);
  return result;
}

function stepCamera(state, dt) {
  const cam = state.camera;
  cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, dt * 6.5);
  if (cam.mode === 'sector') { cam.x += (STAR_CENTER.x + 260 - cam.x) * Math.min(1, dt * 6.5); cam.y += (STAR_CENTER.y - 30 - cam.y) * Math.min(1, dt * 6.5); return; }
  const halfW = (VIEW_WIDTH * 0.5) / cam.zoom; const halfH = (VIEW_HEIGHT * 0.5) / cam.zoom;
  const tx = clamp(state.ship.x + state.ship.vx * 0.18 + 90, halfW, WORLD_WIDTH - halfW);
  const ty = clamp(state.ship.y + state.ship.vy * 0.14, halfH, WORLD_HEIGHT - halfH);
  cam.x += (tx - cam.x) * Math.min(1, dt * 7.5); cam.y += (ty - cam.y) * Math.min(1, dt * 7.5);
}

export function stepExpedition(state, input, dt) {
  state.time += dt;
  if (state.toast.timer > 0) state.toast.timer = Math.max(0, state.toast.timer - dt);
  if (state.relayTopupCooldown > 0) state.relayTopupCooldown = Math.max(0, state.relayTopupCooldown - dt);
  if (state.codexOpen) { stepOrbits(state, dt * 0.12); return; }
  if (state.mode === 'title') {
    stepOrbits(state, dt * 0.45); stepAsteroidsAndFlares(state, dt);
    const ang = state.time * 0.18 - 0.55;
    state.ship.x = STAR_CENTER.x + Math.cos(ang) * 310; state.ship.y = STAR_CENTER.y + Math.sin(ang) * 310 * 0.84; state.ship.angle = ang + Math.PI * 0.5;
    Object.assign(state.camera, { mode: 'sector', zoom: 0.44, targetZoom: 0.44, x: STAR_CENTER.x + 60, y: STAR_CENTER.y + 10 });
    return;
  }
  if (state.mode === 'surface') {
    stepOrbits(state, dt * 0.15); stepAsteroidsAndFlares(state, dt); stepRover(state, input.rover, dt);
    state.day = Math.min(state.eclipseDays, state.day + dt * PHYSICS.daysPerSec * 0.35);
    if (state.day >= state.eclipseDays) finishExpedition(state, false, 'SOLAR ECLIPSE REACHED', 'The system entered total eclipse while on surface.');
    return;
  }
  if (state.mode !== 'play') return;
  stepOrbits(state, dt); stepShipFlight(state, input.ship, dt); stepAsteroidsAndFlares(state, dt); stepScanner(state, dt); stepCamera(state, dt);

  const dock = findNearestDockableSite(state); state.dockedSiteId = dock ? dock.id : null;
  if (dock && dock.isHome && (state.fuel < state.maxFuel || state.hull < state.maxHull)) {
    state.fuel = state.maxFuel; state.hull = state.maxHull;
    if (state.relayTopupCooldown <= 0) { state.relayTopupCooldown = 4.0; state.toast = { text: 'SOLARIS RELAY: FULL FUEL & HULL RESTORED', timer: 2.2 }; state.pendingSfx.push('discovery'); }
  } else if (dock && dock.hasRelay && state.fuel < state.maxFuel * 0.55) {
    state.fuel = Math.min(state.maxFuel, state.fuel + 18 * dt);
  }

  state.day = Math.min(state.eclipseDays, state.day + dt * PHYSICS.daysPerSec);
  const surveyedCount = state.sites.filter((s) => s.surveyed).length;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  state.strandedTimer = state.fuel <= 0.01 && speed < 8 && (!dock || !dock.hasRelay) ? state.strandedTimer + dt : 0;

  if (state.hull <= 0) finishExpedition(state, false, 'HULL BREACH', 'Extreme solar heat or belt impacts fractured the hull.');
  else if (state.strandedTimer >= 1.2) finishExpedition(state, false, 'FUEL EXHAUSTED', 'Drifting beyond relay tether before eclipse.');
  else if (surveyedCount === state.sites.length) finishExpedition(state, true, 'SYSTEM ATLAS COMPLETE', 'All frontier sites surveyed across Rings I–III!');
  else if (state.day >= state.eclipseDays) {
    const win = surveyedCount >= 6 || state.sites.find((s) => s.id === 'zenith-beacon')?.surveyed;
    finishExpedition(state, win, win ? 'ECLIPSE SURVEY ARCHIVED' : 'ECLIPSE WINDOW CLOSED', win ? `Archived ${surveyedCount}/${state.sites.length} worlds and ${state.data} data before darkness.` : `Solar eclipse fell with ${surveyedCount}/${state.sites.length} sites charted.`);
  }
}

function finishExpedition(state, victory, title, reason) {
  state.mode = victory ? 'victory' : 'gameover'; state.victory = victory; state.endTitle = title; state.endReason = reason; state.pendingSfx.push(victory ? 'victory' : 'gameover');
}
