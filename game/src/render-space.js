// 星域主渲染器：Illuminated Celestial Star-Atlas 手绘风格星空、三环轨道、太阳风、天体与飞船
import { PHYSICS, RING_SPECS, STAR_CENTER, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { predictRoute } from './flight.js';

/** 渲染完整星域主视口 */
export function renderSpaceView(ctx, state) {
  ctx.save();
  const placedLabels = [];
  const avoidCircles = state.sites.map((s) => ({ x: s.x, y: s.y, r: s.radius + 5 }));
  for (const ast of state.asteroids || []) {
    avoidCircles.push({ x: ast.x, y: ast.y, r: ast.radius + 4 });
  }
  avoidCircles.push({ x: state.ship.x, y: state.ship.y, r: 34 });

  drawBackdrop(ctx, state);
  drawStarChartRings(ctx, state);
  drawAsteroidBelt(ctx, state);
  drawRouteHistoryAndBearings(ctx, state);
  drawSlipstreams(ctx, state);
  drawSqualls(ctx, state);
  drawHeliosPrime(ctx, state);
  drawSafePerimeterAndRoute(ctx, state, placedLabels, avoidCircles);
  drawScanWaves(ctx, state);
  drawCelestialSites(ctx, state, placedLabels, avoidCircles);
  drawShipAndWake(ctx, state);
  drawRingLabels(ctx, placedLabels, avoidCircles);
  drawEchoesAndCallouts(ctx, state, placedLabels, avoidCircles);
  ctx.restore();
}

function drawBackdrop(ctx, state) {
  const sky = ctx.createRadialGradient(
    STAR_CENTER.x,
    STAR_CENTER.y,
    40,
    STAR_CENTER.x,
    STAR_CENTER.y,
    900,
  );
  sky.addColorStop(0, '#1a365b');
  sky.addColorStop(0.45, '#0f2138');
  sky.addColorStop(1, '#07101c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 多层高识别度日光星云云团（768x480 与 250px 缩略图下凸显宇宙深空层次感）
  const nebulae = [
    { x: 265, y: 245, r: 280, c0: 'rgba(20, 143, 138, 0.28)', c1: 'rgba(15, 33, 56, 0)' },
    { x: 750, y: 525, r: 300, c0: 'rgba(200, 122, 43, 0.26)', c1: 'rgba(15, 33, 56, 0)' },
    { x: 675, y: 215, r: 245, c0: 'rgba(99, 102, 241, 0.22)', c1: 'rgba(15, 33, 56, 0)' },
    { x: 340, y: 550, r: 210, c0: 'rgba(244, 114, 182, 0.14)', c1: 'rgba(15, 33, 56, 0)' },
  ];
  for (const nb of nebulae) {
    const ng = ctx.createRadialGradient(nb.x, nb.y, 16, nb.x, nb.y, nb.r);
    ng.addColorStop(0, nb.c0);
    ng.addColorStop(1, nb.c1);
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nb.x, nb.y, nb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 星图经纬放射基准线与外环星盘刻度（精密手绘天文图质感）
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.09)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * i) / 6;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 105, STAR_CENTER.y + Math.sin(a) * 88);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 395, STAR_CENTER.y + Math.sin(a) * 332);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.28)';
  for (let i = 0; i < 36; i += 1) {
    const a = (Math.PI * 2 * i) / 36;
    const inner = i % 3 === 0 ? 338 : 344;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * inner, STAR_CENTER.y + Math.sin(a) * inner * 0.84);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 352, STAR_CENTER.y + Math.sin(a) * 352 * 0.84);
    ctx.stroke();
  }
  ctx.restore();

  // 星尘
  for (const s of state.stars) {
    const twinkle = 0.78 + 0.22 * Math.sin(state.time * 1.4 + s.x * 0.03);
    ctx.fillStyle = s.warm
      ? `rgba(253, 230, 138, ${s.alpha * twinkle})`
      : `rgba(226, 238, 255, ${s.alpha * twinkle})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStarChartRings(ctx, state) {
  ctx.save();
  for (const ring of RING_SPECS) {
    ctx.beginPath();
    ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, ring.radius, ring.radius * 0.84, 0, 0, Math.PI * 2);
    ctx.strokeStyle = ring.id === 3 ? 'rgba(245, 158, 11, 0.24)' : 'rgba(212, 195, 163, 0.20)';
    ctx.lineWidth = ring.id === 3 ? 1.6 : 1.1;
    ctx.setLineDash(ring.id === 3 ? [8, 7] : [4, 6]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRingLabels(ctx, placedLabels, avoidCircles) {
  ctx.save();
  const ringAngles = { 1: -1.18, 2: -1.08, 3: -0.82 };
  for (const ring of RING_SPECS) {
    const labelA = ringAngles[ring.id] ?? -1.1;
    const lx = STAR_CENTER.x + Math.cos(labelA) * ring.radius;
    const ly = STAR_CENTER.y + Math.sin(labelA) * ring.radius * 0.84;
    drawPillTag(
      ctx,
      lx,
      ly,
      `R${ring.id} · ${ring.yieldMult.toFixed(1)}×`,
      'rgba(11, 24, 41, 0.84)',
      ring.id === 3 ? '#fbbf24' : '#e2d4b7',
      placedLabels,
      avoidCircles,
    );
  }
  ctx.restore();
}

function drawSlipstreams(ctx, state) {
  ctx.save();
  for (const stream of state.slipstreams) {
    // 太阳风流带亮金丝带 + 流动箭标
    ctx.beginPath();
    ctx.ellipse(
      STAR_CENTER.x,
      STAR_CENTER.y,
      stream.radius,
      stream.radius * 0.84,
      0,
      stream.startAng,
      stream.startAng + stream.span,
    );
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(
      STAR_CENTER.x,
      STAR_CENTER.y,
      stream.radius,
      stream.radius * 0.84,
      0,
      stream.startAng,
      stream.startAng + stream.span,
    );
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.68)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -state.windPhase * 34 * stream.dir;
    ctx.stroke();
    ctx.setLineDash([]);

    // 中点方向指示箭号
    const midA = stream.startAng + stream.span * 0.5;
    const ax = STAR_CENTER.x + Math.cos(midA) * stream.radius;
    const ay = STAR_CENTER.y + Math.sin(midA) * stream.radius * 0.84;
    const tangA = Math.atan2(Math.cos(midA) * 0.84 * stream.dir, -Math.sin(midA) * stream.dir);
    drawArrowHead(ctx, ax, ay, tangA, '#fde68a');
  }
  ctx.restore();
}

function drawAsteroidBelt(ctx, state) {
  ctx.save();
  // 淡金陨石带微尘光轨
  ctx.beginPath();
  ctx.ellipse(STAR_CENTER.x, STAR_CENTER.y, 286, 286 * 0.84, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(212, 195, 163, 0.12)';
  ctx.lineWidth = 26;
  ctx.stroke();

  for (const ast of state.asteroids || []) {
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
    ctx.fillStyle = '#64748b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.82)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawRouteHistoryAndBearings(ctx, state) {
  ctx.save();
  // 历史已勘探星际连线（淡铜虚线）
  for (const leg of state.routeHistory || []) {
    ctx.beginPath();
    ctx.moveTo(leg.x1, leg.y1);
    ctx.lineTo(leg.x2, leg.y2);
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.24)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 脉冲雷达三角方位射线（从飞船外围 38px 起步，保持飞船轮廓四周完全洁净）
  for (const b of state.bearings || []) {
    const a = Math.max(0, Math.min(1, b.life / 1.2));
    const len = Math.min(b.dist * 0.65, 195);
    const sx = state.ship.x + Math.cos(b.angle) * 38;
    const sy = state.ship.y + Math.sin(b.angle) * 38;
    const ex = state.ship.x + Math.cos(b.angle) * Math.max(58, len);
    const ey = state.ship.y + Math.sin(b.angle) * Math.max(58, len);

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = b.hasMutation
      ? `rgba(51, 214, 200, ${a * 0.72})`
      : `rgba(253, 224, 71, ${a * 0.56})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    drawArrowHead(ctx, ex, ey, b.angle, b.hasMutation ? '#5eead4' : '#fde68a');
  }
  ctx.restore();
}

