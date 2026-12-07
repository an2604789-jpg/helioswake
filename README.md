# helioswake

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/an2604789-jpg/helioswake/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**HELIOSWAKE** is an offline procedural pixel-shaded celestial frontier exploration game across a 2400×1800 star system where offline `ImageData` shader-baked worlds, filamentary solar-eclipse physics, visible hull refits, solar-wind particle slipstreams, cross-bearing lidar triangulation, asteroid pass routing, and aurora-lit stratified core drilling form a causal discovery loop before darkness falls in 30 days.

## Core Loop & v5 Highlights: Procedural Materials & Discovery -> Route Mutation

1. **Offline `ImageData` Procedural Material Engine (`src/materials.js`)**: Zero external textures — bakes domain-warped FBM & ridged nebulae, convective Worley solar photosphere granulation, 3D spherical-UV finite-difference bump-mapped planets (flat Europa glacial fault rifts, dynamic sun-angle terminator lighting, atmospheric Fresnel scatter), silky multi-band Cassini/Encke rings with directional eclipse umbra shadows, and 8 Voronoi-carved 3D asteroid sprites.
2. **Obsidian-Brass Brushed Instrumentation HUD**: Micro-knurled dark obsidian glass panels with specular brass bevels, recessed KPI wells, dual serif/monospace typography, collapsible right Field Log (`[F]`), and a right-docked Expedition Codex Drawer (`[L]`) alongside Follow-Cam (`1.0×`) and Tactical Sector Atlas (`0.42×` via `[V]`).
3. **Filamentary Corona Eclipse, Metallic Refit Craft & Solar-Wind Slipstreams (`[Space]`)**: Watch **HELIOS PRIME** progress from partial bite to a shimmering 40-filament coronal Diamond-Ring eclipse, fly a zero-black-outline dynamically sun-faceted clipper with ribbed curved sails and visible refit hardware (`Corona Skim`, `Ion Sail Loom`, `Belt Shield`), surf tapered solar-wind slipstreams, thread `PASS α/β`, and triangulate `SOLAR RELIQUARY`, `PHASE OBELISK`, and `ASTRA MONOLITH`.
4. **Silky Aurora Horizons, Stratified Geology & Ground Contact Shadows (`[E]`)**: Drop beneath 86-column smooth undulating aurora curtains, subtle atmospheric mountain ridges, a partial eclipse sun, and a sunlit ringed companion (`AETHER GIANT`). Drive an articulated 6-wheel rover leaving ice tracks across 3 seamless procedural geology textures (`SURFACE REGOLITH`, `RESONANT CRUST`, `DEEP CORE RELIC`) with inter-layer AO shadows, swirling FBM `Cryo Geyser` mist plumes, faceted spires, and aligned Laser Core Drilling (`+30%` yield):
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
