"use client";

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  HotspotSpec,
  SCRAMBLER_CHAPTERS,
  ScramblerChapter,
} from './scramblerChapters';

interface ScramblerStoryOverlayProps {
  activeIndex: number;
  activeHotspot: HotspotSpec | null;
  hoveredLabelRef: React.RefObject<HTMLSpanElement | null>;
  isDark: boolean;
  freeOrbit: boolean;
  onJumpToChapter: (index: number) => void;
  onSelectHotspot: (hotspot: HotspotSpec | null) => void;
  onToggleTheme: () => void;
  onToggleFreeOrbit: () => void;
  registerSectionRef: (index: number, el: HTMLElement | null) => void;
}

export default function ScramblerStoryOverlay({
  activeIndex,
  activeHotspot,
  hoveredLabelRef,
  isDark,
  freeOrbit,
  onJumpToChapter,
  onSelectHotspot,
  onToggleTheme,
  onToggleFreeOrbit,
  registerSectionRef,
}: ScramblerStoryOverlayProps) {
  const activeChapter = SCRAMBLER_CHAPTERS[activeIndex] ?? SCRAMBLER_CHAPTERS[0];
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scope = overlayRef.current;
    if (!scope) return;
    const mm = gsap.matchMedia();

    mm.add(
      { reduceMotion: '(prefers-reduced-motion: reduce)' },
      (ctx) => {
        const reduce = Boolean(ctx.conditions?.reduceMotion);
        const card = scope.querySelector<HTMLElement>(`[data-scroll-chapter="${activeIndex}"] article`);
        if (!card) return;
        const targets = card.querySelectorAll<HTMLElement>('.gsap-enter');
        if (!targets.length) return;
        if (reduce) {
          gsap.set(targets, { opacity: 1, y: 0, clearProps: 'transform,opacity' });
          return;
        }
        gsap.fromTo(
          targets,
          { opacity: 0.72, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.24,
            stagger: 0.035,
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      },
      scope
    );

    return () => mm.revert();
  }, [activeIndex]);

  useEffect(() => {
    if (!activeHotspot || !overlayRef.current) return;
    const mm = gsap.matchMedia();
    mm.add(
      { reduceMotion: '(prefers-reduced-motion: reduce)' },
      (ctx) => {
        const reduce = Boolean(ctx.conditions?.reduceMotion);
        const drawer = overlayRef.current?.querySelector<HTMLElement>('[data-gsap-hotspot]');
        if (!drawer) return;
        if (reduce) {
          gsap.set(drawer, { opacity: 1, y: 0, scaleY: 1, clearProps: 'transform,opacity' });
          return;
        }
        gsap.fromTo(
          drawer,
          { opacity: 0, y: 6, scaleY: 0.94, transformOrigin: 'top center' },
          {
            opacity: 1,
            y: 0,
            scaleY: 1,
            duration: 0.22,
            ease: 'back.out(1.4)',
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      },
      overlayRef.current
    );
    return () => mm.revert();
  }, [activeHotspot]);

  const cardSurface = isDark
    ? 'bg-[#181b21]/95 border-white/14 text-neutral-100'
    : 'bg-white/95 border-jet-black/12 text-jet-black';
  const mutedText = isDark ? 'text-neutral-300' : 'text-jet-black/70';
  const accentText = isDark ? 'text-orange' : 'text-amber-700';
  const displayAccentText = isDark ? 'text-orange' : 'text-amber-600';

  return (
    <div ref={overlayRef}>
      {/* Semantic Document Chapters (Native Scroll Anchors weighted by scrollWeight) */}
      <div className="relative z-20 pointer-events-none">
        {SCRAMBLER_CHAPTERS.map((chapter: ScramblerChapter, index: number) => {
          const isHero = index === 0;
          const isFinal = index === SCRAMBLER_CHAPTERS.length - 1;
          const isActive = index === activeIndex;

          const alignWrap =
            chapter.align === 'right'
              ? 'md:items-end md:text-right'
              : chapter.align === 'center'
                ? 'md:items-center md:text-center'
                : 'md:items-start md:text-left';

          const minHeightStyle = {
            minHeight: `${Math.round(chapter.scrollWeight * 100)}dvh`,
          };

          return (
            <section
              key={chapter.id}
              id={`chapter-${chapter.id}`}
              data-scroll-chapter={index}
              ref={(el) => registerSectionRef(index, el)}
              style={minHeightStyle}
              className={`w-full max-w-7xl mx-auto px-4 sm:px-6 md:pl-10 md:pr-20 lg:pl-14 lg:pr-28 flex flex-col justify-end md:justify-center pb-14 pt-24 md:py-24 ${alignWrap}`}
            >
              <article
                className={`pointer-events-auto w-full ${
                  chapter.align === 'center' ? 'md:max-w-lg' : 'md:w-[40%] lg:w-[35%] max-w-[400px]'
                } rounded-2xl border p-4 sm:p-6 shadow-sm transition-opacity duration-300 ${cardSurface} ${
                  isActive ? 'opacity-100' : 'opacity-80 md:opacity-65'
                }`}
              >
                <div
                  className={`gsap-enter flex items-center gap-2 mb-2.5 font-mono text-[10px] uppercase tracking-[0.22em] ${
                    chapter.align === 'right'
                      ? 'md:justify-end'
                      : chapter.align === 'center'
                        ? 'md:justify-center'
                        : ''
                  }`}
                >
                  <span className={`${accentText} font-bold`}>{chapter.number}</span>
                  <span className={mutedText}>/ {chapter.category}</span>
                </div>

                {isHero ? (
                  <h1 className="gsap-enter text-3xl sm:text-4xl lg:text-5xl font-black tracking-tighter leading-[0.95] uppercase mb-3">
                    Engineering
                    <br />
                    <span className={displayAccentText}>The Next Ride.</span>
                  </h1>
                ) : (
                  <h2 className="gsap-enter text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-[0.98] uppercase mb-2">
                    {chapter.title}
                  </h2>
                )}

                <p className={`gsap-enter text-sm sm:text-base font-medium ${accentText} mb-3`}>
                  {chapter.subtitle}
                </p>

                <p className={`gsap-enter text-xs sm:text-sm leading-relaxed mb-5 ${mutedText}`}>
                  {chapter.description}
                </p>

                {/* Engineering Specs Row */}
                <div
                  className={`gsap-enter grid grid-cols-3 gap-3 pt-4 border-t border-current/10 ${
                    chapter.align === 'center' ? 'text-left' : ''
                  }`}
                >
                  {chapter.specs.map((spec) => (
                    <div key={spec.label} className="min-w-0">
                      <div className={`font-mono text-[9px] uppercase tracking-wider ${mutedText}`}>
                        {spec.label}
                      </div>
                      <div className="font-mono text-[11px] sm:text-xs font-bold leading-snug mt-0.5">
                        {spec.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Accessible Mirrored Interactive Hotspots (>=44px touch targets) */}
                <div
                  className={`mt-4 pt-3 border-t border-current/10 flex flex-wrap gap-2 ${
                    chapter.align === 'right'
                      ? 'md:justify-end'
                      : chapter.align === 'center'
                        ? 'md:justify-center'
                        : ''
                  }`}
                >
                  {chapter.hotspots.map((hs) => {
                    const selected = activeHotspot?.id === hs.id;
                    return (
                      <button
                        key={hs.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onSelectHotspot(selected ? null : hs)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl border font-mono text-[11px] uppercase tracking-wider font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-orange ${
                          selected
                            ? 'bg-orange text-jet-black border-orange shadow-sm'
                            : 'border-current/20 hover:border-orange hover:text-orange'
                        }`}
                      >
                        {hs.label}
                      </button>
                    );
                  })}
                </div>

                {activeHotspot && chapter.hotspots.some((h) => h.id === activeHotspot.id) && (
                  <div
                    data-gsap-hotspot
                    className="mt-3 rounded-xl bg-amber-500/12 border border-orange/35 px-3.5 py-2.5 text-left text-xs leading-relaxed"
                  >
                    <span className={`font-mono text-[10px] uppercase tracking-wider ${accentText} font-bold block mb-0.5`}>
                      Inspecting · {activeHotspot.label}
                    </span>
                    {activeHotspot.detail}
                  </div>
                )}

                {isHero && (
                  <div className="gsap-enter mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onJumpToChapter(1)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-orange text-jet-black font-mono text-xs font-bold uppercase tracking-wider hover:brightness-95 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-orange focus-visible:outline-offset-2"
                    >
                      Begin Bay Walkaround
                    </button>
                  </div>
                )}

                {isFinal && (
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <Link
                      href="/bike"
                      className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl bg-orange text-jet-black font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity"
                    >
                      Full Bike Specs
                    </Link>
                    <Link
                      href="/competition"
                      className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl border border-current/20 font-mono text-xs font-bold uppercase tracking-wider hover:border-orange hover:text-orange transition-colors"
                    >
                      SIEP 7.0 Trials
                    </Link>
                    <Link
                      href="/teams"
                      className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl border border-current/20 font-mono text-xs font-bold uppercase tracking-wider hover:border-orange hover:text-orange transition-colors"
                    >
                      Engineering Squads
                    </Link>
                  </div>
                )}
              </article>
            </section>
          );
        })}

        {/* Reachable Semantic Footer */}
        <footer
          className={`pointer-events-auto relative z-30 border-t px-6 py-10 ${
            isDark
              ? 'bg-[#181b21]/96 border-white/12 text-neutral-200'
              : 'bg-white/96 border-jet-black/12 text-jet-black'
          }`}
        >
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <p className={`font-mono text-xs uppercase tracking-[0.2em] ${accentText} font-bold`}>
                Riders Bay · SIEP Season 7.0
              </p>
              <p className={`text-xs mt-1 ${mutedText}`}>
                SNJB&apos;s KBJ College of Engineering, Chandwad, Nashik: Smart Scrambler E-Bike.
              </p>
            </div>
            <nav aria-label="Footer navigation" className="flex flex-wrap gap-4 font-mono text-xs uppercase tracking-wider">
              <Link href="/bike" className="hover:text-orange transition-colors focus-visible:outline-2 focus-visible:outline-orange">Bike</Link>
              <Link href="/build-log" className="hover:text-orange transition-colors focus-visible:outline-2 focus-visible:outline-orange">Build Log</Link>
              <Link href="/teams" className="hover:text-orange transition-colors focus-visible:outline-2 focus-visible:outline-orange">Squads</Link>
              <Link href="/competition" className="hover:text-orange transition-colors focus-visible:outline-2 focus-visible:outline-orange">SIEP 7.0</Link>
              <Link href="/contact" className="hover:text-orange transition-colors focus-visible:outline-2 focus-visible:outline-orange">Contact</Link>
              <Link href="/dashboard" className="hover:text-orange transition-colors focus-visible:outline-2 focus-visible:outline-orange">Team Portal</Link>
            </nav>
          </div>
        </footer>
      </div>

      {/* Desktop Right-Edge Chapter Navigation Rail */}
      <nav
        aria-label="Chapter progress"
        className="hidden md:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5 pointer-events-auto"
      >
        {SCRAMBLER_CHAPTERS.map((ch, idx) => {
          const current = idx === activeIndex;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onJumpToChapter(idx)}
              aria-label={`Jump to chapter ${ch.number}: ${ch.title}`}
              className="group flex items-center gap-2.5 py-1 px-2 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-orange"
            >
              <span
                className={`font-mono text-[10px] uppercase tracking-widest transition-all ${
                  current
                    ? 'text-orange font-bold opacity-100'
                    : isDark
                      ? 'text-white/45 opacity-0 group-hover:opacity-100'
                      : 'text-jet-black/55 opacity-0 group-hover:opacity-100'
                }`}
              >
                {ch.number} · {ch.id.split('-')[0]}
              </span>
              <span
                className={`block rounded-full transition-all ${
                  current
                    ? 'w-3 h-3 bg-orange ring-4 ring-orange/25'
                    : isDark
                      ? 'w-2 h-2 bg-white/35 group-hover:bg-orange'
                      : 'w-2 h-2 bg-jet-black/30 group-hover:bg-orange'
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Mobile Compact Bottom Progress Strip */}
      <div
        className={`md:hidden fixed bottom-0 inset-x-0 z-30 border-t px-4 py-2 flex items-center justify-between gap-3 pointer-events-auto ${
          isDark
            ? 'bg-[#181b21]/96 border-white/12 text-white'
            : 'bg-white/96 border-jet-black/12 text-jet-black'
        }`}
      >
        <div className="font-mono text-[10px] uppercase tracking-widest truncate">
          <span className={`${accentText} font-bold mr-1.5`}>{activeChapter.number}</span>
          <span>{activeChapter.title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {SCRAMBLER_CHAPTERS.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onJumpToChapter(idx)}
              aria-label={`Chapter ${ch.number}`}
              className="min-w-[24px] min-h-[28px] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-orange"
            >
              <span
                className={`rounded-full transition-all ${
                  idx === activeIndex ? 'w-2.5 h-2.5 bg-orange' : 'w-1.5 h-1.5 bg-grey/40'
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Compact Lab HUD Pill (Top-right on mobile above bike, Bottom-right on desktop) */}
      <div
        className={`fixed top-[4.65rem] right-3 md:top-auto md:bottom-5 md:right-6 z-30 flex items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-sm pointer-events-auto font-mono text-[10px] uppercase tracking-wider ${
          isDark
            ? 'bg-[#181b21]/95 border-white/16 text-neutral-100'
            : 'bg-white/96 border-jet-black/12 text-jet-black'
        }`}
      >
        <span
          ref={hoveredLabelRef}
          className="hidden max-w-[160px] truncate text-orange font-bold pr-2 border-r border-current/15"
        />
        <button
          type="button"
          onClick={onToggleFreeOrbit}
          aria-pressed={freeOrbit}
          className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange ${
            freeOrbit ? 'bg-orange text-jet-black font-bold' : 'hover:text-orange'
          }`}
        >
          {freeOrbit ? 'Lock Route' : 'Free Orbit'}
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="px-2.5 py-1 rounded-full border border-current/15 hover:border-orange hover:text-orange transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange"
        >
          {isDark ? 'Day Bay' : 'Night Bay'}
        </button>
      </div>
    </div>
  );
}
