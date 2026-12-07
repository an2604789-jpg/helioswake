// HELIOSWAKE 核心配置：三型探索舰规格、星系三环梯度、6项航线变异与天体遗址表
export const CHARTERS = [
  { id: 'pathfinder', name: 'AURELIA-7 · PATHFINDER', short: 'Balanced Clipper', fuel: 120, hull: 100, scanBonus: 1.0, sailEfficiency: 1.0, perk: 'Balanced 120 Fuel, crisp mid-range pulse radar & rover telemetry.' },
  { id: 'slingshot', name: 'ZEPHYR-3 · SLINGSHOT', short: 'Solar-Wind Racer', fuel: 108, hull: 92, scanBonus: 0.96, sailEfficiency: 1.25, perk: '+25% Solar-Wind sail thrust & deeper gravity slingshot savings.' },
  { id: 'diver', name: 'VANGUARD-9 · DEEP DIVER', short: 'Armored Core Ship', fuel: 138, hull: 125, scanBonus: 1.15, sailEfficiency: 0.92, perk: '138 Fuel & reinforced prow armor for Belt & Ring III drills.' },
];

export const RING_SPECS = [
  { id: 1, name: 'RING I · INNER ORBIT', radius: 310, yieldMult: 1.0, color: '#d4a359' },
  { id: 2, name: 'RING II · TWILIGHT BELT', radius: 550, yieldMult: 2.2, color: '#33d6c8' },
  { id: 3, name: 'RING III · OUTER ABYSS', radius: 800, yieldMult: 4.0, color: '#f59e0b' },
];

export const MUTATIONS = {
  corona_skim: { id: 'corona_skim', label: 'CORONA SKIM', short: '+14 Corona Recharge', detail: 'Grazing HELIOS corona harvests +14 Fuel/s instead of heat damage.' },
  ion_sail: { id: 'ion_sail', label: 'ION SAIL LOOM', short: 'Zero-Fuel Squall Boost', detail: 'Converts Ion Squall drag into zero-fuel +80% overdrive thrust.' },
  echo_lens: { id: 'echo_lens', label: 'ECHO LENS', short: '2× Lidar Scan Range', detail: 'Doubles lidar pulse radius into Ring III abyss fog.' },
  warp_cartograph: { id: 'warp_cartograph', label: 'WARP MAP', short: '2× Ring III Data', detail: 'Unveils Ring III slipstream relics and doubles Relic Data yield.' },
  belt_deflector: { id: 'belt_deflector', label: 'BELT SHIELD', short: '-75% Asteroid Impact', detail: 'Magnetic prow deflector reduces asteroid belt graze damage 75%.' },
  seismic_amp: { id: 'seismic_amp', label: 'SEISMIC AMP', short: '+40% Drill & Shield', detail: 'Amplifies rover drill core yield +40% and shields geyser vents.' },
};

const mkSite = ([id, name, ring, angle, orbitSpeed, radius, kind, palette, dataValue, mutationId, finding, strata, extra]) => ({
  id, name, ring, angle, orbitSpeed, radius, kind, palette, dataValue, mutationId, finding, strata, ...extra,
});

export const ANOMALY_TEMPLATES = [
  ['solar-reliquary', 'SOLAR RELIQUARY', 2, 0.92, 0.004, 44, 'relic', ['#fde047', '#713f12', '#fef9c3'], 640, 'belt_deflector',
    'Triangulated precursor ark yields Magnetic Belt Deflector (-75% belt dmg)!', ['Amber Shield Foil', 'Magneto-Coil Ring', 'Belt Deflector Matrix'], { orbitR: 495 }],
  ['phase-obelisk', 'PHASE OBELISK', 3, 2.42, 0.003, 48, 'crystal', ['#5eead4', '#134e4a', '#ccfbf1'], 780, 'seismic_amp',
    'Resonant Obelisk tunes drills (+40% Core Yield & Geyser Shield)!', ['Harmonic Basalt', 'Cryo-Damping Lattice', 'Seismic Amplifier'], { orbitR: 755 }],
  ['astra-monolith', 'ASTRA MONOLITH', 3, -0.78, 0.002, 52, 'zenith', ['#c084fc', '#3b0764', '#f3e8ff'], 880, null,
    'Uncharted deep-space monolith broadcasting ancient outer-rim star coordinates.', ['Obsidian Plinth', 'Aetheric Conduit', 'Star-Bridge Ledger'], { orbitR: 830 }],
].map(mkSite);

