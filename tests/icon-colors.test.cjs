const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const icons = require('../dist/index.js');

function renderSvgTag(Icon, props) {
  const markup = renderToStaticMarkup(createElement(Icon, props));
  return markup.slice(0, markup.indexOf('>') + 1);
}

test('every exported icon leaves default colors to inherited and class styles', () => {
  for (const [name, Icon] of Object.entries(icons)) {
    const svg = renderSvgTag(Icon, {
      className: 'text-secondary dark:text-light',
    });
    assert.match(svg, /^<svg\s/, name);
    assert.match(svg, /class="text-secondary dark:text-light"/, name);
    assert.doesNotMatch(svg, /\sstyle=/, name);
  }
});

test('undefined and empty colors do not add a default inline color', () => {
  for (const color of [undefined, '']) {
    const svg = renderSvgTag(icons.TfDocument, {
      color,
      style: { opacity: 0.5 },
    });
    assert.match(svg, /style="opacity:0.5"/);
    assert.match(svg, /fill="currentColor"/);
    assert.match(svg, /stroke="currentColor"/);
  }
});

test('explicit color props remain inline overrides', () => {
  for (const color of ['#005050', 'currentColor', 'var(--icon-color)']) {
    const svg = renderSvgTag(icons.TfDocument, {
      className: 'text-secondary',
      color,
    });
    assert.ok(svg.includes(`style="color:${color}"`), svg);
  }
});

test('style.color overrides the color prop and preserves other styles', () => {
  const svg = renderSvgTag(icons.TfDocument, {
    color: 'red',
    style: { color: 'royalblue', opacity: 0 },
  });
  assert.match(svg, /style="color:royalblue;opacity:0"/);
});

test('style-only colors work without mutating the supplied style', () => {
  const style = Object.freeze({ color: 'royalblue', opacity: 0.5 });
  const svg = renderSvgTag(icons.TfDocument, { style });
  assert.match(svg, /style="color:royalblue;opacity:0.5"/);
  assert.deepEqual(style, { color: 'royalblue', opacity: 0.5 });
});

test('style can unset an explicit color so CSS controls it', () => {
  const svg = renderSvgTag(icons.TfDocument, {
    color: 'red',
    style: { color: undefined },
  });
  assert.doesNotMatch(svg, /\sstyle=/);
});

test('color changes preserve dimensions, accessibility, and artwork', () => {
  const markup = renderToStaticMarkup(
    createElement(icons.TfDocument, {
      size: 32,
      width: 32,
      title: 'Document & attachment',
      'aria-hidden': true,
      focusable: false,
    }),
  );
  assert.match(markup, /height="32"/);
  assert.match(markup, /width="32"/);
  assert.match(markup, /viewBox="-2 -2 24 24"/);
  assert.match(markup, /aria-hidden="true"/);
  assert.match(markup, /focusable="false"/);
  assert.match(markup, /<title>Document &amp; attachment<\/title>/);
  assert.match(markup, /<path\s/);
});
