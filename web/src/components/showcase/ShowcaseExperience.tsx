"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SHOWCASE_CHAPTERS } from './showcaseChapters';
import { HoverInfo, PartMetadata, ShowcaseRigState } from './showcaseTypes';
import { useShowcaseScroll } from './useShowcaseScroll';
import ShowcaseCanvas from './ShowcaseCanvas';
import ShowcaseToolbar from './ShowcaseToolbar';
import ShowcasePartTree from './ShowcasePartTree';
import ShowcasePartInspector from './ShowcasePartInspector';
import ShowcaseChaptersOverlay from './ShowcaseChaptersOverlay';

export default function ShowcaseExperience({
  showStudioControls = false,
}: {
  showStudioControls?: boolean;
}) {
  const rigRef = useRef<ShowcaseRigState>({
    scrollProgress: 0,
    activeChapterIndex: 0,
    explodeAmount: 0,
    targetExplode: 0,
    xrayEnabled: false,
    spinEnabled: false,
    orbitEnabled: false,
    hoveredPartId: null,
    isolatedPartId: null,
    reducedMotion: false,
    turntableAngle: 0,
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [explodePercent, setExplodePercent] = useState(0);
  const lastNonZeroExplodeRef = useRef(65);
  const [xrayEnabled, setXrayEnabled] = useState(false);
  const [spinEnabled, setSpinEnabled] = useState(false);
  const [orbitEnabled, setOrbitEnabled] = useState(false);
  const [partsOpen, setPartsOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const [parts, setParts] = useState<PartMetadata[]>([]);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [isolatedPart, setIsolatedPart] = useState<PartMetadata | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = (matches: boolean) => {
      setReducedMotion(matches);
      rigRef.current.reducedMotion = matches;
      if (matches) {
        setSpinEnabled(false);
        rigRef.current.spinEnabled = false;
      }
    };
    sync(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => sync(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleSmoothProgress = useCallback((smooth: number) => {
    rigRef.current.scrollProgress = smooth;
  }, []);

  const handleChapterChange = useCallback((idx: number) => {
    rigRef.current.activeChapterIndex = idx;
    setActiveIndex(idx);
  }, []);

  const { trackRef, registerSection, jumpToChapter } = useShowcaseScroll({
    reducedMotion,
    onSmoothProgress: handleSmoothProgress,
    onChapterChange: handleChapterChange,
  });

  const handleChangeExplode = useCallback((percent: number) => {
    const clamped = Math.max(0, Math.min(100, percent));
    if (clamped > 0) lastNonZeroExplodeRef.current = clamped;
    setExplodePercent(clamped);
    rigRef.current.targetExplode = clamped / 100;
  }, []);

  const handleToggleExplode = useCallback(() => {
    if (explodePercent > 0) {
      handleChangeExplode(0);
    } else {
      handleChangeExplode(lastNonZeroExplodeRef.current || 65);
    }
  }, [explodePercent, handleChangeExplode]);

  const handleToggleXray = useCallback(() => {
    setXrayEnabled((prev) => {
      const next = !prev;
      rigRef.current.xrayEnabled = next;
      return next;
    });
  }, []);

  const handleToggleSpin = useCallback(() => {
    if (reducedMotion) return;
    setSpinEnabled((prev) => {
      const next = !prev;
      rigRef.current.spinEnabled = next;
      return next;
    });
  }, [reducedMotion]);

  const handleToggleOrbit = useCallback(() => {
    setOrbitEnabled((prev) => {
      const next = !prev;
      rigRef.current.orbitEnabled = next;
      return next;
    });
  }, []);

  const handleHoverPart = useCallback((info: HoverInfo | null) => {
    rigRef.current.hoveredPartId = info ? info.part.part_id : null;
    setHoverInfo(info);
  }, []);

  const handleSelectPart = useCallback((part: PartMetadata) => {
    rigRef.current.isolatedPartId = part.part_id;
    setIsolatedPart(part);
  }, []);

  const handleResetView = useCallback(() => {
    rigRef.current.isolatedPartId = null;
    setIsolatedPart(null);
  }, []);

  const handleJumpChapter = useCallback(
    (idx: number) => {
      rigRef.current.isolatedPartId = null;
      rigRef.current.orbitEnabled = false;
      setIsolatedPart(null);
      setOrbitEnabled(false);
      jumpToChapter(idx);
    },
    [jumpToChapter]
  );

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (ev.key === 'Escape') {
          (ev.target as HTMLElement).blur();
        }
        return;
      }

      if (ev.key >= '1' && ev.key <= String(SHOWCASE_CHAPTERS.length)) {
        ev.preventDefault();
        handleJumpChapter(Number(ev.key) - 1);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        if (rigRef.current.isolatedPartId) {
          handleResetView();
        } else if (partsOpen) {
          setPartsOpen(false);
        } else if (rigRef.current.orbitEnabled) {
          rigRef.current.orbitEnabled = false;
          setOrbitEnabled(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleJumpChapter, handleResetView, partsOpen]);

  return (
    <main className="relative w-full min-h-screen bg-[#f5f8fc] text-[#0e131f] overflow-x-clip">
      {/* Top-left studio badge (clears fixed Navigation bar) */}
      {!partsOpen && (
        <div className="fixed top-[4.5rem] left-3 sm:left-5 z-20 hidden md:flex items-center gap-2 rounded-full border border-[#0e131f]/10 bg-white/80 backdrop-blur-md px-3.5 py-1.5 shadow-2xs pointer-events-none">
          <span className="h-2 w-2 rounded-full bg-[#f97316]" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#0e131f]">
            SIEP 7.0 · CAD Studio
          </span>
        </div>
      )}

      <ShowcaseCanvas
        rigRef={rigRef}
        orbitEnabled={orbitEnabled}
        isolatedPartId={isolatedPart?.part_id ?? null}
        activeChapterIndex={activeIndex}
        partsCount={parts.length}
        hoverInfo={hoverInfo}
        onPartsLoaded={setParts}
        onHoverPart={handleHoverPart}
        onSelectPart={handleSelectPart}
      />

      {showStudioControls && (
        <>
          <ShowcaseToolbar
            explodePercent={explodePercent}
            xrayEnabled={xrayEnabled}
            spinEnabled={spinEnabled}
            orbitEnabled={orbitEnabled}
            partsOpen={partsOpen}
            partsCount={parts.length}
            reducedMotion={reducedMotion}
            onToggleExplode={handleToggleExplode}
            onChangeExplode={handleChangeExplode}
            onToggleXray={handleToggleXray}
            onToggleSpin={handleToggleSpin}
            onToggleOrbit={handleToggleOrbit}
            onToggleParts={() => setPartsOpen((prev) => !prev)}
          />

          <ShowcasePartTree
            open={partsOpen}
            parts={parts}
            isolatedPartId={isolatedPart?.part_id ?? null}
            onSelectPart={handleSelectPart}
            onClose={() => setPartsOpen(false)}
          />
        </>
      )}

      <ShowcasePartInspector
        part={isolatedPart}
        partsOpen={showStudioControls && partsOpen}
        onResetView={handleResetView}
      />

      <ShowcaseChaptersOverlay
        activeIndex={activeIndex}
        isInspecting={Boolean(isolatedPart) || (showStudioControls && partsOpen)}
        trackRef={trackRef}
        registerSection={registerSection}
        onJumpToChapter={handleJumpChapter}
      />
    </main>
  );
}
