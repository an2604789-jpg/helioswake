// 确定性大世界星系生成（2400×1800）、隐藏奇点初始化与太阳风/弹弓流场采样
import { ANOMALY_TEMPLATES, RING_SPECS, SITE_TEMPLATES, STAR_CENTER, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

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

/** 生成三环天体遗址、未探索三角奇点、太阳风流线带与离子风暴区 */
export function generateStarSystem(seed = 17) {
  const rng = createRng(seed);
  const depths = [0.25, 0.6, 1.0];
  const stars = [];
  for (let i = 0; i < 280; i += 1) {
    stars.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: 0.7 + rng() * 1.9,
      alpha: 0.24 + rng() * 0.68,
      warm: rng() > 0.62,
      depth: depths[i % depths.length],
    });
  }

  const sites = SITE_TEMPLATES.map((tpl) => {
    const ringSpec = RING_SPECS.find((r) => r.id === tpl.ring);
    const orbitR = ringSpec.radius + (tpl.isHome ? -18 : (rng() - 0.5) * 28);
    return {
      ...tpl,
      orbitR,
      x: STAR_CENTER.x + Math.cos(tpl.angle) * orbitR,
      y: STAR_CENTER.y + Math.sin(tpl.angle) * orbitR * 0.84,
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

  const anomalies = ANOMALY_TEMPLATES.map((tpl) => ({
    ...tpl,
    x: STAR_CENTER.x + Math.cos(tpl.angle) * tpl.orbitR,
    y: STAR_CENTER.y + Math.sin(tpl.angle) * tpl.orbitR * 0.84,
    revealed: false,
    triangulated: false,
    scanned: false,
    discovered: false,
    surveyed: false,
    hasRelay: false,
    signalStrength: 0,
    coreDrilled: false,
    surfaceSwept: false,
    echoFlash: 0,
  }));

  // 太阳风顺流航道（金色切线流带，适配 2400×1800 半径）
  const slipstreams = [
    { ring: 1.55, radius: 425, startAng: -0.95, span: 1.55, dir: 1 },
    { ring: 2.15, radius: 590, startAng: 1.65, span: 1.60, dir: 1 },
    { ring: 2.75, radius: 740, startAng: -0.50, span: 1.35, dir: -1 },
  ];

  // 离子风暴区（发现 Ion Sail 后转化为零油耗 +80% 超频区）
  const squalls = [
    { angle: 1.25, orbitR: 520, radius: 105, orbitSpeed: 0.008 },
    { angle: 3.92, orbitR: 680, radius: 112, orbitSpeed: -0.006 },
  ].map((sq) => ({
    ...sq,
    x: STAR_CENTER.x + Math.cos(sq.angle) * sq.orbitR,
    y: STAR_CENTER.y + Math.sin(sq.angle) * sq.orbitR * 0.84,
  }));

  return { stars, sites, anomalies, slipstreams, squalls };
}

/** 推进星体、奇点与风暴公转 */
export function stepOrbits(state, dt) {
  for (const site of state.sites) {
    site.angle += site.orbitSpeed * dt;
    site.x = STAR_CENTER.x + Math.cos(site.angle) * site.orbitR;
    site.y = STAR_CENTER.y + Math.sin(site.angle) * site.orbitR * 0.84;
    if (site.echoFlash > 0) site.echoFlash = Math.max(0, site.echoFlash - dt);
  }
  for (const anom of state.anomalies || []) {
    if (anom.revealed) continue;
    anom.angle += anom.orbitSpeed * dt;
    anom.x = STAR_CENTER.x + Math.cos(anom.angle) * anom.orbitR;
    anom.y = STAR_CENTER.y + Math.sin(anom.angle) * anom.orbitR * 0.84;
  }
  for (const sq of state.squalls) {
    sq.angle += sq.orbitSpeed * dt;
    sq.x = STAR_CENTER.x + Math.cos(sq.angle) * sq.orbitR;
    sq.y = STAR_CENTER.y + Math.sin(sq.angle) * sq.orbitR * 0.84;
  }
  state.windPhase = (state.windPhase + dt * 0.7) % (Math.PI * 2);
}

/** 采样飞船当前位置处的太阳风、引力弹弓与日冕场 */
export function sampleFlowField(state, x, y) {
  const dx = x - STAR_CENTER.x;
  const dy = (y - STAR_CENTER.y) / 0.84;
  const dist = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);

  let inSlipstream = false;
  let windVx = 0;
  let windVy = 0;

  for (const stream of state.slipstreams) {
    if (Math.abs(dist - stream.radius) < 54) {
      const diff = Math.atan2(Math.sin(ang - stream.startAng), Math.cos(ang - stream.startAng));
      if (diff >= 0 && diff <= stream.span) {
        inSlipstream = true;
        windVx += -Math.sin(ang) * stream.dir * 86;
        windVy += Math.cos(ang) * 0.84 * stream.dir * 86;
      }
    }
  }

  let slingshotSite = null;
  for (const site of state.sites) {
    if (!site.slingshot && site.ring < 2) continue;
    const sd = Math.hypot(x - site.x, y - site.y);
    const laneR = site.radius + 98;
    if (sd > site.radius + 8 && sd < laneR + 28) {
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

  const inCorona = Math.hypot(x - STAR_CENTER.x, y - STAR_CENTER.y) <= 245;
  return { inSlipstream, slingshotSite, inSquall, inCorona, windVx, windVy };
}

/** 计算坐标所处星环编号 */
export function getRingAtPoint(x, y) {
  const dist = Math.hypot(x - STAR_CENTER.x, (y - STAR_CENTER.y) / 0.84);
  if (dist < 425) return 1;
  if (dist < 675) return 2;
  return 3;
}
