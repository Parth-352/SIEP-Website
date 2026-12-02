"use client";

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { SCRAMBLER_CHAPTERS } from './scramblerChapters';
import { WorldRigRefState } from './ScramblerTwinModel';

interface BayLightingRigProps {
  rigRef: React.MutableRefObject<WorldRigRefState>;
  isDark: boolean;
  isMobile: boolean;
}

export default function BayLightingRig({
  rigRef,
  isDark,
}: BayLightingRigProps) {
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);

  useFrame(() => {
    const clamped = THREE.MathUtils.clamp(rigRef.current.smooth, 0, SCRAMBLER_CHAPTERS.length - 1);
    const idx = Math.floor(clamped);
    const nextIdx = Math.min(SCRAMBLER_CHAPTERS.length - 1, idx + 1);
    const t = clamped - idx;
    const smoothT = t * t * (3 - 2 * t);

    const wA = SCRAMBLER_CHAPTERS[idx].world;
    const wB = SCRAMBLER_CHAPTERS[nextIdx].world;

    if (keyRef.current) {
      keyRef.current.intensity = THREE.MathUtils.lerp(wA.keyIntensity, wB.keyIntensity, smoothT);
    }
    if (rimRef.current) {
      rimRef.current.intensity = THREE.MathUtils.lerp(wA.rimIntensity, wB.rimIntensity, smoothT);
    }
    if (fillRef.current) {
      fillRef.current.intensity = THREE.MathUtils.lerp(wA.fillIntensity, wB.fillIntensity, smoothT);
    }
    if (fogRef.current) {
      fogRef.current.density = THREE.MathUtils.lerp(wA.fogDensity, wB.fogDensity, smoothT);
    }
  });

  const fogColor = isDark ? '#181a1e' : '#f1efe9';

  return (
    <group name="bay-lighting-and-environment">
      <fogExp2 ref={fogRef} attach="fog" args={[fogColor, 0.018]} />

      <ambientLight intensity={isDark ? 0.35 : 0.6} color="#fffaf2" />

      {/* 1. Primary Shadow-Casting Neutral Softbox Key (1024 map cuts fill-rate 4x) */}
      <directionalLight
        ref={keyRef}
        position={[3.4, 4.2, -2.8]}
        intensity={2.6}
        color="#fff8ef"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-radius={2}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-camera-left={-2.2}
        shadow-camera-right={2.2}
        shadow-camera-top={2.2}
        shadow-camera-bottom={-2.2}
        shadow-bias={-0.0004}
      />

      {/* 2. Rear-Left Silhouette Rim Light */}
      <directionalLight
        ref={rimRef}
        position={[-2.8, 2.6, 2.8]}
        intensity={2.2}
        color="#fffcf8"
      />

      {/* 3. Low Ground Bounce Fill */}
      <directionalLight
        ref={fillRef}
        position={[-3.0, 1.4, -2.0]}
        intensity={1.0}
        color="#f6f2eb"
      />

      {/* Offline Neutral Studio HDRI via Procedural Lightformers (Zero Network / Zero Blue Cast) */}
      <Environment resolution={128} frames={1} environmentIntensity={isDark ? 0.72 : 0.68}>
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#fffaf0"
          scale={[6, 2.2, 1]}
          position={[0, 4.5, -1.5]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#f7f4ec"
          scale={[5, 1.8, 1]}
          position={[4.5, 2.2, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.1}
          color="#fff6e8"
          scale={[5, 1.5, 1]}
          position={[-4.5, 1.8, 2.0]}
          rotation={[0, Math.PI / 2, 0]}
        />
      </Environment>

      {/* Bay Floor Contact Grounding Plane (clear Z separation below tires & ring) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.006, 0.2]} receiveShadow>
        <circleGeometry args={[36, 48]} />
        <meshStandardMaterial
          color={isDark ? '#1a1c20' : '#ece9e1'}
          roughness={0.88}
          metalness={0.04}
        />
      </mesh>

      {/* Subtle Fabrication Bay Datum Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0.08]}>
        <ringGeometry args={[1.38, 1.40, 72]} />
        <meshBasicMaterial
          color={isDark ? '#ffb347' : '#b88635'}
          transparent
          depthWrite={false}
          opacity={isDark ? 0.22 : 0.16}
        />
      </mesh>

      {/* frames={1}: bake contact shadow ONCE on mount so GPU does not re-render all meshes 2x/frame */}
      <ContactShadows
        frames={1}
        position={[0, -0.003, 0.15]}
        opacity={isDark ? 0.62 : 0.38}
        scale={6.2}
        blur={2.0}
        far={2.2}
        resolution={256}
        color="#12100e"
      />
    </group>
  );
}