function drawSqualls(ctx, state) {
  const converted = Boolean(state.mutations.ion_sail);
  ctx.save();
  for (const sq of state.squalls) {
    const grad = ctx.createRadialGradient(sq.x, sq.y, 6, sq.x, sq.y, sq.radius);
    if (converted) {
      grad.addColorStop(0, 'rgba(51, 214, 200, 0.42)');
      grad.addColorStop(1, 'rgba(20, 143, 138, 0.03)');
    } else {
      grad.addColorStop(0, 'rgba(192, 68, 122, 0.36)');
      grad.addColorStop(1, 'rgba(124, 58, 237, 0.03)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sq.x, sq.y, sq.radius, 0, Math.PI * 2);
    ctx.fill();

    // 旋转涡旋弧线
    ctx.strokeStyle = converted ? 'rgba(94, 234, 212, 0.8)' : 'rgba(244, 114, 182, 0.65)';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 2; k += 1) {
      const a0 = state.time * (converted ? 1.8 : -1.2) + k * Math.PI;
      ctx.beginPath();
      ctx.arc(sq.x, sq.y, sq.radius * (0.55 + k * 0.22), a0, a0 + 1.9);
      ctx.stroke();
    }

    const sqText = converted ? 'ION BOOST +80%' : 'ION SQUALL';
    ctx.font = '800 9.5px "Segoe UI", sans-serif';
    const sqW = ctx.measureText(sqText).width + 10;
    const sqLabelY = (state.mode === 'title' && sq.y + sq.radius > 590) || sq.y + sq.radius > 665
      ? sq.y - sq.radius - 12
      : sq.y + sq.radius + 13;
    ctx.fillStyle = 'rgba(11, 24, 41, 0.84)';
    ctx.beginPath();
    ctx.roundRect(sq.x - sqW / 2, sqLabelY - 7.5, sqW, 15, 4);
    ctx.fill();
    ctx.fillStyle = converted ? '#5eead4' : '#f9a8d4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sqText, sq.x, sqLabelY);
  }
  ctx.restore();
}

function drawHeliosPrime(ctx, state) {
  ctx.save();
  const pulse = 1 + Math.sin(state.time * 2.2) * 0.04;

  // 耀眼光晕
  const glow = ctx.createRadialGradient(STAR_CENTER.x, STAR_CENTER.y, 18, STAR_CENTER.x, STAR_CENTER.y, 134 * pulse);
  glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  glow.addColorStop(0.24, 'rgba(251, 191, 36, 0.85)');
  glow.addColorStop(0.50, 'rgba(217, 119, 6, 0.30)');
  glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, 134 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // 12 道细长星芒射线 + 3 道大幅度跨光晕外缘太阳日珥弧
  ctx.save();
  for (let rIdx = 0; rIdx < 12; rIdx += 1) {
    const ra = state.flarePhase * 0.12 + (Math.PI * 2 * rIdx) / 12;
    const rLen = rIdx % 2 === 0 ? 58 : 46;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(ra) * 36, STAR_CENTER.y + Math.sin(ra) * 36);
    ctx.lineTo(STAR_CENTER.x + Math.cos(ra) * rLen, STAR_CENTER.y + Math.sin(ra) * rLen);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = rIdx % 2 === 0 ? 1.8 : 1.1;
    ctx.stroke();
  }
  for (let i = 0; i < 3; i += 1) {
    const baseA = state.flarePhase * 0.35 + (Math.PI * 2 * i) / 3;
    const p1x = STAR_CENTER.x + Math.cos(baseA - 0.38) * 36;
    const p1y = STAR_CENTER.y + Math.sin(baseA - 0.38) * 36;
    const p2x = STAR_CENTER.x + Math.cos(baseA + 0.38) * 36;
    const p2y = STAR_CENTER.y + Math.sin(baseA + 0.38) * 36;
    const loopR = 82 + Math.sin(state.flarePhase * 2 + i) * 8;
    const cx = STAR_CENTER.x + Math.cos(baseA) * loopR;
    const cy = STAR_CENTER.y + Math.sin(baseA) * loopR;
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.quadraticCurveTo(cx, cy, p2x, p2y);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // 日冕安全/采能境界线
  const skimUnlocked = Boolean(state.mutations.corona_skim);
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, PHYSICS.coronaSkimRadius, 0, Math.PI * 2);
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = skimUnlocked ? 'rgba(51, 214, 200, 0.78)' : 'rgba(251, 146, 60, 0.42)';
  ctx.lineWidth = skimUnlocked ? 2 : 1.2;
  ctx.stroke();
  ctx.setLineDash([]);

  // 恒星本体
  const core = ctx.createRadialGradient(STAR_CENTER.x - 8, STAR_CENTER.y - 8, 4, STAR_CENTER.x, STAR_CENTER.y, 38);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.55, '#fef08a');
  core.addColorStop(1, '#f59e0b');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, 38, 0, Math.PI * 2);
  ctx.fill();

  const sunTag = skimUnlocked ? 'HELIOS · CORONA SKIM +14/s' : 'HELIOS PRIME';
  ctx.font = '900 9.5px "Segoe UI", sans-serif';
  const sunTagW = ctx.measureText(sunTag).width + 12;
  ctx.fillStyle = 'rgba(11, 24, 41, 0.82)';
  ctx.beginPath();
  ctx.roundRect(STAR_CENTER.x - sunTagW / 2, STAR_CENTER.y + 55, sunTagW, 15, 4);
  ctx.fill();
  ctx.fillStyle = skimUnlocked ? '#5eead4' : '#fde68a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sunTag, STAR_CENTER.x, STAR_CENTER.y + 62.5);
  ctx.restore();
}

