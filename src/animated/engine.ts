import { MOTION_DEFAULTS } from './motions';
import { IconAnimation, IconMotion, MotionContext } from './types';

// Hovering or focusing the control an icon sits in plays the icon, not just
// hovering its few pixels.
const INTERACTIVE_ANCESTOR =
  'a[href], button, summary, label, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="option"], [tabindex]:not([tabindex="-1"])';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const CAN_HOVER = '(hover: hover)';

type Defaults = { duration: number; easing?: string };

function prepareTransform(element: SVGElement) {
  // Parts scale and turn around their own center.
  element.style.setProperty('transform-box', 'fill-box');
  element.style.setProperty('transform-origin', 'center');
}

function buildAnimations(
  icon: SVGGElement,
  build: (context: MotionContext) => void,
  defaults: Defaults,
) {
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
          easing: keyframe.easing ?? defaults.easing ?? MOTION_DEFAULTS.easing,
        })),
        {
          duration: timing.duration ?? defaults.duration,
          iterations: timing.iterations ?? 1,
          fill: 'both',
          easing: 'linear',
        },
      );
      animations.push(animation);
    },
  };
  build(context);
  return animations;
}

// The animation that ends last, in either direction.
function longest(animations: Animation[]) {
  const endTime = (animation: Animation) =>
    Number(animation.effect?.getComputedTiming().endTime ?? 0);
  return animations.reduce((longest, animation) =>
    endTime(animation) > endTime(longest) ? animation : longest,
  );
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

  if (animation === 'hover') {
    const target = svg.closest(INTERACTIVE_ANCESTOR) ?? svg;
    const openDefaults = { duration: motion.open.duration, easing: motion.open.easing ?? motion.easing };
    // The open timeline plays forward to open the icon, holds its last
    // keyframe while open, and plays backward to close it.
    let opening: Animation[] = [];
    let holding: Animation[] = [];
    let feedback: Animation | null = null;
    let open = false;
    let hovered = false;
    let focused = false;

    const stopHolding = () => {
      holding.forEach((item) => item.cancel());
      holding = [];
    };
    const onTimelineEnd = (leader: Animation) => () => {
      // A direction change after the timeline ended plays it again.
      if (leader.playState !== 'finished') return;
      if (open) {
        if (!holding.length && motion.open.whileOpen) {
          holding = buildAnimations(icon, motion.open.whileOpen, openDefaults);
        }
        return;
      }
      opening.forEach((item) => item.cancel());
      opening = [];
    };
    const update = () => {
      const next = hovered || focused;
      if (next === open) return;
      open = next;
      // With reduced motion, a brief dim replaces opening; an icon that was
      // already open still closes.
      if (reducedMotion.matches && !opening.length && !holding.length) {
        if (open && !feedback) {
          feedback = svg.animate([{ opacity: 1 }, { opacity: 0.75 }, { opacity: 1 }], {
            duration: MOTION_DEFAULTS.feedbackDuration,
          });
          feedback.onfinish = () => {
            feedback = null;
          };
        }
        return;
      }
      if (!open) stopHolding();
      if (!opening.length) {
        if (!open) return;
        opening = buildAnimations(icon, motion.open.build, openDefaults);
        if (!opening.length) {
          if (motion.open.whileOpen) holding = buildAnimations(icon, motion.open.whileOpen, openDefaults);
          return;
        }
        const leader = longest(opening);
        leader.onfinish = onTimelineEnd(leader);
      }
      // Reversing midway closes from wherever the icon has got to.
      opening.forEach((item) => {
        item.playbackRate = open ? 1 : -1;
        item.play();
      });
    };

    const onPointerEnter = (event: Event) => {
      if ('pointerType' in event && event.pointerType === 'touch') return;
      hovered = true;
      update();
    };
    const onPointerLeave = () => {
      hovered = false;
      update();
    };
    const onFocusIn = (event: Event) => {
      if (event.target instanceof Element && event.target.matches(':focus-visible')) {
        focused = true;
        update();
      }
    };
    const onFocusOut = (event: Event) => {
      const next = 'relatedTarget' in event ? event.relatedTarget : null;
      if (next instanceof Node && target.contains(next)) return;
      focused = false;
      update();
    };
    target.addEventListener('pointerenter', onPointerEnter);
    target.addEventListener('pointerleave', onPointerLeave);
    target.addEventListener('focusin', onFocusIn);
    target.addEventListener('focusout', onFocusOut);
    // An icon that appears under the pointer, such as a toggled chevron,
    // opens without waiting for the pointer to leave and come back.
    if (window.matchMedia(CAN_HOVER).matches && target.matches(':hover')) {
      hovered = true;
      update();
    }
    return () => {
      target.removeEventListener('pointerenter', onPointerEnter);
      target.removeEventListener('pointerleave', onPointerLeave);
      target.removeEventListener('focusin', onFocusIn);
      target.removeEventListener('focusout', onFocusOut);
      stopHolding();
      opening.forEach((item) => item.cancel());
      feedback?.cancel();
    };
  }

  // Loops only while the icon is on screen in a visible tab, and never when
  // the user asks for reduced motion.
  const cycleDefaults = { duration: motion.duration ?? MOTION_DEFAULTS.duration, easing: motion.easing };
  let running: Animation[] = [];
  let loopTimer: ReturnType<typeof setTimeout> | undefined;
  let onScreen = false;
  const stop = () => {
    clearTimeout(loopTimer);
    loopTimer = undefined;
    const current = running;
    running = [];
    current.forEach((item) => item.cancel());
  };
  const cycle = () => {
    if (!onScreen || document.visibilityState === 'hidden' || reducedMotion.matches) return;
    const animations = buildAnimations(icon, motion.build, cycleDefaults);
    running = animations;
    Promise.all(animations.map((item) => item.finished)).then(
      () => {
        if (running !== animations) return;
        running = [];
        animations.forEach((item) => item.cancel());
        loopTimer = setTimeout(cycle, motion.loopDelay ?? 0);
      },
      () => {},
    );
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
