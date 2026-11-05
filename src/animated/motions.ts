import { HoldPose, IconMotion, MotionContext, MotionKeyframe } from './types';

// Each icon has its own choreography; they share these timings and curves.
const DURATION = {
  default: 2400,
  hold: 1800,
  directional: 1000,
  frames: 600,
  short: 1200,
  draw: 800,
  quick: 650,
  folder: 150,
};

const EASING = {
  response: 'cubic-bezier(0.23, 1, 0.32, 1)',
  movement: 'cubic-bezier(0.77, 0, 0.175, 1)',
  directional: 'cubic-bezier(0.65, 0, 0.35, 1)',
  step: 'steps(1, end)',
  linear: 'linear',
};

export const MOTION_DEFAULTS = {
  duration: DURATION.default,
  easing: EASING.movement,
  holdEasing: EASING.response,
  feedbackDuration: 200,
};

// How long a hovered icon takes to reach its pose, and to release it.
const HOLD_RESPONSE = {
  default: 200,
  directional: 160,
  tools: 500,
};
// Played once, a hover pose is reached, held, released, and settled at these
// points of the motion.
const HOLD_TIMELINE = { reach: 0.18, release: 0.5, settle: 0.7 };
const ROUND_TRIP_HOLD = DURATION.hold * (HOLD_TIMELINE.release - HOLD_TIMELINE.reach);
const LOOP_REST = 1050;
// A frame sequence spends this share of its duration stepping; the last frame
// holds for the rest.
const FRAME_SPAN = 0.85;
const HEM_FRAME_COUNT = 13;
// Whole-icon distances were drawn in 80px preview pixels on a 24-unit grid.
const WHOLE_ICON_UNITS = 24 / 80;
// Arrows move to the edge of the padded viewBox; the narrower chevrons go further.
const ARROW_TRAVEL = 2;
const CHEVRON_TRAVEL = 3;
const SLIDER_TRAVEL = [-9, 7, -3];
const WAVE_STAGGER = 0.14;
const LEG_SWING = 13;
const LEG_SETTLE = 10;

function units(previewPixels: number) {
  return Number((previewPixels * WHOLE_ICON_UNITS).toFixed(4));
}

function range(count: number) {
  return Array.from({ length: count }, (_, index) => index);
}

// Holds `poses` while hovered or focused. Played once, it moves to them, holds,
// and returns.
function hold(poses: HoldPose[], response = HOLD_RESPONSE.default): Pick<IconMotion, 'build' | 'hold'> {
  return {
    hold: { poses, duration: response },
    build(context) {
      for (const { part, transform } of poses) {
        context.animate(
          part ? context.part(part) : context.icon,
          [
            { transform: 'none', offset: 0, easing: EASING.response },
            { transform, offset: HOLD_TIMELINE.reach },
            { transform, offset: HOLD_TIMELINE.release },
            { transform: 'none', offset: HOLD_TIMELINE.settle },
            { transform: 'none', offset: 1 },
          ],
          { duration: DURATION.hold },
        );
      }
    },
  };
}

/** One frame shown from `at` milliseconds; `null` shows none of them. */
type FrameStep = { frame: number | null; at: number };

// Shows one frame at a time without blending.
function stepFrames(context: MotionContext, frames: SVGElement[], steps: FrameStep[], duration: number) {
  const last = steps[steps.length - 1];
  frames.forEach((element, index) => {
    const keyframes: MotionKeyframe[] = steps.map(({ frame, at }) => ({
      opacity: frame === index ? 1 : 0,
      offset: at / duration,
      easing: EASING.step,
    }));
    if (last.at < duration) keyframes.push({ opacity: last.frame === index ? 1 : 0, offset: 1 });
    context.animate(element, keyframes, { duration });
  });
}

// Steps through `order` at an even pace and holds the last frame.
function evenSteps(order: number[], duration: number): FrameStep[] {
  return order.map((frame, index) => ({ frame, at: (index / order.length) * FRAME_SPAN * duration }));
}

