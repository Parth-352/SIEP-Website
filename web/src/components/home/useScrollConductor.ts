export interface ScrollConductorState {
  exact: number;
  smooth: number;
  index: number;
  next: number;
  localExact: number;
  smoothIndex: number;
  smoothNext: number;
  localSmooth: number;
  direction: number;
  anchors: number[];
}

interface ScrollConductorOptions {
  sections: HTMLElement[];
  damping?: number;
  reducedMotion?: boolean;
  onUpdate?: (state: ScrollConductorState) => void;
  onChapterChange?: (index: number, state: ScrollConductorState) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Deterministic native-scroll conductor adapted from the build-threejs-scroll-worlds skill.
 * Keeps window.scrollY as single source of truth; drives exact DOM/accessibility state and damped camera/world state.
 */
export function createScrollConductor(options: ScrollConductorOptions) {
  const sections = options.sections;
  const damping = Number.isFinite(options.damping) ? Number(options.damping) : 5.2;
  let reduce = Boolean(options.reducedMotion);
  const onUpdate = options.onUpdate ?? (() => {});
  const onChapterChange = options.onChapterChange ?? (() => {});

  let anchors: number[] = [];
  let exact = 0;
  let smooth = 0;
  let direction = 0;
  let previousY = 0;
  let active = -1;
  let running = false;
  let frame = 0;
  let lastTime = 0;
  let dirty = true;
  let resizeObserver: ResizeObserver | null = null;

  const maxScroll = () =>
    Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

  const measure = () => {
    const max = maxScroll();
    anchors = sections.map((el, index) => {
      if (index === 0) return 0;
      if (index === sections.length - 1) return max;
      const center = el.offsetTop + el.offsetHeight * 0.5 - window.innerHeight * 0.5;
      return clamp(center, 0, max);
    });
    for (let i = 1; i < anchors.length; i += 1) {
      anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
    }
    dirty = true;
    return anchors;
  };

  const progressAt = (y: number) => {
    if (!anchors.length) measure();
    const clampedY = clamp(y, 0, maxScroll());
    if (clampedY <= anchors[0]) return 0;
    for (let i = 0; i < anchors.length - 1; i += 1) {
      if (clampedY <= anchors[i + 1]) {
        const span = Math.max(1, anchors[i + 1] - anchors[i]);
        return i + clamp((clampedY - anchors[i]) / span, 0, 1);
      }
    }
    return sections.length - 1;
  };

  const segment = (progress: number) => {
    const last = sections.length - 1;
    const index = clamp(Math.floor(progress), 0, last);
    const next = Math.min(last, index + 1);
    return {
      index,
      next,
      local: next === index ? 0 : clamp(progress - index, 0, 1),
    };
  };

  const getState = (): ScrollConductorState => {
    const ex = segment(exact);
    const sm = segment(smooth);
    return {
      exact,
      smooth,
      index: ex.index,
      next: ex.next,
      localExact: ex.local,
      smoothIndex: sm.index,
      smoothNext: sm.next,
      localSmooth: sm.local,
      direction,
      anchors,
    };
  };

  const readScroll = () => {
    const y = window.scrollY || window.pageYOffset || 0;
    const delta = y - previousY;
    if (Math.abs(delta) > 0.25) direction = delta > 0 ? 1 : -1;
    previousY = y;
    exact = progressAt(y);
    dirty = true;
  };

  const tick = (now: number) => {
    if (!running) return;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 1 / 30) : 1 / 60;
    lastTime = now;

    const prevSmooth = smooth;
    smooth = reduce ? exact : damp(smooth, exact, damping, dt);
    if (Math.abs(smooth - exact) < 0.0001) smooth = exact;

    const st = getState();
    const nearest = Math.round(exact);
    if (nearest !== active) {
      active = nearest;
      onChapterChange(active, st);
    }

    if (dirty || smooth !== prevSmooth) {
      dirty = false;
      onUpdate(st);
    }
    frame = requestAnimationFrame(tick);
  };

  const onResize = () => {
    measure();
    readScroll();
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (running && !frame) {
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    }
  };

  return {
    start() {
      if (running || !sections.length) return;
      running = true;
      measure();
      previousY = window.scrollY || 0;
      exact = progressAt(previousY);
      smooth = exact;

      window.addEventListener('scroll', readScroll, { passive: true });
      window.addEventListener('resize', onResize, { passive: true });
      document.addEventListener('visibilitychange', onVisibilityChange);

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(onResize);
        sections.forEach((s) => resizeObserver?.observe(s));
      }

      if (document.fonts?.ready) {
        document.fonts.ready.then(() => {
          if (running) onResize();
        });
      }

      const initial = getState();
      active = Math.round(exact);
      onChapterChange(active, initial);
      onUpdate(initial);
      frame = requestAnimationFrame(tick);
    },
    setReducedMotion(val: boolean) {
      reduce = val;
      if (val) {
        smooth = exact;
        dirty = true;
      }
    },
    jumpTo(index: number) {
      if (!anchors.length) measure();
      const targetY = anchors[clamp(index, 0, anchors.length - 1)] ?? 0;
      window.scrollTo({ top: targetY, behavior: reduce ? 'auto' : 'smooth' });
    },
    destroy() {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', readScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver?.disconnect();
      resizeObserver = null;
    },
  };
}
