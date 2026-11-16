import { MOTION_DEFAULTS } from './motions';
import { IconAnimation, IconMotion, MotionContext, Pivot } from './types';

// Hovering, focusing, or clicking the control an icon sits in plays the icon,
// not just its few pixels.
const INTERACTIVE_ANCESTOR =
  'a[href], button, summary, label, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="option"], [tabindex]:not([tabindex="-1"])';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const FINE_HOVER = '(hover: hover) and (pointer: fine)';
// How much of an icon must be on screen for it to count as visible.
const VISIBLE_THRESHOLD = 0.05;
// A click this soon after the hover or focus that started a play is part of
// the same gesture, not a request to play again.
const PAIRED_CLICK_WINDOW = 160;
const FEEDBACK_KEYFRAMES = [{ opacity: 1 }, { opacity: 0.75 }, { opacity: 1 }];
const SINGLE_TURN = /^rotate\((-?[\d.]+)deg\)$/;
const FULL_TURN = 360;
// Angles this close to rest count as rest, on either side of it.
const ANGLE_TOLERANCE = 0.001;

type Trigger = 'enter' | 'focus' | 'click';
type Track = { element: SVGElement; keyframes: Keyframe[]; duration: number };

const visibilityListeners = new Map<Element, (entry: IntersectionObserverEntry) => void>();
let visibilityObserver: IntersectionObserver | undefined;

// One observer serves every icon on the page.
function observeVisibility(element: Element, listener: (entry: IntersectionObserverEntry) => void) {
  visibilityObserver ??= new IntersectionObserver(
    (entries) => entries.forEach((entry) => visibilityListeners.get(entry.target)?.(entry)),
    { threshold: VISIBLE_THRESHOLD },
  );
  visibilityListeners.set(element, listener);
  visibilityObserver.observe(element);
  return () => {
    visibilityListeners.delete(element);
    visibilityObserver?.unobserve(element);
  };
}

function isOnScreen(element: Element) {
  const rect = element.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth
  );
}

function cancelAll(animations: Animation[]) {
  animations.forEach((animation) => animation.cancel());
}

function startAll(tracks: Track[], keyframes: Keyframe[][], timing: KeyframeAnimationOptions = {}) {
  return tracks.map((track, index) =>
    track.element.animate(keyframes[index], {
      duration: track.duration,
      fill: 'both',
      easing: 'linear',
      ...timing,
    }),
  );
}

// An element's current transform, as a keyframe to move on from toward `next`.
// When `next` is a single turn, the transform is read as an angle on the same
// side of rest, so a turn past half a circle keeps its direction instead of
// taking the shorter way round.
function currentTransform(element: SVGElement, next: unknown) {
  const transform = getComputedStyle(element).transform;
  const turn = typeof next === 'string' ? next.match(SINGLE_TURN) : null;
  if (!turn || transform === 'none') return transform;
  const { a, b } = new DOMMatrixReadOnly(transform);
  const angle = (Math.atan2(b, a) * 180) / Math.PI;
  const clockwise = Number(turn[1]) >= 0;
  if (clockwise && angle < -ANGLE_TOLERANCE) return `rotate(${angle + FULL_TURN}deg)`;
  if (!clockwise && angle > ANGLE_TOLERANCE) return `rotate(${angle - FULL_TURN}deg)`;
  return `rotate(${angle}deg)`;
}

// The current value of every property a track starts from, so playing again
// continues from wherever the icon is.
function fromCurrentPose({ element, keyframes }: Track) {
  const style = getComputedStyle(element);
  const [first, ...rest] = keyframes;
  const pose: Keyframe = { ...first };
  if ('transform' in first) pose.transform = currentTransform(element, rest[0]?.transform);
  if ('opacity' in first) pose.opacity = style.opacity;
  if ('clipPath' in first) pose.clipPath = style.clipPath;
  return [pose, ...rest];
}

