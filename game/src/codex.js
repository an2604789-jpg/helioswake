// 右侧半透明暗曜石图鉴抽屉：航线效率柱状图、1:1 正圆星区雷达与里程碑核验日志
import { MUTATIONS, RING_SPECS, STAR_CENTER } from './config.js';
import { evaluateMilestones } from './milestones.js';

const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** 同步并渲染右侧 Obsidian Glass Codex 抽屉 */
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
    <div class="codex-kpi-card"><div class="codex-kpi-num accent-teal">${state.data.toLocaleString('en-US')}</div><div class="codex-kpi-label">ARCHIVE DATA</div></div>
    <div class="codex-kpi-card"><div class="codex-kpi-num">${surveyedCount}/${state.sites.length}</div><div class="codex-kpi-label">SITES SURVEYED</div></div>
    <div class="codex-kpi-card"><div class="codex-kpi-num accent-brass">${savedPct}% (${Math.round(saved)}u)</div><div class="codex-kpi-label">WIND &amp; SLINGSHOT SAVED</div></div>
    <div class="codex-kpi-card"><div class="codex-kpi-num">${daysLeft}D LEFT</div><div class="codex-kpi-label">TO ECLIPSE</div></div>`;

  const mutList = Object.values(MUTATIONS);
  const mutUnlocked = mutList.filter((m) => state.mutations[m.id]).length;
  const mutHead = document.getElementById('codex-mut-head');
  if (mutHead) mutHead.textContent = `DISCOVERY → SHIP REFITS & ROUTE MUTATIONS (${mutUnlocked}/6)`;
  document.getElementById('codex-mutations').innerHTML = mutList.map((m) => {
    const unlocked = Boolean(state.mutations[m.id]);
    const src = state.sites.find((s) => s.mutationId === m.id);
    return `
      <div class="codex-mut-card${unlocked ? '' : ' locked'}">
        <div class="codex-mut-title">${unlocked ? '★ ' : '🔒 '}${esc(m.label)}</div>
        <div class="codex-mut-effect">${esc(m.short)}</div>
        <div class="codex-mut-src">${esc(src ? `${src.name} · Ring ${src.ring}` : 'Uncharted Space')}</div>
      </div>`;
  }).join('');

  const ms = evaluateMilestones(state);
  document.getElementById('codex-rings').innerHTML = RING_SPECS.map((r) => {
    const ringSites = state.sites.filter((s) => s.ring === r.id);
    const done = ringSites.filter((s) => s.surveyed).length;
    return `<div class="ring-bar-box"><span>RING ${r.id} (${r.yieldMult.toFixed(1)}×)</span> · <strong style="color:#f3ebd8;">${done}/${ringSites.length}</strong></div>`;
  }).join('');

  const logHead = document.getElementById('codex-log-head');
  if (logHead) {
    const feat = ms.items.map((m) => `<span class="codex-medal${m.done ? ' done' : ''}">${m.done ? '✓' : '○'} ${esc(m.label)}</span>`).join('');
    logHead.innerHTML = `<span>VERIFIED LOG · GRADE ${esc(ms.grade)} (${ms.unlockedCount}/4)</span><span class="codex-medals">${feat}</span>`;
  }

  document.getElementById('codex-log-table').innerHTML = state.discoveryLog.slice(0, 4).map((e) => `
    <div class="codex-log-cell">
      <div style="font-weight:900;color:#fde68a;">DAY ${e.day} · ${esc(e.siteName)}</div>
      <div style="color:#cbd5e1;margin:1.5px 0;">${esc(e.headline)}</div>
      <div style="font-weight:800;color:#5eead4;">${e.dataGain > 0 ? `+${e.dataGain} DATA · ` : ''}${esc(e.routeEffect)}</div>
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

  ctx.fillStyle = '#071120';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 8);
  ctx.fill();

  const actual = Math.max(4, Math.round(state.fuelStats.actualBurned));
  const saved = Math.max(0, Math.round(state.fuelStats.slingshotSaved));
  const direct = Math.max(10, actual + saved);
  const harvested = Math.max(0, Math.round(state.fuelStats.coronaHarvested));
  const maxVal = Math.max(direct, actual, saved, harvested, 40);

  const bars = [
    { label: 'DIRECT', value: direct, color: '#64748b' },
    { label: 'BURNED', value: actual, color: '#d97706' },
    { label: 'SAVED', value: saved, color: '#2dd4bf' },
    { label: 'CORONA+', value: harvested, color: '#38bdf8' },
  ];

  const chartW = 352;
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i += 1) {
    const gy = 20 + ((h - 46) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(12, gy);
    ctx.lineTo(chartW - 12, gy);
    ctx.stroke();
  }

  const slotW = (chartW - 24) / bars.length;
  const baseLine = h - 22;
  const maxH = h - 46;
  bars.forEach((b, idx) => {
    const bw = 44;
    const bx = 12 + idx * slotW + (slotW - bw) * 0.5;
    const bh = Math.max(6, (b.value / maxVal) * maxH);
    const by = baseLine - bh;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, [4, 4, 0, 0]);
    ctx.fill();
    ctx.font = '900 11.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#f3ebd8';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.value}u`, bx + bw / 2, by - 6);
    ctx.font = '800 8.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#9eb0c7';
    ctx.fillText(b.label, bx + bw / 2, baseLine + 12);
  });

  // 右侧 1:1 正圆 3-Ring Frontier Radar
  const rx = 456;
  const ry = h * 0.54;
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.30)';
  ctx.strokeRect(364, 8, w - 372, h - 16);

  const scale = 0.058;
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
    ctx.fillStyle = s.surveyed ? '#2dd4bf' : s.scanned ? '#fde68a' : 'rgba(148, 163, 184, 0.42)';
    ctx.beginPath();
    ctx.arc(sx, sy, s.triangulated ? 3.2 : s.surveyed ? 2.8 : 2.0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(rx, ry, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '800 8.5px "Segoe UI", sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.fillText('3-RING RADAR', rx, 20);
}
