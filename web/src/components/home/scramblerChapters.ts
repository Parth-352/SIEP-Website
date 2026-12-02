export type ScramblerSubsystemId =
  | 'all'
  | 'chassis'
  | 'battery'
  | 'powertrain'
  | 'hv_protection'
  | 'brakes'
  | 'cockpit'
  | 'suspension'
  | 'exterior';

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface WorldAtmosphereState {
  keyIntensity: number;
  rimIntensity: number;
  fillIntensity: number;
  fogDensity: number;
  emissiveBoost: number;
}

export interface MechanicalState {
  bodyLift: number;
  tankLift: number;
  lidOpenRad: number;
  batteryLiftY: number;
  scatterSlideX: number;
  coverSlideX: number;
  brakeOutX: number;
  chainScrollRate: number;
}

export interface HotspotSpec {
  id: string;
  label: string;
  detail: string;
  subsystem: Exclude<ScramblerSubsystemId, 'all'>;
}

export interface ScramblerChapter {
  id: string;
  number: string;
  subsystem: ScramblerSubsystemId;
  category: string;
  title: string;
  subtitle: string;
  description: string;
  align: 'left' | 'right' | 'center';
  scrollWeight: number;
  specs: { label: string; value: string }[];
  hotspots: HotspotSpec[];
  desktop: CameraPose;
  mobile: CameraPose;
  world: WorldAtmosphereState;
  mechanical: MechanicalState;
}

export const WORLD_BIBLE = {
  sentence:
    'Step into the Riders Bay fabrication bay to orbit the SIEP Season 7.0 Smart Scrambler at rest, peel back its armor, swap lid, and scatter shield to inspect every weld and HV bus, then wake the cockpit for rollout.',
  interactionContract:
    'Native scroll conducts camera travel, mechanical reveals, and bay lighting; hover, tap, and keyboard focus inspect named assemblies without breaking the route.',
  units: '1 unit = 1 meter',
  dimensions: { length: 2.022, width: 0.842, height: 1.175, wheelbase: 1.42 },
  damping: 5.2,
  maxDt: 1 / 30,
};

