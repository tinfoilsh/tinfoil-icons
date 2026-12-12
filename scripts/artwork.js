// Reads the artwork of an icon's SVG into its paths, for the generators that
// draw it in another format.

const ALLOWED_ATTRIBUTES = {
  svg: null,
  g: new Set(['fill', 'transform']),
  path: new Set(['d', 'fill', 'transform']),
};

function parseAttributes(attributeString) {
  const attributes = {};
  for (const match of attributeString.matchAll(/([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    attributes[match[1]] = match[2] ?? match[3];
  }
  return attributes;
}

// An icon is one flat, single-color outline filled with the nonzero rule, as
// a Swift symbol and an Android vector draw it, so artwork that needs anything
// else is refused instead of drawn wrongly. `target` names the format that
// would draw it wrongly.
function readArtwork(name, source, target) {
  const markup = source
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<title>[^<]*<\/title>/g, '');
  const paths = [];
  const transforms = [];
  let viewBox;

  for (const match of markup.matchAll(/<(\/?)([A-Za-z][\w:-]*)([^<>]*?)(\/?)>/g)) {
    const [, closing, tagName, attributeString, selfClosing] = match;
    const allowed = ALLOWED_ATTRIBUTES[tagName];
    if (allowed === undefined) {
      throw new Error(`${name}.svg: <${tagName}> has no ${target} equivalent`);
    }
    if (closing) {
      if (tagName === 'g') transforms.pop();
      continue;
    }

    const attributes = parseAttributes(attributeString);
    if (tagName === 'svg') {
      viewBox = attributes.viewBox;
      continue;
    }
    for (const attribute of Object.keys(attributes)) {
      if (!allowed.has(attribute)) {
        throw new Error(`${name}.svg: ${attribute} on <${tagName}> has no ${target} equivalent`);
      }
    }
    if (attributes.fill === 'none') {
      throw new Error(`${name}.svg: unfilled <${tagName}> has no ${target} equivalent`);
    }

    if (tagName === 'g') {
      if (!selfClosing) transforms.push(attributes.transform);
      continue;
    }
    if (!attributes.d) throw new Error(`${name}.svg: <path> has no path data`);
    paths.push({
      d: attributes.d,
      transforms: [attributes.transform, ...transforms.slice().reverse()].filter(Boolean),
    });
  }

  if (!viewBox) throw new Error(`${name}.svg: missing viewBox`);
  if (paths.length === 0) throw new Error(`${name}.svg: no paths`);
  return { viewBox, paths };
}

module.exports = { readArtwork };