function roundTripDuration(duration: number) {
  return duration * 2 + ROUND_TRIP_HOLD;
}

// Plays `steps` forward, holds the last frame as long as a hover pose is held,
// and plays them back.
function roundTrip(steps: FrameStep[], duration: number): FrameStep[] {
  const total = roundTripDuration(duration);
  const back = steps
    .slice(0, -1)
    .map(({ frame }, index) => ({ frame, at: total - steps[index + 1].at }))
    .reverse();
  return steps.concat(back);
}

// Steps once through every frame, ending on the last, which is the static artwork.
function frameSequence(): IconMotion {
  return {
    parts: ['frame'],
    frames: true,
    build(context) {
      const frames = context.parts('frame');
      stepFrames(context, frames, evenSteps(range(frames.length), DURATION.frames), DURATION.frames);
    },
  };
}

const BLINK = {
  single: { offsets: [0, 0.03, 0.07, 0.14, 1], scales: [1, 1, 0.08, 1, 1] },
  double: { offsets: [0, 0.03, 0.07, 0.14, 0.25, 0.29, 0.38, 1], scales: [1, 1, 0.08, 1, 1, 0.08, 1, 1] },
  // A blink, then a second one late in the motion.
  curious: { offsets: [0, 0.02, 0.06, 0.12, 0.75, 0.79, 0.85, 1], scales: [1, 1, 0.08, 1, 1, 0.08, 1, 1] },
};

function blink(context: MotionContext, element: SVGElement | null, pattern: keyof typeof BLINK) {
  const { offsets, scales } = BLINK[pattern];
  context.animate(
    element,
    scales.map((scale, index) => ({ transform: `scaleY(${scale})`, offset: offsets[index] })),
  );
}

