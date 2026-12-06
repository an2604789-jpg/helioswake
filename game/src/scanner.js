// 脉冲雷达扫描、信号回波揭示与视觉粒子反馈
import { PHYSICS, RING_SPECS } from './config.js';

/** 生成漂浮文字提示 */
export function emitCallout(state, x, y, text, color = '#fde68a') {
  state.callouts.push({ x, y, text, color, life: 1.5, maxLife: 1.5 });
}

/** 生成星尘或能量粒子 */
export function emitParticles(state, x, y, count = 10, color = '#33d6c8') {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 28 + Math.random() * 68;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 1.5 + Math.random() * 2.2,
      color,
      life: 0.45 + Math.random() * 0.45,
      maxLife: 0.9,
    });
  }
}

/** 发射一次主动脉冲雷达波 */
export function triggerPulseScan(state) {
  if (state.mode !== 'play' || state.scanCooldown > 0) return false;
  if (state.fuel < PHYSICS.scanCost) {
    state.toast = { text: 'INSUFFICIENT FUEL FOR LIDAR PULSE (NEED 2)', timer: 2.0 };
    return false;
  }

  state.fuel = Math.max(0, state.fuel - PHYSICS.scanCost);
  state.fuelStats.directEquivalent += PHYSICS.scanCost;
  state.fuelStats.actualBurned += PHYSICS.scanCost;
  state.scanCooldown = 0.65;

  const echoMult = state.mutations.echo_lens ? 2.0 : 1.0;
  const maxR = PHYSICS.baseScanRadius * state.ship.scanBonus * echoMult;

  state.scanWaves.push({
    x: state.ship.x,
    y: state.ship.y,
    r: 14,
    maxR,
    speed: PHYSICS.scanSpeed * (state.mutations.echo_lens ? 1.25 : 1.0),
    alpha: 1,
    hitIds: new Set(),
  });

  // 为最远未能直击到的未扫描外环星体发射 3 道三角测量方位回波线（Lidar Bearings）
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
        life: 2.8,
        maxLife: 2.8,
      };
    })
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3);

  state.pendingSfx.push('scan');
  return true;
}

/** 推进脉冲波、回波标记与粒子生命周期 */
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
          r: site.radius + 8,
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
            site.y - site.radius - 18,
            site.mutationId ? `+${pingData} DATA · MUTATION CACHE` : `+${pingData} LIDAR PING`,
            site.mutationId ? '#33d6c8' : '#fde68a',
          );
          emitParticles(state, site.x, site.y, 12, site.mutationId ? '#33d6c8' : '#f59e0b');
          state.pendingSfx.push('echo');
          if (site.mutationId) {
            state.toast = {
              text: `ECHO PING: ${site.name} CARRIES A ROUTE MUTATION`,
              timer: 2.6,
            };
          }
        }
      }
    }

    if (wave.r >= wave.maxR) {
      state.scanWaves.splice(i, 1);
    }
  }

  for (let i = state.echoes.length - 1; i >= 0; i -= 1) {
    state.echoes[i].life -= dt;
    state.echoes[i].r += dt * 16;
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
    c.y -= 18 * dt;
    c.life -= dt;
    if (c.life <= 0) state.callouts.splice(i, 1);
  }

  for (let i = state.bearings.length - 1; i >= 0; i -= 1) {
    state.bearings[i].life -= dt;
    if (state.bearings[i].life <= 0) state.bearings.splice(i, 1);
  }
}
