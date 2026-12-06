// 脉冲雷达扫描、三向方位回波射线、双点交叉三角定位奇点解锁与粒子反馈
import { PHYSICS, RING_SPECS } from './config.js';

/** 生成漂浮文字提示 */
export function emitCallout(state, x, y, text, color = '#fde68a') {
  state.callouts.push({ x, y, text, color, life: 1.6, maxLife: 1.6 });
}

/** 生成星尘或能量粒子 */
export function emitParticles(state, x, y, count = 10, color = '#33d6c8') {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 48 + Math.random() * 110;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 2.0 + Math.random() * 2.8,
      color,
      life: 0.55 + Math.random() * 0.45,
      maxLife: 1.0,
    });
  }
}

/** 检测两道来自不同扫测坐标（间距 >= 180px）的射线是否交叉解锁隐藏奇点 */
export function checkBearingTriangulation(state) {
  for (const anom of state.anomalies || []) {
    if (anom.revealed) continue;
    const rays = (state.bearingHistory || []).filter((r) => r.anomalyId === anom.id);
    if (rays.length < 2) continue;

    for (let i = 0; i < rays.length; i += 1) {
      for (let j = i + 1; j < rays.length; j += 1) {
        const a = rays[i];
        const b = rays[j];
        if (Math.hypot(a.ox - b.ox, a.oy - b.oy) < 180) continue;

        anom.revealed = true;
        anom.triangulated = true;
        anom.scanned = true;
        anom.signalStrength = 100;
        anom.echoFlash = 2.0;

        state.sites.push(anom);
        state.triangulations.push({
          x: anom.x,
          y: anom.y,
          name: anom.name,
          rayA: { x1: a.ox, y1: a.oy, x2: anom.x, y2: anom.y },
          rayB: { x1: b.ox, y1: b.oy, x2: anom.x, y2: anom.y },
          life: 24,
        });

        state.data += 180;
        emitCallout(state, anom.x, anom.y - anom.radius - 26, `TRIANGULATED +180 · ${anom.name}`, '#33d6c8');
        emitParticles(state, anom.x, anom.y, 22, '#33d6c8');
        state.toast = { text: `TRIANGULATION LOCK: ${anom.name} REVEALED (+180 DATA)`, timer: 3.0 };
        state.pendingSfx.push('mutation');
        return anom;
      }
    }
  }
  return null;
}

/** 发射一次主动脉冲雷达波与交叉方位射线 */
export function triggerPulseScan(state) {
  if (state.mode !== 'play' || state.scanCooldown > 0) return false;
  if (state.fuel < PHYSICS.scanCost) {
    state.toast = { text: 'INSUFFICIENT FUEL FOR LIDAR PULSE (NEED 2)', timer: 2.0 };
    return false;
  }

  state.fuel = Math.max(0, state.fuel - PHYSICS.scanCost);
  state.scanCooldown = 0.65;

  const echoMult = state.mutations.echo_lens ? 2.0 : 1.0;
  const maxR = PHYSICS.baseScanRadius * state.ship.scanBonus * echoMult;

  state.scanWaves.push({
    x: state.ship.x,
    y: state.ship.y,
    r: 22,
    maxR,
    speed: PHYSICS.scanSpeed * (state.mutations.echo_lens ? 1.25 : 1.0),
    alpha: 1,
    hitIds: new Set(),
  });

  state.bearings = state.sites
    .filter((s) => !s.scanned)
    .map((s) => {
      const dx = s.x - state.ship.x;
      const dy = s.y - state.ship.y;
      return {
        siteId: s.id,
        angle: Math.atan2(dy, dx),
        dist: Math.hypot(dx, dy),
        ring: s.ring,
        hasMutation: Boolean(s.mutationId),
        life: 3.2,
        maxLife: 3.2,
      };
    })
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3);

  // 向射程及探测扇区内尚未揭露的隐藏奇点投射方位线，供二点交叉三角定位
  const radarLockRadius = Math.max(maxR * 1.9, 860);
  for (const a of state.anomalies || []) {
    if (a.revealed) continue;
    const dist = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
    if (dist > radarLockRadius) continue;
    state.bearingHistory.push({
      anomalyId: a.id,
      ox: state.ship.x,
      oy: state.ship.y,
      angle: Math.atan2(a.y - state.ship.y, a.x - state.ship.x),
      dist,
      life: 24,
    });
  }
  while (state.bearingHistory.length > 12) state.bearingHistory.shift();
  checkBearingTriangulation(state);

  state.pendingSfx.push('scan');
  return true;
}

