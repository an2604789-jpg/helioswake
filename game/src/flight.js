// 牛顿惯性推进、漂移尾迹、三档巡航与大世界航线预测
import { PHYSICS, STAR_CENTER, THROTTLE_MODES, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { computeSunSafeHeading } from './hazards.js';
import { sampleFlowField } from './starfield.js';

export function stepShipFlight(state, input, dt) {
  const ship = state.ship, flow = sampleFlowField(state, ship.x, ship.y);
  if (state.autopilotTargetId) {
    const t = state.sites.find((s) => s.id === state.autopilotTargetId);
    if (t) {
      const dist = Math.hypot(t.x - ship.x, t.y - ship.y), spd = Math.hypot(ship.vx, ship.vy);
      if (dist <= Math.max(t.radius + 36, spd * dt)) {
        ship.x = t.x - Math.cos(ship.angle) * (t.radius + 24); ship.y = t.y - Math.sin(ship.angle) * (t.radius + 24);
        ship.vx *= 0.25; ship.vy *= 0.25; state.autopilotTargetId = null;
      } else {
        const des = computeSunSafeHeading(ship, t, Boolean(state.mutations.corona_skim));
        const diff = Math.atan2(Math.sin(des - ship.angle), Math.cos(des - ship.angle));
        ship.angle += Math.sign(diff) * Math.min(Math.abs(diff), PHYSICS.turnSpeed * dt * 1.45);
        if (Math.abs(diff) < 0.72 && dist > t.radius + 42) input = { ...input, thrust: 1 };
      }
    } else state.autopilotTargetId = null;
  }
  if (input.turn) ship.angle += input.turn * PHYSICS.turnSpeed * dt;

  const thr = input.overburn ? THROTTLE_MODES.overburn : (THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise);
  let thrusting = false, burnRate = 0;
  if (input.thrust > 0 && state.fuel > 0) {
    thrusting = true;
    const ion = flow.inSquall && Boolean(state.mutations.ion_sail);
    const accel = PHYSICS.thrustAccel * thr.thrustMult * (flow.inSlipstream ? 1.32 * ship.sailEfficiency : 1) * (ion ? 1.8 : 1);
    ship.vx += Math.cos(ship.angle) * accel * dt; ship.vy += Math.sin(ship.angle) * accel * dt;
    const nom = PHYSICS.baseBurnPerSec * dt, base = nom * thr.burnMult;
    const act = ion ? 0 : (flow.slingshotSite || flow.inSlipstream) ? base * (1 - PHYSICS.slingshotSavings) : flow.inSquall ? base * PHYSICS.squallPenalty : base;
    const eq = Math.max(nom, base);
    state.fuelStats.directEquivalent += eq; state.fuelStats.actualBurned += act; state.fuelStats.slingshotSaved += Math.max(0, eq - act);
    state.fuel = Math.max(0, state.fuel - act); burnRate = act / Math.max(dt, 0.001);
  }
  if (flow.inSlipstream) { ship.vx += flow.windVx * dt * 0.88; ship.vy += flow.windVy * dt * 0.88; }
  const drag = Math.exp(-PHYSICS.linearDrag * thr.dragMult * dt);
  ship.vx *= drag; ship.vy *= drag;
  const spd = Math.hypot(ship.vx, ship.vy), cap = flow.inSquall && state.mutations.ion_sail ? PHYSICS.maxSpeed * 1.45 : PHYSICS.maxSpeed;
  if (spd > cap) { ship.vx = (ship.vx / spd) * cap; ship.vy = (ship.vy / spd) * cap; }
  ship.x = Math.max(110, Math.min(WORLD_WIDTH - 110, ship.x + ship.vx * dt));
  ship.y = Math.max(110, Math.min(WORLD_HEIGHT - 110, ship.y + ship.vy * dt));

  if (flow.inCorona) {
    if (state.mutations.corona_skim) { const g = Math.min(state.maxFuel - state.fuel, 14 * dt); state.fuel += g; state.fuelStats.coronaHarvested += g; }
    else if (Math.hypot(ship.x - STAR_CENTER.x, ship.y - STAR_CENTER.y) < PHYSICS.coronaDangerRadius) state.hull = Math.max(0, state.hull - 16 * dt);
  }
  ship.thrusting = thrusting; ship.inSlingshot = Boolean(flow.slingshotSite || flow.inSlipstream); ship.burnRate = burnRate;
  ship.wakeTimer += dt;
  if (ship.wakeTimer >= 0.03) {
    ship.wakeTimer = 0;
    ship.wake.push({ x: ship.x - Math.cos(ship.angle) * 18, y: ship.y - Math.sin(ship.angle) * 18, slingshot: ship.inSlingshot, thrusting, life: 1 });
    if (ship.wake.length > 46) ship.wake.shift();
  }
  for (const w of ship.wake) w.life = Math.max(0, w.life - dt * 0.72);
}

export function predictRoute(state, tx, ty) {
  const ship = state.ship, dist = Math.hypot(tx - ship.x, ty - ship.y);
  const f0 = sampleFlowField(state, ship.x, ship.y), fm = sampleFlowField(state, (ship.x + tx) * 0.5, (ship.y + ty) * 0.5), f1 = sampleFlowField(state, tx, ty);
  const tm = THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise;
  const hasSlingshot = Boolean(fm.slingshotSite || fm.inSlipstream || f0.slingshotSite || f0.inSlipstream || f1.slingshotSite);
  const estimatedFuel = Math.max(1, Math.round((dist / 290) * PHYSICS.baseBurnPerSec * tm.burnMult * (hasSlingshot ? 1 - PHYSICS.slingshotSavings : 1)));
  let minRelay = Infinity;
  for (const s of state.sites) if (s.hasRelay) minRelay = Math.min(minRelay, Math.hypot(tx - s.x, ty - s.y));
  const retNeed = Math.round((minRelay / 290) * PHYSICS.baseBurnPerSec * tm.burnMult * 0.75);
  return {
    dist, estimatedFuel, savingsPct: hasSlingshot ? 55 : 0,
    travelDays: Math.max(0.4, Number((((dist / 260) * 0.65) / Math.max(0.7, tm.thrustMult)).toFixed(1))),
    hasSlingshot, safeAfterArrival: state.fuel - estimatedFuel >= retNeed * 0.85,
    safeRadiusPx: Math.max(130, (state.fuel / (PHYSICS.baseBurnPerSec * tm.burnMult)) * 215),
  };
}
