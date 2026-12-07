// 太空天体与结构体高阶渲染：精确物理尺寸 drawSz=r/0.47、平滑 Cassini 环与本影、雕刻陨石与精工空间站
import { STAR_CENTER } from './config.js';
import { PASS_CORRIDORS } from './hazards.js';
import { BDR, Z, disc, getAsteroidAtlas, getMistPuffSprite, getPlanetSprite, getSaturnRingCanvas, lG, poly, rG, ring } from './materials.js';

export function renderBeltAndSqualls(ctx, state) {
  ctx.save();
  ctx.beginPath(); ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, 688, 688 * 0.84, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148,163,184,0.065)'; ctx.lineWidth = 66; ctx.stroke();
  for (const pass of PASS_CORRIDORS) for (const side of [-0.20, 0.20]) {
    const a = pass.angle + side; ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 636, STAR_CENTER.y + Math.sin(a) * 636 * 0.84);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 740, STAR_CENTER.y + Math.sin(a) * 740 * 0.84);
    ctx.strokeStyle = 'rgba(45,212,191,0.56)'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]); ctx.stroke();
  }
  ctx.setLineDash([]);

  const atlas = getAsteroidAtlas(state.seed), asts = state.asteroids || [];
  for (let i = 0; i < asts.length; i += 1) {
    const ast = asts[i], sp = atlas[i % atlas.length]; if (!sp) continue;
    const sz = ast.radius * 2.45; ctx.save(); ctx.translate(ast.x, ast.y); ctx.rotate(Math.atan2(STAR_CENTER.y - ast.y, STAR_CENTER.x - ast.x));
    ctx.drawImage(sp, -sz * 0.5, -sz * 0.5, sz, sz); ctx.restore();
  }

  const conv = Boolean(state.mutations.ion_sail), puff = getMistPuffSprite(conv);
  for (const sq of state.squalls) {
    ctx.save(); ctx.translate(sq.x, sq.y);
    disc(ctx, 0, 0, sq.radius, rG(ctx, 0, 0, 12, sq.radius, [[0, conv ? 'rgba(45,212,191,0.34)' : 'rgba(219,39,119,0.28)'], [1, Z]]));
    if (puff) {
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 5; k += 1) {
        const a = state.time * (conv ? 0.55 : -0.4) + (k * Math.PI * 2) / 5, rr = sq.radius * 0.34, sz = sq.radius * 1.15;
        ctx.save(); ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr); ctx.rotate(a); ctx.globalAlpha = 0.26; ctx.drawImage(puff, -sz * 0.5, -sz * 0.5, sz, sz); ctx.restore();
      }
      ctx.globalAlpha = 1;
      for (let b = 0; b < 3; b += 1) {
        const a0 = state.time * 1.4 + b * 2.1; ctx.strokeStyle = conv ? 'rgba(153,246,228,0.65)' : 'rgba(249,168,212,0.58)'; ctx.lineWidth = 1.1; ctx.beginPath();
        for (let s = 0; s <= 4; s += 1) { const r = sq.radius * (0.25 + s * 0.16), aa = a0 + s * 0.36 + Math.sin(state.time * 8 + s * 3 + b) * 0.14; if (s) ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); else ctx.moveTo(Math.cos(aa) * r, Math.sin(aa) * r); }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

export function renderWorldBodies(ctx, state) {
  ctx.save();
  for (const s of state.sites) {
    const isSel = state.dockedSiteId === s.id || state.hoveredSiteId === s.id || state.selectedSiteId === s.id || state.autopilotTargetId === s.id;
    if (s.slingshot) ring(ctx, s.x, s.y, s.radius + 54, 'rgba(251,191,36,0.28)', 1.5, [7, 8]);
    if (isSel) ring(ctx, s.x, s.y, s.radius + 16, state.dockedSiteId === s.id ? '#2dd4bf' : '#fde68a', 2.0);
    if (!s.scanned && s.hiddenInFog) {
      disc(ctx, s.x, s.y, s.radius * 1.15, rG(ctx, s.x, s.y, 4, s.radius * 1.15, [[0, 'rgba(30,58,95,0.65)'], [0.7, 'rgba(15,29,51,0.52)'], [1, Z]]));
      ring(ctx, s.x, s.y, s.radius, 'rgba(148,163,184,0.34)', 1.3, [4, 5]); continue;
    }
    drawLitWorld(ctx, s, state.time);
    if (s.triangulated) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.PI * 0.25 + state.time * 0.25); ctx.strokeStyle = 'rgba(45,212,191,0.88)'; ctx.lineWidth = 1.9; const q = s.radius + 14; ctx.strokeRect(-q, -q, q * 2, q * 2); ctx.restore(); }
    if (s.mutationId && !state.mutations[s.mutationId]) disc(ctx, s.x + s.radius + 10, s.y - s.radius + 2, 4.5, '#2dd4bf');
    if (s.hasRelay) disc(ctx, s.x - s.radius - 8, s.y - s.radius + 4, 4.0, '#38bdf8');
  }
  ctx.restore();
}

