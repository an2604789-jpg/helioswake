// 星域背景与日食奇观：视差星海星云、渐进日全食钻戒日冕、粒子太阳风流带与黄铜星盘刻痕
import { PHYSICS, RING_SPECS, STAR_CENTER, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

let solarTexCanvas = null;

function getSolarTexture() {
  if (solarTexCanvas || typeof document === 'undefined') return solarTexCanvas;
  const size = 256, c = document.createElement('canvas'); c.width = size; c.height = size;
  const g = c.getContext('2d'), cx = size * 0.5;
  const grad = g.createRadialGradient(cx - 18, cx - 18, 10, cx, cx, cx);
  grad.addColorStop(0, '#fffef5'); grad.addColorStop(0.55, '#fde047'); grad.addColorStop(0.88, '#f59e0b'); grad.addColorStop(1, '#c2410c');
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 95; i += 1) {
    const a = (i * 2.39996) % (Math.PI * 2), rr = (i * 19) % 108;
    g.fillStyle = i % 5 === 0 ? 'rgba(180, 83, 9, 0.28)' : 'rgba(255, 251, 235, 0.20)';
    g.beginPath(); g.arc(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr, 5 + (i % 7) * 2.5, 0, Math.PI * 2); g.fill();
  }
  solarTexCanvas = c;
  return solarTexCanvas;
}

/** 绘制深空背景、视差星云与多温星海 */
export function renderBackdrop(ctx, state, camera) {
  const sky = ctx.createRadialGradient(VIEW_WIDTH * 0.45, VIEW_HEIGHT * 0.5, 30, VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5, 960);
  sky.addColorStop(0, '#102646'); sky.addColorStop(0.48, '#081427'); sky.addColorStop(1, '#030812');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const px = (camera.x - STAR_CENTER.x) * 0.12, py = (camera.y - STAR_CENTER.y) * 0.12;
  for (const [x, y, r, c0, c1] of [
    [220 - px, 230 - py, 360, 'rgba(13, 148, 136, 0.22)', 'rgba(8, 20, 39, 0)'],
    [920 - px * 0.8, 590 - py * 0.8, 390, 'rgba(217, 119, 6, 0.19)', 'rgba(8, 20, 39, 0)'],
    [840 - px * 1.1, 175 - py * 1.1, 320, 'rgba(99, 102, 241, 0.18)', 'rgba(8, 20, 39, 0)'],
    [440 - px * 0.65, 625 - py * 0.65, 280, 'rgba(20, 184, 166, 0.12)', 'rgba(8, 20, 39, 0)'],
  ]) {
    const ng = ctx.createRadialGradient(x, y, 18, x, y, r); ng.addColorStop(0, c0); ng.addColorStop(1, c1);
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  for (const s of state.stars) {
    const sx = (((s.x - camera.x * s.depth) % VIEW_WIDTH) + VIEW_WIDTH) % VIEW_WIDTH;
    const sy = (((s.y - camera.y * s.depth) % VIEW_HEIGHT) + VIEW_HEIGHT) % VIEW_HEIGHT;
    const a = s.alpha * (0.76 + 0.24 * Math.sin(state.time * 1.6 + s.x * 0.02));
    ctx.fillStyle = s.warm ? `rgba(254, 240, 138, ${a})` : `rgba(219, 234, 254, ${a})`;
    ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
    if (s.r > 2.15) {
      ctx.fillStyle = s.warm ? `rgba(251, 191, 36, ${a * 0.28})` : `rgba(147, 197, 253, ${a * 0.25})`;
      ctx.beginPath(); ctx.arc(sx, sy, s.r * 2.8, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** 绘制星盘刻度、粒子太阳风流带与日食演化恒星 */
export function renderChartAndSun(ctx, state) {
  ctx.save();
  if (!state.mutations.warp_cartograph) {
    const fog = ctx.createRadialGradient(STAR_CENTER.x, STAR_CENTER.y, 640, STAR_CENTER.x, STAR_CENTER.y, 1080);
    fog.addColorStop(0, 'rgba(3, 8, 18, 0)'); fog.addColorStop(1, 'rgba(2, 5, 12, 0.56)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, 2400, 1800);
  }

  ctx.strokeStyle = 'rgba(212, 163, 89, 0.08)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * i) / 6; ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 190, STAR_CENTER.y + Math.sin(a) * 190 * 0.84);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 865, STAR_CENTER.y + Math.sin(a) * 865 * 0.84); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.26)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 72; i += 1) {
    const a = (Math.PI * 2 * i) / 72, inner = i % 6 === 0 ? 812 : 828; ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * inner, STAR_CENTER.y + Math.sin(a) * inner * 0.84);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 844, STAR_CENTER.y + Math.sin(a) * 844 * 0.84); ctx.stroke();
  }

  for (const ring of RING_SPECS) {
    ctx.beginPath(); ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, ring.radius, ring.radius * 0.84, 0, 0, Math.PI * 2);
    ctx.strokeStyle = ring.id === 3 ? 'rgba(245, 158, 11, 0.28)' : 'rgba(212, 195, 163, 0.22)'; ctx.lineWidth = 1.6;
    ctx.setLineDash(ring.id === 2 ? [10, 8] : ring.id === 3 ? [5, 10] : []); ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const stream of state.slipstreams) {
    ctx.beginPath(); ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, stream.radius, stream.radius * 0.84, 0, stream.startAng, stream.startAng + stream.span);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.08)'; ctx.lineWidth = 42; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.09)'; ctx.lineWidth = 18; ctx.stroke();

    for (const [dr, alpha, lw, dash] of [[-12, 0.28, 1.3, [26, 20]], [0, 0.56, 2.0, [34, 16]], [11, 0.34, 1.4, [20, 22]]]) {
      ctx.beginPath(); ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, stream.radius + dr, (stream.radius + dr) * 0.84, 0, stream.startAng, stream.startAng + stream.span);
      ctx.strokeStyle = dr === 0 ? `rgba(253, 224, 71, ${alpha})` : `rgba(94, 234, 212, ${alpha})`;
      ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.lineDashOffset = -state.windPhase * (52 + dr * 1.4) * stream.dir; ctx.stroke();
    }
    ctx.setLineDash([]);
    for (let k = 0; k < 22; k += 1) {
      const t = ((k / 22 + state.windPhase * 0.08 * stream.dir) % 1 + 1) % 1, a = stream.startAng + t * stream.span;
      const rr = stream.radius + Math.sin(k * 2.1) * 14, px = STAR_CENTER.x + Math.cos(a) * rr, py = STAR_CENTER.y + Math.sin(a) * rr * 0.84;
      const tang = Math.atan2(Math.cos(a) * 0.84 * stream.dir, -Math.sin(a) * stream.dir);
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(94, 234, 212, 0.72)' : 'rgba(254, 240, 138, 0.78)'; ctx.lineWidth = k % 3 === 0 ? 1.8 : 2.2;
      ctx.beginPath(); ctx.moveTo(px - Math.cos(tang) * 7, py - Math.sin(tang) * 7); ctx.lineTo(px + Math.cos(tang) * 7, py + Math.sin(tang) * 7); ctx.stroke();
    }
  }
  drawHeliosEclipseStar(ctx, state);
  ctx.restore();
}

