"use client";

import React, { useState } from 'react';
import { BIKE_CHAPTERS, SubsystemId } from './bikeChapters';

interface BikeLabHudProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  freeOrbit: boolean;
  onToggleFreeOrbit: () => void;
  explodeManual: number | null;
  onChangeExplodeManual: (val: number | null) => void;
  activeIndex: number;
  onJumpToChapter: (index: number) => void;
  hoveredPart: { subsystem: SubsystemId | null; partName: string | null };
}

export default function BikeLabHud({
  theme,
  onToggleTheme,
  freeOrbit,
  onToggleFreeOrbit,
  explodeManual,
  onChangeExplodeManual,
  activeIndex,
  onJumpToChapter,
  hoveredPart,
}: BikeLabHudProps) {
  const [collapsed, setCollapsed] = useState(true);
  const isDark = theme === 'dark';

  const panelClass = isDark
    ? 'bg-neutral-900/92 border-white/15 text-neutral-100'
    : 'bg-white/92 border-jet-black/15 text-jet-black';

  return (
    <aside
      aria-label="Bike Lab Testing Controls"
      className={`fixed top-16 right-4 z-50 pointer-events-auto rounded-2xl border backdrop-blur-xl shadow-lg transition-all duration-300 w-72 max-w-[calc(100vw-2rem)] font-sans ${panelClass}`}
    >
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 border-b border-current/10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-orange" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] font-bold">
            Bike Lab // Test Bench
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-current/15 hover:border-orange hover:text-orange cursor-pointer transition-colors"
        >
          {collapsed ? 'Open' : 'Hide'}
        </button>
      </div>

      {!collapsed && (
        <div className="p-3.5 space-y-3 text-xs">
          {/* Hovered 3D Part Inspector */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-current/[0.04] font-mono text-[10px]">
            <span className="opacity-60 uppercase">Mesh:</span>
            <span className="truncate font-semibold text-orange">
              {hoveredPart.partName || 'Hover or click any bike part'}
            </span>
          </div>

          {/* Toggles Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              className="px-2.5 py-1.5 rounded-lg border border-current/15 hover:border-orange text-[11px] font-mono uppercase tracking-wider cursor-pointer transition-colors"
            >
              BG: {isDark ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              onClick={onToggleFreeOrbit}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono uppercase tracking-wider cursor-pointer transition-colors ${
                freeOrbit
                  ? 'bg-orange text-jet-black border-orange font-bold'
                  : 'border-current/15 hover:border-orange'
              }`}
            >
              {freeOrbit ? 'Orbit: Free' : 'Cam: Scroll'}
            </button>
          </div>

          {/* Explode Scrubber */}
          <div className="space-y-1">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
              <span className="opacity-70">Explode Override</span>
              <div className="flex items-center gap-2">
                <span className="text-orange font-bold">
                  {explodeManual === null
                    ? 'AUTO'
                    : `${Math.round(explodeManual * 100)}%`}
                </span>
                {explodeManual !== null && (
                  <button
                    type="button"
                    onClick={() => onChangeExplodeManual(null)}
                    className="underline opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={explodeManual === null ? 50 : Math.round(explodeManual * 100)}
              onChange={(e) => onChangeExplodeManual(Number(e.target.value) / 100)}
              aria-label="Manual explosion percentage"
              className="w-full accent-[#FFB347] cursor-pointer"
            />
          </div>

          {/* Quick Chapter Jumps */}
          <div className="flex flex-wrap gap-1.5">
            {BIKE_CHAPTERS.map((ch, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onJumpToChapter(idx)}
                  title={`${ch.number} ${ch.title}`}
                  className={`px-2 py-1 rounded-md font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange text-jet-black'
                      : 'border border-current/15 hover:border-orange opacity-80 hover:opacity-100'
                  }`}
                >
                  {ch.number}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
