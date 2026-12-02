"use client";

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { SHOWCASE_CHAPTERS } from './showcaseChapters';

interface ShowcaseChaptersOverlayProps {
  activeIndex: number;
  isInspecting: boolean;
  trackRef: React.RefObject<HTMLDivElement | null>;
  registerSection: (index: number, el: HTMLElement | null) => void;
  onJumpToChapter: (index: number) => void;
}

export default function ShowcaseChaptersOverlay({
  activeIndex,
  isInspecting,
  trackRef,
  registerSection,
  onJumpToChapter,
}: ShowcaseChaptersOverlayProps) {
  const activeChapter = SHOWCASE_CHAPTERS[activeIndex] ?? SHOWCASE_CHAPTERS[0];
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const activeCard = cardRefs.current[activeIndex];
    if (!activeCard || isInspecting) return;

    const mm = gsap.matchMedia();
    mm.add(
      {
        reduceMotion: '(prefers-reduced-motion: reduce)',
        allowMotion: '(prefers-reduced-motion: no-preference)',
      },
      (context) => {
        const reduceMotion = Boolean(context.conditions?.reduceMotion);
        const targets = activeCard.querySelectorAll('[data-gsap-reveal]');
        if (!targets.length) return;

        gsap.fromTo(
          targets,
          { autoAlpha: 0, y: reduceMotion ? 0 : 12 },
          {
            autoAlpha: 1,
            y: 0,
            duration: reduceMotion ? 0 : 0.42,
            stagger: reduceMotion ? 0 : 0.045,
            ease: 'power3.out',
            overwrite: 'auto',
          }
        );
      },
      activeCard
    );

    return () => mm.revert();
  }, [activeIndex, isInspecting]);

  return (
    <>
      {/* Scroll Story Sections (pointer-events-none so 3D bike remains interactive) */}
      <div ref={trackRef} className="relative z-20 pointer-events-none">
        {SHOWCASE_CHAPTERS.map((chapter, idx) => {
          const isActive = idx === activeIndex;
          const alignClass =
            chapter.align === 'right' ? 'md:justify-end' : 'md:justify-start';

          return (
            <section
              key={chapter.id}
              ref={(el) => registerSection(idx, el)}
              data-chapter-index={idx}
              className={`min-h-[92vh] md:min-h-[86vh] w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pt-24 pb-16 md:pb-20 flex items-end md:items-center ${alignClass}`}
            >
              <article
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className={`w-full max-w-sm rounded-2xl border border-[#0e131f]/12 bg-white/85 backdrop-blur-md p-4 sm:p-6 shadow-sm transition-all duration-300 ${
                  isInspecting
                    ? 'opacity-0 pointer-events-none translate-y-2'
                    : isActive
                    ? 'opacity-100 pointer-events-auto translate-y-0'
                    : 'opacity-45 pointer-events-auto'
                }`}
              >
                <div data-gsap-reveal className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#f97316]">
                    {chapter.number} / {chapter.subtitle}
                  </span>
                </div>

                <h2
                  data-gsap-reveal
                  className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#0e131f] mt-1.5 leading-none"
                >
                  {chapter.title}
                </h2>

                <p
                  data-gsap-reveal
                  className="text-xs sm:text-[13px] text-[#0e131f]/78 mt-2.5 leading-relaxed"
                >
                  {chapter.description}
                </p>

                <dl
                  data-gsap-reveal
                  className="mt-4 pt-3 border-t border-[#0e131f]/10 grid grid-cols-3 gap-2"
                >
                  {chapter.specs.map((spec) => (
                    <div key={spec.label}>
                      <dt className="font-mono text-[9px] uppercase tracking-wider text-[#0e131f]/55">
                        {spec.label}
                      </dt>
                      <dd className="text-xs font-bold text-[#0e131f] mt-0.5 tabular-nums">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            </section>
          );
        })}
      </div>

      {/* Right-Side Chapter Dot Rail */}
      <nav
        aria-label="Chapter Navigation Rail"
        className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 hidden sm:flex flex-col items-end gap-2 pointer-events-auto"
      >
        {SHOWCASE_CHAPTERS.map((chapter, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => onJumpToChapter(idx)}
              aria-label={`Jump to chapter ${chapter.number}: ${chapter.title}`}
              aria-current={active ? 'step' : undefined}
              className="group flex items-center gap-2 py-0.5 cursor-pointer"
            >
              <span
                className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md border transition-all ${
                  active
                    ? 'bg-[#0e131f] text-white border-[#0e131f] opacity-100'
                    : 'bg-white/90 text-[#0e131f] border-[#0e131f]/12 opacity-0 group-hover:opacity-100'
                }`}
              >
                {chapter.number} · {chapter.title}
              </span>
              <span
                className={`block rounded-full transition-all ${
                  active
                    ? 'h-3 w-3 bg-[#f97316] ring-4 ring-[#f97316]/25'
                    : 'h-2 w-2 bg-[#0e131f]/30 group-hover:bg-[#f97316]'
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Bottom Prev / Next Pill */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 sm:gap-1.5 rounded-full border border-[#0e131f]/12 bg-white/88 backdrop-blur-md px-2 py-1.5 shadow-md pointer-events-auto max-w-[calc(100vw-1.5rem)]">
        <button
          type="button"
          onClick={() => onJumpToChapter(Math.max(0, activeIndex - 1))}
          disabled={activeIndex === 0}
          className="px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider text-[#0e131f] hover:bg-[#f97316] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#0e131f] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          ← Prev
        </button>

        <div className="px-2 sm:px-3 flex items-center gap-2 border-x border-[#0e131f]/10 whitespace-nowrap shrink-0">
          <span className="font-mono text-[11px] font-bold text-[#f97316] tabular-nums whitespace-nowrap shrink-0">
            {activeChapter.number} / 07
          </span>
          <span className="hidden sm:inline text-xs font-bold text-[#0e131f] truncate max-w-[160px]">
            {activeChapter.title}
          </span>
          <span className="hidden md:inline font-mono text-[10px] text-[#0e131f]/45 whitespace-nowrap">
            [1–8 · Esc]
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            onJumpToChapter(Math.min(SHOWCASE_CHAPTERS.length - 1, activeIndex + 1))
          }
          disabled={activeIndex === SHOWCASE_CHAPTERS.length - 1}
          className="px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider text-[#0e131f] hover:bg-[#f97316] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#0e131f] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Next →
        </button>
      </div>
    </>
  );
}