function drawSafePerimeterAndRoute(ctx, state, placedLabels, avoidCircles) {
  if (state.mode === 'title') return;
  const ship = state.ship;
  const targetId = state.hoveredSiteId || state.selectedSiteId || state.autopilotTargetId;
  const target = state.sites.find((s) => s.id === targetId && s.scanned);

  ctx.save();
  // 安全返航圈（围绕飞船当前余油可安全折返范围的视觉估算）
  const preview = target
    ? predictRoute(state, target.x, target.y)
    : predictRoute(state, ship.x + 140, ship.y);

  const safeR = Math.min(340, preview.safeRadiusPx);
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, safeR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 8]);
  ctx.stroke();

  if (target) {
    // 从飞船外围 30px 起步绘制预测弧线，避免直接压住飞船主体轮廓
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const sx = ship.x + ux * 30;
    const sy = ship.y + uy * 30;
    const mx = (sx + target.x) * 0.5 + nx * (preview.hasSlingshot ? 24 : 12);
    const my = (sy + target.y) * 0.5 + ny * (preview.hasSlingshot ? 24 : 12);

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, target.x, target.y);
    ctx.strokeStyle = preview.hasSlingshot ? '#33d6c8' : preview.safeAfterArrival ? '#fbbf24' : '#ef4444';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 航线预算标签放到弧线法线外侧
    const label = preview.hasSlingshot
      ? `${preview.estimatedFuel} FUEL · -55% SLINGSHOT`
      : `${preview.estimatedFuel} FUEL · ${preview.travelDays}D`;
    drawPillTag(
      ctx,
      mx + nx * 24,
      my + ny * 24,
      label,
      preview.hasSlingshot ? '#0f766e' : preview.safeAfterArrival ? '#132035' : '#7f1d1d',
      '#f7f1e3',
      placedLabels,
      avoidCircles,
    );
  }
  ctx.restore();
}

