// 68颗动态小行星带、太阳耀斑与日冕/缺口避障自动寻路
import { PHYSICS, STAR_CENTER } from './config.js';
import { createRng } from './starfield.js';

export const PASS_CORRIDORS = [{ id: 'PASS α', angle: -0.15 }, { id: 'PASS β', angle: 2.95 }];

export function generateAsteroidBelt(seed = 17) {
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0), asts = [];
  for (let g = 0; asts.length < 68 && g < 360; g += 1) {
    const angle = rng() * Math.PI * 2;
    if (PASS_CORRIDORS.some((p) => Math.abs(Math.atan2(Math.sin(angle - p.angle), Math.cos(angle - p.angle))) < 0.28)) continue;
    const orbitR = 655 + rng() * 65, radius = 10 + rng() * 14, verts = [];
    for (let v = 0; v < 6 + (asts.length % 3); v += 1) verts.push(0.74 + rng() * 0.42);
    asts.push({ angle, orbitR, orbitSpeed: (0.003 + rng() * 0.0035) * (asts.length % 5 === 0 ? -1 : 1), radius, verts, rot: rng() * Math.PI * 2, rotSpeed: (rng() - 0.5) * 0.75, x: STAR_CENTER.x + Math.cos(angle) * orbitR, y: STAR_CENTER.y + Math.sin(angle) * orbitR * 0.84 });
  }
  return asts;
}

export function stepAsteroidsAndFlares(state, dt) {
  state.flarePhase = (state.flarePhase + dt * 1.15) % (Math.PI * 2);
  state.impactCooldown = Math.max(0, state.impactCooldown - dt);
  const sc = state.mode === 'title' ? 0.4 : state.mode === 'surface' ? 0.15 : 1;
  for (const a of state.asteroids) {
    a.angle += a.orbitSpeed * dt * sc; a.rot += a.rotSpeed * dt * sc;
    a.x = STAR_CENTER.x + Math.cos(a.angle) * a.orbitR; a.y = STAR_CENTER.y + Math.sin(a.angle) * a.orbitR * 0.84;
    if (state.mode !== 'play' || state.impactCooldown > 0) continue;
    const dx = state.ship.x - a.x, dy = state.ship.y - a.y, dist = Math.hypot(dx, dy);
    if (dist < a.radius + 18) {
      const nx = dist > 0.01 ? dx / dist : 1, ny = dist > 0.01 ? dy / dist : 0;
      state.ship.vx = nx * 165 + state.ship.vx * 0.25; state.ship.vy = ny * 165 + state.ship.vy * 0.25;
      const base = state.throttleMode === 'thrift' ? 3 : 6, dmg = state.mutations.belt_deflector ? Math.max(1, Math.round(base * 0.25)) : base;
      state.hull = Math.max(0, state.hull - dmg); state.impactCooldown = 0.85; state.hazardHits += 1;
      state.callouts.push({ x: state.ship.x, y: state.ship.y - 34, text: `BELT GRAZE -${dmg}%`, color: '#fda4af', life: 1.25, maxLife: 1.25 });
      for (let i = 0; i < 10; i += 1) { const ag = (Math.PI * 2 * i) / 10; state.particles.push({ x: a.x, y: a.y, vx: Math.cos(ag) * 95, vy: Math.sin(ag) * 95, r: 2.5, color: '#fb923c', life: 0.5, maxLife: 0.5 }); }
      state.pendingSfx.push('echo'); break;
    }
  }
  if (state.mode === 'play') {
    const r = Math.hypot(state.ship.x - STAR_CENTER.x, (state.ship.y - STAR_CENTER.y) / 0.84), spd = Math.hypot(state.ship.vx, state.ship.vy);
    if (r >= 645 && r <= 730 && spd > 55 && state.impactCooldown <= 0) state.beltClearPasses += dt;
  }
}

export function computeSunSafeHeading(ship, target, hasCoronaSkim) {
  const direct = Math.atan2(target.y - ship.y, target.x - ship.x);
  if (!hasCoronaSkim) {
    const vx = target.x - ship.x, vy = target.y - ship.y, lenSq = vx * vx + vy * vy;
    if (lenSq > 1) {
      const t = Math.max(0, Math.min(1, ((STAR_CENTER.x - ship.x) * vx + (STAR_CENTER.y - ship.y) * vy) / lenSq));
      if (Math.hypot(ship.x + t * vx - STAR_CENTER.x, ship.y + t * vy - STAR_CENTER.y) < PHYSICS.coronaDangerRadius + 34) {
        const sA = Math.atan2((ship.y - STAR_CENTER.y) / 0.84, ship.x - STAR_CENTER.x), tA = Math.atan2((target.y - STAR_CENTER.y) / 0.84, target.x - STAR_CENTER.x);
        const wpA = sA + (Math.atan2(Math.sin(tA - sA), Math.cos(tA - sA)) >= 0 ? 1 : -1) * 0.55;
        const wpR = Math.max(255, Math.hypot(ship.x - STAR_CENTER.x, (ship.y - STAR_CENTER.y) / 0.84));
        return Math.atan2(STAR_CENTER.y + Math.sin(wpA) * wpR * 0.84 - ship.y, STAR_CENTER.x + Math.cos(wpA) * wpR - ship.x);
      }
    }
  }
  const rS = Math.hypot(ship.x - STAR_CENTER.x, (ship.y - STAR_CENTER.y) / 0.84), rT = Math.hypot(target.x - STAR_CENTER.x, (target.y - STAR_CENTER.y) / 0.84);
  if ((rS < 640 && rT > 730) || (rS > 730 && rT < 640)) {
    const sA = Math.atan2((ship.y - STAR_CENTER.y) / 0.84, ship.x - STAR_CENTER.x);
    let best = PASS_CORRIDORS[0], bDiff = Infinity;
    for (const p of PASS_CORRIDORS) { const d = Math.abs(Math.atan2(Math.sin(sA - p.angle), Math.cos(sA - p.angle))); if (d < bDiff) { bDiff = d; best = p; } }
    if (bDiff > 0.24) return Math.atan2(STAR_CENTER.y + Math.sin(best.angle) * 688 * 0.84 - ship.y, STAR_CENTER.x + Math.cos(best.angle) * 688 - ship.x);
  }
  return direct;
}
