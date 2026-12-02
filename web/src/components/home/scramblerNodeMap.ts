import * as THREE from 'three';
import { SCRAMBLER_CHAPTERS, ScramblerSubsystemId } from './scramblerChapters';

export type MechanicalGroupRole =
  | 'static'
  | 'tank_cowl'
  | 'body_lift'
  | 'battery_lid'
  | 'battery_inner'
  | 'scatter_shield'
  | 'cable_cover_r'
  | 'brake_out_r'
  | 'brake_out_l'
  | 'emissive_optic';

export interface ClassifiedMeshEntry {
  object: THREE.Object3D;
  name: string;
  subsystem: Exclude<ScramblerSubsystemId, 'all'>;
  hotspotId: string | null;
  role: MechanicalGroupRole;
  basePosition: THREE.Vector3;
  baseRotation: THREE.Euler;
  materials: {
    material: THREE.MeshStandardMaterial;
    baseColor: THREE.Color;
    baseEmissive: THREE.Color;
    baseEmissiveIntensity: number;
  }[];
}

const HIGHLIGHT_TINT = new THREE.Color('#f59e0b');
const NOOP_RAYCAST = () => {};

const MAJOR_SHADOW_PREFIXES = [
  'Tank_Shroud_Shell',
  'Seat_Bench_Flat830',
  'Tire_',
  'Fork_GoldOuterTube_',
  'Battery_Casing_Body',
  'Battery_Container_Inner',
  'Battery_TopLid',
  'Motor_Housing_IP67',
  'Swingarm_',
  'Mudguard_',
  'Headlight_Housing',
  'Static__chassis__',
  'Static__brakes__',
  'Static__suspension__',
];

const HERO_PICKABLE_PREFIXES = [
  'Tank_Shroud_Shell',
  'Seat_Bench_Flat830',
  'Battery_Casing_Body',
  'Battery_Container_Inner',
  'Battery_TopLid',
  'Battery_ChargingPort',
  'Battery_AirInlet_',
  'Motor_Housing_IP67',
  'Drive_Chain_520',
  'Drive_Sprocket_',
  'ScatterShield_Chain',
  'Controller_Box',
  'Cable_Controller_Cover_R',
  'FuseHolder_',
  'MCB_',
  'HV_MCB_',
  'BrakeDisc_',
  'BrakeCaliper_',
  'Dashboard_Housing',
  'Headlight_Housing',
  'KillSwitch_',
  'NumberPlate_Side_',
  'BashPlate_Skid',
  'Static__chassis__paddock-stand__',
  'Static__chassis__none__Mat_Frame_MatteBlack',
];

const SUBSYSTEM_IDS: ReadonlySet<string> = new Set([
  'chassis',
  'battery',
  'powertrain',
  'hv_protection',
  'brakes',
  'cockpit',
  'suspension',
  'exterior',
]);