function drawScanWaves(ctx, state) {
  ctx.save();
  for (const w of state.scanWaves) {
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(51, 214, 200, ${Math.min(0.95, w.alpha * 1.15)})`;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w.x, w.y, Math.max(4, w.r - 12), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(253, 230, 138, ${w.alpha * 0.45})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCelestialSites(ctx, state, placedLabels, avoidCircles) {
  ctx.save();
  for (const site of state.sites) {
    const isHovered = state.hoveredSiteId === site.id;
    const isSelected = state.selectedSiteId === site.id || state.autopilotTargetId === site.id;
    const isDocked = state.dockedSiteId === site.id;
    const inFog = !site.scanned && site.hiddenInFog;

    // 停靠圈或弹弓通道指示
    if (site.slingshot) {
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 36, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (isDocked || isHovered || isSelected) {
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 11, 0, Math.PI * 2);
      ctx.strokeStyle = isDocked ? '#33d6c8' : '#fde68a';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    if (inFog) {
      // 未探测深环迷雾天体轮廓
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 50, 82, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      const fogX = site.y < 160 ? site.x + site.radius + 42 : site.x;
      const fogY = site.y > 590
        ? site.y - site.radius - 22
        : site.y < 160
          ? site.y
          : site.y + site.radius + 18;
      drawPillTag(
        ctx,
        fogX,
        fogY,
        '??? [SCAN]',
        'rgba(11, 24, 41, 0.88)',
        '#cbd5e1',
        placedLabels,
        avoidCircles,
      );
      continue;
    }

    drawPlanetSilhouette(ctx, site, state.time);

    // 变异宝石指示点或已勘探勾标
    if (site.mutationId && !state.mutations[site.mutationId]) {
      ctx.fillStyle = '#33d6c8';
      ctx.beginPath();
      ctx.moveTo(site.x + site.radius + 5, site.y - site.radius + 2);
      ctx.lineTo(site.x + site.radius + 10, site.y - site.radius - 4);
      ctx.lineTo(site.x + site.radius + 15, site.y - site.radius + 2);
      ctx.lineTo(site.x + site.radius + 10, site.y - site.radius + 8);
      ctx.closePath();
      ctx.fill();
    }

    if (site.hasRelay) {
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.arc(site.x - site.radius - 4, site.y - site.radius + 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 清晰高对比底标标签（支持避让碰撞）
    const tag = site.surveyed
      ? `${site.name} ✓`
      : site.isHome
        ? `${site.name} [BASE]`
        : site.slingshot
          ? `${site.name} (-55%)`
          : site.name;
    const showLabel = site.scanned || isHovered || isDocked;
    if (showLabel) {
      const anchorY = site.y > 670 ? site.y - site.radius - 18 : site.y + site.radius + 18;
      drawPillTag(
        ctx,
        site.x,
        anchorY,
        tag,
        site.surveyed ? 'rgba(15, 118, 110, 0.90)' : 'rgba(11, 24, 41, 0.86)',
        site.surveyed ? '#ecfeff' : '#f7f1e3',
        placedLabels,
        avoidCircles,
      );
    }
  }
  ctx.restore();
}

function drawPlanetSilhouette(ctx, site, time) {
  const { x, y, radius: r, palette, kind } = site;
  const sunAngle = Math.atan2(STAR_CENTER.y - y, STAR_CENTER.x - x);
  const hx = Math.cos(sunAngle) * r * 0.42;
  const hy = Math.sin(sunAngle) * r * 0.42;

  const g = ctx.createRadialGradient(x + hx, y + hy, r * 0.12, x - hx * 0.6, y - hy * 0.6, r * 1.15);
  g.addColorStop(0, palette[2]);
  g.addColorStop(0.55, palette[0]);
  g.addColorStop(1, palette[1]);

  if (kind === 'ringed') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.75, r * 0.48, -0.32, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(247, 241, 227, 0.52)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (kind === 'station' || kind === 'observatory') {
    ctx.strokeStyle = '#f7f1e3';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - r - 7, y);
    ctx.lineTo(x + r + 7, y);
    ctx.stroke();
    ctx.fillStyle = '#33d6c8';
    ctx.fillRect(x - 3, y - 3, 6, 6);
  } else if (kind === 'ringed') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.75, r * 0.48, -0.32, 0, Math.PI);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.88)';
    ctx.lineWidth = 4.2;
    ctx.stroke();
  } else if (kind === 'biome') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.38, r * 0.36, 0.25, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(184, 242, 216, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (kind === 'volcanic') {
    // 火山熔岩裂痕
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.45, y - r * 0.2);
    ctx.lineTo(x, y + r * 0.12);
    ctx.lineTo(x + r * 0.5, y - r * 0.35);
    ctx.stroke();
  } else if (kind === 'ice') {
    // 冰原裂隙弧线
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, sunAngle - 0.9, sunAngle + 0.9);
    ctx.stroke();
  } else if (kind === 'canyon') {
    ctx.strokeStyle = 'rgba(82, 34, 20, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.65, y);
    ctx.lineTo(x + r * 0.65, y - r * 0.22);
    ctx.stroke();
  } else if (kind === 'crystal' || kind === 'relic' || kind === 'zenith') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.38);
    ctx.strokeStyle = palette[2];
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
    ctx.restore();
  } else if (kind === 'wreck') {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y - r * 0.5);
    ctx.lineTo(x + r * 0.9, y + r * 0.5);
    ctx.stroke();
  }
}

function drawShipAndWake(ctx, state) {
  const ship = state.ship;
  ctx.save();

  // 金色/青色太阳风漂移尾迹丝带
  if (ship.wake.length > 1) {
    for (let i = 1; i < ship.wake.length; i += 1) {
      const p0 = ship.wake[i - 1];
      const p1 = ship.wake[i];
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = p1.slingshot
        ? `rgba(51, 214, 200, ${p1.life * 0.88})`
        : `rgba(251, 191, 36, ${p1.life * 0.82})`;
      ctx.lineWidth = 1.6 + p1.life * 4.8;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // 飞船外围深海军蓝分离衬底 + 金色战术环（压住背景滑流带，确保 768x480 一秒识别船翼）
  if (state.mode !== 'title') {
    ctx.fillStyle = 'rgba(7, 16, 28, 0.72)';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 飞船精致多边形矢量造型（含 COAST/顺流模式展开宽幅太阳帆翼）
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.16, 1.16);

  if (ship.thrusting) {
    ctx.fillStyle = ship.inSlingshot ? '#5eead4' : state.throttleMode === 'overburn' ? '#f97316' : '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-12, -4.5);
    ctx.lineTo(-27 - Math.random() * 8, 0);
    ctx.lineTo(-12, 4.5);
    ctx.closePath();
    ctx.fill();
  }

  const wideSail = state.throttleMode === 'thrift' || ship.inSlingshot ? 17 : 13.5;
  ctx.fillStyle = state.throttleMode === 'thrift' ? '#148f8a' : '#c87a2b';
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-4, -wideSail);
  ctx.lineTo(5, -5);
  ctx.lineTo(-10, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-4, wideSail);
  ctx.lineTo(5, 5);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 象牙白主船体
  ctx.fillStyle = '#f7f1e3';
  ctx.strokeStyle = '#132035';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 驾驶舱青色棱镜
  ctx.fillStyle = '#33d6c8';
  ctx.beginPath();
  ctx.ellipse(4, 0, 5, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEchoesAndCallouts(ctx, state, placedLabels, avoidCircles) {
  ctx.save();
  for (const e of state.echoes) {
    const a = Math.max(0, Math.min(1, e.life / 1.5));
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.strokeStyle = e.isMutation ? `rgba(51, 214, 200, ${a})` : `rgba(253, 224, 71, ${a})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const c of state.callouts) {
    const a = Math.max(0, Math.min(1, c.life / 0.6));
    ctx.globalAlpha = a;
    drawPillTag(ctx, c.x, c.y, c.text, 'rgba(11, 24, 41, 0.92)', c.color, placedLabels, avoidCircles);
  }
  ctx.restore();
}

