import { HoldPose, IconMotion, MotionContext, MotionKeyframe, MotionTiming, Pivot } from './types';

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
  beat: 1000,
  pulse: 1400,
  rock: 850,
  wiggle: 750,
  rise: 850,
  strike: 850,
  torque: 700,
  twirl: 700,
  turn: 500,
  spin: 450,
  door: 500,
  container: 350,
  dashes: 900,
  slash: 1600,
  print: 900,
  launch: 1100,
  speech: 2600,
};

const EASING = {
  response: 'cubic-bezier(0.23, 1, 0.32, 1)',
  movement: 'cubic-bezier(0.77, 0, 0.175, 1)',
  directional: 'cubic-bezier(0.65, 0, 0.35, 1)',
  oscillation: 'cubic-bezier(0.45, 0, 0.55, 1)',
  step: 'steps(1, end)',
  linear: 'linear',
  speech: 'cubic-bezier(0.333, 0, 0.667, 1)',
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
  spread: 240,
  turn: 250,
  sweep: 300,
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
const CONTINUATION_TRAVEL = 1.8;
const DETACH_TRAVEL = 3;
const SCAN_TRAVEL = 12;
const SLIDER_TRAVEL = [-9, 7, -3];
const WAVE_STAGGER = 0.14;
const LEG_SWING = 13;
const LEG_SETTLE = 10;
const PLUG_SWING = 4;
const REFRESH_ROTATION = 10;
const LINE_STAGGER = 0.12;
const BAR_STAGGER = 0.07;
const DOT_STAGGER = 0.07;
const RIDGE_STAGGER = 0.17;
// How far behind the first part the second is uncovered.
const UNCOVER_FOLLOW = 0.15;
const DASH_SWAPS = 5;
// Points of the 20-unit artwork that parts turn around.
const CENTER: Pivot = [10, 10];
const DIAL_CENTER: Pivot = [10, 12];
const BOX_CENTER: Pivot = [10, 12];
const HAMMER_GRIP: Pivot = [3, 18];
const LID_HINGE: Pivot = [3, 4];
const PLUG_CORD: Pivot = [3, 17];
const WRENCH_JAW: Pivot = [15, 5];

function units(previewPixels: number) {
  return Number((previewPixels * WHOLE_ICON_UNITS).toFixed(4));
}

function range(count: number) {
  return Array.from({ length: count }, (_, index) => index);
}

// Holds `poses` while hovered or focused. Played once, it moves to them, holds,
// and returns. An `accent` plays once as the poses are taken.
function hold(
  poses: HoldPose[],
  response = HOLD_RESPONSE.default,
  accent?: (context: MotionContext) => void,
): Pick<IconMotion, 'build' | 'hold' | 'holdAccent'> {
  return {
    hold: { poses, duration: response },
    holdAccent: accent,
    build(context) {
      for (const { part, transform, pivot } of poses) {
        context.animate(
          part ? context.part(part) : context.icon,
          [
            { transform: 'none', offset: 0, easing: EASING.response },
            { transform, offset: HOLD_TIMELINE.reach },
            { transform, offset: HOLD_TIMELINE.release },
            { transform: 'none', offset: HOLD_TIMELINE.settle },
            { transform: 'none', offset: 1 },
          ],
          { duration: DURATION.hold, pivot },
        );
      }
      accent?.(context);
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

// Rests on the first frame, steps to the last while hovered, and steps back
// when that ends.
function frameHold(duration: number): IconMotion {
  return {
    parts: ['frame'],
    frames: true,
    build(context) {
      const frames = context.parts('frame');
      const steps = evenSteps(range(frames.length), duration);
      stepFrames(context, frames, roundTrip(steps, duration), roundTripDuration(duration));
    },
    holdFrames(context) {
      const frames = context.parts('frame');
      stepFrames(context, frames, evenSteps(range(frames.length), duration), duration);
    },
  };
}

// Layers hidden at rest are stepped through while hovered, and back when that ends.
function layerHold(steps: FrameStep[], duration: number): IconMotion {
  return {
    parts: ['layer'],
    frames: true,
    build(context) {
      stepFrames(context, context.parts('layer'), roundTrip(steps, duration), roundTripDuration(duration));
    },
    holdFrames(context) {
      stepFrames(context, context.parts('layer'), steps, duration);
    },
  };
}

// Shows each frame in turn, `rounds` times over, starting and ending on the
// resting artwork: frame `rest`, or none of them when it is null.
function cycleFrames(
  context: MotionContext,
  frames: SVGElement[],
  rest: number | null,
  rounds: number,
  duration: number,
) {
  const cycle = range(rounds * frames.length).map((step) => step % frames.length);
  const order = [rest, ...cycle, rest];
  stepFrames(
    context,
    frames,
    order.map((frame, index) => ({ frame, at: (index / order.length) * duration })),
    duration,
  );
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

// Both eyes of a face blink together.
function blinking(pattern: keyof typeof BLINK): IconMotion {
  return {
    parts: ['left-eye', 'right-eye'],
    build(context) {
      blink(context, context.part('left-eye'), pattern);
      blink(context, context.part('right-eye'), pattern);
    },
  };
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

// Hides the stroke, then reveals it again from the left, `delay` later.
function draw(context: MotionContext, element: SVGElement | null, delay = 0) {
  context.animate(
    element,
    [
      { opacity: 1, clipPath: 'inset(0 0% 0 0)', offset: 0 },
      { opacity: 0, clipPath: 'inset(0 0% 0 0)', offset: 0.07 },
      { opacity: 0, clipPath: 'inset(0 100% 0 0)', offset: 0.075 },
      { opacity: 1, clipPath: 'inset(0 100% 0 0)', offset: 0.09 + delay, easing: EASING.response },
      { opacity: 1, clipPath: 'inset(0 0% 0 0)', offset: 0.55 + delay },
      { opacity: 1, clipPath: 'inset(0 0% 0 0)', offset: 1 },
    ],
    { duration: DURATION.draw },
  );
}

// Where a part is clipped to nothing before it is uncovered from that side.
const COVERED = {
  topLeft: 'inset(0 100% 100% 0)',
  top: 'inset(0 0 100% 0)',
  bottom: 'inset(100% 0 0 0)',
};

// Hides the part, then uncovers it again from one side or corner, `delay` later.
function uncover(
  context: MotionContext,
  element: SVGElement | null,
  from: keyof typeof COVERED,
  delay = 0,
  duration = DURATION.draw,
) {
  context.animate(
    element,
    [
      { opacity: 1, clipPath: 'inset(0 0 0 0)', offset: 0 },
      { opacity: 0, clipPath: 'inset(0 0 0 0)', offset: 0.06 },
      { opacity: 0, clipPath: COVERED[from], offset: 0.065 },
      { opacity: 1, clipPath: COVERED[from], offset: 0.09 + delay, easing: EASING.response },
      { opacity: 1, clipPath: 'inset(0 0 0 0)', offset: 0.55 + delay },
      { opacity: 1, clipPath: 'inset(0 0 0 0)', offset: 1 },
    ],
    { duration },
  );
}

// Swells to `peak` and settles. Within a longer `cycle` it keeps its pace, so
// it can share a timeline with a slower motion.
function pulse(
  context: MotionContext,
  element: SVGElement | null,
  peak: string,
  timing: MotionTiming = {},
  cycle = DURATION.pulse,
) {
  const pace = DURATION.pulse / cycle;
  context.animate(
    element,
    [
      { transform: 'none', offset: 0 },
      { transform: peak, offset: 0.18 * pace, easing: EASING.response },
      { transform: 'none', offset: 0.45 * pace },
      { transform: 'none', offset: 1 },
    ],
    { ...timing, duration: cycle },
  );
}

// Tips one way, then the other, in swings that die down.
function rock(context: MotionContext, element: SVGElement | null, angle: number, timing: MotionTiming = {}) {
  context.animate(
    element,
    [
      { transform: 'rotate(0deg)', offset: 0 },
      { transform: `rotate(${-angle}deg)`, offset: 0.2 },
      { transform: `rotate(${angle}deg)`, offset: 0.4 },
      { transform: `rotate(${-angle * 0.6}deg)`, offset: 0.6 },
      { transform: `rotate(${angle * 0.3}deg)`, offset: 0.8 },
      { transform: 'rotate(0deg)', offset: 1 },
    ],
    timing,
  );
}

/** When a scan line has faded in, reached the top, come back, and faded out. */
type ScanTimeline = { shown: number; top: number; back: number; gone: number };

// A line hidden at rest fades in, sweeps up the icon and back, and fades out.
function scan(context: MotionContext, line: SVGElement | null, { shown, top, back, gone }: ScanTimeline) {
  context.animate(
    line,
    [
      { opacity: 0, transform: 'translateY(0px)', offset: 0 },
      { opacity: 1, transform: 'translateY(0px)', offset: shown, easing: EASING.oscillation },
      { opacity: 1, transform: `translateY(${-SCAN_TRAVEL}px)`, offset: top, easing: EASING.oscillation },
      { opacity: 1, transform: 'translateY(0px)', offset: back },
      { opacity: 0, transform: 'translateY(0px)', offset: gone },
      { opacity: 0, transform: 'translateY(0px)', offset: 1 },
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

// Two quick beats.
export const activity: IconMotion = {
  parts: [],
  duration: DURATION.beat,
  build(context) {
    context.animate(context.icon, [
      { transform: 'scale(1)', offset: 0, easing: EASING.response },
      { transform: 'scale(1.09)', offset: 0.15 },
      { transform: 'scale(1)', offset: 0.32, easing: EASING.response },
      { transform: 'scale(1.09)', offset: 0.49 },
      { transform: 'scale(1)', offset: 0.68 },
      { transform: 'scale(1)', offset: 1 },
    ]);
  },
};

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

const FRONT_ARTIFACT = { transform: 'translate(-1.1px, 0.65px) rotate(-3deg)', pivot: [7, 12] } as const;
const BACK_ARTIFACT = { transform: 'translate(1.1px, -0.65px) rotate(3deg)', pivot: [13, 8] } as const;

export const artifacts: IconMotion = {
  parts: ['front', 'cutout', 'back'],
  ...hold(
    [
      { part: 'front', ...FRONT_ARTIFACT },
      { part: 'cutout', ...FRONT_ARTIFACT },
      { part: 'back', ...BACK_ARTIFACT },
    ],
    HOLD_RESPONSE.spread,
  ),
};

// The entries are written out again, one after the other.
export const auditLogScroll: IconMotion = {
  parts: ['line'],
  build(context) {
    context.parts('line').forEach((line, index) => draw(context, line, index * LINE_STAGGER));
  },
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

// A page, hidden at rest, turns from the right cover to the left.
function pageTurn(): IconMotion {
  return {
    parts: ['page'],
    build(context) {
      cycleFrames(context, context.parts('page'), null, 1, DURATION.frames);
    },
  };
}

export const book = pageTurn();
export const book2 = pageTurn();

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

// The door swings shut in four frames while hovered.
const BUNKER_STEPS: FrameStep[] = [
  { frame: null, at: 0 },
  { frame: 0, at: 0.1 * DURATION.door },
  { frame: 1, at: 0.3 * DURATION.door },
  { frame: 2, at: 0.5 * DURATION.door },
  { frame: 3, at: 0.7 * DURATION.door },
];

export const bunker = layerHold(BUNKER_STEPS, DURATION.door);

// Each bar drops out and grows back from the baseline, left to right.
export const chart: IconMotion = {
  parts: ['bar'],
  duration: DURATION.rise,
  build(context) {
    context.parts('bar').forEach((bar, index) => {
      const delay = index * BAR_STAGGER;
      context.animate(
        bar,
        [
          { opacity: 1, transform: 'none', offset: 0 },
          { opacity: 0, transform: 'translateY(1.5px) scaleY(0.92)', offset: 0.06 },
          { opacity: 0, transform: 'translateY(1.5px) scaleY(0.92)', offset: 0.08 + delay, easing: EASING.response },
          { opacity: 1, transform: 'translateY(-0.5px) scaleY(1.06)', offset: 0.28 + delay },
          { opacity: 1, transform: 'none', offset: 0.48 + delay },
          { opacity: 1, transform: 'none', offset: 1 },
        ],
        { origin: 'center bottom' },
      );
    });
  },
};

// Three dots, hidden at rest, appear, bounce twice in turn, and fade out.
export const chat: IconMotion = {
  parts: ['dot'],
  duration: DURATION.beat,
  build(context) {
    context.parts('dot').forEach((dot, index) => {
      const delay = index * DOT_STAGGER;
      context.animate(dot, [
        { opacity: 0, transform: 'none', offset: 0 },
        { opacity: 1, transform: 'none', offset: 0.05 + delay },
        { opacity: 1, transform: 'translateY(-0.9px)', offset: 0.16 + delay },
        { opacity: 1, transform: 'none', offset: 0.27 + delay },
        { opacity: 1, transform: 'translateY(-0.9px)', offset: 0.4 + delay },
        { opacity: 1, transform: 'none', offset: 0.51 + delay },
        { opacity: 0, transform: 'none', offset: 0.8 + delay },
        { opacity: 0, transform: 'none', offset: 1 },
      ]);
    });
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

export const chatPlus: IconMotion = {
  parts: ['plus'],
  ...hold([{ part: 'plus', transform: 'scale(1.2)' }]),
};

// The hands sweep round to a quarter to seven, and the hub they turn on swells.
export const clock: IconMotion = {
  parts: ['minute-hand', 'hour-hand', 'hub'],
  ...hold(
    [
      { part: 'minute-hand', transform: 'rotate(270deg)', pivot: CENTER },
      { part: 'hour-hand', transform: 'rotate(67.5deg)', pivot: CENTER },
      { part: 'hub', transform: 'scale(1.5)' },
    ],
    HOLD_RESPONSE.sweep,
  ),
};

export const cloudFace = blinking('double');

// A full turn ends where it started.
export const cloudSync: IconMotion = {
  parts: ['arrows'],
  build(context) {
    context.animate(
      context.part('arrows'),
      [
        { transform: 'rotate(0deg)', offset: 0, easing: EASING.linear },
        { transform: 'rotate(360deg)', offset: 1 },
      ],
      { duration: DURATION.spin },
    );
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

export const computerSmile = blinking('double');

// Turns from a three-quarter view to face on while hovered.
export const container2 = frameHold(DURATION.container);

export const continuation: IconMotion = {
  parts: [],
  ...hold([{ transform: `translateX(${CONTINUATION_TRAVEL}px)` }], HOLD_RESPONSE.directional),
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

export const cpuDead = blinking('double');
export const cpuFrown = blinking('double');
export const cpuSmile = blinking('single');

export const curlyBraces: IconMotion = {
  parts: ['left-brace', 'right-brace'],
  ...hold([
    { part: 'left-brace', transform: 'translateX(-2px)' },
    { part: 'right-brace', transform: 'translateX(2px)' },
  ]),
};

// The dashes and the gaps between them trade places.
export const dashedCircle: IconMotion = {
  parts: ['frame'],
  build(context) {
    cycleFrames(context, context.parts('frame'), 0, DASH_SWAPS, DURATION.dashes);
  },
};

export const detach: IconMotion = {
  parts: ['arrow'],
  ...hold([{ part: 'arrow', transform: `translateY(${-DETACH_TRAVEL}px)` }], HOLD_RESPONSE.directional),
};

export const documentProcessing: IconMotion = {
  parts: ['scan-line'],
  build(context) {
    scan(context, context.part('scan-line'), { shown: 0.06, top: 0.43, back: 0.8, gone: 0.94 });
  },
};

export const download: IconMotion = {
  parts: ['tray', 'arrow'],
  ...hold([
    { part: 'tray', transform: 'translateY(0.8px)' },
    { part: 'arrow', transform: 'translateY(-0.8px)' },
  ]),
};

export const externalLink: IconMotion = {
  parts: ['arrow'],
  ...hold([{ part: 'arrow', transform: 'translate(1px, -1px)' }]),
};

// The slash is struck through again, from the top left.
function slashed(): IconMotion {
  return {
    parts: ['slash'],
    build(context) {
      uncover(context, context.part('slash'), 'topLeft', 0, DURATION.slash);
    },
  };
}

export const eyeSlash = slashed();

export const fastForward: IconMotion = {
  parts: [],
  ...hold([{ transform: `translateX(${ARROW_TRAVEL}px)` }], HOLD_RESPONSE.directional),
};

// The ridges fade out together and return one after another, from the bottom up.
export const fingerprint: IconMotion = {
  parts: ['ridge'],
  duration: DURATION.print,
  build(context) {
    context.parts('ridge').forEach((ridge, index) => {
      const delay = index * RIDGE_STAGGER;
      context.animate(ridge, [
        { opacity: 1, offset: 0, easing: EASING.oscillation },
        { opacity: 0, offset: 0.2 },
        { opacity: 0, offset: 0.24 + delay, easing: EASING.response },
        { opacity: 1, offset: 0.46 + delay },
        { opacity: 1, offset: 1 },
      ]);
    });
  },
};

// The lid opens in three frames while hovered.
const FOLDER_STEPS: FrameStep[] = [
  { frame: null, at: 0 },
  { frame: 0, at: 0.12 * DURATION.folder },
  { frame: 1, at: 0.4 * DURATION.folder },
  { frame: 2, at: 0.68 * DURATION.folder },
];

export const folder = layerHold(FOLDER_STEPS, DURATION.folder);

// The branch grows up from the trunk, then the commit at its end.
export const fork2: IconMotion = {
  parts: ['branch', 'branch-end'],
  build(context) {
    uncover(context, context.part('branch'), 'bottom');
    uncover(context, context.part('branch-end'), 'bottom', UNCOVER_FOLLOW);
  },
};

export const gauge: IconMotion = {
  parts: ['needle'],
  ...hold([{ part: 'needle', transform: 'rotate(-90deg)', pivot: DIAL_CENTER }], HOLD_RESPONSE.turn),
};

// Floats while its hem flutters and its eyes look around and blink.
function ghost(): IconMotion {
  return {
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
}

export const ghost1 = ghost();
export const ghost2 = ghost();

// Swings back from the end of its handle, strikes, and settles.
export const hammer: IconMotion = {
  parts: [],
  duration: DURATION.strike,
  build(context) {
    context.animate(
      context.icon,
      [
        { transform: 'rotate(0deg)', offset: 0 },
        { transform: 'rotate(-32deg)', offset: 0.35, easing: EASING.response },
        { transform: 'rotate(12deg)', offset: 0.5 },
        { transform: 'rotate(-4deg)', offset: 0.65 },
        { transform: 'rotate(0deg)', offset: 0.85 },
        { transform: 'rotate(0deg)', offset: 1 },
      ],
      { pivot: HAMMER_GRIP },
    );
  },
};

// The hands sweep back round to a quarter past twelve, and the hub they turn on swells.
export const history: IconMotion = {
  parts: ['minute-hand', 'hour-hand', 'hub'],
  ...hold(
    [
      { part: 'minute-hand', transform: 'rotate(-270deg)', pivot: CENTER },
      { part: 'hour-hand', transform: 'rotate(-135deg)', pivot: CENTER },
      { part: 'hub', transform: 'scale(1.5)' },
    ],
    HOLD_RESPONSE.sweep,
  ),
};

export const home: IconMotion = {
  parts: ['window'],
  build(context) {
    markPop(context, context.part('window'));
  },
};

export const imageSlash = slashed();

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

export const lightning: IconMotion = {
  parts: [],
  build(context) {
    pulse(context, context.icon, 'scale(1.13)');
  },
};

export const link: IconMotion = {
  parts: ['lower', 'upper'],
  ...hold([
    { part: 'lower', transform: 'translate(-0.8px, 0.8px)' },
    { part: 'upper', transform: 'translate(0.8px, -0.8px)' },
  ]),
};

export const lockLocked = frameSequence();
export const lockOpened = frameSequence();
export const lockUnlocked = frameSequence();

// Rests locked, swings open while hovered, and swings shut when that ends.
export const lockOpening = frameHold(DURATION.frames);

export const mask = blinking('double');

// The stand folds in under the capsule and back out.
export const microphone: IconMotion = {
  parts: ['stand'],
  frames: true,
  build(context) {
    const frames = context.parts('stand');
    stepFrames(context, frames, evenSteps(range(frames.length).concat(0), DURATION.frames), DURATION.frames);
  },
};

// The moon rocks while a star, hidden at rest, comes out beside it, twinkles, and fades.
export const moon: IconMotion = {
  parts: ['moon', 'star'],
  duration: DURATION.beat,
  build(context) {
    rock(context, context.part('moon'), 7);
    context.animate(context.part('star'), [
      { opacity: 0, transform: 'scale(0.9)', offset: 0 },
      { opacity: 1, transform: 'scale(1.16)', offset: 0.2, easing: EASING.response },
      { opacity: 1, transform: 'scale(1)', offset: 0.38 },
      { opacity: 1, transform: 'scale(1.1)', offset: 0.55 },
      { opacity: 0, transform: 'scale(0.95)', offset: 0.8 },
      { opacity: 0, transform: 'scale(0.9)', offset: 1 },
    ]);
  },
};

export const person: IconMotion = {
  parts: ['head'],
  ...hold([{ part: 'head', transform: 'translateY(-1px)' }]),
};

export const personKey: IconMotion = {
  parts: ['head', 'key'],
  ...hold([
    { part: 'head', transform: 'translateY(-1px)' },
    { part: 'key', transform: 'rotate(12deg)' },
  ]),
};

// The plus swells once as the head lifts.
export const personPlus: IconMotion = {
  parts: ['head', 'plus'],
  ...hold([{ part: 'head', transform: 'translateY(-1px)' }], HOLD_RESPONSE.default, (context) =>
    pulse(context, context.part('plus'), 'scale(1.2)', {}, DURATION.hold),
  ),
};

export const play: IconMotion = {
  parts: [],
  ...hold([{ transform: 'scale(1.09)' }]),
};

export const plugins: IconMotion = {
  parts: [],
  build(context) {
    rock(context, context.icon, PLUG_SWING, { duration: DURATION.wiggle, pivot: PLUG_CORD });
  },
};

export const plus: IconMotion = {
  parts: [],
  ...hold([{ transform: 'scale(1.16)' }]),
};

export const plusWithBox: IconMotion = {
  parts: ['plus'],
  ...hold([{ part: 'plus', transform: 'scale(1.2)' }]),
};

// The branch is drawn down from the top, then the commit at its end.
export const pullRequest: IconMotion = {
  parts: ['branch', 'branch-end'],
  build(context) {
    uncover(context, context.part('branch'), 'top');
    uncover(context, context.part('branch-end'), 'top', UNCOVER_FOLLOW);
  },
};

export const qrCodeScan: IconMotion = {
  parts: ['scan-line'],
  build(context) {
    scan(context, context.part('scan-line'), { shown: 0.05, top: 0.45, back: 0.85, gone: 0.95 });
  },
};

export const receipt: IconMotion = {
  parts: [],
  build(context) {
    rock(context, context.icon, 5, { duration: DURATION.rock });
  },
};

// The whole icon makes a quarter turn about the middle of its box.
function quarterTurn(angle: number): IconMotion {
  return {
    parts: [],
    ...hold([{ transform: `rotate(${angle}deg)`, pivot: BOX_CENTER }], HOLD_RESPONSE.turn),
  };
}

export const refresh1 = quarterTurn(-90);
export const refresh2 = quarterTurn(90);

export const refreshTwoArrows: IconMotion = {
  parts: [],
  ...hold([{ transform: `rotate(${REFRESH_ROTATION}deg)` }]),
};

export const robot = blinking('double');

// The rocket dips, lifts off along its heading, and settles, while the flame flares.
export const rocket: IconMotion = {
  parts: ['body', 'flame'],
  duration: DURATION.launch,
  build(context) {
    context.animate(context.part('body'), [
      { transform: 'none', offset: 0 },
      { transform: 'translate(-0.3px, 0.3px)', offset: 0.12, easing: EASING.response },
      { transform: 'translate(1.3px, -1.3px)', offset: 0.4 },
      { transform: 'none', offset: 0.85 },
      { transform: 'none', offset: 1 },
    ]);
    context.animate(
      context.part('flame'),
      [
        { transform: 'scale(1)', opacity: 1, offset: 0 },
        { transform: 'scale(1.35)', opacity: 1, offset: 0.25 },
        { transform: 'scale(0.95)', opacity: 0.6, offset: 0.5 },
        { transform: 'scale(1.2)', opacity: 1, offset: 0.75 },
        { transform: 'scale(1)', opacity: 1, offset: 1 },
      ],
      { origin: 'right top' },
    );
  },
};

export const scholar: IconMotion = {
  parts: ['head'],
  ...hold([{ part: 'head', transform: 'translate(-0.3px, -1px) rotate(-10deg)' }]),
};

// The gear has six teeth, so a half turn ends looking as it started.
export const setting: IconMotion = {
  parts: [],
  build(context) {
    context.animate(
      context.icon,
      [
        { transform: 'rotate(0deg)', offset: 0, easing: EASING.response },
        { transform: 'rotate(180deg)', offset: 1 },
      ],
      { duration: DURATION.turn },
    );
  },
};

export const share: IconMotion = {
  parts: ['tray', 'arrow'],
  ...hold([
    { part: 'tray', transform: 'translateY(1px)' },
    { part: 'arrow', transform: 'translateY(-1px)' },
  ]),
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

// The door and the arrow through it move apart.
function doorway(arrowTravel: number): IconMotion {
  return {
    parts: ['door', 'arrow'],
    ...hold([
      { part: 'door', transform: `translateX(${-arrowTravel}px)` },
      { part: 'arrow', transform: `translateX(${arrowTravel}px)` },
    ]),
  };
}

export const signIn = doorway(-0.8);
export const signOut = doorway(0.8);

// When the bars change height, and how far each one runs ahead or behind.
const SPEECH_OFFSETS = [0, 0.07, 0.18, 0.26, 0.34, 0.4, 0.46, 0.52, 0.58, 0.67, 0.74, 0.82, 0.88, 0.94, 1];
const SPEECH_BARS = [
  { phase: -0.02, scales: [1, 0.32, 0.88, 0.38, 1, 0.72, 0.9, 0.3, 0.3, 0.94, 0.42, 1, 0.74, 0.9, 1] },
  { phase: 0.014, scales: [1, 0.42, 1, 0.28, 0.92, 0.72, 1, 0.25, 0.25, 0.9, 0.36, 1, 0.72, 0.94, 1] },
  { phase: -0.005, scales: [1, 0.3, 0.94, 0.42, 1, 0.7, 0.88, 0.28, 0.28, 1, 0.3, 0.92, 0.65, 1, 1] },
  { phase: 0.03, scales: [1, 0.38, 1, 0.32, 0.9, 0.75, 1, 0.26, 0.26, 0.94, 0.4, 1, 0.7, 0.9, 1] },
  { phase: -0.012, scales: [1, 0.28, 0.92, 0.4, 1, 0.66, 0.92, 0.3, 0.3, 1, 0.34, 0.94, 0.68, 1, 1] },
];

// The bars rise and fall like speech, with a pause between two phrases.
export const soundWave: IconMotion = {
  parts: ['bar'],
  duration: DURATION.speech,
  easing: EASING.speech,
  build(context) {
    context.parts('bar').forEach((bar, index) => {
      const { phase, scales } = SPEECH_BARS[index];
      context.animate(
        bar,
        scales.map((scale, step) => {
          const resting = step === 0 || step === scales.length - 1;
          return { transform: `scaleY(${scale})`, offset: SPEECH_OFFSETS[step] + (resting ? 0 : phase) };
        }),
      );
    });
  },
};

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

// Each star has four points, so its turn ends looking as it started.
export const star: IconMotion = {
  parts: ['star', 'spark'],
  duration: DURATION.twirl,
  build(context) {
    context.animate(context.part('star'), [
      { transform: 'rotate(0deg)', offset: 0, easing: EASING.response },
      { transform: 'rotate(90deg)', offset: 1 },
    ]);
    context.animate(context.part('spark'), [
      { transform: 'rotate(0deg)', offset: 0, easing: EASING.response },
      { transform: 'rotate(-180deg)', offset: 1 },
    ]);
  },
};

export const stop: IconMotion = {
  parts: [],
  ...hold([{ transform: 'scale(1.09)' }]),
};

export const sunLightMode: IconMotion = {
  parts: ['rays'],
  build(context) {
    pulse(context, context.part('rays'), 'scale(1.12)', { pivot: CENTER });
  },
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

// The lid lifts on its left hinge.
export const trash: IconMotion = {
  parts: ['lid'],
  ...hold([{ part: 'lid', transform: 'translateX(-1px) rotate(-28deg)', pivot: LID_HINGE }]),
};

export const webSearch: IconMotion = {
  parts: ['globe', 'glass'],
  ...hold([
    { part: 'globe', transform: 'translate(-0.6px, -0.6px)' },
    { part: 'glass', transform: 'translate(0.6px, 0.6px)' },
  ]),
};

// Rocks about its jaw, as if working a bolt loose.
export const wrench: IconMotion = {
  parts: [],
  build(context) {
    rock(context, context.icon, 12, { duration: DURATION.torque, pivot: WRENCH_JAW });
  },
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
