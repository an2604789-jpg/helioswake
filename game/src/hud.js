// 顶部遥测 HUD、巡航档位与地图按钮、实景日志、开屏船型卡与地表浮层同步
import { CHARTERS, MUTATIONS, RING_SPECS, THROTTLE_MODES } from './config.js';
import { getRingAtPoint } from './starfield.js';
import { getAlignedNode } from './rover.js';

const SHORT_REFIT = { corona_skim: 'CORONA', ion_sail: 'ION SAIL', echo_lens: 'ECHO', warp_cartograph: 'WARP MAP', belt_deflector: 'SHIELD', seismic_amp: 'SEISMIC' };
const el = (id) => document.getElementById(id);
const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** 渲染标题页三款飞船选择卡片 */
export function renderCharterCards(selectedId, onSelect) {
  const host = el('charter-cards');
  if (!host) return;
  host.innerHTML = '';
  for (const c of CHARTERS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `charter-card${c.id === selectedId ? ' selected' : ''}`;
    btn.innerHTML = `<div class="charter-name">${esc(c.name)}</div><div class="charter-stats">FUEL ${c.fuel} · HULL ${c.hull}% · ${esc(c.short)}</div><div class="charter-perk">${esc(c.perk)}</div>`;
    btn.addEventListener('click', () => onSelect(c.id));
    host.appendChild(btn);
  }
}

