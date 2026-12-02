"use client";

import React, { useMemo, useRef, useEffect } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { BIKE_CHAPTERS, SubsystemId } from './bikeChapters';
import {
  applyNodeVisualState,
  buildMotoNodeRegistry,
  TrackedNode,
} from './motoNodeMap';

useGLTF.preload('/moto.glb');

export interface ScrollRigState {
  exactProgress: number;
  smoothProgress: number;
  explodeManual: number | null;
  activeChapterIndex: number;
  hoveredSubsystem: SubsystemId | null;
  hoveredPartName: string | null;
  reducedMotion: boolean;
}

interface ExplodedMotoModelProps {
  rigRef: React.MutableRefObject<ScrollRigState>;
  onHoverPart: (subsystem: SubsystemId | null, partName: string | null) => void;
  onSelectSubsystem: (subsystem: SubsystemId) => void;
}

const GROUP_OFFSET: [number, number, number] = [0, -0.55, 0.14];
const SCRATCH_TARGET = new THREE.Vector3();

function computeScrollExplode(progress: number): number {
  const clamped = THREE.MathUtils.clamp(progress, 0, BIKE_CHAPTERS.length - 1);
  const idx = Math.floor(clamped);
  const nextIdx = Math.min(BIKE_CHAPTERS.length - 1, idx + 1);
  const t = clamped - idx;
  const smoothT = t * t * (3 - 2 * t);
  return THREE.MathUtils.lerp(
    BIKE_CHAPTERS[idx].explodeTarget,
    BIKE_CHAPTERS[nextIdx].explodeTarget,
    smoothT
  );
}

export default function ExplodedMotoModel({
  rigRef,
  onHoverPart,
  onSelectSubsystem,
}: ExplodedMotoModelProps) {
  const { scene } = useGLTF('/moto.glb');
  const bikeRootRef = useRef<THREE.Group>(null);
  const leaderGeomRef = useRef<THREE.BufferGeometry>(null);
  const leaderMatRef = useRef<THREE.LineBasicMaterial>(null);

  const { clonedScene, nodes, leaders } = useMemo(() => {
    const clone = scene.clone(true);
    const registry = buildMotoNodeRegistry(clone);
    return { clonedScene: clone, ...registry };
  }, [scene]);

  const leaderPositions = useMemo(
    () => new Float32Array(Math.max(1, leaders.length) * 6),
    [leaders.length]
  );

  useEffect(() => {
    return () => {
      nodes.forEach((n: TrackedNode) => {
        n.materials.forEach((m) => m.material.dispose());
      });
    };
  }, [nodes]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const rig = rigRef.current;

    if (!rig.reducedMotion) {
      rig.smoothProgress = THREE.MathUtils.damp(
        rig.smoothProgress,
        rig.exactProgress,
        5.5,
        dt
      );
    } else {
      rig.smoothProgress = rig.exactProgress;
    }

    const chapterIdx = THREE.MathUtils.clamp(
      Math.round(rig.smoothProgress),
      0,
      BIKE_CHAPTERS.length - 1
    );
    const activeChapter = BIKE_CHAPTERS[chapterIdx];
    const activeSubsystem = activeChapter.subsystem;
    const explodeFactor =
      rig.explodeManual !== null
        ? rig.explodeManual
        : computeScrollExplode(rig.smoothProgress);

    const pulse = (Math.sin(state.clock.elapsedTime * 2.8) + 1) * 0.5;
    const posLerp = rig.reducedMotion ? 1 : Math.min(1, dt * 7);

    // Subtle idle float only when not exploded
    if (bikeRootRef.current) {
      const floatAmt = rig.reducedMotion ? 0 : (1 - explodeFactor) * 0.018;
      bikeRootRef.current.position.y =
        GROUP_OFFSET[1] + Math.sin(state.clock.elapsedTime * 1.4) * floatAmt;
    }

    for (const node of nodes) {
      const isFocused =
        activeSubsystem !== 'all' && node.subsystem === activeSubsystem;
      const focusBoost = isFocused ? 1.18 : 1;

      SCRATCH_TARGET.copy(node.basePosition).addScaledVector(
        node.explosionOffset,
        explodeFactor * focusBoost
      );
      node.object.position.lerp(SCRATCH_TARGET, posLerp);

      applyNodeVisualState(
        node,
        activeSubsystem,
        rig.hoveredSubsystem,
        pulse,
        dt
      );
    }

    // Update CAD leader segments in-place via buffer attribute array
    if (leaderGeomRef.current && leaders.length > 0) {
      const attr = leaderGeomRef.current.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < leaders.length; i++) {
        const seg = leaders[i];
        const dx = seg.node.object.position.x - seg.node.basePosition.x;
        const dy = seg.node.object.position.y - seg.node.basePosition.y;
        const dz = seg.node.object.position.z - seg.node.basePosition.z;
        const base = i * 6;
        arr[base] = seg.origin.x;
        arr[base + 1] = seg.origin.y;
        arr[base + 2] = seg.origin.z;
        arr[base + 3] = seg.origin.x + dx;
        arr[base + 4] = seg.origin.y + dy;
        arr[base + 5] = seg.origin.z + dz;
      }
      attr.needsUpdate = true;
    }

    if (leaderMatRef.current) {
      leaderMatRef.current.opacity = THREE.MathUtils.clamp(
        (explodeFactor - 0.08) * 0.75,
        0,
        0.55
      );
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const sub = e.object.userData?.subsystem as SubsystemId | undefined;
    const part = e.object.userData?.partName as string | undefined;
    if (sub) {
      document.body.style.cursor = 'pointer';
      onHoverPart(sub, part || null);
    }
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
    onHoverPart(null, null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const sub = e.object.userData?.subsystem as SubsystemId | undefined;
    if (sub) {
      onSelectSubsystem(sub);
    }
  };

  return (
    <group ref={bikeRootRef} position={GROUP_OFFSET}>
      <primitive
        object={clonedScene}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />
      {leaders.length > 0 && (
        <lineSegments frustumCulled={false}>
          <bufferGeometry ref={leaderGeomRef}>
            <bufferAttribute
              attach="attributes-position"
              args={[leaderPositions, 3]}
            />
          </bufferGeometry>
          <lineBasicMaterial
            ref={leaderMatRef}
            color="#FFB347"
            transparent
            opacity={0}
          />
        </lineSegments>
      )}
    </group>
  );
}
