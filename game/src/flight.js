// 牛顿惯性推进、漂移尾迹、三档巡航节油、自动避障导航与大世界航线预测
import { PHYSICS, STAR_CENTER, THROTTLE_MODES, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { sampleFlowField } from './starfield.js';
import { computeSunSafeHeading } from './hazards.js';

export function stepShipFlight(state, input, dt) {
  const ship = state.ship;
  const flow = sampleFlowField(state, ship.x, ship.y);

  if (state.autopilotTargetId) {
    const target = state.sites.find((s) => s.id === state.autopilotTargetId);
    if (target) {
      const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (dist <= Math.max(target.radius + 36, speed * dt)) {
        ship.x = target.x - Math.cos(ship.angle) * (target.radius + 24);
        ship.y = target.y - Math.sin(ship.angle) * (target.radius + 24);
        ship.vx *= 0.25;
        ship.vy *= 0.25;
        state.autopilotTargetId = null;
      } else {
        const desired = computeSunSafeHeading(ship, target, Boolean(state.mutations.corona_skim));
        const diff = Math.atan2(Math.sin(desired - ship.angle), Math.cos(desired - ship.angle));
        ship.angle += Math.sign(diff) * Math.min(Math.abs(diff), PHYSICS.turnSpeed * dt * 1.45);
        if (Math.abs(diff) < 0.72 && dist > target.radius + 42) input = { ...input, thrust: 1 };
      }
    } else {
      state.autopilotTargetId = null;
    }
  }
  if (input.turn) ship.angle += input.turn * PHYSICS.turnSpeed * dt;

  const activeThrottle = input.overburn ? THROTTLE_MODES.overburn : (THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise);
  let thrusting = false;
  let burnRate = 0;

  if (input.thrust > 0 && state.fuel > 0) {
    thrusting = true;
    const ionSailActive = flow.inSquall && Boolean(state.mutations.ion_sail);
    const sailBoost = flow.inSlipstream ? 1.32 * ship.sailEfficiency : 1.0;
    const accel = PHYSICS.thrustAccel * activeThrottle.thrustMult * sailBoost * (ionSailActive ? 1.8 : 1);
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;

    const nominalCruiseBurn = PHYSICS.baseBurnPerSec * dt;
    const baseBurn = nominalCruiseBurn * activeThrottle.burnMult;
    const actualBurn = ionSailActive ? 0 : (flow.slingshotSite || flow.inSlipstream) ? baseBurn * (1 - PHYSICS.slingshotSavings) : flow.inSquall ? baseBurn * PHYSICS.squallPenalty : baseBurn;
    const equivalent = Math.max(nominalCruiseBurn, baseBurn);
    state.fuelStats.directEquivalent += equivalent;
    state.fuelStats.actualBurned += actualBurn;
    state.fuelStats.slingshotSaved += Math.max(0, equivalent - actualBurn);
    state.fuel = Math.max(0, state.fuel - actualBurn);
    burnRate = actualBurn / Math.max(dt, 0.001);
  }

  if (flow.inSlipstream) {
    ship.vx += flow.windVx * dt * 0.88;
    ship.vy += flow.windVy * dt * 0.88;
  }
  const drag = Math.exp(-PHYSICS.linearDrag * activeThrottle.dragMult * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = flow.inSquall && state.mutations.ion_sail ? PHYSICS.maxSpeed * 1.45 : PHYSICS.maxSpeed;
  if (speed > cap) { ship.vx = (ship.vx / speed) * cap; ship.vy = (ship.vy / speed) * cap; }

  ship.x = Math.max(110, Math.min(WORLD_WIDTH - 110, ship.x + ship.vx * dt));
  ship.y = Math.max(110, Math.min(WORLD_HEIGHT - 110, ship.y + ship.vy * dt));

  if (flow.inCorona) {
    if (state.mutations.corona_skim) {
      const gained = Math.min(state.maxFuel - state.fuel, 14 * dt);
      state.fuel += gained;
      state.fuelStats.coronaHarvested += gained;
    } else if (Math.hypot(ship.x - STAR_CENTER.x, ship.y - STAR_CENTER.y) < PHYSICS.coronaDangerRadius) {
      state.hull = Math.max(0, state.hull - 16 * dt);
    }
  }

  ship.thrusting = thrusting;
  ship.inSlingshot = Boolean(flow.slingshotSite || flow.inSlipstream);
  ship.burnRate = burnRate;
  ship.wakeTimer += dt;
  if (ship.wakeTimer >= 0.03) {
    ship.wakeTimer = 0;
    ship.wake.push({ x: ship.x - Math.cos(ship.angle) * 18, y: ship.y - Math.sin(ship.angle) * 18, slingshot: ship.inSlingshot, thrusting, life: 1.0 });
    if (ship.wake.length > 46) ship.wake.shift();
  }
  for (const w of ship.wake) w.life = Math.max(0, w.life - dt * 0.72);
}

export function predictRoute(state, targetX, targetY) {
  const ship = state.ship;
  const dist = Math.hypot(targetX - ship.x, targetY - ship.y);
  const startFlow = sampleFlowField(state, ship.x, ship.y);
  const midFlow = sampleFlowField(state, (ship.x + targetX) * 0.5, (ship.y + targetY) * 0.5);
  const endFlow = sampleFlowField(state, targetX, targetY);
  const tMode = THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise;
  const hasSlingshot = Boolean(midFlow.slingshotSite || midFlow.inSlipstream || startFlow.slingshotSite || startFlow.inSlipstream || endFlow.slingshotSite);
  const directFuel = (dist / 290) * PHYSICS.baseBurnPerSec * tMode.burnMult;
  const estimatedFuel = Math.max(1, Math.round(directFuel * (hasSlingshot ? 1 - PHYSICS.slingshotSavings : 1)));
  let minRelayDist = Infinity;
  for (const s of state.sites) if (s.hasRelay) minRelayDist = Math.min(minRelayDist, Math.hypot(targetX - s.x, targetY - s.y));
  const returnFuelNeeded = Math.round((minRelayDist / 290) * PHYSICS.baseBurnPerSec * tMode.burnMult * 0.75);
  return {
    dist, estimatedFuel, savingsPct: hasSlingshot ? 55 : 0,
    travelDays: Math.max(0.4, Number((((dist / 260) * 0.65) / Math.max(0.7, tMode.thrustMult)).toFixed(1))),
    hasSlingshot, safeAfterArrival: state.fuel - estimatedFuel >= returnFuelNeeded * 0.85,
    safeRadiusPx: Math.max(130, (state.fuel / (PHYSICS.baseBurnPerSec * tMode.burnMult)) * 215),
  };
}
