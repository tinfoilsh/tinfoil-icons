import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { IconBase } from '../IconBase';
import { attachMotion } from './engine';
import { AnimatedIconProps, IconMotion } from './types';

let fallbackIdCount = 0;

function useFallbackId() {
  const id = useRef<string | null>(null);
  if (id.current === null) id.current = `animated-${++fallbackIdCount}`;
  return id.current;
}

// Attached before the browser paints, so an icon that plays as it appears is
// never painted at rest first. Servers run neither effect; this one only
// avoids React's warning there.
const useBeforePaintEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// React 18 and later give ids that match between server and client renders.
const useInstanceId: () => string =
  typeof React.useId === 'function' ? React.useId : useFallbackId;

export function AnimatedIconBase({
  motion,
  animation = 'hover',
  children,
  ...props
}: Omit<AnimatedIconProps, 'children'> & {
  motion: IconMotion;
  viewBox: string;
  children: (id: string) => React.ReactNode;
}) {
  const icon = useRef<SVGGElement>(null);
  // Masks reference ids, which must be unique on the page and valid in url().
  const id = `tf-${useInstanceId().replace(/[^\w-]/g, '')}`;

  useBeforePaintEffect(() => {
    if (!icon.current || animation === 'none') return;
    return attachMotion(icon.current, motion, animation);
  }, [motion, animation]);

  return (
    <IconBase {...props}>
      <g ref={icon} data-part="icon">
        {children(id)}
      </g>
    </IconBase>
  );
}
