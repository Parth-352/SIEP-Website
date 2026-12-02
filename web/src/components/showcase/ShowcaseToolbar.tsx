"use client";

import React from 'react';

interface ShowcaseToolbarProps {
  explodePercent: number;
  xrayEnabled: boolean;
  spinEnabled: boolean;
  orbitEnabled: boolean;
  partsOpen: boolean;
  partsCount: number;
  reducedMotion: boolean;
  onToggleExplode: () => void;
  onChangeExplode: (percent: number) => void;
  onToggleXray: () => void;
  onToggleSpin: () => void;
  onToggleOrbit: () => void;
  onToggleParts: () => void;
}

export default function ShowcaseToolbar({
  explodePercent,
  xrayEnabled,
  spinEnabled,
  orbitEnabled,
  partsOpen,
  partsCount,
  reducedMotion,
  onToggleExplode,
  onChangeExplode,
  onToggleXray,
  onToggleSpin,
  onToggleOrbit,
  onToggleParts,
}: ShowcaseToolbarProps) {
  const explodeActive = explodePercent > 0;

  const pillClass = (active: boolean) =>
    `px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-wider transition-all cursor-pointer border inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
      active
        ? 'bg-[#f97316] text-white border-[#f97316] shadow-xs'
        : 'bg-white/75 text-[#0e131f] border-[#0e131f]/12 hover:border-[#f97316]/60 hover:text-[#f97316]'
    }`;

  return (
    <aside
      aria-label="Studio Viewport Controls"
      className="fixed top-[4.5rem] left-3 right-3 sm:left-auto sm:right-5 z-30 flex flex-col items-end gap-2 pointer-events-none"
    >
      <div className="pointer-events-auto max-w-full flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 rounded-2xl border border-[#0e131f]/10 bg-white/84 backdrop-blur-md p-1.5 shadow-sm">
        <button
          type="button"
          onClick={onToggleExplode}
          aria-pressed={explodeActive}
          className={pillClass(explodeActive)}
          title="Toggle Exploded View"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          <span>Explode</span>
          <span className="opacity-85 tabular-nums">{Math.round(explodePercent)}%</span>
        </button>

        <button
          type="button"
          onClick={onToggleXray}
          aria-pressed={xrayEnabled}
          className={pillClass(xrayEnabled)}
          title="Ghost outer shells to inspect internal assembly"
        >
          <span>X-Ray</span>
        </button>

        <button
          type="button"
          onClick={onToggleSpin}
          aria-pressed={spinEnabled}
          disabled={reducedMotion}
          className={`${pillClass(spinEnabled && !reducedMotion)} ${
            reducedMotion ? 'opacity-45 cursor-not-allowed' : ''
          }`}
          title={reducedMotion ? 'Disabled by reduced motion preference' : 'Toggle turntable spin'}
        >
          <span>Spin</span>
        </button>

        <button
          type="button"
          onClick={onToggleOrbit}
          aria-pressed={orbitEnabled}
          className={pillClass(orbitEnabled)}
          title="360° Free Camera Orbit"
        >
          <span>Orbit</span>
        </button>

        <button
          type="button"
          onClick={onToggleParts}
          aria-pressed={partsOpen}
          className={pillClass(partsOpen)}
          title="Open Part Explorer Drawer"
        >
          <span>Parts</span>
          {partsCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                partsOpen ? 'bg-white/25 text-white' : 'bg-[#0e131f]/8 text-[#0e131f]'
              }`}
            >
              {partsCount}
            </span>
          )}
        </button>
      </div>

      {/* Explode Percentage Slider Bar */}
      <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 rounded-xl border border-[#0e131f]/10 bg-white/84 backdrop-blur-md px-3 py-1.5 shadow-xs">
        <label
          htmlFor="explode-range"
          className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0e131f]/75 whitespace-nowrap"
        >
          Disassembly
        </label>
        <input
          id="explode-range"
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(explodePercent)}
          onChange={(e) => onChangeExplode(Number(e.target.value))}
          className="w-28 sm:w-36 accent-[#f97316] cursor-pointer h-1.5"
        />
        <span className="font-mono text-[11px] font-bold text-[#f97316] w-9 text-right tabular-nums">
          {Math.round(explodePercent)}%
        </span>
      </div>
    </aside>
  );
}
