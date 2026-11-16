const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { createElement, Fragment } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const icons = require('../dist/index.js');
const animated = require('../animated');

const SOURCE_DIR = path.join(__dirname, '../svg/animated');
// Animated icons whose rest pose is another icon's artwork.
const STATIC_FOR = { TfLockOpeningAnimated: 'TfLockLocked' };

function componentName(file) {
  const pascal = path
    .basename(file, '.svg')
    .split('-')
    .map(word => word[0].toUpperCase() + word.slice(1))
    .join('');
  return `Tf${pascal}Animated`;
}

function svgTag(markup) {
  return markup.slice(0, markup.indexOf('>') + 1);
}

function attribute(tag, name) {
  return tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
}

const names = fs.readdirSync(SOURCE_DIR).filter(file => file.endsWith('.svg')).map(componentName);

test('every animated artwork has one export and nothing else is exported', () => {
  const exported = Object.keys(animated);
  assert.deepEqual(exported.sort(), [...names].sort());
});

test('animated icons render like their static icons at rest', () => {
  for (const name of names) {
    const staticName = STATIC_FOR[name] ?? name.replace(/Animated$/, '');
    assert.equal(typeof icons[staticName], 'function', `${name}: no static ${staticName}`);
    const props = { title: name, className: 'text-secondary', 'aria-hidden': true };
    const markup = renderToStaticMarkup(createElement(animated[name], props));
    const tag = svgTag(markup);
    const staticTag = svgTag(renderToStaticMarkup(createElement(icons[staticName], props)));
    for (const attributeName of ['viewBox', 'width', 'height', 'fill', 'stroke', 'class', 'aria-hidden']) {
      assert.equal(attribute(tag, attributeName), attribute(staticTag, attributeName), `${name} ${attributeName}`);
    }
    assert.doesNotMatch(tag, /\sstyle=/, name);
    assert.ok(markup.includes(`<title>${name}</title>`), name);
    assert.doesNotMatch(markup, /animation=/, name);
    assert.doesNotMatch(markup.replace(/<mask[\s\S]*?<\/mask>/g, ''), /\sfill="(?!currentColor)/, name);
  }
});

test('animation="none", "appear", and explicit sizes render the same artwork', () => {
  const resting = renderToStaticMarkup(createElement(animated.TfPlusAnimated));
  const still = renderToStaticMarkup(createElement(animated.TfPlusAnimated, { animation: 'none' }));
  assert.equal(still, resting);
  const appearing = renderToStaticMarkup(createElement(animated.TfPlusAnimated, { animation: 'appear' }));
  assert.equal(appearing, resting);
  const sized = svgTag(renderToStaticMarkup(createElement(animated.TfStopAnimated, { size: 16, color: 'red' })));
  assert.match(sized, /\swidth="16"/);
  assert.match(sized, /\sheight="16"/);
  assert.match(sized, /style="color:red"/);
});

test('each instance gets its own mask and clip path ids', () => {
  const markup = renderToStaticMarkup(
    createElement(Fragment, null, createElement(animated.TfChat2Animated), createElement(animated.TfChat2Animated)),
  );
  const ids = [...markup.matchAll(/<mask id="([^"]+)"/g)].map(match => match[1]);
  const references = [...markup.matchAll(/mask="url\(#([^)]+)\)"/g)].map(match => match[1]);
  assert.equal(ids.length, 2);
  assert.notEqual(ids[0], ids[1]);
  assert.deepEqual(references, ids);

  const sliders = renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      createElement(animated.TfAdjustmentToggleAnimated),
      createElement(animated.TfAdjustmentToggleAnimated),
    ),
  );
  const clipIds = [...sliders.matchAll(/<clipPath id="([^"]+)"/g)].map(match => match[1]);
  const clipReferences = [...sliders.matchAll(/clip-path="url\(#([^)]+)\)"/g)].map(match => match[1]);
  assert.equal(clipIds.length, 6);
  assert.equal(new Set(clipIds).size, clipIds.length);
  assert.deepEqual(clipReferences, clipIds);
});

test('frame animations show exactly one frame at rest', () => {
  const framed = {
    TfMicrophoneAnimated: 'stand',
    TfGhost1Animated: 'hem',
    TfGhost2Animated: 'hem',
    TfContainer2Animated: 'frame',
    TfDashedCircleAnimated: 'frame',
  };
  for (const name of names.filter(name => name.startsWith('TfLock'))) framed[name] = 'frame';
  for (const [name, part] of Object.entries(framed)) {
    const markup = renderToStaticMarkup(createElement(animated[name]));
    const frames = [...markup.matchAll(new RegExp(`<path data-part="${part}"( opacity="0")?`, 'g'))];
    assert.ok(frames.length > 1, name);
    assert.equal(frames.filter(frame => !frame[1]).length, 1, name);
  }
});

test('layers that only appear while animating are hidden at rest', () => {
  const hidden = {
    TfFolderAnimated: 'layer',
    TfLightbulbAnimated: 'lit',
    TfBunkerAnimated: 'layer',
    TfBookAnimated: 'page',
    TfBook2Animated: 'page',
    TfChatAnimated: 'dot',
    TfMoonAnimated: 'star',
    TfDocumentProcessingAnimated: 'scan-line',
    TfQrCodeScanAnimated: 'scan-line',
  };
  for (const [name, part] of Object.entries(hidden)) {
    const markup = renderToStaticMarkup(createElement(animated[name]));
    const layers = [...markup.matchAll(new RegExp(`<path data-part="${part}"( opacity="0")?`, 'g'))];
    assert.ok(layers.length > 0, name);
    assert.ok(layers.every(layer => layer[1]), name);
  }
});

test('animated icons are a separate client entry', () => {
  const dist = path.join(__dirname, '../dist');
  for (const file of ['animated.js', 'animated.esm.js']) {
    assert.match(fs.readFileSync(path.join(dist, file), 'utf8'), /^'use client';/, file);
  }
  for (const file of ['index.js', 'index.esm.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(dist, file), 'utf8'), /use client/, file);
  }
  const subpath = require('../animated/package.json');
  for (const field of ['main', 'module', 'types']) {
    assert.ok(fs.existsSync(path.join(__dirname, '../animated', subpath[field])), field);
  }
});
