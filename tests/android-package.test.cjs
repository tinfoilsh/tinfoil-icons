const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const {
  ANDROID_SOURCES_DIR,
  DRAWABLE_DIR,
  ICON_ENUM_FILE,
  renderAndroidSources,
  renderDrawable,
} = require('../scripts/generate-android');

function listFiles(directory, prefix = '') {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? listFiles(path.join(directory, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  );
}

function wrap(markup) {
  return `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">${markup}</svg>`;
}

function attribute(drawable, name) {
  return drawable.match(new RegExp(`android:${name}="([^"]+)"`))[1];
}

function pathData(drawable) {
  return [...drawable.matchAll(/android:pathData="([^"]+)"/g)].map(match => match[1]);
}

test('the committed Android sources match the SVG sources', () => {
  const rendered = renderAndroidSources();
  for (const [file, content] of rendered) {
    const target = path.join(ANDROID_SOURCES_DIR, file);
    assert.ok(fs.existsSync(target), `${file} is missing; run npm run android`);
    assert.equal(fs.readFileSync(target, 'utf8'), content, `${file} is out of date; run npm run android`);
  }
  const committed = listFiles(ANDROID_SOURCES_DIR).filter(file => path.basename(file) !== '.DS_Store');
  assert.deepEqual(
    committed.filter(file => !rendered.has(file)),
    [],
    'the Android sources hold files with no SVG source; run npm run android',
  );
});

test('every SVG is an entry of the Kotlin icon enum, drawn by its own drawable', () => {
  const sources = renderAndroidSources();
  const entries = new Map(
    [...sources.get(ICON_ENUM_FILE).matchAll(/^ {4}(\w+)\(R\.drawable\.(\w+)\),$/gm)].map(match => [match[2], match[1]]),
  );
  const names = fs.readdirSync(path.join(__dirname, '../svg'))
    .filter(file => file.endsWith('.svg'))
    .map(file => path.basename(file, '.svg'));

  assert.equal(entries.size, names.length);
  for (const drawable of entries.keys()) {
    assert.ok(sources.has(`${DRAWABLE_DIR}/${drawable}.xml`), `${drawable} has no drawable`);
  }
  assert.equal(entries.get('tinfoil_icon_brain_circuit'), 'BrainCircuit');
  assert.equal(entries.get('tinfoil_icon_number_10'), 'Number10');
  assert.equal(new Set(entries.values()).size, entries.size);
});

test('a drawable draws the artwork where the React components draw it', () => {
  const drawable = renderDrawable(
    'square',
    wrap('<g transform="translate(1 1)"><path d="M0 0h18v18H0z" fill="black"/></g>'),
  );

  // The 20-unit artwork is padded into the 24-unit viewBox the React
  // components draw it in, at Android's icon size.
  assert.equal(attribute(drawable, 'viewportWidth'), '24');
  assert.equal(attribute(drawable, 'viewportHeight'), '24');
  assert.equal(attribute(drawable, 'width'), '24dp');
  assert.equal(attribute(drawable, 'fillColor'), '#FF000000');
  assert.deepEqual(pathData(drawable), ['M3 3H21V21H3Z']);
});

test('artwork that is not square keeps its proportions', () => {
  const drawable = renderDrawable(
    'banner',
    '<svg viewBox="0 0 40 20" xmlns="http://www.w3.org/2000/svg"><path d="M0 0H40V20H0Z"/></svg>',
  );

  assert.equal(attribute(drawable, 'width'), '24dp');
  assert.equal(attribute(drawable, 'height'), '12dp');
  assert.equal(attribute(drawable, 'viewportWidth'), '40');
});

test('artwork that an Android vector would draw wrongly is refused', () => {
  assert.throws(() => renderDrawable('ring', wrap('<circle cx="10" cy="10" r="8"/>')), /has no Android vector equivalent/);
  assert.throws(
    () => renderDrawable('outline', wrap('<path d="M0 0H20" stroke="black" fill="none"/>')),
    /has no Android vector equivalent/,
  );
});
