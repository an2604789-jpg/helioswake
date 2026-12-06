# helioswake

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**HELIOSWAKE** is an offline celestial star-atlas space exploration game across a 2400×1800 illuminated solar frontier where solar-wind navigation, cross-bearing lidar triangulation, gravity slingshots, asteroid pass routing, and planetary rover core drilling form a causal discovery loop before a 30-day solar eclipse closes the frontier.

## Core Loop: Discovery -> Route Mutation (v3)

1. **Follow-Cam (`1.0×`) & Tactical Sector Atlas (`0.42×` via `[V]`)**: Pilot one of three asymmetric survey clippers (`AURELIA-7 · PATHFINDER`, `ZEPHYR-3 · SLINGSHOT`, `VANGUARD-9 · DEEP DIVER`) across Ring I, Ring II (`2.2×`), and Ring III (`4.0×`) with a live bottom-left `ATLAS [V]` minimap. Switch thrust modes (`[C]`) between `COAST` (extended golden sails, 55% fuel rate), `CRUISE`, and `BURN`.
2. **Asteroid Belt Pass Routing & Gravity Slingshots**: Thread 68 orbiting belt asteroids through cyan `PASS α` / `PASS β` corridors (`computeSunSafeHeading`), hover or click worlds for `-55%` slingshot/slipstream route forecasts, and cruise continuous WebAudio solar-wind sails.
3. **Dual-Scan Cross-Bearing Triangulation (`[Space]`)**: Fire expanding lidar pulses to reveal Ring III fogged relics and capture crossed survey rays (`>= 180px` separation) that triangulate and unlock 3 hidden precursor anomalies (`SOLAR RELIQUARY`, `PHASE OBELISK`, `ASTRA MONOLITH`).
4. **Planetary Rover Alignment & Core Laser Drilling (`[E]`)**: Drop into bespoke planetary horizons and subsurface cross-sections, steer around erupting **Thermal/Cryo Geyser Vents** (`[A/D]`), emit subsurface seismic waves (`[Space]`), align vertically over mineral nodes (`+30%` yield + active **Laser Core Drill** beam), and choose:
   - `[1] Surface Sweep` (`-4 Fuel`, safe ridge capture)
   - `[2] Deep Core Drill` (`-12 Fuel`, unlocks permanent ship **Route Mutations / Refits**: `Corona Skim`, `Ion Sail Loom`, `Echo Lens`, `Warp Map`, `Belt Shield`, `Seismic Amp`)
   - `[3] Deploy Relay Spire` (`-8 Fuel -> +35 Fuel, +10% Hull`, extends permanent safe-return anchors)
5. **Expedition Codex & 1:1 3-Ring Frontier Radar (`[L]`)**: Track propulsion **Fuel Strategy** efficiency bars alongside a circular **3-Ring Frontier Radar**, 6 ship refits, route legs, and verified milestone grades (`SLINGSHOT ACE`, `RULE BREAKER`, `RELAY ARCHITECT`, `RING III PIONEER`).

## Controls

- `W` / `A` / `D` or Arrow Keys: Thrust & Steer (`Q` / `Shift` for momentary Burn boost)
- `V` / Mouse Wheel: Toggle Follow-Cam (`1.0×`) / Tactical Sector Atlas (`0.42×`) & Zoom
- `C`: Cycle Throttle Mode (`COAST` / `CRUISE` / `BURN`)
- `Click`: Steer toward cursor or launch sun-safe tangent autopilot (threads Belt `PASS α/β`)
- `Space`: Pulse Lidar & Cross-Bearing Scan (in orbit) / Subsurface Seismic Beam (on surface)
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
