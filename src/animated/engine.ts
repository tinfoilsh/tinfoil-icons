import { MOTION_DEFAULTS } from './motions';
import { IconAnimation, IconMotion, MotionContext } from './types';

// Hovering or focusing the control an icon sits in plays the icon, not just
// hovering its few pixels.
const INTERACTIVE_ANCESTOR =
  'a[href], button, summary, label, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="option"], [tabindex]:not([tabindex="-1"])';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function prepareTransform(element: SVGElement) {
  // Parts scale and turn around their own center.
  element.style.setProperty('transform-box', 'fill-box');
  element.style.setProperty('transform-origin', 'center');
}

function buildAnimations(icon: SVGGElement, motion: IconMotion) {
  const animations: Animation[] = [];
  const context: MotionContext = {
    icon,
    part: (name) => icon.querySelector<SVGElement>(`[data-part="${name}"]`),
    parts: (name) => Array.from(icon.querySelectorAll<SVGElement>(`[data-part="${name}"]`)),
    animate(element, keyframes, timing = {}) {
      if (!element) return;
      if (keyframes.some((keyframe) => keyframe.transform !== undefined)) prepareTransform(element);
      const animation = element.animate(
        keyframes.map((keyframe) => ({
          ...keyframe,
          easing: keyframe.easing ?? motion.easing ?? MOTION_DEFAULTS.easing,
        })),
        {
          duration: timing.duration ?? motion.duration ?? MOTION_DEFAULTS.duration,
          fill: 'both',
          easing: 'linear',
        },
      );
      animations.push(animation);
    },
  };
  motion.build(context);
  return animations;
}

/** Plays `motion` on `icon` as `animation` asks; returns a cleanup function. */
export function attachMotion(
  icon: SVGGElement,
  motion: IconMotion,
  animation: Exclude<IconAnimation, 'none'>,
) {
  const svg = icon.ownerSVGElement;
  if (!svg || typeof icon.animate !== 'function') return () => {};

  const reducedMotion = window.matchMedia(REDUCED_MOTION);
  let running: Animation[] = [];
  let loopTimer: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    clearTimeout(loopTimer);
    loopTimer = undefined;
    const current = running;
    running = [];
    current.forEach((item) => item.cancel());
  };

  // Plays one cycle and returns the artwork to rest when it ends.
  const play = (animations: Animation[], onEnd?: () => void) => {
    running = animations;
    Promise.all(animations.map((item) => item.finished)).then(
      () => {
        if (running !== animations) return;
        running = [];
        animations.forEach((item) => item.cancel());
        onEnd?.();
      },
      () => {},
    );
  };

  if (animation === 'hover') {
    const target = svg.closest(INTERACTIVE_ANCESTOR) ?? svg;
    // A cycle in progress finishes rather than restarting mid-motion.
    const replay = () => {
      if (running.length) return;
      if (reducedMotion.matches) {
        play([
          svg.animate([{ opacity: 1 }, { opacity: 0.75 }, { opacity: 1 }], {
            duration: MOTION_DEFAULTS.feedbackDuration,
          }),
        ]);
        return;
      }
      play(buildAnimations(icon, motion));
    };
    const onPointerEnter = (event: Event) => {
      if ('pointerType' in event && event.pointerType === 'touch') return;
      replay();
    };
    const onFocusIn = (event: Event) => {
      if (event.target instanceof Element && event.target.matches(':focus-visible')) replay();
    };
    target.addEventListener('pointerenter', onPointerEnter);
    target.addEventListener('focusin', onFocusIn);
    return () => {
      target.removeEventListener('pointerenter', onPointerEnter);
      target.removeEventListener('focusin', onFocusIn);
      stop();
    };
  }

  // Loops only while the icon is on screen in a visible tab, and never when
  // the user asks for reduced motion.
  let onScreen = false;
  const cycle = () => {
    if (!onScreen || document.visibilityState === 'hidden' || reducedMotion.matches) return;
    play(buildAnimations(icon, motion), () => {
      loopTimer = setTimeout(cycle, motion.loopDelay ?? 0);
    });
  };
  const restart = () => {
    stop();
    cycle();
  };
  const observer = new IntersectionObserver((entries) => {
    const visible = entries[entries.length - 1].isIntersecting;
    if (visible === onScreen) return;
    onScreen = visible;
    restart();
  });
  observer.observe(svg);
  document.addEventListener('visibilitychange', restart);
  reducedMotion.addEventListener('change', restart);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', restart);
    reducedMotion.removeEventListener('change', restart);
    stop();
  };
}
