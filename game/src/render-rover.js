// 行星地表史诗视口渲染器：极光天幕、物理同向打光伴星、日偏食微缺恒星、停泊母舰、折射棱镜塔、曲线岩层与涡旋冰泉
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { getAlignedNode, getTerrainY } from './rover.js';

export function renderRoverView(ctx, state) {
  const rover = state.rover;
  if (!rover) return;
  const site = state.sites.find((s) => s.id === rover.siteId) || state.sites[0];
  ctx.save();
  drawPlanetarySky(ctx, state, site);
  drawHorizonAndLandmarks(ctx, rover, site);
  drawLandedMothership(ctx, rover, state.time);
  drawGeologicalStrata(ctx, rover, site, state.time);
  drawVentsAndPlumes(ctx, rover, site, state.time);
  drawSeismicWavesAndRelics(ctx, rover, state.time);
  drawArticulatedRover(ctx, rover, state.time);
  drawRoverDust(ctx, rover);
  ctx.restore();
}

function fillPoly(ctx, pts, fill, stroke = null, lw = 1.4) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function drawPlanetarySky(ctx, state, site) {
  const grad = ctx.createLinearGradient(0, 40, 0, 520);
  grad.addColorStop(0, '#040914'); grad.addColorStop(0.45, '#0b1e36'); grad.addColorStop(0.82, site.palette[1]); grad.addColorStop(1, site.palette[0]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  for (let i = 0; i < 65; i += 1) {
    ctx.fillStyle = i % 4 === 0 ? 'rgba(254, 240, 138, 0.75)' : 'rgba(226, 238, 255, 0.65)';
    ctx.beginPath(); ctx.arc(((i * 197 + state.seed * 31) % 1220) + 30, ((i * 83 + state.seed * 17) % 235) + 54, (i % 3) * 0.45 + 0.65, 0, Math.PI * 2); ctx.fill();
  }

  const isHot = site.kind === 'volcanic' || site.kind === 'canyon';
  for (let band = 0; band < 3; band += 1) {
    const aGrad = ctx.createLinearGradient(0, 95 + band * 28, 0, 290 + band * 25);
    aGrad.addColorStop(0, 'rgba(0,0,0,0)');
    aGrad.addColorStop(0.45, isHot ? 'rgba(251, 146, 60, 0.16)' : band % 2 === 0 ? 'rgba(45, 212, 191, 0.22)' : 'rgba(139, 92, 246, 0.18)');
    aGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aGrad; ctx.beginPath(); ctx.moveTo(0, 290);
    for (let x = 0; x <= VIEW_WIDTH; x += 40) ctx.lineTo(x, 140 + band * 34 + Math.sin(x * 0.006 + state.time * 0.4 + band * 1.4) * 36);
    ctx.lineTo(VIEW_WIDTH, 340); ctx.lineTo(0, 340); ctx.closePath(); ctx.fill();
  }

  // 左上方 HELIOS 恒星（带早期日偏食缺口，保持全作统一日食母题）
  const sunGlow = ctx.createRadialGradient(185, 188, 10, 185, 188, 138);
  sunGlow.addColorStop(0, '#fffbeb'); sunGlow.addColorStop(0.32, 'rgba(251, 191, 36, 0.58)'); sunGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = sunGlow; ctx.beginPath(); ctx.arc(185, 188, 138, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(185, 188, 29, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#fef08a'; ctx.fillRect(150, 150, 70, 76);
  ctx.fillStyle = '#071122'; ctx.beginPath(); ctx.arc(163, 174, 24, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();

  // 右上带环巨伴星：左缘迎向恒星高光，右半侧真实背光本影新月
  ctx.save(); ctx.translate(1015, 205);
  for (const [rx, ry, lw, col] of [[146, 28, 5, 'rgba(253, 230, 138, 0.24)'], [122, 22, 3, 'rgba(186, 230, 253, 0.20)']]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, -0.22, Math.PI + 0.15, Math.PI * 2 - 0.15); ctx.stroke();
  }
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.clip();
  const sphereLit = ctx.createRadialGradient(-42, -16, 12, -20, -6, 118);
  sphereLit.addColorStop(0, '#fef3c7'); sphereLit.addColorStop(0.48, 'rgba(217, 119, 6, 0.65)'); sphereLit.addColorStop(1, 'rgba(5, 11, 24, 0.96)');
  ctx.fillStyle = sphereLit; ctx.fillRect(-76, -76, 152, 152);
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, 74, Math.PI * 0.66, Math.PI * 1.44);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)'; ctx.lineWidth = 2.6; ctx.stroke();
  for (const [rx, ry, lw, col] of [[146, 28, 5, 'rgba(253, 230, 138, 0.40)'], [122, 22, 3, 'rgba(186, 230, 253, 0.30)']]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, -0.22, -0.15, Math.PI + 0.15); ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
  for (let i = 0; i < 36; i += 1) {
    ctx.beginPath(); ctx.arc((i * 157 + state.time * (14 + (i % 5) * 4)) % VIEW_WIDTH, 120 + ((i * 97 + Math.sin(state.time + i) * 18) % 340), 1.1 + (i % 2) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
}

function traceRidge(ctx, baseY, ampA, freqA, ampB, freqB, bottomY, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0, bottomY);
  for (let x = 0; x <= VIEW_WIDTH; x += 24) ctx.lineTo(x, baseY - Math.abs(Math.sin(x * freqA + 0.4)) * ampA - Math.sin(x * freqB) * ampB);
  ctx.lineTo(VIEW_WIDTH, bottomY); ctx.closePath(); ctx.fill();
}

function drawHorizonAndLandmarks(ctx, rover, site) {
  ctx.save();
  traceRidge(ctx, 425, 92, 0.0055, 26, 0.017, 520, 'rgba(12, 30, 56, 0.52)');
  const mist = ctx.createLinearGradient(0, 385, 0, 495);
  mist.addColorStop(0, 'rgba(103, 232, 249, 0)'); mist.addColorStop(0.65, 'rgba(103, 232, 249, 0.14)'); mist.addColorStop(1, 'rgba(15, 29, 51, 0.42)');
  ctx.fillStyle = mist; ctx.fillRect(0, 385, VIEW_WIDTH, 110);
  traceRidge(ctx, 452, 58, 0.011, 18, 0.025, 530, 'rgba(9, 20, 38, 0.74)');

  if (site.kind === 'ice' || site.kind === 'crystal') {
    for (const [cx, topY, lw, rw, slant] of [[668, 258, 42, 34, -0.18], [748, 302, 28, 32, 0.15], [612, 326, 22, 28, -0.12]]) {
      const by = 472, midX = cx + lw * slant;
      const litG = ctx.createLinearGradient(cx - lw, topY, cx, by);
      litG.addColorStop(0, 'rgba(240, 249, 255, 0.72)'); litG.addColorStop(1, 'rgba(56, 189, 248, 0.36)');
      fillPoly(ctx, [[cx - lw, by], [cx, topY], [midX, by]], litG);
      const shdG = ctx.createLinearGradient(cx, topY, cx + rw, by);
      shdG.addColorStop(0, 'rgba(14, 116, 144, 0.80)'); shdG.addColorStop(1, 'rgba(8, 47, 73, 0.88)');
      fillPoly(ctx, [[cx, topY], [cx + rw, by], [midX, by]], shdG);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.58)'; ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(cx - lw, by); ctx.lineTo(cx, topY); ctx.lineTo(cx + rw, by); ctx.moveTo(cx, topY); ctx.lineTo(midX, by); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(440, 466, 98, Math.PI, 0); ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(700, 415, 86, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  ctx.restore();
}

function drawLandedMothership(ctx, rover, time) {
  const sy = getTerrainY(rover.terrain, 215) - 18;
  ctx.save(); ctx.translate(215, sy);
  ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2.4; ctx.beginPath();
  for (const [x1, x2] of [[-26, -34], [0, 0], [26, 34]]) { ctx.moveTo(x1, 8); ctx.lineTo(x2, 22); }
  ctx.stroke();

  const glow = ctx.createRadialGradient(0, 14, 2, 0, 14, 42);
  glow.addColorStop(0, 'rgba(45, 212, 191, 0.35)'); glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 14, 42, 0, Math.PI * 2); ctx.fill();

  fillPoly(ctx, [[0, -48], [22, 6], [14, 14], [-14, 14], [-22, 6]], '#e2e8f0', '#0f172a', 1.6);
  for (const s of [-1, 1]) fillPoly(ctx, [[s * 12, -16], [s * 36, 4], [s * 18, 10]], '#c87a2b');
  ctx.fillStyle = '#fde047'; ctx.fillRect(-5, -24, 10, 5);
  ctx.fillStyle = Math.sin(time * 5) > 0 ? '#5eead4' : '#0f766e';
  ctx.beginPath(); ctx.arc(0, -52, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function traceSmoothTerrain(ctx, terrain, yOff) {
  ctx.beginPath(); ctx.moveTo(terrain[0].x, terrain[0].y + yOff);
  for (let i = 1; i < terrain.length - 1; i += 1) {
    const mx = (terrain[i].x + terrain[i + 1].x) * 0.5, my = (terrain[i].y + terrain[i + 1].y) * 0.5 + yOff;
    ctx.quadraticCurveTo(terrain[i].x, terrain[i].y + yOff, mx, my);
  }
  const last = terrain[terrain.length - 1]; ctx.lineTo(last.x, last.y + yOff);
}

function drawStratumLayer(ctx, terrain, yOff, fillColor, topStroke) {
  traceSmoothTerrain(ctx, terrain, yOff);
  ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT); ctx.lineTo(0, VIEW_HEIGHT); ctx.closePath();
  ctx.fillStyle = fillColor; ctx.fill();
  traceSmoothTerrain(ctx, terrain, yOff);
  ctx.strokeStyle = topStroke; ctx.lineWidth = 2.0; ctx.stroke();
}

function drawGeologicalStrata(ctx, rover, site, time) {
  ctx.save();
  drawStratumLayer(ctx, rover.terrain, 0, site.palette[0], 'rgba(224, 242, 254, 0.45)');
  drawStratumLayer(ctx, rover.terrain, 48, site.palette[1], 'rgba(45, 212, 191, 0.35)');
  drawStratumLayer(ctx, rover.terrain, 108, '#071120', 'rgba(212, 163, 89, 0.35)');

  for (let x = 70; x < VIEW_WIDTH - 90; x += 145) {
    const sy = getTerrainY(rover.terrain, x);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'; ctx.lineWidth = 1.4; ctx.beginPath();
    ctx.moveTo(x, sy + 56); ctx.quadraticCurveTo(x + 42, sy + 68, x + 85, sy + 72);
    ctx.moveTo(x + 20, sy + 124); ctx.quadraticCurveTo(x + 65, sy + 134, x + 110, sy + 138); ctx.stroke();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.16)'; ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(x + 48, sy + 20); ctx.lineTo(x + 62, sy + 44); ctx.lineTo(x + 54, sy + 64); ctx.stroke();
  }

  if (rover.beamTimer > 0) {
    const beamGrad = ctx.createLinearGradient(rover.x, rover.y - 10, rover.x, rover.y + 185);
    beamGrad.addColorStop(0, `rgba(45, 212, 191, ${Math.min(0.68, rover.beamTimer * 1.05)})`);
    beamGrad.addColorStop(0.55, 'rgba(45, 212, 191, 0.14)');
    beamGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
    fillPoly(ctx, [[rover.x - 10, rover.y - 6], [rover.x + 10, rover.y - 6], [rover.x + 118, rover.y + 185], [rover.x - 118, rover.y + 185]], beamGrad);
    drawBadge(ctx, rover.x, rover.y - 76, 'RESONANCE BEAM ACTIVE', '#5eead4', 'rgba(8, 15, 29, 0.88)', '#2dd4bf', 150);
  }

  const aligned = getAlignedNode(rover);
  if (aligned) {
    const ay = getTerrainY(rover.terrain, aligned.x) + aligned.depth;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(rover.x, rover.y - 6); ctx.lineTo(aligned.x, ay - 18); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.8; ctx.strokeRect(aligned.x - 21, ay - 21, 42, 42);
  }

  if (rover.drillTimer > 0) {
    const tx = rover.drillTargetX || rover.x, ty = getTerrainY(rover.terrain, tx) + 125, pulse = 0.72 + 0.28 * Math.sin(time * 28);
    for (const [col, w] of [[`rgba(45, 212, 191, ${0.42 * pulse})`, 16], [`rgba(251, 191, 36, ${0.9 * pulse})`, 5.5], ['#ffffff', 2.2]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(rover.x, rover.y - 6); ctx.lineTo(tx, ty); ctx.stroke();
    }
    const burst = ctx.createRadialGradient(tx, ty - 14, 2, tx, ty - 14, 38);
    burst.addColorStop(0, '#ffffff'); burst.addColorStop(0.4, 'rgba(253, 224, 71, 0.85)'); burst.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = burst; ctx.beginPath(); ctx.arc(tx, ty - 14, 38, 0, Math.PI * 2); ctx.fill();
    for (let s = 0; s < 10; s += 1) {
      const ang = -Math.PI * 0.85 + (s / 9) * Math.PI * 0.7, dist = 12 + ((s * 17 + time * 80) % 24);
      ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#5eead4';
      ctx.beginPath(); ctx.arc(tx + Math.cos(ang) * dist, ty - 16 + Math.sin(ang) * dist, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    drawBadge(ctx, rover.x, rover.beamTimer > 0 ? rover.y - 98 : rover.y - 76, 'LASER CORE DRILL · +30%', '#fde68a', 'rgba(124, 45, 18, 0.92)', '#fbbf24', 150);
  }

  for (const [dy, label, fg] of [[492, 'SURFACE REGOLITH · 0m', '#f3ebd8'], [548, 'RESONANT CRUST · 45m', '#5eead4'], [608, 'DEEP CORE RELIC · 110m', '#fde68a']]) {
    ctx.font = '800 9.5px "Segoe UI", sans-serif';
    const tw = ctx.measureText(label).width + 14;
    drawBadge(ctx, VIEW_WIDTH - 16 - tw * 0.5, dy, label, fg, 'rgba(8, 15, 29, 0.84)', 'rgba(212, 163, 89, 0.42)', tw);
  }
  ctx.restore();
}

function drawVentsAndPlumes(ctx, rover, site, time) {
  ctx.save();
  const isIce = site.kind === 'ice' || site.kind === 'crystal';
  for (const vent of rover.vents || []) {
    const vy = getTerrainY(rover.terrain, vent.x);
    if (!vent.active && !vent.warmup) {
      ctx.strokeStyle = isIce ? 'rgba(103, 232, 249, 0.45)' : 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 2.0; ctx.beginPath(); ctx.ellipse(vent.x, vy + 2, 14, 3.2, 0, 0, Math.PI * 2); ctx.stroke();
      continue;
    }
    ctx.fillStyle = vent.active ? (isIce ? '#0ea5e9' : '#f97316') : '#b45309';
    ctx.beginPath(); ctx.moveTo(vent.x - 16, vy + 4); ctx.quadraticCurveTo(vent.x, vy - 10, vent.x + 16, vy + 4); ctx.closePath(); ctx.fill();
    if (vent.active) {
      const cone = ctx.createLinearGradient(vent.x, vy, vent.x, vy - 135);
      cone.addColorStop(0, isIce ? 'rgba(186, 230, 253, 0.72)' : 'rgba(253, 224, 71, 0.72)');
      cone.addColorStop(0.5, isIce ? 'rgba(56, 189, 248, 0.28)' : 'rgba(251, 146, 60, 0.28)');
      cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
      fillPoly(ctx, [[vent.x - 7, vy - 2], [vent.x + 7, vy - 2], [vent.x + 42, vy - 135], [vent.x - 42, vy - 135]], cone);
      for (let p = 0; p < 12; p += 1) {
        const phase = ((p / 12 + time * 0.45) % 1), lift = phase * 126, spread = 6 + phase * 32;
        const px = vent.x + Math.sin(p * 2.4 + time * 3.5) * spread * 0.65, py = vy - 10 - lift, rad = 9 + phase * 18;
        const puff = ctx.createRadialGradient(px, py, 1, px, py, rad);
        puff.addColorStop(0, isIce ? `rgba(224, 242, 254, ${(1 - phase) * 0.48})` : `rgba(254, 240, 138, ${(1 - phase) * 0.48})`);
        puff.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = puff; ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
      }
      drawBadge(ctx, vent.x, vy - 150, isIce ? 'CRYO GEYSER' : 'THERMAL VENT', isIce ? '#67e8f9' : '#fde68a', 'rgba(8, 15, 29, 0.86)', 'rgba(212, 163, 89, 0.45)', 86);
    } else drawBadge(ctx, vent.x, vy - 22, 'VENT WARMUP', '#fde68a', 'rgba(8, 15, 29, 0.84)', 'rgba(212, 163, 89, 0.38)', 82);
  }
  ctx.restore();
}

function drawSeismicWavesAndRelics(ctx, rover, time) {
  ctx.save();
  for (const w of rover.seismicWaves) {
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0.1, Math.PI - 0.1);
    ctx.strokeStyle = `rgba(45, 212, 191, ${Math.max(0, w.life)})`; ctx.lineWidth = 2.4; ctx.stroke();
  }
  for (const node of rover.nodes) {
    const surfaceY = getTerrainY(rover.terrain, node.x), ny = surfaceY + node.depth;
    ctx.strokeStyle = node.scanned ? 'rgba(45, 212, 191, 0.45)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(node.x, surfaceY); ctx.lineTo(node.x, ny - 14); ctx.stroke(); ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(4, 9, 20, 0.65)'; ctx.beginPath(); ctx.ellipse(node.x, ny + 2, 24, 17, 0, 0, Math.PI * 2); ctx.fill();
    const glow = ctx.createRadialGradient(node.x, ny, 2, node.x, ny, 22);
    glow.addColorStop(0, node.isMutationNode ? 'rgba(253, 224, 71, 0.72)' : 'rgba(45, 212, 191, 0.65)'); glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(node.x, ny, 22, 0, Math.PI * 2); ctx.fill();

    const col = node.extracted ? '#86efac' : node.scanned ? (node.isMutationNode ? '#fbbf24' : '#2dd4bf') : '#64748b';
    for (const [dx, top, w] of [[-7, -9, 5], [0, -15, 6], [7, -10, 5]]) fillPoly(ctx, [[node.x + dx - w, ny + 7], [node.x + dx, ny + top], [node.x + dx + w, ny + 7]], col, '#e0f2fe', 0.9);
    if (node.isMutationNode) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 + 0.35 * Math.sin(time * 3)})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(node.x, ny, 16, 0, Math.PI * 2); ctx.stroke();
    }
    const tag = node.scanned ? `${node.label.toUpperCase()}${node.extracted ? ' ✓' : node.isMutationNode ? ' ★' : ''}` : 'UNSCANNED STRATUM [SPACE]';
    drawBadge(ctx, node.x, ny + 26, tag, node.isMutationNode ? '#fde68a' : '#f3ebd8', 'rgba(8, 15, 29, 0.88)', node.isMutationNode ? '#fbbf24' : 'rgba(212, 163, 89, 0.45)');
  }
  ctx.restore();
}

function drawArticulatedRover(ctx, rover, time) {
  ctx.save();
  const slope = Math.atan2(getTerrainY(rover.terrain, rover.x + 18) - getTerrainY(rover.terrain, rover.x - 18), 36);
  ctx.translate(rover.x, rover.y - 16); ctx.rotate(slope);
  const head = ctx.createLinearGradient(22 * rover.facing, -12, 165 * rover.facing, -10);
  head.addColorStop(0, 'rgba(253, 230, 138, 0.26)'); head.addColorStop(1, 'rgba(253, 230, 138, 0)');
  fillPoly(ctx, [[22 * rover.facing, -12], [165 * rover.facing, -38], [165 * rover.facing, 18]], head);

  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.6; ctx.beginPath();
  ctx.moveTo(-22, 10); ctx.lineTo(-10, -2); ctx.lineTo(0, 10); ctx.moveTo(0, -2); ctx.lineTo(22, 10); ctx.stroke();
  ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#091324'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(-29, -9, 58, 13, 4); ctx.fill(); ctx.stroke();
  fillPoly(ctx, [[-20, -9], [-16, -25], [10, -25], [22, -9]], '#f3ebd8', '#091324', 1.8);
  const f = rover.facing > 0 ? 1 : -1;
  fillPoly(ctx, [[f > 0 ? 4 : -14, -21], [f > 0 ? 15 : -4, -12], [f > 0 ? 4 : -14, -12]], '#2dd4bf');

  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-11, -25); ctx.lineTo(-15, -39); ctx.stroke();
  ctx.fillStyle = rover.beamTimer > 0 ? '#5eead4' : '#fbbf24'; ctx.beginPath(); ctx.arc(-15, -40, 4 + Math.sin(time * 5) * 0.6, 0, Math.PI * 2); ctx.fill();

  for (const wx of [-22, 0, 22]) {
    ctx.save(); ctx.translate(wx, 10); ctx.rotate(rover.wheelPhase);
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#d4a359'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

function drawRoverDust(ctx, rover) {
  ctx.save();
  for (const d of rover.dust) {
    ctx.fillStyle = `rgba(224, 242, 254, ${Math.max(0, d.life * 0.85)})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawBadge(ctx, cx, cy, text, fg, bg = 'rgba(8, 15, 29, 0.86)', border = 'rgba(212, 163, 89, 0.45)', minW = 0) {
  ctx.save(); ctx.font = '800 9.5px "Segoe UI", sans-serif';
  const w = Math.max(minW, ctx.measureText(text).width + 13);
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - 8, w, 16, 4); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, cy); ctx.restore();
}
