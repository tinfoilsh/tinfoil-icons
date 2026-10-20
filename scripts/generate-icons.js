const fs = require('fs');
const path = require('path');
const { getIconViewBox } = require('./icon-metrics');

const svgDir = path.join(__dirname, '../svg');
const iconsDir = path.join(__dirname, '../src/icons');

const graphicsElementNames = new Set(['circle', 'ellipse', 'line', 'path', 'polygon', 'polyline', 'rect', 'text', 'use']);
const inheritedPresentationAttributes = [
  'clip-rule',
  'color',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'stroke-width',
  'text-anchor',
];
const strokeDetailAttributes = [
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'stroke-width',
];

fs.rmSync(iconsDir, { recursive: true, force: true });
fs.mkdirSync(iconsDir, { recursive: true });

function toPascalCase(str) {
  return str
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

function parseCssValue(value) {
  value = value.trim();
  if (value.endsWith('px')) {
    const num = parseFloat(value);
    return isNaN(num) ? value : num;
  }
  return value;
}

function toCamelCase(str) {
  return str.replace(/-([a-z])/g, g => g[1].toUpperCase());
}

function toKebabCase(str) {
  return str.replace(/[A-Z]/g, match => `-${match.toLowerCase()}`);
}

function parseStyleDeclarations(styleString) {
  const styles = {};
  styleString.split(';').forEach(rule => {
    const colonIndex = rule.indexOf(':');
    if (colonIndex === -1) return;

    const prop = rule.slice(0, colonIndex).trim();
    const value = rule.slice(colonIndex + 1).trim();

    if (!prop || !value) return;

    styles[prop] = value;
  });
  return styles;
}

function parseAttributes(attributeString) {
  const attrs = {};
  const attrRegex = /([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;

  while ((match = attrRegex.exec(attributeString)) !== null) {
    attrs[match[1]] = match[2] ?? match[3];
  }

  return attrs;
}

function getClassNames(className) {
  return className ? className.split(/\s+/).filter(Boolean) : [];
}

function getPresentationAttributes(attributeString, cssClasses) {
  const attrs = parseAttributes(attributeString);
  const presentationAttributes = {};

  inheritedPresentationAttributes.forEach(attr => {
    if (attrs[attr] !== undefined) {
      presentationAttributes[attr] = attrs[attr];
    }
  });

  getClassNames(attrs.class).forEach(className => {
    const styles = cssClasses[className];
    if (!styles) return;

    Object.entries(styles).forEach(([prop, value]) => {
      const attr = toKebabCase(prop);
      if (inheritedPresentationAttributes.includes(attr)) {
        presentationAttributes[attr] = value;
      }
    });
  });

  if (attrs.style) {
    const styles = parseStyleDeclarations(attrs.style);
    inheritedPresentationAttributes.forEach(attr => {
      if (styles[attr] !== undefined) {
        presentationAttributes[attr] = styles[attr];
      }
    });
  }

  return presentationAttributes;
}

function hasPresentationAttribute(attributeString, cssClasses, attr) {
  return getPresentationAttributes(attributeString, cssClasses)[attr] !== undefined;
}

function getRootPresentationAttributes(svgContent, cssClasses) {
  const svgTagMatch = svgContent.match(/<svg\b[^>]*>/);
  if (!svgTagMatch) return {};

  return getPresentationAttributes(svgTagMatch[0], cssClasses);
}

function appendAttribute(tag, attr, value) {
  const end = tag.endsWith('/>') ? '/>' : '>';
  const tagStart = tag.slice(0, -end.length).trimEnd();
  const escapedValue = String(value).replace(/"/g, '&quot;');
  return `${tagStart} ${attr}="${escapedValue}"${end}`;
}

function materializeInheritedPresentationAttributes(svgString, rootAttributes, cssClasses) {
  const tagRegex = /<\/?([A-Za-z][\w:-]*)([^<>]*)>/g;
  const stack = [rootAttributes];
  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = tagRegex.exec(svgString)) !== null) {
    const tag = match[0];
    const tagName = match[1].toLowerCase();
    const attributeString = match[2] || '';
    const isClosingTag = tag.startsWith('</');
    const isSelfClosing = /\/\s*>$/.test(tag);

    result += svgString.slice(lastIndex, match.index);

    if (isClosingTag) {
      if (stack.length > 1) {
        stack.pop();
      }
      result += tag;
      lastIndex = tagRegex.lastIndex;
      continue;
    }

    const parentAttributes = stack[stack.length - 1] || {};
    const ownAttributes = getPresentationAttributes(attributeString, cssClasses);
    const effectiveAttributes = { ...parentAttributes, ...ownAttributes };
    let nextTag = tag;

    if (graphicsElementNames.has(tagName)) {
      if (effectiveAttributes.fill === 'none' && !hasPresentationAttribute(attributeString, cssClasses, 'fill')) {
        nextTag = appendAttribute(nextTag, 'fill', 'none');
      }

      if (effectiveAttributes.stroke === 'none' && !hasPresentationAttribute(attributeString, cssClasses, 'stroke')) {
        nextTag = appendAttribute(nextTag, 'stroke', 'none');
      }

      if (effectiveAttributes.stroke && effectiveAttributes.stroke !== 'none') {
        strokeDetailAttributes.forEach(attr => {
          if (effectiveAttributes[attr] !== undefined && !hasPresentationAttribute(attributeString, cssClasses, attr)) {
            nextTag = appendAttribute(nextTag, attr, effectiveAttributes[attr]);
          }
        });
      }
    }

    result += nextTag;

    if (!isSelfClosing) {
      stack.push(effectiveAttributes);
    }

    lastIndex = tagRegex.lastIndex;
  }

  return result + svgString.slice(lastIndex);
}

function styleStringToObject(styleString, stripColors) {
  const styles = {};
  const declarations = parseStyleDeclarations(styleString);

  Object.entries(declarations).forEach(([prop, value]) => {
    const camelProp = toCamelCase(prop);

    if (stripColors) {
      if ((camelProp === 'fill' || camelProp === 'stroke') && value === 'none') {
        styles[camelProp] = value;
      } else if (camelProp !== 'fill' && camelProp !== 'stroke') {
        styles[camelProp] = parseCssValue(value);
      }
    } else {
      styles[camelProp] = parseCssValue(value);
    }
  });
  return styles;
}

function convertAttributeNames(svgString) {
  return svgString.replace(/(\s)([a-z]+(?:-[a-z]+)+)=/g, (match, space, attr) => {
    if (attr.startsWith('data-') || attr.startsWith('aria-')) {
      return match;
    }
    const camelAttr = toCamelCase(attr);
    return `${space}${camelAttr}=`;
  });
}

function convertStyleAttributes(svgString, stripColors) {
  return svgString.replace(/style="([^"]*)"/g, (match, styleString) => {
    const styleObj = styleStringToObject(styleString, stripColors);
    if (Object.keys(styleObj).length === 0) {
      return '';
    }
    return `style={${JSON.stringify(styleObj)}}`;
  });
}

