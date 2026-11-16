import { IconBaseProps } from '../types';

/**
 * When an animated icon plays:
 * - `hover`: when a mouse or pen enters the icon's closest interactive
 *   ancestor (a link, button, or focusable element), when that ancestor gains
 *   focus, and when it is clicked or tapped. Icons with a hover pose move to it
 *   and hold it until the pointer leaves or focus moves away; the others play
 *   their motion once.
 * - `appear`: once when the icon first comes on screen, then as `hover` does.
 * - `loop`: continuously while the icon is on screen.
 * - `none`: never; the icon renders as its static artwork.
 */
export type IconAnimation = 'hover' | 'appear' | 'loop' | 'none';

export interface AnimatedIconProps extends IconBaseProps {
  animation?: IconAnimation;
}

export type MotionKeyframe = {
  transform?: string;
  opacity?: number;
  clipPath?: string;
  offset: number;
  easing?: string;
};

/** A point of the artwork, in the units of its 20-unit drawing. */
export type Pivot = readonly [x: number, y: number];

export interface MotionTiming {
  duration?: number;
  /** Point a part turns and scales around, relative to its own bounds; its center by default. */
  origin?: string;
  /** Point of the artwork a part or the whole icon turns and scales around, instead of `origin`. */
  pivot?: Pivot;
}

export interface MotionContext {
  /** The group wrapping the whole artwork; it turns and scales around the middle of the icon. */
  icon: SVGGElement;
  part(name: string): SVGElement | null;
  parts(name: string): SVGElement[];
  animate(element: SVGElement | null, keyframes: MotionKeyframe[], timing?: MotionTiming): void;
}

/** Where a part sits while the icon is hovered or focused. */
export interface HoldPose {
  /** The `data-part` that moves; the whole icon when omitted. */
  part?: string;
  transform: string;
  /** Point of the artwork the pose turns and scales around, instead of the center. */
  pivot?: Pivot;
}

export interface IconMotion {
  /** Every `data-part` the motion moves; the build checks the artwork has them. */
  parts: readonly string[];
  /** Default duration of each animation, in milliseconds. */
  duration?: number;
  /** Easing for keyframes that do not set their own. */
  easing?: string;
  /**
   * The motion played once, starting and ending on the static artwork. Hover,
   * focus, and clicks play it when the icon has no hover pose, taps always
   * play it, and `loop` repeats it.
   */
  build(context: MotionContext): void;
  /** Poses moved to while hovered or focused, and released when that ends. */
  hold?: { poses: readonly HoldPose[]; duration: number };
  /** Motion played once alongside the poses each time they are taken. */
  holdAccent?(context: MotionContext): void;
  /** Frames stepped forward while hovered or focused, and back when that ends. */
  holdFrames?(context: MotionContext): void;
  /**
   * The motion switches between drawn frames: playing again starts from the
   * first frame rather than the current pose, and `loop` alternates direction.
   */
  frames?: boolean;
  /** Rest between cycles when looping, in milliseconds. */
  loopDelay?: number;
}
