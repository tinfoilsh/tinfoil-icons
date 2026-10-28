import { IconMotion, MotionContext, MotionKeyframe } from './types';

// Each icon has its own choreography; they share these timings and curves.
const DURATION = {
  default: 2400,
  chat: 1700,
  writing: 1600,
  directional: 2100,
  codeExpand: 3100,
  lock: 1200,
  lockRoundTrip: 2400,
  spring: 1800,
  sidebarOpen: 1800,
  sidebarClose: 2100,
};

const EASING = {
  response: 'cubic-bezier(0.23, 1, 0.32, 1)',
  movement: 'cubic-bezier(0.77, 0, 0.175, 1)',
  directional: 'cubic-bezier(0.65, 0, 0.35, 1)',
  directionalReturn: 'cubic-bezier(0.45, 0, 0.25, 1)',
  settle: 'cubic-bezier(0.4, 0, 0.2, 1)',
  oscillation: 'cubic-bezier(0.45, 0, 0.55, 1)',
  step: 'steps(1, end)',
};

export const MOTION_DEFAULTS = {
  duration: DURATION.default,
  easing: EASING.movement,
  feedbackDuration: 200,
};

const NUDGE_COUNT = 3;
const NUDGE_RECOIL = -0.16;
const CODE_PULL_COUNT = 3;
const HEM_FRAME_COUNT = 13;
const FRAME_SPAN = 0.85;
const LOOP_REST = 1050;
const LOCK_OPEN_HOLD_FRAMES = 2;

const SPRING = {
  mass: 1,
  stiffness: 100,
  damping: 10,
  settleSeconds: 1,
  samples: 60,
};

// Opening plays the start of each motion up to its peak and holds there, so
// its duration is the time the full cycle takes to reach that peak.
const OPEN_DURATION = {
  directional: DURATION.directional * 0.12,
  chat: DURATION.chat * 0.245,
  blink: DURATION.default * 0.14,
  codeExpand: DURATION.codeExpand * (0.82 / (CODE_PULL_COUNT * 2)),
  checkPop: DURATION.default * 0.18,
  smile: DURATION.default * 0.24,
  ghost: DURATION.default * 0.26,
  lift: DURATION.default * 0.22,
  spring: 700,
  sidebarOpen: DURATION.sidebarOpen * 0.245,
  sidebarClose: DURATION.sidebarClose * 0.245,
  stop: DURATION.spring * 0.18,
  thumbtack: DURATION.default * 0.2,
  tools: 640,
  writing: DURATION.writing * 0.56,
};
const CURSOR_BLINK_PERIOD = DURATION.default * 0.28;
const HEM_FLUTTER_PERIOD = (DURATION.default / (HEM_FRAME_COUNT - 1)) * 2;
const PLUS_OPEN_SCALE = 1.15;

const LENGTH_PATTERN = /(-?[\d.]+)px/g;

function scaleLengths(transform: string, factor: number) {
  return transform.replace(
    LENGTH_PATTERN,
    (_, value: string) => `${Number((Number(value) * factor).toFixed(4))}px`,
  );
}

// Moves out, holds, and returns.
function lift(context: MotionContext, element: SVGElement | null, peak: string) {
  context.animate(element, [
    { transform: 'none', offset: 0, easing: EASING.response },
    { transform: peak, offset: 0.22 },
    { transform: peak, offset: 0.38 },
    { transform: 'none', offset: 0.68 },
    { transform: 'none', offset: 1 },
  ]);
}

// Repeated nudges in the icon's direction, each with a small recoil.
function nudge(context: MotionContext, element: SVGElement | null, peak: string) {
  const recoil = scaleLengths(peak, NUDGE_RECOIL);
  const keyframes: MotionKeyframe[] = [{ transform: 'none', offset: 0 }];
  for (let index = 0; index < NUDGE_COUNT; index++) {
    const start = index * 0.29;
    keyframes.push(
      { transform: peak, offset: start + 0.12, easing: EASING.directionalReturn },
      { transform: recoil, offset: start + 0.235, easing: EASING.settle },
      { transform: 'none', offset: start + 0.29, easing: EASING.settle },
    );
  }
  keyframes.push({ transform: 'none', offset: 1 });
  context.animate(element, keyframes);
}