export const SITE_TEMPLATES = [
  ['solaris-relay', 'SOLARIS RELAY', 1, -0.78, 0.008, 46, 'station', ['#f7f1e3', '#c87a2b', '#33d6c8'], 120, null,
    'Home beacon calibrated. Free hull repair & full solar-cell refuel.', ['Alloy Hull Plating', 'Solar Capacitor Bank', 'Relay Telemetry Core'], { isHome: true }],
  ['ochre-mesa', 'OCHRE MESA', 1, 0.55, 0.009, 42, 'canyon', ['#e07a47', '#8c3b1e', '#f5c28c'], 180, null,
    'Layered iron-oxide canyon shelves show ancient solar-tide channels.', ['Red Silt Terrace', 'Basalt Fossil Bed', 'Magnetite Aquifer']],
  ['verdant-ring', 'VERDANT RING', 1, 2.15, 0.008, 44, 'biome', ['#38b28b', '#175e4d', '#b8f2d8'], 210, null,
    'Moss-covered orbital greenhouse still cycling oxygen & seed vaults.', ['Canopy Hydroponics', 'Root Bio-Filter', 'Seed Vault Alloy']],
  ['basalt-anvil', 'BASALT ANVIL', 1, 3.85, 0.010, 42, 'volcanic', ['#d9534f', '#522227', '#fbb657'], 220, 'ion_sail',
    'Recovered Ion Sail Loom from magnetic caldera core.', ['Scorched Pumice', 'Obsidian Conduit', 'Ion Sail Loom Cache']],
  ['khora-iv', 'KHORA-IV', 2, -0.22, 0.006, 58, 'ice', ['#67e8f9', '#164e63', '#e0f2fe'], 420, 'corona_skim',
    'Cryo-Spore Membrane extracted under ice shelf — enables Corona Skim!', ['Fractured Frost Crust', 'Brine Resonance Duct', 'Cryo-Spore Membrane']],
  ['aether-giant', 'AETHER GIANT', 2, 0.28, 0.005, 86, 'ringed', ['#f5b041', '#874d14', '#fdebd0'], 380, null,
    'Banded amber gas giant offers -55% fuel gravity slingshot corridor.', ['Upper Amber Cloud', 'Metallic Hydrogen Shear', 'Grav-Beacon Core'], { slingshot: true }],
  ['drift-freighter', 'DRIFT FREIGHTER', 2, 2.65, 0.007, 38, 'wreck', ['#e2c07d', '#5c4b32', '#33d6c8'], 360, null,
    'Survey barge flight logs reveal Belt Pass β and outer vault beacons.', ['Decompressed Bay', 'Flight Recorder Vault', 'Reserve Fuel Pod']],
  ['glass-spires', 'GLASS SPIRES', 2, 4.35, 0.006, 48, 'crystal', ['#a78bfa', '#3b2675', '#e9d5ff'], 410, 'echo_lens',
    'Prism quartz array amplifies lidar pulses 2× into Ring III fog.', ['Refractive Scree', 'Resonant Quartz Vein', 'Seismic Echo Lens']],
  ['sundial-vault', 'SUNDIAL VAULT', 3, 0.06, 0.003, 54, 'relic', ['#fbbf24', '#4b3621', '#fef3c7'], 760, 'warp_cartograph',
    'Precursor astrolabe awakens outer-ring slipstreams & doubles relic data.', ['Gilded Sundial Plate', 'Chronometer Gearwork', 'Warp Cartograph Matrix'], { hiddenInFog: true }],
  ['corona-archive', 'CORONA ARCHIVE', 3, 1.72, 0.004, 50, 'observatory', ['#38bdf8', '#1e3a5f', '#bae6fd'], 720, null,
    'High-orbit prism library archiving 4,000 years of stellar flare harmonics.', ['Solar Mirror Deck', 'Glass Memory Cylinders', 'Harmonic Index'], { hiddenInFog: true }],
  ['echo-abyss', 'ECHO ABYSS', 3, 3.38, 0.003, 50, 'abyss', ['#2dd4bf', '#133a44', '#99f6e4'], 790, null,
    'Bioluminescent trench moon pulsing with sub-surface acoustic beacons.', ['Abyssal Silt Shell', 'Luminescent Reef Vein', 'Acoustic Monolith'], { hiddenInFog: true }],
  ['zenith-beacon', 'ZENITH BEACON', 3, 4.92, 0.003, 62, 'zenith', ['#fcd34d', '#7c2d12', '#fffbeb'], 1100, null,
    'Outermost Solar Anchor awakened! Deep Frontier Atlas calibrated.', ['Outer Brass Bastion', 'Plasma Conduit Ring', 'Zenith Star-Chart'], { hiddenInFog: true }],
].map(mkSite);

export const VIEW_WIDTH = 1280, VIEW_HEIGHT = 800, WORLD_WIDTH = 2400, WORLD_HEIGHT = 1800, STAR_CENTER = { x: 1200, y: 900 };
export const PHYSICS = {
  thrustAccel: 420, overburnMult: 1.65, turnSpeed: 3.5, linearDrag: 0.78, maxSpeed: 395, baseBurnPerSec: 4.4,
  slingshotSavings: 0.55, squallPenalty: 1.65, scanCost: 2, baseScanRadius: 460, scanSpeed: 640, eclipseDays: 30,
  daysPerSec: 0.25, coronaDangerRadius: 158, coronaSkimRadius: 245, dockRadius: 64,
};
export const THROTTLE_MODES = {
  thrift: { id: 'thrift', label: 'COAST', thrustMult: 0.68, burnMult: 0.55, dragMult: 0.7, color: '#33d6c8' },
  cruise: { id: 'cruise', label: 'CRUISE', thrustMult: 1, burnMult: 1, dragMult: 1, color: '#fbbf24' },
  overburn: { id: 'overburn', label: 'BURN', thrustMult: 1.65, burnMult: 1.75, dragMult: 1.05, color: '#f97316' },
};
