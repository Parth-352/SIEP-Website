"use client";

import React from 'react';
import { PartMetadata, SUBSYSTEM_META } from './showcaseTypes';

interface ShowcasePartInspectorProps {
  part: PartMetadata | null;
  partsOpen: boolean;
  onResetView: () => void;
}

export default function ShowcasePartInspector({
  part,
  partsOpen,
  onResetView,
}: ShowcasePartInspectorProps) {
  if (!part) return null;

  const subMeta = SUBSYSTEM_META[part.subsystem];
  const [ex, ey, ez] = part.explode_vec;
  const explodeDistMm = Math.round(Math.hypot(ex, ey, ez) * 1000);

  return (
    <aside
      aria-label="Isolated Part Inspector"
      className={`fixed bottom-16 z-30 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[#0e131f]/12 bg-white/92 backdrop-blur-lg p-4 shadow-xl pointer-events-auto transition-all ${
        partsOpen ? 'left-3 sm:left-[21.75rem]' : 'left-3 sm:left-5'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-[#f97316]" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f97316]">
              {subMeta.code} · {subMeta.label}
            </span>
          </div>
          <h3 className="text-base font-black tracking-tight text-[#0e131f] mt-1 leading-tight">
            {part.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onResetView}
          className="shrink-0 rounded-xl bg-[#0e131f] hover:bg-[#f97316] text-white px-3 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
        >
          Reset View
        </button>
      </div>

      <p className="text-xs text-[#0e131f]/80 mt-2 leading-relaxed">{part.spec}</p>

      <div className="mt-3 pt-2.5 border-t border-[#0e131f]/10 flex items-center justify-between text-[10px] font-mono text-[#0e131f]/60">
        <span className="truncate max-w-[60%]" title={part.part_id}>
          ID: {part.part_id}
        </span>
        <span className="tabular-nums">TRAVEL: {explodeDistMm} mm</span>
      </div>
    </aside>
  );
}
