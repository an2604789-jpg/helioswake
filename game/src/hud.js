// 顶部星盘遥测栏、极简折叠日志、融合型地表控制栏与结算同步
import { CHARTERS, MUTATIONS, RING_SPECS, THROTTLE_MODES } from './config.js';
import { getAlignedNode } from './rover.js';
import { getRingAtPoint } from './starfield.js';

const SHORT_REFIT = { corona_skim: 'CORONA', ion_sail: 'ION SAIL', echo_lens: 'ECHO', warp_cartograph: 'WARP MAP', belt_deflector: 'SHIELD', seismic_amp: 'SEISMIC' };
const el = (id) => document.getElementById(id);
const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const pct = (a, b) => `${Math.max(0, Math.min(100, (a / b) * 100)).toFixed(1)}%`;

export function renderCharterCards(selectedId, onSelect) {
  const host = el('charter-cards'); if (!host) return;
  host.innerHTML = '';
  for (const c of CHARTERS) {
    const b = document.createElement('button'); b.type = 'button';
    b.className = `charter-card${c.id === selectedId ? ' selected' : ''}`;
    b.innerHTML = `<div class="charter-name">${esc(c.name)}</div><div class="charter-stats">FUEL ${c.fuel} · HULL ${c.hull}% · ${esc(c.short)}</div><div class="charter-perk">${esc(c.perk)}</div>`;
    b.addEventListener('click', () => onSelect(c.id)); host.appendChild(b);
  }
}