/** 同步全部页面 HUD 状态 */
export function syncHud(state, selectedCharterId, onSelectCharter) {
  const ringId = state.mode === 'surface' && state.rover
    ? (state.sites.find((s) => s.id === state.rover.siteId)?.ring || 1)
    : getRingAtPoint(state.ship.x, state.ship.y);
  const ringSpec = RING_SPECS.find((r) => r.id === ringId) || RING_SPECS[0];
  el('hud-zone').textContent = state.mode === 'surface' ? `SURFACE · RING ${ringSpec.id}` : ringSpec.name;
  el('top-telemetry')?.classList.toggle('hidden', state.mode === 'title' || state.codexOpen);

  const fuelNum = Math.round(state.fuel);
  el('hud-fuel').textContent = `${fuelNum}/${state.maxFuel}`;
  el('hud-fuel-fill').style.width = `${Math.max(0, Math.min(100, (state.fuel / state.maxFuel) * 100)).toFixed(1)}%`;

  const dayNum = Math.min(state.eclipseDays, Math.floor(state.day));
  el('hud-day').textContent = `DAY ${dayNum}/${state.eclipseDays}`;
  el('hud-day-fill').style.width = `${Math.max(0, Math.min(100, (state.day / state.eclipseDays) * 100)).toFixed(1)}%`;

  el('hud-hull').textContent = `${Math.round(state.hull)}%`;
  el('hud-data').textContent = state.data.toLocaleString('en-US');
  const surveyedCount = state.sites.filter((s) => s.surveyed).length;
  el('hud-found').textContent = `${surveyedCount}/${state.sites.length}`;

  const mutHost = el('hud-mutations');
  const mutValues = Object.values(MUTATIONS);
  const activeMuts = mutValues.filter((m) => state.mutations[m.id]);
  const mutHtml = [
    `<span class="mut-badge mut-count" title="Ship Refits Unlocked">REFITS ${activeMuts.length}/${mutValues.length}</span>`,
    ...activeMuts.map((m) => `<span class="mut-badge" title="${esc(m.detail)}">★ ${SHORT_REFIT[m.id] || m.label}</span>`),
  ].join('');
  if (mutHost.dataset.lastHtml !== mutHtml) {
    mutHost.innerHTML = mutHtml;
    mutHost.dataset.lastHtml = mutHtml;
  }

  el('btn-mute').textContent = state.muted ? '🔇' : '🔊';
  const thrBtn = el('btn-throttle');
  const mapBtn = el('btn-map');
  const scanBtn = el('btn-scan');
  if (thrBtn) {
    const tSpec = THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise;
    thrBtn.textContent = `${tSpec.label} [C]`;
    thrBtn.className = `hud-btn ${state.mode === 'surface' ? 'hidden ' : ''}${state.throttleMode === 'thrift' ? 'hud-btn-teal' : state.throttleMode === 'overburn' ? 'hud-btn-amber' : ''}`;
  }
  if (mapBtn) {
    const isAtlas = state.camera?.mode === 'sector';
    mapBtn.textContent = isAtlas ? 'FOLLOW [V]' : 'MAP [V]';
    mapBtn.className = `hud-btn ${state.mode === 'surface' ? 'hidden ' : ''}${isAtlas ? 'hud-btn-teal' : ''}`;
  }
  if (scanBtn) scanBtn.textContent = state.mode === 'surface' ? 'SEISMIC [Space]' : 'SCAN [Space]';

  const titleEl = el('title-overlay');
  const showTitle = state.mode === 'title' && !state.codexOpen;
  titleEl.classList.toggle('hidden', !showTitle);
  if (showTitle && titleEl.dataset.charter !== selectedCharterId) {
    renderCharterCards(selectedCharterId, onSelectCharter);
    titleEl.dataset.charter = selectedCharterId;
  }

  const showLog = state.mode === 'play' && !state.codexOpen;
  el('field-log').classList.toggle('hidden', !showLog);
  if (showLog) {
    const shownCount = Math.min(4, state.discoveryLog.length);
    el('log-count').textContent = state.discoveryLog.length > 4 ? `${shownCount}/${state.discoveryLog.length} LOGGED` : `${state.discoveryLog.length} LOGGED`;
    const entries = el('log-entries');
    const sig = state.discoveryLog.slice(0, 4).map((e) => `${e.day}:${e.siteId}:${e.dataGain}`).join('|');
    if (entries.dataset.sig !== sig) {
      entries.dataset.sig = sig;
      entries.innerHTML = state.discoveryLog.slice(0, 4).map((e) => `
        <div class="log-item">
          <div class="log-item-head"><span>DAY ${e.day} · ${esc(e.siteName)}</span><span>${e.dataGain > 0 ? `+${e.dataGain}` : 'ANCHOR'}</span></div>
          <div class="log-item-body">${esc(e.headline)}</div>
          ${e.mutationId ? `<div class="log-item-mut">★ ${esc(e.routeEffect)}</div>` : ''}
        </div>`).join('');
    }
    const docked = state.dockedSiteId ? state.sites.find((s) => s.id === state.dockedSiteId) : null;
    el('dock-card').classList.toggle('hidden', !docked);
    if (docked) {
      const dr = RING_SPECS.find((r) => r.id === docked.ring) || RING_SPECS[0];
      el('dock-title').textContent = `ORBIT LOCK: ${docked.name}`;
      el('dock-sub').textContent = docked.isHome
        ? 'Home Relay Active (Refueled & Repaired) · Press [E] to Inspect'
        : `Ring ${docked.ring} · ${dr.yieldMult.toFixed(1)}× Yield · Press [E] to Deploy Rover`;
    }
  }

  const showSurface = state.mode === 'surface' && !state.codexOpen && Boolean(state.rover);
  el('surface-overlay').classList.toggle('hidden', !showSurface);
  if (showSurface && state.rover) {
    const site = state.sites.find((s) => s.id === state.rover.siteId);
    if (site) {
      const rSpec = RING_SPECS.find((r) => r.id === site.ring) || RING_SPECS[0];
      const scannedNodes = state.rover.nodes.filter((n) => n.scanned).length;
      el('surface-site-name').textContent = `${site.name} · ${site.kind.toUpperCase()} SURVEY`;
      el('surface-site-meta').textContent = `${rSpec.name} (${rSpec.yieldMult.toFixed(1)}× DATA) · STRATA SCANNED ${scannedNodes}/3 · [A/D] DRIVE · [SPACE] SEISMIC BEAM`;
      for (const [id, flag] of [['act-sweep', site.surfaceSwept], ['act-drill', site.coreDrilled], ['act-relay', site.hasRelay]]) {
        const b = el(id);
        b.disabled = Boolean(flag);
        b.style.opacity = flag ? '0.55' : '1';
      }
      const aligned = getAlignedNode(state.rover);
      if (site.mutationId && !state.mutations[site.mutationId]) {
        const mut = MUTATIONS[site.mutationId];
        el('drill-reward-hint').textContent = aligned ? `ALIGNED +30%! Unlocks ${mut.label} (${mut.short})` : `Unlocks Route Mutation: ${mut.label} (${mut.short})!`;
      } else if (site.coreDrilled) {
        el('drill-reward-hint').textContent = 'Deep Core Stratum already extracted and archived.';
      } else if (aligned) {
        el('drill-reward-hint').textContent = 'NODE ALIGNED (+30% YIELD)! Fire Core Drill [2].';
      } else {
        el('drill-reward-hint').textContent = 'High-yield core extraction (-6% to -10% Hull heat abrasion).';
      }
    }
  }

  const showEnd = state.mode === 'victory' || state.mode === 'gameover';
  el('endgame-modal').classList.toggle('hidden', !showEnd);
  if (showEnd) {
    el('end-badge').textContent = state.victory ? 'EXPEDITION VICTORY' : 'EXPEDITION ENDED';
    el('end-title').textContent = state.endTitle || 'SURVEY COMPLETE';
    el('end-reason').textContent = state.endReason || '';
    const savedPct = state.fuelStats.directEquivalent > 0 ? Math.round((state.fuelStats.slingshotSaved / state.fuelStats.directEquivalent) * 100) : 0;
    el('end-kpis').innerHTML = `
      <div class="codex-kpi-card"><div class="codex-kpi-num accent-teal">${state.data.toLocaleString('en-US')}</div><div class="codex-kpi-label">DATA ARCHIVED</div></div>
      <div class="codex-kpi-card"><div class="codex-kpi-num accent-brass">${surveyedCount}/${state.sites.length}</div><div class="codex-kpi-label">WORLDS SURVEYED</div></div>
      <div class="codex-kpi-card"><div class="codex-kpi-num">${savedPct}%</div><div class="codex-kpi-label">SLINGSHOT SAVINGS</div></div>`;
  }

  const toastEl = el('toast-banner');
  const hasToast = !state.codexOpen && state.mode !== 'title' && state.toast.timer > 0 && Boolean(state.toast.text);
  toastEl.classList.toggle('hidden', !hasToast);
  toastEl.classList.toggle('toast-surface', state.mode === 'surface');
  if (hasToast) toastEl.textContent = state.toast.text;
}
