import * as THREE from 'three';
import {
  PartMetadata,
  resolvePartMetadata,
  SUBSYSTEM_ORDER,
  SubsystemId,
} from './showcaseTypes';

const HOVER_ORANGE = new THREE.Color('#f97316');
const ISOLATE_TINT = new THREE.Color('#fff7ed');
const GHOST_LIGHT = new THREE.Color('#dbe4f0');

export interface MaterialSnapshot {
  material: THREE.Material;
  baseColor: THREE.Color | null;
  baseEmissive: THREE.Color | null;
  baseEmissiveIntensity: number;
  baseOpacity: number;
  baseTransparent: boolean;
  baseDepthWrite: boolean;
}

export interface ShowcaseMeshEntry {
  mesh: THREE.Mesh;
  meta: PartMetadata;
  originPos: THREE.Vector3;
  explodeVec: THREE.Vector3;
  worldCenter: THREE.Vector3;
  isOuterShell: boolean;
  materials: MaterialSnapshot[];
}

export interface ShowcaseRegistry {
  entries: ShowcaseMeshEntry[];
  byPartId: Map<string, ShowcaseMeshEntry>;
  partsList: PartMetadata[];
  lastVisualKey: string;
}

function isOuterShellPart(partId: string, subsystem: SubsystemId): boolean {
  if (subsystem === 'bodywork') return true;
  const n = partId.toLowerCase();
  if (n.includes('monocoque') || n.includes('lid') || n.includes('shroud') || n.includes('scattershield')) {
    return true;
  }
  if (n.includes('tire') || n.includes('casing')) return true;
  return false;
}

function snapshotMaterial(source: THREE.Material): MaterialSnapshot {
  const cloned = source.clone();
  const std = cloned as THREE.MeshStandardMaterial;
  return {
    material: cloned,
    baseColor: std.color ? std.color.clone() : null,
    baseEmissive: std.emissive ? std.emissive.clone() : null,
    baseEmissiveIntensity: typeof std.emissiveIntensity === 'number' ? std.emissiveIntensity : 0,
    baseOpacity: typeof cloned.opacity === 'number' ? cloned.opacity : 1,
    baseTransparent: Boolean(cloned.transparent),
    baseDepthWrite: Boolean(cloned.depthWrite),
  };
}

export function buildShowcaseRegistry(root: THREE.Object3D): ShowcaseRegistry {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const entries: ShowcaseMeshEntry[] = [];
  const byPartId = new Map<string, ShowcaseMeshEntry>();
  const seenIds = new Map<string, number>();
  const box = new THREE.Box3();
  const sphere = new THREE.Sphere();
  const center = new THREE.Vector3();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    box.setFromObject(obj);
    box.applyMatrix4(rootInv);
    box.getCenter(center);
    box.getBoundingSphere(sphere);

    const meta = resolvePartMetadata(obj, center, sphere.radius);
    const dupCount = seenIds.get(meta.part_id) ?? 0;
    seenIds.set(meta.part_id, dupCount + 1);
    if (dupCount > 0) {
      meta.part_id = `${meta.part_id}__${dupCount + 1}`;
    }

    const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const snapshots = rawMats.filter(Boolean).map(snapshotMaterial);
    if (Array.isArray(obj.material)) {
      obj.material = snapshots.map((s) => s.material);
    } else if (snapshots[0]) {
      obj.material = snapshots[0].material;
    }

    const entry: ShowcaseMeshEntry = {
      mesh: obj,
      meta,
      originPos: obj.position.clone(),
      explodeVec: new THREE.Vector3(...meta.explode_vec),
      worldCenter: center.clone(),
      isOuterShell: isOuterShellPart(meta.part_id, meta.subsystem),
      materials: snapshots,
    };
    entries.push(entry);
    byPartId.set(meta.part_id, entry);
  });

  const orderIdx = new Map(SUBSYSTEM_ORDER.map((id, i) => [id, i]));
  const partsList = entries
    .map((e) => e.meta)
    .sort((a, b) => {
      const diff = (orderIdx.get(a.subsystem) ?? 99) - (orderIdx.get(b.subsystem) ?? 99);
      return diff !== 0 ? diff : a.title.localeCompare(b.title);
    });

  return {
    entries,
    byPartId,
    partsList,
    lastVisualKey: '',
  };
}

export interface VisualStepParams {
  scrollProgress: number;
  explodeAmount: number;
  focusSubsystems: SubsystemId[];
  xrayEnabled: boolean;
  hoveredPartId: string | null;
  isolatedPartId: string | null;
}

function getBatterySwapLift(partId: string, reveal: number): number {
  if (reveal <= 0.001) return 0;
  if (partId === 'Body_Tank_CenterStrap') return 0.34 * reveal;
  if (partId === 'Body_ScramblerTank_Shell' || partId.startsWith('Body_Tank_KneePad_')) {
    return 0.28 * reveal;
  }
  if (partId === 'Battery_TopSwap_Lid' || partId === 'Battery_SOC_LightBar') {
    return 0.26 * reveal;
  }
  if (partId === 'Battery_InnerCellCore') return 0.14 * reveal;
  return 0;
}

