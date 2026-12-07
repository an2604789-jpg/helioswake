// 星域主渲染器：坐标变换、先尾迹后天体、变异实体船体造型、三角定位交叉线与星图胶囊避让
import { RING_SPECS, STAR_CENTER, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { predictRoute } from './flight.js';
import { PASS_CORRIDORS } from './hazards.js';
import { renderBackdrop, renderChartAndSun, drawArrowGlyph } from './render-backdrop.js';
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
  renderShipWorld(ctx, state, cam);
  renderParticlesWorld(ctx, state);

  ctx.restore();
  renderScreenLabels(ctx, state, cam);
  if (state.mode === 'play' && cam.mode === 'follow' && !state.codexOpen) renderSectorMinimap(ctx, state);
  ctx.restore();
}

function renderWakeWorld(ctx, state) {
  const wake = state.ship.wake;
  if (wake.length < 2) return;
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 1; i < wake.length; i += 1) {
    const p0 = wake[i - 1], p1 = wake[i];
    if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 85) continue;
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = p1.slingshot ? `rgba(45, 212, 191, ${p1.life * 0.88})` : `rgba(251, 191, 36, ${p1.life * 0.82})`;
    ctx.lineWidth = 2.6 + p1.life * 7.2; ctx.stroke();
  }
  ctx.restore();
}

function drawCircle(ctx, x, y, r, stroke, lw = 1.8, dash = null, fill = null) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { if (dash) ctx.setLineDash(dash); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); if (dash) ctx.setLineDash([]); }
}

