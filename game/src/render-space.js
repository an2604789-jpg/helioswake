// 星域主渲染器：坐标变换、体积辉光尾迹、无黑边分面金属舰体与切角星盘铭牌
import { RING_SPECS, STAR_CENTER, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { predictRoute } from './flight.js';
import { PASS_CORRIDORS } from './hazards.js';
import { BDR, OBS, Z, disc, drawChamferBox, lG, poly, ring } from './materials.js';
import { drawArrowGlyph, renderBackdrop, renderChartAndSun } from './render-backdrop.js';
import { renderBeltAndSqualls, renderWorldBodies } from './render-bodies.js';

export const worldToScreen = (c, wx, wy) => ({ x: (wx - c.x) * c.zoom + VIEW_WIDTH * 0.5, y: (wy - c.y) * c.zoom + VIEW_HEIGHT * 0.5 });
export const screenToWorld = (c, sx, sy) => ({ x: (sx - VIEW_WIDTH * 0.5) / c.zoom + c.x, y: (sy - VIEW_HEIGHT * 0.5) / c.zoom + c.y });

export function renderSpaceView(ctx, state) {
  const cam = state.camera || { x: STAR_CENTER.x, y: STAR_CENTER.y, zoom: 1, mode: 'follow' };
  ctx.save();
  renderBackdrop(ctx, state, cam);
  ctx.save(); ctx.translate(VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  renderChartAndSun(ctx, state);
  renderBeltAndSqualls(ctx, state);
  renderWakeWorld(ctx, state);
  renderRoutesAndScans(ctx, state, cam);
  renderWorldBodies(ctx, state);
  for (const tr of state.triangulations || []) {
    const arm = 22 * (cam.mode === 'sector' || cam.zoom < 0.6 ? Math.max(1, 0.72 / cam.zoom) : 1);
    ctx.strokeStyle = `rgba(253,224,71,${Math.max(0.55, Math.min(1, tr.life / 4))})`; ctx.lineWidth = 2.4; ctx.beginPath();
    ctx.moveTo(tr.x - arm, tr.y - arm); ctx.lineTo(tr.x + arm, tr.y + arm); ctx.moveTo(tr.x + arm, tr.y - arm); ctx.lineTo(tr.x - arm, tr.y + arm); ctx.stroke();
  }
  renderShipWorld(ctx, state, cam);
  renderParticlesWorld(ctx, state);
  ctx.restore();
  renderScreenLabels(ctx, state, cam);
  if (state.mode === 'play' && cam.mode === 'follow' && !state.codexOpen) renderSectorMinimap(ctx, state);
  ctx.restore();
}

function renderWakeWorld(ctx, state) {
  const wake = state.ship.wake; if (wake.length < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i < wake.length; i += 1) {
    const p0 = wake[i - 1], p1 = wake[i], t = p1.life;
    if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 85) continue;
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = `rgba(${p1.slingshot ? '45,212,191' : '245,158,11'},${t * 0.27})`; ctx.lineWidth = 3 + t * 9; ctx.stroke();
    ctx.strokeStyle = `rgba(${p1.slingshot ? '204,251,241' : '254,243,199'},${t * 0.77})`; ctx.lineWidth = 0.8 + t * 2.1; ctx.stroke();
  }
  ctx.restore();
}

function renderRoutesAndScans(ctx, state, cam) {
  const ship = state.ship, sSc = cam.mode === 'sector' || cam.zoom < 0.6 ? Math.max(1, 0.72 / cam.zoom) : 1;
  const target = state.sites.find((s) => s.id === (state.hoveredSiteId || state.selectedSiteId || state.autopilotTargetId) && (s.scanned || !s.hiddenInFog));
  ctx.strokeStyle = 'rgba(212,163,89,0.26)'; ctx.lineWidth = 1.6 * sSc; ctx.setLineDash([6, 8]);
  for (const leg of state.routeHistory || []) { ctx.beginPath(); ctx.moveTo(leg.x1, leg.y1); ctx.lineTo(leg.x2, leg.y2); ctx.stroke(); }
  ctx.setLineDash([]);

  for (const b of state.bearings || []) {
    const a = Math.max(0, Math.min(1, b.life / 1.2)), len = Math.max(88, Math.min(b.dist * 0.65, 280));
    const ex = ship.x + Math.cos(b.angle) * len, ey = ship.y + Math.sin(b.angle) * len;
    ctx.beginPath(); ctx.moveTo(ship.x + Math.cos(b.angle) * 56, ship.y + Math.sin(b.angle) * 56); ctx.lineTo(ex, ey);
    ctx.strokeStyle = `rgba(${b.hasMutation ? '45,212,191' : '253,224,71'},${a * 0.7})`;
    ctx.lineWidth = 1.8 * sSc; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
    drawArrowGlyph(ctx, ex, ey, b.angle, b.hasMutation ? '#5eead4' : '#fde68a', 1.1 * sSc);
  }
  for (const tr of state.triangulations || []) {
    ctx.strokeStyle = `rgba(45,212,191,${Math.max(0.55, Math.min(1, tr.life / 4)) * 0.92})`; ctx.lineWidth = 2.8 * sSc; ctx.setLineDash([12, 7]);
    for (const ray of [tr.rayA, tr.rayB]) {
      const dx = ray.x2 - ray.x1, dy = ray.y2 - ray.y1, rL = Math.max(1, Math.hypot(dx, dy));
      ctx.beginPath(); ctx.moveTo(ray.x1, ray.y1); ctx.lineTo(ray.x2 + (dx / rL) * 240, ray.y2 + (dy / rL) * 240); ctx.stroke();
      disc(ctx, ray.x1, ray.y1, 5.5 * sSc, '#fde68a');
    }
    ctx.setLineDash([]);
  }
  if (state.mode !== 'title') {
    const pv = target ? predictRoute(state, target.x, target.y) : predictRoute(state, ship.x + 220, ship.y);
    ring(ctx, ship.x, ship.y, Math.min(540, pv.safeRadiusPx), 'rgba(45,212,191,0.14)', 1.3, [6, 10]);
    if (target) {
      const dx = target.x - ship.x, dy = target.y - ship.y, len = Math.max(1, Math.hypot(dx, dy)), sx = ship.x + (dx / len) * 48, sy = ship.y + (dy / len) * 48, cs = pv.hasSlingshot ? 48 : 22;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + target.x) * 0.5 - (dy / len) * cs, (sy + target.y) * 0.5 + (dx / len) * cs, target.x, target.y);
      ctx.strokeStyle = pv.hasSlingshot ? '#2dd4bf' : pv.safeAfterArrival ? '#fbbf24' : '#fb7185'; ctx.lineWidth = 2.8 * sSc; ctx.setLineDash([11, 8]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const w of state.scanWaves) { ring(ctx, w.x, w.y, w.r, `rgba(45,212,191,${Math.min(0.9, w.alpha * 1.1)})`, 3); ring(ctx, w.x, w.y, Math.max(8, w.r - 16), `rgba(253,230,138,${w.alpha * 0.45})`, 1.4); }
  ctx.restore();
}

function renderShipWorld(ctx, state, cam) {
  const ship = state.ship, zb = cam.mode === 'sector' || cam.zoom < 0.62 ? Math.min(1.85, 0.85 / Math.max(0.35, cam.zoom)) : 1;
  const topLit = Math.sin(Math.atan2(STAR_CENTER.y - ship.y, STAR_CENTER.x - ship.x) - ship.angle) < 0;
  ctx.save();
  if (state.mode !== 'title') ring(ctx, ship.x, ship.y, 34 * zb, 'rgba(212,163,89,0.34)', 1.2, [4, 7]);
  ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle); ctx.scale(1.38 * zb, 1.38 * zb);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (state.mutations.corona_skim) {
    for (const [arc, col, lw] of [[1.02, 'rgba(253,224,138,0.58)', 2.6], [0.82, 'rgba(255,255,255,0.72)', 0.9]]) { ctx.beginPath(); ctx.arc(4, 0, 22, -arc, arc); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); }
  }
  if (state.mutations.belt_deflector) { ctx.beginPath(); ctx.arc(4, 0, 25.5, -0.78, 0.78); ctx.strokeStyle = 'rgba(56,189,248,0.62)'; ctx.lineWidth = 1.6; ctx.stroke(); }
  if (ship.thrusting) {
    const fl = 28 + Math.sin(state.time * 42) * 5, mid = ship.inSlingshot ? 'rgba(94,234,212,0.92)' : state.throttleMode === 'overburn' ? 'rgba(249,115,22,0.92)' : 'rgba(251,191,36,0.92)';
    for (const py of [-4.2, 4.2]) {
      poly(ctx, [[-11, py - 3.6], [-fl - 10, py], [-11, py + 3.6]], lG(ctx, -12, py, -fl - 10, py, [[0, '#fff'], [0.32, mid], [1, Z]]));
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-15, py, 4.5, 1.2, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  const wSail = state.throttleMode === 'thrift' || ship.inSlingshot || state.mutations.ion_sail ? 25 : 15, ion = state.mutations.ion_sail;
  for (const s of [-1, 1]) {
    ctx.fillStyle = lG(ctx, -12, s * 4, 5, s * wSail, ion ? [[0, 'rgba(13,148,136,0.72)'], [0.55, 'rgba(94,234,212,0.82)'], [1, 'rgba(186,230,253,0.58)']] : [[0, 'rgba(146,64,14,0.75)'], [0.55, 'rgba(253,224,138,0.86)'], [1, 'rgba(254,249,195,0.52)']]);
    ctx.beginPath(); ctx.moveTo(8, s * 5.5); ctx.quadraticCurveTo(3, s * wSail * 0.62, -2, s * wSail); ctx.quadraticCurveTo(-8, s * wSail * 0.52, -12, s * 4.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(212,163,89,0.85)'; ctx.lineWidth = 0.95; ctx.beginPath(); ctx.moveTo(8, s * 5.5); ctx.lineTo(-2, s * wSail); ctx.moveTo(2, s * 5); ctx.lineTo(-6, s * wSail * 0.65); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(4, s * wSail * 0.4); ctx.lineTo(-9, s * wSail * 0.36); ctx.moveTo(1, s * wSail * 0.72); ctx.lineTo(-6, s * wSail * 0.68); ctx.stroke();
  }
  ctx.fillStyle = lG(ctx, -14, -7, -6, 7, [[0, '#64748b'], [0.5, '#1e293b'], [1, '#0f172a']]); ctx.fillRect(-13.5, -6.8, 7.5, 13.6);
  const litH = lG(ctx, 22, -6, -14, -6, [[0, '#fffbeb'], [0.45, '#e2d8c5'], [1, '#94a3b8']]), shdH = lG(ctx, 22, 6, -14, 6, [[0, '#94a3b8'], [0.55, '#475569'], [1, '#1e293b']]);
  poly(ctx, [[22.5, 0], [4, -6.5], [-12, -7.8], [-14.5, 0]], topLit ? litH : shdH);
  poly(ctx, [[22.5, 0], [4, 6.5], [-12, 7.8], [-14.5, 0]], topLit ? shdH : litH);
  ctx.strokeStyle = '#d4a359'; ctx.lineWidth = 1.05; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(26, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(15,23,42,0.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(0, 6); ctx.moveTo(-6, -7); ctx.lineTo(-7, 7); ctx.stroke();
  ctx.fillStyle = lG(ctx, 2, -2.5, 11, 2.5, [[0, '#a5f3fc'], [0.45, '#0d9488'], [1, '#082f49']]); ctx.beginPath(); ctx.ellipse(6.5, 0, 5.4, 2.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(7.8, -0.8, 2.4, 0.65, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fb7185'; ctx.fillRect(-10, -7.8, 2, 1.4); ctx.fillStyle = '#5eead4'; ctx.fillRect(-10, 6.4, 2, 1.4);
  ctx.restore();
}

function renderParticlesWorld(ctx, state) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of state.particles) { ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife)); disc(ctx, p.x, p.y, p.r, p.color); }
  ctx.globalAlpha = 1;
  for (const e of state.echoes) ring(ctx, e.x, e.y, e.r, `rgba(${e.isMutation ? '45,212,191' : '253,224,71'},${Math.max(0, Math.min(1, e.life / 1.5)) * 0.84})`, 2.4);
  ctx.restore();
}

function renderScreenLabels(ctx, state, cam) {
  const placed = [{ x: 0, y: 0, w: VIEW_WIDTH, h: 66 }], avoid = [], sunSp = worldToScreen(cam, STAR_CENTER.x, STAR_CENTER.y);
  avoid.push({ x: sunSp.x, y: sunSp.y, r: Math.max(36, 128 * cam.zoom) });
  for (const s of state.sites) { const sp = worldToScreen(cam, s.x, s.y); if (sp.x > -80 && sp.x < VIEW_WIDTH + 80 && sp.y > -80 && sp.y < VIEW_HEIGHT + 80) avoid.push({ x: sp.x, y: sp.y, r: Math.max(20, s.radius * cam.zoom + (s.kind === 'ringed' ? 28 * cam.zoom : 14)) }); }
  const shipSp = worldToScreen(cam, state.ship.x, state.ship.y); avoid.push({ x: shipSp.x, y: shipSp.y, r: Math.max(36, 54 * cam.zoom) });
  if (state.mode === 'play' && cam.mode === 'follow' && !state.codexOpen) placed.push({ x: 8, y: 638, w: 204, h: 158 });
  if (state.mode === 'play' && !state.logCollapsed && !state.codexOpen) placed.push({ x: 1036, y: 56, w: 244, h: 520 });

  const rightBound = state.codexOpen ? 672 : state.logCollapsed ? VIEW_WIDTH - 24 : VIEW_WIDTH - 234, inView = (sp) => sp.x > 36 && sp.x < rightBound && sp.y > 74 && sp.y < VIEW_HEIGHT - 30, isSector = cam.mode === 'sector';
  const tag = (x, y, t, bg, fg) => drawPillTag(ctx, x, y, t, bg, fg, placed, avoid, rightBound - 12);
  if (inView({ x: sunSp.x, y: sunSp.y + 122 * cam.zoom })) tag(sunSp.x, sunSp.y + 122 * cam.zoom, state.day >= 18 ? 'HELIOS ECLIPSE' : state.mutations.corona_skim ? 'HELIOS · +14/s' : 'HELIOS PRIME', OBS, '#fde68a');
  for (const pass of PASS_CORRIDORS) { const p = worldToScreen(cam, STAR_CENTER.x + Math.cos(pass.angle) * 688, STAR_CENTER.y + Math.sin(pass.angle) * 688 * 0.84); if (inView(p)) tag(p.x, p.y + (pass.id === 'PASS α' ? -34 : 28), pass.id, 'rgba(9,44,52,0.88)', '#5eead4'); }
  if (!isSector && !state.codexOpen) {
    const rAng = { 1: -1.65, 2: -1.58, 3: -1.72 };
    for (const r of RING_SPECS) { const rp = worldToScreen(cam, STAR_CENTER.x + Math.cos(rAng[r.id]) * r.radius, STAR_CENTER.y + Math.sin(rAng[r.id]) * r.radius * 0.84); if (inView(rp)) tag(rp.x, rp.y, `R${r.id} · ${r.yieldMult.toFixed(1)}×`, OBS, r.id === 3 ? '#fbbf24' : '#d4a359'); }
    for (const sq of state.squalls) { const sp = worldToScreen(cam, sq.x, sq.y + sq.radius + 18); if (inView(sp)) { const c = Boolean(state.mutations.ion_sail); tag(sp.x, sp.y, c ? 'ION OVERDRIVE' : 'ION SQUALL', OBS, c ? '#5eead4' : '#f9a8d4'); } }
  }
  const keyIds = new Set(['solaris-relay', 'khora-iv', 'aether-giant', 'sundial-vault', 'solar-reliquary', 'zenith-beacon', 'corona-archive']);
  for (const s of [...state.sites].sort((a, b) => (b.triangulated ? 1 : 0) - (a.triangulated ? 1 : 0) + (b.slingshot ? 0.5 : 0) - (a.slingshot ? 0.5 : 0))) {
    const sp = worldToScreen(cam, s.x, s.y); if (!inView(sp)) continue;
    const isT = state.selectedSiteId === s.id || state.hoveredSiteId === s.id || state.dockedSiteId === s.id;
    if ((isSector || state.codexOpen) && !s.triangulated && !isT && !keyIds.has(s.id)) continue;
    const oy = s.id === 'sundial-vault' ? s.radius * cam.zoom + 24 : s.y < STAR_CENTER.y ? -(s.radius * cam.zoom + 24) : s.radius * cam.zoom + 22;
    if (!s.scanned && s.hiddenInFog) { if (!isSector) tag(sp.x, sp.y + oy, '??? [SCAN]', OBS, '#9eb0c7'); continue; }
    const txt = s.triangulated && !s.surveyed ? `★ ${s.name}` : s.surveyed ? `${s.name} ✓` : s.isHome ? `${s.name} [BASE]` : s.slingshot ? `${s.name} (-55%)` : s.name;
    tag(sp.x, sp.y + oy, txt, s.triangulated ? 'rgba(9,48,54,0.90)' : OBS, s.triangulated ? '#5eead4' : s.surveyed ? '#99f6e4' : '#f3ebd8');
  }
  const targ = state.sites.find((s) => s.id === (state.hoveredSiteId || state.selectedSiteId || state.autopilotTargetId) && (s.scanned || !s.hiddenInFog));
  if (state.mode !== 'title' && targ) {
    const pv = predictRoute(state, targ.x, targ.y), dx = targ.x - state.ship.x, dy = targ.y - state.ship.y, len = Math.max(1, Math.hypot(dx, dy)), cs = pv.hasSlingshot ? 36 : 14;
    const mp = worldToScreen(cam, (state.ship.x + targ.x) * 0.5 - (dy / len) * cs, (state.ship.y + targ.y) * 0.5 + (dx / len) * cs);
    if (inView(mp)) tag(mp.x, mp.y, pv.hasSlingshot ? `${pv.estimatedFuel} FUEL · -55%` : `${pv.estimatedFuel} FUEL · ${pv.travelDays}D`, pv.hasSlingshot ? 'rgba(13,86,82,0.92)' : OBS, '#f3ebd8');
  }
}

function renderSectorMinimap(ctx, state) {
  const mw = 186, mh = 138, mx = 14, my = 648, sx = mw / WORLD_WIDTH, sy = mh / WORLD_HEIGHT;
  ctx.save(); ctx.fillStyle = lG(ctx, mx, my, mx, my + mh, [[0, 'rgba(10,20,38,0.90)'], [1, 'rgba(5,11,22,0.92)']]);
  ctx.strokeStyle = 'rgba(212,163,89,0.52)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 6); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(mx + 2, my + 2, mw - 4, mh - 4, 4); ctx.clip();
  for (const r of RING_SPECS) { ctx.beginPath(); ctx.ellipse(mx + STAR_CENTER.x * sx, my + STAR_CENTER.y * sy, r.radius * sx, r.radius * 0.84 * sy, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(212,195,163,0.24)'; ctx.lineWidth = 0.9; ctx.stroke(); }
  disc(ctx, mx + STAR_CENTER.x * sx, my + STAR_CENTER.y * sy, 4, '#fbbf24');
  for (const a of state.asteroids || []) { ctx.fillStyle = 'rgba(148,163,184,0.45)'; ctx.fillRect(mx + a.x * sx, my + a.y * sy, 1.3, 1.3); }
  for (const s of state.sites) disc(ctx, mx + s.x * sx, my + s.y * sy, s.slingshot || s.triangulated ? 2.8 : 2, s.surveyed ? '#2dd4bf' : s.scanned ? '#fde68a' : 'rgba(148,163,184,0.42)');
  const cam = state.camera, vw = (VIEW_WIDTH / cam.zoom) * sx, vh = (VIEW_HEIGHT / cam.zoom) * sy;
  ctx.strokeStyle = 'rgba(45,212,191,0.78)'; ctx.lineWidth = 1.1; ctx.strokeRect(mx + cam.x * sx - vw * 0.5, my + cam.y * sy - vh * 0.5, vw, vh);
  disc(ctx, mx + state.ship.x * sx, my + state.ship.y * sy, 2.6, '#f3ebd8'); ctx.restore();
  ctx.fillStyle = '#fde68a'; ctx.font = '800 8.5px Consolas,"Cascadia Mono",monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('ATLAS [V]', mx + 8, my + 6); ctx.restore();
}

function drawPillTag(ctx, x, y, text, bg, fg, placed, avoidCircles, maxX = 1044) {
  ctx.save(); ctx.font = '800 9.5px Consolas,"Cascadia Mono","Segoe UI",monospace';
  const w = ctx.measureText(text).width + 12, h = 16;
  const offs = [[0, 0], [0, -24], [0, 24], [-74, 0], [74, 0], [-72, -26], [72, -26], [-72, 26], [72, 26], [0, 44], [0, -44], [-115, 22], [115, 22], [-115, -22], [115, -22], [0, 72], [0, -72], [-80, 56], [80, 56], [150, -32], [-150, 32]];
  let bx = Math.max(12, Math.min(maxX - w, x - w / 2)), by = Math.max(74, Math.min(762, y - h / 2)), bScore = Infinity;
  for (const [ox, oy] of offs) {
    const cx = Math.max(12, Math.min(maxX - w, x + ox - w / 2)), cy = Math.max(74, Math.min(762, y + oy - h / 2));
    let sc = 0;
    for (const b of placed) if (cx < b.x + b.w + 6 && cx + w + 6 > b.x && cy < b.y + b.h + 6 && cy + h + 6 > b.y) sc += 1200;
    for (const c of avoidCircles) if (Math.hypot(c.x - Math.max(cx, Math.min(c.x, cx + w)), c.y - Math.max(cy, Math.min(c.y, cy + h))) < c.r) sc += 90;
    if (sc < bScore) { bScore = sc; bx = cx; by = cy; if (sc === 0) break; }
  }
  placed.push({ x: bx, y: by, w, h });
  drawChamferBox(ctx, bx, by, w, h, bg, fg, BDR, text, true); ctx.restore();
}
