"use client";

import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BIKE_CHAPTERS } from './bikeChapters';
import { ScrollRigState } from './ExplodedMotoModel';

interface BikeCameraRigProps {
  rigRef: React.MutableRefObject<ScrollRigState>;
  freeOrbit: boolean;
  isMobile: boolean;
}

const POS_A = new THREE.Vector3();
const POS_B = new THREE.Vector3();
const TGT_A = new THREE.Vector3();
const TGT_B = new THREE.Vector3();
const DESIRED_POS = new THREE.Vector3();
const DESIRED_TGT = new THREE.Vector3();

export default function BikeCameraRig({
  rigRef,
  freeOrbit,
  isMobile,
}: BikeCameraRigProps) {
  const { pointer } = useThree();
  const currentTarget = useRef(new THREE.Vector3(-0.35, 0.05, 0.05));

  useFrame((state, delta) => {
    if (freeOrbit) return;

    const cam = state.camera;
    const dt = Math.min(delta, 1 / 20);
    const rig = rigRef.current;
    const progress = THREE.MathUtils.clamp(
      rig.smoothProgress,
      0,
      BIKE_CHAPTERS.length - 1
    );

    const idx = Math.floor(progress);
    const nextIdx = Math.min(BIKE_CHAPTERS.length - 1, idx + 1);
    const rawT = progress - idx;
    const t = rawT * rawT * (3 - 2 * rawT);

    const poseA = isMobile ? BIKE_CHAPTERS[idx].mobile : BIKE_CHAPTERS[idx].desktop;
    const poseB = isMobile
      ? BIKE_CHAPTERS[nextIdx].mobile
      : BIKE_CHAPTERS[nextIdx].desktop;

    POS_A.set(...poseA.position);
    POS_B.set(...poseB.position);
    TGT_A.set(...poseA.target);
    TGT_B.set(...poseB.target);

    DESIRED_POS.lerpVectors(POS_A, POS_B, t);
    DESIRED_TGT.lerpVectors(TGT_A, TGT_B, t);

    // Subtle clamped pointer parallax on desktop when motion is allowed
    if (!isMobile && !rig.reducedMotion) {
      DESIRED_POS.x += THREE.MathUtils.clamp(pointer.x * 0.14, -0.16, 0.16);
      DESIRED_POS.y += THREE.MathUtils.clamp(pointer.y * 0.08, -0.1, 0.1);
    }

    const alpha = rig.reducedMotion ? 1 : Math.min(1, dt * 6);
    cam.position.lerp(DESIRED_POS, alpha);
    currentTarget.current.lerp(DESIRED_TGT, alpha);
    cam.lookAt(currentTarget.current);

    if (cam instanceof THREE.PerspectiveCamera) {
      const desiredFov = THREE.MathUtils.lerp(poseA.fov, poseB.fov, t);
      if (Math.abs(cam.fov - desiredFov) > 0.05) {
        cam.fov = THREE.MathUtils.lerp(cam.fov, desiredFov, alpha);
        cam.updateProjectionMatrix();
      }
    }
  });

  return null;
}