function renderRoutesScanAndTriangulation(ctx, state, cam) {
  const ship = state.ship;
  const sScale = cam.mode === 'sector' || cam.zoom < 0.6 ? Math.max(1, 0.72 / cam.zoom) : 1;
  const targetId = state.hoveredSiteId || state.selectedSiteId || state.autopilotTargetId;
  const target = state.sites.find((s) => s.id === targetId && (s.scanned || !s.hiddenInFog));

  ctx.strokeStyle = 'rgba(212, 163, 89, 0.28)'; ctx.lineWidth = 1.8 * sScale; ctx.setLineDash([6, 8]);
  for (const leg of state.routeHistory || []) { ctx.beginPath(); ctx.moveTo(leg.x1, leg.y1); ctx.lineTo(leg.x2, leg.y2); ctx.stroke(); }
  ctx.setLineDash([]);

  for (const b of state.bearings || []) {
    const a = Math.max(0, Math.min(1, b.life / 1.2));
    const len = Math.max(88, Math.min(b.dist * 0.65, 280));
    const sx = ship.x + Math.cos(b.angle) * 56, sy = ship.y + Math.sin(b.angle) * 56;
    const ex = ship.x + Math.cos(b.angle) * len, ey = ship.y + Math.sin(b.angle) * len;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey);
    ctx.strokeStyle = b.hasMutation ? `rgba(45, 212, 191, ${a * 0.78})` : `rgba(253, 224, 71, ${a * 0.62})`;
    ctx.lineWidth = 2.0 * sScale; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
    drawArrowGlyph(ctx, ex, ey, b.angle, b.hasMutation ? '#5eead4' : '#fde68a', 1.15 * sScale);
  }

  for (const tr of state.triangulations || []) {
    const alpha = Math.max(0.55, Math.min(1, tr.life / 4));
    ctx.strokeStyle = `rgba(45, 212, 191, ${alpha * 0.94})`; ctx.lineWidth = 3.0 * sScale; ctx.setLineDash([12, 7]);
    for (const ray of [tr.rayA, tr.rayB]) {
      const dx = ray.x2 - ray.x1, dy = ray.y2 - ray.y1, rLen = Math.max(1, Math.hypot(dx, dy));
      ctx.beginPath(); ctx.moveTo(ray.x1, ray.y1); ctx.lineTo(ray.x2 + (dx / rLen) * 240, ray.y2 + (dy / rLen) * 240); ctx.stroke();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(ray.x1, ray.y1, 6.5 * sScale, 0, Math.PI * 2); ctx.fill();
    }
    ctx.setLineDash([]);
  }

  if (state.mode !== 'title') {
    const preview = target ? predictRoute(state, target.x, target.y) : predictRoute(state, ship.x + 220, ship.y);
    drawCircle(ctx, ship.x, ship.y, Math.min(540, preview.safeRadiusPx), 'rgba(45, 212, 191, 0.16)', 1.5, [6, 10]);
    if (target) {
      const dx = target.x - ship.x, dy = target.y - ship.y, len = Math.max(1, Math.hypot(dx, dy));
      const sx = ship.x + (dx / len) * 48, sy = ship.y + (dy / len) * 48;
      const mx = (sx + target.x) * 0.5 - (dy / len) * (preview.hasSlingshot ? 48 : 22);
      const my = (sy + target.y) * 0.5 + (dx / len) * (preview.hasSlingshot ? 48 : 22);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, target.x, target.y);
      ctx.strokeStyle = preview.hasSlingshot ? '#2dd4bf' : preview.safeAfterArrival ? '#fbbf24' : '#fb7185';
      ctx.lineWidth = 3.2 * sScale; ctx.setLineDash([12, 8]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  for (const w of state.scanWaves) {
    drawCircle(ctx, w.x, w.y, w.r, `rgba(45, 212, 191, ${Math.min(0.95, w.alpha * 1.15)})`, 3.8);
    drawCircle(ctx, w.x, w.y, Math.max(8, w.r - 18), `rgba(253, 230, 138, ${w.alpha * 0.52})`, 1.8);
  }
}

function renderTriangulationReticles(ctx, state, cam) {
  const sScale = cam.mode === 'sector' || cam.zoom < 0.6 ? Math.max(1, 0.72 / cam.zoom) : 1;
  for (const tr of state.triangulations || []) {
    const alpha = Math.max(0.55, Math.min(1, tr.life / 4)), arm = 22 * sScale;
    ctx.save(); ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`; ctx.lineWidth = 2.8 * sScale; ctx.beginPath();
    ctx.moveTo(tr.x - arm, tr.y - arm); ctx.lineTo(tr.x + arm, tr.y + arm);
    ctx.moveTo(tr.x + arm, tr.y - arm); ctx.lineTo(tr.x - arm, tr.y + arm); ctx.stroke(); ctx.restore();
  }
}

/** 绘制带可见变异模组的高精度探索舰剪影（太阳翼、日冕护盾弧、陨石偏导与远景自适应放大） */
function renderShipWorld(ctx, state, cam) {
  const ship = state.ship;
  const zoomBoost = cam.mode === 'sector' || cam.zoom < 0.62 ? Math.min(1.85, 0.85 / Math.max(0.35, cam.zoom)) : 1.0;
  ctx.save();
  if (state.mode !== 'title') drawCircle(ctx, ship.x, ship.y, 34 * zoomBoost, 'rgba(212, 163, 89, 0.42)', 1.4, [5, 6]);
  ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle); ctx.scale(1.38 * zoomBoost, 1.38 * zoomBoost);

  if (state.mutations.corona_skim) {
    ctx.beginPath(); ctx.arc(4, 0, 22, -1.05, 1.05); ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)'; ctx.lineWidth = 2.2; ctx.stroke();
  }
  if (state.mutations.belt_deflector) {
    ctx.beginPath(); ctx.arc(4, 0, 25, -0.75, 0.75); ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (ship.thrusting) {
    for (const py of [-4.5, 4.5]) {
      ctx.fillStyle = ship.inSlingshot ? '#5eead4' : state.throttleMode === 'overburn' ? '#f97316' : '#fbbf24';
      ctx.beginPath(); ctx.moveTo(-12, py - 2.6); ctx.lineTo(-28 - Math.random() * 10, py); ctx.lineTo(-12, py + 2.6); ctx.closePath(); ctx.fill();
    }
  }

  const wideSail = state.throttleMode === 'thrift' || ship.inSlingshot || state.mutations.ion_sail ? 24 : 15;
  const sailGrad = ctx.createLinearGradient(-10, -wideSail, 4, wideSail);
  sailGrad.addColorStop(0, state.mutations.ion_sail ? 'rgba(45, 212, 191, 0.85)' : 'rgba(217, 119, 6, 0.88)');
  sailGrad.addColorStop(0.5, 'rgba(253, 230, 138, 0.92)');
  sailGrad.addColorStop(1, state.mutations.ion_sail ? 'rgba(56, 189, 248, 0.85)' : 'rgba(180, 83, 9, 0.88)');

  for (const s of [-1, 1]) {
    ctx.fillStyle = sailGrad; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.0; ctx.beginPath();
    ctx.moveTo(-2, s * wideSail); ctx.lineTo(8, s * 6); ctx.lineTo(-12, s * 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  ctx.fillStyle = '#334155'; ctx.fillRect(-13, -7, 8, 14);
  ctx.fillStyle = '#f3ebd8'; ctx.strokeStyle = '#091324'; ctx.lineWidth = 1.4; ctx.beginPath();
  ctx.moveTo(22, 0); ctx.lineTo(4, -6.5); ctx.lineTo(-12, -8); ctx.lineTo(-15, 0); ctx.lineTo(-12, 8); ctx.lineTo(4, 6.5); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#2dd4bf'; ctx.beginPath(); ctx.ellipse(6, 0, 5.5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(27, 0); ctx.stroke();
  ctx.restore();
}

function renderParticlesWorld(ctx, state) {
  ctx.save();
  for (const p of state.particles) {
    ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const e of state.echoes) {
    const a = Math.max(0, Math.min(1, e.life / 1.5));
    drawCircle(ctx, e.x, e.y, e.r, e.isMutation ? `rgba(45, 212, 191, ${a * 0.88})` : `rgba(253, 224, 71, ${a * 0.85})`, 2.8);
  }
  ctx.restore();
}

function renderScreenLabels(ctx, state, cam) {
  const placed = [{ x: 0, y: 0, w: VIEW_WIDTH, h: 66 }];
  const avoidCircles = [];
  const sunSp = worldToScreen(cam, STAR_CENTER.x, STAR_CENTER.y);
  avoidCircles.push({ x: sunSp.x, y: sunSp.y, r: Math.max(36, 128 * cam.zoom) });
  for (const s of state.sites) {
    const sp = worldToScreen(cam, s.x, s.y);
    if (sp.x > -80 && sp.x < VIEW_WIDTH + 80 && sp.y > -80 && sp.y < VIEW_HEIGHT + 80) {
      avoidCircles.push({ x: sp.x, y: sp.y, r: Math.max(16, s.radius * cam.zoom + 8) });
    }
  }
  const shipSp = worldToScreen(cam, state.ship.x, state.ship.y);
  avoidCircles.push({ x: shipSp.x, y: shipSp.y, r: Math.max(36, 54 * cam.zoom) });
  // 严格保护左下角 ATLAS 小地图 [14..200, 648..786] 与右侧日志面板
  if (state.mode === 'play' && cam.mode === 'follow' && !state.codexOpen) placed.push({ x: 8, y: 638, w: 204, h: 158 });
  if (state.mode === 'play' && !state.logCollapsed && !state.codexOpen) placed.push({ x: 1036, y: 56, w: 244, h: 520 });

  const rightBound = state.codexOpen ? 672 : state.logCollapsed ? VIEW_WIDTH - 24 : VIEW_WIDTH - 234;
  const inView = (sp) => sp.x > 36 && sp.x < rightBound && sp.y > 74 && sp.y < VIEW_HEIGHT - 30;
  const isSector = cam.mode === 'sector';
  const tag = (x, y, text, bg, fg) => drawPillTag(ctx, x, y, text, bg, fg, placed, avoidCircles, rightBound - 12);

  const sunLabelSp = { x: sunSp.x, y: sunSp.y + 122 * cam.zoom };
  if (inView(sunLabelSp)) {
    const label = state.day >= 18 ? 'HELIOS ECLIPSE' : state.mutations.corona_skim ? 'HELIOS · +14/s' : 'HELIOS PRIME';
    tag(sunLabelSp.x, sunLabelSp.y, label, 'rgba(7, 14, 27, 0.84)', '#fde68a');
  }
  for (const pass of PASS_CORRIDORS) {
    const pSp = worldToScreen(cam, STAR_CENTER.x + Math.cos(pass.angle) * 688, STAR_CENTER.y + Math.sin(pass.angle) * 688 * 0.84);
    if (inView(pSp)) tag(pSp.x, pSp.y + (pass.id === 'PASS α' ? -34 : 28), `${pass.id}`, 'rgba(9, 44, 52, 0.86)', '#5eead4');
  }
  if (!isSector && !state.codexOpen) {
    const ringAngles = { 1: -1.65, 2: -1.58, 3: -1.72 };
    for (const ring of RING_SPECS) {
      const la = ringAngles[ring.id];
      const rp = worldToScreen(cam, STAR_CENTER.x + Math.cos(la) * ring.radius, STAR_CENTER.y + Math.sin(la) * ring.radius * 0.84);
      if (inView(rp)) tag(rp.x, rp.y, `R${ring.id} · ${ring.yieldMult.toFixed(1)}×`, 'rgba(7, 14, 27, 0.80)', ring.id === 3 ? '#fbbf24' : '#d4a359');
    }
  }
  if (!isSector && !state.codexOpen) {
    for (const sq of state.squalls) {
      const sp = worldToScreen(cam, sq.x, sq.y + sq.radius + 18);
      if (inView(sp)) {
        const conv = Boolean(state.mutations.ion_sail);
        tag(sp.x, sp.y, conv ? 'ION OVERDRIVE' : 'ION SQUALL', 'rgba(7, 14, 27, 0.84)', conv ? '#5eead4' : '#f9a8d4');
      }
    }
  }

  const keyIds = new Set(['solaris-relay', 'khora-iv', 'aether-giant', 'sundial-vault', 'solar-reliquary', 'zenith-beacon', 'corona-archive']);
  const ordered = [...state.sites].sort((a, b) => (b.triangulated ? 1 : 0) - (a.triangulated ? 1 : 0) + (b.slingshot ? 0.5 : 0) - (a.slingshot ? 0.5 : 0));
  for (const site of ordered) {
    const sp = worldToScreen(cam, site.x, site.y);
    if (!inView(sp)) continue;
    const isTarget = state.selectedSiteId === site.id || state.hoveredSiteId === site.id || state.dockedSiteId === site.id;
    if ((isSector || state.codexOpen) && !site.triangulated && !isTarget && !keyIds.has(site.id)) continue;

    const radialOutY = site.id === 'sundial-vault' ? site.radius * cam.zoom + 24 : site.y < STAR_CENTER.y ? -(site.radius * cam.zoom + 24) : site.radius * cam.zoom + 22;
    if (!site.scanned && site.hiddenInFog) {
      if (!isSector) tag(sp.x, sp.y + radialOutY, '??? [SCAN]', 'rgba(7, 14, 27, 0.84)', '#9eb0c7');
      continue;
    }
    const text = site.triangulated && !site.surveyed
      ? `★ ${site.name}`
      : site.surveyed ? `${site.name} ✓` : site.isHome ? `${site.name} [BASE]` : site.slingshot ? `${site.name} (-55%)` : site.name;
    tag(sp.x, sp.y + radialOutY, text, site.triangulated ? 'rgba(9, 48, 54, 0.90)' : 'rgba(7, 14, 27, 0.84)', site.triangulated ? '#5eead4' : site.surveyed ? '#99f6e4' : '#f3ebd8');
  }

  const targetId = state.hoveredSiteId || state.selectedSiteId || state.autopilotTargetId;
  const target = state.sites.find((s) => s.id === targetId && (s.scanned || !s.hiddenInFog));
  if (state.mode !== 'title' && target) {
    const preview = predictRoute(state, target.x, target.y);
    const dx = target.x - state.ship.x, dy = target.y - state.ship.y, len = Math.max(1, Math.hypot(dx, dy));
    const curveShift = preview.hasSlingshot ? 36 : 14;
    const mp = worldToScreen(cam, (state.ship.x + target.x) * 0.5 - (dy / len) * curveShift, (state.ship.y + target.y) * 0.5 + (dx / len) * curveShift);
    if (inView(mp)) {
      const label = preview.hasSlingshot ? `${preview.estimatedFuel} FUEL · -55%` : `${preview.estimatedFuel} FUEL · ${preview.travelDays}D`;
      tag(mp.x, mp.y, label, preview.hasSlingshot ? 'rgba(13, 86, 82, 0.90)' : 'rgba(7, 14, 27, 0.86)', '#f3ebd8');
    }
  }
}

function renderSectorMinimap(ctx, state) {
  const mw = 186, mh = 138, mx = 14, my = 648, sx = mw / WORLD_WIDTH, sy = mh / WORLD_HEIGHT;
  ctx.save();
  ctx.fillStyle = 'rgba(7, 14, 27, 0.82)'; ctx.strokeStyle = 'rgba(212, 163, 89, 0.48)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 8); ctx.fill(); ctx.stroke();

  ctx.save(); ctx.beginPath(); ctx.roundRect(mx + 2, my + 2, mw - 4, mh - 4, 6); ctx.clip();
  for (const r of RING_SPECS) {
    ctx.beginPath(); ctx.ellipse(mx + STAR_CENTER.x * sx, my + STAR_CENTER.y * sy, r.radius * sx, r.radius * 0.84 * sy, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212, 195, 163, 0.24)'; ctx.lineWidth = 0.9; ctx.stroke();
  }
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(mx + STAR_CENTER.x * sx, my + STAR_CENTER.y * sy, 4.0, 0, Math.PI * 2); ctx.fill();
  for (const ast of state.asteroids || []) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)'; ctx.fillRect(mx + ast.x * sx, my + ast.y * sy, 1.3, 1.3);
  }
  for (const s of state.sites) {
    ctx.fillStyle = s.surveyed ? '#2dd4bf' : s.scanned ? '#fde68a' : 'rgba(148, 163, 184, 0.42)';
    ctx.beginPath(); ctx.arc(mx + s.x * sx, my + s.y * sy, s.slingshot || s.triangulated ? 2.8 : 2.0, 0, Math.PI * 2); ctx.fill();
  }
  const cam = state.camera, vw = (VIEW_WIDTH / cam.zoom) * sx, vh = (VIEW_HEIGHT / cam.zoom) * sy;
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.78)'; ctx.lineWidth = 1.1;
  ctx.strokeRect(mx + cam.x * sx - vw * 0.5, my + cam.y * sy - vh * 0.5, vw, vh);
  ctx.fillStyle = '#f3ebd8'; ctx.beginPath(); ctx.arc(mx + state.ship.x * sx, my + state.ship.y * sy, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#fde68a'; ctx.font = '800 8.5px "Segoe UI", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('ATLAS [V]', mx + 8, my + 6); ctx.restore();
}

function collisionPenalty(rx, ry, w, h, placed, avoidCircles) {
  let score = 0;
  for (const b of placed) if (rx < b.x + b.w + 6 && rx + w + 6 > b.x && ry < b.y + b.h + 6 && ry + h + 6 > b.y) score += 1200;
  for (const c of avoidCircles) {
    const cx = Math.max(rx, Math.min(c.x, rx + w)), cy = Math.max(ry, Math.min(c.y, ry + h));
    if (Math.hypot(c.x - cx, c.y - cy) < c.r) score += 90;
  }
  return score;
}

function drawPillTag(ctx, x, y, text, bg, fg, placed, avoidCircles, maxX = 1044) {
  ctx.save(); ctx.font = '800 9.5px "Segoe UI", sans-serif';
  const w = ctx.measureText(text).width + 11, h = 15;
  const offsets = [
    [0, 0], [0, -24], [0, 24], [-74, 0], [74, 0], [-72, -26], [72, -26], [-72, 26], [72, 26],
    [0, 44], [0, -44], [-115, 22], [115, 22], [-115, -22], [115, -22], [0, 72], [0, -72], [-80, 56], [80, 56], [150, -32], [-150, 32],
  ];
  let bestX = Math.max(12, Math.min(maxX - w, x - w / 2)), bestY = Math.max(74, Math.min(762, y - h / 2)), bestScore = Infinity;
  for (const [ox, oy] of offsets) {
    const cx = Math.max(12, Math.min(maxX - w, x + ox - w / 2)), cy = Math.max(74, Math.min(762, y + oy - h / 2));
    const sc = collisionPenalty(cx, cy, w, h, placed, avoidCircles);
    if (sc < bestScore) { bestScore = sc; bestX = cx; bestY = cy; if (sc === 0) break; }
  }
  placed.push({ x: bestX, y: bestY, w, h });
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(bestX, bestY, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.40)'; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bestX + w / 2, bestY + h / 2 + 0.5);
  ctx.restore();
}
