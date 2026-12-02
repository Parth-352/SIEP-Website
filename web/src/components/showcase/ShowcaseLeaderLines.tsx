"use client";

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ShowcaseRegistry } from './showcaseSceneLogic';
import { ShowcaseRigState } from './showcaseTypes';

interface ShowcaseLeaderLinesProps {
  registryRef: React.MutableRefObject<ShowcaseRegistry | null>;
  rigRef: React.MutableRefObject<ShowcaseRigState>;
  partCount: number;
}

export default function ShowcaseLeaderLines({
  registryRef,
  rigRef,
  partCount,
}: ShowcaseLeaderLinesProps) {
  const lineRef = useRef<THREE.LineSegments>(null);
  const lastExplodeRef = useRef<number>(-1);

  const { geometry, material } = useMemo(() => {
    const count = Math.max(1, partCount);
    const positions = new Float32Array(count * 2 * 3);
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);

    const mat = new THREE.LineBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    return { geometry: geo, material: mat };
  }, [partCount]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    const lines = lineRef.current;
    const registry = registryRef.current;
    if (!lines || !registry) return;

    const exp = rigRef.current.explodeAmount;
    const visible = exp > 0.05;
    lines.visible = visible;
    if (!visible) return;

    if (Math.abs(exp - lastExplodeRef.current) < 0.0008) return;
    lastExplodeRef.current = exp;

    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const entries = registry.entries;
    const maxLines = Math.min(entries.length, arr.length / 6);

    for (let i = 0; i < maxLines; i += 1) {
      const e = entries[i];
      const base = i * 6;
      const cx = e.worldCenter.x;
      const cy = e.worldCenter.y;
      const cz = e.worldCenter.z;

      arr[base] = cx;
      arr[base + 1] = cy;
      arr[base + 2] = cz;
      arr[base + 3] = cx + e.explodeVec.x * exp;
      arr[base + 4] = cy + e.explodeVec.y * exp;
      arr[base + 5] = cz + e.explodeVec.z * exp;
    }

    geometry.setDrawRange(0, maxLines * 2);
    attr.needsUpdate = true;
  });

  return <lineSegments ref={lineRef} geometry={geometry} material={material} visible={false} frustumCulled={false} />;
}
