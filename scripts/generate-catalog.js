const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.join(__dirname, '..');
const SVG_DIR = path.join(ROOT_DIR, 'svg');
const CATALOG_PATH = path.join(ROOT_DIR, 'CATALOG.md');
const PREVIEW_SIZE = 32;

function renderCatalog() {
  const icons = fs.readdirSync(SVG_DIR)
    .filter(file => file.endsWith('.svg'))
    .map(file => ({
      file: file.toLowerCase(),
      name: `Tf${path.basename(file, '.svg').split('-').map(word => word[0].toUpperCase() + word.slice(1)).join('')}`,
    }))
    .sort((left, right) => left.name.localeCompare(right.name, 'en', { numeric: true }));

  assert.equal(new Set(icons.map(icon => icon.file)).size, icons.length);

  const rows = icons.map(({ file, name }) =>
    `| <img src="svg/${file}" width="${PREVIEW_SIZE}" height="${PREVIEW_SIZE}" alt="${name}"> | \`${name}\` | [\`${file}\`](svg/${file}) |`
  );

  return [
    '# Icon catalog',
    '',
    `${icons.length} named React icon exports. Import any name below from \`@tinfoilsh/tinfoil-icons\`.`,
    '',
    'All icons accept `size`, `color`, `title`, `className`, `style`, and SVG attributes. The default size is `1em`.',
    '',
    'Previews use the original SVG artwork and are best viewed in a light theme. React components inherit the current text color, except for the unchanged Sigstore artwork.',
    '',
    'Some names share artwork for compatibility. See the [v2.3.0 migration guide](https://github.com/tinfoilsh/tinfoil-icons/blob/v2.3.0/MIGRATION.md) for preferred names, removed exports, and upgrade instructions.',
    '',
    'Regenerate this catalog after updating icons with `npm run catalog`.',
    '',
    '| Preview | React export | SVG source |',
    '| :---: | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

if (require.main === module) {
  fs.writeFileSync(CATALOG_PATH, renderCatalog());
}

module.exports = { CATALOG_PATH, renderCatalog };
