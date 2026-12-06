// 68颗动态小行星带、太阳耀斑相位推进、Belt Shield减伤与日冕/缺口避障自动寻路
import { PHYSICS, STAR_CENTER } from './config.js';
import { createRng } from './starfield.js';

export const PASS_CORRIDORS = [
  { id: 'PASS α', angle: -0.15 },
  { id: 'PASS β', angle: 2.95 },
];

/** 生成 Ring II 与 Ring III 之间带清晰双通道缺口的 68 颗小行星带 */
export function generateAsteroidBelt(seed = 17) {
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  const asteroids = [];
  let guard = 0;

  while (asteroids.length < 68 && guard < 360) {
    guard += 1;
    const angle = rng() * Math.PI * 2;
    const nearGap = PASS_CORRIDORS.some(
      (g) => Math.abs(Math.atan2(Math.sin(angle - g.angle), Math.cos(angle - g.angle))) < 0.28,
    );
    if (nearGap) continue;

    const orbitR = 655 + rng() * 65;
    const radius = 10 + rng() * 14;
    const verts = [];
    const nVerts = 6 + (asteroids.length % 3);
    for (let v = 0; v < nVerts; v += 1) {
      verts.push(0.74 + rng() * 0.42);
    }

    asteroids.push({
      angle,
      orbitR,
      orbitSpeed: (0.003 + rng() * 0.0035) * (asteroids.length % 5 === 0 ? -1 : 1),
      radius,
      verts,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.75,
      x: STAR_CENTER.x + Math.cos(angle) * orbitR,
      y: STAR_CENTER.y + Math.sin(angle) * orbitR * 0.84,
    });
  }
  return asteroids;
}

/** 推进小行星带、耀斑动画并判定飞船碰擦损伤 */
export function stepAsteroidsAndFlares(state, dt) {
  state.flarePhase = (state.flarePhase + dt * 1.15) % (Math.PI * 2);
  if (state.impactCooldown > 0) {
    state.impactCooldown = Math.max(0, state.impactCooldown - dt);
  }

  const speedScale = state.mode === 'title' ? 0.4 : state.mode === 'surface' ? 0.15 : 1.0;
  for (const ast of state.asteroids) {
    ast.angle += ast.orbitSpeed * dt * speedScale;
    ast.rot += ast.rotSpeed * dt * speedScale;
    ast.x = STAR_CENTER.x + Math.cos(ast.angle) * ast.orbitR;
    ast.y = STAR_CENTER.y + Math.sin(ast.angle) * ast.orbitR * 0.84;

    if (state.mode !== 'play' || state.impactCooldown > 0) continue;

    const dx = state.ship.x - ast.x;
    const dy = state.ship.y - ast.y;
    const dist = Math.hypot(dx, dy);
    if (dist < ast.radius + 18) {
      const nx = dist > 0.01 ? dx / dist : 1;
      const ny = dist > 0.01 ? dy / dist : 0;
      state.ship.vx = nx * 165 + state.ship.vx * 0.25;
      state.ship.vy = ny * 165 + state.ship.vy * 0.25;
      const baseDmg = state.throttleMode === 'thrift' ? 3 : 6;
      const dmg = state.mutations.belt_deflector ? Math.max(1, Math.round(baseDmg * 0.25)) : baseDmg;
      state.hull = Math.max(0, state.hull - dmg);
      state.impactCooldown = 0.85;
      state.hazardHits += 1;

      state.callouts.push({
        x: state.ship.x,
        y: state.ship.y - 34,
        text: `BELT GRAZE -${dmg}%`,
        color: '#fda4af',
        life: 1.25,
        maxLife: 1.25,
      });
      for (let i = 0; i < 10; i += 1) {
        const a = (Math.PI * 2 * i) / 10;
        state.particles.push({
          x: ast.x,
          y: ast.y,
          vx: Math.cos(a) * 95,
          vy: Math.sin(a) * 95,
          r: 2.5,
          color: '#fb923c',
          life: 0.5,
          maxLife: 0.5,
        });
      }
      state.pendingSfx.push('echo');
      break;
    }
  }

  if (state.mode === 'play') {
    const r = Math.hypot(state.ship.x - STAR_CENTER.x, (state.ship.y - STAR_CENTER.y) / 0.84);
    const spd = Math.hypot(state.ship.vx, state.ship.vy);
    if (r >= 645 && r <= 730 && spd > 55 && state.impactCooldown <= 0) {
      state.beltClearPasses += dt;
    }
  }
}

/** 计算兼顾恒星切线避让与小行星带通行缺口（PASS α/β）的安全导航航向 */
export function computeSunSafeHeading(ship, target, hasCoronaSkim) {
  const direct = Math.atan2(target.y - ship.y, target.x - ship.x);

  // 1. 优先防撞日冕区
  if (!hasCoronaSkim) {
    const vx = target.x - ship.x;
    const vy = target.y - ship.y;
    const lenSq = vx * vx + vy * vy;
    if (lenSq > 1) {
      const t = Math.max(0, Math.min(1, ((STAR_CENTER.x - ship.x) * vx + (STAR_CENTER.y - ship.y) * vy) / lenSq));
      const minDist = Math.hypot(ship.x + t * vx - STAR_CENTER.x, ship.y + t * vy - STAR_CENTER.y);
      if (minDist < PHYSICS.coronaDangerRadius + 34) {
        const shipAng = Math.atan2((ship.y - STAR_CENTER.y) / 0.84, ship.x - STAR_CENTER.x);
        const targetAng = Math.atan2((target.y - STAR_CENTER.y) / 0.84, target.x - STAR_CENTER.x);
        const delta = Math.atan2(Math.sin(targetAng - shipAng), Math.cos(targetAng - shipAng));
        const wpAngle = shipAng + (delta >= 0 ? 1 : -1) * 0.55;
        const wpR = Math.max(255, Math.hypot(ship.x - STAR_CENTER.x, (ship.y - STAR_CENTER.y) / 0.84));
        const wpX = STAR_CENTER.x + Math.cos(wpAngle) * wpR;
        const wpY = STAR_CENTER.y + Math.sin(wpAngle) * wpR * 0.84;
        return Math.atan2(wpY - ship.y, wpX - ship.x);
      }
    }
  }

  // 2. 跨小行星带（r=640..730）时自动先向最近安全通行缺口 PASS α/β 导引
  const rShip = Math.hypot(ship.x - STAR_CENTER.x, (ship.y - STAR_CENTER.y) / 0.84);
  const rTarg = Math.hypot(target.x - STAR_CENTER.x, (target.y - STAR_CENTER.y) / 0.84);
  const crossesBelt = (rShip < 640 && rTarg > 730) || (rShip > 730 && rTarg < 640);
  if (crossesBelt) {
    const shipAng = Math.atan2((ship.y - STAR_CENTER.y) / 0.84, ship.x - STAR_CENTER.x);
    let bestPass = PASS_CORRIDORS[0];
    let bestDiff = Infinity;
    for (const p of PASS_CORRIDORS) {
      const d = Math.abs(Math.atan2(Math.sin(shipAng - p.angle), Math.cos(shipAng - p.angle)));
      if (d < bestDiff) {
        bestDiff = d;
        bestPass = p;
      }
    }
    if (bestDiff > 0.24) {
      const px = STAR_CENTER.x + Math.cos(bestPass.angle) * 688;
      const py = STAR_CENTER.y + Math.sin(bestPass.angle) * 688 * 0.84;
      return Math.atan2(py - ship.y, px - ship.x);
    }
  }

  return direct;
}