// Pulls back and forth with a decaying amplitude.
function oscillate(
  context: MotionContext,
  element: SVGElement | null,
  peak: string,
  count: number,
  duration: number,
) {
  const keyframes: MotionKeyframe[] = [];
  for (let index = 0; index <= count * 2; index++) {
    keyframes.push({
      transform:
        index % 2 ? scaleLengths(peak, 1 - 0.2 * Math.floor(index / 2)) : 'none',
      offset: (index / (count * 2)) * 0.82,
      easing: EASING.oscillation,
    });
  }
  keyframes.push({ transform: 'none', offset: 1 });
  context.animate(element, keyframes, { duration });
}

// Samples a damped spring once; the browser interpolates between samples.
function spring(context: MotionContext, element: SVGElement | null, amplitude: number) {
  const { mass, stiffness, damping, settleSeconds, samples } = SPRING;
  const decay = damping / (2 * mass);
  const frequency = Math.sqrt(stiffness / mass - decay * decay);
  const peakTime = Math.atan(frequency / decay) / frequency;
  const peak = Math.exp(-decay * peakTime) * Math.sin(frequency * peakTime);
  const keyframes: MotionKeyframe[] = [];
  for (let index = 0; index <= samples; index++) {
    const time = (index / samples) * settleSeconds;
    const tail = Math.max(0, Math.min(1, (time - 0.75) / 0.25));
    const taper = 1 - tail * tail * (3 - 2 * tail);
    const response =
      ((Math.exp(-decay * time) * Math.sin(frequency * time)) / peak) * taper;
    keyframes.push({
      transform: `scale(${1 + amplitude * response})`,
      offset: (time * 1000) / DURATION.spring,
      easing: 'linear',
    });
  }
  keyframes.push({ transform: 'scale(1)', offset: 1, easing: 'linear' });
  context.animate(element, keyframes, { duration: DURATION.spring });
}

const BLINK_OFFSETS = {
  single: [0, 0.03, 0.07, 0.14, 1],
  double: [0, 0.03, 0.07, 0.14, 0.25, 0.29, 0.38, 1],
  // A blink, then a second one late in the cycle.
  curious: [0, 0.02, 0.06, 0.12, 0.75, 0.79, 0.85, 1],
};

function blink(
  context: MotionContext,
  element: SVGElement | null,
  pattern: keyof typeof BLINK_OFFSETS = 'single',
) {
  const offsets = BLINK_OFFSETS[pattern];
  const scales =
    pattern === 'single' ? [1, 1, 0.08, 1, 1] : [1, 1, 0.08, 1, 1, 0.08, 1, 1];
  context.animate(
    element,
    scales.map((scale, index) => ({
      transform: `scaleY(${scale})`,
      offset: offsets[index],
    })),
  );
}

// A terminal cursor switches state rather than fading through grey.
function cursorBlink(context: MotionContext, element: SVGElement | null) {
  context.animate(
    element,
    [
      { opacity: 1, offset: 0 },
      { opacity: 0, offset: 0.06 },
      { opacity: 1, offset: 0.2 },
      { opacity: 0, offset: 0.34 },
      { opacity: 1, offset: 0.48 },
      { opacity: 1, offset: 1 },
    ].map((keyframe) => ({ ...keyframe, easing: EASING.step })),
  );
}

/**
 * Shows one frame at a time without blending. `order` lists frame indices in
 * play order; the last one is held to the end.
 */
