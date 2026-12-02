"use client";

import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { SHOWCASE_CHAPTERS } from './showcaseChapters';
import { ShowcaseRegistry } from './showcaseSceneLogic';
import { ShowcaseRigState } from './showcaseTypes';

interface ShowcaseCameraRigProps {
  rigRef: React.MutableRefObject<ShowcaseRigState>;
  registryRef: React.MutableRefObject<ShowcaseRegistry | null>;
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
  orbitEnabled: boolean;
  isolatedPartId: string | null;
  activeChapterIndex: number;
  isMobile: boolean;
  userOrbitingRef: React.MutableRefObject<boolean>;
}

const POS_A = new THREE.Vector3();
const POS_B = new THREE.Vector3();
const TGT_A = new THREE.Vector3();
const TGT_B = new THREE.Vector3();
const DESIRED_POS = new THREE.Vector3();
const DESIRED_TGT = new THREE.Vector3();
const VIEW_DIR = new THREE.Vector3();
const FORWARD_DIR = new THREE.Vector3();
const CAM_RIGHT = new THREE.Vector3();
const ISO_OFFSET = new THREE.Vector3(0.76, 0.44, -0.78).normalize();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

export default function ShowcaseCameraRig({
  rigRef,
  registryRef,
  controlsRef,
  orbitEnabled,
  isolatedPartId,
  activeChapterIndex,
  isMobile,
  userOrbitingRef,
}: ShowcaseCameraRigProps) {
  const { pointer } = useThree();
  const currentTarget = useRef(new THREE.Vector3(0, 0.5, 0));
  const oneShotGlideRef = useRef(false);

  useEffect(() => {
    userOrbitingRef.current = false;
    oneShotGlideRef.current = true;
  }, [isolatedPartId, activeChapterIndex, orbitEnabled, userOrbitingRef]);

  useFrame((state, delta) => {
    const cam = state.camera;
    const rig = rigRef.current;
    const dt = Math.min(delta, 1 / 30);

    // If user is actively orbiting freely and no programmatic glide is running, yield to OrbitControls
    if (orbitEnabled && userOrbitingRef.current && !oneShotGlideRef.current) {
      return;
    }

    let targetFov = 35;

    if (isolatedPartId && registryRef.current) {
      const entry = registryRef.current.byPartId.get(isolatedPartId);
      if (entry) {
        const exp = rig.targetExplode;
        DESIRED_TGT.set(
          entry.worldCenter.x + entry.explodeVec.x * exp,
          entry.worldCenter.y + entry.explodeVec.y * exp,
          entry.worldCenter.z + entry.explodeVec.z * exp
        ).applyAxisAngle(Y_AXIS, rig.turntableAngle);

        const radius = entry.meta.boundingRadius;
        const fovRad = THREE.MathUtils.degToRad(34);
        const dist = THREE.MathUtils.clamp(
          (radius / Math.sin(fovRad * 0.5)) * 1.55,
          0.42,
          2.6
        );
        DESIRED_POS.copy(DESIRED_TGT).addScaledVector(ISO_OFFSET, dist);
        DESIRED_POS.y = Math.max(0.18, DESIRED_POS.y);
        targetFov = 34;
      }
    } else if (orbitEnabled && !oneShotGlideRef.current) {
      return;
    } else {
      const progress = THREE.MathUtils.clamp(
        rig.scrollProgress,
        0,
        SHOWCASE_CHAPTERS.length - 1
      );
      const idx = Math.floor(progress);
      const nextIdx = Math.min(SHOWCASE_CHAPTERS.length - 1, idx + 1);
      const rawT = progress - idx;
      const t = rawT * rawT * (3 - 2 * rawT);

      const poseA = isMobile
        ? SHOWCASE_CHAPTERS[idx].mobile
        : SHOWCASE_CHAPTERS[idx].desktop;
      const poseB = isMobile
        ? SHOWCASE_CHAPTERS[nextIdx].mobile
        : SHOWCASE_CHAPTERS[nextIdx].desktop;

      POS_A.set(...poseA.position);
      POS_B.set(...poseB.position);
      TGT_A.set(...poseA.target);
      TGT_B.set(...poseB.target);

      DESIRED_POS.lerpVectors(POS_A, POS_B, t);
      DESIRED_TGT.lerpVectors(TGT_A, TGT_B, t);
      targetFov = THREE.MathUtils.lerp(poseA.fov, poseB.fov, t);

      // Desktop screen-space framing: pan target toward camera-left (-CAM_RIGHT) for left-aligned
      // cards (shifting bike right) and camera-right (+CAM_RIGHT) for right-aligned cards (shifting bike left).
      if (!isMobile) {
        FORWARD_DIR.subVectors(DESIRED_TGT, DESIRED_POS).normalize();
        CAM_RIGHT.crossVectors(FORWARD_DIR, Y_AXIS).normalize();
        const dist = DESIRED_POS.distanceTo(DESIRED_TGT);
        const shiftA =
          (SHOWCASE_CHAPTERS[idx].align === 'left' ? -1 : 1) * dist * 0.125;
        const shiftB =
          (SHOWCASE_CHAPTERS[nextIdx].align === 'left' ? -1 : 1) * dist * 0.125;
        const lateralShift = THREE.MathUtils.lerp(shiftA, shiftB, t);
        DESIRED_TGT.addScaledVector(CAM_RIGHT, lateralShift);
      }

      // Pull camera back & adjust headroom as explodeAmount increases so upper parts stay clear of top nav
      if (rig.explodeAmount > 0.005) {
        VIEW_DIR.subVectors(DESIRED_POS, DESIRED_TGT).normalize();
        const pullBack = rig.explodeAmount * (isMobile ? 0.95 : 0.72);
        DESIRED_POS.addScaledVector(VIEW_DIR, pullBack);
        DESIRED_POS.y += rig.explodeAmount * 0.16;
        DESIRED_TGT.y += rig.explodeAmount * 0.06;
      }

      if (!isMobile && !rig.reducedMotion && !orbitEnabled) {
        DESIRED_POS.x += THREE.MathUtils.clamp(pointer.x * 0.1, -0.12, 0.12);
        DESIRED_POS.y += THREE.MathUtils.clamp(pointer.y * 0.06, -0.08, 0.08);
      }
    }

    const alpha = rig.reducedMotion ? 1 : 1 - Math.exp(-6.8 * dt);
    cam.position.lerp(DESIRED_POS, alpha);
    currentTarget.current.lerp(DESIRED_TGT, alpha);

    if (controlsRef.current && orbitEnabled) {
      controlsRef.current.target.copy(currentTarget.current);
      controlsRef.current.update();
    } else {
      cam.lookAt(currentTarget.current);
    }

    if (cam instanceof THREE.PerspectiveCamera && Math.abs(cam.fov - targetFov) > 0.06) {
      cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, alpha);
      cam.updateProjectionMatrix();
    }

    if (
      oneShotGlideRef.current &&
      cam.position.distanceTo(DESIRED_POS) < 0.015 &&
      currentTarget.current.distanceTo(DESIRED_TGT) < 0.015
    ) {
      oneShotGlideRef.current = false;
    }
  });

  return null;
}
