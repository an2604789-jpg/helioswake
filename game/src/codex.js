// 发现图鉴与航线效率总览 Codex 面板（真实数据统计 + Canvas 对比柱状图）
import { MUTATIONS, RING_SPECS } from './config.js';

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** 同步并绘制 Codex 弹窗数据与燃料策略图表 */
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
    <div class="codex-kpi-card">
      <div class="codex-kpi-num accent-teal">${state.data.toLocaleString('en-US')}</div>
      <div class="codex-kpi-label">ARCHIVE DATA SCORE</div>
    </div>
    <div class="codex-kpi-card">
      <div class="codex-kpi-num">${surveyedCount}/${state.sites.length}</div>
      <div class="codex-kpi-label">CELESTIAL SITES SURVEYED</div>
    </div>
    <div class="codex-kpi-card">
      <div class="codex-kpi-num accent-brass">${savedPct}% (${Math.round(saved)}u)</div>
      <div class="codex-kpi-label">SLINGSHOT &amp; WIND FUEL SAVED</div>
    </div>
    <div class="codex-kpi-card">
      <div class="codex-kpi-num">${daysLeft}D LEFT</div>
      <div class="codex-kpi-label">UNTIL TOTAL ECLIPSE</div>
    </div>
  `;

  document.getElementById('codex-mutations').innerHTML = Object.values(MUTATIONS)
    .map((m) => {
      const unlocked = Boolean(state.mutations[m.id]);
      const sourceSite = state.sites.find((s) => s.mutationId === m.id);
      return `
        <div class="codex-mut-card${unlocked ? '' : ' locked'}">
          <div class="codex-mut-title">${unlocked ? '★ ' : '🔒 '}${escapeHtml(m.label)}</div>
          <div class="codex-mut-effect">${escapeHtml(m.detail)}</div>
          <div style="font-size:10px;color:#4b5a72;margin-top:4px;font-weight:700;">
            Source: ${escapeHtml(sourceSite ? `${sourceSite.name} (Ring ${sourceSite.ring})` : 'Deep Space')}
          </div>
        </div>
      `;
    })
    .join('');

  document.getElementById('codex-rings').innerHTML = RING_SPECS.map((r) => {
    const ringSites = state.sites.filter((s) => s.ring === r.id);
    const done = ringSites.filter((s) => s.surveyed).length;
    return `
      <div class="ring-bar-box">
        <div style="color:#935315;">RING ${r.id} (${r.yieldMult.toFixed(1)}×)</div>
        <div style="font-size:15px;font-weight:900;color:#132035;">${done}/${ringSites.length} SURVEYED</div>
      </div>
    `;
  }).join('');

  const logPanelHeader = document.querySelector('.codex-log-full h3');
  if (logPanelHeader) {
    const shown = Math.min(6, state.discoveryLog.length);
    logPanelHeader.textContent = `VERIFIED SURVEY LOG (LATEST ${shown} OF ${state.discoveryLog.length})`;
  }

  document.getElementById('codex-log-table').innerHTML = state.discoveryLog
    .slice(0, 6)
    .map((entry) => `
      <div class="codex-log-cell">
        <div style="font-weight:900;color:#132035;">DAY ${entry.day} · ${escapeHtml(entry.siteName)}</div>
        <div style="color:#4b5a72;margin:2px 0;">${escapeHtml(entry.headline)}</div>
        <div style="font-weight:800;color:#0f766e;">${entry.dataGain > 0 ? `+${entry.dataGain} DATA · ` : ''}${escapeHtml(entry.routeEffect)}</div>
      </div>
    `)
    .join('');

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

  const direct = Math.max(10, Math.round(state.fuelStats.directEquivalent));
  const actual = Math.max(4, Math.round(state.fuelStats.actualBurned));
  const saved = Math.max(0, Math.round(state.fuelStats.slingshotSaved));
  const harvested = Math.max(0, Math.round(state.fuelStats.coronaHarvested));
  const maxVal = Math.max(direct, actual, saved, harvested, 40);

  const bars = [
    { label: 'DIRECT BASELINE', value: direct, color: '#94a3b8' },
    { label: 'ACTUAL BURNED', value: actual, color: '#c87a2b' },
    { label: 'SLINGSHOT SAVED', value: saved, color: '#148f8a' },
    { label: 'RELAY / CORONA +', value: harvested, color: '#0284c7' },
  ];

  // 参考虚线网格
  ctx.strokeStyle = 'rgba(19, 32, 53, 0.10)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i += 1) {
    const gy = 34 + ((h - 72) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(22, gy);
    ctx.lineTo(w - 22, gy);
    ctx.stroke();
  }

  const slotW = (w - 48) / bars.length;
  const baseLine = h - 28;
  const maxH = h - 58;

  bars.forEach((b, idx) => {
    const bw = 62;
    const bx = 24 + idx * slotW + (slotW - bw) * 0.5;
    const bh = Math.max(6, (b.value / maxVal) * maxH);
    const by = baseLine - bh;

    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, [6, 6, 0, 0]);
    ctx.fill();

    ctx.font = '900 15px "Segoe UI", sans-serif';
    ctx.fillStyle = '#132035';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.value}u`, bx + bw / 2, by - 8);

    ctx.font = '800 10px "Segoe UI", sans-serif';
    ctx.fillStyle = '#4b5a72';
    ctx.fillText(b.label, bx + bw / 2, baseLine + 16);
  });
}
