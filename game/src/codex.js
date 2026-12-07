// 右侧半透明暗曜石图鉴抽屉：航线效率柱状图、1:1 正圆星区雷达与里程碑核验日志
import { MUTATIONS, RING_SPECS, STAR_CENTER } from './config.js';
import { disc, lG } from './materials.js';
import { evaluateMilestones } from './milestones.js';

const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const byId = (id) => document.getElementById(id);
const kpi = (num, lbl, cls = '') => `<div class="codex-kpi-card"><div class="codex-kpi-num ${cls}">${num}</div><div class="codex-kpi-label">${lbl}</div></div>`;

export function renderCodexModal(state) {
  const modal = byId('codex-modal'); if (!modal) return;
  modal.classList.toggle('hidden', !state.codexOpen);
  if (!state.codexOpen) return;

  const surveyedCount = state.sites.filter((s) => s.surveyed).length, equiv = Math.max(1, state.fuelStats.directEquivalent);
  const saved = state.fuelStats.slingshotSaved, savedPct = Math.round((saved / equiv) * 100), daysLeft = Math.max(0, state.eclipseDays - Math.floor(state.day));
  byId('codex-kpis').innerHTML = kpi(state.data.toLocaleString('en-US'), 'ARCHIVE DATA', 'accent-teal') + kpi(`${surveyedCount}/${state.sites.length}`, 'SITES SURVEYED') + kpi(`${savedPct}% (${Math.round(saved)}u)`, 'WIND &amp; SLINGSHOT SAVED', 'accent-brass') + kpi(`${daysLeft}D LEFT`, 'TO ECLIPSE');

  const mutList = Object.values(MUTATIONS), mutUnlocked = mutList.filter((m) => state.mutations[m.id]).length;
  const mutHead = byId('codex-mut-head');
  if (mutHead) mutHead.textContent = `DISCOVERY → SHIP REFITS & ROUTE MUTATIONS (${mutUnlocked}/6)`;
  byId('codex-mutations').innerHTML = mutList.map((m) => {
    const un = Boolean(state.mutations[m.id]), src = state.sites.find((s) => s.mutationId === m.id);
    return `<div class="codex-mut-card${un ? '' : ' locked'}"><div class="codex-mut-title">${un ? '★ ' : '🔒 '}${esc(m.label)}</div><div class="codex-mut-effect">${esc(m.short)}</div><div class="codex-mut-src">${esc(src ? `${src.name} · Ring ${src.ring}` : 'Uncharted Space')}</div></div>`;
  }).join('');

  const ms = evaluateMilestones(state);
  byId('codex-rings').innerHTML = RING_SPECS.map((r) => `<div class="ring-bar-box"><span>RING ${r.id} (${r.yieldMult.toFixed(1)}×)</span> · <strong style="color:#f3ebd8;">${state.sites.filter((s) => s.ring === r.id && s.surveyed).length}/${state.sites.filter((s) => s.ring === r.id).length}</strong></div>`).join('');
  const logHead = byId('codex-log-head');
  if (logHead) logHead.innerHTML = `<span>VERIFIED LOG · GRADE ${esc(ms.grade)} (${ms.unlockedCount}/4)</span><span class="codex-medals">${ms.items.map((m) => `<span class="codex-medal${m.done ? ' done' : ''}">${m.done ? '✓' : '○'} ${esc(m.label)}</span>`).join('')}</span>`;
  byId('codex-log-table').innerHTML = state.discoveryLog.slice(0, 4).map((e) => `<div class="codex-log-cell"><div style="font-weight:900;color:#fde68a;">DAY ${e.day} · ${esc(e.siteName)}</div><div style="color:#cbd5e1;margin:1.5px 0;">${esc(e.headline)}</div><div style="font-weight:800;color:#5eead4;">${e.dataGain > 0 ? `+${e.dataGain} DATA · ` : ''}${esc(e.routeEffect)}</div></div>`).join('');
  drawFuelEfficiencyChart(state);
}