function parseCssClasses(svgContent, stripColors) {
  const styleMatch = svgContent.match(/<style[^>]*>([\s\S]*?)<\/style>/);
  if (!styleMatch) return {};

  const cssText = styleMatch[1];
  const classes = {};
  const classRegex = /\.([A-Za-z_][\w-]*)\s*\{([^}]+)\}/g;
  let match;

  while ((match = classRegex.exec(cssText)) !== null) {
    const className = match[1];
    const rules = match[2];
    const styles = styleStringToObject(rules, stripColors);
    classes[className] = styles;
  }

  return classes;
}

function applyClassStyles(svgString, cssClasses) {
  return svgString.replace(/class="([^"]+)"/g, (match, className) => {
    const styles = getClassNames(className).reduce((mergedStyles, currentClassName) => {
      const currentStyles = cssClasses[currentClassName];
      return currentStyles ? { ...mergedStyles, ...currentStyles } : mergedStyles;
    }, {});

    if (Object.keys(styles).length > 0) {
      return `style={${JSON.stringify(styles)}}`;
    }
    return '';
  });
}

function formatJsx(jsx) {
  return jsx
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .map(line => `      ${line}`)
    .join('\n');
}

const svgFiles = fs.readdirSync(svgDir).filter(file => file.endsWith('.svg'));