/** 推进脉冲波、回波、三角射线与粒子生命周期 */
export function stepScanner(state, dt) {
  if (state.scanCooldown > 0) {
    state.scanCooldown = Math.max(0, state.scanCooldown - dt);
  }

  for (let i = state.scanWaves.length - 1; i >= 0; i -= 1) {
    const wave = state.scanWaves[i];
    wave.r += wave.speed * dt;
    wave.alpha = Math.max(0, 1 - wave.r / wave.maxR);

    for (const site of state.sites) {
      if (wave.hitIds.has(site.id)) continue;
      const dist = Math.hypot(site.x - wave.x, site.y - wave.y);
      if (dist <= wave.r) {
        wave.hitIds.add(site.id);
        const firstPing = !site.scanned;
        site.scanned = true;
        site.signalStrength = 100;
        site.echoFlash = 1.45;

        state.echoes.push({
          x: site.x,
          y: site.y,
          label: site.name,
          ring: site.ring,
          r: site.radius + 12,
          life: 1.65,
          isMutation: Boolean(site.mutationId),
        });

        if (firstPing && !site.lidarLogged) {
          site.lidarLogged = true;
          const ringSpec = RING_SPECS.find((r) => r.id === site.ring);
          const pingData = Math.round(35 * (ringSpec ? ringSpec.yieldMult : 1));
          state.data += pingData;
          emitCallout(
            state,
            site.x,
            site.y - site.radius - 28,
            site.mutationId ? `+${pingData} DATA · MUTATION CACHE` : `+${pingData} LIDAR PING`,
            site.mutationId ? '#33d6c8' : '#fde68a',
          );
          emitParticles(state, site.x, site.y, 14, site.mutationId ? '#33d6c8' : '#f59e0b');
          state.pendingSfx.push('echo');
          if (site.mutationId) {
            state.toast = { text: `ECHO PING: ${site.name} CARRIES A ROUTE MUTATION`, timer: 2.6 };
          }
        }
      }
    }

    if (wave.r >= wave.maxR) state.scanWaves.splice(i, 1);
  }

  for (let i = state.echoes.length - 1; i >= 0; i -= 1) {
    state.echoes[i].life -= dt;
    state.echoes[i].r += dt * 24;
    if (state.echoes[i].life <= 0) state.echoes.splice(i, 1);
  }

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-2.4 * dt);
    p.vy *= Math.exp(-2.4 * dt);
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.callouts.length - 1; i >= 0; i -= 1) {
    const c = state.callouts[i];
    c.y -= 24 * dt;
    c.life -= dt;
    if (c.life <= 0) state.callouts.splice(i, 1);
  }

  for (let i = state.bearings.length - 1; i >= 0; i -= 1) {
    state.bearings[i].life -= dt;
    if (state.bearings[i].life <= 0) state.bearings.splice(i, 1);
  }

  for (let i = (state.bearingHistory || []).length - 1; i >= 0; i -= 1) {
    state.bearingHistory[i].life -= dt;
    if (state.bearingHistory[i].life <= 0) state.bearingHistory.splice(i, 1);
  }

  for (let i = (state.triangulations || []).length - 1; i >= 0; i -= 1) {
    state.triangulations[i].life -= dt;
    if (state.triangulations[i].life <= 0) state.triangulations.splice(i, 1);
  }
}
