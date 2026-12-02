"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import StudioBackground from '@/components/home-test/StudioBackground';
import {
  HotspotSpec,
  SCRAMBLER_CHAPTERS,
  ScramblerSubsystemId,
  WORLD_BIBLE,
} from './scramblerChapters';
import { createScrollConductor } from './useScrollConductor';
import { WorldRigRefState } from './ScramblerTwinModel';
import ScramblerWorldCanvas from './ScramblerWorldCanvas';
import ScramblerStoryOverlay from './ScramblerStoryOverlay';

export default function ScramblerHomeExperience() {
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const conductorRef = useRef<ReturnType<typeof createScrollConductor> | null>(null);

  const rigRef = useRef<WorldRigRefState>({
    exact: 0,
    smooth: 0,
    activeIndex: 0,
    hoveredSubsystem: null,
    hoveredPart: null,
    selectedHotspotSubsystem: null,
    selectedHotspotId: null,
    reducedMotion: false,
  });

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [freeOrbit, setFreeOrbit] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeHotspot, setActiveHotspot] = useState<HotspotSpec | null>(null);
  const hoveredLabelRef = useRef<HTMLSpanElement | null>(null);

  const registerSectionRef = useCallback((index: number, el: HTMLElement | null) => {
    sectionRefs.current[index] = el;
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    rigRef.current.reducedMotion = mq.matches;

    const els = sectionRefs.current.filter((e): e is HTMLElement => e !== null);
    if (!els.length) return;

    const conductor = createScrollConductor({
      sections: els,
      damping: WORLD_BIBLE.damping,
      reducedMotion: mq.matches,
      onUpdate: (st) => {
        rigRef.current.exact = st.exact;
        rigRef.current.smooth = st.smooth;
      },
      onChapterChange: (idx) => {
        rigRef.current.activeIndex = idx;
        rigRef.current.selectedHotspotSubsystem = null;
        rigRef.current.selectedHotspotId = null;
        setActiveIndex(idx);
        setActiveHotspot(null);
      },
    });
    conductorRef.current = conductor;
    conductor.start();

    const onMqChange = (ev: MediaQueryListEvent) => {
      rigRef.current.reducedMotion = ev.matches;
      conductor.setReducedMotion(ev.matches);
    };
    mq.addEventListener('change', onMqChange);

    return () => {
      mq.removeEventListener('change', onMqChange);
      conductor.destroy();
      conductorRef.current = null;
    };
  }, []);

  const handleJumpToChapter = useCallback((idx: number) => {
    setFreeOrbit(false);
    conductorRef.current?.jumpTo(idx);
  }, []);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (ev.key >= '1' && ev.key <= String(SCRAMBLER_CHAPTERS.length)) {
        ev.preventDefault();
        handleJumpToChapter(Number(ev.key) - 1);
      } else if (ev.key === 'PageDown' || (ev.key === 'j' && !freeOrbit)) {
        ev.preventDefault();
        handleJumpToChapter(Math.min(SCRAMBLER_CHAPTERS.length - 1, rigRef.current.activeIndex + 1));
      } else if (ev.key === 'PageUp' || (ev.key === 'k' && !freeOrbit)) {
        ev.preventDefault();
        handleJumpToChapter(Math.max(0, rigRef.current.activeIndex - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [freeOrbit, handleJumpToChapter]);

  const handleHoverPart = useCallback(
    (subsystem: ScramblerSubsystemId | null, partName: string | null) => {
      rigRef.current.hoveredSubsystem = subsystem;
      rigRef.current.hoveredPart = partName;
      const el = hoveredLabelRef.current;
      if (el) {
        if (partName) {
          el.textContent = partName.replace(/_/g, ' ');
          el.classList.remove('hidden');
          el.classList.add('sm:inline-block');
        } else {
          el.textContent = '';
          el.classList.add('hidden');
          el.classList.remove('sm:inline-block');
        }
      }
    },
    []
  );

  const handleSelectSubsystem = useCallback(
    (subsystem: ScramblerSubsystemId) => {
      if (subsystem === 'exterior') {
        handleJumpToChapter(1);
        return;
      }
      if (subsystem === 'suspension') {
        handleJumpToChapter(5);
        return;
      }
      const targetIdx = SCRAMBLER_CHAPTERS.findIndex((c) => c.subsystem === subsystem);
      if (targetIdx >= 0) {
        handleJumpToChapter(targetIdx);
      }
    },
    [handleJumpToChapter]
  );

  const handleSelectHotspot = useCallback((hs: HotspotSpec | null) => {
    setActiveHotspot(hs);
    rigRef.current.selectedHotspotSubsystem = hs ? hs.subsystem : null;
    rigRef.current.selectedHotspotId = hs ? hs.id : null;
  }, []);

  const activeChapter = SCRAMBLER_CHAPTERS[activeIndex] ?? SCRAMBLER_CHAPTERS[0];
  const isDark = theme === 'dark';

  return (
    <main className={`relative w-full min-h-screen overflow-x-clip ${isDark ? 'bg-[#181a1e]' : 'bg-[#f1efe9]'}`}>
      <StudioBackground
        theme={theme}
        activeNumber={activeChapter.number}
        activeTitle={activeChapter.title}
      />

      <ScramblerWorldCanvas
        rigRef={rigRef}
        isDark={isDark}
        freeOrbit={freeOrbit}
        onHoverPart={handleHoverPart}
        onSelectSubsystem={handleSelectSubsystem}
      />

      <ScramblerStoryOverlay
        activeIndex={activeIndex}
        activeHotspot={activeHotspot}
        hoveredLabelRef={hoveredLabelRef}
        isDark={isDark}
        freeOrbit={freeOrbit}
        onJumpToChapter={handleJumpToChapter}
        onSelectHotspot={handleSelectHotspot}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onToggleFreeOrbit={() => setFreeOrbit((prev) => !prev)}
        registerSectionRef={registerSectionRef}
      />
    </main>
  );
}
