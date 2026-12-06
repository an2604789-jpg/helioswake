// 行星地表探测车横截面视口：天体地平线、三层地质剖面、对齐框与激光钻芯束、震波光锥与六轮探测车
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { getAlignedNode, getTerrainY } from './rover.js';

/** 渲染行星地表地质勘探全景 */
export function renderRoverView(ctx, state) {
  const rover = state.rover;
  if (!rover) return;
  const site = state.sites.find((s) => s.id === rover.siteId) || state.sites[0];

  ctx.save();
  drawPlanetarySky(ctx, state, site);
  drawHorizonSilhouettes(ctx, site);
  drawGeologicalStrata(ctx, rover, site, state.time);
  drawVentsAndPlumes(ctx, rover, site);
  drawSeismicWavesAndNodes(ctx, rover, state.time);
  drawRoverVehicle(ctx, rover, state.time);
  drawRoverDust(ctx, rover);
  ctx.restore();
}

function drawPlanetarySky(ctx, state, site) {
  const grad = ctx.createLinearGradient(0, 60, 0, 520);
  grad.addColorStop(0, '#0a1728');
  grad.addColorStop(0.58, site.palette[1]);
  grad.addColorStop(1, site.palette[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // 地表星空微光
  ctx.fillStyle = 'rgba(255, 251, 235, 0.72)';
  for (let i = 0; i < 42; i += 1) {
    const sx = ((i * 197 + state.seed * 31) % 1200) + 40;
    const sy = ((i * 89 + state.seed * 17) % 210) + 74;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) * 0.5 + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 天空中高悬的恒星与远景伴星，瞬间建立太空行星既视感
  const sunGlow = ctx.createRadialGradient(210, 210, 12, 210, 210, 130);
  sunGlow.addColorStop(0, '#fffbeb');
  sunGlow.addColorStop(0.35, 'rgba(251, 191, 36, 0.72)');
  sunGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(210, 210, 130, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(210, 210, 34, 0, Math.PI * 2);
  ctx.fill();

  // 远景大环行星剪影
  ctx.save();
  ctx.translate(980, 215);
  ctx.fillStyle = 'rgba(247, 241, 227, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 108, 20, -0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHorizonSilhouettes(ctx, site) {
  ctx.save();
  ctx.fillStyle = 'rgba(11, 24, 41, 0.38)';
  ctx.beginPath();
  ctx.moveTo(0, 540);
  for (let x = 0; x <= VIEW_WIDTH; x += 48) {
    const peak = site.kind === 'crystal' || site.kind === 'ice'
      ? Math.abs(Math.sin(x * 0.015)) * 96
      : Math.sin(x * 0.009 + 1.2) * 44 + 50;
    ctx.lineTo(x, 455 - peak);
  }
  ctx.lineTo(VIEW_WIDTH, 540);
  ctx.closePath();
  ctx.fill();

  // 按行星类别绘制高辨识度远景奇观地标轮廓
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.22)';
  ctx.fillStyle = 'rgba(15, 29, 49, 0.56)';
  ctx.lineWidth = 2;
  if (site.kind === 'ice' || site.kind === 'crystal') {
    // 远景双子晶塔与冰拱门
    ctx.beginPath();
    ctx.moveTo(640, 468);
    ctx.lineTo(680, 292);
    ctx.lineTo(724, 468);
    ctx.moveTo(735, 468);
    ctx.lineTo(772, 336);
    ctx.lineTo(808, 468);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(430, 450, 92, Math.PI, 0);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.28)';
    ctx.lineWidth = 10;
    ctx.stroke();
  } else if (site.kind === 'relic' || site.kind === 'zenith') {
    ctx.beginPath();
    ctx.arc(710, 390, 96, Math.PI * 1.08, Math.PI * 1.92);
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillRect(704, 304, 12, 160);
  } else if (site.kind === 'biome') {
    ctx.beginPath();
    ctx.arc(680, 450, 118, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  } else if (site.kind === 'volcanic') {
    ctx.beginPath();
    ctx.moveTo(610, 468);
    ctx.lineTo(676, 332);
    ctx.lineTo(724, 332);
    ctx.lineTo(790, 468);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBadge(ctx, cx, cy, text, fg, bg = 'rgba(11, 24, 41, 0.88)', border = 'rgba(212, 195, 163, 0.48)', minW = 0) {
  ctx.save();
  ctx.font = '800 9.5px "Segoe UI", sans-serif';
  const w = Math.max(minW, ctx.measureText(text).width + 14);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 8.5, w, 17, 4);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function drawVentsAndPlumes(ctx, rover, site) {
  const vents = rover.vents || [];
  if (vents.length === 0) return;
  ctx.save();
  for (const vent of vents) {
    const vy = getTerrainY(rover.terrain, vent.x);
    // 喷口裂隙发光底座
    ctx.fillStyle = vent.active ? '#f97316' : vent.warmup ? '#fbbf24' : '#334155';
    ctx.beginPath();
    ctx.moveTo(vent.x - 19, vy + 4);
    ctx.lineTo(vent.x - 9, vy - 7);
    ctx.lineTo(vent.x + 9, vy - 7);
    ctx.lineTo(vent.x + 19, vy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (vent.active) {
      const col = site.kind === 'ice' ? 'rgba(103, 232, 249,' : 'rgba(251, 146, 60,';
      const pGrad = ctx.createLinearGradient(vent.x, vy - 6, vent.x, vy - 140);
      pGrad.addColorStop(0, `${col} 0.92)`);
      pGrad.addColorStop(0.55, `${col} 0.45)`);
      pGrad.addColorStop(1, `${col} 0)`);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(vent.x - 8, vy - 6);
      ctx.lineTo(vent.x - 30, vy - 140);
      ctx.lineTo(vent.x + 30, vy - 140);
      ctx.lineTo(vent.x + 8, vy - 6);
      ctx.closePath();
      ctx.fill();

      // 核心亮柱与高对比标签
      ctx.fillStyle = site.kind === 'ice' ? 'rgba(224, 242, 254, 0.85)' : 'rgba(254, 240, 138, 0.85)';
      ctx.beginPath();
      ctx.moveTo(vent.x - 3, vy - 6);
      ctx.lineTo(vent.x - 10, vy - 98);
      ctx.lineTo(vent.x + 10, vy - 98);
      ctx.lineTo(vent.x + 3, vy - 6);
      ctx.closePath();
      ctx.fill();

      drawBadge(ctx, vent.x, vy - 148, site.kind === 'ice' ? 'CRYO GEYSER' : 'THERMAL VENT', site.kind === 'ice' ? '#67e8f9' : '#fde68a', 'rgba(11, 24, 41, 0.88)', 'rgba(212, 195, 163, 0.45)', 88);
    } else if (vent.warmup) {
      drawBadge(ctx, vent.x, vy - 20, 'VENT WARMUP', '#fde68a', 'rgba(11, 24, 41, 0.82)', 'rgba(212, 195, 163, 0.35)', 84);
    }
  }
  ctx.restore();
}

function drawGeologicalStrata(ctx, rover, site, time) {
  ctx.save();
  // 第一层：地表风化岩层
  drawStratumLayer(ctx, rover.terrain, 0, site.palette[0], 'rgba(255,255,255,0.28)');
  // 第二层：中层共振地壳
  drawStratumLayer(ctx, rover.terrain, 44, site.palette[1], 'rgba(51, 214, 200, 0.25)');
  // 第三层：深核基岩层
  drawStratumLayer(ctx, rover.terrain, 102, '#0d192b', 'rgba(251, 191, 36, 0.25)');

  // 探测车向下扫描锥光束
  if (rover.beamTimer > 0) {
    const beamAlpha = Math.min(0.8, rover.beamTimer * 1.1);
    const beamGrad = ctx.createLinearGradient(rover.x, rover.y - 10, rover.x, rover.y + 185);
    beamGrad.addColorStop(0, `rgba(51, 214, 200, ${beamAlpha})`);
    beamGrad.addColorStop(1, 'rgba(51, 214, 200, 0.04)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(rover.x - 10, rover.y - 6);
    ctx.lineTo(rover.x + 10, rover.y - 6);
    ctx.lineTo(rover.x + 115, rover.y + 185);
    ctx.lineTo(rover.x - 115, rover.y + 185);
    ctx.closePath();
    ctx.fill();

    // 扫描基准网格弧线与共振锁定提示
    ctx.strokeStyle = `rgba(153, 246, 228, ${beamAlpha})`;
    ctx.lineWidth = 2;
    const sweepR = 40 + ((1 - rover.beamTimer) * 140);
    ctx.beginPath();
    ctx.arc(rover.x, rover.y + 4, sweepR, 0.25, Math.PI - 0.25);
    ctx.stroke();

    drawBadge(ctx, rover.x, rover.y - 75, 'RESONANCE BEAM ACTIVE', '#5eead4', 'rgba(11, 24, 41, 0.90)', '#33d6c8', 156);
  }

  const aligned = getAlignedNode(rover);
  if (aligned) {
    const ay = getTerrainY(rover.terrain, aligned.x) + aligned.depth;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(rover.x, rover.y - 6);
    ctx.lineTo(aligned.x, ay - 16);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.strokeRect(aligned.x - 19, ay - 19, 38, 38);
  }

  if (rover.drillTimer > 0) {
    const tx = rover.drillTargetX || rover.x;
    const ty = getTerrainY(rover.terrain, tx) + 125;
    const pulse = 0.72 + 0.28 * Math.sin(time * 28);
    for (const [col, w] of [[`rgba(51, 214, 200, ${0.42 * pulse})`, 14], [`rgba(251, 191, 36, ${0.9 * pulse})`, 5], ['#ffffff', 2]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(rover.x, rover.y - 6);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    const burst = ctx.createRadialGradient(tx, ty - 14, 2, tx, ty - 14, 34);
    burst.addColorStop(0, '#fffbeb');
    burst.addColorStop(0.45, 'rgba(251, 191, 36, 0.8)');
    burst.addColorStop(1, 'rgba(51, 214, 200, 0)');
    ctx.fillStyle = burst;
    ctx.beginPath();
    ctx.arc(tx, ty - 14, 34, 0, Math.PI * 2);
    ctx.fill();
    drawBadge(ctx, rover.x, rover.beamTimer > 0 ? rover.y - 97 : rover.y - 75, 'LASER CORE DRILL · +30%', '#fef08a', 'rgba(124, 45, 18, 0.94)', '#fde047', 152);
  }

  // 中下层地质脉络斜纹质感
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.2;
  for (let x = 80; x < VIEW_WIDTH - 120; x += 170) {
    const sy = getTerrainY(rover.terrain, x);
    ctx.beginPath();
    ctx.moveTo(x, sy + 56);
    ctx.lineTo(x + 95, sy + 72);
    ctx.moveTo(x + 25, sy + 118);
    ctx.lineTo(x + 115, sy + 132);
    ctx.stroke();
  }

  // 右侧地层深度标尺（深色高对比底衬胶囊，避免亮青/暖橙行星地形吞字）
  const depthLabels = [
    { y: 492, text: 'SURFACE REGOLITH · 0m', fg: '#f7f1e3' },
    { y: 546, text: 'RESONANT CRUST · 45m', fg: '#5eead4' },
    { y: 604, text: 'DEEP CORE RELIC · 110m', fg: '#fde68a' },
  ];
  ctx.font = '800 10px "Segoe UI", sans-serif';
  for (const dl of depthLabels) {
    const tw = ctx.measureText(dl.text).width + 14;
    const rx = VIEW_WIDTH - 20 - tw;
    ctx.fillStyle = 'rgba(11, 24, 41, 0.88)';
    ctx.beginPath();
    ctx.roundRect(rx, dl.y - 10, tw, 18, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 195, 163, 0.48)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = dl.fg;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(dl.text, VIEW_WIDTH - 27, dl.y - 1);
  }
  ctx.restore();
}

function drawStratumLayer(ctx, terrain, yOffset, fillColor, topStroke) {
  ctx.beginPath();
  ctx.moveTo(terrain[0].x, terrain[0].y + yOffset);
  for (let i = 1; i < terrain.length; i += 1) {
    ctx.lineTo(terrain[i].x, terrain[i].y + yOffset);
  }
  ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT);
  ctx.lineTo(0, VIEW_HEIGHT);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(terrain[0].x, terrain[0].y + yOffset);
  for (let i = 1; i < terrain.length; i += 1) {
    ctx.lineTo(terrain[i].x, terrain[i].y + yOffset);
  }
  ctx.strokeStyle = topStroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSeismicWavesAndNodes(ctx, rover, time) {
  ctx.save();
  for (const w of rover.seismicWaves) {
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0.1, Math.PI - 0.1);
    ctx.strokeStyle = `rgba(94, 234, 212, ${Math.max(0, w.life)})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  for (const node of rover.nodes) {
    const surfaceY = getTerrainY(rover.terrain, node.x);
    const ny = surfaceY + node.depth;

    // 垂向钻探参考虚线
    ctx.strokeStyle = node.scanned ? 'rgba(94, 234, 212, 0.45)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(node.x, surfaceY);
    ctx.lineTo(node.x, ny - 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // 矿脉/遗迹节点晶簇
    const glow = node.isMutationNode ? '#fbbf24' : '#33d6c8';
    ctx.fillStyle = node.extracted ? '#86efac' : node.scanned ? glow : 'rgba(100, 116, 139, 0.7)';
    ctx.beginPath();
    ctx.moveTo(node.x, ny - 13);
    ctx.lineTo(node.x + 12, ny);
    ctx.lineTo(node.x, ny + 13);
    ctx.lineTo(node.x - 12, ny);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f7f1e3';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const tag = node.scanned
      ? `${node.label.toUpperCase()}${node.extracted ? ' ✓' : node.isMutationNode ? ' ★' : ''}`
      : `UNSCANNED STRATUM [SPACE]`;

    drawBadge(
      ctx,
      node.x,
      ny + 27,
      tag,
      node.isMutationNode ? '#fde68a' : '#f7f1e3',
      node.isMutationNode && node.scanned ? '#7c2d12' : 'rgba(11, 24, 41, 0.88)',
      node.isMutationNode ? '#fbbf24' : 'rgba(212, 195, 163, 0.5)',
    );
  }
  ctx.restore();
}

function drawRoverVehicle(ctx, rover, time) {
  ctx.save();
  const yLeft = getTerrainY(rover.terrain, rover.x - 18);
  const yRight = getTerrainY(rover.terrain, rover.x + 18);
  const slope = Math.atan2(yRight - yLeft, 36);

  ctx.translate(rover.x, rover.y - 16);
  ctx.rotate(slope);

  // 前照灯光锥
  ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
  ctx.beginPath();
  ctx.moveTo(22 * rover.facing, -12);
  ctx.lineTo(145 * rover.facing, -34);
  ctx.lineTo(145 * rover.facing, 18);
  ctx.closePath();
  ctx.fill();

  // 底盘与象牙白观测舱
  ctx.fillStyle = '#c87a2b';
  ctx.strokeStyle = '#132035';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-28, -8, 56, 14, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f7f1e3';
  ctx.beginPath();
  ctx.roundRect(-18, -24, 34, 17, 5);
  ctx.fill();
  ctx.stroke();

  // 驾驶窗与雷达天线
  ctx.fillStyle = '#33d6c8';
  ctx.fillRect(rover.facing > 0 ? 4 : -14, -20, 10, 7);

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -24);
  ctx.lineTo(-14, -38);
  ctx.stroke();
  ctx.fillStyle = rover.beamTimer > 0 ? '#33d6c8' : '#fbbf24';
  ctx.beginPath();
  ctx.arc(-14, -39, 4 + Math.sin(time * 5) * 0.6, 0, Math.PI * 2);
  ctx.fill();

  // 三组六轮机械轮
  for (const wx of [-22, 0, 22]) {
    ctx.save();
    ctx.translate(wx, 10);
    ctx.rotate(rover.wheelPhase);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#d4c3a3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.strokeStyle = '#c87a2b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawRoverDust(ctx, rover) {
  ctx.save();
  for (const d of rover.dust) {
    ctx.fillStyle = `rgba(247, 241, 227, ${Math.max(0, d.life * 0.9)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
