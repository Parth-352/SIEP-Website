"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ReactLenis, useLenis } from 'lenis/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { BIKE_CHAPTERS, SubsystemId } from './bikeChapters';
import { ScrollRigState } from './ExplodedMotoModel';
import StudioBackground from './StudioBackground';
import HomeTestCanvas from './HomeTestCanvas';
import HomeTestChapterCard from './HomeTestChapterCard';
import BikeLabHud from './BikeLabHud';

gsap.registerPlugin(ScrollTrigger, useGSAP);

function LenisGsapBridge({
  lenisRef,
}: {
  lenisRef: React.MutableRefObject<ReturnType<typeof useLenis> | null>;
}) {
  const lenis = useLenis();

  useEffect(() => {
    lenisRef.current = lenis ?? null;
    if (!lenis) return;
    const unsubscribe = lenis.on('scroll', ScrollTrigger.update);
    const update = (time: number) => lenis.raf(time * 1000);

    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(update);
      unsubscribe();
      lenisRef.current = null;
    };
  }, [lenis, lenisRef]);

  return null;
}

export default function HomeTestExperience() {
  const trackRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<ReturnType<typeof useLenis> | null>(null);
  const rigRef = useRef<ScrollRigState>({
    exactProgress: 0,
    smoothProgress: 0,
    explodeManual: null,
    activeChapterIndex: 0,
    hoveredSubsystem: null,
    hoveredPartName: null,
    reducedMotion: false,
  });

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [freeOrbit, setFreeOrbit] = useState(false);
  const [explodeManual, setExplodeManual] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredPart, setHoveredPart] = useState<{
    subsystem: SubsystemId | null;
    partName: string | null;
  }>({ subsystem: null, partName: null });

  // Disable native CSS scroll-behavior: smooth while Lenis owns scrolling
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('lenis-active');
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    rigRef.current.reducedMotion = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      rigRef.current.reducedMotion = e.matches;
    };
    mq.addEventListener('change', onMqChange);
    return () => {
      html.classList.remove('lenis-active');
      mq.removeEventListener('change', onMqChange);
    };
  }, []);

  useGSAP(
    () => {
      if (!trackRef.current) return;
      ScrollTrigger.create({
        trigger: trackRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          const progress = self.progress * (BIKE_CHAPTERS.length - 1);
          rigRef.current.exactProgress = progress;
          const rounded = Math.min(
            BIKE_CHAPTERS.length - 1,
            Math.max(0, Math.round(progress))
          );
          if (rigRef.current.activeChapterIndex !== rounded) {
            rigRef.current.activeChapterIndex = rounded;
            setActiveIndex(rounded);
          }
        },
      });
      ScrollTrigger.refresh();
    },
    { scope: trackRef }
  );

  const handleExplodeManual = useCallback((val: number | null) => {
    setExplodeManual(val);
    rigRef.current.explodeManual = val;
  }, []);

  const handleHoverPart = useCallback(
    (subsystem: SubsystemId | null, partName: string | null) => {
      rigRef.current.hoveredSubsystem = subsystem;
      rigRef.current.hoveredPartName = partName;
      setHoveredPart({ subsystem, partName });
    },
    []
  );

  const jumpToChapter = useCallback((index: number) => {
    const targetChapter = BIKE_CHAPTERS[index];
    if (!targetChapter) return;
    const el = document.getElementById(`chapter-${targetChapter.id}`);
    if (!el) return;
    const targetTop = el.getBoundingClientRect().top + window.scrollY;
    if (lenisRef.current && !rigRef.current.reducedMotion) {
      lenisRef.current.scrollTo(targetTop, { duration: 0.75 });
    } else {
      window.scrollTo({
        top: targetTop,
        behavior: rigRef.current.reducedMotion ? 'auto' : 'smooth',
      });
    }
  }, []);

  const handleSelectSubsystem = useCallback(
    (subsystem: SubsystemId) => {
      const idx = BIKE_CHAPTERS.findIndex((c) => c.subsystem === subsystem);
      if (idx !== -1) jumpToChapter(idx);
    },
    [jumpToChapter]
  );

  const activeChapter = BIKE_CHAPTERS[activeIndex] || BIKE_CHAPTERS[0];
  const isDark = theme === 'dark';

  return (
    <ReactLenis root options={{ autoRaf: false, lerp: 0.085 }}>
      <LenisGsapBridge lenisRef={lenisRef} />

      <main className="relative min-h-[100dvh] w-full overflow-x-hidden font-sans">
        <StudioBackground
          theme={theme}
          activeNumber={activeChapter.number}
          activeTitle={activeChapter.title}
        />

        <HomeTestCanvas
          rigRef={rigRef}
          theme={theme}
          freeOrbit={freeOrbit}
          onHoverPart={handleHoverPart}
          onSelectSubsystem={handleSelectSubsystem}
        />

        {/* Right-Side Chapter Rail (Desktop, Zero-Blue, No Neon Glow) */}
        <nav
          aria-label="Bike Subsystem Chapters"
          className="hidden md:flex fixed right-6 lg:right-10 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-4 pointer-events-auto"
        >
          {BIKE_CHAPTERS.map((ch, idx) => {
            const current = idx === activeIndex;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => jumpToChapter(idx)}
                className="group flex items-center gap-3 cursor-pointer focus:outline-none"
                aria-label={`Jump to ${ch.number} ${ch.title}`}
              >
                <span
                  className={`font-mono text-[10px] uppercase tracking-widest transition-opacity duration-200 ${
                    current
                      ? 'text-orange font-bold opacity-100'
                      : isDark
                        ? 'text-neutral-300 opacity-0 group-hover:opacity-90'
                        : 'text-jet-black opacity-0 group-hover:opacity-90'
                  }`}
                >
                  {ch.number} {ch.title}
                </span>
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    current
                      ? 'w-3 h-3 bg-orange'
                      : isDark
                        ? 'w-2 h-2 bg-white/30 group-hover:bg-orange/70'
                        : 'w-2 h-2 bg-jet-black/25 group-hover:bg-orange/70'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Scrollable Story Track */}
        <div
          ref={trackRef}
          id="home-test-track"
          className="relative z-20 w-full pointer-events-none"
        >
          {BIKE_CHAPTERS.map((ch, idx) => (
            <HomeTestChapterCard
              key={ch.id}
              chapter={ch}
              index={idx}
              isActive={idx === activeIndex}
              isDark={isDark}
              onJumpNext={() => jumpToChapter(1)}
            />
          ))}
        </div>

        <BikeLabHud
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          freeOrbit={freeOrbit}
          onToggleFreeOrbit={() => setFreeOrbit((v) => !v)}
          explodeManual={explodeManual}
          onChangeExplodeManual={handleExplodeManual}
          activeIndex={activeIndex}
          onJumpToChapter={jumpToChapter}
          hoveredPart={hoveredPart}
        />
      </main>
    </ReactLenis>
  );
}