export function applyShowcaseVisuals(
  registry: ShowcaseRegistry,
  params: VisualStepParams
): boolean {
  const {
    scrollProgress,
    explodeAmount,
    focusSubsystems,
    xrayEnabled,
    hoveredPartId,
    isolatedPartId,
  } = params;
  const focusKey = focusSubsystems.join(',');
  const expRounded = Math.round(explodeAmount * 2000) / 2000;
  const rawSwap = isolatedPartId || explodeAmount > 0.15
    ? 0
    : Math.max(0, 1 - Math.abs(scrollProgress - 2) * 1.15);
  const swapReveal = rawSwap * rawSwap * (3 - 2 * rawSwap);
  const swapRounded = Math.round(swapReveal * 1000) / 1000;
  const key = `${expRounded}|${swapRounded}|${focusKey}|${xrayEnabled ? 1 : 0}|${hoveredPartId ?? ''}|${isolatedPartId ?? ''}`;

  if (key === registry.lastVisualKey) return false;
  registry.lastVisualKey = key;

  const hasFocus = focusSubsystems.length > 0;

  for (let i = 0; i < registry.entries.length; i += 1) {
    const entry = registry.entries[i];
    const { mesh, meta, originPos, explodeVec, isOuterShell, materials } = entry;
    const swapLiftY = getBatterySwapLift(meta.part_id, swapReveal);

    mesh.position.set(
      originPos.x + explodeVec.x * explodeAmount,
      originPos.y + explodeVec.y * explodeAmount + swapLiftY,
      originPos.z + explodeVec.z * explodeAmount
    );

    const isHovered = hoveredPartId === meta.part_id;
    const isIsolated = isolatedPartId === meta.part_id;
    const inChapterFocus = !hasFocus || focusSubsystems.includes(meta.subsystem);

    let ghosted = false;
    let targetOpacity = 1;

    if (isolatedPartId) {
      if (!isIsolated) {
        ghosted = true;
        targetOpacity = isHovered ? 0.25 : 0.04;
      }
    } else if (xrayEnabled) {
      if (hasFocus ? !inChapterFocus : isOuterShell) {
        ghosted = true;
        targetOpacity = isHovered ? 0.28 : 0.05;
      }
    } else if (hasFocus && !inChapterFocus) {
      ghosted = true;
      targetOpacity = isHovered ? 0.28 : 0.055;
    }

    mesh.castShadow = !ghosted;

    for (let mIdx = 0; mIdx < materials.length; mIdx += 1) {
      const snap = materials[mIdx];
      const mat = snap.material as THREE.MeshStandardMaterial;

      if (ghosted) {
        mat.transparent = true;
        mat.opacity = Math.min(snap.baseOpacity, targetOpacity);
        mat.depthWrite = false;
      } else {
        mat.transparent = snap.baseTransparent;
        mat.opacity = snap.baseOpacity;
        mat.depthWrite = snap.baseDepthWrite;
      }

      if (snap.baseColor && mat.color) {
        mat.color.copy(snap.baseColor);
        if (ghosted) {
          mat.color.lerp(GHOST_LIGHT, 0.45);
        } else if (isHovered) {
          mat.color.lerp(HOVER_ORANGE, 0.52);
        } else if (isIsolated) {
          mat.color.lerp(ISOLATE_TINT, 0.08);
        }
      }

      if (mat.emissive) {
        if (isHovered) {
          mat.emissive.copy(HOVER_ORANGE);
          mat.emissiveIntensity = Math.max(snap.baseEmissiveIntensity, 0.65);
        } else if (isIsolated) {
          mat.emissive.copy(HOVER_ORANGE);
          mat.emissiveIntensity = Math.max(snap.baseEmissiveIntensity, 0.16);
        } else if (snap.baseEmissive) {
          mat.emissive.copy(snap.baseEmissive);
          mat.emissiveIntensity = snap.baseEmissiveIntensity;
        }
      }

      mat.needsUpdate = true;
    }
  }

  return true;
}

export function disposeShowcaseRegistry(root: THREE.Object3D, registry: ShowcaseRegistry) {
  const seenMats = new Set<THREE.Material>();
  const seenGeos = new Set<THREE.BufferGeometry>();

  for (const entry of registry.entries) {
    for (const snap of entry.materials) {
      if (!seenMats.has(snap.material)) {
        seenMats.add(snap.material);
        snap.material.dispose();
      }
    }
  }

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry && !seenGeos.has(obj.geometry)) {
      seenGeos.add(obj.geometry);
      obj.geometry.dispose();
    }
  });
}