// The mark pops while the whole icon pulses, on one shared timeline.
function markPop(context: MotionContext, mark: SVGElement | null) {
  context.animate(mark, [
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
}

// Hides the stroke, then reveals it again from the left.
function draw(context: MotionContext, element: SVGElement | null) {
  context.animate(
    element,
    [
      { opacity: 1, clipPath: 'inset(0 0% 0 0)', offset: 0 },
      { opacity: 0, clipPath: 'inset(0 0% 0 0)', offset: 0.07 },
      { opacity: 0, clipPath: 'inset(0 100% 0 0)', offset: 0.075 },
      { opacity: 1, clipPath: 'inset(0 100% 0 0)', offset: 0.09, easing: EASING.response },
      { opacity: 1, clipPath: 'inset(0 0% 0 0)', offset: 0.55 },
      { opacity: 1, clipPath: 'inset(0 0% 0 0)', offset: 1 },
    ],
    { duration: DURATION.draw },
  );
}

// Moves to the edge of the icon while hovered. Played once, it darts out and back.
function directional(x: number, y: number, travel: number): IconMotion {
  const pose = `translate(${x * travel}px, ${y * travel}px)`;
  const rest = 'translate(0px, 0px)';
  return {
    parts: [],
    duration: DURATION.directional,
    easing: EASING.directional,
    loopDelay: LOOP_REST,
    hold: { poses: [{ transform: pose }], duration: HOLD_RESPONSE.directional },
    build(context) {
      context.animate(context.icon, [
        { transform: rest, offset: 0, easing: EASING.response },
        { transform: pose, offset: 0.16 },
        { transform: pose, offset: 0.45, easing: EASING.response },
        { transform: rest, offset: 0.61 },
        { transform: rest, offset: 1 },
      ]);
    },
  };
}

export const arrowDown = directional(0, 1, ARROW_TRAVEL);
export const arrowLeft = directional(-1, 0, ARROW_TRAVEL);
export const arrowRight = directional(1, 0, ARROW_TRAVEL);
export const arrowUp = directional(0, -1, ARROW_TRAVEL);
export const chevronDown = directional(0, 1, CHEVRON_TRAVEL);
export const chevronLeft = directional(-1, 0, CHEVRON_TRAVEL);
export const chevronRight = directional(1, 0, CHEVRON_TRAVEL);
export const chevronUp = directional(0, -1, CHEVRON_TRAVEL);

// Each knob slides along its rail, taking the gap it leaves in the rail with it.
export const adjustmentToggle: IconMotion = {
  parts: ['knob-0', 'slot-0', 'knob-1', 'slot-1', 'knob-2', 'slot-2'],
  ...hold(
    SLIDER_TRAVEL.reduce<HoldPose[]>((poses, travel, index) => {
      const transform = `translateY(${travel}px)`;
      return poses.concat({ part: `knob-${index}`, transform }, { part: `slot-${index}`, transform });
    }, []),
  ),
};

// Each wave dims and returns, the outer one after the inner.
export const audio: IconMotion = {
  parts: ['inner-wave', 'outer-wave'],
  duration: DURATION.short,
  build(context) {
    ['inner-wave', 'outer-wave'].forEach((name, index) => {
      const delay = index * WAVE_STAGGER;
      context.animate(context.part(name), [
        { opacity: 1, offset: 0 },
        { opacity: 0.25, offset: 0.12 + delay },
        { opacity: 1, offset: 0.32 + delay },
        { opacity: 1, offset: 1 },
      ]);
    });
  },
};

// Each leg turns where it meets the body, in two alternating tripods.
const BUG_LEGS = [
  { part: 'lower-left-leg', origin: '100% 20%', direction: 1 },
  { part: 'lower-right-leg', origin: '0% 20%', direction: -1 },
  { part: 'upper-left-leg', origin: '100% 80%', direction: -1 },
  { part: 'upper-right-leg', origin: '0% 80%', direction: 1 },
  { part: 'middle-left-leg', origin: '100% 50%', direction: 1 },
  { part: 'middle-right-leg', origin: '0% 50%', direction: -1 },
];

export const bug: IconMotion = {
  parts: ['lower-left-leg', 'lower-right-leg', 'upper-left-leg', 'upper-right-leg', 'middle-left-leg', 'middle-right-leg'],
  duration: DURATION.short,
  build(context) {
    for (const { part, origin, direction } of BUG_LEGS) {
      const swing = direction * LEG_SWING;
      context.animate(
        context.part(part),
        [
          { transform: 'rotate(0deg)', offset: 0 },
          { transform: `rotate(${swing}deg)`, offset: 0.14 },
          { transform: `rotate(${-swing}deg)`, offset: 0.3 },
          { transform: `rotate(${direction * LEG_SETTLE}deg)`, offset: 0.46 },
          { transform: 'rotate(0deg)', offset: 0.65 },
          { transform: 'rotate(0deg)', offset: 1 },
        ],
        { origin },
      );
    }
  },
};

// The front bubble and the cutout it leaves in the back bubble move together.
export const chat2: IconMotion = {
  parts: ['front', 'cutout', 'back'],
  ...hold([
    { part: 'front', transform: 'translate(-0.85px, -0.85px)' },
    { part: 'cutout', transform: 'translate(-0.85px, -0.85px)' },
    { part: 'back', transform: 'translate(0.85px, 0.85px)' },
  ]),
};

export const cloudFace: IconMotion = {
  parts: ['left-eye', 'right-eye'],
  build(context) {
    blink(context, context.part('left-eye'), 'double');
    blink(context, context.part('right-eye'), 'double');
  },
};

// A terminal cursor switches state rather than fading through grey.
export const code: IconMotion = {
  parts: ['cursor'],
  build(context) {
    context.animate(
      context.part('cursor'),
      [
        { opacity: 1, offset: 0 },
        { opacity: 0, offset: 0.06 },
        { opacity: 1, offset: 0.2 },
        { opacity: 0, offset: 0.34 },
        { opacity: 1, offset: 0.48 },
        { opacity: 1, offset: 1 },
      ].map((keyframe) => ({ ...keyframe, easing: EASING.step })),
    );
  },
};

export const code2: IconMotion = {
  parts: ['right-bracket', 'left-bracket'],
  ...hold([
    { part: 'right-bracket', transform: 'translateX(2px)' },
    { part: 'left-bracket', transform: 'translateX(-2px)' },
  ]),
};

export const copy: IconMotion = {
  parts: ['back', 'front'],
  ...hold([
    { part: 'back', transform: 'translate(0.7px, -0.7px)' },
    { part: 'front', transform: 'translate(-0.7px, 0.7px)' },
  ]),
};

export const cpuCheckmark: IconMotion = {
  parts: ['check'],
  build(context) {
    markPop(context, context.part('check'));
  },
};

export const cpuSmile: IconMotion = {
  parts: ['left-eye', 'right-eye'],
  build(context) {
    blink(context, context.part('left-eye'), 'single');
    blink(context, context.part('right-eye'), 'single');
  },
};

export const externalLink: IconMotion = {
  parts: ['arrow'],
  ...hold([{ part: 'arrow', transform: 'translate(1px, -1px)' }]),
};

// The lid opens in three frames while hovered.
const FOLDER_STEPS: FrameStep[] = [
  { frame: null, at: 0 },
  { frame: 0, at: 0.12 * DURATION.folder },
  { frame: 1, at: 0.4 * DURATION.folder },
  { frame: 2, at: 0.68 * DURATION.folder },
];

export const folder: IconMotion = {
  parts: ['layer'],
  frames: true,
  build(context) {
    stepFrames(
      context,
      context.parts('layer'),
      roundTrip(FOLDER_STEPS, DURATION.folder),
      roundTripDuration(DURATION.folder),
    );
  },
  holdFrames(context) {
    stepFrames(context, context.parts('layer'), FOLDER_STEPS, DURATION.folder);
  },
};

// Floats while its hem flutters and its eyes look around and blink.
export const ghost2: IconMotion = {
  parts: ['hem', 'left-look', 'right-look', 'left-eye', 'right-eye'],
  build(context) {
    const flutter = range(HEM_FRAME_COUNT).map((index) => ({
      frame: index % 2,
      at: (index / (HEM_FRAME_COUNT - 1)) * DURATION.default,
    }));
    stepFrames(context, context.parts('hem'), flutter, DURATION.default);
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
      { transform: `translateY(${units(-1.4)}px)`, offset: 0.4 },
      { transform: `translateY(${units(-1.4)}px)`, offset: 0.56 },
      { transform: 'translateY(0)', offset: 1 },
    ]);
  },
};

