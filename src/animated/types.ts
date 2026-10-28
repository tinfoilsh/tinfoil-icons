import { IconBaseProps } from '../types';

/**
 * When an animated icon plays:
 * - `hover`: once, when a mouse or pen enters the icon's closest interactive
 *   ancestor (a link, button, or focusable element), or when that ancestor
 *   receives keyboard focus.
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
    timing?: { duration?: number },
  ): void;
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
  build(context: MotionContext): void;
}