export function drawTexturedRingHalf(ctx, x, y, r, tilt, isFront, sunA = null) {
  const ringTex = getSaturnRingCanvas(); if (!ringTex) return;
  const rx = r * 2.08, ry = r * 0.56;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.beginPath(); ctx.rect(-rx - 4, isFront ? 0 : -ry - 4, (rx + 4) * 2, ry + 6); ctx.clip();
  ctx.drawImage(ringTex, -rx, -ry, rx * 2, ry * 2);
  if (!isFront && sunA !== null) {
    const anti = sunA - tilt + Math.PI, ax = Math.cos(anti), ay = Math.sin(anti), px = -ay * r * 0.92, py = ax * r * 0.36;
    ctx.globalCompositeOperation = 'source-atop';
    poly(ctx, [[px, py], [-px, -py], [-px + ax * rx * 1.4, -py + ay * ry * 1.8], [px + ax * rx * 1.4, py + ay * ry * 1.8]], lG(ctx, 0, 0, ax * rx * 1.25, ay * ry * 1.45, [[0, 'rgba(3,7,16,0.92)'], [0.75, 'rgba(3,7,16,0.78)'], [1, 'rgba(3,7,16,0)']]));
  }
  ctx.restore();
}

function drawLitWorld(ctx, site, time) {
  const { x, y, radius: r, kind } = site, sunA = Math.atan2(STAR_CENTER.y - y, STAR_CENTER.x - x);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  disc(ctx, x, y, r * 1.38, rG(ctx, x + Math.cos(sunA) * r * 0.24, y + Math.sin(sunA) * r * 0.24, r * 0.78, r * 1.38, [
    [0, kind === 'ice' || kind === 'crystal' ? 'rgba(125,211,252,0.34)' : kind === 'biome' ? 'rgba(110,231,183,0.28)' : 'rgba(253,224,138,0.28)'],
    [0.55, kind === 'ice' ? 'rgba(56,189,248,0.10)' : 'rgba(217,119,6,0.08)'], [1, Z],
  ]));
  ctx.restore();

  if (kind === 'ringed') drawTexturedRingHalf(ctx, x, y, r, -0.28, false, sunA);
  if (kind === 'biome') drawBioRingHalf(ctx, x, y, r, false);
  if (kind === 'relic' || kind === 'zenith' || kind === 'observatory') { drawAstrolabeMegastructure(ctx, site, time, sunA); return; }

  const sprite = getPlanetSprite(site, kind === 'ringed' ? sunA + 0.28 : 0), drawSz = r / 0.47;
  ctx.save(); ctx.translate(x, y); ctx.rotate(kind === 'ringed' ? -0.28 : sunA);
  if (sprite) ctx.drawImage(sprite, -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
  if (kind === 'ringed') {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = lG(ctx, 0, -r * 0.30, 0, -r * 0.06, [[0, 'rgba(3,7,16,0)'], [0.5, 'rgba(3,7,16,0.42)'], [1, 'rgba(3,7,16,0)']]);
    ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.ellipse(0, -r * 0.14, r * 1.48, r * 0.30, 0, 0, Math.PI); ctx.stroke();
  }
  ctx.restore();

  if (kind === 'ringed') drawTexturedRingHalf(ctx, x, y, r, -0.28, true, sunA);
  else if (kind === 'biome') drawBioRingHalf(ctx, x, y, r, true);
  else if (kind === 'station' || kind === 'wreck') drawBespokeCraftStation(ctx, site);
}

function drawBioRingHalf(ctx, x, y, r, isFront) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.24);
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.44, r * 0.36, 0, isFront ? 0 : Math.PI, isFront ? Math.PI : Math.PI * 2);
  ctx.strokeStyle = isFront ? 'rgba(167,243,208,0.68)' : 'rgba(52,211,153,0.34)'; ctx.lineWidth = isFront ? 2.2 : 1.6; ctx.stroke(); ctx.restore();
}