function stepFrames(
  context: MotionContext,
  frames: SVGElement[],
  order: number[],
  {
    duration,
    span,
    iterations,
  }: { duration: number; span: number; iterations?: number },
) {
  const last = order[order.length - 1];
  frames.forEach((frame, frameIndex) => {
    const keyframes: MotionKeyframe[] = order.map((index, step) => ({
      opacity: index === frameIndex ? 1 : 0,
      offset: (step / (order.length - 1)) * span,
      easing: EASING.step,
    }));
    keyframes.push({ opacity: last === frameIndex ? 1 : 0, offset: 1, easing: EASING.step });
    context.animate(frame, keyframes, { duration, iterations });
  });
}

function range(count: number) {
  return Array.from({ length: count }, (_, index) => index);
}

// Moves to `pose` and stays there, optionally starting after a fraction of
// the open duration.
function openTo(
  context: MotionContext,
  element: SVGElement | null,
  pose: string,
  { start = 0, easing }: { start?: number; easing?: string } = {},
) {
  const keyframes: MotionKeyframe[] = [{ transform: 'none', offset: 0 }];
  if (start > 0) keyframes.push({ transform: 'none', offset: start });
  keyframes[keyframes.length - 1].easing = easing;
  keyframes.push({ transform: pose, offset: 1 });
  context.animate(element, keyframes);
}

// One blink spanning the open duration; it plays again when the icon closes.
function openBlink(context: MotionContext, element: SVGElement | null, start: number, end: number) {
  context.animate(element, [
    { transform: 'scaleY(1)', offset: 0 },
    { transform: 'scaleY(1)', offset: start },
    { transform: 'scaleY(0.08)', offset: (start + end) / 2 },
    { transform: 'scaleY(1)', offset: end },
    { transform: 'scaleY(1)', offset: 1 },
  ]);
}

// Settles on `target` the way the plus icon's spring does, overshooting first.
function springTo(context: MotionContext, element: SVGElement | null, target: number) {
  const { mass, stiffness, damping, samples } = SPRING;
  const natural = Math.sqrt(stiffness / mass);
  const ratio = damping / (2 * Math.sqrt(stiffness * mass));
  const damped = natural * Math.sqrt(1 - ratio * ratio);
  const keyframes: MotionKeyframe[] = [];
  for (let index = 0; index <= samples; index++) {
    const time = (index / samples) * (OPEN_DURATION.spring / 1000);
    const progress =
      index === samples
        ? 1
        : 1 -
          Math.exp(-ratio * natural * time) *
            (Math.cos(damped * time) + ((ratio * natural) / damped) * Math.sin(damped * time));
    keyframes.push({
      transform: `scale(${1 + (target - 1) * progress})`,
      offset: index / samples,
      easing: 'linear',
    });
  }
  context.animate(element, keyframes);
}

// Steps through `order` once, spending the demo's time on each frame.
function openFrames(context: MotionContext, frames: SVGElement[], order: number[]) {
  const frameTime = (DURATION.lock * FRAME_SPAN) / frames.length;
  stepFrames(context, frames, order, {
    duration: frameTime * (order.length - 1),
    span: 1,
  });
}

// Plays each frame once, ending on the last, which is the static artwork.
// Opening steps back from the static artwork to the first frame.
function frameSequence(): IconMotion {
  return {
    parts: ['frame'],
    build(context) {
      const frames = context.parts('frame');
      const order = range(frames.length);
      stepFrames(context, frames, order, {
        duration: DURATION.lock,
        span: ((order.length - 1) / order.length) * FRAME_SPAN,
      });
    },
    open: {
      duration: DURATION.lock,
      build(context) {
        const frames = context.parts('frame');
        openFrames(context, frames, range(frames.length).reverse());
      },
    },
  };
}

// Whole-icon distances are in artwork units, 0.3 of the demo's 80px preview
// pixels, so they look the same at every size.
function directional(x: number, y: number): IconMotion {
  return {
    parts: [],
    duration: DURATION.directional,
    easing: EASING.directional,
    loopDelay: LOOP_REST,
    build(context) {
      nudge(context, context.icon, `translate(${x * 0.9}px, ${y * 0.9}px)`);
    },
    open: {
      duration: OPEN_DURATION.directional,
      easing: EASING.directional,
      build(context) {
        openTo(context, context.icon, `translate(${x * 0.9}px, ${y * 0.9}px)`);
      },
    },
  };
}