function boxCollides(rx, ry, w, h, placedLabels, avoidCircles) {
  if (placedLabels) {
    for (const b of placedLabels) {
      if (rx < b.x + b.w + 4 && rx + w + 4 > b.x && ry < b.y + b.h + 4 && ry + h + 4 > b.y) {
        return true;
      }
    }
  }
  if (avoidCircles) {
    for (const c of avoidCircles) {
      const cx = Math.max(rx, Math.min(c.x, rx + w));
      const cy = Math.max(ry, Math.min(c.y, ry + h));
      if (Math.hypot(c.x - cx, c.y - cy) < c.r) return true;
    }
  }
  return false;
}

function drawPillTag(ctx, x, y, text, bg, fg, placedLabels, avoidCircles) {
  ctx.font = '800 10px "Segoe UI", sans-serif';
  const w = ctx.measureText(text).width + 12;
  const h = 16;

  const offsets = [
    [0, 0],
    [0, -22],
    [0, 22],
    [52, -18],
    [-52, -18],
    [0, -44],
    [0, 44],
  ];

  let rx = Math.max(12, Math.min(1000 - w, x - w / 2));
  let ry = Math.max(78, Math.min(726, y - h / 2));

  for (const [ox, oy] of offsets) {
    const candX = Math.max(12, Math.min(1000 - w, x + ox - w / 2));
    const candY = Math.max(78, Math.min(726, y + oy - h / 2));
    if (!boxCollides(candX, candY, w, h, placedLabels, avoidCircles)) {
      rx = candX;
      ry = candY;
      break;
    }
  }

  if (placedLabels) {
    placedLabels.push({ x: rx, y: ry, w, h });
  }

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(rx, ry, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 195, 163, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rx + w / 2, ry + h / 2 + 0.5);
}

function drawArrowHead(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
