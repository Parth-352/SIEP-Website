"use client";

import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SCRAMBLER_CHAPTERS } from './scramblerChapters';
import { WorldRigRefState } from './ScramblerTwinModel';

interface ScramblerCameraRigProps {
  rigRef: React.MutableRefObject<WorldRigRefState>;
  freeOrbit: boolean;
  isMobile: boolean;
}

const POS_A = new THREE.Vector3();
const POS_B = new THREE.Vector3();
const TGT_A = new THREE.Vector3();
const TGT_B = new THREE.Vector3();
const DESIRED_POS = new THREE.Vector3();
const DESIRED_TGT = new THREE.Vector3();

export default function ScramblerCameraRig({
  rigRef,
  freeOrbit,
  isMobile,
}: ScramblerCameraRigProps) {
  const { pointer } = useThree();
  const currentTarget = useRef(new THREE.Vector3(-0.42, 0.48, 0.14));

  useFrame((state, delta) => {
    if (freeOrbit) return;

    const cam = state.camera;
    const dt = Math.min(delta, 1 / 30);
    const rig = rigRef.current;
    const progress = THREE.MathUtils.clamp(rig.smooth, 0, SCRAMBLER_CHAPTERS.length - 1);

    const idx = Math.floor(progress);
    const nextIdx = Math.min(SCRAMBLER_CHAPTERS.length - 1, idx + 1);
    const rawT = progress - idx;
    const t = rawT * rawT * (3 - 2 * rawT);

    const poseA = isMobile ? SCRAMBLER_CHAPTERS[idx].mobile : SCRAMBLER_CHAPTERS[idx].desktop;
    const poseB = isMobile
      ? SCRAMBLER_CHAPTERS[nextIdx].mobile
      : SCRAMBLER_CHAPTERS[nextIdx].desktop;

    POS_A.set(...poseA.position);
    POS_B.set(...poseB.position);
    TGT_A.set(...poseA.target);
    TGT_B.set(...poseB.target);

    DESIRED_POS.lerpVectors(POS_A, POS_B, t);
    DESIRED_TGT.lerpVectors(TGT_A, TGT_B, t);

    // Clamped desktop parallax that backs off smoothly near transitions
    if (!isMobile && !rig.reducedMotion && !rig.selectedHotspotSubsystem) {
      const transitionEdge = 1 - Math.abs(rawT - 0.5) * 2;
      const dampAmt = 1 - transitionEdge * 0.45;
      DESIRED_POS.x += THREE.MathUtils.clamp(pointer.x * 0.12 * dampAmt, -0.14, 0.14);
      DESIRED_POS.y += THREE.MathUtils.clamp(pointer.y * 0.07 * dampAmt, -0.09, 0.09);
    }

    const alpha = rig.reducedMotion ? 1 : 1 - Math.exp(-7.5 * dt);
    cam.position.lerp(DESIRED_POS, alpha);
    currentTarget.current.lerp(DESIRED_TGT, alpha);
    cam.lookAt(currentTarget.current);

    if (cam instanceof THREE.PerspectiveCamera) {
      const desiredFov = THREE.MathUtils.lerp(poseA.fov, poseB.fov, t);
      if (Math.abs(cam.fov - desiredFov) > 0.08) {
        cam.fov = THREE.MathUtils.lerp(cam.fov, desiredFov, alpha);
        cam.updateProjectionMatrix();
      }
    }
  });

  return null;
}