function inferHotspotId(name: string): string | null {
  if (name.startsWith('PaddockStand_')) return 'paddock-stand';
  if (
    name.startsWith('Mudguard_Front_High') ||
    name.startsWith('Fastener_FrontFender_') ||
    name.startsWith('ForkBrace_')
  ) {
    return 'high-fender';
  }
  if (
    name.startsWith('SteeringStop_') ||
    name.startsWith('TripleClamp_StopStriker_') ||
    name.startsWith('Fastener_SteeringStop_')
  ) {
    return 'steering-stop';
  }
  if (name.startsWith('BashPlate_') || name.startsWith('Fastener_BashPlate_')) return 'bash-plate';
  if (name.startsWith('Battery_ChargingPort')) return 'charge-port';
  if (name.startsWith('Battery_AirInlet_') || name.startsWith('Battery_AirOutlet_')) {
    return 'air-inlet';
  }
  if (
    name.startsWith('ScatterShield_') ||
    name.startsWith('Fastener_Scatter_') ||
    name.startsWith('TorqueStripe_Fastener_Scatter_')
  ) {
    return 'scatter-shield';
  }
  if (
    name.startsWith('ChainTensioner_') ||
    name === 'Fastener_ChainTensioner' ||
    name.startsWith('Rear_ChainAdjuster_') ||
    name.startsWith('Fastener_ChainAdjuster_') ||
    name.startsWith('Drive_')
  ) {
    return 'chain-tensioner';
  }
  if (
    name.startsWith('HV_MCB_') ||
    name.startsWith('MCB_') ||
    name === 'Fastener_MCB_Bracket' ||
    name.startsWith('FuseHolder_') ||
    name === 'Fastener_FuseBracket'
  ) {
    return 'mcb-fuse';
  }
  if (
    name.startsWith('Cable_Controller_Cover_') ||
    name.startsWith('CableCover_') ||
    name.startsWith('Fastener_CableCover_') ||
    name.startsWith('Controller_') ||
    name.startsWith('Fastener_CtrlTray_')
  ) {
    return 'hv-armor';
  }
  if (
    name.startsWith('BrakeDisc_Front_') ||
    name.startsWith('BrakeCaliper_Front_') ||
    name === 'BrakeCaliper_Bracket_Front' ||
    name.startsWith('BrakeCarrier_Front_') ||
    name === 'BrakeHose_Front' ||
    name.startsWith('BrakeLever_Front_') ||
    name.startsWith('MasterCylinder_Front_') ||
    name === 'Fork_HoseGuide_R' ||
    name.startsWith('Fastener_Front_260mmRotor_') ||
    name.startsWith('Fastener_FrontBracket_') ||
    name === 'Fastener_FrontBrakeLever'
  ) {
    return 'front-brake';
  }
  if (
    name.startsWith('BrakeDisc_Rear_') ||
    name.startsWith('BrakeCaliper_Rear_') ||
    name === 'BrakeCaliper_Bracket_Rear' ||
    name.startsWith('BrakeCarrier_Rear_') ||
    name === 'BrakeHose_Rear' ||
    name.startsWith('BrakePedal_') ||
    name.startsWith('MasterCylinder_Rear') ||
    name.startsWith('RearBrakeHose_') ||
    name.startsWith('RearMaster_') ||
    name.startsWith('Fastener_Rear_220mmRotor_') ||
    name.startsWith('Fastener_RearBracket_')
  ) {
    return 'rear-brake';
  }
  if (name.startsWith('Dashboard_') || name.startsWith('HVS_') || name === 'Sticker_HVS_Active') {
    return 'hud-hvs';
  }
  if (
    name.startsWith('KillSwitch_') ||
    name === 'MountTab_KillSwitch_Frame' ||
    name.startsWith('Sticker_KillSwitch_')
  ) {
    return 'kill-switches';
  }
  return null;
}