export function syncHud(state, selectedCharterId, onSelectCharter) {
  const ringId = state.mode === 'surface' && state.rover ? (state.sites.find((s) => s.id === state.rover.siteId)?.ring || 1) : getRingAtPoint(state.ship.x, state.ship.y);
  const ringSpec = RING_SPECS.find((r) => r.id === ringId) || RING_SPECS[0];
  const fuelNum = Math.round(state.fuel), dayNum = Math.min(state.eclipseDays, Math.floor(state.day)), surv = state.sites.filter((s) => s.surveyed).length;

  el('top-telemetry')?.classList.toggle('hidden', state.mode !== 'play' || state.codexOpen);
  el('hud-zone').textContent = ringSpec.name;
  el('hud-fuel').textContent = `${fuelNum}/${state.maxFuel}`;
  el('hud-fuel-fill').style.width = pct(state.fuel, state.maxFuel);
  el('hud-day').textContent = `DAY ${dayNum}/${state.eclipseDays}`;
  el('hud-day-fill').style.width = pct(state.day, state.eclipseDays);
  el('hud-hull').textContent = `${Math.round(state.hull)}%`;
  el('hud-data').textContent = state.data.toLocaleString('en-US');
  el('hud-found').textContent = `${surv}/${state.sites.length}`;

  const mutHost = el('hud-mutations'), mutVals = Object.values(MUTATIONS), actMuts = mutVals.filter((m) => state.mutations[m.id]);
  const mutHtml = [`<span class="mut-badge mut-count" title="Ship Refits Unlocked">REFITS ${actMuts.length}/${mutVals.length}</span>`, ...actMuts.map((m) => `<span class="mut-badge" title="${esc(m.detail)}">★ ${SHORT_REFIT[m.id] || m.label}</span>`)].join('');
  if (mutHost.dataset.lastHtml !== mutHtml) { mutHost.innerHTML = mutHtml; mutHost.dataset.lastHtml = mutHtml; }

  el('btn-mute').textContent = state.muted ? '🔇' : '🔊';
  const thrBtn = el('btn-throttle'), mapBtn = el('btn-map');
  if (thrBtn) {
    const ts = THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise;
    thrBtn.textContent = `${ts.label} [C]`;
    thrBtn.className = `hud-btn ${state.throttleMode === 'thrift' ? 'hud-btn-teal' : state.throttleMode === 'overburn' ? 'hud-btn-amber' : ''}`;
  }
  if (mapBtn) {
    const atl = state.camera?.mode === 'sector';
    mapBtn.textContent = atl ? 'FOLLOW [V]' : 'MAP [V]';
    mapBtn.className = `hud-btn ${atl ? 'hud-btn-teal' : ''}`;
  }

  const titleEl = el('title-overlay'), showTitle = state.mode === 'title' && !state.codexOpen;
  titleEl.classList.toggle('hidden', !showTitle);
  if (showTitle && titleEl.dataset.charter !== selectedCharterId) { renderCharterCards(selectedCharterId, onSelectCharter); titleEl.dataset.charter = selectedCharterId; }

  const fieldLog = el('field-log'), showLog = state.mode === 'play' && !state.codexOpen;
  fieldLog.classList.toggle('hidden', !showLog); fieldLog.classList.toggle('collapsed', Boolean(state.logCollapsed));
  if (showLog) {
    el('log-count').textContent = state.discoveryLog.length > 3 ? `3/${state.discoveryLog.length}` : `${state.discoveryLog.length}`;
    const entries = el('log-entries'), sig = state.discoveryLog.slice(0, 3).map((e) => `${e.day}:${e.siteId}:${e.dataGain}`).join('|');
    if (entries.dataset.sig !== sig) {
      entries.dataset.sig = sig;
      entries.innerHTML = state.discoveryLog.slice(0, 3).map((e) => `<div class="log-item"><div class="log-item-head"><span>DAY ${e.day} · ${esc(e.siteName)}</span><span>${e.dataGain > 0 ? `+${e.dataGain}` : 'BASE'}</span></div><div class="log-item-body">${esc(e.headline)}</div>${e.mutationId ? `<div class="log-item-mut">★ ${esc(e.routeEffect)}</div>` : ''}</div>`).join('');
    }
    const docked = state.dockedSiteId ? state.sites.find((s) => s.id === state.dockedSiteId) : null;
    el('dock-card').classList.toggle('hidden', !docked);
    if (docked) {
      const dr = RING_SPECS.find((r) => r.id === docked.ring) || RING_SPECS[0];
      el('dock-title').textContent = `ORBIT LOCK: ${docked.name}`;
      el('dock-sub').textContent = docked.isHome ? 'Home Relay · Full Refuel & Hull Seal · [E] Inspect' : `Ring ${docked.ring} · ${dr.yieldMult.toFixed(1)}× Yield · Press [E] Deploy Rover`;
    }
  }

  const showSurf = state.mode === 'surface' && !state.codexOpen && Boolean(state.rover);
  el('surface-overlay').classList.toggle('hidden', !showSurf);
  if (showSurf && state.rover) {
    el('surf-fuel').textContent = `FUEL ${fuelNum}/${state.maxFuel}`;
    el('surf-hull').textContent = `HULL ${Math.round(state.hull)}%`;
    el('surf-day').textContent = `DAY ${dayNum}/${state.eclipseDays}`;
    el('surf-data').textContent = `DATA ${state.data.toLocaleString('en-US')}`;
    const site = state.sites.find((s) => s.id === state.rover.siteId);
    if (site) {
      const rSpec = RING_SPECS.find((r) => r.id === site.ring) || RING_SPECS[0], scN = state.rover.nodes.filter((n) => n.scanned).length;
      el('surface-site-name').textContent = `${site.name} · ${site.kind.toUpperCase()} SURFACE`;
      el('surface-site-meta').textContent = `${rSpec.name} (${rSpec.yieldMult.toFixed(1)}×) · STRATA ${scN}/3 · [A/D] DRIVE · [SPACE] SEISMIC`;
      for (const [id, flag] of [['act-sweep', site.surfaceSwept], ['act-drill', site.coreDrilled], ['act-relay', site.hasRelay]]) { const b = el(id); b.disabled = Boolean(flag); b.style.opacity = flag ? '0.52' : '1'; }
      const al = getAlignedNode(state.rover);
      el('drill-reward-hint').textContent = site.mutationId && !state.mutations[site.mutationId]
        ? `${al ? 'ALIGNED +30%! ' : ''}Unlocks ${al ? '' : 'Refit: '}${MUTATIONS[site.mutationId].label} (${MUTATIONS[site.mutationId].short})`
        : site.coreDrilled ? 'Deep Core Stratum extracted and archived.'
        : al ? 'NODE ALIGNED (+30% YIELD)! Fire Laser Core Drill [2].' : 'High-yield core extraction (-5% to -9% Hull risk).';
    }
  }

  const showEnd = state.mode === 'victory' || state.mode === 'gameover';
  el('endgame-modal').classList.toggle('hidden', !showEnd);
  if (showEnd) {
    el('end-badge').textContent = state.victory ? 'EXPEDITION VICTORY' : 'EXPEDITION ENDED';
    el('end-title').textContent = state.endTitle || 'SURVEY COMPLETE';
    el('end-reason').textContent = state.endReason || '';
    const savedPct = state.fuelStats.directEquivalent > 0 ? Math.round((state.fuelStats.slingshotSaved / state.fuelStats.directEquivalent) * 100) : 0;
    el('end-kpis').innerHTML = `<div class="codex-kpi-card"><div class="codex-kpi-num accent-teal">${state.data.toLocaleString('en-US')}</div><div class="codex-kpi-label">DATA ARCHIVED</div></div><div class="codex-kpi-card"><div class="codex-kpi-num accent-brass">${surv}/${state.sites.length}</div><div class="codex-kpi-label">WORLDS SURVEYED</div></div><div class="codex-kpi-card"><div class="codex-kpi-num">${savedPct}%</div><div class="codex-kpi-label">FUEL SAVED</div></div>`;
  }

  const toastEl = el('toast-banner'), hasToast = !state.codexOpen && state.mode !== 'title' && state.toast.timer > 0 && Boolean(state.toast.text);
  toastEl.classList.toggle('hidden', !hasToast);
  toastEl.classList.toggle('toast-surface', state.mode === 'surface');
  if (hasToast) toastEl.textContent = state.toast.text;
}
