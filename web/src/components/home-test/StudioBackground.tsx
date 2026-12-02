"use client";

import React from 'react';

interface StudioBackgroundProps {
  theme: 'light' | 'dark';
  activeNumber: string;
  activeTitle: string;
}

export default function StudioBackground({
  theme,
  activeNumber,
  activeTitle,
}: StudioBackgroundProps) {
  const isDark = theme === 'dark';

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-0 pointer-events-none transition-colors duration-500 ${
        isDark ? 'studio-grid-dark' : 'studio-grid-light'
      }`}
    >
      {/* Warm Radial Studio Vignette (Zero-Blue) */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 58% 48%, rgba(255, 179, 71, 0.11) 0%, rgba(25, 27, 31, 0.25) 45%, rgba(16, 18, 21, 0.85) 100%)'
            : 'radial-gradient(circle at 58% 48%, rgba(255, 255, 255, 0.85) 0%, rgba(247, 246, 243, 0.45) 55%, rgba(226, 223, 216, 0.65) 100%)',
        }}
      />

      {/* Architectural Horizon Rule */}
      <div
        className={`absolute left-0 right-0 top-[62%] h-px ${
          isDark ? 'bg-white/10' : 'bg-jet-black/10'
        }`}
      />

      {/* CAD Corner Datum Reticle */}
      <div className="hidden md:flex fixed top-20 left-8 items-center gap-3 font-mono text-[10px] tracking-[0.22em] uppercase select-none">
        <span className="inline-block w-2 h-2 rounded-full bg-orange" />
        <span className={isDark ? 'text-white/50' : 'text-jet-black/55'}>
          CAD TWIN // RB-SIEP-7.0
        </span>
        <span className={isDark ? 'text-white/25' : 'text-jet-black/25'}>|</span>
        <span className="text-orange font-semibold">
          {activeNumber} · {activeTitle}
        </span>
      </div>
    </div>
  );
}
