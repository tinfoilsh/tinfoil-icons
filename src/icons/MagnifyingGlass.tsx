import React from 'react';
import { IconBase } from '../IconBase';
import { IconBaseProps } from '../types';

export function TfMagnifyingGlass(props: IconBaseProps) {
  return (
    <IconBase viewBox="-2 -2 24 24" {...props}>
      <path d="M10.814 0c.29 0 .57.1.791.283l.092.083 3.937 3.937c.234.234.366.552.366.884v5.626c0 .332-.132.65-.366.884l-1.262 1.261 5.508 5.508a.25.25 0 0 1 0 .353l-1.06 1.06a.25.25 0 0 1-.354 0l-5.508-5.507-1.26 1.262a1.25 1.25 0 0 1-.885.366H5.187a1.25 1.25 0 0 1-.884-.366L.366 11.697A1.25 1.25 0 0 1 0 10.814V5.187c0-.332.132-.65.366-.884L4.303.366A1.25 1.25 0 0 1 5.187 0zM2 5.497v5.006L5.497 14h5.006L14 10.503V5.497L10.503 2H5.497z"/>
    </IconBase>
  );
}
