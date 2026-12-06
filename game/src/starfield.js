// 确定性星系生成、轨道运转与太阳风流场计算
import { RING_SPECS, SITE_TEMPLATES, STAR_CENTER } from './config.js';

/** Mulberry32 确定性伪随机数生成器 */
export function createRng(seed = 17) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** 生成三环天体遗址、太阳风流线带与离子风暴区 */
export function generateStarSystem(seed = 17) {
  const rng = createRng(seed);
  const stars = [];
  for (let i = 0; i < 160; i += 1) {
    stars.push({
      x: rng() * 1280,
      y: rng() * 800,
      r: 0.5 + rng() * 1.4,
      alpha: 0.25 + rng() * 0.65,
      warm: rng() > 0.68,
    });
  }

  const sites = SITE_TEMPLATES.map((tpl) => {
    const ringSpec = RING_SPECS.find((r) => r.id === tpl.ring);
    const orbitR = ringSpec.radius + (tpl.isHome ? -12 : (rng() - 0.5) * 18);
    const x = STAR_CENTER.x + Math.cos(tpl.angle) * orbitR;
    const y = STAR_CENTER.y + Math.sin(tpl.angle) * orbitR * 0.84;
    return {
      ...tpl,
      orbitR,
      x,
      y,
      scanned: tpl.ring === 1,
      discovered: Boolean(tpl.isHome),
      surveyed: false,
      hasRelay: Boolean(tpl.isHome),
      signalStrength: tpl.ring === 1 ? 100 : 0,
      coreDrilled: false,
      surfaceSwept: false,
      echoFlash: 0,
    };
  });

  // 太阳风顺流航道（金色切线流带）
  const slipstreams = [
    { ring: 1.55, radius: 205, startAng: -0.95, span: 1.45, dir: 1 },
    { ring: 2.15, radius: 282, startAng: 1.75, span: 1.55, dir: 1 },
    { ring: 2.75, radius: 342, startAng: -0.45, span: 1.25, dir: -1 },
  ];

  // 离子风暴 pocket（逆流惩罚区；发现 Ion Sail 后变成免费超级加速）
  const squalls = [
    { angle: 1.25, orbitR: 255, radius: 52, orbitSpeed: 0.011 },
    { angle: 3.92, orbitR: 325, radius: 58, orbitSpeed: -0.008 },
  ].map((sq) => ({
    ...sq,
    x: STAR_CENTER.x + Math.cos(sq.angle) * sq.orbitR,
    y: STAR_CENTER.y + Math.sin(sq.angle) * sq.orbitR * 0.84,
  }));

  return { stars, sites, slipstreams, squalls };
}

/** 推进星体公转与风暴位移 */
export function stepOrbits(state, dt) {
  for (const site of state.sites) {
    site.angle += site.orbitSpeed * dt;
    site.x = STAR_CENTER.x + Math.cos(site.angle) * site.orbitR;
    site.y = STAR_CENTER.y + Math.sin(site.angle) * site.orbitR * 0.84;
    if (site.echoFlash > 0) site.echoFlash = Math.max(0, site.echoFlash - dt);
  }
  for (const sq of state.squalls) {
    sq.angle += sq.orbitSpeed * dt;
    sq.x = STAR_CENTER.x + Math.cos(sq.angle) * sq.orbitR;
    sq.y = STAR_CENTER.y + Math.sin(sq.angle) * sq.orbitR * 0.84;
  }
  state.windPhase = (state.windPhase + dt * 0.7) % (Math.PI * 2);
}

/** 采样飞船当前坐标处的太阳风、引力弹弓与风暴状态 */
export function sampleFlowField(state, x, y) {
  const dx = x - STAR_CENTER.x;
  const dy = (y - STAR_CENTER.y) / 0.84;
  const dist = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);

  let inSlipstream = false;
  let windVx = 0;
  let windVy = 0;

  for (const stream of state.slipstreams) {
    if (Math.abs(dist - stream.radius) < 26) {
      const diff = Math.atan2(Math.sin(ang - stream.startAng), Math.cos(ang - stream.startAng));
      if (diff >= 0 && diff <= stream.span) {
        inSlipstream = true;
        const tx = -Math.sin(ang) * stream.dir;
        const ty = Math.cos(ang) * 0.84 * stream.dir;
        windVx += tx * 58;
        windVy += ty * 58;
      }
    }
  }

  let slingshotSite = null;
  for (const site of state.sites) {
    if (!site.slingshot && site.ring < 2) continue;
    const sd = Math.hypot(x - site.x, y - site.y);
    const laneR = site.radius + 36;
    if (sd > site.radius + 4 && sd < laneR + 18) {
      slingshotSite = site;
      break;
    }
  }

  let inSquall = false;
  for (const sq of state.squalls) {
    if (Math.hypot(x - sq.x, y - sq.y) <= sq.radius) {
      inSquall = true;
      break;
    }
  }

  const inCorona = Math.hypot(x - STAR_CENTER.x, y - STAR_CENTER.y) <= 98;
  return { inSlipstream, slingshotSite, inSquall, inCorona, windVx, windVy };
}

/** 计算当前所处星环编号 */
export function getRingAtPoint(x, y) {
  const dist = Math.hypot(x - STAR_CENTER.x, (y - STAR_CENTER.y) / 0.84);
  if (dist < 205) return 1;
  if (dist < 318) return 2;
  return 3;
}
