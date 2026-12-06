// 星域主渲染器：坐标变换、先尾迹后天体排序、强避让雷达胶囊、三角定位锁与星区小地图
import { RING_SPECS, STAR_CENTER, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { predictRoute } from './flight.js';
import { PASS_CORRIDORS } from './hazards.js';
import { drawArrowGlyph, renderBackdrop, renderChartAndSun } from './render-backdrop.js';
import { renderBeltAndSqualls, renderWorldBodies } from './render-bodies.js';

export function worldToScreen(camera, wx, wy) {
  return { x: (wx - camera.x) * camera.zoom + VIEW_WIDTH * 0.5, y: (wy - camera.y) * camera.zoom + VIEW_HEIGHT * 0.5 };
}

export function screenToWorld(camera, sx, sy) {
  return { x: (sx - VIEW_WIDTH * 0.5) / camera.zoom + camera.x, y: (sy - VIEW_HEIGHT * 0.5) / camera.zoom + camera.y };
}

export function renderSpaceView(ctx, state) {
  const cam = state.camera || { x: STAR_CENTER.x, y: STAR_CENTER.y, zoom: 1.0, mode: 'follow' };
  ctx.save();
  renderBackdrop(ctx, state, cam);

  ctx.save();
  ctx.translate(VIEW_WIDTH * 0.5, VIEW_HEIGHT * 0.5);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  renderChartAndSun(ctx, state);
  renderBeltAndSqualls(ctx, state);
  renderWakeWorld(ctx, state);
  renderRoutesScanAndTriangulation(ctx, state, cam);
  renderWorldBodies(ctx, state);
  renderTriangulationReticles(ctx, state, cam);
  renderShipWorld(ctx, state);
  renderParticlesWorld(ctx, state);

  ctx.restore();

  renderScreenLabels(ctx, state, cam);
  if (state.mode === 'play' && cam.mode === 'follow') renderSectorMinimap(ctx, state);
  ctx.restore();
}

function renderWakeWorld(ctx, state) {
  const wake = state.ship.wake;
  if (wake.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < wake.length; i += 1) {
    const p0 = wake[i - 1];
    const p1 = wake[i];
    if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 85) continue;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = p1.slingshot ? `rgba(51, 214, 200, ${p1.life * 0.88})` : `rgba(251, 191, 36, ${p1.life * 0.82})`;
    ctx.lineWidth = 2.4 + p1.life * 6.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCircle(ctx, x, y, r, stroke, lw = 1.8, dash = null, fill = null) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) {
    if (dash) ctx.setLineDash(dash);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (dash) ctx.setLineDash([]);
  }
}

