// HELIOSWAKE v3 核心配置：2400×1800大世界坐标、视口尺寸、三档推力、6项船体变异与隐藏三角定位奇点
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;
export const STAR_CENTER = { x: 1200, y: 900 };

export const PHYSICS = {
  thrustAccel: 420,
  overburnMult: 1.65,
  turnSpeed: 3.5,
  linearDrag: 0.78,
  maxSpeed: 395,
  baseBurnPerSec: 4.4,
  slingshotSavings: 0.55,
  squallPenalty: 1.65,
  scanCost: 2,
  baseScanRadius: 460,
  scanSpeed: 640,
  eclipseDays: 30,
  daysPerSec: 0.25,
  coronaDangerRadius: 158,
  coronaSkimRadius: 245,
  dockRadius: 64,
};

export const THROTTLE_MODES = {
  thrift: { id: 'thrift', label: 'COAST', thrustMult: 0.68, burnMult: 0.55, dragMult: 0.70, color: '#33d6c8' },
  cruise: { id: 'cruise', label: 'CRUISE', thrustMult: 1.0, burnMult: 1.0, dragMult: 1.0, color: '#fbbf24' },
  overburn: { id: 'overburn', label: 'BURN', thrustMult: 1.65, burnMult: 1.75, dragMult: 1.05, color: '#f97316' },
};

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

export const SITE_TEMPLATES = [
  {
    id: 'solaris-relay', name: 'SOLARIS RELAY', ring: 1, angle: -0.78, orbitSpeed: 0.008, radius: 46, kind: 'station',
    palette: ['#f7f1e3', '#c87a2b', '#33d6c8'], dataValue: 120, mutationId: null, isHome: true,
    finding: 'Home beacon calibrated. Free hull repair & full solar-cell refuel.',
    strata: ['Alloy Hull Plating', 'Solar Capacitor Bank', 'Relay Telemetry Core'],
  },
  {
    id: 'ochre-mesa', name: 'OCHRE MESA', ring: 1, angle: 0.55, orbitSpeed: 0.009, radius: 42, kind: 'canyon',
    palette: ['#e07a47', '#8c3b1e', '#f5c28c'], dataValue: 180, mutationId: null,
    finding: 'Layered iron-oxide canyon shelves show ancient solar-tide channels.',
    strata: ['Red Silt Terrace', 'Basalt Fossil Bed', 'Magnetite Aquifer'],
  },
  {
    id: 'verdant-ring', name: 'VERDANT RING', ring: 1, angle: 2.15, orbitSpeed: 0.008, radius: 44, kind: 'biome',
    palette: ['#38b28b', '#175e4d', '#b8f2d8'], dataValue: 210, mutationId: null,
    finding: 'Moss-covered orbital greenhouse still cycling oxygen & seed vaults.',
    strata: ['Canopy Hydroponics', 'Root Bio-Filter', 'Seed Vault Alloy'],
  },
  {
    id: 'basalt-anvil', name: 'BASALT ANVIL', ring: 1, angle: 3.85, orbitSpeed: 0.010, radius: 42, kind: 'volcanic',
    palette: ['#d9534f', '#522227', '#fbb657'], dataValue: 220, mutationId: 'ion_sail',
    finding: 'Recovered Ion Sail Loom from magnetic caldera core.',
    strata: ['Scorched Pumice', 'Obsidian Conduit', 'Ion Sail Loom Cache'],
  },
  {
    id: 'khora-iv', name: 'KHORA-IV', ring: 2, angle: -0.22, orbitSpeed: 0.006, radius: 58, kind: 'ice',
    palette: ['#67e8f9', '#164e63', '#e0f2fe'], dataValue: 420, mutationId: 'corona_skim',
    finding: 'Cryo-Spore Membrane extracted under ice shelf — enables Corona Skim!',
    strata: ['Fractured Frost Crust', 'Brine Resonance Duct', 'Cryo-Spore Membrane'],
  },
  {
    id: 'aether-giant', name: 'AETHER GIANT', ring: 2, angle: 0.28, orbitSpeed: 0.005, radius: 86, kind: 'ringed',
    palette: ['#f5b041', '#874d14', '#fdebd0'], dataValue: 380, mutationId: null, slingshot: true,
    finding: 'Banded amber gas giant offers -55% fuel gravity slingshot corridor.',
    strata: ['Upper Amber Cloud', 'Metallic Hydrogen Shear', 'Grav-Beacon Core'],
  },
  {
    id: 'drift-freighter', name: 'DRIFT FREIGHTER', ring: 2, angle: 2.65, orbitSpeed: 0.007, radius: 38, kind: 'wreck',
    palette: ['#e2c07d', '#5c4b32', '#33d6c8'], dataValue: 360, mutationId: null,
    finding: 'Survey barge flight logs reveal Belt Pass β and outer vault beacons.',
    strata: ['Decompressed Bay', 'Flight Recorder Vault', 'Reserve Fuel Pod'],
  },
  {
    id: 'glass-spires', name: 'GLASS SPIRES', ring: 2, angle: 4.35, orbitSpeed: 0.006, radius: 48, kind: 'crystal',
    palette: ['#a78bfa', '#3b2675', '#e9d5ff'], dataValue: 410, mutationId: 'echo_lens',
    finding: 'Prism quartz array amplifies lidar pulses 2× into Ring III fog.',
    strata: ['Refractive Scree', 'Resonant Quartz Vein', 'Seismic Echo Lens'],
  },
  {
    id: 'sundial-vault', name: 'SUNDIAL VAULT', ring: 3, angle: 0.06, orbitSpeed: 0.003, radius: 54, kind: 'relic',
    palette: ['#fbbf24', '#4b3621', '#fef3c7'], dataValue: 760, mutationId: 'warp_cartograph', hiddenInFog: true,
    finding: 'Precursor astrolabe awakens outer-ring slipstreams & doubles relic data.',
    strata: ['Gilded Sundial Plate', 'Chronometer Gearwork', 'Warp Cartograph Matrix'],
  },
  {
    id: 'corona-archive', name: 'CORONA ARCHIVE', ring: 3, angle: 1.72, orbitSpeed: 0.004, radius: 50, kind: 'observatory',
    palette: ['#38bdf8', '#1e3a5f', '#bae6fd'], dataValue: 720, mutationId: null, hiddenInFog: true,
    finding: 'High-orbit prism library archiving 4,000 years of stellar flare harmonics.',
    strata: ['Solar Mirror Deck', 'Glass Memory Cylinders', 'Harmonic Index'],
  },
  {
    id: 'echo-abyss', name: 'ECHO ABYSS', ring: 3, angle: 3.38, orbitSpeed: 0.003, radius: 50, kind: 'abyss',
    palette: ['#2dd4bf', '#133a44', '#99f6e4'], dataValue: 790, mutationId: null, hiddenInFog: true,
    finding: 'Bioluminescent trench moon pulsing with sub-surface acoustic beacons.',
    strata: ['Abyssal Silt Shell', 'Luminescent Reef Vein', 'Acoustic Monolith'],
  },
  {
    id: 'zenith-beacon', name: 'ZENITH BEACON', ring: 3, angle: 4.92, orbitSpeed: 0.003, radius: 62, kind: 'zenith',
    palette: ['#fcd34d', '#7c2d12', '#fffbeb'], dataValue: 1100, mutationId: null, hiddenInFog: true,
    finding: 'Outermost Solar Anchor awakened! Deep Frontier Atlas calibrated.',
    strata: ['Outer Brass Bastion', 'Plasma Conduit Ring', 'Zenith Star-Chart'],
  },
];