export const arrowDown = directional(0, 1);
export const arrowLeft = directional(-1, 0);
export const arrowRight = directional(1, 0);
export const arrowUp = directional(0, -1);
export const chevronDown = directional(0, 1);
export const chevronLeft = directional(-1, 0);
export const chevronRight = directional(1, 0);
export const chevronUp = directional(0, -1);

// The front bubble and the cutout it leaves in the back bubble move together.
export const chat2: IconMotion = {
  parts: ['front', 'cutout', 'back'],
  duration: DURATION.chat,
  build(context) {
    const front: MotionKeyframe[] = [
      { transform: 'none', offset: 0, easing: EASING.response },
      { transform: 'translate(-0.85px, -0.85px)', offset: 0.22 },
      { transform: 'translate(-0.85px, -0.85px)', offset: 0.38 },
      { transform: 'none', offset: 0.68 },
      { transform: 'none', offset: 1 },
    ];
    context.animate(context.part('front'), front);
    context.animate(context.part('cutout'), front);
    context.animate(context.part('back'), [
      { transform: 'none', offset: 0 },
      { transform: 'none', offset: 0.025, easing: EASING.response },
      { transform: 'translate(0.85px, 0.85px)', offset: 0.245 },
      { transform: 'translate(0.85px, 0.85px)', offset: 0.405 },
      { transform: 'none', offset: 0.705 },
      { transform: 'none', offset: 1 },
    ]);
  },
  open: {
    duration: OPEN_DURATION.chat,
    build(context) {
      const front = { easing: EASING.response };
      openTo(context, context.part('front'), 'translate(-0.85px, -0.85px)', front);
      openTo(context, context.part('cutout'), 'translate(-0.85px, -0.85px)', front);
      openTo(context, context.part('back'), 'translate(0.85px, 0.85px)', {
        start: 0.025 / 0.245,
        easing: EASING.response,
      });
    },
  },
};

export const cloudFace: IconMotion = {
  parts: ['left-eye', 'right-eye'],
  build(context) {
    blink(context, context.part('left-eye'), 'double');
    blink(context, context.part('right-eye'), 'double');
  },
  open: {
    duration: OPEN_DURATION.blink,
    build(context) {
      openBlink(context, context.part('left-eye'), 0.03 / 0.14, 1);
      openBlink(context, context.part('right-eye'), 0.03 / 0.14, 1);
    },
  },
};

export const code: IconMotion = {
  parts: ['cursor'],
  build(context) {
    cursorBlink(context, context.part('cursor'));
  },
  open: {
    duration: 0,
    build() {},
    whileOpen(context) {
      context.animate(
        context.part('cursor'),
        [
          { opacity: 1, offset: 0, easing: EASING.step },
          { opacity: 0, offset: 0.5, easing: EASING.step },
          { opacity: 0, offset: 1 },
        ],
        { duration: CURSOR_BLINK_PERIOD, iterations: Infinity },
      );
    },
  },
};

export const code2: IconMotion = {
  parts: ['left-bracket', 'right-bracket'],
  build(context) {
    oscillate(context, context.part('right-bracket'), 'translateX(0.8px)', CODE_PULL_COUNT, DURATION.codeExpand);
    oscillate(context, context.part('left-bracket'), 'translateX(-0.8px)', CODE_PULL_COUNT, DURATION.codeExpand);
  },
  open: {
    duration: OPEN_DURATION.codeExpand,
    easing: EASING.oscillation,
    build(context) {
      openTo(context, context.part('right-bracket'), 'translateX(0.8px)');
      openTo(context, context.part('left-bracket'), 'translateX(-0.8px)');
    },
  },
};