function drawHeliosEclipseStar(ctx, state) {
  const progress = Math.max(0, Math.min(1, (state.day - 1) / Math.max(1, state.eclipseDays - 3)));
  const pulse = 1 + Math.sin(state.time * 2.1) * 0.03;
  const corona = ctx.createRadialGradient(STAR_CENTER.x, STAR_CENTER.y, 40, STAR_CENTER.x, STAR_CENTER.y, (285 + progress * 40) * pulse);
  corona.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
  corona.addColorStop(0.28, progress > 0.65 ? 'rgba(45, 212, 191, 0.48)' : 'rgba(251, 191, 36, 0.78)');
  corona.addColorStop(0.55, 'rgba(217, 119, 6, 0.25)'); corona.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = corona; ctx.beginPath(); ctx.arc(STAR_CENTER.x, STAR_CENTER.y, 310 * pulse, 0, Math.PI * 2); ctx.fill();

  for (let i = 0; i < 5; i += 1) {
    const ba = state.flarePhase * 0.28 + (Math.PI * 2 * i) / 5, loopR = 175 + Math.sin(state.flarePhase * 2 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(ba - 0.36) * 108, STAR_CENTER.y + Math.sin(ba - 0.36) * 108);
    ctx.quadraticCurveTo(STAR_CENTER.x + Math.cos(ba) * loopR, STAR_CENTER.y + Math.sin(ba) * loopR, STAR_CENTER.x + Math.cos(ba + 0.36) * 108, STAR_CENTER.y + Math.sin(ba + 0.36) * 108);
    ctx.strokeStyle = progress > 0.6 ? 'rgba(56, 189, 248, 0.68)' : 'rgba(249, 115, 22, 0.78)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)'; ctx.lineWidth = 2; ctx.stroke();
  }

  const skimUnlocked = Boolean(state.mutations.corona_skim);
  ctx.beginPath(); ctx.arc(STAR_CENTER.x, STAR_CENTER.y, PHYSICS.coronaSkimRadius, 0, Math.PI * 2); ctx.setLineDash([8, 8]);
  ctx.strokeStyle = skimUnlocked ? 'rgba(51, 214, 200, 0.78)' : 'rgba(251, 146, 60, 0.38)'; ctx.lineWidth = skimUnlocked ? 2.4 : 1.5; ctx.stroke(); ctx.setLineDash([]);

  const tex = getSolarTexture();
  ctx.save(); ctx.beginPath(); ctx.arc(STAR_CENTER.x, STAR_CENTER.y, 115, 0, Math.PI * 2); ctx.clip();
  if (tex) ctx.drawImage(tex, STAR_CENTER.x - 115, STAR_CENTER.y - 115, 230, 230);
  else { ctx.fillStyle = '#fbbf24'; ctx.fill(); }

  const eOffset = 205 - progress * 172, ex = STAR_CENTER.x - Math.cos(0.45) * eOffset, ey = STAR_CENTER.y - Math.sin(0.45) * eOffset;
  ctx.fillStyle = '#040812'; ctx.beginPath(); ctx.arc(ex, ey, 111, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = progress > 0.5 ? 'rgba(94, 234, 212, 0.68)' : 'rgba(253, 224, 71, 0.45)'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();

  if (progress > 0.25) {
    const dx = STAR_CENTER.x + Math.cos(0.45) * 112, dy = STAR_CENTER.y + Math.sin(0.45) * 112;
    const ringGlow = ctx.createRadialGradient(dx, dy, 2, dx, dy, 38 + progress * 26);
    ringGlow.addColorStop(0, '#ffffff'); ringGlow.addColorStop(0.35, 'rgba(254, 240, 138, 0.92)'); ringGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = ringGlow; ctx.beginPath(); ctx.arc(dx, dy, 64, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawArrowGlyph(ctx, x, y, angle, color, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -5.5); ctx.lineTo(-5, 5.5); ctx.closePath(); ctx.fill(); ctx.restore();
}
