const fs = require('node:fs');
const path = require('node:path');
const svgpath = require('svgpath');
const { readArtwork } = require('./artwork');
const { getIconViewBox } = require('./icon-metrics');

const ROOT_DIR = path.join(__dirname, '..');
const SVG_DIR = path.join(ROOT_DIR, 'svg');
const ANDROID_SOURCES_DIR = path.join(ROOT_DIR, 'android/src/main');
const DRAWABLE_DIR = 'res/drawable';
const KOTLIN_PACKAGE = 'sh.tinfoil.icons';
const ICON_ENUM_FILE = `kotlin/${KOTLIN_PACKAGE.replaceAll('.', '/')}/TinfoilIcon.kt`;

// Every drawable is named with this prefix, so that it does not collide with
// the resources of the app that holds it.
const RESOURCE_PREFIX = 'tinfoil_icon_';

// An icon is 24 dp wide, the size of Android's own icons, as a React
// component is 24 px wide.
const ICON_SIZE_DP = 24;
const COORDINATE_PRECISION = 3;

// The icons are drawn in black, which the tint of whatever draws them
// replaces, as for the React components and the Swift symbols.
const FILL_COLOR = '#FF000000';

function round(value) {
  return Number(value.toFixed(COORDINATE_PRECISION));
}

function drawableName(name) {
  return `${RESOURCE_PREFIX}${name.replaceAll('-', '_')}`;
}

function toKotlinEntryName(name) {
  const pascalCase = name
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  if (!/^[A-Z][A-Za-z0-9]*$/.test(pascalCase)) {
    throw new Error(`${name}.svg: "${pascalCase}" is not a Kotlin identifier`);
  }
  return pascalCase;
}

// A vector drawable of the icon, its artwork moved into the viewport the
// React components draw it in.
function renderDrawable(name, source) {
  const artwork = readArtwork(name, source, 'Android vector');
  const [minX, minY, width, height] = getIconViewBox(name, artwork.viewBox)
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (![minX, minY, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error(`${name}.svg: invalid viewBox "${artwork.viewBox}"`);
  }
  const scale = ICON_SIZE_DP / Math.max(width, height);
  const paths = artwork.paths.map(({ d, transforms }) =>
    transforms
      .reduce((outline, transform) => outline.transform(transform), svgpath(d).abs())
      .translate(-minX, -minY)
      .round(COORDINATE_PRECISION)
      .toString(),
  );

  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<!-- Generated from svg/${name}.svg by scripts/generate-android.js. Do not edit. -->`,
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
    `    android:width="${round(width * scale)}dp"`,
    `    android:height="${round(height * scale)}dp"`,
    `    android:viewportWidth="${round(width)}"`,
    `    android:viewportHeight="${round(height)}">`,
  ];
  for (const pathData of paths) {
    lines.push(
      '    <path',
      `        android:fillColor="${FILL_COLOR}"`,
      `        android:pathData="${pathData}" />`,
    );
  }
  lines.push('</vector>', '');
  return lines.join('\n');
}

function renderIconEnum(names) {
  const entries = names.map(name => `    ${toKotlinEntryName(name)}(R.drawable.${drawableName(name)}),`);
  return [
    '// Generated from svg/ by scripts/generate-android.js. Do not edit.',
    '',
    `package ${KOTLIN_PACKAGE}`,
    '',
    'import androidx.annotation.DrawableRes',
    '',
    '/**',
    ' * An icon in the Tinfoil set, as the vector drawable that draws it. These',
    ` * sources belong in an Android library whose namespace is \`${KOTLIN_PACKAGE}\`.`,
    ' */',
    'enum class TinfoilIcon(',
    '    @DrawableRes val drawable: Int,',
    ') {',
    ...entries,
    '}',
    '',
  ].join('\n');
}

// Maps each generated file, relative to the Android sources, to its content.
function renderAndroidSources() {
  const names = fs.readdirSync(SVG_DIR)
    .filter(file => file.endsWith('.svg'))
    .map(file => path.basename(file, '.svg'))
    .sort();
  const drawables = new Map(names.map(name => [drawableName(name), name]));
  if (drawables.size !== names.length) {
    throw new Error('Two icons share a drawable name');
  }

  const files = new Map();
  files.set(ICON_ENUM_FILE, renderIconEnum(names));
  for (const name of names) {
    files.set(
      `${DRAWABLE_DIR}/${drawableName(name)}.xml`,
      renderDrawable(name, fs.readFileSync(path.join(SVG_DIR, `${name}.svg`), 'utf8')),
    );
  }
  return files;
}

if (require.main === module) {
  fs.rmSync(ANDROID_SOURCES_DIR, { recursive: true, force: true });
  for (const [file, content] of renderAndroidSources()) {
    const target = path.join(ANDROID_SOURCES_DIR, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

module.exports = {
  ANDROID_SOURCES_DIR,
  DRAWABLE_DIR,
  ICON_ENUM_FILE,
  renderAndroidSources,
  renderDrawable,
};
