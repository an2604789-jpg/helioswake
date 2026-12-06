// 小行星带险境、太阳耀斑相位更新与点击自动导航切线避日寻路
import { PHYSICS, STAR_CENTER } from './config.js';
import { createRng } from './starfield.js';

/** 生成 Ring II 与 Ring III 之间的确定性小行星带（留出两条净空通行走廊） */
export function generateAsteroidBelt(seed = 17) {
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  const asteroids = [];
  const gapAngles = [-0.15, 2.95];

  let guard = 0;
  while (asteroids.length < 44 && guard < 240) {
    guard += 1;
    const angle = rng() * Math.PI * 2;
    const nearGap = gapAngles.some((ga) => Math.abs(Math.atan2(Math.sin(angle - ga), Math.cos(angle - ga))) < 0.24);
    if (nearGap) continue;

    const orbitR = 274 + rng() * 24;
    const radius = 5.0 + rng() * 5.0;
    const verts = [];
    const nVerts = 6 + (asteroids.length % 3);
    for (let v = 0; v < nVerts; v += 1) {
      verts.push(0.72 + rng() * 0.44);
    }

    asteroids.push({
      angle,
      orbitR,
      orbitSpeed: (0.0045 + rng() * 0.0045) * (asteroids.length % 5 === 0 ? -1 : 1),
      radius,
      verts,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.9,
      x: STAR_CENTER.x + Math.cos(angle) * orbitR,
      y: STAR_CENTER.y + Math.sin(angle) * orbitR * 0.84,
    });
  }
  return asteroids;
}

/** 推进小行星带与恒星耀斑动画，并判定飞行模式下的碰撞刮擦 */
export function stepAsteroidsAndFlares(state, dt) {
  state.flarePhase = (state.flarePhase + dt * 1.15) % (Math.PI * 2);
  if (state.impactCooldown > 0) {
    state.impactCooldown = Math.max(0, state.impactCooldown - dt);
  }

  const speedScale = state.mode === 'title' ? 0.45 : state.mode === 'surface' ? 0.15 : 1.0;
  for (const ast of state.asteroids) {
    ast.angle += ast.orbitSpeed * dt * speedScale;
    ast.rot += ast.rotSpeed * dt * speedScale;
    ast.x = STAR_CENTER.x + Math.cos(ast.angle) * ast.orbitR;
    ast.y = STAR_CENTER.y + Math.sin(ast.angle) * ast.orbitR * 0.84;

    if (state.mode !== 'play' || state.impactCooldown > 0) continue;

    const dx = state.ship.x - ast.x;
    const dy = state.ship.y - ast.y;
    const dist = Math.hypot(dx, dy);
    if (dist < ast.radius + 11) {
      const nx = dist > 0.01 ? dx / dist : 1;
      const ny = dist > 0.01 ? dy / dist : 0;
      state.ship.vx = nx * 82 + state.ship.vx * 0.25;
      state.ship.vy = ny * 82 + state.ship.vy * 0.25;
      const dmg = state.throttleMode === 'thrift' ? 3 : 6;
      state.hull = Math.max(0, state.hull - dmg);
      state.impactCooldown = 0.85;
      state.hazardHits += 1;

      state.callouts.push({
        x: state.ship.x,
        y: state.ship.y - 20,
        text: `BELT GRAZE -${dmg}%`,
        color: '#fda4af',
        life: 1.25,
        maxLife: 1.25,
      });
      for (let i = 0; i < 8; i += 1) {
        const a = (Math.PI * 2 * i) / 8;
        state.particles.push({
          x: ast.x,
          y: ast.y,
          vx: Math.cos(a) * 58,
          vy: Math.sin(a) * 58,
          r: 1.8,
          color: '#fb923c',
          life: 0.45,
          maxLife: 0.45,
        });
      }
      state.pendingSfx.push('echo');
      break;
    }
  }
}

/** 计算自动驾驶避日安全航向：若直线穿过恒星危险圈且未解锁日冕采能，自动走切线绕日 */
export function computeSunSafeHeading(ship, target, hasCoronaSkim) {
  const direct = Math.atan2(target.y - ship.y, target.x - ship.x);
  if (hasCoronaSkim) return direct;

  const vx = target.x - ship.x;
  const vy = target.y - ship.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1) return direct;

  const t = Math.max(0, Math.min(1, ((STAR_CENTER.x - ship.x) * vx + (STAR_CENTER.y - ship.y) * vy) / lenSq));
  const closestX = ship.x + t * vx;
  const closestY = ship.y + t * vy;
  const minDist = Math.hypot(closestX - STAR_CENTER.x, closestY - STAR_CENTER.y);

  const safeClearance = PHYSICS.coronaDangerRadius + 30;
  if (minDist >= safeClearance) return direct;

  const shipAng = Math.atan2(ship.y - STAR_CENTER.y, ship.x - STAR_CENTER.x);
  const targetAng = Math.atan2(target.y - STAR_CENTER.y, target.x - STAR_CENTER.x);
  const delta = Math.atan2(Math.sin(targetAng - shipAng), Math.cos(targetAng - shipAng));
  const sign = delta >= 0 ? 1 : -1;
  const wpAngle = shipAng + sign * 0.58;
  const wpR = Math.max(122, Math.hypot(ship.x - STAR_CENTER.x, ship.y - STAR_CENTER.y));
  const wpX = STAR_CENTER.x + Math.cos(wpAngle) * wpR;
  const wpY = STAR_CENTER.y + Math.sin(wpAngle) * wpR * 0.84;

  return Math.atan2(wpY - ship.y, wpX - ship.x);
}