const noColorizeIcons = ['sigstore', 'gpu-fan', 'gpu-no-fan'];

svgFiles.forEach(file => {
  const name = path.basename(file, '.svg');
  const componentName = toPascalCase(name);
  const shouldStripColors = !noColorizeIcons.includes(name);

  const svgContent = fs.readFileSync(path.join(svgDir, file), 'utf8');

  const viewBoxMatch = svgContent.match(/viewBox="([^"]+)"/);
  const viewBox = getIconViewBox(name, viewBoxMatch ? viewBoxMatch[1] : '0 0 445 445');

  const rawCssClasses = parseCssClasses(svgContent, false);
  const cssClasses = parseCssClasses(svgContent, shouldStripColors);
  const rootPresentationAttributes = getRootPresentationAttributes(svgContent, rawCssClasses);

  let pathsAndShapes = svgContent
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg[^>]*>/g, '')
    .replace(/<\/svg>/g, '')
    .replace(/<defs>[\s\S]*?<\/defs>/g, '')
    .replace(/id="[^"]*"/g, '')
    .replace(/data-name="[^"]*"/g, '')
    .replace(/xmlns="[^"]*"/g, '')
    .replace(/xmlns:xlink="[^"]*"/g, '')
    .replace(/version="[^"]*"/g, '')
    .replace(/viewBox="[^"]*"/g, '')
    .trim();

  pathsAndShapes = materializeInheritedPresentationAttributes(pathsAndShapes, rootPresentationAttributes, rawCssClasses);
  pathsAndShapes = applyClassStyles(pathsAndShapes, cssClasses);

  if (shouldStripColors) {
    pathsAndShapes = pathsAndShapes
      .replace(/\s+fill="(?!none)[^"]*"/g, '')
      .replace(/\s+stroke="(?!none)[^"]*"/g, '');
    pathsAndShapes = convertStyleAttributes(pathsAndShapes, true);
  } else {
    pathsAndShapes = pathsAndShapes
      .replace(/<rect[^>]*fill="none"[^>]*\/>/g, '')
      .replace(/<rect[^>]*fill="none"[^>]*><\/rect>/g, '');
    pathsAndShapes = convertStyleAttributes(pathsAndShapes, false);
  }

  pathsAndShapes = convertAttributeNames(pathsAndShapes);

  pathsAndShapes = pathsAndShapes
    .replace(/<g\s*>\s*<\/g>/g, '')
    .replace(/<g\s*\/>/g, '')
    .replace(/<title>[^<]*<\/title>/g, '')
    .replace(/\s+>/g, '>')
    .replace(/>\s+</g, '><')
    .trim();

  const formattedPaths = formatJsx(pathsAndShapes);

  const strokeProp = shouldStripColors ? '' : ' stroke="none"';
  const fillProp = shouldStripColors ? '' : ' fill="#000"';

  const componentContent = `import React from 'react';
import { IconBase } from '../IconBase';
import { IconBaseProps } from '../types';

export function Tf${componentName}(props: IconBaseProps) {
  return (
    <IconBase viewBox="${viewBox}"${strokeProp}${fillProp} {...props}>
${formattedPaths}
    </IconBase>
  );
}
`;

  const outputPath = path.join(iconsDir, `${componentName}.tsx`);
  fs.writeFileSync(outputPath, componentContent);
  console.log(`Generated ${componentName}.tsx`);
});

const indexContent = svgFiles
  .map(file => {
    const name = path.basename(file, '.svg');
    const componentName = toPascalCase(name);
    return `export { Tf${componentName} } from './icons/${componentName}';`;
  })
  .join('\n');

fs.writeFileSync(
  path.join(__dirname, '../src/index.ts'),
  `export type { IconBaseProps, IconType } from './types';\n\n${indexContent}\n`
);

console.log('Generated index.ts');
