// 远征里程碑成就评级与航路历史轨迹记录
import { MUTATIONS } from './config.js';

export const MILESTONE_DEFS = [
  { id: 'slingshot_ace', label: 'SLINGSHOT ACE', hint: 'Save 12+ Fuel via Slingshots/Wind' },
  { id: 'mutation_seeker', label: 'RULE BREAKER', hint: 'Unlock 2+ Route Mutations' },
  { id: 'relay_architect', label: 'RELAY ARCHITECT', hint: 'Anchor 2+ Field Relay Spires' },
  { id: 'frontier_pioneer', label: 'RING III PIONEER', hint: 'Survey Ring III or 5+ Worlds' },
];

/** 实时评估当前远征的 4 项里程碑及综合评级 */
export function evaluateMilestones(state) {
  const mutCount = Object.keys(MUTATIONS).filter((k) => state.mutations[k]).length;
  const relays = state.sites.filter((s) => s.hasRelay && !s.isHome).length;
  const surveyed = state.sites.filter((s) => s.surveyed).length;
  const ring3Surveyed = state.sites.filter((s) => s.ring === 3 && s.surveyed).length;

  const doneMap = {
    slingshot_ace: state.fuelStats.slingshotSaved >= 12,
    mutation_seeker: mutCount >= 2,
    relay_architect: relays >= 2,
    frontier_pioneer: ring3Surveyed >= 1 || surveyed >= 5,
  };

  const items = MILESTONE_DEFS.map((m) => ({
    ...m,
    done: Boolean(doneMap[m.id]),
  }));
  const unlockedCount = items.filter((i) => i.done).length;
  const grade = unlockedCount >= 4 ? 'S' : unlockedCount >= 3 ? 'A' : unlockedCount >= 1 ? 'B' : 'C';

  return { items, unlockedCount, grade };
}

/** 记录航路轨迹段（供星图淡化虚线与 Codex Frontier Radar 绘制） */
export function recordRouteLeg(state, fromX, fromY, site) {
  if (!site) return;
  const prev = state.routeHistory[state.routeHistory.length - 1];
  if (prev && prev.siteId === site.id) return;
  state.routeHistory.push({
    x1: fromX,
    y1: fromY,
    x2: site.x,
    y2: site.y,
    siteId: site.id,
    ring: site.ring,
    isMutation: Boolean(site.mutationId),
  });
  if (state.routeHistory.length > 16) {
    state.routeHistory.shift();
  }
}
