export type SubsystemId =
  | 'all'
  | 'chassis'
  | 'powertrain'
  | 'battery'
  | 'motion'
  | 'body'
  | 'smart';

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface BikeChapter {
  id: string;
  number: string;
  subsystem: SubsystemId;
  category: string;
  title: string;
  subtitle: string;
  description: string;
  align: 'left' | 'right' | 'center';
  explodeTarget: number;
  specs: { label: string; value: string }[];
  desktop: CameraPose;
  mobile: CameraPose;
}

export const BIKE_CHAPTERS: BikeChapter[] = [
  {
    id: 'hero',
    number: '00',
    subsystem: 'all',
    category: 'SMART SCRAMBLER',
    title: 'ENGINEERING THE NEXT RIDE',
    subtitle: 'SIEP Season 7.0 Digital Twin',
    description:
      'Scroll to disassemble the Smart Scrambler into its six engineering subsystems, inspect individual CAD assemblies, and see how every watt and weld locks together.',
    align: 'left',
    explodeTarget: 0,
    specs: [
      { label: 'Peak Power', value: '5.0 kW' },
      { label: 'Energy', value: '2.88 kWh' },
      { label: 'Stiffness', value: '1,420 Nm/deg' },
    ],
    desktop: { position: [2.75, 0.56, -2.55], target: [-0.45, 0.06, 0.05], fov: 36 },
    mobile: { position: [3.15, 0.62, -2.85], target: [0, 0.25, 0.05], fov: 44 },
  },
  {
    id: 'chassis',
    number: '01',
    subsystem: 'chassis',
    category: 'STRUCTURE',
    title: 'CHASSIS',
    subtitle: 'AISC 4130 Chromoly Spaceframe',
    description:
      'The structural spine separates free of body panels and wheels to expose fishmouth-welded tubular triangulation, headstock gussets, and the CNC skid plate.',
    align: 'left',
    explodeTarget: 0.92,
    specs: [
      { label: 'Material', value: '4130 Steel' },
      { label: 'Rigidity', value: '1,420 Nm/deg' },
      { label: 'Safety', value: '> 2.3x FOS' },
    ],
    desktop: { position: [3.15, 0.56, -1.95], target: [-0.45, 0.08, 0.05], fov: 37 },
    mobile: { position: [3.4, 0.65, -2.1], target: [0, 0.28, 0.05], fov: 45 },
  },
  {
    id: 'powertrain',
    number: '02',
    subsystem: 'powertrain',
    category: 'PROPULSION',
    title: 'POWERTRAIN',
    subtitle: '5.0 kW Mid-Drive BLDC & 520 Chain',
    description:
      'Motor unit, CNC hanger plates, three-phase HV leads, gold 520 drive chain, and 48-tooth rear sprocket shift outward for unobstructed drive inspection.',
    align: 'right',
    explodeTarget: 1,
    specs: [
      { label: 'Output', value: '5.0 kW BLDC' },
      { label: 'Drive', value: '520 / 48T' },
      { label: 'Climb', value: '40 deg Max' },
    ],
    desktop: { position: [-2.75, 0.3, 1.85], target: [0.42, -0.08, 0.25], fov: 36 },
    mobile: { position: [-3.15, 0.42, 2.1], target: [0.08, 0.14, 0.22], fov: 44 },
  },
  {
    id: 'battery',
    number: '03',
    subsystem: 'battery',
    category: 'ENERGY STORAGE',
    title: 'BATTERY PACK',
    subtitle: '72V 40Ah Vertical Monocoque',
    description:
      'The high-density lithium pack slides laterally out of the central bay, revealing finned thermal dissipation, CNC clamps, and the active SOC indicator.',
    align: 'left',
    explodeTarget: 1,
    specs: [
      { label: 'Voltage', value: '72V 40Ah' },
      { label: 'Capacity', value: '2.88 kWh' },
      { label: 'BMS', value: 'Active Balance' },
    ],
    desktop: { position: [-2.65, 0.48, -1.75], target: [-0.48, 0.08, -0.25], fov: 35 },
    mobile: { position: [-2.95, 0.55, -1.95], target: [-0.22, 0.2, -0.22], fov: 44 },
  },
  {
    id: 'motion',
    number: '04',
    subsystem: 'motion',
    category: 'DYNAMICS',
    title: 'MOTION',
    subtitle: 'USD Forks, Monoshock & Wave Rotors',
    description:
      'Front inverted forks and rear box-section swingarm translate axially away from the frame, isolating dual-sport wire wheels, orange coilover, and hydraulic wave discs.',
    align: 'right',
    explodeTarget: 1,
    specs: [
      { label: 'Front', value: 'USD Forks' },
      { label: 'Rear', value: 'Monoshock' },
      { label: 'Clearance', value: '180 mm' },
    ],
    desktop: { position: [4.25, 0.58, 0.45], target: [0.42, -0.04, 0.0], fov: 40 },
    mobile: { position: [4.1, 0.62, 0.65], target: [0, 0.18, 0.0], fov: 47 },
  },
  {
    id: 'body',
    number: '05',
    subsystem: 'body',
    category: 'ERGONOMICS',
    title: 'BODYWORK',
    subtitle: 'Sculpted Tank, Pleated Saddle & LED Halo',
    description:
      'Composite tank cover, pleated scrambler bench, X-grille headlight, and tail tidy elevate above the frame to show clearance, stance, and silhouette.',
    align: 'left',
    explodeTarget: 0.95,
    specs: [
      { label: 'Seat', value: '810 mm' },
      { label: 'Wheelbase', value: '1,340 mm' },
      { label: 'Headlight', value: 'X-Grille DRL' },
    ],
    desktop: { position: [2.95, 1.0, -2.25], target: [-0.4, 0.28, -0.05], fov: 37 },
    mobile: { position: [3.2, 1.1, -2.5], target: [0, 0.4, -0.05], fov: 45 },
  },
  {
    id: 'smart',
    number: '06',
    subsystem: 'smart',
    category: 'INTELLIGENCE',
    title: 'SMART SYSTEM',
    subtitle: 'Cockpit, Dual ESP32 VCU & Class-T PDU',
    description:
      'Handlebar switchgear, TFT instrumentation, dual-side MDS emergency kill switch, CAN 2.0B VCU, and high-voltage Class-T PDU rise into focus.',
    align: 'right',
    explodeTarget: 0.9,
    specs: [
      { label: 'Bus', value: 'CAN 2.0B' },
      { label: 'Safety Cut', value: '< 100 ms MDS' },
      { label: 'HV Guard', value: 'Class-T + HVIL' },
    ],
    desktop: { position: [-2.15, 1.25, -1.85], target: [0.28, 0.62, -0.32], fov: 34 },
    mobile: { position: [-2.35, 1.4, -2.05], target: [0, 0.68, -0.3], fov: 42 },
  },
  {
    id: 'ready',
    number: '07',
    subsystem: 'all',
    category: 'REASSEMBLED',
    title: 'READY TO RIDE',
    subtitle: 'Complete Competition Scrambler',
    description:
      'Every subsystem locks back into the AISC 4130 frame—validated for endurance, acceleration, and 40-degree hill-climb scrutiny.',
    align: 'center',
    explodeTarget: 0,
    specs: [
      { label: 'Class', value: 'Self-Manufactured' },
      { label: 'Event', value: 'SIEP Season 7.0' },
      { label: 'Team', value: 'Riders Bay SNJB' },
    ],
    desktop: { position: [2.75, 0.45, 1.45], target: [0, 0.05, 0.0], fov: 35 },
    mobile: { position: [3.2, 0.55, 1.7], target: [0, 0.2, 0.0], fov: 44 },
  },
];