export function classifyScramblerPart(name: string): {
  subsystem: Exclude<ScramblerSubsystemId, 'all'>;
  hotspotId: string | null;
  role: MechanicalGroupRole;
} {
  // Merged static batches encoded as Static__<subsystem>__<hotspotId|none>__<material>
  if (name.startsWith('Static__')) {
    const parts = name.split('__');
    const rawSub = parts[1] ?? 'chassis';
    const rawHs = parts[2] && parts[2] !== 'none' ? parts[2] : null;
    const subsystem = (
      SUBSYSTEM_IDS.has(rawSub) ? rawSub : 'chassis'
    ) as Exclude<ScramblerSubsystemId, 'all'>;
    return { subsystem, hotspotId: rawHs, role: 'static' };
  }

  const hotspotId = inferHotspotId(name);

  // Top-swap battery lid & handles pivot together around rear hinge axis (Three Y=0.662, Z=+0.024)
  if (
    name === 'Battery_TopLid' ||
    name === 'Battery_LidLatch' ||
    name === 'Sticker_BatterySwap_Yellow' ||
    name.startsWith('Battery_LidHinge_')
  ) {
    return { subsystem: 'battery', hotspotId, role: 'battery_lid' };
  }
  if (name === 'Battery_Container_Inner' || name.startsWith('Battery_SwapHandle_')) {
    return { subsystem: 'battery', hotspotId, role: 'battery_inner' };
  }
  if (
    name.startsWith('Battery_') ||
    name === 'Sticker_HV_Battery_L' ||
    name === 'Sticker_HV_Battery_R' ||
    name.startsWith('Fastener_BatteryBracket_') ||
    name.startsWith('MountTab_Battery_') ||
    name.startsWith('TorqueStripe_Fastener_BatteryBracket_')
  ) {
    return { subsystem: 'battery', hotspotId, role: 'static' };
  }

  // Left scatter shield + mounts slide outward on -X
  if (name === 'ScatterShield_Chain' || name.startsWith('ScatterShield_SwingarmTopArm_')) {
    return { subsystem: 'powertrain', hotspotId, role: 'scatter_shield' };
  }
  if (
    name.startsWith('Drive_') ||
    name.startsWith('Motor_') ||
    name.startsWith('ChainTensioner_') ||
    name.startsWith('Swingarm_Chain') ||
    name.startsWith('Rear_ChainAdjuster') ||
    name === 'Sticker_HV_Motor_L' ||
    name === 'Sticker_HV_Motor_R' ||
    name.startsWith('ScatterShield_') ||
    name.startsWith('MountTab_Motor_') ||
    name.startsWith('Fastener_Scatter_') ||
    name.startsWith('Fastener_RearSprocket_') ||
    name.startsWith('Fastener_SprocketRing_') ||
    name === 'Fastener_ChainTensioner' ||
    name.startsWith('Fastener_MotorMount_') ||
    name.startsWith('TorqueStripe_Fastener_MotorMount_')
  ) {
    return { subsystem: 'powertrain', hotspotId, role: 'static' };
  }

  // Right HV armor cover slides +X
  if (
    name === 'Cable_Controller_Cover_R' ||
    name.startsWith('CableCover_Vent_') ||
    name.startsWith('Fastener_CableCover_')
  ) {
    return { subsystem: 'hv_protection', hotspotId, role: 'cable_cover_r' };
  }
  if (
    name.startsWith('HV_') ||
    name.startsWith('FuseHolder_') ||
    name.startsWith('MCB_') ||
    name.startsWith('Controller_') ||
    name.startsWith('HVCable_') ||
    name.startsWith('CableClamp_') ||
    name.startsWith('CableBoot_') ||
    name.startsWith('Sticker_HV_Controller_') ||
    name === 'Fastener_FuseBracket' ||
    name === 'Fastener_MCB_Bracket' ||
    name.startsWith('Fastener_CtrlTray_') ||
    name.startsWith('CableCover_Mount_')
  ) {
    return { subsystem: 'hv_protection', hotspotId, role: 'static' };
  }

  // Emissive optics (never bleed into chassis!)
  if (
    name === 'Headlight_DRL_Halo' ||
    name === 'Headlight_LED_ProjectorBar' ||
    name === 'TailLight_LEDRing' ||
    name === 'TailLight_RedBrakeLens' ||
    name === 'HVS_Active_Lamp' ||
    name === 'Dashboard_HUD_Screen' ||
    name.startsWith('TurnSignal_FrontLens_') ||
    name.startsWith('TurnSignal_RearLens_')
  ) {
    return { subsystem: 'cockpit', hotspotId, role: 'emissive_optic' };
  }
  if (
    name.startsWith('Dashboard_') ||
    name.startsWith('HVS_') ||
    name.startsWith('KillSwitch_') ||
    name === 'MountTab_KillSwitch_Frame' ||
    name.startsWith('Handlebar') ||
    name.startsWith('HandleGrip_') ||
    name.startsWith('Switch') ||
    name.startsWith('Throttle') ||
    name.startsWith('Sticker_KillSwitch_') ||
    name === 'Sticker_HVS_Active'
  ) {
    return { subsystem: 'cockpit', hotspotId, role: 'static' };
  }

  // Sculpted quick-release Scrambler tank shroud assembly (bodywork exterior, lifts via tank_cowl role)
  if (name.startsWith('Tank_')) {
    return { subsystem: 'exterior', hotspotId, role: 'tank_cowl' };
  }

  // Seat & side plates lift cleanly during Chassis & Welds reveal (bodywork exterior)
  if (
    name.startsWith('Seat_') ||
    name.startsWith('NumberPlate_Side_') ||
    name.startsWith('NumberPlate_Backing_')
  ) {
    return { subsystem: 'exterior', hotspotId, role: 'body_lift' };
  }

  // Hydraulic Brakes ONLY (rotors, calipers, carriers, hoses, pedals, levers, cylinders)
  if (name.startsWith('BrakeDisc_') || name.startsWith('BrakeCaliper_') || name.startsWith('BrakeCarrier_')) {
    return { subsystem: 'brakes', hotspotId, role: 'brake_out_r' };
  }
  if (
    name.startsWith('BrakeHose_') ||
    name.startsWith('BrakePedal_') ||
    name.startsWith('BrakeLever_') ||
    name.startsWith('MasterCylinder_') ||
    name.startsWith('RearBrakeHose_') ||
    name.startsWith('RearMaster_') ||
    name === 'Fork_HoseGuide_R' ||
    name.startsWith('Fastener_Front_260mmRotor_') ||
    name.startsWith('Fastener_Rear_220mmRotor_') ||
    name.startsWith('Fastener_FrontBracket_') ||
    name.startsWith('Fastener_RearBracket_') ||
    name === 'Fastener_FrontBrakeLever'
  ) {
    return { subsystem: 'brakes', hotspotId, role: 'static' };
  }

  // Suspension (USD forks, triple clamps, rear monoshock & linkage, swingarm)
  if (
    name.startsWith('Fork') ||
    name.startsWith('Fastener_ForkBrace_') ||
    name.startsWith('TripleClamp_') ||
    name.startsWith('SteeringStem_') ||
    name.startsWith('RearShock_') ||
    name.startsWith('Shock') ||
    name.startsWith('Swingarm_') ||
    name.startsWith('Fastener_Shock') ||
    name.startsWith('Fastener_Linkage') ||
    name.startsWith('Fastener_Swingarm') ||
    name.startsWith('TorqueStripe_Fastener_Shock') ||
    name.startsWith('TorqueStripe_Fastener_Linkage') ||
    name.startsWith('TorqueStripe_Fastener_Swingarm')
  ) {
    return { subsystem: 'suspension', hotspotId, role: 'static' };
  }

  // Exterior hardware (wheels, tires, spokes, axles, fenders, lighting bodies, rear plate)
  if (
    name.startsWith('Wheel_') ||
    name.startsWith('Tire_') ||
    name.startsWith('Hub_') ||
    name.startsWith('Rim_') ||
    name.startsWith('Spokes_') ||
    name.startsWith('SpokeNipples_') ||
    name.startsWith('ValveStem_') ||
    name.startsWith('Axle_') ||
    name.startsWith('Fastener_Axle') ||
    name.startsWith('TorqueStripe_Fastener_Axle') ||
    name.startsWith('Mudguard_') ||
    name.startsWith('Fastener_FrontFender_') ||
    name.startsWith('Fastener_RearFender_') ||
    name.startsWith('Headlight_') ||
    name.startsWith('Fastener_Headlight_') ||
    name.startsWith('TurnSignal_') ||
    name.startsWith('TailLight_') ||
    name.startsWith('Horn_') ||
    name.startsWith('Rear_NumberPlate') ||
    name.startsWith('Rear_Plate_') ||
    name.startsWith('Fastener_RearPlate_')
  ) {
    return { subsystem: 'exterior', hotspotId, role: 'static' };
  }

  // True Chassis structure (frame tubes, weld beads, bash plate, steering stops, footpegs, stands)
  return { subsystem: 'chassis', hotspotId, role: 'static' };
}

