// 行星地表史诗视口渲染器：丝滑重叠极光帘幕、3D 伴星/光球、自然远山、程序化三层地质与接触阴影
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { BDR, OBS, Z, disc, drawChamferBox, getMistPuffSprite, getPlanetSprite, getSolarPhotosphere, getStrataPatterns, lG, poly, rG } from './materials.js';
import { drawTexturedRingHalf } from './render-bodies.js';
import { getAlignedNode, getTerrainY } from './rover.js';

export function renderRoverView(ctx, state) {
  const rover = state.rover; if (!rover) return;
  const site = state.sites.find((s) => s.id === rover.siteId) || state.sites[0];
  ctx.save();
  drawPlanetarySky(ctx, state, site);
  drawHorizonAndLandmarks(ctx, site);
  drawLandedMothership(ctx, rover, state.time);
  drawGeologicalStrata(ctx, rover, site, state.time);
  drawVentsAndPlumes(ctx, rover, site, state.time);
  drawSeismicWavesAndRelics(ctx, rover, state.time);
  drawArticulatedRover(ctx, rover, state.time);
  ctx.save(); for (const d of rover.dust) disc(ctx, d.x, d.y, d.r, `rgba(224,242,254,${Math.max(0, d.life * 0.85)})`); ctx.restore();
  ctx.restore();
}

function drawPlanetarySky(ctx, state, site) {
  ctx.fillStyle = lG(ctx, 0, 36, 0, 520, [[0, '#02060f'], [0.45, '#091b33'], [0.84, site.palette[1]], [1, site.palette[0]]]);
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  for (let i = 0; i < 85; i += 1) disc(ctx, ((i * 197 + state.seed * 31) % 1220) + 30, ((i * 83 + state.seed * 17) % 240) + 52, i % 4 === 0 ? 1.45 : 0.65, i % 5 === 0 ? 'rgba(254,240,175,0.78)' : 'rgba(219,234,254,0.66)');

  const isHot = site.kind === 'volcanic' || site.kind === 'canyon';
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let col = 0; col <= 86; col += 1) {
    const x = (col / 86) * VIEW_WIDTH, by = 246 + Math.sin(col * 0.14 + state.time * 0.35) * 28 + Math.cos(col * 0.27 - state.time * 0.22) * 14;
    const h = 95 + Math.sin(col * 0.35 + state.time * 0.5) * 32, cA = isHot ? '251,146,60' : col % 5 === 0 ? '139,92,246' : '45,212,191', cB = isHot ? '253,224,71' : '110,231,183';
    ctx.strokeStyle = lG(ctx, x, by - h, x, by + 32, [[0, Z], [0.5, `rgba(${cA},0.05)`], [0.82, `rgba(${cB},0.10)`], [1, Z]]);
    ctx.lineWidth = 46; ctx.beginPath(); ctx.moveTo(x + 14, by - h); ctx.lineTo(x, by + 32); ctx.stroke();
  }
  const sx = 185, sy = 188, sr = 29;
  disc(ctx, sx, sy, 150, rG(ctx, sx, sy, 10, 150, [[0, 'rgba(255,251,235,0.88)'], [0.28, 'rgba(251,191,36,0.44)'], [1, Z]]));
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + state.time * 0.04, l = 48 + ((i * 29) % 44);
    ctx.strokeStyle = lG(ctx, sx, sy, sx + Math.cos(a) * l, sy + Math.sin(a) * l, [[0.3, 'rgba(254,240,138,0.28)'], [1, Z]]);
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * (sr - 4), sy + Math.sin(a) * (sr - 4)); ctx.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); ctx.stroke();
  }
  ctx.restore();

  const sTex = getSolarPhotosphere();
  ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.clip();
  if (sTex) ctx.drawImage(sTex, sx - sr, sy - sr, sr * 2, sr * 2); else disc(ctx, sx, sy, sr, '#fef08a');
  disc(ctx, sx - 21, sy - 14, 26, rG(ctx, sx - 21, sy - 14, 18, 26, [[0, '#040914'], [0.84, '#040914'], [0.94, 'rgba(254,240,138,0.82)'], [1, Z]]));
  ctx.restore();

  const cx = 1015, cy = 205, cr = 70, tilt = -0.22, sunA = Math.atan2(sy - cy, sx - cx), drawSz = cr / 0.47;
  drawTexturedRingHalf(ctx, cx, cy, cr, tilt, false, sunA);
  const cSprite = getPlanetSprite({ id: 'aether-giant-sky', kind: 'ringed', radius: cr, palette: ['#f5b041', '#874d14', '#fdebd0'] }, sunA - tilt);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
  if (cSprite) ctx.drawImage(cSprite, -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
  ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = lG(ctx, 0, -cr * 0.28, 0, -cr * 0.05, [[0, 'rgba(3,7,16,0)'], [0.5, 'rgba(3,7,16,0.44)'], [1, 'rgba(3,7,16,0)']]);
  ctx.lineWidth = cr * 0.2; ctx.beginPath(); ctx.ellipse(0, -cr * 0.14, cr * 1.48, cr * 0.3, 0, 0, Math.PI); ctx.stroke(); ctx.restore();
  drawTexturedRingHalf(ctx, cx, cy, cr, tilt, true, sunA);
  for (let i = 0; i < 40; i += 1) disc(ctx, (i * 157 + state.time * (14 + (i % 5) * 4)) % VIEW_WIDTH, 120 + ((i * 97 + Math.sin(state.time + i) * 18) % 340), 0.9 + (i % 2) * 0.6, 'rgba(224,242,254,0.44)');
}