function drawBespokeCraftStation(ctx, site) {
  const { x, y, radius: r, kind } = site; ctx.save(); ctx.translate(x, y);
  if (kind === 'station') {
    ctx.rotate(-0.22);
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-r - 24, 0); ctx.lineTo(r + 24, 0); ctx.stroke();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-r - 24, -1); ctx.lineTo(r + 24, -1); ctx.stroke();
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? r + 5 : -r - 23, w = 18;
      ctx.fillStyle = lG(ctx, x0, -11, x0 + w, 11, [[0, '#0c1c38'], [0.45, '#1e3a5f'], [0.55, '#3b82f6'], [1, '#081226']]);
      ctx.fillRect(x0, -11, w, 22); ctx.strokeStyle = BDR; ctx.lineWidth = 0.9; ctx.strokeRect(x0, -11, w, 22);
      ctx.strokeStyle = 'rgba(147,197,253,0.28)'; ctx.lineWidth = 0.6; ctx.beginPath();
      for (let gx = 6; gx < w; gx += 6) { ctx.moveTo(x0 + gx, -11); ctx.lineTo(x0 + gx, 11); }
      for (let gy = -5; gy <= 5; gy += 5) { ctx.moveTo(x0, gy); ctx.lineTo(x0 + w, gy); }
      ctx.stroke();
    }
    ring(ctx, 0, 0, r * 0.78, lG(ctx, -r, -r, r, r, [[0, '#f1f5f9'], [0.5, '#64748b'], [1, '#1e293b']]), 4.6);
    for (let i = 0; i < 14; i += 1) { const a = (i / 14) * Math.PI * 2; ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#5eead4'; ctx.fillRect(Math.cos(a) * r * 0.78 - 1, Math.sin(a) * r * 0.78 - 1, 1.9, 1.9); }
  } else {
    ctx.rotate(0.42);
    ctx.fillStyle = lG(ctx, -r, -12, r, 12, [[0, '#cbd5e1'], [0.5, '#475569'], [1, '#0f172a']]);
    ctx.fillRect(-r * 1.05, -9, r * 0.88, 18); ctx.fillRect(r * 0.14, -7, r * 0.82, 14);
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-r * 0.18, -5); ctx.lineTo(r * 0.15, -3); ctx.moveTo(-r * 0.18, 4); ctx.lineTo(r * 0.15, 5); ctx.stroke();
    disc(ctx, 0, 0, 10, rG(ctx, 0, 0, 1, 10, [[0, '#fef08a'], [0.5, 'rgba(249,115,22,0.75)'], [1, Z]]));
  }
  ctx.restore();
}

function drawAstrolabeMegastructure(ctx, site, time, sunA) {
  const { x, y, radius: r, palette } = site; ctx.save(); ctx.translate(x, y);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  disc(ctx, 0, 0, r * 0.92, rG(ctx, 0, 0, 2, r * 0.92, [[0, '#fff'], [0.35, palette[2]], [0.75, 'rgba(45,212,191,0.16)'], [1, Z]])); ctx.restore();
  for (let k = 0; k < 2; k += 1) {
    ctx.save(); ctx.rotate(time * (k === 0 ? 0.28 : -0.22) + k * 0.92);
    const rx = r * (1.22 - k * 0.2), ry = r * (0.64 + k * 0.26);
    ctx.strokeStyle = lG(ctx, Math.cos(sunA) * rx, Math.sin(sunA) * rx, -Math.cos(sunA) * rx, -Math.sin(sunA) * rx, [[0, '#fef9c3'], [0.38, k === 0 ? '#d4a359' : '#94a3b8'], [1, '#1e293b']]);
    ctx.lineWidth = k === 0 ? 3.8 : 2.6; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(254,240,138,0.65)'; ctx.lineWidth = 1;
    for (let t = 0; t < 12; t += 1) { const a = (t / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * rx * 0.92, Math.sin(a) * ry * 0.92); ctx.lineTo(Math.cos(a) * rx * 1.05, Math.sin(a) * ry * 1.05); ctx.stroke(); }
    ctx.restore();
  }
  const pr = r * 0.42;
  poly(ctx, [[0, -pr], [-pr * 0.68, 0], [0, pr * 0.2]], '#fff'); poly(ctx, [[0, -pr], [pr * 0.68, 0], [0, pr * 0.2]], palette[0]);
  poly(ctx, [[-pr * 0.68, 0], [0, pr], [0, pr * 0.2]], palette[2]); poly(ctx, [[pr * 0.68, 0], [0, pr], [0, pr * 0.2]], palette[1]);
  ctx.restore();
}