/** Plays `motion` on `icon` as `animation` asks; returns a cleanup function. */
export function attachMotion(icon: SVGGElement, motion: IconMotion, animation: Exclude<IconAnimation, 'none'>) {
  const svg = icon.ownerSVGElement;
  if (!svg || typeof icon.animate !== 'function') return () => {};
  const target = svg.closest(INTERACTIVE_ANCESTOR) ?? svg;
  const reducedMotion = window.matchMedia(REDUCED_MOTION);
  const fineHover = window.matchMedia(FINE_HOVER);
  const looping = animation === 'loop';
  const appearing = animation === 'appear';
  const canHold = Boolean(motion.hold || motion.holdFrames);

  // The whole icon turns and scales around the middle of the viewBox, and
  // each part around its own center, unless the motion gives another origin
  // or a pivot in the artwork.
  const prepareTransform = (element: SVGElement, { origin, pivot }: { origin?: string; pivot?: Pivot } = {}) => {
    const viewBox = svg.viewBox.baseVal;
    if (pivot) {
      element.style.setProperty('transform-box', 'view-box');
      element.style.setProperty('transform-origin', `${pivot[0]}px ${pivot[1]}px`);
      return;
    }
    if (element === icon && viewBox && viewBox.width > 0) {
      element.style.setProperty('transform-box', 'view-box');
      element.style.setProperty(
        'transform-origin',
        `${viewBox.x + viewBox.width / 2}px ${viewBox.y + viewBox.height / 2}px`,
      );
      return;
    }
    element.style.setProperty('transform-box', 'fill-box');
    element.style.setProperty('transform-origin', origin ?? 'center');
  };

  const collect = (build: (context: MotionContext) => void) => {
    const tracks: Track[] = [];
    build({
      icon,
      part: (name) => icon.querySelector<SVGElement>(`[data-part="${name}"]`),
      parts: (name) => Array.from(icon.querySelectorAll<SVGElement>(`[data-part="${name}"]`)),
      animate(element, keyframes, timing = {}) {
        if (!element) return;
        if (keyframes.some((keyframe) => keyframe.transform !== undefined)) prepareTransform(element, timing);
        tracks.push({
          element,
          keyframes: keyframes.map((keyframe) => ({
            ...keyframe,
            easing: keyframe.easing ?? motion.easing ?? MOTION_DEFAULTS.easing,
          })),
          duration: timing.duration ?? motion.duration ?? MOTION_DEFAULTS.duration,
        });
      },
    });
    return tracks;
  };

  const holds = (motion.hold?.poses ?? [])
    .map(({ part, transform, pivot }) => ({
      element: part ? icon.querySelector<SVGElement>(`[data-part="${part}"]`) : icon,
      transform,
      pivot,
    }))
    .filter((pose): pose is { element: SVGElement; transform: string; pivot: Pivot | undefined } => pose.element !== null);

  // The motion played once or looped, the hover frames, and the moves to and
  // from the hover pose.
  let tracks: Animation[] = [];
  let frameTracks: Animation[] = [];
  let holdTracks: Animation[] = [];
  let feedback: Animation | null = null;
  let held = false;
  let kind: 'play' | 'loop' | null = null;
  // Changes whenever the icon returns to rest, so stale callbacks can tell.
  let generation = 0;
  let loopTimer: ReturnType<typeof setTimeout> | undefined;
  let loopDeadline: number | null = null;
  let visible = false;
  let visibilityConfirmedAt = -Infinity;
  let lastTrigger: Trigger | null = null;
  let lastTriggerAt = -Infinity;
  let suspended: { generation: number; running: Animation[]; delay: number | null } | null = null;
  let appeared = false;

  const reset = () => {
    cancelAll(holdTracks);
    holdTracks = [];
    held = false;
    clearTimeout(loopTimer);
    loopTimer = undefined;
    loopDeadline = null;
    generation++;
    kind = null;
    suspended = null;
    lastTrigger = null;
    lastTriggerAt = -Infinity;
    feedback?.cancel();
    feedback = null;
    cancelAll(tracks);
    tracks = [];
    cancelAll(frameTracks);
    frameTracks = [];
  };

  const canPlay = () =>
    document.visibilityState !== 'hidden' &&
    visible &&
    (kind === 'loop' ? looping && !reducedMotion.matches : kind === 'play');

  const finishPlay = (played: number) => {
    if (played !== generation || kind !== 'play') return;
    kind = null;
    feedback = null;
    // Every motion ends on the static artwork, so dropping it changes nothing on screen.
    cancelAll(tracks);
    tracks = [];
  };

  // Plays the motion once. Hovering back in or clicking while it plays starts
  // it again from the current pose; focus arriving mid-play does not.
  const playOnce = (retrigger: boolean) => {
    if (document.visibilityState === 'hidden' || !visible) return;
    const restart = retrigger && kind === 'play';
    if (kind === 'play' && !restart) return;
    const build = collect(motion.build);
    if (!build.length) return;
    const keyframes =
      restart && !motion.frames && !reducedMotion.matches
        ? build.map(fromCurrentPose)
        : build.map((track) => track.keyframes);
    reset();
    kind = 'play';
    const played = generation;
    // With reduced motion, a brief dim replaces the motion.
    if (reducedMotion.matches) {
      feedback = svg.animate(FEEDBACK_KEYFRAMES, {
        duration: MOTION_DEFAULTS.feedbackDuration,
        easing: 'linear',
      });
      feedback.finished.then(() => finishPlay(played), () => {});
      return;
    }
    tracks = startAll(build, keyframes);
    Promise.all(tracks.map((track) => track.finished)).then(() => finishPlay(played), () => {});
  };

  // Plays the motion once, the first time the icon is on screen while the page
  // is shown. With reduced motion it stays still rather than dimming.
  const appear = () => {
    if (appeared) return;
    if (reducedMotion.matches) {
      appeared = true;
      return;
    }
    playOnce(false);
    appeared = kind === 'play';
  };

  const releaseWhenDone = (releasing: Animation[], done: () => void) => {
    Promise.all(releasing.map((track) => track.finished)).then(done, () => {});
  };

  // Moves to the hover pose, or back to rest, from wherever the icon is.
  const setHoverPose = (active: boolean) => {
    if (!active && !held) return false;
    if (looping || reducedMotion.matches || !canHold) return false;
    visible = true;
    held = active;
    kind = 'play';
    if (motion.holdFrames) {
      if (!frameTracks.length) {
        cancelAll(tracks);
        tracks = [];
        const frames = collect(motion.holdFrames);
        frameTracks = startAll(frames, frames.map((track) => track.keyframes));
      }
      const rate = active ? 1 : -1;
      frameTracks.forEach((track) => {
        // Playing a finished animation again would rewind it.
        if (track.playbackRate === rate && track.playState === 'finished') return;
        track.playbackRate = rate;
        track.play();
      });
      if (!active) {
        const releasing = frameTracks;
        releaseWhenDone(releasing, () => {
          if (frameTracks !== releasing || held) return;
          cancelAll(releasing);
          frameTracks = [];
        });
      }
      return true;
    }
    const poses = holds.map(({ element, transform }) => currentTransform(element, transform));
    cancelAll(holdTracks);
    // An accent that is still playing as the pose is released plays out.
    if (active) {
      cancelAll(tracks);
      tracks = [];
      if (motion.holdAccent) {
        const accent = collect(motion.holdAccent);
        const playing = startAll(accent, accent.map((track) => track.keyframes));
        tracks = playing;
        // It ends on the static artwork, so dropping it changes nothing on screen.
        releaseWhenDone(playing, () => {
          if (tracks !== playing) return;
          cancelAll(playing);
          tracks = [];
        });
      }
    }
    holdTracks = holds.map(({ element, transform, pivot }, index) => {
      prepareTransform(element, { pivot });
      return element.animate([{ transform: poses[index] }, { transform: active ? transform : 'none' }], {
        duration: motion.hold?.duration,
        fill: 'both',
        easing: MOTION_DEFAULTS.holdEasing,
      });
    });
    if (!active) {
      const releasing = holdTracks;
      releaseWhenDone(releasing, () => {
        if (holdTracks !== releasing) return;
        cancelAll(releasing);
        holdTracks = [];
      });
    }
    return true;
  };

  const requestPlay = (trigger: Trigger) => {
    // Focus or a click can scroll the icon into view before the observer reports it.
    if (!isOnScreen(svg)) return;
    visible = true;
    visibilityConfirmedAt = performance.now();
    if ((trigger !== 'click' || fineHover.matches) && setHoverPose(true)) return;
    const now = performance.now();
    const pairedClick =
      trigger === 'click' &&
      (lastTrigger === 'enter' || lastTrigger === 'focus') &&
      now - lastTriggerAt < PAIRED_CLICK_WINDOW;
    if (pairedClick) return;
    const before = generation;
    playOnce(trigger === 'enter' || trigger === 'click');
    if (generation !== before) {
      lastTrigger = trigger;
      lastTriggerAt = now;
    }
  };

  // Looping repeats the motion back to back, alternating direction for frame
  // motions, or rests between cycles when the motion asks for it.
  const scheduleCycle = (delay: number, looped: number) => {
    loopDeadline = performance.now() + delay;
    loopTimer = setTimeout(() => {
      loopTimer = undefined;
      loopDeadline = null;
      if (looped === generation && canPlay()) playCycle(looped);
    }, delay);
  };
  const playCycle = (looped: number) => {
    cancelAll(tracks);
    const build = collect(motion.build);
    tracks = startAll(build, build.map((track) => track.keyframes));
    const length = Math.max(...build.map((track) => track.duration));
    scheduleCycle(length + (motion.loopDelay ?? 0), looped);
  };
  const startLoop = () => {
    if (document.visibilityState === 'hidden' || !visible || reducedMotion.matches) return;
    const build = collect(motion.build);
    if (!build.length) return;
    reset();
    kind = 'loop';
    if (motion.loopDelay !== undefined) {
      playCycle(generation);
      return;
    }
    tracks = startAll(
      build,
      build.map((track) => track.keyframes),
      { iterations: Infinity, direction: motion.frames ? 'alternate' : 'normal' },
    );
  };

  const onVisibility = (entry: IntersectionObserverEntry) => {
    // A hover or click may have confirmed the icon on screen after this entry was queued.
    if (entry.time < visibilityConfirmedAt || entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    if (!visible) reset();
    else if (looping) startLoop();
    else if (appearing) appear();
  };

  // A hidden tab pauses whatever is playing and picks it up again on return.
  const onDocumentVisibility = () => {
    if (document.visibilityState === 'hidden') {
      if (!kind || suspended) return;
      const playing = feedback ? [feedback] : [...tracks, ...frameTracks, ...holdTracks];
      const running = playing.filter((track) => track.playState === 'running');
      const delay = loopDeadline === null ? null : Math.max(0, loopDeadline - performance.now());
      suspended = { generation, running, delay };
      running.forEach((track) => track.pause());
      clearTimeout(loopTimer);
      loopTimer = undefined;
      loopDeadline = null;
      return;
    }
    const paused = suspended;
    suspended = null;
    if (paused && paused.generation === generation && canPlay()) {
      paused.running.forEach((track) => track.play());
      if (paused.delay !== null) scheduleCycle(paused.delay, generation);
    } else if (!kind && visible && looping) {
      startLoop();
    } else if (!kind && visible && appearing) {
      appear();
    }
  };

  const onReducedMotion = () => {
    reset();
    if (looping && visible) startLoop();
  };

  const onPointerEnter = (event: PointerEvent) => {
    if (fineHover.matches && event.pointerType !== 'touch') requestPlay('enter');
  };
  const onPointerLeave = () => {
    setHoverPose(false);
  };
  const onFocusIn = () => requestPlay('focus');
  const onFocusOut = (event: FocusEvent) => {
    if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
    setHoverPose(false);
  };
  const onClick = () => requestPlay('click');

  const stopObserving = observeVisibility(svg, onVisibility);
  document.addEventListener('visibilitychange', onDocumentVisibility);
  reducedMotion.addEventListener('change', onReducedMotion);
  if (!looping) {
    target.addEventListener('pointerenter', onPointerEnter as EventListener);
    target.addEventListener('pointerleave', onPointerLeave);
    target.addEventListener('focusin', onFocusIn);
    target.addEventListener('focusout', onFocusOut as EventListener);
    target.addEventListener('click', onClick);
    // An icon that appears under the pointer, such as a toggled chevron,
    // takes its hover pose without waiting for the pointer to leave and return.
    if (canHold && fineHover.matches && target.matches(':hover') && isOnScreen(svg)) {
      visible = true;
      visibilityConfirmedAt = performance.now();
      setHoverPose(true);
    }
  }
  // An icon already on screen plays before it is first painted, so a motion
  // that starts away from the static artwork does not flash it first.
  if (appearing && isOnScreen(svg)) {
    visible = true;
    visibilityConfirmedAt = performance.now();
    appear();
  }
  return () => {
    stopObserving();
    document.removeEventListener('visibilitychange', onDocumentVisibility);
    reducedMotion.removeEventListener('change', onReducedMotion);
    target.removeEventListener('pointerenter', onPointerEnter as EventListener);
    target.removeEventListener('pointerleave', onPointerLeave);
    target.removeEventListener('focusin', onFocusIn);
    target.removeEventListener('focusout', onFocusOut as EventListener);
    target.removeEventListener('click', onClick);
    reset();
  };
}
