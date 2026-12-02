"use client";

import React, { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { SHOWCASE_CHAPTERS } from './showcaseChapters';
import {
  applyShowcaseVisuals,
  buildShowcaseRegistry,
  disposeShowcaseRegistry,
  ShowcaseMeshEntry,
  ShowcaseRegistry,
} from './showcaseSceneLogic';
import { HoverInfo, PartMetadata, ShowcaseRigState } from './showcaseTypes';
import ShowcaseLeaderLines from './ShowcaseLeaderLines';

interface ShowcaseModelProps {
  rigRef: React.MutableRefObject<ShowcaseRigState>;
  registryRef: React.MutableRefObject<ShowcaseRegistry | null>;
  partsCount: number;
  onPartsLoaded: (parts: PartMetadata[]) => void;
  onHoverPart: (info: HoverInfo | null) => void;
  onSelectPart: (part: PartMetadata) => void;
}

export default function ShowcaseModel({
  rigRef,
  registryRef,
  partsCount,
  onPartsLoaded,
  onHoverPart,
  onSelectPart,
}: ShowcaseModelProps) {
  const { scene } = useGLTF('/lowpoly_scrambler.glb', '/draco/');
  const turntableRef = useRef<THREE.Group>(null);
  const byMeshRef = useRef<Map<THREE.Object3D, ShowcaseMeshEntry>>(new Map());
  const onPartsLoadedRef = useRef(onPartsLoaded);

  useEffect(() => {
    onPartsLoadedRef.current = onPartsLoaded;
  }, [onPartsLoaded]);

  const clonedScene = useMemo(() => scene.clone(true), [scene]);

  useEffect(() => {
    const registry = buildShowcaseRegistry(clonedScene);
    registryRef.current = registry;

    const map = new Map<THREE.Object3D, ShowcaseMeshEntry>();
    registry.entries.forEach((entry) => map.set(entry.mesh, entry));
    byMeshRef.current = map;

    onPartsLoadedRef.current(registry.partsList);

    return () => {
      document.body.style.cursor = 'auto';
      disposeShowcaseRegistry(clonedScene, registry);
      registryRef.current = null;
      byMeshRef.current.clear();
    };
  }, [clonedScene, registryRef]);

  useFrame((_, delta) => {
    const registry = registryRef.current;
    if (!registry) return;

    const dt = Math.min(delta, 1 / 30);
    const rig = rigRef.current;

    // Smoothly damp explode amount
    if (rig.reducedMotion) {
      rig.explodeAmount = rig.targetExplode;
    } else {
      const expAlpha = 1 - Math.exp(-8.0 * dt);
      rig.explodeAmount += (rig.targetExplode - rig.explodeAmount) * expAlpha;
      if (Math.abs(rig.targetExplode - rig.explodeAmount) < 0.0004) {
        rig.explodeAmount = rig.targetExplode;
      }
    }

    // Turntable spin (disabled under prefers-reduced-motion)
    if (turntableRef.current) {
      if (rig.spinEnabled && !rig.reducedMotion) {
        rig.turntableAngle = (rig.turntableAngle + dt * 0.34) % (Math.PI * 2);
      }
      turntableRef.current.rotation.y = rig.turntableAngle;
    }

    const chapter =
      SHOWCASE_CHAPTERS[rig.activeChapterIndex] ?? SHOWCASE_CHAPTERS[0];

    applyShowcaseVisuals(registry, {
      scrollProgress: rig.scrollProgress,
      explodeAmount: rig.explodeAmount,
      focusSubsystems: chapter.focusSubsystems,
      xrayEnabled: rig.xrayEnabled,
      hoveredPartId: rig.hoveredPartId,
      isolatedPartId: rig.isolatedPartId,
    });
  });

  const handlePointerMove = (ev: ThreeEvent<PointerEvent>) => {
    ev.stopPropagation();
    const entry = byMeshRef.current.get(ev.object);
    if (!entry) return;
    document.body.style.cursor = 'pointer';
    onHoverPart({
      part: entry.meta,
      x: ev.clientX,
      y: ev.clientY,
    });
  };

  const handlePointerOut = (ev: ThreeEvent<PointerEvent>) => {
    ev.stopPropagation();
    document.body.style.cursor = 'auto';
    onHoverPart(null);
  };

  const handleClick = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > 5) return;
    const entry = byMeshRef.current.get(ev.object);
    if (entry) {
      onSelectPart(entry.meta);
    }
  };

  return (
    <group
      ref={turntableRef}
      name="showcase-turntable"
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <primitive object={clonedScene} />
      <ShowcaseLeaderLines
        registryRef={registryRef}
        rigRef={rigRef}
        partCount={partsCount}
      />
    </group>
  );
}
