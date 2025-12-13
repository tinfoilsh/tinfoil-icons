import React from 'react';
import { IconBaseProps } from './types';

export function IconBase({
  size = '1em',
  color = 'currentColor',
  title,
  children,
  viewBox,
  ...props
}: IconBaseProps & { children: React.ReactNode; viewBox?: string }) {
  return (
    <svg
      color={color}
      fill="currentColor"
      stroke="currentColor"
      {...props}
      height={size}
      width={size}
      viewBox={viewBox}
      xmlns="http://www.w3.org/2000/svg"
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}
