import * as THREE from 'three';
import { SubsystemId } from './bikeChapters';

export interface MaterialSnapshot {
  material: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  baseOpacity: number;
  baseTransparent: boolean;
  baseDepthWrite: boolean;
}

export interface TrackedNode {
  name: string;
  object: THREE.Object3D;
  subsystem: Exclude<SubsystemId, 'all'>;
  basePosition: THREE.Vector3;
  explosionOffset: THREE.Vector3;
  worldAnchor: THREE.Vector3;
  materials: MaterialSnapshot[];
}

export interface LeaderSegment {
  subsystem: Exclude<SubsystemId, 'all'>;
  node: TrackedNode;
  origin: THREE.Vector3;
}

const HIGHLIGHT_COLOR = new THREE.Color('#FFB347');
const WARM_WHITE_LED = new THREE.Color('#FFF8EE');
const AMBER_LED = new THREE.Color('#FFB347');

export function classifyNode(name: string): {
  subsystem: Exclude<SubsystemId, 'all'>;
  offset: [number, number, number];
} {
  if (name.startsWith('Chassis_') || name === 'Steering_Stem_Nut') {
    return { subsystem: 'chassis', offset: [0, 0, 0] };
  }
  if (
    name.startsWith('Powertrain_') ||
    name === 'Real_520_Gold_Drive_Chain' ||
    name === 'Rear_Sprocket_CNC_48T' ||
    name === 'Rear_SharkFin_Chain_Guard' ||
    name.startsWith('HV_Cable_Motor_Phase_')
  ) {
    return { subsystem: 'powertrain', offset: [0.46, -0.1, 0.08] };
  }
  if (name.startsWith('Battery_') || name.startsWith('HV_Cable_Batt_To_PDU_')) {
    return { subsystem: 'battery', offset: [-0.54, 0.06, 0] };
  }
  if (
    name.startsWith('Front_USD_') ||
    name.startsWith('Front_Fork_') ||
    name === 'Front_Triple_Clamps' ||
    name === 'Triple_Clamp_Pinch_Bolts' ||
    name === 'Suspension_Fork_Top_Caps' ||
    name.startsWith('Front_Wheel_') ||
    name.startsWith('Front_Brake_') ||
    name === 'Brake_Line_Front_Braided'
  ) {
    return { subsystem: 'motion', offset: [0, 0.02, -0.56] };
  }
  if (
    name.startsWith('Rear_Swingarm_') ||
    name === 'Swingarm_Pivot_Assembly' ||
    name.startsWith('Rear_Monoshock_') ||
    name === 'Monoshock_Clevis_Mounts' ||
    name.startsWith('Rear_Wheel_') ||
    name.startsWith('Rear_Brake_') ||
    name === 'Brake_Line_Rear_Braided'
  ) {
    return { subsystem: 'motion', offset: [0, 0.02, 0.56] };
  }
  if (name.startsWith('Headlight_')) {
    return { subsystem: 'body', offset: [0, 0.14, -0.68] };
  }
  if (
    name === 'Front_Scrambler_Fender' ||
    name === 'Front_Fender_Mounting_Bracket'
  ) {
    return { subsystem: 'body', offset: [0, 0.24, -0.52] };
  }
  if (
    name === 'Rear_Tire_Hugger_Mudguard' ||
    name === 'Rear_Fender_Subframe_Stays' ||
    name === 'Rear_TailLight_Strip' ||
    name === 'Tail_Tidy_Plate_and_Signals'
  ) {
    return { subsystem: 'body', offset: [0, 0.22, 0.58] };
  }
  if (name.startsWith('Body_') || name.startsWith('Tank_')) {
    return { subsystem: 'body', offset: [0, 0.48, 0] };
  }
  if (name.startsWith('Cockpit_')) {
    return { subsystem: 'smart', offset: [0, 0.54, -0.28] };
  }
  if (
    name.startsWith('VCU_') ||
    name.startsWith('PDU_') ||
    name === 'Harness_Cockpit_To_VCU' ||
    name === 'Underseat_Electronics_Tray'
  ) {
    return { subsystem: 'smart', offset: [0, 0.42, 0.14] };
  }
  return { subsystem: 'chassis', offset: [0, 0, 0] };
}

function sanitizeZeroBlueMaterial(mat: THREE.MeshStandardMaterial) {
  const name = mat.name || '';
  if (name === 'Headlight_Halo_Alice_Blue') {
    mat.color.copy(WARM_WHITE_LED);
    mat.emissive.copy(WARM_WHITE_LED);
  } else if (name === 'Battery_SOC_Cyan_Glow' || name === 'Cockpit_LED_Cyan') {
    mat.color.copy(AMBER_LED);
    mat.emissive.copy(AMBER_LED);
  }
}

