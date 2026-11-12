const fs = require('node:fs');
const path = require('node:path');
const svgpath = require('svgpath');
const { getIconViewBox } = require('./icon-metrics');

const ROOT_DIR = path.join(__dirname, '..');
const SVG_DIR = path.join(ROOT_DIR, 'svg');
const SWIFT_SOURCES_DIR = path.join(ROOT_DIR, 'swift/Sources/TinfoilIcons');
const ICON_ENUM_FILE = 'TinfoilIcon.swift';
const ASSET_CATALOG_DIR = 'Resources/Icons.xcassets';

// A symbol template is drawn at 100 pt, so a unit is a hundredth of the font
// size. At the medium scale, which an image has unless it asks for another,
// the icon's React viewBox maps to a square of SYMBOL_BOX_SIZE units. That
// puts the 20-unit artwork of a UI icon at 96 units: between the 90 of SF
// Symbols' square and the 99 of its circle.
const SYMBOL_BOX_SIZE = 115.2;
const CAP_HEIGHT = 70.459;
const COORDINATE_PRECISION = 3;

const TEMPLATE_WIDTH = 800;
const TEMPLATE_HEIGHT = 600;
const BASELINES = { S: 146, M: 346, L: 546 };
// The system derives every scale and weight from the small scale's three
// weights. It enlarges that scale by MEDIUM_SCALE_FACTOR for the medium one,
// and draws a weight by interpolating between the three, which carry the same
// outline.
const SYMBOL_SCALE = 'S';
const MEDIUM_SCALE_FACTOR = 1.2767;
const WEIGHT_CENTERS = { Ultralight: 265, Regular: 465, Black: 665 };
const MARGIN_OVERHANG = 20;

const ALLOWED_ATTRIBUTES = {
  svg: null,
  g: new Set(['fill', 'transform']),
  path: new Set(['d', 'fill', 'transform']),
};

const SWIFT_KEYWORDS = new Set([
  'associatedtype', 'break', 'case', 'catch', 'class', 'continue', 'default', 'defer', 'deinit', 'do', 'else',
  'enum', 'extension', 'fallthrough', 'false', 'fileprivate', 'for', 'func', 'guard', 'if', 'import', 'in',
  'init', 'inout', 'internal', 'is', 'let', 'nil', 'operator', 'private', 'protocol', 'public', 'repeat',
  'rethrows', 'return', 'self', 'static', 'struct', 'subscript', 'super', 'switch', 'throw', 'throws', 'true',
  'try', 'typealias', 'var', 'where', 'while',
]);

