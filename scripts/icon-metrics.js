const UI_ARTWORK_SIZE = 20;
const DEFAULT_UI_PADDING = 2;
const VIEW_BOX_COMPONENT_COUNT = 4;
const SVG_NUMBER = String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?`;
const VIEW_BOX_PATTERN = new RegExp(
  String.raw`^\s*${Array(VIEW_BOX_COMPONENT_COUNT)
    .fill(`(${SVG_NUMBER})`)
    .join(String.raw`(?:\s*,\s*|\s+)`)}\s*$`,
);

// Stop controls use a smaller optical keyline than general-purpose UI icons.
const OPTICAL_PADDING_BY_ICON = new Map([['stop', 6]]);

function getIconViewBox(name, sourceViewBox) {
  const match = sourceViewBox.match(VIEW_BOX_PATTERN);
  if (!match) return sourceViewBox;

  const values = match.slice(1).map(Number);
  const [x, y, width, height] = values;

  if (
    !values.every(Number.isFinite) ||
    width !== UI_ARTWORK_SIZE ||
    height !== UI_ARTWORK_SIZE
  ) {
    return sourceViewBox;
  }

  const padding =
    OPTICAL_PADDING_BY_ICON.get(name.toLowerCase()) ?? DEFAULT_UI_PADDING;
  return [
    x - padding,
    y - padding,
    width + padding * 2,
    height + padding * 2,
  ].join(' ');
}

module.exports = { getIconViewBox };
