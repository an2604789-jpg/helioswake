// 顶部遥测 HUD、巡航档位按钮、实景发现日志、标题船型卡、地表决策浮层与结算弹窗同步
import { CHARTERS, MUTATIONS, RING_SPECS, THROTTLE_MODES } from './config.js';
import { getRingAtPoint } from './starfield.js';

const DOM = {
  zone: () => document.getElementById('hud-zone'),
  fuel: () => document.getElementById('hud-fuel'),
  fuelFill: () => document.getElementById('hud-fuel-fill'),
  day: () => document.getElementById('hud-day'),
  dayFill: () => document.getElementById('hud-day-fill'),
  hull: () => document.getElementById('hud-hull'),
  data: () => document.getElementById('hud-data'),
  found: () => document.getElementById('hud-found'),
  mutations: () => document.getElementById('hud-mutations'),
  throttleBtn: () => document.getElementById('btn-throttle'),
  muteBtn: () => document.getElementById('btn-mute'),
  fieldLog: () => document.getElementById('field-log'),
  logCount: () => document.getElementById('log-count'),
  logEntries: () => document.getElementById('log-entries'),
  dockCard: () => document.getElementById('dock-card'),
  dockTitle: () => document.getElementById('dock-title'),
  dockSub: () => document.getElementById('dock-sub'),
  titleOverlay: () => document.getElementById('title-overlay'),
  charterCards: () => document.getElementById('charter-cards'),
  surfaceOverlay: () => document.getElementById('surface-overlay'),
  surfaceSiteName: () => document.getElementById('surface-site-name'),
  surfaceSiteMeta: () => document.getElementById('surface-site-meta'),
  actSweep: () => document.getElementById('act-sweep'),
  actDrill: () => document.getElementById('act-drill'),
  drillHint: () => document.getElementById('drill-reward-hint'),
  actRelay: () => document.getElementById('act-relay'),
  endModal: () => document.getElementById('endgame-modal'),
  endBadge: () => document.getElementById('end-badge'),
  endTitle: () => document.getElementById('end-title'),
  endReason: () => document.getElementById('end-reason'),
  endKpis: () => document.getElementById('end-kpis'),
  toast: () => document.getElementById('toast-banner'),
};

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** 渲染标题页三款飞船选择卡片 */
export function renderCharterCards(selectedCharterId, onSelect) {
  const host = DOM.charterCards();
  if (!host) return;
  host.innerHTML = '';
  for (const charter of CHARTERS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `charter-card${charter.id === selectedCharterId ? ' selected' : ''}`;
    btn.innerHTML = `
      <div class="charter-name">${escapeHtml(charter.name)}</div>
      <div class="charter-stats">FUEL ${charter.fuel} · HULL ${charter.hull}% · ${escapeHtml(charter.short)}</div>
      <div class="charter-perk">${escapeHtml(charter.perk)}</div>
    `;
    btn.addEventListener('click', () => onSelect(charter.id));
    host.appendChild(btn);
  }
}

