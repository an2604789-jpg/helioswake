// 天体细节渲染：68颗阳光边缘陨石带与 PASS α/β 通道、离子风暴区、日照渐变球体与三角奇点
import { STAR_CENTER } from './config.js';
import { PASS_CORRIDORS } from './hazards.js';

export function renderBeltAndSqualls(ctx, state) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, 688, 688 * 0.84, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(212, 195, 163, 0.10)';
  ctx.lineWidth = 66;
  ctx.stroke();

  for (const pass of PASS_CORRIDORS) {
    for (const side of [-0.22, 0.22]) {
      const a = pass.angle + side;
      ctx.beginPath();
      ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 635, STAR_CENTER.y + Math.sin(a) * 635 * 0.84);
      ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 742, STAR_CENTER.y + Math.sin(a) * 742 * 0.84);
      ctx.strokeStyle = 'rgba(51, 214, 200, 0.56)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  for (const ast of state.asteroids || []) {
    const sunAngle = Math.atan2(STAR_CENTER.y - ast.y, STAR_CENTER.x - ast.x);
    ctx.save();
    ctx.translate(ast.x, ast.y);
    ctx.rotate(ast.rot);
    ctx.beginPath();
    const n = ast.verts.length;
    for (let i = 0; i < n; i += 1) {
      const a = (Math.PI * 2 * i) / n;
      const r = ast.radius * ast.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(
      Math.cos(sunAngle - ast.rot) * ast.radius, Math.sin(sunAngle - ast.rot) * ast.radius,
      -Math.cos(sunAngle - ast.rot) * ast.radius, -Math.sin(sunAngle - ast.rot) * ast.radius,
    );
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.55, '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  const converted = Boolean(state.mutations.ion_sail);
  for (const sq of state.squalls) {
    const grad = ctx.createRadialGradient(sq.x, sq.y, 10, sq.x, sq.y, sq.radius);
    grad.addColorStop(0, converted ? 'rgba(51, 214, 200, 0.42)' : 'rgba(192, 68, 122, 0.36)');
    grad.addColorStop(1, converted ? 'rgba(20, 143, 138, 0.03)' : 'rgba(124, 58, 237, 0.03)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sq.x, sq.y, sq.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = converted ? 'rgba(94, 234, 212, 0.85)' : 'rgba(244, 114, 182, 0.68)';
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 3; k += 1) {
      const a0 = state.time * (converted ? 1.7 : -1.1) + (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(sq.x, sq.y, sq.radius * (0.4 + k * 0.22), a0, a0 + 1.85);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderWorldBodies(ctx, state) {
  ctx.save();
  for (const site of state.sites) {
    const isHovered = state.hoveredSiteId === site.id;
    const isSelected = state.selectedSiteId === site.id || state.autopilotTargetId === site.id;
    const isDocked = state.dockedSiteId === site.id;
    const inFog = !site.scanned && site.hiddenInFog;

    if (site.slingshot) {
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 54, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.36)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (isDocked || isHovered || isSelected) {
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 16, 0, Math.PI * 2);
      ctx.strokeStyle = isDocked ? '#33d6c8' : '#fde68a';
      ctx.lineWidth = 3.0;
      ctx.stroke();
    }
    if (inFog) {
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 50, 82, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }

    drawPlanetBody(ctx, site, state.time);

    if (site.triangulated) {
      ctx.save();
      ctx.translate(site.x, site.y);
      ctx.rotate(Math.PI * 0.25 + state.time * 0.25);
      ctx.strokeStyle = 'rgba(51, 214, 200, 0.92)';
      ctx.lineWidth = 2.5;
      const s = site.radius + 14;
      ctx.strokeRect(-s, -s, s * 2, s * 2);
      ctx.restore();
    }
    if (site.mutationId && !state.mutations[site.mutationId]) {
      ctx.fillStyle = '#33d6c8';
      ctx.beginPath();
      ctx.moveTo(site.x + site.radius + 8, site.y - site.radius);
      ctx.lineTo(site.x + site.radius + 15, site.y - site.radius - 9);
      ctx.lineTo(site.x + site.radius + 22, site.y - site.radius);
      ctx.lineTo(site.x + site.radius + 15, site.y - site.radius + 9);
      ctx.closePath();
      ctx.fill();
    }
    if (site.hasRelay) {
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.arc(site.x - site.radius - 6, site.y - site.radius + 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlanetBody(ctx, site, time) {
  const { x, y, radius: r, palette, kind } = site;
  const sunAngle = Math.atan2(STAR_CENTER.y - y, STAR_CENTER.x - x);
  const hx = Math.cos(sunAngle) * r * 0.44;
  const hy = Math.sin(sunAngle) * r * 0.44;

  const atmo = ctx.createRadialGradient(x, y, r * 0.82, x, y, r * 1.28);
  atmo.addColorStop(0, 'rgba(253, 230, 138, 0.16)');
  atmo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.28, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'ringed') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.82, r * 0.48, -0.28, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.52)';
    ctx.lineWidth = 7.5;
    ctx.stroke();
  }

  const g = ctx.createRadialGradient(x + hx, y + hy, r * 0.1, x - hx * 0.55, y - hy * 0.55, r * 1.15);
  g.addColorStop(0, palette[2]);
  g.addColorStop(0.52, palette[0]);
  g.addColorStop(1, palette[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  if (kind === 'ringed') {
    for (let i = -3; i <= 3; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 243, 199, 0.18)' : 'rgba(120, 53, 15, 0.22)';
      ctx.fillRect(x - r, y + i * (r * 0.22) - 4, r * 2, r * 0.12);
    }
    ctx.fillStyle = 'rgba(234, 88, 12, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.24, y + r * 0.18, r * 0.22, r * 0.12, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ice') {
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.68, y - r * 0.28);
    ctx.lineTo(x - r * 0.15, y - r * 0.05);
    ctx.lineTo(x + r * 0.55, y + r * 0.32);
    ctx.moveTo(x - r * 0.1, y - r * 0.65);
    ctx.lineTo(x + r * 0.22, y + r * 0.15);
    ctx.stroke();
  } else if (kind === 'canyon') {
    ctx.strokeStyle = 'rgba(67, 20, 7, 0.52)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y - r * 0.15);
    ctx.lineTo(x + r * 0.75, y + r * 0.24);
    ctx.moveTo(x - r * 0.6, y + r * 0.35);
    ctx.lineTo(x + r * 0.6, y - r * 0.3);
    ctx.stroke();
  } else if (kind === 'volcanic') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r * 0.25);
    ctx.lineTo(x + r * 0.05, y + r * 0.12);
    ctx.lineTo(x + r * 0.55, y - r * 0.35);
    ctx.stroke();
  }
  const shadowGrad = ctx.createRadialGradient(
    x - Math.cos(sunAngle) * r * 0.55, y - Math.sin(sunAngle) * r * 0.55, r * 0.25,
    x + Math.cos(sunAngle) * r * 0.35, y + Math.sin(sunAngle) * r * 0.35, r * 1.15,
  );
  shadowGrad.addColorStop(0, 'rgba(7, 16, 28, 0.56)');
  shadowGrad.addColorStop(1, 'rgba(7, 16, 28, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = 'rgba(247, 241, 227, 0.58)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  if (kind === 'ringed') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.82, r * 0.48, -0.28, 0, Math.PI);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.90)';
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.62)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (kind === 'station' || kind === 'observatory') {
    ctx.strokeStyle = '#f7f1e3';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x - r - 14, y);
    ctx.lineTo(x + r + 14, y);
    ctx.stroke();
    ctx.fillStyle = '#33d6c8';
    ctx.fillRect(x - 5, y - 5, 10, 10);
  } else if (kind === 'biome') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.44, r * 0.38, 0.24, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(184, 242, 216, 0.78)';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (kind === 'crystal' || kind === 'relic' || kind === 'zenith') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.38);
    ctx.strokeStyle = palette[2];
    ctx.lineWidth = 2;
    ctx.strokeRect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
    ctx.restore();
  } else if (kind === 'wreck') {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.95, y - r * 0.5);
    ctx.lineTo(x + r * 0.95, y + r * 0.5);
    ctx.stroke();
  }
}
