// 星域主渲染器：Illuminated Celestial Star-Atlas 手绘风格星空、三环轨道、太阳风、天体与飞船
import { PHYSICS, RING_SPECS, STAR_CENTER, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { predictRoute } from './flight.js';

/** 渲染完整星域主视口 */
export function renderSpaceView(ctx, state) {
  ctx.save();
  const placedLabels = [];
  const avoidCircles = state.sites.map((s) => ({ x: s.x, y: s.y, r: s.radius + 5 }));
  avoidCircles.push({ x: state.ship.x, y: state.ship.y, r: 34 });

  drawBackdrop(ctx, state);
  drawStarChartRings(ctx, state);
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
  sky.addColorStop(0, '#183254');
  sky.addColorStop(0.45, '#0f2138');
  sky.addColorStop(1, '#07101c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 星图经纬放射基准线（精密手绘天文图质感）
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * i) / 6;
    ctx.beginPath();
    ctx.moveTo(STAR_CENTER.x + Math.cos(a) * 105, STAR_CENTER.y + Math.sin(a) * 88);
    ctx.lineTo(STAR_CENTER.x + Math.cos(a) * 440, STAR_CENTER.y + Math.sin(a) * 370);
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

    ctx.font = '800 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = converted ? '#5eead4' : '#f9a8d4';
    ctx.fillText(converted ? 'ION BOOST +80%' : 'ION SQUALL', sq.x, sq.y + sq.radius + 13);
  }
  ctx.restore();
}

function drawHeliosPrime(ctx, state) {
  ctx.save();
  const pulse = 1 + Math.sin(state.time * 2.2) * 0.04;

  // 耀眼光晕
  const glow = ctx.createRadialGradient(STAR_CENTER.x, STAR_CENTER.y, 18, STAR_CENTER.x, STAR_CENTER.y, 128 * pulse);
  glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  glow.addColorStop(0.26, 'rgba(251, 191, 36, 0.85)');
  glow.addColorStop(0.55, 'rgba(217, 119, 6, 0.35)');
  glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(STAR_CENTER.x, STAR_CENTER.y, 128 * pulse, 0, Math.PI * 2);
  ctx.fill();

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

  ctx.font = '900 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = skimUnlocked ? '#5eead4' : '#fde68a';
  ctx.fillText(skimUnlocked ? 'HELIOS · CORONA SKIM +14/s' : 'HELIOS PRIME', STAR_CENTER.x, STAR_CENTER.y + 54);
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
    // 沿航向法线柔和弯曲弧线并偏移标签，避免压在飞船或目标星体正上方
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (ship.x + target.x) * 0.5 + nx * (preview.hasSlingshot ? 24 : 12);
    const my = (ship.y + target.y) * 0.5 + ny * (preview.hasSlingshot ? 24 : 12);

    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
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

      ctx.font = '800 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      const fogLabelY = site.y > 670 ? site.y - site.radius - 10 : site.y + site.radius + 14;
      ctx.fillText('??? [SCAN]', site.x, fogLabelY);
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
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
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
  ctx.strokeStyle = 'rgba(247, 241, 227, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (kind === 'station' || kind === 'observatory') {
    ctx.strokeStyle = '#f7f1e3';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - r - 7, y);
    ctx.lineTo(x + r + 7, y);
    ctx.stroke();
  } else if (kind === 'ringed') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.75, r * 0.48, -0.32, 0, Math.PI);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.85)';
    ctx.lineWidth = 4.2;
    ctx.stroke();
  } else if (kind === 'biome') {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.38, r * 0.36, 0.25, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(184, 242, 216, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (kind === 'crystal' || kind === 'relic') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.4);
    ctx.strokeStyle = palette[2];
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
    ctx.restore();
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
        ? `rgba(51, 214, 200, ${p1.life * 0.85})`
        : `rgba(251, 191, 36, ${p1.life * 0.78})`;
      ctx.lineWidth = 1.5 + p1.life * 4.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // 飞船外围战术定位光环（保障 768x480 缩略图 3 秒内极速定位飞船）
  if (state.mode !== 'title') {
    const halo = ctx.createRadialGradient(ship.x, ship.y, 4, ship.x, ship.y, 28);
    halo.addColorStop(0, 'rgba(253, 230, 138, 0.34)');
    halo.addColorStop(1, 'rgba(253, 230, 138, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 22, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 飞船精致多边形矢量造型
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  if (ship.thrusting) {
    ctx.fillStyle = ship.inSlingshot ? '#5eead4' : '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.lineTo(-26 - Math.random() * 8, 0);
    ctx.lineTo(-12, 4);
    ctx.closePath();
    ctx.fill();
  }

  // 帆翼
  ctx.fillStyle = '#c87a2b';
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(4, -5);
  ctx.lineTo(-10, -4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 14);
  ctx.lineTo(4, 5);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill();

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