const ridges = (bY, amp, step, sd) => {
  const pts = [];
  for (let x = 0; x <= VIEW_WIDTH + step; x += step) pts.push([x, bY - (Math.abs(Math.sin(x * 0.0045 + sd)) * amp + Math.sin(x * 0.013 + sd * 2) * amp * 0.28)]);
  return pts;
};

function drawHorizonAndLandmarks(ctx, site) {
  ctx.save();
  poly(ctx, [[0, 520], ...ridges(442, 86, 40, 0.8), [VIEW_WIDTH, 520]], lG(ctx, 0, 340, 0, 490, [[0, 'rgba(20,46,82,0.72)'], [1, 'rgba(7,17,34,0.88)']]));
  ctx.fillStyle = lG(ctx, 0, 365, 0, 495, [[0, 'rgba(103,232,249,0)'], [0.65, 'rgba(103,232,249,0.16)'], [1, 'rgba(15,29,51,0.50)']]);
  ctx.fillRect(0, 365, VIEW_WIDTH, 130);
  const mid = ridges(464, 46, 42, 2.3);
  poly(ctx, [[0, 535], ...mid, [VIEW_WIDTH, 535]], lG(ctx, 0, 415, 0, 505, [[0, '#0c1f3a'], [1, '#061122']]));
  ctx.strokeStyle = 'rgba(186,230,253,0.32)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); mid.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();

  if (site.kind === 'ice' || site.kind === 'crystal') {
    for (const [cx, topY, lw, rw, sl] of [[668, 254, 44, 36, -0.18], [748, 298, 30, 34, 0.16], [608, 322, 24, 28, -0.12], [798, 348, 20, 22, 0.1]]) {
      const by = 478, mX = cx + lw * sl, mY = topY + (by - topY) * 0.44;
      poly(ctx, [[cx - lw, by], [cx, topY], [mX, mY], [cx - lw * 0.22, by]], lG(ctx, cx - lw, topY, cx, by, [[0, 'rgba(240,249,255,0.84)'], [0.55, 'rgba(103,232,249,0.46)'], [1, 'rgba(14,116,144,0.28)']]));
      poly(ctx, [[cx, topY], [cx + rw, by], [cx - lw * 0.22, by], [mX, mY]], lG(ctx, cx, topY, cx + rw, by, [[0, 'rgba(21,94,117,0.82)'], [1, 'rgba(6,28,48,0.94)']]));
      ctx.strokeStyle = 'rgba(224,242,254,0.72)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(cx - lw * 0.6, by); ctx.lineTo(cx, topY); ctx.lineTo(mX, mY); ctx.lineTo(cx - lw * 0.22, by); ctx.stroke();
    }
  } else for (const [cx, topY, w] of [[678, 302, 54], [750, 336, 42]]) {
    poly(ctx, [[cx - w, 478], [cx - w * 0.35, topY], [cx + w * 0.35, topY + 14], [cx + w, 478]], '#1e293b');
    poly(ctx, [[cx - w, 478], [cx - w * 0.35, topY], [cx - w * 0.1, 478]], 'rgba(253,224,138,0.32)');
  }
  ctx.fillStyle = rG(ctx, 700, 476, 18, 165, [[0, 'rgba(186,230,253,0.26)'], [1, Z]]);
  ctx.beginPath(); ctx.ellipse(700, 476, 165, 38, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

function drawLandedMothership(ctx, rover, time) {
  const gY = getTerrainY(rover.terrain, 215); ctx.save();
  ctx.fillStyle = rG(ctx, 215, gY + 3, 4, 52, [[0, 'rgba(2,6,15,0.78)'], [0.55, 'rgba(2,6,15,0.36)'], [1, Z]]);
  ctx.beginPath(); ctx.ellipse(215, gY + 3, 52, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(215, gY - 20);
  for (const [x1, x2, py] of [[-22, -34, 23], [0, 0, 22], [22, 34, 23]]) { ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x1, 7); ctx.lineTo(x2, py); ctx.stroke(); ctx.fillStyle = '#d4a359'; ctx.fillRect(x2 - 5, py - 1.5, 10, 3); }
  disc(ctx, 0, 14, 44, rG(ctx, 0, 14, 2, 44, [[0, 'rgba(45,212,191,0.36)'], [1, Z]]));
  poly(ctx, [[0, -50], [-22, 6], [-13, 14], [0, 14]], '#f1f5f9'); poly(ctx, [[0, -50], [22, 6], [13, 14], [0, 14]], '#475569');
  for (const s of [-1, 1]) { poly(ctx, [[s * 12, -16], [s * 36, 4], [s * 18, 10]], s < 0 ? '#f59e0b' : '#92400e'); ctx.strokeStyle = 'rgba(254,240,138,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(s * 14, -12); ctx.lineTo(s * 32, 3); ctx.stroke(); }
  ctx.fillStyle = '#0f172a'; ctx.fillRect(-7, -25, 14, 5.5); ctx.fillStyle = '#fde047'; ctx.fillRect(-5, -24, 10, 3.5);
  disc(ctx, 0, -53, 3.2, Math.sin(time * 5) > 0 ? '#5eead4' : '#0f766e'); ctx.restore();
}

const offPts = (t, b, a, f, ph) => t.map((p) => ({ x: p.x, y: p.y + b + Math.sin(p.x * f + ph) * a }));
function tracePts(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i += 1) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) * 0.5, (pts[i].y + pts[i + 1].y) * 0.5);
  const l = pts[pts.length - 1]; ctx.lineTo(l.x, l.y);
}
function fillLayer(ctx, pts, fill, stroke, ao = false) {
  tracePts(ctx, pts); ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT); ctx.lineTo(0, VIEW_HEIGHT); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (ao) { tracePts(ctx, pts); ctx.strokeStyle = 'rgba(2,6,15,0.45)'; ctx.lineWidth = 7; ctx.stroke(); }
  tracePts(ctx, pts); ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
}