function drawFuelEfficiencyChart(state) {
  const canvas = byId('codex-chart'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#071120'; ctx.beginPath(); ctx.roundRect(0, 0, w, h, 8); ctx.fill();

  const actual = Math.max(4, Math.round(state.fuelStats.actualBurned)), saved = Math.max(0, Math.round(state.fuelStats.slingshotSaved));
  const direct = Math.max(10, actual + saved), harvested = Math.max(0, Math.round(state.fuelStats.coronaHarvested)), maxVal = Math.max(direct, actual, saved, harvested, 40);
  const bars = [
    ['DIRECT', direct, '#94a3b8', '#334155', '#e2e8f0'], ['BURNED', actual, '#fbbf24', '#78350f', '#fef08a'],
    ['SAVED', saved, '#5eead4', '#0f766e', '#ccfbf1'], ['CORONA+', harvested, '#7dd3fc', '#0369a1', '#e0f2fe'],
  ];

  const chartW = 352;
  ctx.strokeStyle = 'rgba(212,163,89,0.14)'; ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i += 1) { const gy = 18 + ((h - 42) * i) / 4; ctx.beginPath(); ctx.moveTo(12, gy); ctx.lineTo(chartW - 12, gy); ctx.stroke(); }

  const slotW = (chartW - 24) / bars.length, baseLine = h - 22, maxH = h - 46;
  bars.forEach(([label, val, c0, c1, cap], idx) => {
    const bw = 44, bx = 12 + idx * slotW + (slotW - bw) * 0.5, bh = Math.max(6, (val / maxVal) * maxH), by = baseLine - bh;
    ctx.fillStyle = lG(ctx, bx, by, bx, baseLine, [[0, c0], [1, c1]]); ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, [4, 4, 0, 0]); ctx.fill();
    ctx.fillStyle = cap; ctx.fillRect(bx + 2, by, bw - 4, 2); ctx.textAlign = 'center';
    ctx.font = '800 11px Consolas,"Cascadia Mono",monospace'; ctx.fillStyle = '#f3ebd8'; ctx.fillText(`${val}u`, bx + bw / 2, by - 6);
    ctx.font = '800 8px Consolas,"Cascadia Mono",monospace'; ctx.fillStyle = '#9eb0c7'; ctx.fillText(label, bx + bw / 2, baseLine + 12);
  });

  const rx = 456, ry = h * 0.54, scale = 0.058;
  ctx.strokeStyle = 'rgba(212,163,89,0.30)'; ctx.strokeRect(364, 8, w - 372, h - 16);
  ctx.strokeStyle = 'rgba(212,163,89,0.14)'; ctx.beginPath(); ctx.moveTo(rx - 52, ry); ctx.lineTo(rx + 52, ry); ctx.moveTo(rx, ry - 48); ctx.lineTo(rx, ry + 48); ctx.stroke();
  for (const rSpec of RING_SPECS) { ctx.beginPath(); ctx.arc(rx, ry, rSpec.radius * scale, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(212,195,163,0.28)'; ctx.lineWidth = 1; ctx.stroke(); }
  for (const leg of state.routeHistory || []) { ctx.beginPath(); ctx.moveTo(rx + (leg.x1 - STAR_CENTER.x) * scale, ry + ((leg.y1 - STAR_CENTER.y) / 0.84) * scale); ctx.lineTo(rx + (leg.x2 - STAR_CENTER.x) * scale, ry + ((leg.y2 - STAR_CENTER.y) / 0.84) * scale); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.4; ctx.stroke(); }
  for (const s of state.sites) disc(ctx, rx + (s.x - STAR_CENTER.x) * scale, ry + ((s.y - STAR_CENTER.y) / 0.84) * scale, s.triangulated ? 3.2 : s.surveyed ? 2.8 : 2, s.surveyed ? '#2dd4bf' : s.scanned ? '#fde68a' : 'rgba(148,163,184,0.42)');
  disc(ctx, rx, ry, 4, '#fef08a');
  ctx.font = '800 8.5px "Segoe UI",sans-serif'; ctx.fillStyle = '#fde68a'; ctx.textAlign = 'center'; ctx.fillText('3-RING RADAR', rx, 20);
}