function renderRoutesScanAndTriangulation(ctx, state, cam) {
  const ship = state.ship;
  const sScale = cam.mode === 'sector' ? Math.max(1, 0.72 / cam.zoom) : 1;
  const targetId = state.hoveredSiteId || state.selectedSiteId || state.autopilotTargetId;
  const target = state.sites.find((s) => s.id === targetId && (s.scanned || !s.hiddenInFog));

  for (const leg of state.routeHistory || []) {
    ctx.beginPath();
    ctx.moveTo(leg.x1, leg.y1);
    ctx.lineTo(leg.x2, leg.y2);
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.30)';
    ctx.lineWidth = 2.0 * sScale;
    ctx.setLineDash([6, 8]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const b of state.bearings || []) {
    const a = Math.max(0, Math.min(1, b.life / 1.2));
    const len = Math.min(b.dist * 0.65, 290);
    const sx = ship.x + Math.cos(b.angle) * 54;
    const sy = ship.y + Math.sin(b.angle) * 54;
    const ex = ship.x + Math.cos(b.angle) * Math.max(84, len);
    const ey = ship.y + Math.sin(b.angle) * Math.max(84, len);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = b.hasMutation ? `rgba(51, 214, 200, ${a * 0.78})` : `rgba(253, 224, 71, ${a * 0.62})`;
    ctx.lineWidth = 2.2 * sScale;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    drawArrowGlyph(ctx, ex, ey, b.angle, b.hasMutation ? '#5eead4' : '#fde68a', 1.15 * sScale);
  }

  for (const tr of state.triangulations || []) {
    const alpha = Math.max(0.55, Math.min(1, tr.life / 4));
    ctx.strokeStyle = `rgba(51, 214, 200, ${alpha * 0.94})`;
    ctx.lineWidth = 3.2 * sScale;
    ctx.setLineDash([12, 7]);
    for (const ray of [tr.rayA, tr.rayB]) {
      const dx = ray.x2 - ray.x1;
      const dy = ray.y2 - ray.y1;
      const rLen = Math.max(1, Math.hypot(dx, dy));
      const ex = ray.x2 + (dx / rLen) * 240;
      const ey = ray.y2 + (dy / rLen) * 240;
      ctx.beginPath();
      ctx.moveTo(ray.x1, ray.y1);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(ray.x1, ray.y1, 7 * sScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.setLineDash([]);
  }

  if (state.mode !== 'title') {
    const preview = target ? predictRoute(state, target.x, target.y) : predictRoute(state, ship.x + 220, ship.y);
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, Math.min(540, preview.safeRadiusPx), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.18)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 10]);
    ctx.stroke();

    if (target) {
      const dx = target.x - ship.x;
      const dy = target.y - ship.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -(dy / len);
      const ny = dx / len;
      const sx = ship.x + (dx / len) * 46;
      const sy = ship.y + (dy / len) * 46;
      const mx = (sx + target.x) * 0.5 + nx * (preview.hasSlingshot ? 46 : 20);
      const my = (sy + target.y) * 0.5 + ny * (preview.hasSlingshot ? 46 : 20);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, target.x, target.y);
      ctx.strokeStyle = preview.hasSlingshot ? '#33d6c8' : preview.safeAfterArrival ? '#fbbf24' : '#ef4444';
      ctx.lineWidth = 3.4 * sScale;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  for (const w of state.scanWaves) {
    drawCircle(ctx, w.x, w.y, w.r, `rgba(51, 214, 200, ${Math.min(0.95, w.alpha * 1.15)})`, 4.0);
    drawCircle(ctx, w.x, w.y, Math.max(8, w.r - 18), `rgba(253, 230, 138, ${w.alpha * 0.52})`, 2.0);
  }
}

function renderTriangulationReticles(ctx, state, cam) {
  const sScale = cam.mode === 'sector' ? Math.max(1, 0.72 / cam.zoom) : 1;
  for (const tr of state.triangulations || []) {
    const alpha = Math.max(0.55, Math.min(1, tr.life / 4));
    const arm = 22 * sScale;
    ctx.save();
    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
    ctx.lineWidth = 2.8 * sScale;
    ctx.beginPath();
    ctx.moveTo(tr.x - arm, tr.y - arm);
    ctx.lineTo(tr.x + arm, tr.y + arm);
    ctx.moveTo(tr.x + arm, tr.y - arm);
    ctx.lineTo(tr.x - arm, tr.y + arm);
    ctx.stroke();
    ctx.restore();
  }
}

