# helioswake

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**HELIOSWAKE** is an offline celestial star-atlas space exploration game where solar-wind navigation, gravity slingshots, active lidar echoes, and planetary surface rover surveys form a causal discovery loop before a 30-day solar eclipse closes the frontier.

## Core Loop: Discovery -> Route Mutation (v2)

1. **Fly the Sunlit Three-Ring Frontier**: Steer one of three asymmetric survey clippers (`AURELIA-7 · PATHFINDER`, `ZEPHYR-3 · SLINGSHOT`, `VANGUARD-9 · DEEP DIVER`) across Ring I, Ring II (`2.2x`), and Ring III (`4.0x`). Switch flight throttle (`[C]`) between `COAST` (extended golden sails, 58% fuel burn), `CRUISE`, and `BURN`.
2. **Navigate Asteroid Hazards & Sun-Safe Slingshots**: Thread 44 orbiting belt asteroids with clear pass corridors, hover over scanned worlds for fuel-adjusted route previews (`-55%` gravity slingshots around `AETHER GIANT` and slipstreams), and rely on tangent sun-safe click autopilot.
3. **Pulse Lidar Scanning & Triangulation Bearings**: Trigger expanding `[Space]` sonar waves to unveil Ring III fogged worlds and project 3 directional **Lidar Bearings** toward unscanned outer targets.
4. **Planetary Rover Geological Survey & Geyser Vents (`[E]`)**: Drop into bespoke planetary horizons and subsurface cross-sections, drive around erupting **Thermal/Cryo Geyser Vents** (`[A/D]`), lock subsurface strata (`[Space]`), and choose between:
   - `[1] Surface Sweep` (`-4 Fuel`, safe ridge capture)
   - `[2] Deep Core Drill` (`-12 Fuel`, unlocks permanent ship **Route Mutations**: `Corona Skim`, `Ion Sail Loom`, `Echo Lens`, `Warp Cartograph`)
   - `[3] Deploy Relay Spire` (`-8 Fuel -> +35 Fuel, +10% Hull`, extends permanent safe-return anchors)
5. **Expedition Codex & Three-Ring Frontier Radar (`[L]`)**: Track Fuel Strategy efficiency bars alongside a live **3-Ring Frontier Radar**, route legs, unlocked mutations, and live feat grades (`SLINGSHOT ACE`, `RULE BREAKER`, `RELAY ARCHITECT`, `RING III PIONEER`).

## Controls

- `W` / `A` / `D` or Arrow Keys: Thrust & Steer (`Q` / `Shift` for momentary Burn boost)
- `C`: Cycle Throttle Mode (`COAST` / `CRUISE` / `BURN`)
- `Click`: Steer toward heading or sun-safe tangent autopilot to a scanned body
- `Space`: Pulse Lidar Scan & Bearings (in orbit) / Subsurface Seismic Beam (on surface)
- `E`: Deploy Planetary Rover / Return to Orbit
- `1` / `2` / `3`: Surface Survey Actions (Sweep / Deep Core Drill / Relay Spire)
- `L` / `M`: Open Expedition Codex / Toggle Audio

## Run it

```sh
node serve.ts --port 4189
# Open http://127.0.0.1:4189/ in your browser
```

To stage deterministic submission artifacts (`game/`, `screenshots/`, and `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=./out node main.ts
```

## License

MIT — see [`LICENSE`](./LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=a384hz73&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