function drawGeologicalStrata(ctx, rover, site, time) {
  ctx.save();
  const [p0, p1, p2] = getStrataPatterns(ctx, site);
  fillLayer(ctx, rover.terrain, p0, 'rgba(240,249,255,0.72)');
  fillLayer(ctx, offPts(rover.terrain, 56, 12, 0.011, 1.5), p1, 'rgba(45,212,191,0.42)', true);
  fillLayer(ctx, offPts(rover.terrain, 122, 16, 0.0085, 3.1), p2, 'rgba(212,163,89,0.38)', true);

  if (rover.beamTimer > 0) {
    poly(ctx, [[rover.x - 10, rover.y - 6], [rover.x + 10, rover.y - 6], [rover.x + 118, rover.y + 185], [rover.x - 118, rover.y + 185]],
      lG(ctx, rover.x, rover.y - 10, rover.x, rover.y + 185, [[0, `rgba(45,212,191,${Math.min(0.68, rover.beamTimer * 1.05)})`], [0.55, 'rgba(45,212,191,0.14)'], [1, 'rgba(45,212,191,0)']]));
    drawBadge(ctx, rover.x, rover.y - 76, 'RESONANCE BEAM ACTIVE', '#5eead4', OBS, '#2dd4bf', 150);
  }
  const al = getAlignedNode(rover);
  if (al) {
    const ay = getTerrainY(rover.terrain, al.x) + al.depth;
    ctx.strokeStyle = 'rgba(253,224,71,0.88)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(rover.x, rover.y - 6); ctx.lineTo(al.x, ay - 18); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#fde047'; ctx.strokeRect(al.x - 21, ay - 21, 42, 42);
  }
  if (rover.drillTimer > 0) {
    const tx = rover.drillTargetX || rover.x, sy = getTerrainY(rover.terrain, tx), ty = sy + 125, pulse = 0.72 + 0.28 * Math.sin(time * 28);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [col, w] of [[`rgba(45,212,191,${0.42 * pulse})`, 16], [`rgba(251,191,36,${0.9 * pulse})`, 5.5], ['#fff', 2.2]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(rover.x, rover.y - 6); ctx.lineTo(tx, ty); ctx.stroke(); }
    disc(ctx, tx, sy + 8, 42, rG(ctx, tx, sy + 8, 2, 42, [[0, 'rgba(103,232,249,0.65)'], [1, Z]]));
    disc(ctx, tx, ty - 14, 38, rG(ctx, tx, ty - 14, 2, 38, [[0, '#fff'], [0.5, 'rgba(253,224,71,0.85)'], [1, Z]]));
    ctx.restore();
    for (let s = 0; s < 12; s += 1) { const a = -Math.PI * 0.85 + (s / 11) * Math.PI * 0.7, d = 10 + ((s * 17 + time * 80) % 24); disc(ctx, tx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.7, 1.6, s % 2 ? '#a5f3fc' : '#fde047'); }
    drawBadge(ctx, rover.x, rover.beamTimer > 0 ? rover.y - 98 : rover.y - 76, 'LASER CORE DRILL · +30%', '#fde68a', 'rgba(124,45,18,0.92)', '#fbbf24', 150);
  }
  const edgeY = getTerrainY(rover.terrain, VIEW_WIDTH - 110);
  for (const [dy, label, fg] of [[edgeY + 26, 'SURFACE REGOLITH · 0m', '#f3ebd8'], [edgeY + 86, 'RESONANT CRUST · 45m', '#5eead4'], [edgeY + 150, 'DEEP CORE RELIC · 110m', '#fde68a']]) {
    ctx.font = '800 9.5px Consolas,"Cascadia Mono",monospace'; const tw = ctx.measureText(label).width + 14;
    drawBadge(ctx, VIEW_WIDTH - 16 - tw * 0.5, dy, label, fg, OBS, BDR, tw);
  }
  ctx.restore();
}

