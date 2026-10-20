const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const icons = require('../dist/index.js');
const { CATALOG_PATH, renderCatalog } = require('../scripts/generate-catalog');

test('the committed catalog lists every export and matches the SVG sources', () => {
  const catalog = renderCatalog();
  const names = [...catalog.matchAll(/^\| .+ \| `(Tf\w+)` \|/gm)].map(match => match[1]);
  assert.deepEqual(names.sort(), Object.keys(icons).sort());
  assert.equal(fs.readFileSync(CATALOG_PATH, 'utf8'), catalog, 'CATALOG.md is out of date; run npm run catalog');
});
