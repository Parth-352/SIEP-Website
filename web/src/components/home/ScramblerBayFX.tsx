"use client";

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCRAMBLER_CHAPTERS } from './scramblerChapters';
import { WorldRigRefState } from './ScramblerTwinModel';

interface ScramblerBayFXProps {
  rigRef: React.MutableRefObject<WorldRigRefState>;
  isDark: boolean;
  isMobile: boolean;
}

const HEADLIGHT_CONE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HEADLIGHT_CONE_FRAG = /* glsl */ `
  uniform float uBoost;
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec3 viewDir = normalize(vViewPos);
    float edgeFade = pow(abs(dot(normalize(vNormalView), viewDir)), 1.65);
    float beamLen = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
    float shimmer = 0.96 + 0.04 * sin(uTime * 2.2 + vUv.y * 5.0);
    float alpha = edgeFade * beamLen * uBoost * shimmer;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const DUST_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uReduced;
  attribute float aPhase;
  attribute float aSpeed;
  varying float vAlpha;
  void main() {
    vec3 pos = position;
    float drift = uReduced > 0.5 ? 0.0 : uTime * aSpeed;
    pos.y = mod(pos.y + drift * 0.06, 1.75) + 0.05;
    pos.x += sin(uTime * 0.35 + aPhase) * (uReduced > 0.5 ? 0.0 : 0.045);
    pos.z += cos(uTime * 0.28 + aPhase * 1.3) * (uReduced > 0.5 ? 0.0 : 0.045);
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp((16.0 / -mvPos.z), 1.5, 4.2);
    vAlpha = 0.22 + 0.28 * (0.5 + 0.5 * sin(uTime * 1.1 + aPhase));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBoost;
  varying float vAlpha;
  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float dist = dot(d, d);
    if (dist > 0.25) discard;
    float radial = smoothstep(0.25, 0.02, dist);
    gl_FragColor = vec4(uColor, radial * vAlpha * uBoost);
  }
`;

function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Three.js bay atmosphere layer:
 * 1) Subtle volumetric headlight cone anchored at the fluted LED projector (0, 0.939, -0.548)
 * 2) GPU-driven drifting ambient bay dust / warm specular motes via THREE.Timer
 */
export default function ScramblerBayFX({
  rigRef,
  isDark,
  isMobile,
}: ScramblerBayFXProps) {
  const timerRef = useRef<THREE.Timer | null>(null);
  const coneMatRef = useRef<THREE.ShaderMaterial>(null);
  const dustMatRef = useRef<THREE.ShaderMaterial>(null);

  const { coneGeo, coneUniforms, dustGeo, dustUniforms } = useMemo(() => {
    const count = isMobile ? 65 : 130;

    const cGeo = new THREE.CylinderGeometry(0.065, 0.42, 1.55, 28, 1, true);
    cGeo.translate(0, -0.775, 0);
    cGeo.rotateX(-Math.PI / 2 - 0.11);

    const cUniforms = {
      uBoost: { value: 0.04 },
      uTime: { value: 0.0 },
      uColor: { value: new THREE.Color('#ffe4b3') },
    };

    const dGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (seeded(i * 3 + 1) - 0.5) * 3.8;
      positions[i * 3 + 1] = seeded(i * 3 + 2) * 1.75;
      positions[i * 3 + 2] = (seeded(i * 3 + 3) - 0.5) * 4.2;
      phases[i] = seeded(i * 7 + 5) * Math.PI * 2;
      speeds[i] = 0.45 + seeded(i * 11 + 9) * 0.9;
    }
    dGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    dGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const dUniforms = {
      uTime: { value: 0.0 },
      uReduced: { value: 0.0 },
      uBoost: { value: 0.35 },
      uColor: { value: new THREE.Color('#ffb347') },
    };

    return { coneGeo: cGeo, coneUniforms: cUniforms, dustGeo: dGeo, dustUniforms: dUniforms };
  }, [isMobile]);

  useEffect(() => {
    const timer = new THREE.Timer();
    timer.connect(document);
    timerRef.current = timer;

    return () => {
      timer.disconnect();
      timer.dispose();
      timerRef.current = null;
      coneGeo.dispose();
      dustGeo.dispose();
    };
  }, [coneGeo, dustGeo]);

  useFrame(() => {
    const timer = timerRef.current;
    if (timer) timer.update();
    const elapsed = timer ? timer.getElapsed() : 0;

    const rig = rigRef.current;
    const clamped = THREE.MathUtils.clamp(rig.smooth, 0, SCRAMBLER_CHAPTERS.length - 1);
    const idx = Math.floor(clamped);
    const nextIdx = Math.min(SCRAMBLER_CHAPTERS.length - 1, idx + 1);
    const t = clamped - idx;
    const smoothT = t * t * (3 - 2 * t);

    const eA = SCRAMBLER_CHAPTERS[idx].world.emissiveBoost;
    const eB = SCRAMBLER_CHAPTERS[nextIdx].world.emissiveBoost;
    const boost = THREE.MathUtils.lerp(eA, eB, smoothT);

    if (coneMatRef.current) {
      coneMatRef.current.uniforms.uTime.value = elapsed;
      coneMatRef.current.uniforms.uBoost.value = isDark
        ? 0.08 + boost * 0.22
        : 0.015 + Math.max(0, boost - 0.35) * 0.14;
    }

    if (dustMatRef.current) {
      dustMatRef.current.uniforms.uTime.value = elapsed;
      dustMatRef.current.uniforms.uReduced.value = rig.reducedMotion ? 1.0 : 0.0;
      dustMatRef.current.uniforms.uBoost.value = isDark ? 0.55 + boost * 0.25 : 0.22;
    }
  });

  return (
    <group name="scrambler-bay-fx">
      {/* Headlight Volumetric Beam anchored at Headlight_LED_ProjectorBar (0, 0.939, -0.548) */}
      <mesh position={[0, 0.939, -0.555]} geometry={coneGeo} frustumCulled>
        <shaderMaterial
          ref={coneMatRef}
          vertexShader={HEADLIGHT_CONE_VERT}
          fragmentShader={HEADLIGHT_CONE_FRAG}
          uniforms={coneUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Drifting Ambient Bay Dust & Warm Specular Motes */}
      <points geometry={dustGeo} frustumCulled>
        <shaderMaterial
          ref={dustMatRef}
          vertexShader={DUST_VERT}
          fragmentShader={DUST_FRAG}
          uniforms={dustUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
