// 太空天体精细程序化渲染：离屏地表纹理贴图、太阳方位晨昏边缘光与阴影、多层带环影行星环、专属空间站与先驱巨构剪影
import { STAR_CENTER } from './config.js';
import { createRng } from './starfield.js';
import { PASS_CORRIDORS } from './hazards.js';

const texCache = new Map();

function getPlanetTexture(site) {
  if (texCache.has(site.id) || typeof document === 'undefined') return texCache.get(site.id);
  const d = Math.max(96, Math.ceil(site.radius * 2.4)), c = document.createElement('canvas');
  c.width = d; c.height = d;
  const g = c.getContext('2d'), rng = createRng(site.id.split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 17)), cx = d * 0.5;
  const [cMid, cDark, cLight] = site.palette;

  const base = g.createRadialGradient(cx * 0.72, cx * 0.72, d * 0.08, cx, cx, d * 0.62);
  base.addColorStop(0, cLight); base.addColorStop(0.55, cMid); base.addColorStop(1, cDark);
  g.fillStyle = base; g.fillRect(0, 0, d, d);

  if (site.kind === 'ringed') {
    for (let i = 0; i < 20; i += 1) {
      const yy = (i / 20) * d;
      g.fillStyle = i % 3 === 0 ? 'rgba(255, 247, 224, 0.18)' : i % 2 === 0 ? 'rgba(245, 176, 65, 0.16)' : 'rgba(92, 40, 8, 0.24)';
      g.beginPath(); g.moveTo(0, yy);
      for (let x = 0; x <= d; x += 12) g.lineTo(x, yy + Math.sin(x * 0.07 + i * 0.8) * 3.2);
      g.lineTo(d, yy + d / 16); g.lineTo(0, yy + d / 16); g.closePath(); g.fill();
    }
  } else if (site.kind === 'ice') {
    for (let i = 0; i < 24; i += 1) {
      g.strokeStyle = i % 3 === 0 ? 'rgba(240, 249, 255, 0.55)' : 'rgba(12, 74, 110, 0.55)'; g.lineWidth = 1.2 + rng() * 2.2;
      let px = rng() * d, py = rng() * d;
      g.beginPath(); g.moveTo(px, py);
      for (let k = 0; k < 4; k += 1) { px += (rng() - 0.5) * 42; py += (rng() - 0.5) * 28; g.lineTo(px, py); }
      g.stroke();
    }
  } else if (site.kind === 'canyon' || site.kind === 'volcanic') {
    for (let i = 0; i < 12; i += 1) {
      const x = rng() * d, y = rng() * d, cr = 5 + rng() * 14;
      if (site.kind === 'volcanic') {
        g.strokeStyle = 'rgba(253, 224, 71, 0.72)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x - cr, y - cr * 0.5); g.quadraticCurveTo(x, y + cr * 0.6, x + cr, y - cr * 0.3); g.stroke();
      } else {
        g.fillStyle = 'rgba(67, 20, 7, 0.28)'; g.beginPath(); g.arc(x, y, cr, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(253, 224, 138, 0.32)'; g.lineWidth = 1.1; g.stroke();
      }
    }
  } else if (site.kind === 'biome') {
    for (let i = 0; i < 10; i += 1) {
      g.fillStyle = i % 2 === 0 ? 'rgba(16, 185, 129, 0.42)' : 'rgba(255, 255, 255, 0.25)';
      g.beginPath(); g.ellipse(rng() * d, rng() * d, 12 + rng() * 16, 5 + rng() * 8, rng() * Math.PI, 0, Math.PI * 2); g.fill();
    }
  }
  texCache.set(site.id, c);
  return c;
}