/** 根据最新状态同步所有界面层 DOM */
export function syncHud(state, selectedCharterId, onSelectCharter) {
  const ringId = state.mode === 'surface' && state.rover
    ? (state.sites.find((s) => s.id === state.rover.siteId)?.ring || 1)
    : getRingAtPoint(state.ship.x, state.ship.y);
  const ringSpec = RING_SPECS.find((r) => r.id === ringId) || RING_SPECS[0];

  DOM.zone().textContent = state.mode === 'surface'
    ? `SURFACE · RING ${ringSpec.id}`
    : ringSpec.name;

  // 开屏标题与 Codex 总览打开时隐去局内顶栏，保证标题首页独立辨识度及 Codex 无遮罩外露
  const topBar = document.getElementById('top-telemetry');
  if (topBar) {
    topBar.classList.toggle('hidden', state.mode === 'title' || state.codexOpen);
  }

  const fuelNum = Math.round(state.fuel);
  const fuelPct = Math.max(0, Math.min(100, (state.fuel / state.maxFuel) * 100));
  DOM.fuel().textContent = `${fuelNum}/${state.maxFuel}`;
  DOM.fuelFill().style.width = `${fuelPct.toFixed(1)}%`;

  const dayNum = Math.min(state.eclipseDays, Math.floor(state.day));
  const dayPct = Math.max(0, Math.min(100, (state.day / state.eclipseDays) * 100));
  DOM.day().textContent = `DAY ${dayNum}/${state.eclipseDays}`;
  DOM.dayFill().style.width = `${dayPct.toFixed(1)}%`;

  DOM.hull().textContent = `${Math.round(state.hull)}%`;
  DOM.data().textContent = state.data.toLocaleString('en-US');

  const surveyedCount = state.sites.filter((s) => s.surveyed).length;
  DOM.found().textContent = `${surveyedCount}/${state.sites.length}`;

  // 变异徽章栏
  const mutHost = DOM.mutations();
  const mutHtml = Object.values(MUTATIONS)
    .map((m) => {
      const active = Boolean(state.mutations[m.id]);
      return `<span class="mut-badge${active ? '' : ' mut-locked'}" title="${escapeHtml(m.detail)}">${active ? '★ ' : ''}${escapeHtml(m.label)}</span>`;
    })
    .join('');
  if (mutHost.dataset.lastHtml !== mutHtml) {
    mutHost.innerHTML = mutHtml;
    mutHost.dataset.lastHtml = mutHtml;
  }

  DOM.muteBtn().textContent = state.muted ? '🔇' : '🔊';

  const thrBtn = DOM.throttleBtn();
  const scanBtn = document.getElementById('btn-scan');
  if (thrBtn) {
    thrBtn.classList.toggle('hidden', state.mode === 'surface');
    const tSpec = THROTTLE_MODES[state.throttleMode] || THROTTLE_MODES.cruise;
    thrBtn.textContent = `${tSpec.label} [C]`;
    thrBtn.className = `hud-btn ${state.mode === 'surface' ? 'hidden ' : ''}${state.throttleMode === 'thrift' ? 'hud-btn-teal' : state.throttleMode === 'overburn' ? 'hud-btn-amber' : ''}`;
  }
  if (scanBtn) {
    scanBtn.textContent = state.mode === 'surface' ? 'SEISMIC [Space]' : 'SCAN [Space]';
  }

  // 开屏标题叠层
  const titleEl = DOM.titleOverlay();
  const showTitle = state.mode === 'title' && !state.codexOpen;
  titleEl.classList.toggle('hidden', !showTitle);
  if (showTitle && titleEl.dataset.charter !== selectedCharterId) {
    renderCharterCards(selectedCharterId, onSelectCharter);
    titleEl.dataset.charter = selectedCharterId;
  }

  // 右侧 Field Log（仅宇宙探索飞行中显示，绝不遮挡标题或地表）
  const showLog = state.mode === 'play' && !state.codexOpen;
  DOM.fieldLog().classList.toggle('hidden', !showLog);
  if (showLog) {
    const shownCount = Math.min(4, state.discoveryLog.length);
    DOM.logCount().textContent = state.discoveryLog.length > 4
      ? `${shownCount}/${state.discoveryLog.length} LOGGED`
      : `${state.discoveryLog.length} LOGGED`;
    const logSignature = state.discoveryLog.slice(0, 4).map((e) => `${e.day}:${e.siteId}:${e.dataGain}`).join('|');
    if (DOM.logEntries().dataset.sig !== logSignature) {
      DOM.logEntries().dataset.sig = logSignature;
      DOM.logEntries().innerHTML = state.discoveryLog
        .slice(0, 4)
        .map((entry) => `
          <div class="log-item">
            <div class="log-item-head">
              <span>DAY ${entry.day} · ${escapeHtml(entry.siteName)}</span>
              <span>${entry.dataGain > 0 ? `+${entry.dataGain}` : 'ANCHOR'}</span>
            </div>
            <div class="log-item-body">${escapeHtml(entry.headline)}</div>
            ${entry.mutationId ? `<div class="log-item-mut">★ ${escapeHtml(entry.routeEffect)}</div>` : ''}
          </div>
        `)
        .join('');
    }

    const docked = state.dockedSiteId ? state.sites.find((s) => s.id === state.dockedSiteId) : null;
    DOM.dockCard().classList.toggle('hidden', !docked);
    if (docked) {
      const dockRing = RING_SPECS.find((r) => r.id === docked.ring) || RING_SPECS[0];
      DOM.dockTitle().textContent = `ORBIT LOCK: ${docked.name}`;
      DOM.dockSub().textContent = docked.isHome
        ? 'Home Relay Active (Refueled & Repaired) · Press [E] to Inspect'
        : `Ring ${docked.ring} · ${dockRing.yieldMult.toFixed(1)}× Yield · Press [E] to Deploy Rover`;
    }
  }

  // 地表模式决策浮层
  const showSurface = state.mode === 'surface' && !state.codexOpen && Boolean(state.rover);
  DOM.surfaceOverlay().classList.toggle('hidden', !showSurface);
  if (showSurface && state.rover) {
    const site = state.sites.find((s) => s.id === state.rover.siteId);
    if (site) {
      const rSpec = RING_SPECS.find((r) => r.id === site.ring) || RING_SPECS[0];
      const scannedNodes = state.rover.nodes.filter((n) => n.scanned).length;
      DOM.surfaceSiteName().textContent = `${site.name} · ${site.kind.toUpperCase()} SURVEY`;
      DOM.surfaceSiteMeta().textContent =
        `${rSpec.name} (${rSpec.yieldMult.toFixed(1)}× DATA) · STRATA SCANNED ${scannedNodes}/3 · [A/D] DRIVE · [SPACE] SEISMIC BEAM`;

      DOM.actSweep().disabled = Boolean(site.surfaceSwept);
      DOM.actSweep().style.opacity = site.surfaceSwept ? '0.55' : '1';
      DOM.actDrill().disabled = Boolean(site.coreDrilled);
      DOM.actDrill().style.opacity = site.coreDrilled ? '0.55' : '1';
      DOM.actRelay().disabled = Boolean(site.hasRelay);
      DOM.actRelay().style.opacity = site.hasRelay ? '0.55' : '1';

      if (site.mutationId && !state.mutations[site.mutationId]) {
        const mut = MUTATIONS[site.mutationId];
        DOM.drillHint().textContent = `Unlocks Route Mutation: ${mut.label} (${mut.short})!`;
      } else if (site.coreDrilled) {
        DOM.drillHint().textContent = 'Deep Core Stratum already extracted and archived.';
      } else {
        DOM.drillHint().textContent = 'High-yield core extraction (-6% to -10% Hull heat abrasion).';
      }
    }
  }

  // 结算弹窗
  const showEnd = state.mode === 'victory' || state.mode === 'gameover';
  DOM.endModal().classList.toggle('hidden', !showEnd);
  if (showEnd) {
    DOM.endBadge().textContent = state.victory ? 'EXPEDITION VICTORY' : 'EXPEDITION ENDED';
    DOM.endTitle().textContent = state.endTitle || 'SURVEY COMPLETE';
    DOM.endReason().textContent = state.endReason || '';
    const savedPct = state.fuelStats.directEquivalent > 0
      ? Math.round((state.fuelStats.slingshotSaved / state.fuelStats.directEquivalent) * 100)
      : 0;
    DOM.endKpis().innerHTML = `
      <div class="codex-kpi-card">
        <div class="codex-kpi-num accent-teal">${state.data.toLocaleString('en-US')}</div>
        <div class="codex-kpi-label">DATA ARCHIVED</div>
      </div>
      <div class="codex-kpi-card">
        <div class="codex-kpi-num accent-brass">${surveyedCount}/12</div>
        <div class="codex-kpi-label">WORLDS SURVEYED</div>
      </div>
      <div class="codex-kpi-card">
        <div class="codex-kpi-num">${savedPct}%</div>
        <div class="codex-kpi-label">SLINGSHOT SAVINGS</div>
      </div>
    `;
  }

  // Toast 浮条（Codex 开启时不露出底部残影；地表模式避开底部三卡）
  const toastEl = DOM.toast();
  const hasToast = !state.codexOpen && state.mode !== 'title' && state.toast.timer > 0 && Boolean(state.toast.text);
  toastEl.classList.toggle('hidden', !hasToast);
  toastEl.classList.toggle('toast-surface', state.mode === 'surface');
  if (hasToast) toastEl.textContent = state.toast.text;
}