function renderShipWorld(ctx, state) {
  const ship = state.ship;
  ctx.save();
  if (state.mode !== 'title') {
    drawCircle(ctx, ship.x, ship.y, 34, 'rgba(253, 230, 138, 0.88)', 2.2, [6, 6], 'rgba(7, 16, 28, 0.72)');
  }
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.28, 1.28);

  if (ship.thrusting) {
    ctx.fillStyle = ship.inSlingshot ? '#5eead4' : state.throttleMode === 'overburn' ? '#f97316' : '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-32 - Math.random() * 10, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  const wideSail = state.throttleMode === 'thrift' || ship.inSlingshot ? 19 : 14.5;
  ctx.fillStyle = state.throttleMode === 'thrift' ? '#148f8a' : '#c87a2b';
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 0.9;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-4, s * wideSail);
    ctx.lineTo(6, s * 5);
    ctx.lineTo(-10, s * 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#f7f1e3';
  ctx.strokeStyle = '#132035';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(-10, -8.5);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-10, 8.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#33d6c8';
  ctx.beginPath();
  ctx.ellipse(4.5, 0, 5.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderParticlesWorld(ctx, state) {
  ctx.save();
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const e of state.echoes) {
    const a = Math.max(0, Math.min(1, e.life / 1.5));
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.strokeStyle = e.isMutation ? `rgba(51, 214, 200, ${a * 0.88})` : `rgba(253, 224, 71, ${a * 0.85})`;
    ctx.lineWidth = 3.0;
    ctx.stroke();
  }
  ctx.restore();
}

function renderScreenLabels(ctx, state, cam) {
  const placed = [];
  const avoidCircles = [];
  const sunSp = worldToScreen(cam, STAR_CENTER.x, STAR_CENTER.y);
  avoidCircles.push({ x: sunSp.x, y: sunSp.y, r: Math.max(36, 128 * cam.zoom) });
  for (const s of state.sites) {
    const sp = worldToScreen(cam, s.x, s.y);
    if (sp.x > -80 && sp.x < VIEW_WIDTH + 80 && sp.y > -80 && sp.y < VIEW_HEIGHT + 80) {
      avoidCircles.push({ x: sp.x, y: sp.y, r: Math.max(18, s.radius * cam.zoom + 6) });
    }
  }
  const shipSp = worldToScreen(cam, state.ship.x, state.ship.y);
  avoidCircles.push({ x: shipSp.x, y: shipSp.y, r: Math.max(24, 34 * cam.zoom) });
  if (state.mode === 'play' && cam.mode === 'follow') placed.push({ x: 10, y: 596, w: 196, h: 152 });
  if (state.mode === 'play') placed.push({ x: 1012, y: 56, w: 268, h: 660 });

  const inView = (sp) => sp.x > 40 && sp.x < VIEW_WIDTH - 270 && sp.y > 74 && sp.y < VIEW_HEIGHT - 56;
  const sunLabelSp = { x: sunSp.x, y: sunSp.y + 122 * cam.zoom };
  if (inView(sunLabelSp)) {
    drawPillTag(ctx, sunLabelSp.x, sunLabelSp.y, state.mutations.corona_skim ? 'HELIOS · CORONA SKIM +14/s' : 'HELIOS PRIME', 'rgba(11, 24, 41, 0.86)', state.mutations.corona_skim ? '#5eead4' : '#fde68a', placed, avoidCircles);
  }

  for (const pass of PASS_CORRIDORS) {
    const pSp = worldToScreen(cam, STAR_CENTER.x + Math.cos(pass.angle) * 688, STAR_CENTER.y + Math.sin(pass.angle) * 688 * 0.84);
    if (inView(pSp)) drawPillTag(ctx, pSp.x, pSp.y + (pass.id === 'PASS α' ? -36 : 30), `${pass.id} OPEN`, 'rgba(13, 62, 68, 0.90)', '#5eead4', placed, avoidCircles);
  }

  // R1/R2/R3 标尺置于正北偏西无行星空域 (-1.65 / -1.58 / -1.72 rad)
  const ringAngles = { 1: -1.65, 2: -1.58, 3: -1.72 };
  for (const ring of RING_SPECS) {
    const la = ringAngles[ring.id];
    const rp = worldToScreen(cam, STAR_CENTER.x + Math.cos(la) * ring.radius, STAR_CENTER.y + Math.sin(la) * ring.radius * 0.84);
    if (inView(rp)) drawPillTag(ctx, rp.x, rp.y, `R${ring.id} · ${ring.yieldMult.toFixed(1)}×`, 'rgba(11, 24, 41, 0.86)', ring.id === 3 ? '#fbbf24' : '#e2d4b7', placed, avoidCircles);
  }

  for (const sq of state.squalls) {
    const sp = worldToScreen(cam, sq.x, sq.y + sq.radius + 18);
    if (inView(sp)) {
      const conv = Boolean(state.mutations.ion_sail);
      drawPillTag(ctx, sp.x, sp.y, conv ? 'ION BOOST +80%' : 'ION SQUALL', 'rgba(11, 24, 41, 0.86)', conv ? '#5eead4' : '#f9a8d4', placed, avoidCircles);
    }
  }

  const ordered = [...state.sites].sort((a, b) => (b.triangulated ? 1 : 0) - (a.triangulated ? 1 : 0) + (b.slingshot ? 0.5 : 0) - (a.slingshot ? 0.5 : 0));
  for (const site of ordered) {
    const sp = worldToScreen(cam, site.x, site.y);
    if (!inView(sp)) continue;
    const radialOutY = site.y < STAR_CENTER.y || site.id === 'sundial-vault' ? -(site.radius * cam.zoom + 18) : site.radius * cam.zoom + 18;
    const inFog = !site.scanned && site.hiddenInFog;
    if (inFog) {
      drawPillTag(ctx, sp.x, sp.y + radialOutY, '??? [SCAN]', 'rgba(11, 24, 41, 0.88)', '#cbd5e1', placed, avoidCircles);
      continue;
    }
    const tag = site.triangulated && !site.surveyed
      ? `★ ${site.name}`
      : site.surveyed ? `${site.name} ✓` : site.isHome ? `${site.name} [BASE]` : site.slingshot ? `${site.name} (-55%)` : site.name;
    const bg = site.triangulated ? 'rgba(13, 72, 76, 0.94)' : site.surveyed ? 'rgba(15, 118, 110, 0.90)' : 'rgba(11, 24, 41, 0.88)';
    drawPillTag(ctx, sp.x, sp.y + radialOutY, tag, bg, site.triangulated ? '#5eead4' : site.surveyed ? '#ecfeff' : '#f7f1e3', placed, avoidCircles);
  }

  const targetId = state.hoveredSiteId || state.selectedSiteId || state.autopilotTargetId;
  const target = state.sites.find((s) => s.id === targetId && (s.scanned || !s.hiddenInFog));
  if (state.mode !== 'title' && target) {
    const preview = predictRoute(state, target.x, target.y);
    const dx = target.x - state.ship.x;
    const dy = target.y - state.ship.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const curveShift = preview.hasSlingshot ? 24 : 10;
    const midWx = (state.ship.x + target.x) * 0.5 - (dy / len) * curveShift;
    const midWy = (state.ship.y + target.y) * 0.5 + (dx / len) * curveShift;
    const mp = worldToScreen(cam, midWx, midWy);
    if (inView(mp)) {
      const label = preview.hasSlingshot ? `${preview.estimatedFuel} FUEL · -55% SLINGSHOT` : `${preview.estimatedFuel} FUEL · ${preview.travelDays}D`;
      drawPillTag(ctx, mp.x, mp.y, label, preview.hasSlingshot ? '#0f766e' : preview.safeAfterArrival ? '#132035' : '#7f1d1d', '#f7f1e3', placed, avoidCircles);
    }
  }

  if (cam.mode !== 'sector') {
    for (const c of state.callouts) {
      const cp = worldToScreen(cam, c.x, c.y);
      if (!inView(cp)) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life / 0.6));
      drawPillTag(ctx, cp.x, cp.y, c.text, 'rgba(11, 24, 41, 0.94)', c.color, placed, avoidCircles);
      ctx.restore();
    }
  }
}

