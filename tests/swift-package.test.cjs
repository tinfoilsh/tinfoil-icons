const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const {
  ASSET_CATALOG_DIR,
  SWIFT_SOURCES_DIR,
  renderSwiftPackage,
  renderSymbol,
} = require('../scripts/generate-swift');

const GEOMETRY_TOLERANCE = 0.01;
const WEIGHTS = ['Ultralight', 'Regular', 'Black'];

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

function guide(symbol, id) {
  const [, x, y] = symbol.match(new RegExp(`id="${id}" d="M([\\d.]+),([\\d.]+) `));
  return { x: Number(x), y: Number(y) };
}

function pathData(symbol, weight) {
  const group = symbol.match(new RegExp(`<g id="${weight}-S">([\\s\\S]*?)</g>`))[1];
  return [...group.matchAll(/\sd="([^"]+)"/g)].map(match => match[1]);
}

// The symbols only hold absolute lines and cubics, whose extremes on these
// straight-edged shapes are their points.
function bounds(symbol, weight) {
  const numbers = pathData(symbol, weight).flatMap(d => d.match(/-?\d+(?:\.\d+)?/g).map(Number));
  const xs = numbers.filter((_value, index) => index % 2 === 0);
  const ys = numbers.filter((_value, index) => index % 2 === 1);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

function assertClose(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) <= GEOMETRY_TOLERANCE, `${message}: ${actual} is not ${expected}`);
}

test('the committed Swift package matches the SVG sources', () => {
  const rendered = renderSwiftPackage();
  for (const [file, content] of rendered) {
    const target = path.join(SWIFT_SOURCES_DIR, file);
    assert.ok(fs.existsSync(target), `${file} is missing; run npm run swift`);
    assert.equal(fs.readFileSync(target, 'utf8'), content, `${file} is out of date; run npm run swift`);
  }
  const committed = listFiles(path.join(SWIFT_SOURCES_DIR, ASSET_CATALOG_DIR))
    .filter(file => path.basename(file) !== '.DS_Store')
    .map(file => `${ASSET_CATALOG_DIR}/${file}`);
  assert.deepEqual(
    committed.filter(file => !rendered.has(file)),
    [],
    'the asset catalog holds symbols with no SVG source; run npm run swift',
  );
});

test('every SVG is a case of the Swift icon enum', () => {
  const cases = new Map(
    [...renderSwiftPackage().get('TinfoilIcon.swift').matchAll(/^ {4}case `?(\w+)`?(?: = "([^"]+)")?$/gm)].map(
      match => [match[2] ?? match[1], match[1]],
    ),
  );
  const names = fs.readdirSync(path.join(__dirname, '../svg'))
    .filter(file => file.endsWith('.svg'))
    .map(file => path.basename(file, '.svg'));
  assert.deepEqual([...cases.keys()].sort(), names.sort());
  assert.equal(cases.get('brain-circuit'), 'brainCircuit');
  assert.equal(cases.get('number-10'), 'number10');
  assert.equal(new Set(cases.values()).size, cases.size);
});

test('a symbol centers the padded artwork on the cap height at every weight', () => {
  const symbol = renderSymbol('box', wrap('<path d="M0 0h20v20h-20z"/>'));
  const centerY = (guide(symbol, 'Capline-S').y + guide(symbol, 'Baseline-S').y) / 2;

  for (const weight of WEIGHTS) {
    const left = guide(symbol, `left-margin-${weight}-S`).x;
    const right = guide(symbol, `right-margin-${weight}-S`).x;
    const { minX, maxX, minY, maxY } = bounds(symbol, weight);

    assertClose((minX + maxX) / 2, (left + right) / 2, `${weight} horizontal center`);
    assertClose((minY + maxY) / 2, centerY, `${weight} vertical center`);
    assertClose(maxX - minX, maxY - minY, `${weight} proportions`);
    assertClose((right - left) / (maxX - minX), 24 / 20, `${weight} padding`);
  }
});

test('a symbol keeps the optical size of the stop control', () => {
  const square = '<path d="M0 0h20v20h-20z"/>';
  const box = bounds(renderSymbol('box', wrap(square)), 'Regular');
  const stop = bounds(renderSymbol('stop', wrap(square)), 'Regular');
  assertClose((stop.maxX - stop.minX) / (box.maxX - box.minX), 24 / 32, 'stop scale');
});

test('a symbol applies path and group transforms innermost first', () => {
  const plain = bounds(renderSymbol('box', wrap('<path d="M12 4h6v2h-6z"/>')), 'Regular');
  const transformed = bounds(
    renderSymbol('box', wrap('<g transform="translate(10 0)"><path transform="rotate(90)" d="M4 -8h2v6h-2z"/></g>')),
    'Regular',
  );
  for (const edge of ['minX', 'maxX', 'minY', 'maxY']) {
    assertClose(transformed[edge], plain[edge], edge);
  }
});

test('a symbol turns arcs and quadratic curves into cubics', () => {
  const symbol = renderSymbol('box', wrap('<path d="M2 10a8 8 0 0 1 16 0q-8 12-16 0z"/>'));
  const commands = new Set(pathData(symbol, 'Regular').join('').match(/[A-Za-z]/g));
  assert.deepEqual([...commands].sort(), ['C', 'M', 'Z']);
  const { minX, maxX } = bounds(symbol, 'Regular');
  const left = guide(symbol, 'left-margin-Regular-S').x;
  const right = guide(symbol, 'right-margin-Regular-S').x;
  assertClose((maxX - minX) / (right - left), 16 / 24, 'arc width');
});

test('artwork a symbol cannot draw is refused', () => {
  for (const markup of [
    '<circle cx="10" cy="10" r="8"/>',
    '<path fill-rule="evenodd" d="M0 0h20v20h-20z"/>',
    '<path stroke="#000" d="M0 0h20"/>',
    '<path fill="none" d="M0 0h20v20h-20z"/>',
    '<g opacity="0.5"><path d="M0 0h20v20h-20z"/></g>',
    '<path/>',
    '',
  ]) {
    assert.throws(() => renderSymbol('box', wrap(markup)), /box\.svg/, markup);
  }
  assert.throws(() => renderSymbol('box', '<svg><path d="M0 0h20v20h-20z"/></svg>'), /viewBox/);
});
