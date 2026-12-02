"use client";

import React from 'react';
import Link from 'next/link';
import { BikeChapter } from './bikeChapters';

interface HomeTestChapterCardProps {
  chapter: BikeChapter;
  index: number;
  isActive: boolean;
  isDark: boolean;
  onJumpNext: () => void;
}

export default function HomeTestChapterCard({
  chapter,
  index,
  isActive,
  isDark,
  onJumpNext,
}: HomeTestChapterCardProps) {
  const isHero = index === 0;
  const isFinal = index === 7;

  const alignWrap =
    chapter.align === 'right'
      ? 'md:items-end md:text-right'
      : chapter.align === 'center'
        ? 'md:items-center md:text-center'
        : 'md:items-start md:text-left';

  const cardSurface = isDark
    ? 'bg-neutral-900/75 border-white/12 text-neutral-100'
    : 'bg-white/82 border-jet-black/10 text-jet-black';

  const mutedText = isDark ? 'text-neutral-400' : 'text-grey';

  return (
    <section
      id={`chapter-${chapter.id}`}
      data-chapter-index={index}
      className={`min-h-[100dvh] w-full max-w-7xl mx-auto px-5 sm:px-8 md:pl-12 md:pr-28 lg:pl-16 lg:pr-36 flex flex-col justify-end md:justify-center pb-8 pt-24 md:py-24 ${alignWrap}`}
    >
      <div
        className={`pointer-events-auto w-full ${
          chapter.align === 'center' ? 'md:max-w-xl' : 'md:w-[44%] lg:w-[39%]'
        } rounded-2xl border p-5 sm:p-7 backdrop-blur-md shadow-sm transition-all duration-500 ${cardSurface} ${
          isActive ? 'opacity-100 translate-y-0' : 'opacity-70 md:opacity-55'
        }`}
      >
        <div
          className={`flex items-center gap-2 mb-2.5 font-mono text-[10px] uppercase tracking-[0.22em] ${
            chapter.align === 'right'
              ? 'md:justify-end'
              : chapter.align === 'center'
                ? 'md:justify-center'
                : ''
          }`}
        >
          <span className="text-orange font-bold">{chapter.number}</span>
          <span className={mutedText}>/ {chapter.category}</span>
        </div>

        {isHero ? (
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tighter leading-[0.95] uppercase mb-3">
            Engineering
            <br />
            <span className="text-orange">The Next Ride.</span>
          </h1>
        ) : (
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-[0.98] uppercase mb-2">
            {chapter.title}
          </h2>
        )}

        <p className="text-sm sm:text-base font-medium text-orange mb-3">
          {chapter.subtitle}
        </p>

        <p className={`text-xs sm:text-sm leading-relaxed mb-5 ${mutedText}`}>
          {chapter.description}
        </p>

        {/* Spec Pills (Never Truncated) */}
        <div
          className={`grid grid-cols-3 gap-3 pt-4 border-t border-current/10 ${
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

        {isHero && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onJumpNext}
              className="px-4 py-2 rounded-xl bg-orange text-jet-black font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
            >
              Explode Assembly
            </button>
            <span className={`font-mono text-[10px] uppercase tracking-widest ${mutedText}`}>
              Scroll to disassemble
            </span>
          </div>
        )}

        {isFinal && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/competition"
              className="px-4 py-2 rounded-xl bg-orange text-jet-black font-mono text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity"
            >
              Competition Trials
            </Link>
            <Link
              href="/about"
              className="px-4 py-2 rounded-xl border border-current/20 font-mono text-xs font-bold uppercase tracking-wider hover:border-orange hover:text-orange transition-colors"
            >
              Meet Riders Bay
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