function renderSectorMinimap(ctx, state) {
  const mw = 186;
  const mh = 138;
  const mx = 14;
  const my = 602;
  const sx = mw / WORLD_WIDTH;
  const sy = mh / WORLD_HEIGHT;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 18, 32, 0.88)';
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.54)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 8);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx + 2, my + 2, mw - 4, mh - 4, 6);
  ctx.clip();

  for (const r of RING_SPECS) {
    ctx.beginPath();
    ctx.ellipse(mx + STAR_CENTER.x * sx, my + STAR_CENTER.y * sy, r.radius * sx, r.radius * 0.84 * sy, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212, 195, 163, 0.25)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(mx + STAR_CENTER.x * sx, my + STAR_CENTER.y * sy, 4.2, 0, Math.PI * 2);
  ctx.fill();
  for (const ast of state.asteroids || []) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.fillRect(mx + ast.x * sx, my + ast.y * sy, 1.4, 1.4);
  }
  for (const s of state.sites) {
    ctx.fillStyle = s.surveyed ? '#33d6c8' : s.scanned ? '#fde68a' : 'rgba(148, 163, 184, 0.45)';
    ctx.beginPath();
    ctx.arc(mx + s.x * sx, my + s.y * sy, s.slingshot || s.triangulated ? 3 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  const cam = state.camera;
  const vw = (VIEW_WIDTH / cam.zoom) * sx;
  const vh = (VIEW_HEIGHT / cam.zoom) * sy;
  ctx.strokeStyle = 'rgba(51, 214, 200, 0.78)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(mx + cam.x * sx - vw * 0.5, my + cam.y * sy - vh * 0.5, vw, vh);
  ctx.fillStyle = '#f7f1e3';
  ctx.beginPath();
  ctx.arc(mx + state.ship.x * sx, my + state.ship.y * sy, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#fde68a';
  ctx.font = '800 8.5px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('ATLAS [V]', mx + 8, my + 6);
  ctx.restore();
}

function collisionPenalty(rx, ry, w, h, placed, avoidCircles) {
  let score = 0;
  for (const b of placed) {
    if (rx < b.x + b.w + 4 && rx + w + 4 > b.x && ry < b.y + b.h + 4 && ry + h + 4 > b.y) score += 60;
  }
  for (const c of avoidCircles) {
    const cx = Math.max(rx, Math.min(c.x, rx + w));
    const cy = Math.max(ry, Math.min(c.y, ry + h));
    if (Math.hypot(c.x - cx, c.y - cy) < c.r) score += 90;
  }
  return score;
}

function drawPillTag(ctx, x, y, text, bg, fg, placed, avoidCircles) {
  ctx.save();
  ctx.font = '800 10px "Segoe UI", sans-serif';
  const w = ctx.measureText(text).width + 12;
  const h = 16;
  const offsets = [
    [0, 0], [0, -24], [0, 24], [-74, 0], [74, 0], [-72, -26], [72, -26], [-72, 26], [72, 26],
    [0, -48], [0, 48], [-108, -16], [108, -16], [-108, 28], [108, 28], [0, -72], [0, 72],
    [-128, -42], [128, -42], [-128, 46], [128, 46],
  ];

  let bestX = Math.max(12, Math.min(1004 - w, x - w / 2));
  let bestY = Math.max(72, Math.min(734, y - h / 2));
  let bestScore = Infinity;

  for (const [ox, oy] of offsets) {
    const cx = Math.max(12, Math.min(1004 - w, x + ox - w / 2));
    const cy = Math.max(72, Math.min(734, y + oy - h / 2));
    const sc = collisionPenalty(cx, cy, w, h, placed, avoidCircles);
    if (sc < bestScore) {
      bestScore = sc;
      bestX = cx;
      bestY = cy;
      if (sc === 0) break;
    }
  }
  placed.push({ x: bestX, y: bestY, w, h });

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(bestX, bestY, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 195, 163, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bestX + w / 2, bestY + h / 2 + 0.5);
  ctx.restore();
}
