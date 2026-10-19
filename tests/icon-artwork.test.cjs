const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const icons = require('../dist/index.js');

const SVG_DIR = path.join(__dirname, '../svg');
const NEW_ICON_NAMES = [
  'TfArrowDown',
  'TfArrowLeft',
  'TfArrowRight',
  'TfArrowUp',
  'TfBookmark',
  'TfBookmarkFilled',
  'TfClock',
  'TfCloudFace',
  'TfCloudPlain',
  'TfExclamationCircle',
  'TfEye',
  'TfEyeSlash',
  'TfFlag',
  'TfFlagFilled',
  'TfHammer',
  'TfImage',
  'TfImageSlash',
  'TfLink',
  'TfQuestionMarkCircle',
  'TfQueue',
  'TfRefreshTwoArrows',
  'TfShieldWithExclamation',
  'TfShuffle',
  'TfSignIn',
  'TfStack',
  'TfStop',
];
const COMPATIBILITY_NAMES = {
  TfBarChart: 'TfChart',
  TfBeetle: 'TfBug',
  TfBoxCheck: 'TfBoxCheckmark',
  TfBrain: 'TfBrain1',
  TfBrainCircuit: 'TfBrain2',
  TfCert: 'TfBadge',
  TfCloud: 'TfCloudFace',
  TfContainer: 'TfContainer2',
  TfCpuCheck: 'TfCpuCheckmark',
  TfCrate: 'TfContainer1',
  TfGhost: 'TfGhost2',
  TfLock: 'TfLockLocked',
  TfMonitor: 'TfComputer',
  TfRefresh: 'TfRefresh1',
  TfServer: 'TfServer2',
  TfServerChip: 'TfServer1',
  TfServerRack: 'TfServer3',
  TfShieldX: 'TfShieldWithX',
  TfSparkle: 'TfStar',
  TfStars: 'TfStar',
  TfSync: 'TfCloudSync',
  TfTerminal: 'TfCode',
  TfTin: 'TfCpuSmile',
  TfTinDead: 'TfCpuDead',
  TfTinSad: 'TfCpuFrown',
  TfUnlock: 'TfLockUnlocked',
  TfUnlockOpen: 'TfLockOpened',
  TfOne: 'TfNumber1',
  TfTwo: 'TfNumber2',
  TfThree: 'TfNumber3',
  TfFour: 'TfNumber4',
  TfFive: 'TfNumber5',
  TfSix: 'TfNumber6',
  TfSeven: 'TfNumber7',
  TfEight: 'TfNumber8',
  TfNine: 'TfNumber9',
  TfTen: 'TfNumber10',
};

function pathData(markup) {
  return [...markup.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map(match => match[1]);
}

test('new icons render artwork with inherited colors and accessible titles', () => {
  for (const name of NEW_ICON_NAMES) {
    assert.equal(typeof icons[name], 'function', name);
    const markup = renderToStaticMarkup(createElement(icons[name], { title: name }));
    assert.match(markup, name === 'TfStop' ? /viewBox="-6 -6 32 32"/ : /viewBox="-2 -2 24 24"/, name);
    assert.match(markup, /fill="currentColor"/, name);
    assert.ok(markup.includes(`<title>${name}</title>`), name);
    assert.ok(pathData(markup).length > 0, name);
    assert.doesNotMatch(markup, /(?:fill|stroke)="#/, name);
  }
});

test('every SVG retains its path geometry and supports its original viewBox', () => {
  const sourceNames = [];
  for (const file of fs.readdirSync(SVG_DIR).filter(file => file.endsWith('.svg'))) {
    const name = `Tf${path.basename(file, '.svg').split('-').map(word => word[0].toUpperCase() + word.slice(1)).join('')}`;
    sourceNames.push(name);
    assert.equal(typeof icons[name], 'function', name);
    const source = fs.readFileSync(path.join(SVG_DIR, file), 'utf8');
    const sourceViewBox = source.match(/viewBox="([^"]+)"/)[1];
    const markup = renderToStaticMarkup(createElement(icons[name], { viewBox: sourceViewBox }));
    assert.equal(markup.match(/viewBox="([^"]+)"/)[1], sourceViewBox, name);
    assert.ok(pathData(source).length > 0, file);
    assert.deepEqual(pathData(markup), pathData(source), name);
  }
  assert.deepEqual(Object.keys(icons).sort(), sourceNames.sort());
});

test('compatibility names render the same artwork as their preferred names', () => {
  for (const [alias, preferred] of Object.entries(COMPATIBILITY_NAMES)) {
    assert.equal(typeof icons[alias], 'function', alias);
    assert.equal(typeof icons[preferred], 'function', preferred);
    assert.equal(
      renderToStaticMarkup(createElement(icons[alias])),
      renderToStaticMarkup(createElement(icons[preferred])),
      `${alias} matches ${preferred}`,
    );
  }
});
