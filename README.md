# helioswake

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**HELIOSWAKE** is an offline obsidian-glass celestial star-atlas space exploration game across a 2400×1800 procedurally lit frontier where progressive solar eclipses, sunward Fresnel rim-lit worlds, visible hull refits, solar-wind particle slipstreams, cross-bearing lidar triangulation, asteroid pass routing, and aurora-lit planetary core drilling form a causal discovery loop before darkness closes the frontier in 30 days.

## Core Loop & v4 Highlights: Discovery -> Route Mutation

1. **Obsidian Glass & Burnished Brass Astrolabe HUD**: Translucent deep-space telemetry bars, collapsible right Field Log (`[F]`), and a right-docked Expedition Codex Drawer (`[L]`) keep the starfield unobstructed while Follow-Cam (`1.0×`) and Tactical Sector Atlas (`0.42×` via `[V]`) track every Ring I, II (`2.2×`), and III (`4.0×`) body alongside a live `ATLAS [V]` minimap.
2. **Progressive Solar Eclipse, Procedural Lit Worlds & Visible Ship Refits**: Watch **HELIOS PRIME** progress from partial bite to a glowing **Diamond-Ring Solar Eclipse** while procedural world textures cast sunward golden rim lights, night terminator crescents, multi-band Cassini ring shadows, and smooth orbital silhouettes. Unlocked refits (`Corona Skim` bow shield arc, `Ion Sail Loom` iridescent sails, `Belt Shield` prow arc) render visibly on your hull.
3. **Particle Solar-Wind Slipstreams & Cross-Bearing Triangulation (`[Space]`)**: Ride golden particle slipstreams (`COAST` / `CRUISE` / `BURN` via `[C]`), thread 68 orbiting asteroids through `PASS α` / `PASS β` corridors (`-55%` slingshot route previews), and capture dual-scan rays (`>= 180px` apart) to triangulate `SOLAR RELIQUARY`, `PHASE OBELISK`, and `ASTRA MONOLITH`.
4. **Aurora Surface Biome, Landed Mothership & Core Drilling (`[E]`)**: Drop onto flowing aurora horizons under a partial eclipse sun and starward-lit ringed companion, deploy beside the landed mothership, steer an articulated 6-wheel rover over smooth spline geological strata, weave past swirling **Cryo/Thermal Geysers** (`[A/D]`), align vertically over glowing relics (`+30%` yield + active **Laser Core Drill**), and choose:
   - `[1] Surface Sweep` (`-4 Fuel`, safe ridge sampling)
   - `[2] Deep Core Drill` (`-12 Fuel`, unlocks permanent ship **Route Mutations / Refits**: `Corona Skim`, `Ion Sail Loom`, `Echo Lens`, `Warp Map`, `Belt Shield`, `Seismic Amp`)
   - `[3] Deploy Relay Spire` (`-8 Fuel -> +35 Fuel, +10% Hull`, extends safe-return anchors)
5. **Expedition Codex & 1:1 3-Ring Frontier Radar (`[L]`)**: Track dark propulsion **Fuel Strategy** efficiency bars (`DIRECT` / `BURNED` / `SAVED` / `CORONA+`) alongside a `1:1` circular **3-Ring Frontier Radar**, 6 ship refits (`0/6` to `6/6`), route legs, and verified milestone badges (`SLINGSHOT ACE`, `RULE BREAKER`, `RELAY ARCHITECT`, `RING III PIONEER`).

## Controls

- `W` / `A` / `D` or Arrow Keys: Thrust & Steer (`Q` / `Shift` for momentary Burn boost)
- `V` / Mouse Wheel: Toggle Follow-Cam (`1.0×`) / Tactical Sector Atlas (`0.42×`) & Zoom
- `C` / `F`: Cycle Throttle Mode (`COAST` / `CRUISE` / `BURN`) / Collapse Field Log
- `Click`: Steer toward cursor or launch sun-safe tangent autopilot (threads Belt `PASS α/β`)
- `Space`: Pulse Lidar & Cross-Bearing Scan (in orbit) / Subsurface Seismic Beam (on surface)
- `E`: Deploy Planetary Rover / Return to Orbit
- `1` / `2` / `3`: Surface Survey Actions (Sweep / Deep Core Drill / Relay Spire)
- `L` / `M`: Open Expedition Codex Drawer / Toggle Audio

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