/** 渲染小行星带立体碎岩群、PASS 航门信标与离子风暴涡旋 */
export function renderBeltAndSqualls(ctx, state) {
  ctx.save();
  ctx.beginPath(); ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, 688, 688 * 0.84, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)'; ctx.lineWidth = 64; ctx.stroke();

  for (const pass of PASS_CORRIDORS) {
    for (const side of [-0.20, 0.20]) {
      const a = pass.angle + side;
      ctx.beginPath();
      ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 636, STAR_CENTER.y + Math.sin(a) * 636 * 0.84);
      ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 740, STAR_CENTER.y + Math.sin(a) * 740 * 0.84);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.62)'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 5]); ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  for (const ast of state.asteroids || []) {
    const sunA = Math.atan2(STAR_CENTER.y - ast.y, STAR_CENTER.x - ast.x);
    ctx.save(); ctx.translate(ast.x, ast.y); ctx.rotate(ast.rot); ctx.beginPath();
    const n = ast.verts.length;
    for (let i = 0; i < n; i += 1) {
      const a = (Math.PI * 2 * i) / n, r = ast.radius * ast.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    const lx = Math.cos(sunA - ast.rot) * ast.radius, ly = Math.sin(sunA - ast.rot) * ast.radius;
    const grad = ctx.createLinearGradient(lx, ly, -lx, -ly);
    grad.addColorStop(0, '#cbd5e1'); grad.addColorStop(0.42, '#64748b'); grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad; ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'; ctx.beginPath(); ctx.arc(-lx * 0.25, -ly * 0.25, ast.radius * 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.36)'; ctx.lineWidth = 1.0; ctx.stroke(); ctx.restore();
  }

  const converted = Boolean(state.mutations.ion_sail);
  for (const sq of state.squalls) {
    const grad = ctx.createRadialGradient(sq.x, sq.y, 12, sq.x, sq.y, sq.radius);
    grad.addColorStop(0, converted ? 'rgba(45, 212, 191, 0.38)' : 'rgba(219, 39, 119, 0.32)'); grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(sq.x, sq.y, sq.radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = converted ? 'rgba(94, 234, 212, 0.72)' : 'rgba(244, 114, 182, 0.56)'; ctx.lineWidth = 1.8;
    for (let k = 0; k < 3; k += 1) {
      const a0 = state.time * (converted ? 1.7 : -1.1) + (k * Math.PI * 2) / 3;
      ctx.beginPath(); ctx.arc(sq.x, sq.y, sq.radius * (0.38 + k * 0.22), a0, a0 + 1.85); ctx.stroke();
    }
  }
  ctx.restore();
}

