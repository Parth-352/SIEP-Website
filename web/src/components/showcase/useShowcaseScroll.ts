import { useCallback, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SHOWCASE_CHAPTERS } from './showcaseChapters';

gsap.registerPlugin(ScrollTrigger);

interface UseShowcaseScrollOptions {
  reducedMotion: boolean;
  onSmoothProgress: (smooth: number, exact: number) => void;
  onChapterChange: (index: number) => void;
}

export function useShowcaseScroll({
  reducedMotion,
  onSmoothProgress,
  onChapterChange,
}: UseShowcaseScrollOptions) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const lenisRef = useRef<Lenis | null>(null);
  const activeIdxRef = useRef(0);
  const reducedRef = useRef(reducedMotion);
  const onSmoothRef = useRef(onSmoothProgress);
  const onChapterRef = useRef(onChapterChange);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    onSmoothRef.current = onSmoothProgress;
    onChapterRef.current = onChapterChange;
  }, [onSmoothProgress, onChapterChange]);

  const registerSection = useCallback((index: number, el: HTMLElement | null) => {
    sectionRefs.current[index] = el;
  }, []);

  const jumpToChapter = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(SHOWCASE_CHAPTERS.length - 1, index));
    const el = sectionRefs.current[clamped];
    if (!el) return;

    const lenis = lenisRef.current;
    if (lenis) {
      const targetY = Math.max(
        0,
        el.getBoundingClientRect().top + window.scrollY - (window.innerHeight - el.offsetHeight) * 0.5
      );
      lenis.scrollTo(targetY, {
        immediate: reducedRef.current,
        duration: reducedRef.current ? 0 : 1.05,
      });
      return;
    }

    el.scrollIntoView({
      behavior: reducedRef.current ? 'auto' : 'smooth',
      block: 'center',
    });
  }, []);

  useEffect(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;

    const html = document.documentElement;
    html.classList.add('lenis-active');

    // Lenis with autoRaf:false so GSAP ticker is the single RAF owner (lenis-gsap pattern)
    const lenis = new Lenis({
      autoRaf: false,
      lerp: reducedMotion ? 1 : 0.1,
      smoothWheel: !reducedMotion,
    });
    lenisRef.current = lenis;

    const unsubscribeScroll = lenis.on('scroll', ScrollTrigger.update);
    const tickUpdate = (timeSeconds: number) => {
      // GSAP ticker provides seconds; Lenis raf expects milliseconds
      lenis.raf(timeSeconds * 1000);
    };
    gsap.ticker.add(tickUpdate);
    gsap.ticker.lagSmoothing(0);

    const totalChapters = SHOWCASE_CHAPTERS.length - 1;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: trackEl,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          const progress = Math.max(0, Math.min(totalChapters, self.progress * totalChapters));
          onSmoothRef.current(progress, progress);
          const nextIdx = Math.max(0, Math.min(totalChapters, Math.round(progress)));
          if (nextIdx !== activeIdxRef.current) {
            activeIdxRef.current = nextIdx;
            onChapterRef.current(nextIdx);
          }
        },
      });
    }, trackEl);

    ScrollTrigger.refresh();
    onSmoothRef.current(0, 0);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tickUpdate);
      unsubscribeScroll();
      lenis.destroy();
      lenisRef.current = null;
      html.classList.remove('lenis-active');
    };
  }, [reducedMotion]);

  return { trackRef, registerSection, jumpToChapter };
}
