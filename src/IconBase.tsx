import React from 'react';
import { IconBaseProps } from './types';

export function IconBase({
  size = '1em',
  color = 'currentColor',
  title,
  children,
  ...props
}: IconBaseProps & { children: React.ReactNode }) {
  return (
    <svg
      stroke={color}
      fill={color}
      strokeWidth="0"
      {...props}
      height={size}
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}