export const ANOMALY_TEMPLATES = [
  {
    id: 'solar-reliquary', name: 'SOLAR RELIQUARY', ring: 2, angle: 0.92, orbitR: 495, orbitSpeed: 0.004, radius: 44, kind: 'relic',
    palette: ['#fde047', '#713f12', '#fef9c3'], dataValue: 640, mutationId: 'belt_deflector',
    finding: 'Triangulated precursor ark yields Magnetic Belt Deflector (-75% belt dmg)!',
    strata: ['Amber Shield Foil', 'Magneto-Coil Ring', 'Belt Deflector Matrix'],
  },
  {
    id: 'phase-obelisk', name: 'PHASE OBELISK', ring: 3, angle: 2.42, orbitR: 755, orbitSpeed: 0.003, radius: 48, kind: 'crystal',
    palette: ['#5eead4', '#134e4a', '#ccfbf1'], dataValue: 780, mutationId: 'seismic_amp',
    finding: 'Resonant Obelisk tunes drills (+40% Core Yield & Geyser Shield)!',
    strata: ['Harmonic Basalt', 'Cryo-Damping Lattice', 'Seismic Amplifier'],
  },
  {
    id: 'astra-monolith', name: 'ASTRA MONOLITH', ring: 3, angle: -0.78, orbitR: 830, orbitSpeed: 0.002, radius: 52, kind: 'zenith',
    palette: ['#c084fc', '#3b0764', '#f3e8ff'], dataValue: 880, mutationId: null,
    finding: 'Uncharted deep-space monolith broadcasting ancient outer-rim star coordinates.',
    strata: ['Obsidian Plinth', 'Aetheric Conduit', 'Star-Bridge Ledger'],
  },
];
