import * as THREE from 'three';

export type SubsystemId =
  | 'chassis'
  | 'battery'
  | 'powertrain'
  | 'electronics'
  | 'suspension'
  | 'wheels_brakes'
  | 'cockpit'
  | 'bodywork';

export const SUBSYSTEM_ORDER: SubsystemId[] = [
  'chassis',
  'battery',
  'powertrain',
  'electronics',
  'suspension',
  'wheels_brakes',
  'cockpit',
  'bodywork',
];

export const SUBSYSTEM_META: Record<
  SubsystemId,
  { code: string; label: string; shortLabel: string; summary: string }
> = {
  chassis: {
    code: '01',
    label: 'Chassis & Cradle',
    shortLabel: 'Chassis',
    summary: 'Double-cradle tubular steel frame, headstock & skid protection',
  },
  battery: {
    code: '02',
    label: 'Battery Pack',
    shortLabel: 'Battery',
    summary: 'Top-swap titanium monocoque enclosure & thermal louver array',
  },
  powertrain: {
    code: '03',
    label: 'Powertrain & Drive',
    shortLabel: 'Powertrain',
    summary: 'Mid-drive BLDC motor, 15T/48T sprockets, 520 chain & UVW bus',
  },
  electronics: {
    code: '04',
    label: 'HV Electronics',
    shortLabel: 'Electronics',
    summary: 'Controller heatsink, VCU enclosure, Class-T fuse & GPS telemetry',
  },
  suspension: {
    code: '05',
    label: 'Suspension',
    shortLabel: 'Suspension',
    summary: 'Inverted USD front forks, triple clamps & rear box-section monoshock',
  },
  wheels_brakes: {
    code: '06',
    label: 'Wheels & Brakes',
    shortLabel: 'Wheels/Brakes',
    summary: 'Wire-spoked scrambler wheels & wave-rotor hydraulic disc brakes',
  },
  cockpit: {
    code: '07',
    label: 'Cockpit & Controls',
    shortLabel: 'Cockpit',
    summary: 'Tapered bars, TFT telemetry cluster, MDS kill switch & levers',
  },
  bodywork: {
    code: '08',
    label: 'Bodywork & Lighting',
    shortLabel: 'Bodywork',
    summary: 'Sculpted scrambler tank shroud, pleated bench seat & DRL halo',
  },
};

export interface PartMetadata {
  part_id: string;
  subsystem: SubsystemId;
  title: string;
  spec: string;
  explode_vec: [number, number, number];
  meshName: string;
  boundingCenter: [number, number, number];
  boundingRadius: number;
}

export interface HoverInfo {
  part: PartMetadata;
  x: number;
  y: number;
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface ShowcaseChapter {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  focusSubsystems: SubsystemId[];
  align: 'left' | 'right';
  specs: { label: string; value: string }[];
  desktop: CameraPose;
  mobile: CameraPose;
}

export interface ShowcaseRigState {
  scrollProgress: number;
  activeChapterIndex: number;
  explodeAmount: number;
  targetExplode: number;
  xrayEnabled: boolean;
  spinEnabled: boolean;
  orbitEnabled: boolean;
  hoveredPartId: string | null;
  isolatedPartId: string | null;
  reducedMotion: boolean;
  turntableAngle: number;
}

const VALID_SUBSYSTEMS = new Set<string>(SUBSYSTEM_ORDER);

export function normalizeSubsystem(raw: unknown, meshName: string): SubsystemId {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (VALID_SUBSYSTEMS.has(clean)) return clean as SubsystemId;
    if (clean === 'hv_protection') return 'electronics';
    if (clean === 'brakes' || clean === 'wheels') return 'wheels_brakes';
    if (clean === 'exterior') return 'bodywork';
  }
  const n = meshName.toLowerCase();
  if (n.startsWith('chassis') || n.includes('frame') || n.includes('cradle')) return 'chassis';
  if (n.startsWith('battery') || n.includes('cell') || n.includes('soc')) return 'battery';
  if (n.startsWith('powertrain') || n.includes('motor') || n.includes('sprocket') || n.includes('chain')) return 'powertrain';
  if (n.startsWith('elec') || n.includes('vcu') || n.includes('pdu') || n.includes('fuse') || n.includes('gps')) return 'electronics';
  if (n.startsWith('susp') || n.includes('fork') || n.includes('swingarm') || n.includes('monoshock')) return 'suspension';
  if (n.startsWith('wheel') || n.startsWith('brake') || n.includes('rotor') || n.includes('caliper') || n.includes('tire')) return 'wheels_brakes';
  if (n.startsWith('cockpit') || n.includes('handlebar') || n.includes('tft') || n.includes('lever') || n.includes('mirror')) return 'cockpit';
  return 'bodywork';
}

function parseExplodeVec(raw: unknown, center: THREE.Vector3): [number, number, number] {
  if (raw && (Array.isArray(raw) || ArrayBuffer.isView(raw) || typeof raw === 'object')) {
    const arr = Array.from(raw as ArrayLike<number>);
    if (arr.length >= 3 && arr.every((v) => typeof v === 'number' && Number.isFinite(v))) {
      return [arr[0], arr[1], arr[2]];
    }
  }
  // Fallback radial vector away from bike core (0, 0.52, 0)
  const dir = center.clone().sub(new THREE.Vector3(0, 0.52, 0));
  if (dir.lengthSq() < 0.001) dir.set(0, 1, 0);
  dir.normalize().multiplyScalar(0.35);
  return [dir.x, dir.y, dir.z];
}

export function resolvePartMetadata(mesh: THREE.Mesh, center: THREE.Vector3, radius: number): PartMetadata {
  const ud = (mesh.userData ?? {}) as Record<string, unknown>;
  const parentUd = (mesh.parent?.userData ?? {}) as Record<string, unknown>;
  const pick = (key: string) => (ud[key] !== undefined ? ud[key] : parentUd[key]);

  const rawName = mesh.name || 'Scrambler_Part';
  const rawPartId = pick('part_id');
  const part_id = typeof rawPartId === 'string' && rawPartId.trim() ? rawPartId.trim() : rawName;
  const subsystem = normalizeSubsystem(pick('subsystem'), rawName);
  const rawTitle = pick('title');
  const title =
    typeof rawTitle === 'string' && rawTitle.trim()
      ? rawTitle.trim()
      : rawName.replace(/_/g, ' ');
  const rawSpec = pick('spec');
  const spec =
    typeof rawSpec === 'string' && rawSpec.trim()
      ? rawSpec.trim()
      : `${SUBSYSTEM_META[subsystem].label} · SIEP 7.0 CAD Component`;
  const explode_vec = parseExplodeVec(pick('explode_vec'), center);

  return {
    part_id,
    subsystem,
    title,
    spec,
    explode_vec,
    meshName: rawName,
    boundingCenter: [center.x, center.y, center.z],
    boundingRadius: Math.max(0.06, radius),
  };
}
