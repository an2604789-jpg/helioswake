// 牛顿惯性推进、漂移尾迹、三档巡航节油、切线避日导航与航线安全圈预测
import { PHYSICS, STAR_CENTER, THROTTLE_MODES } from './config.js';
import { sampleFlowField } from './starfield.js';
import { computeSunSafeHeading } from './hazards.js';

/** 推进飞船牛顿飞行、引力弹弓加成与日冕充能 */
export function stepShipFlight(state, input, dt) {
  const ship = state.ship;
  const flow = sampleFlowField(state, ship.x, ship.y);

  // 自动导航至目标天体（点击天体触发，切线绕避日冕并防过冲吸附）
  if (state.autopilotTargetId) {
    const target = state.sites.find((s) => s.id === state.autopilotTargetId);
    if (target) {
      const dx = target.x - ship.x;
      const dy = target.y - ship.y;
      const dist = Math.hypot(dx, dy);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (dist <= Math.max(26, speed * dt)) {
        ship.x = target.x - Math.cos(ship.angle) * (target.radius + 12);
        ship.y = target.y - Math.sin(ship.angle) * (target.radius + 12);
        ship.vx *= 0.25;
        ship.vy *= 0.25;
        state.autopilotTargetId = null;
      } else {
        const desired = computeSunSafeHeading(ship, target, Boolean(state.mutations.corona_skim));
        const diff = Math.atan2(Math.sin(desired - ship.angle), Math.cos(desired - ship.angle));
        ship.angle += Math.sign(diff) * Math.min(Math.abs(diff), PHYSICS.turnSpeed * dt * 1.45);
        if (Math.abs(diff) < 0.72 && dist > 32) {
          input = { ...input, thrust: 1 };
        }
      }
    } else {
      state.autopilotTargetId = null;
    }
  }

  if (input.turn) {
    ship.angle += input.turn * PHYSICS.turnSpeed * dt;
  }

  const activeThrottle = input.overburn
    ? THROTTLE_MODES.overburn
    : (THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise);

  let thrusting = false;
  let burnRate = 0;

  if (input.thrust > 0 && state.fuel > 0) {
    thrusting = true;
    const ionSailActive = flow.inSquall && Boolean(state.mutations.ion_sail);
    const sailBoost = flow.inSlipstream ? 1.32 * ship.sailEfficiency : 1.0;
    const accel = PHYSICS.thrustAccel * activeThrottle.thrustMult * sailBoost * (ionSailActive ? 1.8 : 1);

    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;

    // 引力弹弓 / 顺流 / Coast 档位 / Ion Sail 均显著节油，供 Codex 柱状图真实统计
    const baseBurn = PHYSICS.baseBurnPerSec * activeThrottle.burnMult * dt;
    let actualBurn = baseBurn;
    if (ionSailActive) {
      actualBurn = 0;
    } else if (flow.slingshotSite || flow.inSlipstream) {
      actualBurn = baseBurn * (1 - PHYSICS.slingshotSavings);
    } else if (flow.inSquall) {
      actualBurn = baseBurn * PHYSICS.squallPenalty;
    }

    const saved = Math.max(0, baseBurn - actualBurn);
    state.fuelStats.directEquivalent += baseBurn;
    state.fuelStats.actualBurned += actualBurn;
    state.fuelStats.slingshotSaved += saved;

    state.fuel = Math.max(0, state.fuel - actualBurn);
    burnRate = actualBurn / Math.max(dt, 0.001);
  }

  // 太阳风流带提供柔和漂移推力
  if (flow.inSlipstream) {
    ship.vx += flow.windVx * dt * 0.85;
    ship.vy += flow.windVy * dt * 0.85;
  }

  // 惯性阻尼（COAST 档位阻力更小、滑行更远）
  const drag = Math.exp(-PHYSICS.linearDrag * activeThrottle.dragMult * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = flow.inSquall && state.mutations.ion_sail ? PHYSICS.maxSpeed * 1.45 : PHYSICS.maxSpeed;
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }

  ship.x = Math.max(40, Math.min(1010, ship.x + ship.vx * dt));
  ship.y = Math.max(78, Math.min(768, ship.y + ship.vy * dt));

  // 日冕效应：解锁 Corona Skim 后免费充能，否则受高温损伤
  if (flow.inCorona) {
    if (state.mutations.corona_skim) {
      const gained = Math.min(state.maxFuel - state.fuel, 14 * dt);
      state.fuel += gained;
      state.fuelStats.coronaHarvested += gained;
    } else if (Math.hypot(ship.x - STAR_CENTER.x, ship.y - STAR_CENTER.y) < PHYSICS.coronaDangerRadius) {
      state.hull = Math.max(0, state.hull - 16 * dt);
    }
  }

  // 记录可见惯性漂移尾迹带
  ship.thrusting = thrusting;
  ship.inSlingshot = Boolean(flow.slingshotSite || flow.inSlipstream);
  ship.burnRate = burnRate;
  ship.wakeTimer += dt;
  if (ship.wakeTimer >= 0.03) {
    ship.wakeTimer = 0;
    ship.wake.push({
      x: ship.x - Math.cos(ship.angle) * 14,
      y: ship.y - Math.sin(ship.angle) * 14,
      vx: ship.vx,
      vy: ship.vy,
      slingshot: ship.inSlingshot,
      thrusting,
      life: 1.0,
    });
    if (ship.wake.length > 42) ship.wake.shift();
  }
  for (const w of ship.wake) {
    w.life = Math.max(0, w.life - dt * 0.72);
  }
}

/** 计算到目标星体的预测航线能耗、引力弹弓节油比例及返航安全状态 */
export function predictRoute(state, targetX, targetY) {
  const ship = state.ship;
  const dist = Math.hypot(targetX - ship.x, targetY - ship.y);
  const midX = (ship.x + targetX) * 0.5;
  const midY = (ship.y + targetY) * 0.5;
  const midFlow = sampleFlowField(state, midX, midY);

  const tMode = THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise;
  const hasSlingshot = Boolean(midFlow.slingshotSite || midFlow.inSlipstream);
  const directFuel = (dist / 135) * PHYSICS.baseBurnPerSec * tMode.burnMult;
  const estimatedFuel = Math.max(1, Math.round(directFuel * (hasSlingshot ? 1 - PHYSICS.slingshotSavings : 1)));
  const savingsPct = hasSlingshot ? 55 : 0;
  const travelDays = Math.max(0.4, Number((((dist / 120) * 0.65) / Math.max(0.7, tMode.thrustMult)).toFixed(1)));

  // 找最近可用中继/母港计算安全返航圈半径
  let minRelayDist = Infinity;
  for (const s of state.sites) {
    if (s.hasRelay) {
      const d = Math.hypot(targetX - s.x, targetY - s.y);
      if (d < minRelayDist) minRelayDist = d;
    }
  }
  const returnFuelNeeded = Math.round((minRelayDist / 135) * PHYSICS.baseBurnPerSec * tMode.burnMult * 0.75);
  const safeAfterArrival = state.fuel - estimatedFuel >= returnFuelNeeded * 0.85;
  const safeRadiusPx = Math.max(55, (state.fuel / (PHYSICS.baseBurnPerSec * tMode.burnMult)) * 98);

  return {
    dist,
    estimatedFuel,
    savingsPct,
    travelDays,
    hasSlingshot,
    safeAfterArrival,
    safeRadiusPx,
  };
}
