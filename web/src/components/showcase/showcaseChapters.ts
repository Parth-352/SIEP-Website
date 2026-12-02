import { ShowcaseChapter } from './showcaseTypes';

export const SHOWCASE_CHAPTERS: ShowcaseChapter[] = [
  {
    id: 'overview',
    number: '00',
    title: 'Smart Scrambler Twin',
    subtitle: 'Full-Vehicle Engineering Assembly',
    description:
      'Every mechanical, structural, and high-voltage subassembly of the Riders Bay SIEP Season 7.0 Smart Scrambler—exploded, raycast-inspectable, and built to competition spec.',
    focusSubsystems: [],
    align: 'left',
    specs: [
      { label: 'Wheelbase', value: '1,400 mm' },
      { label: 'Seat / Clearance', value: '820 / 180 mm' },
      { label: 'Architecture', value: '72V Mid-Drive' },
    ],
    desktop: { position: [3.45, 1.18, -2.95], target: [0.0, 0.48, 0.0], fov: 35 },
    mobile: { position: [4.20, 1.25, -3.45], target: [0.0, 0.10, 0.0], fov: 42 },
  },
  {
    id: 'chassis',
    number: '01',
    title: 'Double-Cradle Chassis',
    subtitle: 'Tubular Steel Backbone & Skid Armor',
    description:
      '27° rake headstock gusseted into twin lower cradle rails, cross-braces, rear subframe loop, and an alloy belly skid plate engineered for torsional rigidity.',
    focusSubsystems: ['chassis'],
    align: 'right',
    specs: [
      { label: 'Steering Rake', value: '27.0°' },
      { label: 'Cradle Span', value: '256 mm' },
      { label: 'Subframe', value: 'TIG Steel Loop' },
    ],
    desktop: { position: [2.45, 0.94, -1.65], target: [0.0, 0.50, -0.04], fov: 34 },
    mobile: { position: [3.40, 1.05, -2.35], target: [0.0, 0.12, 0.0], fov: 41 },
  },
  {
    id: 'battery',
    number: '02',
    title: 'Top-Swap Battery Pack',
    subtitle: 'Titanium Monocoque & Thermal Ducting',
    description:
      'As the tank lifts clear, the top-swap hatch opens to reveal the removable 72V 40Ah Li-Ion cell core, dual cooling fins, ram-air intake shroud, exhaust louvers, and live SOC bar.',
    focusSubsystems: ['battery'],
    align: 'left',
    specs: [
      { label: 'Access', value: 'Top-Swap Lid' },
      { label: 'Cooling', value: 'Ram-Air + Fins' },
      { label: 'Telemetry', value: 'Live SOC Strip' },
    ],
    desktop: { position: [-2.38, 1.10, 0.96], target: [0.0, 0.57, -0.08], fov: 32 },
    mobile: { position: [-3.25, 1.18, 1.28], target: [0.0, 0.18, -0.08], fov: 40 },
  },
  {
    id: 'powertrain',
    number: '03',
    title: 'Mid-Drive Powertrain',
    subtitle: 'BLDC Motor, 520 Chain & Scatter Guard',
    description:
      'Cradle-mounted brushless motor driving a 15T-to-48T 520 chain loop with billet hangers, tensioner roller, anodized end-bell, and safety scatter shield.',
    focusSubsystems: ['powertrain'],
    align: 'right',
    specs: [
      { label: 'Ratio', value: '15T / 48T (3.2:1)' },
      { label: 'Chain Spec', value: '520 Heavy-Duty' },
      { label: 'Bus', value: '3-Phase UVW' },
    ],
    desktop: { position: [1.95, 0.74, 1.35], target: [0.0, 0.36, 0.20], fov: 33 },
    mobile: { position: [2.85, 0.88, 1.90], target: [0.0, 0.12, 0.18], fov: 40 },
  },
  {
    id: 'electronics',
    number: '04',
    title: 'HV Electronics Bay',
    subtitle: 'Controller, VCU, Class-T Fuse & GPS',
    description:
      'Finned traction controller paired with a smoked-window VCU PCB housing, Class-T HV protection fuse, manual circuit breaker, and GPS telemetry puck.',
    focusSubsystems: ['electronics'],
    align: 'left',
    specs: [
      { label: 'Protection', value: 'Class-T + MCB' },
      { label: 'Compute', value: 'Custom VCU PCB' },
      { label: 'Tracking', value: 'GPS Telemetry' },
    ],
    desktop: { position: [-2.05, 1.12, 1.20], target: [0.0, 0.58, 0.08], fov: 33 },
    mobile: { position: [-2.95, 1.18, 1.85], target: [0.0, 0.18, 0.06], fov: 40 },
  },
  {
    id: 'suspension',
    number: '05',
    title: 'USD & Monoshock',
    subtitle: 'Inverted Front Forks & Rear Swingarm',
    description:
      'CNC upper and lower triple clamps holding gold-anodized USD fork tubes and chrome stanchions up front, balanced by a box-section swingarm and coil monoshock.',
    focusSubsystems: ['suspension'],
    align: 'right',
    specs: [
      { label: 'Front', value: 'Inverted USD Fork' },
      { label: 'Clamps', value: 'Dual CNC Billet' },
      { label: 'Rear', value: 'Coil Monoshock' },
    ],
    desktop: { position: [2.45, 0.96, -1.95], target: [0.0, 0.52, -0.20], fov: 34 },
    mobile: { position: [3.45, 1.08, -2.55], target: [0.0, 0.12, -0.15], fov: 41 },
  },
  {
    id: 'wheels_brakes',
    number: '06',
    title: 'Wheels & Wave Brakes',
    subtitle: 'Spoked Scrambler Hoops & Hydraulic Discs',
    description:
      'Dual-sport tread tires laced onto spoked rims with wave-profile hydraulic brake rotors and twin-piston calipers sized for repeatable competition stops.',
    focusSubsystems: ['wheels_brakes'],
    align: 'left',
    specs: [
      { label: 'Front / Rear R', value: '308 / 305 mm' },
      { label: 'Rotors', value: 'Wave Hydraulic' },
      { label: 'Lacing', value: 'Wire Spoke' },
    ],
    desktop: { position: [-2.65, 0.80, -1.85], target: [0.0, 0.34, -0.15], fov: 34 },
    mobile: { position: [-3.65, 0.96, -2.55], target: [0.0, 0.10, -0.10], fov: 41 },
  },
  {
    id: 'cockpit_bodywork',
    number: '07',
    title: 'Cockpit & Bodywork',
    subtitle: 'Rider Ergonomics & Scrambler Silhouette',
    description:
      'Tapered bars with TFT cluster and MDS kill switch meet a sculpted orange tank cowl, knee pads, pleated leather bench seat, and X-grill DRL halo.',
    focusSubsystems: ['cockpit', 'bodywork'],
    align: 'right',
    specs: [
      { label: 'Interface', value: 'TFT + MDS Kill' },
      { label: 'Lighting', value: 'DRL Halo + Tail' },
      { label: 'Ergonomics', value: 'Pleated Bench' },
    ],
    desktop: { position: [2.15, 1.32, -1.38], target: [0.0, 0.74, -0.08], fov: 34 },
    mobile: { position: [3.10, 1.38, -2.05], target: [0.0, 0.24, -0.08], fov: 41 },
  },
];
