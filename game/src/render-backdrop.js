// 星域背景与日食奇观：离线丝状星云、微尘星海、等离子光球、丝状日冕微丝与羽化太阳风丝带
import { PHYSICS, RING_SPECS, STAR_CENTER, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { Z, disc, getNebulaCanvas, getSolarPhotosphere, lG, poly, rG, ring } from './materials.js';

export function renderBackdrop(ctx, state, camera) {
  const neb = getNebulaCanvas(state.seed);
  if (neb) {
    const ox = -(((camera.x - STAR_CENTER.x) * 0.06) % 80), oy = -(((camera.y - STAR_CENTER.y) * 0.06) % 50);
    ctx.drawImage(neb, ox - 80, oy - 50, VIEW_WIDTH + 160, VIEW_HEIGHT + 100);
  } else { ctx.fillStyle = '#040914'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT); }
  for (let i = 0; i < state.stars.length; i += 1) {
    const s = state.stars[i], sx = (((s.x - camera.x * s.depth) % VIEW_WIDTH) + VIEW_WIDTH) % VIEW_WIDTH, sy = (((s.y - camera.y * s.depth) % VIEW_HEIGHT) + VIEW_HEIGHT) % VIEW_HEIGHT;
    const a = s.alpha * (0.76 + 0.24 * Math.sin(state.time * 1.5 + s.x * 0.02));
    disc(ctx, sx, sy, Math.max(0.55, s.r * 0.72), i % 7 === 0 ? `rgba(255,222,165,${a})` : s.warm ? `rgba(254,245,210,${a})` : `rgba(202,228,255,${a})`);
    if (s.r > 2.25) {
      const k = s.r * 4.4; ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${s.warm ? '254,240,175' : '186,230,253'},${a * 0.42})`; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(sx - k, sy); ctx.lineTo(sx + k, sy); ctx.moveTo(sx, sy - k); ctx.lineTo(sx, sy + k); ctx.stroke(); ctx.restore();
    }
  }
}

export function renderChartAndSun(ctx, state) {
  ctx.save();
  if (!state.mutations.warp_cartograph) {
    ctx.fillStyle = rG(ctx, STAR_CENTER.x, STAR_CENTER.y, 640, 1080, [[0, 'rgba(3,8,18,0)'], [1, 'rgba(2,5,12,0.56)']]);
    ctx.fillRect(0, 0, 2400, 1800);
  }
  ctx.strokeStyle = 'rgba(212,163,89,0.075)'; ctx.lineWidth = 1.1;
  for (let i = 0; i < 12; i += 1) { const a = (Math.PI * i) / 6; ctx.beginPath(); ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 195, STAR_CENTER.y + Math.sin(a) * 195 * 0.84); ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 868, STAR_CENTER.y + Math.sin(a) * 868 * 0.84); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(212,163,89,0.24)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 72; i += 1) { const a = (Math.PI * 2 * i) / 72, r0 = i % 6 === 0 ? 814 : 830; ctx.beginPath(); ctx.moveTo(STAR_CENTER.x + Math.cos(a) * r0, STAR_CENTER.y + Math.sin(a) * r0 * 0.84); ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 844, STAR_CENTER.y + Math.sin(a) * 844 * 0.84); ctx.stroke(); }
  for (const rSpec of RING_SPECS) {
    ctx.beginPath(); ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, rSpec.radius, rSpec.radius * 0.84, 0, 0, Math.PI * 2);
    ctx.strokeStyle = rSpec.id === 3 ? 'rgba(245,158,11,0.26)' : 'rgba(212,195,163,0.20)'; ctx.lineWidth = 1.4;
    ctx.setLineDash(rSpec.id === 2 ? [10, 8] : rSpec.id === 3 ? [5, 10] : []); ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const st of state.slipstreams) {
    for (let lane = -2; lane <= 2; lane += 1) {
      const dr = lane * 7.5, isC = lane === 0;
      for (let i = 0; i < 24; i += 1) {
        const t0 = i / 24, t1 = (i + 1) / 24, tm = (t0 + t1) * 0.5, env = Math.sin(tm * Math.PI); if (env < 0.04) continue;
        const a0 = st.startAng + t0 * st.span, a1 = st.startAng + t1 * st.span;
        const r0 = st.radius + dr + Math.sin(t0 * 9 + lane * 1.4 - state.windPhase * 2.2 * st.dir) * 3.5;
        const r1 = st.radius + dr + Math.sin(t1 * 9 + lane * 1.4 - state.windPhase * 2.2 * st.dir) * 3.5;
        const fp = 0.55 + 0.45 * Math.sin(tm * 16 - state.windPhase * 3.4 * st.dir + lane);
        ctx.strokeStyle = isC ? `rgba(253,224,128,${env * (0.14 + fp * 0.22)})` : Math.abs(lane) === 1 ? `rgba(94,234,212,${env * (0.09 + fp * 0.14)})` : `rgba(251,191,36,${env * 0.06})`;
        ctx.lineWidth = (isC ? 3.2 : Math.abs(lane) === 1 ? 1.8 : 5.5) * (0.35 + env * 0.85);
        ctx.beginPath(); ctx.moveTo(STAR_CENTER.x + Math.cos(a0) * r0, STAR_CENTER.y + Math.sin(a0) * r0 * 0.84); ctx.lineTo(STAR_CENTER.x + Math.cos(a1) * r1, STAR_CENTER.y + Math.sin(a1) * r1 * 0.84); ctx.stroke();
      }
    }
    for (let k = 0; k < 20; k += 1) {
      const t = ((k / 20 + state.windPhase * 0.09 * st.dir) % 1 + 1) % 1, env = Math.sin(t * Math.PI); if (env < 0.12) continue;
      const a = st.startAng + t * st.span, rr = st.radius + Math.sin(k * 2.7) * 14, px = STAR_CENTER.x + Math.cos(a) * rr, py = STAR_CENTER.y + Math.sin(a) * rr * 0.84;
      const tg = Math.atan2(Math.cos(a) * 0.84 * st.dir, -Math.sin(a) * st.dir), sl = 6 + env * 12, dx = Math.cos(tg) * sl, dy = Math.sin(tg) * sl;
      ctx.strokeStyle = lG(ctx, px - dx, py - dy, px + dx, py + dy, [[0, Z], [0.5, `rgba(${k % 3 === 0 ? '153,246,228' : '254,243,199'},${env * 0.75})`], [1, Z]]);
      ctx.lineWidth = k % 3 === 0 ? 1.3 : 1.7; ctx.beginPath(); ctx.moveTo(px - dx, py - dy); ctx.lineTo(px + dx, py + dy); ctx.stroke();
    }
  }
  ctx.restore();
  drawHeliosEclipseStar(ctx, state);
  ctx.restore();
}

function drawHeliosEclipseStar(ctx, state) {
  const prog = Math.max(0, Math.min(1, (state.day - 1) / Math.max(1, state.eclipseDays - 3))), pulse = 1 + Math.sin(state.time * 1.9) * 0.025, cx = STAR_CENTER.x, cy = STAR_CENTER.y;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  disc(ctx, cx, cy, 390, rG(ctx, cx, cy, 82, (345 + prog * 55) * pulse, [[0, prog > 0.62 ? 'rgba(204,251,241,0.52)' : 'rgba(255,247,214,0.68)'], [0.24, prog > 0.62 ? 'rgba(45,212,191,0.28)' : 'rgba(245,158,11,0.34)'], [0.56, 'rgba(180,83,9,0.10)'], [1, Z]]));
  for (let i = 0; i < 40; i += 1) {
    const ba = (i / 40) * Math.PI * 2 + Math.sin(i * 2.1) * 0.09 + state.flarePhase * 0.03;
    const len = 138 + ((i * 61) % 125) + Math.sin(state.time * 1.2 + i * 1.9) * 16 + prog * 36, bend = Math.sin(i * 2.7 + state.time * 0.6) * 0.24;
    const x0 = cx + Math.cos(ba) * 98, y0 = cy + Math.sin(ba) * 98, x2 = cx + Math.cos(ba + bend * 1.5) * (98 + len), y2 = cy + Math.sin(ba + bend * 1.5) * (98 + len);
    ctx.strokeStyle = lG(ctx, x0, y0, x2, y2, [[0, 'rgba(255,251,235,0)'], [0.18, prog > 0.62 ? 'rgba(186,230,253,0.32)' : 'rgba(254,240,138,0.34)'], [0.55, prog > 0.62 ? 'rgba(45,212,191,0.12)' : 'rgba(249,115,22,0.12)'], [1, Z]]);
    ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx + Math.cos(ba + bend * 0.8) * (98 + len * 0.52), cy + Math.sin(ba + bend * 0.8) * (98 + len * 0.52), x2, y2); ctx.stroke();
  }
  ctx.restore();

  const skim = Boolean(state.mutations.corona_skim);
  ring(ctx, cx, cy, PHYSICS.coronaSkimRadius, skim ? 'rgba(51,214,200,0.62)' : 'rgba(251,146,60,0.30)', skim ? 1.8 : 1.2, [7, 9]);

  const tex = getSolarPhotosphere();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, 115, 0, Math.PI * 2); ctx.clip();
  if (tex) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.time * 0.03); ctx.drawImage(tex, -118, -118, 236, 236); ctx.restore(); } else disc(ctx, cx, cy, 115, '#fbbf24');
  const eOff = 205 - prog * 172, ex = cx - Math.cos(0.45) * eOff, ey = cy - Math.sin(0.45) * eOff;
  disc(ctx, ex, ey, 115, rG(ctx, ex, ey, 96, 115, [[0, '#030711'], [0.86, '#030711'], [0.95, prog > 0.55 ? 'rgba(94,234,212,0.72)' : 'rgba(254,215,170,0.62)'], [1, Z]]));
  ctx.restore();

  if (prog > 0.25) {
    const dx = cx + Math.cos(0.45) * 112, dy = cy + Math.sin(0.45) * 112, str = 0.5 + prog * 0.7;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    disc(ctx, dx, dy, 78, rG(ctx, dx, dy, 1, 42 + prog * 34, [[0, '#fff'], [0.24, 'rgba(254,249,195,0.88)'], [0.6, prog > 0.62 ? 'rgba(56,189,248,0.34)' : 'rgba(251,191,36,0.32)'], [1, Z]]));
    for (const [ang, len, lw] of [[0, 125 * str, 2.2], [1.57, 76 * str, 1.4], [0.78, 52 * str, 1], [-0.78, 52 * str, 1]]) {
      const lx = Math.cos(ang) * len, ly = Math.sin(ang) * len;
      ctx.strokeStyle = lG(ctx, dx - lx, dy - ly, dx + lx, dy + ly, [[0, Z], [0.5, 'rgba(255,255,245,0.92)'], [1, Z]]);
      ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(dx - lx, dy - ly); ctx.lineTo(dx + lx, dy + ly); ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawArrowGlyph(ctx, x, y, angle, color, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  poly(ctx, [[8, 0], [-5, -5.5], [-5, 5.5]], color); ctx.restore();
}
