// 星域背景渲染：分层视差星海、星云氛围、三环星盘与动态日珥恒星 HELIOS PRIME
import { PHYSICS, RING_SPECS, STAR_CENTER, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export function renderBackdrop(ctx, state, camera) {
  const sky = ctx.createRadialGradient(VIEW_WIDTH * 0.48, VIEW_HEIGHT * 0.5, 40, VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5, 920);
  sky.addColorStop(0, '#183459');
  sky.addColorStop(0.5, '#0c1c32');
  sky.addColorStop(1, '#050b15');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const px = (camera.x - STAR_CENTER.x) * 0.12;
  const py = (camera.y - STAR_CENTER.y) * 0.12;
  const nebulae = [
    [240 - px, 220 - py, 340, 'rgba(20, 143, 138, 0.25)', 'rgba(12, 28, 50, 0)'],
    [930 - px * 0.8, 580 - py * 0.8, 360, 'rgba(200, 122, 43, 0.24)', 'rgba(12, 28, 50, 0)'],
    [860 - px * 1.1, 185 - py * 1.1, 290, 'rgba(99, 102, 241, 0.20)', 'rgba(12, 28, 50, 0)'],
    [380 - px * 0.7, 615 - py * 0.7, 270, 'rgba(244, 114, 182, 0.12)', 'rgba(12, 28, 50, 0)'],
  ];
  for (const [x, y, r, c0, c1] of nebulae) {
    const ng = ctx.createRadialGradient(x, y, 18, x, y, r);
    ng.addColorStop(0, c0);
    ng.addColorStop(1, c1);
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const s of state.stars) {
    const sx = (((s.x - camera.x * s.depth) % VIEW_WIDTH) + VIEW_WIDTH) % VIEW_WIDTH;
    const sy = (((s.y - camera.y * s.depth) % VIEW_HEIGHT) + VIEW_HEIGHT) % VIEW_HEIGHT;
    const a = s.alpha * (0.78 + 0.22 * Math.sin(state.time * 1.5 + s.x * 0.02));
    ctx.fillStyle = s.warm ? `rgba(253, 230, 138, ${a})` : `rgba(226, 238, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
    if (s.r > 2.2) {
      ctx.fillStyle = s.warm ? `rgba(251, 191, 36, ${a * 0.24})` : `rgba(147, 197, 253, ${a * 0.22})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function renderChartAndSun(ctx, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.10)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * i) / 6;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 195, STAR_CENTER.y + Math.sin(a) * 195 * 0.84);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 860, STAR_CENTER.y + Math.sin(a) * 860 * 0.84);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.28)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 72; i += 1) {
    const a = (Math.PI * 2 * i) / 72;
    const inner = i % 6 === 0 ? 814 : 828;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * inner, STAR_CENTER.y + Math.sin(a) * inner * 0.84);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 842, STAR_CENTER.y + Math.sin(a) * 842 * 0.84);
    ctx.stroke();
  }
  for (const ring of RING_SPECS) {
    ctx.beginPath();
    ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, ring.radius, ring.radius * 0.84, 0, 0, Math.PI * 2);
    ctx.strokeStyle = ring.id === 3 ? 'rgba(245, 158, 11, 0.34)' : 'rgba(212, 195, 163, 0.28)';
    ctx.lineWidth = ring.id === 1 ? 1.8 : 2.1;
    ctx.setLineDash(ring.id === 2 ? [10, 7] : ring.id === 3 ? [6, 9] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const stream of state.slipstreams) {
    ctx.beginPath();
    ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, stream.radius, stream.radius * 0.84, 0, stream.startAng, stream.startAng + stream.span);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.20)';
    ctx.lineWidth = 30;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, stream.radius, stream.radius * 0.84, 0, stream.startAng, stream.startAng + stream.span);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([16, 12]);
    ctx.lineDashOffset = -state.windPhase * 42 * stream.dir;
    ctx.stroke();
    ctx.setLineDash([]);

    for (const frac of [0.28, 0.52, 0.76]) {
      const ma = stream.startAng + stream.span * frac;
      const ax = STAR_CENTER.x + Math.cos(ma) * stream.radius;
      const ay = STAR_CENTER.y + Math.sin(ma) * stream.radius * 0.84;
      drawArrowGlyph(ctx, ax, ay, Math.atan2(Math.cos(ma) * 0.84 * stream.dir, -Math.sin(ma) * stream.dir), '#fde68a', 1.25);
    }
  }
  drawHeliosStar(ctx, state);
  ctx.restore();
}

function drawHeliosStar(ctx, state) {
  const pulse = 1 + Math.sin(state.time * 2.1) * 0.035;
  const glow = ctx.createRadialGradient(STAR_CENTER.x, STAR_CENTER.y, 24, STAR_CENTER.x, STAR_CENTER.y, 255 * pulse);
  glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  glow.addColorStop(0.28, 'rgba(251, 191, 36, 0.84)');
  glow.addColorStop(0.58, 'rgba(217, 119, 6, 0.28)');
  glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, 255 * pulse, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 12; i += 1) {
    const a = state.flarePhase * 0.1 + (Math.PI * 2 * i) / 12;
    const rLen = i % 2 === 0 ? 182 : 148;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 108, STAR_CENTER.y + Math.sin(a) * 108);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * rLen, STAR_CENTER.y + Math.sin(a) * rLen);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
    ctx.lineWidth = i % 2 === 0 ? 2.8 : 1.6;
    ctx.stroke();
  }
  for (let i = 0; i < 4; i += 1) {
    const ba = state.flarePhase * 0.32 + (Math.PI * 2 * i) / 4;
    const loopR = 188 + Math.sin(state.flarePhase * 2 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(ba - 0.34) * 108, STAR_CENTER.y + Math.sin(ba - 0.34) * 108);
    ctx.quadraticCurveTo(STAR_CENTER.x + Math.cos(ba) * loopR, STAR_CENTER.y + Math.sin(ba) * loopR, STAR_CENTER.x + Math.cos(ba + 0.34) * 108, STAR_CENTER.y + Math.sin(ba + 0.34) * 108);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.86)';
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.94)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  const skimUnlocked = Boolean(state.mutations.corona_skim);
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, PHYSICS.coronaSkimRadius, 0, Math.PI * 2);
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = skimUnlocked ? 'rgba(51, 214, 200, 0.82)' : 'rgba(251, 146, 60, 0.44)';
  ctx.lineWidth = skimUnlocked ? 2.6 : 1.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, PHYSICS.coronaDangerRadius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.setLineDash([]);

  const core = ctx.createRadialGradient(STAR_CENTER.x - 22, STAR_CENTER.y - 22, 12, STAR_CENTER.x, STAR_CENTER.y, 115);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.55, '#fef08a');
  core.addColorStop(1, '#f59e0b');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, 115, 0, Math.PI * 2);
  ctx.fill();
}

export function drawArrowGlyph(ctx, x, y, angle, color, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-5, -5.5);
  ctx.lineTo(-5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
