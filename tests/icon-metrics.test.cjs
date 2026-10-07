const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getIconViewBox } = require('../scripts/icon-metrics');

test('pads the UI artwork without shifting its center', () => {
  assert.equal(getIconViewBox('eye', '0 0 20 20'), '-2 -2 24 24');
  assert.equal(getIconViewBox('eye', '-10 -20 20 20'), '-12 -22 24 24');
  assert.equal(getIconViewBox('eye', ' 0, 0, 2e1, 20.0 '), '-2 -2 24 24');
  assert.equal(getIconViewBox('eye', '.0,-.0,20,2.0e1'), '-2 -2 24 24');
});

test('applies the smaller stop-control keyline', () => {
  assert.equal(getIconViewBox('stop', '0 0 20 20'), '-6 -6 32 32');
  assert.equal(getIconViewBox('Stop', '5 10 20 20'), '-1 4 32 32');
});

test('preserves branding and already padded viewBoxes', () => {
  for (const viewBox of [
    '0 0 256 275',
    '-2 -2 24 24',
    '-6 -6 32 32',
    '0 0 40 20',
  ]) {
    assert.equal(getIconViewBox('stop', viewBox), viewBox);
  }
});

test('does not rewrite invalid or disabled viewBoxes', () => {
  for (const viewBox of [
    '',
    '0 0 20',
    '0 0 20 20 20',
    '0 0 0 20',
    '0 0 -20 20',
    'NaN 0 20 20',
    'Infinity 0 20 20',
    ',0 20 20',
    '0 0 0x14 20',
    '0,,0,20,20',
    '0 0 20 20,',
    '0 0 20px 20',
  ]) {
    assert.equal(getIconViewBox('eye', viewBox), viewBox);
  }
});