export const SCRAMBLER_CHAPTERS: ScramblerChapter[] = [
  {
    id: 'bay-arrival',
    number: '00',
    subsystem: 'all',
    category: 'SMART SCRAMBLER · SIEP 7.0',
    title: 'ENGINEERING THE NEXT RIDE',
    subtitle: 'Double-Cradle Electric Scrambler Digital Twin',
    description:
      'Rulebook-verified 490-part CAD assembly built by SNJB’s KBJ College of Engineering. Scroll through the fabrication bay to reveal the tubular chassis, top-swap pack, 5:1 520 chain drive, and solid hydraulic discs.',
    align: 'left',
    scrollWeight: 1.25,
    specs: [
      { label: 'Wheelbase', value: '1,420 mm' },
      { label: 'Footprint', value: '2.02 × 0.84 m' },
      { label: 'Drivetrain', value: '15T / 75T · 520' },
    ],
    hotspots: [
      {
        id: 'paddock-stand',
        label: 'Paddock Stand',
        detail: 'Detachable steel service stand (460 × 478 × 473 mm) grounded beside rear axle spools.',
        subsystem: 'chassis',
      },
      {
        id: 'high-fender',
        label: 'High Scrambler Fender',
        detail: 'Fork-brace-mounted front mudguard clearing 170 mm suspension travel.',
        subsystem: 'brakes',
      },
    ],
    desktop: { position: [3.15, 1.06, -2.55], target: [-0.46, 0.44, 0.24], fov: 35 },
    mobile: { position: [3.35, 1.04, -2.55], target: [0.0, 0.26, 0.14], fov: 44 },
    world: { keyIntensity: 2.6, rimIntensity: 2.2, fillIntensity: 1.0, fogDensity: 0.018, emissiveBoost: 0.35 },
    mechanical: {
      bodyLift: 0,
      tankLift: 0,
      lidOpenRad: 0,
      batteryLiftY: 0,
      scatterSlideX: 0,
      coverSlideX: 0,
      brakeOutX: 0,
      chainScrollRate: 0,
    },
  },
  {
    id: 'cradle-chassis',
    number: '01',
    subsystem: 'chassis',
    category: 'STRUCTURE & WELDS',
    title: 'DOUBLE-CRADLE SPINE',
    subtitle: 'Powder-Coated Chromoly Frame & Steering Stops',
    description:
      'Sculpted scrambler tank cowl and bench saddle rise gently to expose matte black powder-coated TIG stack-of-dimes weld beads, triangulated battery rails, bash-plate skid protection, and dedicated aluminium/nylon steering stoppers.',
    align: 'left',
    scrollWeight: 1.15,
    specs: [
      { label: 'Welds', value: '41 Black TIG' },
      { label: 'Steering Stops', value: 'Billet / Nylon' },
      { label: 'Skid Shield', value: 'Alloy + Gouges' },
    ],
    hotspots: [
      {
        id: 'steering-stop',
        label: 'Steering Stoppers',
        detail: 'Dedicated frame stops & lower triple-clamp strikers prevent fork-to-frame contact.',
        subsystem: 'chassis',
      },
      {
        id: 'bash-plate',
        label: 'Front Skid Plate',
        detail: 'Bead-blasted aluminum lower guard bolted across cradle rails with trail impact protection.',
        subsystem: 'chassis',
      },
    ],
    desktop: { position: [2.60, 0.94, -1.60], target: [-0.40, 0.48, 0.08], fov: 36 },
    mobile: { position: [2.95, 1.02, -1.95], target: [0.0, 0.36, 0.02], fov: 45 },
    world: { keyIntensity: 2.9, rimIntensity: 2.6, fillIntensity: 0.9, fogDensity: 0.024, emissiveBoost: 0.25 },
    mechanical: {
      bodyLift: 0.28,
      tankLift: 0.28,
      lidOpenRad: 0,
      batteryLiftY: 0,
      scatterSlideX: 0,
      coverSlideX: 0,
      brakeOutX: 0,
      chainScrollRate: 0,
    },
  },
  {
    id: 'swap-battery',
    number: '02',
    subsystem: 'battery',
    category: 'FORCED-AIR ENERGY BAY',
    title: 'TOP-SWAP BATTERY',
    subtitle: 'Quick-Release Tank Shroud, Top Hatch & Ducted Air',
    description:
      'The upper scrambler tank shroud lifts clear and the hinged battery lid swings open, revealing the removable inner alloy cell container, forced-air front fan intake with rear exhaust louvers, four bottom lock-nut brackets, and a reachable left charging port.',
    align: 'left',
    scrollWeight: 1.2,
    specs: [
      { label: 'Architecture', value: '2-Piece Swap' },
      { label: 'Cooling', value: 'Forced-Air Ducts' },
      { label: 'Mount', value: '4× Lock-Nut L' },
    ],
    hotspots: [
      {
        id: 'charge-port',
        label: 'Left Charging Port',
        detail: 'Reachable side-mounted insulated port with tethered weather cap.',
        subsystem: 'battery',
      },
      {
        id: 'air-inlet',
        label: 'Forced-Air Inlet',
        detail: 'Front louver shroud and rear warm-air exhaust (zero liquid cooling lines).',
        subsystem: 'battery',
      },
    ],
    desktop: { position: [2.35, 1.24, -1.72], target: [-0.36, 0.64, 0.12], fov: 35 },
    mobile: { position: [2.60, 1.24, -1.92], target: [0.0, 0.54, 0.06], fov: 44 },
    world: { keyIntensity: 2.7, rimIntensity: 2.4, fillIntensity: 1.15, fogDensity: 0.02, emissiveBoost: 0.35 },
    mechanical: {
      bodyLift: 0,
      tankLift: 0.34,
      lidOpenRad: 0.95,
      batteryLiftY: 0.20,
      scatterSlideX: 0,
      coverSlideX: 0,
      brakeOutX: 0,
      chainScrollRate: 0,
    },
  },
  {
    id: 'chain-drivetrain',
    number: '03',
    subsystem: 'powertrain',
    category: 'LEFT-SIDE 520 PROPULSION',
    title: 'IP67 MOTOR & CHAIN',
    subtitle: '5:1 Reduction (15T → 75T) & Swingarm-Pivot Geometry',
    description:
      'Sliding out the rigid scatter shield exposes the closed IP67 finless motor, leg pinch shields, 15T countershaft sprocket tucked 52 mm ahead of the swingarm pivot, chain slider, lower roller tensioner, and 75T spider ring.',
    align: 'left',
    scrollWeight: 1.35,
    specs: [
      { label: 'Motor Case', value: 'Closed IP67' },
      { label: 'Ratio', value: '15T → 75T (5:1)' },
      { label: 'Chain Spec', value: '520 X-Ring' },
    ],
    hotspots: [
      {
        id: 'scatter-shield',
        label: 'Rigid Scatter Shield',
        detail: 'Bolted strictly to motor mount and swingarm (never suspended from frame rails).',
        subsystem: 'powertrain',
      },
      {
        id: 'chain-tensioner',
        label: 'Roller Tensioner & Adjusters',
        detail: 'Spring-loaded lower roller plus slotted rear-axle index blocks maintain chain slack.',
        subsystem: 'powertrain',
      },
    ],
    desktop: { position: [-2.25, 0.60, 0.65], target: [0.0, 0.36, -0.06], fov: 35 },
    mobile: { position: [-2.65, 0.62, 1.35], target: [0.0, 0.24, 0.32], fov: 44 },
    world: { keyIntensity: 2.8, rimIntensity: 2.9, fillIntensity: 1.1, fogDensity: 0.018, emissiveBoost: 0.35 },
    mechanical: {
      bodyLift: 0,
      tankLift: 0,
      lidOpenRad: 0,
      batteryLiftY: 0,
      scatterSlideX: -0.14,
      coverSlideX: 0,
      brakeOutX: 0,
      chainScrollRate: 1.0,
    },
  },
  {
    id: 'hv-protection',
    number: '04',
    subsystem: 'hv_protection',
    category: 'HIGH-VOLTAGE SAFETY',
    title: 'MCB, FUSE & XLPO BUS',
    subtitle: 'Exposed Breaker, Class-T Fuse & Clamped Orange Leads',
    description:
      'The louvered right-side armor cover translates outward to reveal the finned controller box, visible red-toggle MCB breaker, copper Class-T fuse holder on its rigid bracket, and XLPO orange cables secured purely with metal P-clamps.',
    align: 'left',
    scrollWeight: 1.2,
    specs: [
      { label: 'Breaker / Fuse', value: 'MCB + Class-T' },
      { label: 'Cables', value: '7 mm XLPO' },
      { label: 'Fasteners', value: 'Metal P-Clamps' },
    ],
    hotspots: [
      {
        id: 'mcb-fuse',
        label: 'Visible MCB & Fuse',
        detail: 'Rigidly bracketed HV disconnect and copper-bus Class-T fuse unobstructed from right side.',
        subsystem: 'hv_protection',
      },
      {
        id: 'hv-armor',
        label: 'Louvered HV Cover',
        detail: 'High-mounted controller and cable armor standing clear where an exhaust would sit.',
        subsystem: 'hv_protection',
      },
    ],
    desktop: { position: [1.65, 0.68, 0.42], target: [-0.14, 0.50, 0.02], fov: 34 },
    mobile: { position: [1.95, 0.72, 0.55], target: [0.0, 0.42, 0.06], fov: 43 },
    world: { keyIntensity: 2.9, rimIntensity: 2.5, fillIntensity: 1.1, fogDensity: 0.02, emissiveBoost: 0.45 },
    mechanical: {
      bodyLift: 0,
      tankLift: 0,
      lidOpenRad: 0,
      batteryLiftY: 0,
      scatterSlideX: 0,
      coverSlideX: 0.16,
      brakeOutX: 0,
      chainScrollRate: 0,
    },
  },
  {
    id: 'brakes-suspension',
    number: '05',
    subsystem: 'brakes',
    category: 'HYDRAULIC & DYNAMICS',
    title: 'SOLID DISCS & USD FORKS',
    subtitle: '260 mm Front / 220 mm Rear Dual Circuits',
    description:
      'Gold anodized inverted forks and the copper rear monoshock frame two independent hydraulic brake circuits: a 260 mm solid circular-brushed front rotor with handlebar lever and a 220 mm right-side rear rotor with foot pedal.',
    align: 'left',
    scrollWeight: 1.15,
    specs: [
      { label: 'Front Rotor', value: '260 mm Solid' },
      { label: 'Rear Rotor', value: '220 mm Solid' },
      { label: 'Hydraulics', value: '2 Separate Lines' },
    ],
    hotspots: [
      {
        id: 'front-brake',
        label: '260 mm Front Disc',
        detail: 'Solid stainless rotor with bracketed caliper and braided steel line from bar cylinder.',
        subsystem: 'brakes',
      },
      {
        id: 'rear-brake',
        label: '220 mm Rear Disc',
        detail: 'Mounted opposite the left chain on the right hub, actuated by right footpeg pedal.',
        subsystem: 'brakes',
      },
    ],
    desktop: { position: [2.75, 0.58, 0.48], target: [-0.36, 0.36, 0.04], fov: 36 },
    mobile: { position: [3.10, 0.65, 0.65], target: [0.0, 0.28, 0.0], fov: 45 },
    world: { keyIntensity: 2.8, rimIntensity: 2.7, fillIntensity: 1.0, fogDensity: 0.018, emissiveBoost: 0.35 },
    mechanical: {
      bodyLift: 0,
      tankLift: 0,
      lidOpenRad: 0,
      batteryLiftY: 0,
      scatterSlideX: 0,
      coverSlideX: 0,
      brakeOutX: 0.14,
      chainScrollRate: 0,
    },
  },
  {
    id: 'cockpit-ignite',
    number: '06',
    subsystem: 'cockpit',
    category: 'CONTROLS & ROLL-OUT',
    title: 'COCKPIT IGNITION',
    subtitle: 'Dual Kill Switches, HVS Lamp & Subpixel Dash',
    description:
      'Above the tank crown and bars, the weather-sealed dashboard reads speed, SOC%, pack voltage, temperature, beam, and ride mode while the HVS ACTIVE lamp, fluted round headlight, and ruby brake lens power up for rollout.',
    align: 'right',
    scrollWeight: 1.4,
    specs: [
      { label: 'Safety Cuts', value: 'Bar + Frame Kill' },
      { label: 'Dashboard', value: '6.9 × 4.4 in HUD' },
      { label: 'Lighting', value: 'Round Head/Tail + 35W' },
    ],
    hotspots: [
      {
        id: 'hud-hvs',
        label: 'HUD & HVS Active',
        detail: 'Compact dash mounted behind headlight line with illuminated red HVS ACTIVE indicator.',
        subsystem: 'cockpit',
      },
      {
        id: 'kill-switches',
        label: 'Dual Kill Switches',
        detail: 'Two rigid red mushroom switches (handlebar & exterior right frame) with vinyl labels.',
        subsystem: 'cockpit',
      },
    ],
    desktop: { position: [1.45, 1.24, -1.62], target: [0.16, 0.90, -0.26], fov: 35 },
    mobile: { position: [1.65, 1.26, -1.85], target: [0.0, 0.72, -0.30], fov: 45 },
    world: { keyIntensity: 2.3, rimIntensity: 3.1, fillIntensity: 0.9, fogDensity: 0.014, emissiveBoost: 1.0 },
    mechanical: {
      bodyLift: 0,
      tankLift: 0,
      lidOpenRad: 0,
      batteryLiftY: 0,
      scatterSlideX: 0,
      coverSlideX: 0,
      brakeOutX: 0,
      chainScrollRate: 0.45,
    },
  },
];
