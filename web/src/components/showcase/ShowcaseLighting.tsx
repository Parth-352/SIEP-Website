"use client";

import React from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';

export default function ShowcaseLighting() {
  return (
    <group name="showcase-studio-lighting">
      <color attach="background" args={['#f5f8fc']} />
      <fogExp2 attach="fog" args={['#f5f8fc', 0.022]} />

      <ambientLight intensity={0.55} color="#ffffff" />

      {/* Key Softbox Directional Light */}
      <directionalLight
        position={[3.6, 4.6, -2.8]}
        intensity={2.4}
        color="#fffbf4"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-radius={2.5}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={2.5}
        shadow-camera-bottom={-2.5}
        shadow-bias={-0.0004}
      />

      {/* Crisp Rim Light */}
      <directionalLight position={[-3.0, 2.8, 3.0]} intensity={1.9} color="#eef5ff" />

      {/* Low Bounce Fill */}
      <directionalLight position={[-2.8, 1.3, -2.2]} intensity={0.9} color="#ffffff" />

      {/* Procedural Studio Lightformers (Zero External CDN HDRI Requests) */}
      <Environment resolution={256} frames={1} environmentIntensity={0.72}>
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#ffffff"
          scale={[7, 2.6, 1]}
          position={[0, 4.8, -1.2]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#f8fbff"
          scale={[5.5, 2.0, 1]}
          position={[4.6, 2.3, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#fff7ed"
          scale={[5.5, 1.8, 1]}
          position={[-4.6, 1.9, 2.0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#f97316"
          scale={[2.2, 2.2, 1]}
          position={[0, 3.2, 4.2]}
          rotation={[0, Math.PI, 0]}
        />
      </Environment>

      {/* Clean Studio Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
        <circleGeometry args={[32, 64]} />
        <meshStandardMaterial color="#edf2f8" roughness={0.9} metalness={0.03} />
      </mesh>

      {/* Precision CAD Datum Rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
        <ringGeometry args={[1.38, 1.4, 96]} />
        <meshBasicMaterial color="#0e131f" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
        <ringGeometry args={[0.7, 0.71, 72]} />
        <meshBasicMaterial color="#f97316" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      <ContactShadows
        frames={1}
        position={[0, -0.001, 0]}
        opacity={0.34}
        scale={6.4}
        blur={2.1}
        far={2.2}
        resolution={256}
        color="#0e131f"
      />
    </group>
  );
}