// The check pops while the chip pulses, on one shared cycle.
export const cpuCheckmark: IconMotion = {
  parts: ['check'],
  build(context) {
    context.animate(context.part('check'), [
      { transform: 'scale(1)', offset: 0 },
      { transform: 'scale(0.9)', offset: 0.06, easing: EASING.response },
      { transform: 'scale(1.06)', offset: 0.18 },
      { transform: 'scale(1)', offset: 0.32 },
      { transform: 'scale(1)', offset: 1 },
    ]);
    context.animate(context.icon, [
      { transform: 'scale(1)', offset: 0, easing: EASING.response },
      { transform: 'scale(1.09)', offset: 0.135 },
      { transform: 'scale(1.09)', offset: 0.195 },
      { transform: 'scale(1)', offset: 0.435 },
      { transform: 'scale(1)', offset: 1 },
    ]);
  },
  open: {
    duration: OPEN_DURATION.checkPop,
    build(context) {
      context.animate(context.part('check'), [
        { transform: 'scale(1)', offset: 0 },
        { transform: 'scale(0.9)', offset: 0.06 / 0.18, easing: EASING.response },
        { transform: 'scale(1.06)', offset: 1 },
      ]);
      context.animate(context.icon, [
        { transform: 'scale(1)', offset: 0, easing: EASING.response },
        { transform: 'scale(1.09)', offset: 0.135 / 0.18 },
        { transform: 'scale(1.09)', offset: 1 },
      ]);
    },
  },
};

export const cpuSmile: IconMotion = {
  parts: ['left-eye', 'right-eye', 'mouth'],
  build(context) {
    blink(context, context.part('left-eye'));
    blink(context, context.part('right-eye'));
    context.animate(context.part('mouth'), [
      { transform: 'none', offset: 0 },
      { transform: 'none', offset: 0.12, easing: EASING.response },
      { transform: 'translateY(-0.25px)', offset: 0.24 },
      { transform: 'none', offset: 0.48 },
      { transform: 'none', offset: 1 },
    ]);
  },
  open: {
    duration: OPEN_DURATION.smile,
    build(context) {
      openBlink(context, context.part('left-eye'), 0.03 / 0.24, 0.14 / 0.24);
      openBlink(context, context.part('right-eye'), 0.03 / 0.24, 0.14 / 0.24);
      openTo(context, context.part('mouth'), 'translateY(-0.25px)', {
        start: 0.5,
        easing: EASING.response,
      });
    },
  },
};

// Floats while its hem flutters and its eyes look around and blink.
export const ghost2: IconMotion = {
  parts: ['hem', 'left-look', 'right-look', 'left-eye', 'right-eye'],
  build(context) {
    stepFrames(context, context.parts('hem'), range(HEM_FRAME_COUNT).map((index) => index % 2), {
      duration: DURATION.default,
      span: 1,
    });
    for (const side of ['left', 'right']) {
      context.animate(context.part(`${side}-look`), [
        { transform: 'translateX(0)', offset: 0 },
        { transform: 'translateX(0)', offset: 0.16 },
        { transform: 'translateX(-0.7px)', offset: 0.26 },
        { transform: 'translateX(-0.7px)', offset: 0.38 },
        { transform: 'translateX(0.7px)', offset: 0.52 },
        { transform: 'translateX(0.7px)', offset: 0.64 },
        { transform: 'translateX(0)', offset: 0.74 },
        { transform: 'translateX(0)', offset: 1 },
      ]);
      blink(context, context.part(`${side}-eye`), 'curious');
    }
    context.animate(context.icon, [
      { transform: 'translateY(0)', offset: 0 },
      { transform: 'translateY(-0.42px)', offset: 0.4 },
      { transform: 'translateY(-0.42px)', offset: 0.56 },
      { transform: 'translateY(0)', offset: 1 },
    ]);
  },
  // Rises and looks aside, its hem fluttering for as long as it stays open.
  open: {
    duration: OPEN_DURATION.ghost,
    build(context) {
      openTo(context, context.icon, 'translateY(-0.42px)');
      for (const side of ['left', 'right']) {
        openTo(context, context.part(`${side}-look`), 'translateX(-0.7px)', { start: 0.16 / 0.26 });
      }
    },
    whileOpen(context) {
      stepFrames(context, context.parts('hem'), [0, 1], {
        duration: HEM_FLUTTER_PERIOD,
        span: 0.5,
        iterations: Infinity,
      });
    },
  },
};