/**
 * Traverse loaded scrambler scene ONCE at mount. Clones materials isolated per
 * (sourceMaterial, subsystem, hotspotId) so highlighting one group NEVER bleeds onto another!
 */
export function buildScramblerRegistry(root: THREE.Object3D): {
  entries: ClassifiedMeshEntry[];
  byRole: Record<MechanicalGroupRole, ClassifiedMeshEntry[]>;
} {
  const entries: ClassifiedMeshEntry[] = [];
  const byRole: Record<MechanicalGroupRole, ClassifiedMeshEntry[]> = {
    static: [],
    tank_cowl: [],
    body_lift: [],
    battery_lid: [],
    battery_inner: [],
    scatter_shield: [],
    cable_cover_r: [],
    brake_out_r: [],
    brake_out_l: [],
    emissive_optic: [],
  };

  // Isolate cloned materials strictly by (rawMaterial, subsystem, hotspotId)
  const isolatedClones = new Map<string, THREE.MeshStandardMaterial>();
  const matSnapshots = new Map<
    THREE.MeshStandardMaterial,
    {
      material: THREE.MeshStandardMaterial;
      baseColor: THREE.Color;
      baseEmissive: THREE.Color;
      baseEmissiveIntensity: number;
    }
  >();

  root.traverse((obj) => {
    obj.frustumCulled = true;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    const castsShadow = MAJOR_SHADOW_PREFIXES.some((p) => mesh.name.startsWith(p));
    mesh.castShadow = castsShadow;
    mesh.receiveShadow =
      mesh.name.startsWith('Tire_') ||
      mesh.name.startsWith('Mudguard_') ||
      mesh.name.startsWith('Static__chassis');

    const pickable = HERO_PICKABLE_PREFIXES.some((p) => mesh.name.startsWith(p));
    if (!pickable) {
      mesh.raycast = NOOP_RAYCAST;
    }

    const { subsystem, hotspotId, role } = classifyScramblerPart(mesh.name);
    const cloneScope = `${subsystem}::${hotspotId ?? 'none'}`;

    const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clonedMats: ClassifiedMeshEntry['materials'] = [];
    const newMatRefs: THREE.Material[] = [];

    rawMats.forEach((m) => {
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const key = `${m.uuid}::${cloneScope}`;
        let cloned = isolatedClones.get(key);
        if (!cloned) {
          cloned = m.clone() as THREE.MeshStandardMaterial;
          isolatedClones.set(key, cloned);
          matSnapshots.set(cloned, {
            material: cloned,
            baseColor: cloned.color.clone(),
            baseEmissive: cloned.emissive.clone(),
            baseEmissiveIntensity: cloned.emissiveIntensity,
          });
        }
        newMatRefs.push(cloned);
        clonedMats.push(matSnapshots.get(cloned)!);
      } else if (m) {
        newMatRefs.push(m);
      }
    });

    mesh.material = Array.isArray(mesh.material) ? newMatRefs : newMatRefs[0];

    const entry: ClassifiedMeshEntry = {
      object: mesh,
      name: mesh.name,
      subsystem,
      hotspotId,
      role,
      basePosition: mesh.position.clone(),
      baseRotation: mesh.rotation.clone(),
      materials: clonedMats,
    };
    entries.push(entry);
    byRole[role].push(entry);
  });

  return { entries, byRole };
}