// Flickers, lights up, and fades out again.
const LIGHT_LEVELS: Array<[offset: number, level: number]> = [
  [0, 0],
  [0.06, 0.2],
  [0.1, 0],
  [0.16, 1],
  [0.5, 1],
  [0.8, 0],
  [1, 0],
];

export const lightbulb: IconMotion = {
  parts: ['unlit', 'lit'],
  duration: DURATION.short,
  build(context) {
    context.animate(context.part('lit'), LIGHT_LEVELS.map(([offset, level]) => ({ offset, opacity: level })));
    context.animate(context.part('unlit'), LIGHT_LEVELS.map(([offset, level]) => ({ offset, opacity: 1 - level })));
  },
};

export const lockLocked = frameSequence();
export const lockOpened = frameSequence();
export const lockUnlocked = frameSequence();

// Rests locked, swings open while hovered, and swings shut when that ends.
export const lockOpening: IconMotion = {
  parts: ['frame'],
  frames: true,
  build(context) {
    const frames = context.parts('frame');
    const steps = evenSteps(range(frames.length), DURATION.frames);
    stepFrames(context, frames, roundTrip(steps, DURATION.frames), roundTripDuration(DURATION.frames));
  },
  holdFrames(context) {
    const frames = context.parts('frame');
    stepFrames(context, frames, evenSteps(range(frames.length), DURATION.frames), DURATION.frames);
  },
};