export const lockLocked = frameSequence();
export const lockOpened = frameSequence();
export const lockUnlocked = frameSequence();

// Swings open from the locked artwork, holds, and swings closed again.
export const lockOpening: IconMotion = {
  parts: ['frame'],
  build(context) {
    const frames = context.parts('frame');
    const forward = range(frames.length);
    const last = frames.length - 1;
    const order = [
      ...forward,
      ...Array<number>(LOCK_OPEN_HOLD_FRAMES).fill(last),
      ...forward.slice(0, -1).reverse(),
    ];
    stepFrames(context, frames, order, {
      duration: DURATION.lockRoundTrip,
      span: ((order.length - 1) / order.length) * FRAME_SPAN,
    });
  },
  open: {
    duration: DURATION.lock,
    build(context) {
      const frames = context.parts('frame');
      openFrames(context, frames, range(frames.length));
    },
  },
};

export const person: IconMotion = {
  parts: ['head'],
  build(context) {
    lift(context, context.part('head'), 'translateY(-1px)');
  },
  open: {
    duration: OPEN_DURATION.lift,
    build(context) {
      openTo(context, context.part('head'), 'translateY(-1px)', { easing: EASING.response });
    },
  },
};

export const plus: IconMotion = {
  parts: [],
  build(context) {
    spring(context, context.icon, 0.22);
  },
  open: {
    duration: OPEN_DURATION.spring,
    build(context) {
      springTo(context, context.icon, PLUS_OPEN_SCALE);
    },
  },
};

export const scholar: IconMotion = {
  parts: ['head'],
  build(context) {
    lift(context, context.part('head'), 'translateY(-1.4px)');
  },
  open: {
    duration: OPEN_DURATION.lift,
    build(context) {
      openTo(context, context.part('head'), 'translateY(-1.4px)', { easing: EASING.response });
    },
  },
};

// The divider leads and the chevron follows a little behind it.
function sidebar(travel: number, duration: number, openDuration: number): IconMotion {
  return {
    parts: ['divider', 'chevron'],
    build(context) {
      [context.part('divider'), context.part('chevron')].forEach((element, index) => {
        const distance = travel * (index ? 0.65 : 1);
        const lead = index ? 0.025 : 0;
        context.animate(
          element,
          [
            { transform: 'translateX(0)', offset: 0 },
            { transform: 'translateX(0)', offset: lead, easing: EASING.response },
            { transform: `translateX(${distance}px)`, offset: 0.22 + lead },
            { transform: `translateX(${distance}px)`, offset: 0.4 + lead },
            { transform: 'translateX(0)', offset: 0.7 },
            { transform: 'translateX(0)', offset: 1 },
          ],
          { duration },
        );
      });
    },
    open: {
      duration: openDuration,
      build(context) {
        openTo(context, context.part('divider'), `translateX(${travel}px)`, {
          easing: EASING.response,
        });
        openTo(context, context.part('chevron'), `translateX(${travel * 0.65}px)`, {
          start: 0.025 / 0.245,
          easing: EASING.response,
        });
      },
    },
  };
}

export const sidebarClose = sidebar(1.5, DURATION.sidebarClose, OPEN_DURATION.sidebarClose);
export const sidebarOpen = sidebar(-2, DURATION.sidebarOpen, OPEN_DURATION.sidebarOpen);