export function applyHighlightAndEmissives(
  entries: ClassifiedMeshEntry[],
  hoveredSubsystem: ScramblerSubsystemId | null,
  selectedHotspotId: string | null,
  emissiveBoost: number
) {
  const hoverSub = hoveredSubsystem && hoveredSubsystem !== 'all' ? hoveredSubsystem : null;

  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i];
    // Hover focuses the hovered subsystem; clicked hotspot button isolates strictly that hotspot's parts
    const isFocused = hoverSub
      ? e.subsystem === hoverSub
      : selectedHotspotId !== null && e.hotspotId === selectedHotspotId;

    for (let j = 0; j < e.materials.length; j += 1) {
      const m = e.materials[j];
      if (e.role === 'emissive_optic') {
        const opticBoost = Math.max(0.25, m.baseEmissiveIntensity * (0.35 + emissiveBoost * 1.4));
        m.material.emissive.copy(m.baseEmissive);
        m.material.emissiveIntensity = isFocused ? Math.max(opticBoost, 1.35) : opticBoost;
      } else if (isFocused) {
        m.material.emissive.lerpColors(m.baseEmissive, HIGHLIGHT_TINT, 0.28);
        m.material.emissiveIntensity = Math.max(m.baseEmissiveIntensity, 0.22);
      } else {
        m.material.emissive.copy(m.baseEmissive);
        m.material.emissiveIntensity = m.baseEmissiveIntensity;
      }
    }
  }
}

export interface ScramblerRegistryBundle {
  entries: ClassifiedMeshEntry[];
  byRole: Record<MechanicalGroupRole, ClassifiedMeshEntry[]>;
  chainTex: THREE.Texture | null;
  lastSmooth: number;
  lastFocusKey: string;
  lastEmissiveBoost: number;
}

const HINGE_PIVOT = new THREE.Vector3(0, 0.662, 0.024);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const ROT_PIVOT = new THREE.Vector3();

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Pure imperative Three.js per-frame rig evaluator (zero allocations + idle dirty-skip).
 */
