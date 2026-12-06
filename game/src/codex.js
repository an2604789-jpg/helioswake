// 发现图鉴、航线效率总览、里程碑成就与 Frontier 迷你雷达（真实数据统计）
import { MUTATIONS, RING_SPECS, STAR_CENTER } from './config.js';
import { evaluateMilestones } from './milestones.js';

const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** 同步 Codex 弹窗数据与燃料策略图表 */
export function renderCodexModal(state) {
  const modal = document.getElementById('codex-modal');
  if (!modal) return;
  modal.classList.toggle('hidden', !state.codexOpen);
  if (!state.codexOpen) return;

  const surveyedCount = state.sites.filter((s) => s.surveyed).length;
  const equiv = Math.max(1, state.fuelStats.directEquivalent);
  const saved = state.fuelStats.slingshotSaved;
  const savedPct = Math.round((saved / equiv) * 100);
  const daysLeft = Math.max(0, state.eclipseDays - Math.floor(state.day));

  document.getElementById('codex-kpis').innerHTML = `
    <div class="codex-kpi-card"><div class="codex-kpi-num accent-teal">${state.data.toLocaleString('en-US')}</div><div class="codex-kpi-label">ARCHIVE DATA SCORE</div></div>
    <div class="codex-kpi-card"><div class="codex-kpi-num">${surveyedCount}/${state.sites.length}</div><div class="codex-kpi-label">CELESTIAL SITES SURVEYED</div></div>
    <div class="codex-kpi-card"><div class="codex-kpi-num accent-brass">${savedPct}% (${Math.round(saved)}u)</div><div class="codex-kpi-label">SLINGSHOT &amp; WIND FUEL SAVED</div></div>
    <div class="codex-kpi-card"><div class="codex-kpi-num">${daysLeft}D LEFT</div><div class="codex-kpi-label">UNTIL TOTAL ECLIPSE</div></div>`;

  document.getElementById('codex-mutations').innerHTML = Object.values(MUTATIONS).map((m) => {
    const unlocked = Boolean(state.mutations[m.id]);
    const src = state.sites.find((s) => s.mutationId === m.id);
    return `
      <div class="codex-mut-card${unlocked ? '' : ' locked'}">
        <div class="codex-mut-title">${unlocked ? '★ ' : '🔒 '}${esc(m.label)}</div>
        <div class="codex-mut-effect">${esc(m.detail)}</div>
        <div style="font-size:10px;color:#4b5a72;margin-top:3px;font-weight:700;">Source: ${esc(src ? `${src.name} (Ring ${src.ring})` : 'Deep Space')}</div>
      </div>`;
  }).join('');

  const ms = evaluateMilestones(state);
  document.getElementById('codex-rings').innerHTML = RING_SPECS.map((r) => {
    const ringSites = state.sites.filter((s) => s.ring === r.id);
    const done = ringSites.filter((s) => s.surveyed).length;
    return `<div class="ring-bar-box"><div style="color:#935315;">RING ${r.id} (${r.yieldMult.toFixed(1)}× YIELD)</div><div style="font-size:14px;font-weight:900;color:#132035;">${done}/${ringSites.length} SURVEYED</div></div>`;
  }).join('');

  const logPanelHeader = document.querySelector('.codex-log-full h3');
  if (logPanelHeader) {
    const shown = Math.min(6, state.discoveryLog.length);
    const feat = ms.items.map((m) => `${m.done ? '✓' : '○'} ${m.label}`).join(' · ');
    logPanelHeader.textContent = `VERIFIED SURVEY LOG (${shown}/${state.discoveryLog.length}) · GRADE ${ms.grade} (${ms.unlockedCount}/4): ${feat}`;
  }

  document.getElementById('codex-log-table').innerHTML = state.discoveryLog.slice(0, 6).map((e) => `
    <div class="codex-log-cell">
      <div style="font-weight:900;color:#132035;">DAY ${e.day} · ${esc(e.siteName)}</div>
      <div style="color:#4b5a72;margin:2px 0;">${esc(e.headline)}</div>
      <div style="font-weight:800;color:#0f766e;">${e.dataGain > 0 ? `+${e.dataGain} DATA · ` : ''}${esc(e.routeEffect)}</div>
    </div>`).join('');

  drawFuelEfficiencyChart(state);
}

function drawFuelEfficiencyChart(state) {
  const canvas = document.getElementById('codex-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#fbf7ee';
  ctx.fillRect(0, 0, w, h);

  const actual = Math.max(4, Math.round(state.fuelStats.actualBurned));
  const saved = Math.max(0, Math.round(state.fuelStats.slingshotSaved));
  const direct = Math.max(10, actual + saved);
  const harvested = Math.max(0, Math.round(state.fuelStats.coronaHarvested));
  const maxVal = Math.max(direct, actual, saved, harvested, 40);

  const bars = [
    { label: 'DIRECT', value: direct, color: '#94a3b8' },
    { label: 'BURNED', value: actual, color: '#c87a2b' },
    { label: 'SAVED', value: saved, color: '#148f8a' },
    { label: 'CORONA+', value: harvested, color: '#0284c7' },
  ];

  const chartW = 308;
  ctx.strokeStyle = 'rgba(19, 32, 53, 0.10)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i += 1) {
    const gy = 24 + ((h - 54) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(10, gy);
    ctx.lineTo(chartW - 10, gy);
    ctx.stroke();
  }

  const slotW = (chartW - 20) / bars.length;
  const baseLine = h - 22;
  const maxH = h - 50;
  bars.forEach((b, idx) => {
    const bw = 44;
    const bx = 10 + idx * slotW + (slotW - bw) * 0.5;
    const bh = Math.max(6, (b.value / maxVal) * maxH);
    const by = baseLine - bh;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, [5, 5, 0, 0]);
    ctx.fill();
    ctx.font = '900 12.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#132035';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.value}u`, bx + bw / 2, by - 7);
    ctx.font = '800 9.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#4b5a72';
    ctx.fillText(b.label, bx + bw / 2, baseLine + 13);
  });

  const rx = 406;
  const ry = h * 0.53;
  ctx.fillStyle = '#0b1829';
  ctx.beginPath();
  ctx.roundRect(316, 6, w - 322, h - 12, 8);
  ctx.fill();

  const scale = 0.068;
  for (const rSpec of RING_SPECS) {
    ctx.beginPath();
    ctx.arc(rx, ry, rSpec.radius * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212, 195, 163, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const leg of state.routeHistory || []) {
    ctx.beginPath();
    ctx.moveTo(rx + (leg.x1 - STAR_CENTER.x) * scale, ry + ((leg.y1 - STAR_CENTER.y) / 0.84) * scale);
    ctx.lineTo(rx + (leg.x2 - STAR_CENTER.x) * scale, ry + ((leg.y2 - STAR_CENTER.y) / 0.84) * scale);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (const s of state.sites) {
    const sx = rx + (s.x - STAR_CENTER.x) * scale;
    const sy = ry + ((s.y - STAR_CENTER.y) / 0.84) * scale;
    ctx.fillStyle = s.surveyed ? '#33d6c8' : s.scanned ? '#fde68a' : 'rgba(148, 163, 184, 0.45)';
    ctx.beginPath();
    ctx.arc(sx, sy, s.triangulated ? 3.5 : s.surveyed ? 3.1 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '800 9px "Segoe UI", sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.fillText('3-RING FRONTIER RADAR', rx, 19);
}
