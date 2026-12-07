// 脉冲雷达扫描、双点交叉三角定位奇点解锁、方位射线更新与扫描粒子反馈
import { PHYSICS, RING_SPECS } from './config.js';

/** 发射主动脉冲雷达波，并向射程内未揭露奇点记录三角定位射线 */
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
    x: state.ship.x, y: state.ship.y, r: 22, maxR,
    speed: PHYSICS.scanSpeed * (state.mutations.echo_lens ? 1.25 : 1.0), alpha: 1, hitIds: new Set(),
  });

  state.bearings = state.sites.filter((s) => !s.scanned).map((s) => {
    const dx = s.x - state.ship.x, dy = s.y - state.ship.y;
    return { siteId: s.id, angle: Math.atan2(dy, dx), dist: Math.hypot(dx, dy), ring: s.ring, hasMutation: Boolean(s.mutationId), life: 3.2, maxLife: 3.2 };
  }).sort((a, b) => a.dist - b.dist).slice(0, 3);

  const radarLockRadius = Math.max(maxR * 1.9, 860);
  for (const a of state.anomalies || []) {
    if (a.revealed) continue;
    const dist = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
    if (dist <= radarLockRadius) {
      state.bearingHistory.push({ anomalyId: a.id, ox: state.ship.x, oy: state.ship.y, angle: Math.atan2(a.y - state.ship.y, a.x - state.ship.x), dist, life: 24 });
    }
  }
  while (state.bearingHistory.length > 12) state.bearingHistory.shift();
  checkBearingTriangulation(state);
  state.pendingSfx.push('scan');
  return true;
}

/** 检测间距 >= 180px 的双点扫测射线是否交叉锁定隐藏奇点 */
export function checkBearingTriangulation(state) {
  for (const anom of state.anomalies || []) {
    if (anom.revealed) continue;
    const rays = (state.bearingHistory || []).filter((r) => r.anomalyId === anom.id);
    if (rays.length < 2) continue;

    for (let i = 0; i < rays.length; i += 1) {
      for (let j = i + 1; j < rays.length; j += 1) {
        const a = rays[i], b = rays[j];
        if (Math.hypot(a.ox - b.ox, a.oy - b.oy) < 180) continue;
        anom.revealed = true; anom.triangulated = true; anom.scanned = true;
        anom.signalStrength = 100; anom.echoFlash = 2.0;

        state.sites.push(anom);
        state.triangulations.push({ x: anom.x, y: anom.y, name: anom.name, rayA: { x1: a.ox, y1: a.oy, x2: anom.x, y2: anom.y }, rayB: { x1: b.ox, y1: b.oy, x2: anom.x, y2: anom.y }, life: 24 });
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

/** 推进脉冲波、回波、三角定位射线与粒子生命周期 */
export function stepScanner(state, dt) {
  if (state.scanCooldown > 0) state.scanCooldown = Math.max(0, state.scanCooldown - dt);

  for (let i = state.scanWaves.length - 1; i >= 0; i -= 1) {
    const wave = state.scanWaves[i];
    wave.r += wave.speed * dt;
    wave.alpha = Math.max(0, 1 - wave.r / wave.maxR);

    for (const site of state.sites) {
      if (wave.hitIds.has(site.id)) continue;
      if (Math.hypot(site.x - wave.x, site.y - wave.y) <= wave.r) {
        wave.hitIds.add(site.id);
        const firstPing = !site.scanned;
        site.scanned = true; site.signalStrength = 100; site.echoFlash = 1.45;
        state.echoes.push({ x: site.x, y: site.y, label: site.name, ring: site.ring, r: site.radius + 12, life: 1.65, isMutation: Boolean(site.mutationId) });

        if (firstPing && !site.lidarLogged) {
          site.lidarLogged = true;
          const ringSpec = RING_SPECS.find((r) => r.id === site.ring);
          const pingData = Math.round(35 * (ringSpec ? ringSpec.yieldMult : 1));
          state.data += pingData;
          emitCallout(state, site.x, site.y - site.radius - 28, site.mutationId ? `+${pingData} DATA · MUTATION CACHE` : `+${pingData} LIDAR PING`, site.mutationId ? '#33d6c8' : '#fde68a');
          for (let k = 0; k < 12; k += 1) {
            const ang = (Math.PI * 2 * k) / 12 + (k % 2) * 0.14, rr = site.radius + 6;
            state.particles.push({ x: site.x + Math.cos(ang) * rr, y: site.y + Math.sin(ang) * rr, vx: Math.cos(ang) * 42, vy: Math.sin(ang) * 42, r: 2.2, color: site.mutationId ? '#33d6c8' : '#fde68a', life: 0.75, maxLife: 0.75 });
          }
          state.pendingSfx.push('echo');
          if (site.mutationId) state.toast = { text: `ECHO PING: ${site.name} CARRIES A ROUTE MUTATION`, timer: 2.6 };
        }
      }
    }
    if (wave.r >= wave.maxR) state.scanWaves.splice(i, 1);
  }

  for (let i = state.echoes.length - 1; i >= 0; i -= 1) {
    state.echoes[i].life -= dt; state.echoes[i].r += dt * 24;
    if (state.echoes[i].life <= 0) state.echoes.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-2.4 * dt); p.vy *= Math.exp(-2.4 * dt); p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.callouts.length - 1; i >= 0; i -= 1) {
    const c = state.callouts[i]; c.y -= 24 * dt; c.life -= dt;
    if (c.life <= 0) state.callouts.splice(i, 1);
  }
  for (const list of [state.bearings, state.bearingHistory || [], state.triangulations || []]) {
    for (let i = list.length - 1; i >= 0; i -= 1) { list[i].life -= dt; if (list[i].life <= 0) list.splice(i, 1); }
  }
}

/** 生成漂浮文字提示 */
export function emitCallout(state, x, y, text, color = '#fde68a') {
  state.callouts.push({ x, y, text, color, life: 1.6, maxLife: 1.6 });
}

/** 生成星尘或能量粒子 */
export function emitParticles(state, x, y, count = 10, color = '#33d6c8') {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4, spd = 48 + Math.random() * 110;
    state.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 2.0 + Math.random() * 2.8, color, life: 0.55 + Math.random() * 0.45, maxLife: 1.0 });
  }
}