export function stepScramblerRegistry(
  bundle: ScramblerRegistryBundle,
  smoothChapter: number,
  hoveredSubsystem: ScramblerSubsystemId | null,
  selectedHotspotId: string | null,
  reducedMotion: boolean,
  delta: number
) {
  const { entries, byRole, chainTex } = bundle;
  const dt = Math.min(delta, 1 / 30);
  const clamped = THREE.MathUtils.clamp(smoothChapter, 0, SCRAMBLER_CHAPTERS.length - 1);
  const idx = Math.floor(clamped);
  const nextIdx = Math.min(SCRAMBLER_CHAPTERS.length - 1, idx + 1);
  const t = smoothstep(clamped - idx);

  const mA = SCRAMBLER_CHAPTERS[idx].mechanical;
  const mB = SCRAMBLER_CHAPTERS[nextIdx].mechanical;
  const chainRate = THREE.MathUtils.lerp(mA.chainScrollRate, mB.chainScrollRate, t);

  if (chainTex && chainRate > 0.01 && !reducedMotion) {
    chainTex.offset.y = (chainTex.offset.y - dt * chainRate * 0.42) % 1;
  }

  const poseMoved = Math.abs(clamped - bundle.lastSmooth) > 1e-4;
  if (poseMoved) {
    bundle.lastSmooth = clamped;
    const bodyLift = THREE.MathUtils.lerp(mA.bodyLift, mB.bodyLift, t);
    const tankLift = THREE.MathUtils.lerp(mA.tankLift, mB.tankLift, t);
    const lidOpen = THREE.MathUtils.lerp(mA.lidOpenRad, mB.lidOpenRad, t);
    const battLift = THREE.MathUtils.lerp(mA.batteryLiftY, mB.batteryLiftY, t);
    const scatterX = THREE.MathUtils.lerp(mA.scatterSlideX, mB.scatterSlideX, t);
    const coverX = THREE.MathUtils.lerp(mA.coverSlideX, mB.coverSlideX, t);
    const brakeX = THREE.MathUtils.lerp(mA.brakeOutX, mB.brakeOutX, t);

    for (const e of byRole.tank_cowl) {
      e.object.position.set(e.basePosition.x, e.basePosition.y + tankLift, e.basePosition.z);
    }

    for (const e of byRole.body_lift) {
      e.object.position.set(e.basePosition.x, e.basePosition.y + bodyLift, e.basePosition.z);
    }

    ROT_PIVOT.copy(HINGE_PIVOT).applyAxisAngle(X_AXIS, lidOpen);
    for (const e of byRole.battery_lid) {
      e.object.rotation.x = e.baseRotation.x + lidOpen;
      e.object.position.set(
        e.basePosition.x,
        e.basePosition.y + HINGE_PIVOT.y - ROT_PIVOT.y,
        e.basePosition.z + HINGE_PIVOT.z - ROT_PIVOT.z
      );
    }

    for (const e of byRole.battery_inner) {
      e.object.position.set(e.basePosition.x, e.basePosition.y + battLift, e.basePosition.z);
    }

    for (const e of byRole.scatter_shield) {
      e.object.position.set(e.basePosition.x + scatterX, e.basePosition.y, e.basePosition.z);
    }

    for (const e of byRole.cable_cover_r) {
      e.object.position.set(e.basePosition.x + coverX, e.basePosition.y, e.basePosition.z);
    }

    for (const e of byRole.brake_out_r) {
      e.object.position.set(e.basePosition.x + brakeX, e.basePosition.y, e.basePosition.z);
    }
  }

  const wA = SCRAMBLER_CHAPTERS[idx].world;
  const wB = SCRAMBLER_CHAPTERS[nextIdx].world;
  const emissiveBoost = THREE.MathUtils.lerp(wA.emissiveBoost, wB.emissiveBoost, t);
  const focusKey = `${hoveredSubsystem ?? ''}|${selectedHotspotId ?? ''}`;

  if (focusKey !== bundle.lastFocusKey || Math.abs(emissiveBoost - bundle.lastEmissiveBoost) > 0.004) {
    bundle.lastFocusKey = focusKey;
    bundle.lastEmissiveBoost = emissiveBoost;
    applyHighlightAndEmissives(entries, hoveredSubsystem, selectedHotspotId, emissiveBoost);
  }
}
