"use client";

import React, { useMemo, useState } from 'react';
import {
  PartMetadata,
  SUBSYSTEM_META,
  SUBSYSTEM_ORDER,
  SubsystemId,
} from './showcaseTypes';

interface ShowcasePartTreeProps {
  open: boolean;
  parts: PartMetadata[];
  isolatedPartId: string | null;
  onSelectPart: (part: PartMetadata) => void;
  onClose: () => void;
}

export default function ShowcasePartTree({
  open,
  parts,
  isolatedPartId,
  onSelectPart,
  onClose,
}: ShowcasePartTreeProps) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Partial<Record<SubsystemId, boolean>>>({});

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<SubsystemId, PartMetadata[]>();
    SUBSYSTEM_ORDER.forEach((sub) => map.set(sub, []));

    for (const part of parts) {
      if (q) {
        const meta = SUBSYSTEM_META[part.subsystem];
        const match =
          part.title.toLowerCase().includes(q) ||
          part.part_id.toLowerCase().includes(q) ||
          part.spec.toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q);
        if (!match) continue;
      }
      map.get(part.subsystem)?.push(part);
    }
    return map;
  }, [parts, query]);

  const totalMatches = useMemo(() => {
    let sum = 0;
    grouped.forEach((list) => {
      sum += list.length;
    });
    return sum;
  }, [grouped]);

  if (!open) return null;

  const toggleGroup = (sub: SubsystemId) => {
    setCollapsed((prev) => ({ ...prev, [sub]: !prev[sub] }));
  };

  return (
    <aside
      aria-label="Part Explorer Drawer"
      className="fixed top-[4.5rem] left-3 sm:left-5 bottom-16 z-30 w-80 max-w-[calc(100vw-1.5rem)] flex flex-col rounded-2xl border border-[#0e131f]/12 bg-white/90 backdrop-blur-lg shadow-xl overflow-hidden pointer-events-auto"
    >
      <div className="px-4 py-3 border-b border-[#0e131f]/10 flex items-center justify-between">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#f97316]">
            BOM · {totalMatches} Parts
          </p>
          <h2 className="text-sm font-black uppercase tracking-tight text-[#0e131f]">
            Part Explorer
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-7 w-7 rounded-lg border border-[#0e131f]/12 text-[#0e131f]/70 hover:text-[#f97316] hover:border-[#f97316]/50 text-xs font-bold cursor-pointer flex items-center justify-center"
          aria-label="Close Part Explorer"
        >
          ✕
        </button>
      </div>

      <div className="p-3 border-b border-[#0e131f]/8">
        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search part, ID, or spec…"
            className="w-full rounded-xl border border-[#0e131f]/15 bg-[#f5f8fc] px-3 py-1.5 pr-8 text-xs text-[#0e131f] placeholder:text-[#0e131f]/45 focus:outline-none focus:border-[#f97316]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[#0e131f]/50 hover:text-[#f97316] cursor-pointer"
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5">
        {parts.length === 0 ? (
          <p className="text-xs text-[#0e131f]/60 text-center py-8 font-mono">
            Loading 3D assembly nodes…
          </p>
        ) : totalMatches === 0 ? (
          <p className="text-xs text-[#0e131f]/60 text-center py-8 font-mono">
            No parts matching &ldquo;{query}&rdquo;
          </p>
        ) : (
          SUBSYSTEM_ORDER.map((sub) => {
            const list = grouped.get(sub) ?? [];
            if (list.length === 0) return null;
            const meta = SUBSYSTEM_META[sub];
            const isExpanded = query.trim().length > 0 || !collapsed[sub];

            return (
              <div
                key={sub}
                className="rounded-xl border border-[#0e131f]/8 bg-[#f5f8fc]/70 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(sub)}
                  className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-white/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[10px] font-bold text-[#f97316]">
                      {meta.code}
                    </span>
                    <span className="text-xs font-bold text-[#0e131f] truncate">
                      {meta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0e131f]/8 text-[#0e131f]/75 tabular-nums">
                      {list.length}
                    </span>
                    <span className="text-[10px] text-[#0e131f]/50">
                      {isExpanded ? '▾' : '▸'}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-1.5 pb-1.5 space-y-0.5">
                    {list.map((part) => {
                      const active = isolatedPartId === part.part_id;
                      return (
                        <button
                          key={part.part_id}
                          type="button"
                          onClick={() => onSelectPart(part)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-[#f97316] text-white font-semibold shadow-xs'
                              : 'text-[#0e131f]/85 hover:bg-white hover:text-[#f97316]'
                          }`}
                        >
                          <span className="truncate">{part.title}</span>
                          <span
                            className={`font-mono text-[9px] shrink-0 ${
                              active ? 'text-white/85' : 'text-[#0e131f]/40'
                            }`}
                          >
                            FOCUS
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