export function buildMotoNodeRegistry(root: THREE.Object3D): {
  nodes: TrackedNode[];
  leaders: LeaderSegment[];
} {
  const nodes: TrackedNode[] = [];
  const leaders: LeaderSegment[] = [];
  const leaderSet = new Set<string>([
    'Powertrain_5kW_Motor_Unit',
    'Battery_Pack_Vertical_72V',
    'Front_Wheel_Hub',
    'Rear_Wheel_Hub',
    'Body_Tank_Cover',
    'Body_Scrambler_Seat_Pleated',
    'Cockpit_Display_Housing',
    'VCU_Main_Casing',
  ]);

  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const center = new THREE.Vector3();

  root.children.forEach((child) => {
    if (child.name === 'Studio_Ground_Plane') {
      child.visible = false;
      return;
    }

    // Fix nodes in moto.glb exported with both world-space vertices and redundant node translation
    if (child.position.lengthSq() > 0.05) {
      box.setFromObject(child);
      if (!box.isEmpty()) {
        box.getCenter(center);
        const rawVertexY = center.y - child.position.y;
        if (rawVertexY > 0.65) {
          child.position.set(0, 0, 0);
          child.updateMatrixWorld(true);
        }
      }
    }

    const { subsystem, offset } = classifyNode(child.name);
    const materials: MaterialSnapshot[] = [];

    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.userData.subsystem = subsystem;
        obj.userData.partName = child.name;

        const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const cloned = rawMats.map((m) => {
          const clone = m.clone();
          if (clone instanceof THREE.MeshStandardMaterial) {
            sanitizeZeroBlueMaterial(clone);
            clone.envMapIntensity = 1.35;
            if (clone.emissiveIntensity > 0) {
              clone.toneMapped = false;
            }
            materials.push({
              material: clone,
              baseColor: clone.color.clone(),
              baseEmissive: clone.emissive.clone(),
              baseEmissiveIntensity: clone.emissiveIntensity,
              baseOpacity: clone.opacity,
              baseTransparent: clone.transparent,
              baseDepthWrite: clone.depthWrite,
            });
          }
          return clone;
        });
        obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
      }
    });

    box.setFromObject(child);
    if (!box.isEmpty()) {
      box.getCenter(center);
    } else {
      center.copy(child.position);
    }

    const tracked: TrackedNode = {
      name: child.name,
      object: child,
      subsystem,
      basePosition: child.position.clone(),
      explosionOffset: new THREE.Vector3(...offset),
      worldAnchor: center.clone(),
      materials,
    };
    nodes.push(tracked);

    if (leaderSet.has(child.name)) {
      leaders.push({
        subsystem,
        node: tracked,
        origin: center.clone(),
      });
    }
  });

  return { nodes, leaders };
}

export function applyNodeVisualState(
  node: TrackedNode,
  activeSubsystem: SubsystemId,
  hoveredSubsystem: SubsystemId | null,
  pulse: number,
  dt: number
) {
  const isAll = activeSubsystem === 'all';
  const isActive = isAll || node.subsystem === activeSubsystem;
  const isHovered = hoveredSubsystem !== null && node.subsystem === hoveredSubsystem;

  const targetOpacity = isActive ? 1 : isHovered ? 0.65 : 0.16;
  const lerpAlpha = Math.min(1, dt * 8);

  for (const snap of node.materials) {
    const mat = snap.material;
    const desiredOpacity = snap.baseOpacity * targetOpacity;
    const needsBlend = desiredOpacity < 0.98 || snap.baseTransparent;

    mat.transparent = needsBlend;
    mat.depthWrite = isActive ? snap.baseDepthWrite : false;
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, desiredOpacity, lerpAlpha);

    if (!isAll && (node.subsystem === activeSubsystem || isHovered)) {
      const boost = isHovered ? 0.42 : 0.24 + pulse * 0.12;
      mat.emissive.lerp(HIGHLIGHT_COLOR, lerpAlpha);
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        Math.max(snap.baseEmissiveIntensity, boost),
        lerpAlpha
      );
    } else {
      mat.emissive.lerp(snap.baseEmissive, lerpAlpha);
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        snap.baseEmissiveIntensity,
        lerpAlpha
      );
    }
  }
}
