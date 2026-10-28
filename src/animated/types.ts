import { IconBaseProps } from '../types';

/**
 * When an animated icon plays:
 * - `hover`: opens while a mouse or pen is over the icon's closest interactive
 *   ancestor (a link, button, or focusable element), or while that ancestor
 *   has keyboard focus, then plays in reverse back to the static artwork.
 * - `loop`: continuously while the icon is on screen.
 * - `none`: never; the icon renders as its static artwork.
 */
export type IconAnimation = 'hover' | 'loop' | 'none';

export interface AnimatedIconProps extends IconBaseProps {
  animation?: IconAnimation;
}

export type MotionKeyframe = {
  transform?: string;
  opacity?: number;
  offset: number;
  easing?: string;
};

export interface MotionContext {
  /** The group wrapping the whole artwork. */
  icon: SVGGElement;
  part(name: string): SVGElement | null;
  parts(name: string): SVGElement[];
  animate(
    element: SVGElement | null,
    keyframes: MotionKeyframe[],
    timing?: { duration?: number; iterations?: number },
  ): void;
}

/**
 * How an icon opens on hover. Every animation spans `duration` and ends on the
 * open pose, so closing plays the same timeline in reverse.
 */
export interface OpenMotion {
  duration: number;
  /** Easing for keyframes that do not set their own. */
  easing?: string;
  build(context: MotionContext): void;
  /** Repeating motion while the icon stays open, removed when it closes. */
  whileOpen?(context: MotionContext): void;
}

export interface IconMotion {
  /** Every `data-part` the motion moves; the build checks the artwork has them. */
  parts: readonly string[];
  /** Default duration of each animation, in milliseconds. */
  duration?: number;
  /** Easing for keyframes that do not set their own. */
  easing?: string;
  /** Rest between cycles when looping, in milliseconds. */
  loopDelay?: number;
  /** One full cycle, repeated by `loop`. */
  build(context: MotionContext): void;
  open: OpenMotion;
}
