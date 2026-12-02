"use client";

import React, { memo, Suspense, useRef, useState, useSyncExternalStore } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import ErrorBoundary from '@/components/ErrorBoundary';
import ShowcaseLighting from './ShowcaseLighting';
import ShowcaseModel from './ShowcaseModel';
import ShowcaseCameraRig from './ShowcaseCameraRig';
import { ShowcaseRegistry } from './showcaseSceneLogic';
import { HoverInfo, PartMetadata, ShowcaseRigState, SUBSYSTEM_META } from './showcaseTypes';

interface ShowcaseCanvasProps {
  rigRef: React.MutableRefObject<ShowcaseRigState>;
  orbitEnabled: boolean;
  isolatedPartId: string | null;
  activeChapterIndex: number;
  partsCount: number;
  hoverInfo: HoverInfo | null;
  onPartsLoaded: (parts: PartMetadata[]) => void;
  onHoverPart: (info: HoverInfo | null) => void;
  onSelectPart: (part: PartMetadata) => void;
}

const emptySubscribe = () => () => {};

function subscribeResize(cb: () => void) {
  window.addEventListener('resize', cb, { passive: true });
  return () => window.removeEventListener('resize', cb);
}

function ModelWireframeFallback() {
  return (
    <group position={[0, 0.5, 0]}>
      <mesh>
        <boxGeometry args={[1.4, 0.55, 0.36]} />
        <meshStandardMaterial color="#f97316" wireframe transparent opacity={0.45} />
      </mesh>
    </group>
  );
}

function ShowcaseCanvas({
  rigRef,
  orbitEnabled,
  isolatedPartId,
  activeChapterIndex,
  partsCount,
  hoverInfo,
  onPartsLoaded,
  onHoverPart,
  onSelectPart,
}: ShowcaseCanvasProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isMobile = useSyncExternalStore(
    subscribeResize,
    () => (typeof window !== 'undefined' ? window.innerWidth < 768 : false),
    () => false
  );
  const [contextLost, setContextLost] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);
  const registryRef = useRef<ShowcaseRegistry | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const userOrbitingRef = useRef(false);

  if (!mounted || contextLost) {
    return (
      <div className="fixed inset-0 z-10 bg-[#f5f8fc] flex items-center justify-center p-6">
        <div className="rounded-2xl border border-[#0e131f]/10 bg-white/85 px-6 py-4 text-center shadow-sm">
          <p className="font-mono text-xs uppercase tracking-widest text-[#f97316] font-bold">
            WebGL Studio
          </p>
          <p className="text-sm text-[#0e131f] mt-1">
            {contextLost ? 'Restoring 3D viewport context…' : 'Initializing engineering viewport…'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-auto">
      <ErrorBoundary
        fallback={
          <div className="w-full h-full bg-[#f5f8fc] flex items-center justify-center p-6">
            <p className="text-sm font-medium text-[#0e131f]">
              3D Studio unavailable on this browser.
            </p>
          </div>
        }
      >
        <Canvas
          shadows="soft"
          dpr={[1, 1.5]}
          style={{ touchAction: orbitEnabled ? 'none' : 'pan-y' }}
          camera={{ position: [3.45, 1.18, -2.95], fov: 35, near: 0.1, far: 50 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.02,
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
            dom.addEventListener('webglcontextrestored', () => setContextLost(false), false);
          }}
        >
          <ShowcaseLighting />

          <ErrorBoundary
            fallback={<ModelWireframeFallback />}
            onError={() => setModelFailed(true)}
          >
            <Suspense fallback={<ModelWireframeFallback />}>
              <ShowcaseModel
                rigRef={rigRef}
                registryRef={registryRef}
                partsCount={partsCount}
                onPartsLoaded={onPartsLoaded}
                onHoverPart={onHoverPart}
                onSelectPart={onSelectPart}
              />
            </Suspense>
          </ErrorBoundary>

          <ShowcaseCameraRig
            rigRef={rigRef}
            registryRef={registryRef}
            controlsRef={controlsRef}
            orbitEnabled={orbitEnabled}
            isolatedPartId={isolatedPartId}
            activeChapterIndex={activeChapterIndex}
            isMobile={isMobile}
            userOrbitingRef={userOrbitingRef}
          />

          {orbitEnabled && (
            <OrbitControls
              ref={controlsRef}
              makeDefault
              enableDamping
              dampingFactor={0.08}
              minDistance={0.35}
              maxDistance={6.5}
              maxPolarAngle={Math.PI * 0.495}
              onStart={() => {
                userOrbitingRef.current = true;
              }}
            />
          )}
        </Canvas>
      </ErrorBoundary>

      {modelFailed && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 rounded-full border border-[#f97316]/30 bg-white/90 backdrop-blur-md px-4 py-1.5 text-xs font-mono text-[#0e131f] shadow-sm pointer-events-none">
          CAD asset <span className="text-[#f97316] font-semibold">/lowpoly_scrambler.glb</span> pending export
        </div>
      )}

      {hoverInfo && (
        <div
          className="fixed z-40 pointer-events-none max-w-xs rounded-xl border border-[#0e131f]/12 bg-white/92 backdrop-blur-md px-3.5 py-2.5 shadow-lg transition-transform duration-75"
          style={{
            left: Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 270 : hoverInfo.x + 14,
              hoverInfo.x + 14
            ),
            top: Math.max(72, hoverInfo.y - 18),
          }}
        >
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#f97316]" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#f97316]">
              {SUBSYSTEM_META[hoverInfo.part.subsystem].shortLabel}
            </span>
          </div>
          <p className="text-xs font-bold text-[#0e131f] mt-0.5 leading-snug">
            {hoverInfo.part.title}
          </p>
          <p className="text-[11px] text-[#0e131f]/70 mt-0.5 leading-snug">
            {hoverInfo.part.spec}
          </p>
        </div>
      )}
    </div>
  );
}

export default memo(ShowcaseCanvas);
