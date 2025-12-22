import React from 'react';
import { IconBaseProps } from './types';

export function IconBase({
  size = '1em',
  color,
  title,
  children,
  viewBox,
  style,
  ...props
}: IconBaseProps & { children: React.ReactNode; viewBox?: string }) {
  const computedStyle = {
    color: color || 'currentColor',
    ...style,
  };

  return (
    <svg
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={0}
      {...props}
      style={computedStyle}
      height={size}
      viewBox={viewBox}
      xmlns="http://www.w3.org/2000/svg"
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}