// The stand folds in under the capsule and back out.
export const microphone: IconMotion = {
  parts: ['stand'],
  frames: true,
  build(context) {
    const frames = context.parts('stand');
    stepFrames(context, frames, evenSteps(range(frames.length).concat(0), DURATION.frames), DURATION.frames);
  },
};

export const person: IconMotion = {
  parts: ['head'],
  ...hold([{ part: 'head', transform: 'translateY(-1px)' }]),
};

export const plus: IconMotion = {
  parts: [],
  ...hold([{ transform: 'scale(1.16)' }]),
};

// A half turn looks the same as where it started.
export const refreshTwoArrows: IconMotion = {
  parts: [],
  build(context) {
    context.animate(
      context.icon,
      [
        { transform: 'rotate(0deg)', offset: 0, easing: EASING.linear },
        { transform: 'rotate(180deg)', offset: 1 },
      ],
      { duration: DURATION.quick },
    );
  },
};

export const scholar: IconMotion = {
  parts: ['head'],
  ...hold([{ part: 'head', transform: 'translate(-0.3px, -1px) rotate(-10deg)' }]),
};

export const shieldCheck: IconMotion = {
  parts: ['mark'],
  build(context) {
    markPop(context, context.part('mark'));
  },
};

export const shieldWithExclamation: IconMotion = {
  parts: ['mark'],
  build(context) {
    markPop(context, context.part('mark'));
  },
};

// The divider and chevron slide together.
function sidebar(travel: number): IconMotion {
  return {
    parts: ['divider', 'chevron'],
    ...hold([
      { part: 'divider', transform: `translateX(${travel}px)` },
      { part: 'chevron', transform: `translateX(${travel}px)` },
    ]),
  };
}

export const sidebarClose = sidebar(3);
export const sidebarOpen = sidebar(-3);

export const stack: IconMotion = {
  parts: [],
  build(context) {
    context.animate(
      context.icon,
      [
        { transform: 'none', offset: 0 },
        { transform: `translateX(${units(-1.5)}px) rotate(-5deg)`, offset: 0.12 },
        { transform: `translateX(${units(1.5)}px) rotate(5deg)`, offset: 0.28 },
        { transform: `translateX(${units(-1)}px) rotate(-3deg)`, offset: 0.44 },
        { transform: `translateX(${units(0.6)}px) rotate(2deg)`, offset: 0.6 },
        { transform: 'none', offset: 0.78 },
        { transform: 'none', offset: 1 },
      ],
      { duration: DURATION.quick },
    );
  },
};

export const stop: IconMotion = {
  parts: [],
  ...hold([{ transform: 'scale(1.09)' }]),
};

// Pressed in and held.
export const thumbtack: IconMotion = {
  parts: [],
  ...hold([{ transform: `translateY(${units(0.35)}px) scale(0.94)` }]),
};

// The top-left tile grows while the others shrink back.
export const tools: IconMotion = {
  parts: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
  ...hold(
    [
      { part: 'top-left', transform: 'scale(1.25)' },
      { part: 'top-right', transform: 'scale(0.86)' },
      { part: 'bottom-left', transform: 'scale(0.86)' },
      { part: 'bottom-right', transform: 'scale(0.86)' },
    ],
    HOLD_RESPONSE.tools,
  ),
};

export const writing: IconMotion = {
  parts: ['pen'],
  ...hold([{ part: 'pen', transform: 'translate(1px, -1px)' }]),
};

export const writing2: IconMotion = {
  parts: ['line'],
  build(context) {
    draw(context, context.part('line'));
  },
};
