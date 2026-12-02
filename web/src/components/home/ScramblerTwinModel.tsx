"use client";

import React, { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { ScramblerSubsystemId } from './scramblerChapters';
import {
  buildScramblerRegistry,
  ScramblerRegistryBundle,
  stepScramblerRegistry,
} from './scramblerNodeMap';

useGLTF.preload('/siep_scrambler_twin.glb', '/draco/');

export interface WorldRigRefState {
  exact: number;
  smooth: number;
  activeIndex: number;
  hoveredSubsystem: ScramblerSubsystemId | null;
  hoveredPart: string | null;
  selectedHotspotSubsystem: ScramblerSubsystemId | null;
  selectedHotspotId: string | null;
  reducedMotion: boolean;
}

interface ScramblerTwinModelProps {
  rigRef: React.MutableRefObject<WorldRigRefState>;
  onHoverPart: (subsystem: ScramblerSubsystemId | null, partName: string | null) => void;
  onSelectSubsystem: (subsystem: ScramblerSubsystemId) => void;
  onReady?: () => void;
}

export default function ScramblerTwinModel({
  rigRef,
  onHoverPart,
  onSelectSubsystem,
  onReady,
}: ScramblerTwinModelProps) {
  const { scene } = useGLTF('/siep_scrambler_twin.glb', '/draco/');
  const rigDataRef = useRef<ScramblerRegistryBundle | null>(null);

  const clonedScene = useMemo(() => scene.clone(true), [scene]);

  useEffect(() => {
    const registry = buildScramblerRegistry(clonedScene);
    const chainEntry = registry.entries.find(
      (e) => e.name === 'Drive_Chain_520' && e.materials[0]?.material.map
    );
    const chainTex = chainEntry?.materials[0]?.material.map ?? null;
    if (chainTex) {
      chainTex.wrapS = chainTex.wrapT = 1000; // THREE.RepeatWrapping
    }
    rigDataRef.current = {
      entries: registry.entries,
      byRole: registry.byRole,
      chainTex,
      lastSmooth: -1,
      lastFocusKey: '',
      lastEmissiveBoost: -1,
    };
    onReady?.();

    return () => {
      const seenMats = new Set<object>();
      registry.entries.forEach((e) => {
        e.materials.forEach((m) => {
          if (!seenMats.has(m.material)) {
            seenMats.add(m.material);
            m.material.dispose();
          }
        });
      });
      rigDataRef.current = null;
    };
  }, [clonedScene, onReady]);

  useFrame((_, delta) => {
    const data = rigDataRef.current;
    if (!data) return;
    const rig = rigRef.current;
    stepScramblerRegistry(
      data,
      rig.smooth,
      rig.hoveredSubsystem,
      rig.selectedHotspotId,
      rig.reducedMotion,
      delta
    );
  });

  const handlePointerOver = (ev: ThreeEvent<PointerEvent>) => {
    ev.stopPropagation();
    const hit = rigDataRef.current?.entries.find((e) => e.object === ev.object);
    if (hit) {
      document.body.style.cursor = 'pointer';
      onHoverPart(hit.subsystem, hit.name);
    }
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
    onHoverPart(null, null);
  };

  const handleClick = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    const hit = rigDataRef.current?.entries.find((e) => e.object === ev.object);
    if (hit) onSelectSubsystem(hit.subsystem);
  };

  return (
    <group
      name="scrambler-twin-root"
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <primitive object={clonedScene} />
    </group>
  );
}
