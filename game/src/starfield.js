// 确定性星系生成与太阳风/弹弓流场采样
import { ANOMALY_TEMPLATES, RING_SPECS, SITE_TEMPLATES, STAR_CENTER, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

export function createRng(seed = 17) {
  let t = seed >>> 0;
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}

export function generateStarSystem(seed = 17) {
  const rng = createRng(seed), depths = [0.25, 0.6, 1], stars = [];
  for (let i = 0; i < 280; i += 1) stars.push({ x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT, r: 0.7 + rng() * 1.9, alpha: 0.24 + rng() * 0.68, warm: rng() > 0.62, depth: depths[i % 3] });
  const sites = SITE_TEMPLATES.map((tpl) => {
    const rSpec = RING_SPECS.find((r) => r.id === tpl.ring), orbitR = rSpec.radius + (tpl.isHome ? -18 : (rng() - 0.5) * 28);
    return { ...tpl, orbitR, x: STAR_CENTER.x + Math.cos(tpl.angle) * orbitR, y: STAR_CENTER.y + Math.sin(tpl.angle) * orbitR * 0.84, scanned: tpl.ring === 1, discovered: Boolean(tpl.isHome), surveyed: false, hasRelay: Boolean(tpl.isHome), signalStrength: tpl.ring === 1 ? 100 : 0, coreDrilled: false, surfaceSwept: false, echoFlash: 0 };
  });
  const anomalies = ANOMALY_TEMPLATES.map((tpl) => ({
    ...tpl, x: STAR_CENTER.x + Math.cos(tpl.angle) * tpl.orbitR, y: STAR_CENTER.y + Math.sin(tpl.angle) * tpl.orbitR * 0.84,
    revealed: false, triangulated: false, scanned: false, discovered: false, surveyed: false, hasRelay: false, signalStrength: 0, coreDrilled: false, surfaceSwept: false, echoFlash: 0,
  }));
  const slipstreams = [{ ring: 1.55, radius: 425, startAng: -0.95, span: 1.55, dir: 1 }, { ring: 2.15, radius: 590, startAng: 1.65, span: 1.6, dir: 1 }, { ring: 2.75, radius: 740, startAng: -0.5, span: 1.35, dir: -1 }];
  const squalls = [{ angle: 1.25, orbitR: 520, radius: 105, orbitSpeed: 0.008 }, { angle: 3.92, orbitR: 680, radius: 112, orbitSpeed: -0.006 }]
    .map((sq) => ({ ...sq, x: STAR_CENTER.x + Math.cos(sq.angle) * sq.orbitR, y: STAR_CENTER.y + Math.sin(sq.angle) * sq.orbitR * 0.84 }));
  return { stars, sites, anomalies, slipstreams, squalls };
}

export function stepOrbits(state, dt) {
  for (const s of state.sites) { s.angle += s.orbitSpeed * dt; s.x = STAR_CENTER.x + Math.cos(s.angle) * s.orbitR; s.y = STAR_CENTER.y + Math.sin(s.angle) * s.orbitR * 0.84; s.echoFlash = Math.max(0, s.echoFlash - dt); }
  for (const a of state.anomalies || []) if (!a.revealed) { a.angle += a.orbitSpeed * dt; a.x = STAR_CENTER.x + Math.cos(a.angle) * a.orbitR; a.y = STAR_CENTER.y + Math.sin(a.angle) * a.orbitR * 0.84; }
  for (const sq of state.squalls) { sq.angle += sq.orbitSpeed * dt; sq.x = STAR_CENTER.x + Math.cos(sq.angle) * sq.orbitR; sq.y = STAR_CENTER.y + Math.sin(sq.angle) * sq.orbitR * 0.84; }
  state.windPhase = (state.windPhase + dt * 0.7) % (Math.PI * 2);
}

export function sampleFlowField(state, x, y) {
  const dx = x - STAR_CENTER.x, dy = (y - STAR_CENTER.y) / 0.84, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  let inSlipstream = false, windVx = 0, windVy = 0, slingshotSite = null;
  for (const st of state.slipstreams) if (Math.abs(dist - st.radius) < 54) {
    const diff = Math.atan2(Math.sin(ang - st.startAng), Math.cos(ang - st.startAng));
    if (diff >= 0 && diff <= st.span) { inSlipstream = true; windVx += -Math.sin(ang) * st.dir * 86; windVy += Math.cos(ang) * 0.84 * st.dir * 86; }
  }
  for (const s of state.sites) if (s.slingshot || s.ring >= 2) { const sd = Math.hypot(x - s.x, y - s.y); if (sd > s.radius + 8 && sd < s.radius + 126) { slingshotSite = s; break; } }
  return { inSlipstream, slingshotSite, inSquall: state.squalls.some((q) => Math.hypot(x - q.x, y - q.y) <= q.radius), inCorona: Math.hypot(x - STAR_CENTER.x, y - STAR_CENTER.y) <= 245, windVx, windVy };
}

export function getRingAtPoint(x, y) {
  const d = Math.hypot(x - STAR_CENTER.x, (y - STAR_CENTER.y) / 0.84);
  return d < 425 ? 1 : d < 675 ? 2 : 3;
}
