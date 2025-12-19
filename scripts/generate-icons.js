const fs = require('fs');
const path = require('path');

const svgDir = path.join(__dirname, '../svg');
const iconsDir = path.join(__dirname, '../src/icons');

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

function toPascalCase(str) {
  return str
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

function styleStringToObject(styleString) {
  const styles = {};
  styleString.split(';').forEach(rule => {
    const [prop, value] = rule.split(':').map(s => s.trim());
    if (prop && value) {
      const camelProp = prop.replace(/-([a-z])/g, g => g[1].toUpperCase());
      if (camelProp === 'fill' && value === 'none') {
        styles[camelProp] = value;
      } else if (camelProp !== 'fill' && camelProp !== 'stroke') {
        styles[camelProp] = value;
      }
    }
  });
  return JSON.stringify(styles);
}

function convertStyleAttributes(svgString) {
  return svgString.replace(/style="([^"]*)"/g, (match, styleString) => {
    const styleObj = styleStringToObject(styleString);
    if (styleObj === '{}') {
      return '';
    }
    return `style={${styleObj}}`;
  });
}

function parseCssClasses(svgContent) {
  const styleMatch = svgContent.match(/<style[^>]*>([\s\S]*?)<\/style>/);
  if (!styleMatch) return {};

  const cssText = styleMatch[1];
  const classes = {};
  const classRegex = /\.(\w+)\s*\{([^}]+)\}/g;
  let match;

  while ((match = classRegex.exec(cssText)) !== null) {
    const className = match[1];
    const rules = match[2];
    const styles = {};

    rules.split(';').forEach(rule => {
      const [prop, value] = rule.split(':').map(s => s.trim());
      if (prop && value) {
        const camelProp = prop.replace(/-([a-z])/g, g => g[1].toUpperCase());
        if (camelProp === 'fill' && value === 'none') {
          styles[camelProp] = value;
        } else if (camelProp !== 'fill' && camelProp !== 'stroke') {
          styles[camelProp] = value;
        }
      }
    });

    classes[className] = styles;
  }

  return classes;
}

function applyClassStyles(svgString, cssClasses) {
  return svgString.replace(/class="([^"]+)"/g, (match, className) => {
    const styles = cssClasses[className];
    if (styles && Object.keys(styles).length > 0) {
      return `style={${JSON.stringify(styles)}}`;
    }
    return '';
  });
}

const svgFiles = fs.readdirSync(svgDir).filter(file => file.endsWith('.svg'));

const noColorizeIcons = ['sigstore', 'gpu', 'gpu-fan', 'gpu-no-fan'];

svgFiles.forEach(file => {
  const name = path.basename(file, '.svg');
  const componentName = toPascalCase(name);
  const shouldStripColors = !noColorizeIcons.includes(name);

  const svgContent = fs.readFileSync(path.join(svgDir, file), 'utf8');

  const viewBoxMatch = svgContent.match(/viewBox="([^"]+)"/);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 445 445';

  const cssClasses = parseCssClasses(svgContent);

  let pathsAndShapes = svgContent
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg[^>]*>/g, '')
    .replace(/<\/svg>/g, '')
    .replace(/<defs>[\s\S]*?<\/defs>/g, '')
    .replace(/id="[^"]*"/g, '')
    .replace(/data-name="[^"]*"/g, '')
    .replace(/xmlns="[^"]*"/g, '')
    .replace(/viewBox="[^"]*"/g, '')
    .trim();

  pathsAndShapes = applyClassStyles(pathsAndShapes, cssClasses);

  if (shouldStripColors) {
    pathsAndShapes = pathsAndShapes
      .replace(/\s+fill="(?!none)[^"]*"/g, '')
      .replace(/\s+stroke="[^"]*"/g, '');
    pathsAndShapes = convertStyleAttributes(pathsAndShapes);
  } else {
    pathsAndShapes = pathsAndShapes
      .replace(/<rect[^>]*fill="none"[^>]*\/>/g, '')
      .replace(/<rect[^>]*fill="none"[^>]*><\/rect>/g, '');
  }

  const strokeProp = shouldStripColors ? '' : ' stroke="none"';
  const fillProp = shouldStripColors ? '' : ' fill="#000"';

  const componentContent = `import React from 'react';
import { IconBase } from '../IconBase';
import { IconBaseProps } from '../types';

export function Tf${componentName}(props: IconBaseProps) {
  return (
    <IconBase viewBox="${viewBox}"${strokeProp}${fillProp} {...props}>
      ${pathsAndShapes}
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
