const fs = require('fs');
const path = require('path');
const { getIconViewBox } = require('./icon-metrics');

const sourceDir = path.join(__dirname, '../svg/animated');
const staticDir = path.join(__dirname, '../svg');
const outputDir = path.join(__dirname, '../src/animated');
const iconsDir = path.join(outputDir, 'icons');
const motionsPath = path.join(outputDir, 'motions.ts');

// Animated artwork is hand-prepared, so anything outside this subset is a
// mistake rather than something to convert.
const ALLOWED_ELEMENTS = new Set(['clipPath', 'defs', 'mask', 'g', 'path', 'rect']);
const ALLOWED_ATTRIBUTES = new Set([
  'clip-path',
  'd',
  'data-part',
  'fill',
  'height',
  'id',
  'mask',
  'maskUnits',
  'opacity',
  'width',
  'x',
  'y',
]);
// Static icons that a motion plays from without having artwork of their own.
const STATIC_ARTWORK = { 'lock-opening': 'lock-locked' };

function toPascalCase(name) {
  return name
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

function toCamelCase(name) {
  const pascal = toPascalCase(name);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function readMotionParts() {
  const source = fs.readFileSync(motionsPath, 'utf8');
  const motions = new Map();
  for (const match of source.matchAll(/export const (\w+)(?:: IconMotion)? = ([\s\S]*?);\n/g)) {
    motions.set(match[1], match[2]);
  }
  return motions;
}

function motionParts(motions, motionName, file) {
  const definition = motions.get(motionName);
  if (definition === undefined) {
    throw new Error(`${file}: motions.ts has no export named ${motionName}`);
  }
  const helper = definition.match(/^(\w+)\(/);
  const body = helper
    ? fs.readFileSync(motionsPath, 'utf8').match(new RegExp(`function ${helper[1]}\\([\\s\\S]*?parts: \\[([^\\]]*)\\]`))
    : definition.match(/parts: \[([^\]]*)\]/);
  if (!body) throw new Error(`${file}: could not read the parts of ${motionName}`);
  return [...body[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
}

function convertAttributes(file, element, attributeText, insideMask) {
  const attributes = [];
  let usesId = false;
  for (const [, name, value] of attributeText.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    if (!ALLOWED_ATTRIBUTES.has(name)) {
      throw new Error(`${file}: <${element}> has unsupported attribute ${name}`);
    }
    if (name === 'fill' && !insideMask) {
      throw new Error(`${file}: artwork must inherit its color; remove fill from <${element}>`);
    }
    if (name === 'id') {
      usesId = true;
      attributes.push(`id={\`\${id}-${value}\`}`);
    } else if (name === 'mask' || name === 'clip-path') {
      const reference = value.match(/^url\(#([\w-]+)\)$/);
      if (!reference) throw new Error(`${file}: ${name} must be url(#id)`);
      usesId = true;
      const prop = name === 'mask' ? 'mask' : 'clipPath';
      attributes.push(`${prop}={\`url(#\${id}-${reference[1]})\`}`);
    } else {
      attributes.push(`${name}="${value}"`);
    }
  }
  return { attributes, usesId };
}

function convertArtwork(file, svg) {
  const body = svg
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg\b[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '');
  const parts = new Set();
  let usesId = false;
  let maskDepth = 0;
  const jsx = body.replace(/<(\/?)(\w+)\b([^>]*?)(\/?)>/g, (_, closing, element, attributeText, selfClosing) => {
    if (!ALLOWED_ELEMENTS.has(element)) {
      throw new Error(`${file}: unsupported element <${element}>`);
    }
    if (closing) {
      if (element === 'mask') maskDepth--;
      return `</${element}>`;
    }
    const converted = convertAttributes(file, element, attributeText, maskDepth > 0);
    usesId = usesId || converted.usesId;
    for (const [, part] of attributeText.matchAll(/data-part="([^"]+)"/g)) parts.add(part);
    if (element === 'mask' && !selfClosing) maskDepth++;
    const attributes = converted.attributes.length ? ` ${converted.attributes.join(' ')}` : '';
    return `<${element}${attributes}${selfClosing ? ' /' : ''}>`;
  });
  const lines = jsx
    .split('\n')
    .map(line => line.trimEnd())
    .filter(line => line.trim().length > 0)
    .map(line => `          ${line.replace(/^ {2}/, '')}`);
  return { jsx: lines.join('\n'), parts, usesId };
}

if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir, { recursive: true });

const motions = readMotionParts();
const files = fs.readdirSync(sourceDir).filter(file => file.endsWith('.svg')).sort();
const exportLines = [];

for (const file of files) {
  const name = path.basename(file, '.svg');
  const componentName = `Tf${toPascalCase(name)}Animated`;
  const motionName = toCamelCase(name);
  const staticName = STATIC_ARTWORK[name] ?? name;
  if (!fs.existsSync(path.join(staticDir, `${staticName}.svg`))) {
    throw new Error(`${file}: no static icon svg/${staticName}.svg to match`);
  }

  const svg = fs.readFileSync(path.join(sourceDir, file), 'utf8');
  const sourceViewBox = svg.match(/<svg\b[^>]*\sviewBox="([^"]+)"/)?.[1];
  if (sourceViewBox !== '0 0 20 20') {
    throw new Error(`${file}: animated artwork uses the 20-unit viewBox "0 0 20 20"`);
  }
  const { jsx, parts, usesId } = convertArtwork(file, svg);
  for (const part of motionParts(motions, motionName, file)) {
    if (!parts.has(part)) throw new Error(`${file}: motion ${motionName} moves missing part "${part}"`);
  }

  fs.writeFileSync(
    path.join(iconsDir, `${componentName.slice(2)}.tsx`),
    `import React from 'react';
import { AnimatedIconBase } from '../AnimatedIconBase';
import { ${motionName} } from '../motions';
import { AnimatedIconProps } from '../types';

export function ${componentName}(props: AnimatedIconProps) {
  return (
    <AnimatedIconBase motion={${motionName}} viewBox="${getIconViewBox(staticName, sourceViewBox)}" {...props}>
      {(${usesId ? 'id' : ''}) => (
        <>
${jsx}
        </>
      )}
    </AnimatedIconBase>
  );
}
`,
  );
  exportLines.push(`export { ${componentName} } from './icons/${componentName.slice(2)}';`);
}

fs.writeFileSync(
  path.join(outputDir, 'index.ts'),
  `export type { AnimatedIconProps, IconAnimation } from './types';\n\n${exportLines.join('\n')}\n`,
);

console.log(`Generated ${files.length} animated icons`);
