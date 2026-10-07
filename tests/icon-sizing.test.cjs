const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const icons = require('../dist/index.js');

function renderSvgTag(Icon, props) {
  const markup = renderToStaticMarkup(createElement(Icon, props));
  return markup.slice(0, markup.indexOf('>') + 1);
}

test('every icon defaults to a square one-em layout box', () => {
  for (const [name, Icon] of Object.entries(icons)) {
    const svg = renderSvgTag(Icon);
    assert.match(svg, /\swidth="1em"/, name);
    assert.match(svg, /\sheight="1em"/, name);
  }
});

test('numeric and CSS sizes set both dimensions, including zero', () => {
  for (const size of [0, 16, 24, '1.5em', '20px']) {
    const svg = renderSvgTag(icons.TfEye, { size });
    assert.ok(svg.includes(` width="${size}"`), svg);
    assert.ok(svg.includes(` height="${size}"`), svg);
  }
});

test('explicit SVG dimensions override size independently', () => {
  const svg = renderSvgTag(icons.TfEye, { size: 24, width: 48, height: 32 });
  assert.match(svg, /\swidth="48"/);
  assert.match(svg, /\sheight="32"/);

  const widthOnly = renderSvgTag(icons.TfEye, { size: 24, width: 48 });
  assert.match(widthOnly, /\swidth="48"/);
  assert.match(widthOnly, /\sheight="24"/);

  const heightOnly = renderSvgTag(icons.TfEye, { size: 24, height: 32 });
  assert.match(heightOnly, /\swidth="24"/);
  assert.match(heightOnly, /\sheight="32"/);
});

test('CSS sizing is preserved without inline padding or transforms', () => {
  const svg = renderSvgTag(icons.TfEye, {
    className: 'h-5 w-5',
    style: { width: 20, height: 20 },
  });
  assert.match(svg, /class="h-5 w-5"/);
  assert.match(svg, /style="width:20px;height:20px"/);
});

test('UI artwork has optical padding while Sigstore retains its native viewBox', () => {
  for (const [name, Icon] of Object.entries(icons)) {
    const svg = renderSvgTag(Icon);
    const expectedViewBox =
      name === 'TfSigstore'
        ? '0 0 256 275'
        : name === 'TfStop'
          ? '-6 -6 32 32'
          : '-2 -2 24 24';
    assert.ok(svg.includes(`viewBox="${expectedViewBox}"`), `${name}: ${svg}`);
  }
});

test('consumers can explicitly override the padded viewBox', () => {
  for (const name of ['TfEye', 'TfStop', 'TfSigstore']) {
    const svg = renderSvgTag(icons[name], { viewBox: '0 0 20 20' });
    assert.match(svg, /viewBox="0 0 20 20"/, name);
  }
});
