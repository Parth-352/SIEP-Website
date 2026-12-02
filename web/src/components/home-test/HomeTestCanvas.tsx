"use client";

import React, { Suspense, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import ErrorBoundary from '@/components/ErrorBoundary';
import ExplodedMotoModel, { ScrollRigState } from './ExplodedMotoModel';
import BikeCameraRig from './BikeCameraRig';
import { SubsystemId } from './bikeChapters';

interface HomeTestCanvasProps {
  rigRef: React.MutableRefObject<ScrollRigState>;
  theme: 'light' | 'dark';
  freeOrbit: boolean;
  onHoverPart: (subsystem: SubsystemId | null, partName: string | null) => void;
  onSelectSubsystem: (subsystem: SubsystemId) => void;
}

function checkWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')
    );
  } catch {
    return false;
  }
}

export default function HomeTestCanvas({
  rigRef,
  theme,
  freeOrbit,
  onHoverPart,
  onSelectSubsystem,
}: HomeTestCanvasProps) {
  const [supported] = useState<boolean>(() => checkWebGL());
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const updateSize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  if (!supported) {
    return (
      <div className="fixed inset-0 z-10 flex items-center justify-center p-6 pointer-events-none">
        <div className="max-w-sm rounded-2xl border border-jet-black/15 bg-white/90 p-6 text-center shadow-lg">
          <p className="font-mono text-xs uppercase tracking-widest text-orange font-bold mb-2">
            WebGL Unavailable
          </p>
          <p className="text-sm text-grey">
            Hardware 3D acceleration is disabled in this browser context.
          </p>
        </div>
      </div>
    );
  }

  const isDark = theme === 'dark';

  return (
    <div
      className={`fixed inset-0 z-10 ${
        freeOrbit ? 'pointer-events-auto' : 'pointer-events-none md:pointer-events-auto'
      }`}
    >
      <ErrorBoundary
        fallback={
          <div className="w-full h-full flex items-center justify-center">
            <span className="font-mono text-xs uppercase tracking-widest text-orange">
              3D Scene Recovery Mode
            </span>
          </div>
        }
      >
        <Canvas
          camera={{ position: [2.45, 0.58, -2.35], fov: 35 }}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: isDark ? 1.15 : 1.08,
            outputColorSpace: THREE.SRGBColorSpace,
            powerPreference: 'high-performance',
          }}
          dpr={isMobile ? [1, 1.35] : [1, 1.75]}
          shadows
        >
          <Suspense fallback={null}>
            <Environment preset="studio" />

            {/* Strictly Zero-Blue Warm/Neutral Studio Lighting */}
            <ambientLight intensity={isDark ? 0.38 : 0.52} color="#FAF8F5" />
            <directionalLight
              position={[3.5, 4.5, -3.0]}
              intensity={isDark ? 2.0 : 1.8}
              color="#FFF9F0"
              castShadow
              shadow-mapSize-width={isMobile ? 1024 : 2048}
              shadow-mapSize-height={isMobile ? 1024 : 2048}
            />
            <directionalLight
              position={[-3.0, 2.2, 2.5]}
              intensity={0.75}
              color="#F2EFEA"
            />
            <spotLight
              position={[1.8, 1.6, 2.4]}
              intensity={isDark ? 3.2 : 2.1}
              color="#FFB347"
              angle={0.42}
              penumbra={0.9}
              distance={11}
              decay={2}
            />
            <pointLight
              position={[0, -1.0, 0]}
              intensity={0.45}
              color="#F5F3EE"
              distance={5}
              decay={2}
            />

            {/* Subtle Neutral Studio Datum Ring on Floor */}
            <mesh position={[0, -0.562, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.38, 1.4, 96]} />
              <meshBasicMaterial
                color={isDark ? '#FFB347' : '#2B303A'}
                transparent
                opacity={isDark ? 0.35 : 0.14}
              />
            </mesh>

            <ExplodedMotoModel
              rigRef={rigRef}
              onHoverPart={onHoverPart}
              onSelectSubsystem={onSelectSubsystem}
            />

            <BikeCameraRig
              rigRef={rigRef}
              freeOrbit={freeOrbit}
              isMobile={isMobile}
            />

            <ContactShadows
              position={[0, -0.56, 0]}
              opacity={isDark ? 0.65 : 0.38}
              scale={7.5}
              blur={2.1}
              far={3.5}
              color="#1A1C20"
            />

            {freeOrbit && (
              <OrbitControls
                enablePan={false}
                enableDamping
                dampingFactor={0.08}
                minDistance={1.1}
                maxDistance={5.5}
                maxPolarAngle={Math.PI / 2 + 0.12}
              />
            )}
          </Suspense>
        </Canvas>
      </ErrorBoundary>
    </div>
  );
}
