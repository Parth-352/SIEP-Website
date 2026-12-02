"use client";

import React, { memo, Suspense, useCallback, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import ErrorBoundary from '@/components/ErrorBoundary';
import { ScramblerSubsystemId } from './scramblerChapters';
import ScramblerTwinModel, { WorldRigRefState } from './ScramblerTwinModel';
import ScramblerCameraRig from './ScramblerCameraRig';
import BayLightingRig from './BayLightingRig';
import ScramblerBayFX from './ScramblerBayFX';

interface ScramblerWorldCanvasProps {
  rigRef: React.MutableRefObject<WorldRigRefState>;
  isDark: boolean;
  freeOrbit: boolean;
  onHoverPart: (subsystem: ScramblerSubsystemId | null, partName: string | null) => void;
  onSelectSubsystem: (subsystem: ScramblerSubsystemId) => void;
}

const emptySubscribe = () => () => {};

function subscribeResize(callback: () => void) {
  window.addEventListener('resize', callback, { passive: true });
  return () => window.removeEventListener('resize', callback);
}

function detectWebGL(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function ChapterZeroPoster({ isMobile, isDark }: { isMobile: boolean; isDark: boolean }) {
  return (
    <div
      className={`fixed inset-0 z-10 pointer-events-none flex items-center justify-end overflow-hidden transition-opacity duration-500 ${
        isDark ? 'bg-[#181a1e]' : 'bg-[#f1efe9]'
      }`}
    >
      <Image
        src={isMobile ? '/images/hero-poster-mobile.png' : '/images/hero-poster-desktop.png'}
        alt="SIEP Season 7.0 Smart Scrambler Electric Motorcycle in studio"
        fill
        priority
        unoptimized
        sizes="100vw"
        className="object-cover object-center opacity-90"
      />
    </div>
  );
}

function ScramblerWorldCanvas({
  rigRef,
  isDark,
  freeOrbit,
  onHoverPart,
  onSelectSubsystem,
}: ScramblerWorldCanvasProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isMobile = useSyncExternalStore(
    subscribeResize,
    () => (typeof window !== 'undefined' ? window.innerWidth < 768 : false),
    () => false
  );
  const [contextLost, setContextLost] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const webglOk = mounted ? detectWebGL() : true;

  const handleModelReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  if (!mounted || !webglOk || contextLost) {
    return <ChapterZeroPoster isMobile={isMobile} isDark={isDark} />;
  }

  return (
    <>
      {!sceneReady && <ChapterZeroPoster isMobile={isMobile} isDark={isDark} />}

      <div
        className={`fixed inset-0 z-10 ${
          freeOrbit ? 'pointer-events-auto' : 'pointer-events-none md:pointer-events-auto'
        }`}
      >
        <ErrorBoundary fallback={<ChapterZeroPoster isMobile={isMobile} isDark={isDark} />}>
          <Canvas
            shadows="soft"
            dpr={[1, isMobile ? 1.25 : 1.5]}
            camera={{ position: [3.15, 1.06, -2.55], fov: 35, near: 0.2, far: 45 }}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.04,
              outputColorSpace: THREE.SRGBColorSpace,
            }}
            onCreated={({ gl }) => {
              const dom = gl.domElement;
              dom.addEventListener(
                'webglcontextlost',
                (ev) => {
                  ev.preventDefault();
                  setContextLost(true);
                },
                false
              );
              dom.addEventListener(
                'webglcontextrestored',
                () => setContextLost(false),
                false
              );
            }}
          >
            <BayLightingRig rigRef={rigRef} isDark={isDark} isMobile={isMobile} />
            <ScramblerBayFX rigRef={rigRef} isDark={isDark} isMobile={isMobile} />

            <Suspense fallback={null}>
              <ScramblerTwinModel
                rigRef={rigRef}
                onHoverPart={onHoverPart}
                onSelectSubsystem={onSelectSubsystem}
                onReady={handleModelReady}
              />
            </Suspense>

            <ScramblerCameraRig rigRef={rigRef} freeOrbit={freeOrbit} isMobile={isMobile} />

            {freeOrbit && (
              <OrbitControls
                makeDefault
                target={[0, 0.48, 0.08]}
                enableDamping
                dampingFactor={0.08}
                minDistance={0.9}
                maxDistance={6.0}
                maxPolarAngle={Math.PI * 0.49}
              />
            )}
          </Canvas>
        </ErrorBoundary>
      </div>
    </>
  );
}

export default memo(ScramblerWorldCanvas);