export const stop: IconMotion = {
  parts: [],
  duration: DURATION.spring,
  build(context) {
    context.animate(context.icon, [
      { transform: 'scale(1)', offset: 0, easing: EASING.response },
      { transform: 'scale(1.09)', offset: 0.18 },
      { transform: 'scale(1.09)', offset: 0.26 },
      { transform: 'scale(1)', offset: 0.58 },
      { transform: 'scale(1)', offset: 1 },
    ]);
  },
  open: {
    duration: OPEN_DURATION.stop,
    build(context) {
      openTo(context, context.icon, 'scale(1.09)', { easing: EASING.response });
    },
  },
};

export const thumbtack: IconMotion = {
  parts: [],
  build(context) {
    context.animate(context.icon, [
      { transform: 'none', offset: 0 },
      { transform: 'scale(0.94)', offset: 0.08, easing: EASING.response },
      { transform: 'translateY(-0.24px) scale(1.035)', offset: 0.2 },
      { transform: 'translateY(0.03px) scale(0.995)', offset: 0.34 },
      { transform: 'none', offset: 0.48 },
      { transform: 'none', offset: 1 },
    ]);
  },
  // Pressed in, then popped up and held.
  open: {
    duration: OPEN_DURATION.thumbtack,
    build(context) {
      context.animate(context.icon, [
        { transform: 'none', offset: 0 },
        { transform: 'scale(0.94)', offset: 0.08 / 0.2, easing: EASING.response },
        { transform: 'translateY(-0.24px) scale(1.035)', offset: 1 },
      ]);
    },
  },
};

// Each tile pops in turn.
export const tools: IconMotion = {
  parts: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
  build(context) {
    ['top-left', 'top-right', 'bottom-left', 'bottom-right'].forEach((name, index) => {
      const start = (index * 80) / DURATION.default;
      context.animate(context.part(name), [
        { transform: 'scale(1)', offset: 0 },
        { transform: 'scale(1)', offset: start, easing: EASING.response },
        { transform: 'scale(1.1)', offset: start + 160 / DURATION.default },
        { transform: 'scale(1)', offset: start + 400 / DURATION.default },
        { transform: 'scale(1)', offset: 1 },
      ]);
    });
  },
  // The tiles ripple on opening and again, in reverse, on closing.
  open: {
    duration: OPEN_DURATION.tools,
    build(context) {
      ['top-left', 'top-right', 'bottom-left', 'bottom-right'].forEach((name, index) => {
        const start = (index * 80) / OPEN_DURATION.tools;
        context.animate(context.part(name), [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: start, easing: EASING.response },
          { transform: 'scale(1.1)', offset: start + 160 / OPEN_DURATION.tools },
          { transform: 'scale(1)', offset: start + 400 / OPEN_DURATION.tools },
          { transform: 'scale(1)', offset: 1 },
        ]);
      });
    },
  },
};

export const writing: IconMotion = {
  parts: ['pen'],
  duration: DURATION.writing,
  build(context) {
    context.animate(context.part('pen'), [
      { transform: 'none', offset: 0 },
      { transform: 'translate(-0.45px, 0.45px)', offset: 0.14 },
      { transform: 'translate(0.2px, -0.2px)', offset: 0.27 },
      { transform: 'translate(-0.25px, 0.25px)', offset: 0.39, easing: EASING.response },
      { transform: 'translate(1px, -1px)', offset: 0.56 },
      { transform: 'translate(1px, -1px)', offset: 0.66 },
      { transform: 'none', offset: 0.88 },
      { transform: 'none', offset: 1 },
    ]);
  },
  // Scribbles, then lifts the pen and holds it up.
  open: {
    duration: OPEN_DURATION.writing,
    build(context) {
      context.animate(context.part('pen'), [
        { transform: 'none', offset: 0 },
        { transform: 'translate(-0.45px, 0.45px)', offset: 0.14 / 0.56 },
        { transform: 'translate(0.2px, -0.2px)', offset: 0.27 / 0.56 },
        { transform: 'translate(-0.25px, 0.25px)', offset: 0.39 / 0.56, easing: EASING.response },
        { transform: 'translate(1px, -1px)', offset: 1 },
      ]);
    },
  },
};