/** 绘制全星系带昼夜光照的天体球体、多层行星环、专属空间站与古代遗迹 */
export function renderWorldBodies(ctx, state) {
  ctx.save();
  for (const site of state.sites) {
    const isHovered = state.hoveredSiteId === site.id;
    const isSelected = state.selectedSiteId === site.id || state.autopilotTargetId === site.id;
    const isDocked = state.dockedSiteId === site.id;

    if (site.slingshot) {
      ctx.beginPath(); ctx.arc(site.x, site.y, site.radius + 54, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.30)'; ctx.lineWidth = 1.8; ctx.setLineDash([7, 7]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (isDocked || isHovered || isSelected) {
      ctx.beginPath(); ctx.arc(site.x, site.y, site.radius + 16, 0, Math.PI * 2);
      ctx.strokeStyle = isDocked ? '#2dd4bf' : '#fde68a'; ctx.lineWidth = 2.6; ctx.stroke();
    }
    if (!site.scanned && site.hiddenInFog) {
      ctx.beginPath(); ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 29, 51, 0.76)'; ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); ctx.stroke(); ctx.setLineDash([]);
      continue;
    }

    drawLitWorld(ctx, site, state.time);

    if (site.triangulated) {
      ctx.save(); ctx.translate(site.x, site.y); ctx.rotate(Math.PI * 0.25 + state.time * 0.25);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.90)'; ctx.lineWidth = 2.2;
      const s = site.radius + 14; ctx.strokeRect(-s, -s, s * 2, s * 2); ctx.restore();
    }
    if (site.mutationId && !state.mutations[site.mutationId]) {
      ctx.fillStyle = '#2dd4bf'; ctx.beginPath(); ctx.arc(site.x + site.radius + 12, site.y - site.radius + 2, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    if (site.hasRelay) {
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(site.x - site.radius - 8, site.y - site.radius + 4, 4.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawLitWorld(ctx, site, time) {
  const { x, y, radius: r, palette, kind } = site;
  const sunA = Math.atan2(STAR_CENTER.y - y, STAR_CENTER.x - x);

  const atmo = ctx.createRadialGradient(x + Math.cos(sunA) * r * 0.2, y + Math.sin(sunA) * r * 0.2, r * 0.85, x, y, r * 1.38);
  atmo.addColorStop(0, kind === 'ice' ? 'rgba(103, 232, 249, 0.30)' : 'rgba(253, 230, 138, 0.24)'); atmo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = atmo; ctx.beginPath(); ctx.arc(x, y, r * 1.38, 0, Math.PI * 2); ctx.fill();

  if (kind === 'ringed') drawSaturnRings(ctx, x, y, r, Math.PI, Math.PI * 2);

  const tex = getPlanetTexture(site);
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (tex) ctx.drawImage(tex, x - r, y - r, r * 2, r * 2);
  else { ctx.fillStyle = palette[0]; ctx.fill(); }

  if (kind === 'ringed') {
    ctx.save(); ctx.translate(x, y - r * 0.16); ctx.rotate(-0.28);
    ctx.fillStyle = 'rgba(4, 9, 20, 0.42)'; ctx.fillRect(-r, -7, r * 2, 14); ctx.restore();
  }

  const sx = x + Math.cos(sunA) * r * 0.56, sy = y + Math.sin(sunA) * r * 0.56;
  const shadow = ctx.createRadialGradient(sx, sy, r * 0.42, sx, sy, r * 1.36);
  shadow.addColorStop(0, 'rgba(3, 7, 16, 0)'); shadow.addColorStop(0.68, 'rgba(3, 7, 16, 0.62)'); shadow.addColorStop(1, 'rgba(2, 5, 12, 0.90)');
  ctx.fillStyle = shadow; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();

  ctx.beginPath(); ctx.arc(x, y, r, sunA - 1.15, sunA + 1.15);
  ctx.strokeStyle = kind === 'ice' ? 'rgba(224, 242, 254, 0.92)' : 'rgba(254, 240, 138, 0.90)'; ctx.lineWidth = 2.6; ctx.stroke();

  if (kind === 'ringed') drawSaturnRings(ctx, x, y, r, 0, Math.PI);
  else if (kind === 'biome') {
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.44, r * 0.36, 0.24, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.72)'; ctx.lineWidth = 2.6; ctx.stroke();
  } else drawBespokeArchitecture(ctx, site, time);
}

function drawSaturnRings(ctx, x, y, r, a0, a1) {
  for (const [rx, ry, col, lw] of [[1.92, 0.50, 'rgba(253, 230, 138, 0.34)', 6.5], [1.64, 0.43, 'rgba(251, 191, 36, 0.68)', 8.5], [1.36, 0.35, 'rgba(224, 242, 254, 0.48)', 4.2]]) {
    ctx.beginPath(); ctx.ellipse(x, y, r * rx, r * ry, -0.28, a0, a1); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
  }
}

function drawBespokeArchitecture(ctx, site, time) {
  const { x, y, radius: r, kind, palette } = site;
  ctx.save(); ctx.translate(x, y);
  if (kind === 'station') {
    ctx.rotate(-0.22); ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(-r - 22, 0); ctx.lineTo(r + 22, 0); ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(29, 78, 216, 0.75)'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.2;
      ctx.fillRect(s * (r + 5), -11, s * 18, 22); ctx.strokeRect(s * (r + 5), -11, s * 18, 22);
    }
    ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 2.0; ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === 'wreck') {
    ctx.rotate(0.45); ctx.fillStyle = '#334155'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6;
    ctx.fillRect(-r * 1.1, -9, r * 0.9, 18); ctx.strokeRect(-r * 1.1, -9, r * 0.9, 18);
    ctx.fillRect(r * 0.15, -7, r * 0.85, 14); ctx.strokeRect(r * 0.15, -7, r * 0.85, 14);
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'relic' || kind === 'zenith' || kind === 'observatory' || kind === 'crystal') {
    for (let k = 0; k < 2; k += 1) {
      ctx.save(); ctx.rotate(time * (k === 0 ? 0.35 : -0.25) + k * 0.78);
      ctx.strokeStyle = k === 0 ? '#fde68a' : palette[2]; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 0, r * (1.28 - k * 0.16), r * (0.58 + k * 0.18), 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    ctx.fillStyle = palette[2]; ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