function parseAttributes(attributeString) {
  const attributes = {};
  for (const match of attributeString.matchAll(/([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    attributes[match[1]] = match[2] ?? match[3];
  }
  return attributes;
}

// A symbol is one flat, single-color outline filled with the nonzero rule, so
// artwork that needs anything else is refused instead of drawn wrongly.
function readArtwork(name, source) {
  const markup = source
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<title>[^<]*<\/title>/g, '');
  const paths = [];
  const transforms = [];
  let viewBox;

  for (const match of markup.matchAll(/<(\/?)([A-Za-z][\w:-]*)([^<>]*?)(\/?)>/g)) {
    const [, closing, tagName, attributeString, selfClosing] = match;
    const allowed = ALLOWED_ATTRIBUTES[tagName];
    if (allowed === undefined) {
      throw new Error(`${name}.svg: <${tagName}> has no Swift symbol equivalent`);
    }
    if (closing) {
      if (tagName === 'g') transforms.pop();
      continue;
    }

    const attributes = parseAttributes(attributeString);
    if (tagName === 'svg') {
      viewBox = attributes.viewBox;
      continue;
    }
    for (const attribute of Object.keys(attributes)) {
      if (!allowed.has(attribute)) {
        throw new Error(`${name}.svg: ${attribute} on <${tagName}> has no Swift symbol equivalent`);
      }
    }
    if (attributes.fill === 'none') {
      throw new Error(`${name}.svg: unfilled <${tagName}> has no Swift symbol equivalent`);
    }

    if (tagName === 'g') {
      if (!selfClosing) transforms.push(attributes.transform);
      continue;
    }
    if (!attributes.d) throw new Error(`${name}.svg: <path> has no path data`);
    paths.push({
      d: attributes.d,
      transforms: [attributes.transform, ...transforms.slice().reverse()].filter(Boolean),
    });
  }

  if (!viewBox) throw new Error(`${name}.svg: missing viewBox`);
  if (paths.length === 0) throw new Error(`${name}.svg: no paths`);
  return { viewBox, paths };
}

function toLinesAndCubics(segment, _index, x, y) {
  switch (segment[0]) {
    case 'H':
      return [['L', segment[1], y]];
    case 'V':
      return [['L', x, segment[1]]];
    case 'Q': {
      const [, controlX, controlY, endX, endY] = segment;
      return [[
        'C',
        x + (2 / 3) * (controlX - x),
        y + (2 / 3) * (controlY - y),
        endX + (2 / 3) * (controlX - endX),
        endY + (2 / 3) * (controlY - endY),
        endX,
        endY,
      ]];
    }
    default:
      return undefined;
  }
}

function round(value) {
  return Number(value.toFixed(COORDINATE_PRECISION));
}

function symbolGeometry(name, artwork) {
  const [minX, minY, width, height] = getIconViewBox(name, artwork.viewBox)
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (![minX, minY, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error(`${name}.svg: invalid viewBox "${artwork.viewBox}"`);
  }
  const scale = SYMBOL_BOX_SIZE / MEDIUM_SCALE_FACTOR / Math.max(width, height);
  const centerY = BASELINES[SYMBOL_SCALE] - CAP_HEIGHT / 2;

  const outlines = artwork.paths.map(({ d, transforms }) =>
    transforms
      .reduce(
        (outline, transform) => outline.transform(transform),
        svgpath(d).abs().unarc().unshort().iterate(toLinesAndCubics),
      )
      .translate(-(minX + width / 2), -(minY + height / 2))
      .scale(scale),
  );

  return {
    halfWidth: (width * scale) / 2,
    pathsAt: centerX =>
      outlines.map(outline =>
        svgpath(outline.toString()).translate(centerX, centerY).round(COORDINATE_PRECISION).toString(),
      ),
  };
}

function renderSymbol(name, source) {
  const { halfWidth, pathsAt } = symbolGeometry(name, readArtwork(name, source));
  const marginTop = round(BASELINES[SYMBOL_SCALE] - CAP_HEIGHT - MARGIN_OVERHANG);
  const marginHeight = round(CAP_HEIGHT + MARGIN_OVERHANG * 2);

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg width="${TEMPLATE_WIDTH}" height="${TEMPLATE_HEIGHT}" version="1.1" xmlns="http://www.w3.org/2000/svg">`,
    '  <g id="Notes">',
    `    <text id="template-version" x="${TEMPLATE_WIDTH - 15}" y="${TEMPLATE_HEIGHT - 25}" font-size="9" text-anchor="end">Template v.3.0</text>`,
    '  </g>',
    '  <g id="Guides" stroke="rgb(39,170,225)" stroke-width="0.5">',
  ];
  for (const [scale, baseline] of Object.entries(BASELINES)) {
    lines.push(`    <path id="Capline-${scale}" d="M18,${round(baseline - CAP_HEIGHT)} l${TEMPLATE_WIDTH},0"/>`);
    lines.push(`    <path id="Baseline-${scale}" d="M18,${baseline} l${TEMPLATE_WIDTH},0"/>`);
  }
  for (const [weight, centerX] of Object.entries(WEIGHT_CENTERS)) {
    for (const [side, x] of [['left', centerX - halfWidth], ['right', centerX + halfWidth]]) {
      lines.push(`    <path id="${side}-margin-${weight}-${SYMBOL_SCALE}" d="M${round(x)},${marginTop} l0,${marginHeight}"/>`);
    }
  }
  lines.push('  </g>', '  <g id="Symbols">');
  for (const [weight, centerX] of Object.entries(WEIGHT_CENTERS)) {
    lines.push(`    <g id="${weight}-${SYMBOL_SCALE}">`);
    for (const d of pathsAt(centerX)) lines.push(`      <path d="${d}"/>`);
    lines.push('    </g>');
  }
  lines.push('  </g>', '</svg>', '');
  return lines.join('\n');
}

function toSwiftCaseName(name) {
  const camelCase = name.replace(/-([a-z0-9])/g, (_match, character) => character.toUpperCase());
  if (!/^[a-z][A-Za-z0-9]*$/.test(camelCase)) {
    throw new Error(`${name}.svg: "${camelCase}" is not a Swift identifier`);
  }
  return camelCase;
}

function renderIconEnum(names) {
  const cases = names.map(name => {
    const caseName = toSwiftCaseName(name);
    const identifier = SWIFT_KEYWORDS.has(caseName) ? `\`${caseName}\`` : caseName;
    return caseName === name ? `    case ${identifier}` : `    case ${identifier} = "${name}"`;
  });
  return [
    '// Generated from svg/ by scripts/generate-swift.js. Do not edit.',
    '',
    '/// An icon in the Tinfoil set. Its raw value is the name of its symbol in the package.',
    'public enum TinfoilIcon: String, CaseIterable, Sendable {',
    ...cases,
    '}',
    '',
  ].join('\n');
}

function renderJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

// Maps each generated file, relative to the Swift sources, to its content.
function renderSwiftPackage() {
  const names = fs.readdirSync(SVG_DIR)
    .filter(file => file.endsWith('.svg'))
    .map(file => path.basename(file, '.svg'))
    .sort();
  const catalogInfo = { author: 'xcode', version: 1 };

  const files = new Map();
  files.set(ICON_ENUM_FILE, renderIconEnum(names));
  files.set(`${ASSET_CATALOG_DIR}/Contents.json`, renderJson({ info: catalogInfo }));
  for (const name of names) {
    const symbolDir = `${ASSET_CATALOG_DIR}/${name}.symbolset`;
    files.set(`${symbolDir}/Contents.json`, renderJson({
      info: catalogInfo,
      symbols: [{ filename: `${name}.svg`, idiom: 'universal' }],
    }));
    files.set(`${symbolDir}/${name}.svg`, renderSymbol(name, fs.readFileSync(path.join(SVG_DIR, `${name}.svg`), 'utf8')));
  }
  return files;
}

if (require.main === module) {
  fs.rmSync(path.join(SWIFT_SOURCES_DIR, ASSET_CATALOG_DIR), { recursive: true, force: true });
  for (const [file, content] of renderSwiftPackage()) {
    const target = path.join(SWIFT_SOURCES_DIR, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

module.exports = {
  ASSET_CATALOG_DIR,
  ICON_ENUM_FILE,
  SWIFT_SOURCES_DIR,
  SYMBOL_BOX_SIZE,
  renderSwiftPackage,
  renderSymbol,
};
