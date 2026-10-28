import React, { useEffect, useRef } from 'react';
import { IconBase } from '../IconBase';
import { attachMotion } from './engine';
import { AnimatedIconProps, IconMotion } from './types';

let fallbackIdCount = 0;

function useFallbackId() {
  const id = useRef<string | null>(null);
  if (id.current === null) id.current = `animated-${++fallbackIdCount}`;
  return id.current;
}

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

  useEffect(() => {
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