function drawVentsAndPlumes(ctx, rover, site, time) {
  ctx.save();
  const isIce = site.kind === 'ice' || site.kind === 'crystal', puff = getMistPuffSprite(isIce);
  for (const v of rover.vents || []) {
    const vy = getTerrainY(rover.terrain, v.x);
    if (!v.active && !v.warmup) { ctx.strokeStyle = isIce ? 'rgba(103,232,249,0.35)' : 'rgba(251,191,36,0.35)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(v.x, vy + 2, 13, 3, 0, 0, Math.PI * 2); ctx.stroke(); continue; }
    ctx.fillStyle = 'rgba(2,6,15,0.65)'; ctx.beginPath(); ctx.ellipse(v.x, vy + 3, 18, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    if (v.active) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = lG(ctx, v.x, vy + 2, v.x, vy - 95, [[0, isIce ? 'rgba(224,242,254,0.85)' : 'rgba(254,240,138,0.85)'], [1, Z]]);
      ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(v.x, vy + 2); ctx.lineTo(v.x, vy - 95); ctx.stroke(); ctx.restore();
      if (puff) for (let p = 0; p < 16; p += 1) {
        const ph = (p / 16 + time * 0.42) % 1, sz = 18 + ph * 48, px = v.x + Math.sin(p * 2.3 + time * 3.1) * (4 + ph * 22), py = vy - 10 - ph * 126;
        ctx.save(); ctx.translate(px, py); ctx.rotate(p * 0.8 + time * 0.5); ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.72; ctx.drawImage(puff, -sz * 0.5, -sz * 0.5, sz, sz); ctx.restore();
      }
      ctx.globalAlpha = 1; drawBadge(ctx, v.x, vy - 150, isIce ? 'CRYO GEYSER' : 'THERMAL VENT', isIce ? '#67e8f9' : '#fde68a', OBS, BDR, 86);
    } else drawBadge(ctx, v.x, vy - 22, 'VENT WARMUP', '#fde68a', OBS, 'rgba(212,163,89,0.40)', 82);
  }
  ctx.restore();
}

function drawSeismicWavesAndRelics(ctx, rover, time) {
  ctx.save();
  for (const w of rover.seismicWaves) { ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0.1, Math.PI - 0.1); ctx.strokeStyle = `rgba(45,212,191,${Math.max(0, w.life)})`; ctx.lineWidth = 2.2; ctx.stroke(); }
  for (const n of rover.nodes) {
    const sy = getTerrainY(rover.terrain, n.x), ny = sy + n.depth;
    ctx.strokeStyle = n.scanned ? 'rgba(45,212,191,0.42)' : 'rgba(148,163,184,0.20)'; ctx.lineWidth = 1.3; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(n.x, sy); ctx.lineTo(n.x, ny - 14); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = rG(ctx, n.x, ny, 4, 26, [[0, 'rgba(2,6,15,0.90)'], [0.75, 'rgba(2,6,15,0.55)'], [1, Z]]); ctx.beginPath(); ctx.ellipse(n.x, ny + 2, 26, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; disc(ctx, n.x, ny, 24, rG(ctx, n.x, ny, 2, 24, [[0, n.isMutationNode ? 'rgba(253,224,71,0.65)' : 'rgba(45,212,191,0.58)'], [1, Z]])); ctx.restore();
    const col = n.extracted ? '#86efac' : n.scanned ? (n.isMutationNode ? '#fbbf24' : '#2dd4bf') : '#64748b';
    for (const [dx, top, w] of [[-7, -9, 5], [0, -15, 6], [7, -10, 5]]) { poly(ctx, [[n.x + dx - w, ny + 7], [n.x + dx, ny + top], [n.x + dx, ny + 7]], '#f8fafc'); poly(ctx, [[n.x + dx, ny + top], [n.x + dx + w, ny + 7], [n.x + dx, ny + 7]], col); }
    if (n.isMutationNode) { ctx.strokeStyle = `rgba(253,224,71,${0.65 + 0.35 * Math.sin(time * 3)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(n.x, ny, 16, 0, Math.PI * 2); ctx.stroke(); }
    drawBadge(ctx, n.x, ny + 26, n.scanned ? `${n.label.toUpperCase()}${n.extracted ? ' ✓' : n.isMutationNode ? ' ★' : ''}` : 'UNSCANNED STRATUM [SPACE]', n.isMutationNode ? '#fde68a' : '#f3ebd8', OBS, n.isMutationNode ? '#fbbf24' : BDR);
  }
  ctx.restore();
}

function drawArticulatedRover(ctx, rover, time) {
  ctx.save();
  const slope = Math.atan2(getTerrainY(rover.terrain, rover.x + 18) - getTerrainY(rover.terrain, rover.x - 18), 36);
  for (let i = 1; i <= 8; i += 1) {
    const tx = rover.x - rover.facing * i * 16, ty = getTerrainY(rover.terrain, tx) + 1;
    ctx.strokeStyle = `rgba(12,74,110,${Math.max(0.06, 0.56 - i * 0.06)})`; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(tx - 6, ty); ctx.lineTo(tx + 6, ty + 1); ctx.stroke();
  }
  ctx.translate(rover.x, rover.y - 16); ctx.rotate(slope);
  ctx.fillStyle = rG(ctx, 0, 17, 6, 36, [[0, 'rgba(2,6,15,0.72)'], [1, Z]]); ctx.beginPath(); ctx.ellipse(0, 17, 36, 7, 0, 0, Math.PI * 2); ctx.fill();
  poly(ctx, [[22 * rover.facing, -12], [165 * rover.facing, -38], [165 * rover.facing, 18]], lG(ctx, 22 * rover.facing, -12, 165 * rover.facing, -10, [[0, 'rgba(253,230,138,0.24)'], [1, 'rgba(253,230,138,0)']]));
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-22, 10); ctx.lineTo(-10, -2); ctx.lineTo(0, 10); ctx.moveTo(0, -2); ctx.lineTo(22, 10); ctx.stroke();
  ctx.fillStyle = lG(ctx, 0, -9, 0, 4, [[0, '#d97706'], [1, '#78350f']]); ctx.beginPath(); ctx.roundRect(-29, -9, 58, 13, 4); ctx.fill(); ctx.strokeStyle = 'rgba(254,240,138,0.5)'; ctx.lineWidth = 0.9; ctx.stroke();
  poly(ctx, [[-20, -9], [-16, -25], [10, -25], [22, -9]], lG(ctx, -20, -25, 22, -9, [[0, '#fffbeb'], [0.5, '#e2d8c5'], [1, '#64748b']]));
  const f = rover.facing > 0 ? 1 : -1;
  poly(ctx, [[f > 0 ? 4 : -14, -21], [f > 0 ? 15 : -4, -12], [f > 0 ? 4 : -14, -12]], '#0d9488');
  ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(f > 0 ? 5 : -13, -19.5); ctx.lineTo(f > 0 ? 12 : -6, -13.5); ctx.stroke();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-11, -25); ctx.lineTo(-15, -39); ctx.stroke();
  disc(ctx, -15, -40, 4 + Math.sin(time * 5) * 0.6, rover.beamTimer > 0 ? '#5eead4' : '#fbbf24');
  for (const wx of [-22, 0, 22]) { ctx.save(); ctx.translate(wx, 10); ctx.rotate(rover.wheelPhase); disc(ctx, 0, 0, 8.5, '#0f172a'); ctx.strokeStyle = '#d4a359'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.stroke(); ctx.restore(); }
  ctx.restore();
}

function drawBadge(ctx, cx, cy, text, fg, bg = OBS, border = BDR, minW = 0) {
  ctx.save(); ctx.font = '800 9.5px Consolas,"Cascadia Mono",monospace';
  const w = Math.max(minW, ctx.measureText(text).width + 13);
  drawChamferBox(ctx, cx - w * 0.5, cy - 8, w, 16, bg, fg, border, text); ctx.restore();
}
