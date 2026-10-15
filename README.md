# Tinfoil Icons

Custom icon library for Tinfoil projects, compatible with react-icons.

## Installation

```bash
npm install @tinfoilsh/tinfoil-icons
```

## Usage

Import icons the same way you would with react-icons:

```tsx
import { TfBrain, TfTin, TfKey } from '@tinfoilsh/tinfoil-icons';

function App() {
  return (
    <div>
      <TfBrain size={24} color="#005050" />
      <TfTin size="2em" className="text-teal" />
      <TfKey size={32} />
    </div>
  );
}
```

## Props

All icons accept the same props as react-icons:

- `size?: string | number` - Icon size (default: '1em')
- `color?: string` - Icon color (default: 'currentColor')
- `className?: string` - CSS class name
- `style?: CSSProperties` - Inline styles
- All other SVG attributes

### Sizing

`size` sets both the width and height of the SVG layout box. Explicit `width`, `height`, CSS classes, and inline styles can override those dimensions.

UI artwork includes internal padding for a visual size closer to Heroicons at the same CSS dimensions: a 20-unit drawing sits in a 24-unit viewBox. Stop uses a smaller optical keyline, and Sigstore retains its native viewBox. Artwork paths and aspect ratios are unchanged; icon styles and visual weight still differ between families. An explicit `viewBox` overrides this padding, and the raw SVG assets retain their original viewBoxes.

## Icon Catalog and Migration

- [Visual catalog of all 194 exports](https://github.com/tinfoilsh/tinfoil-icons/blob/main/CATALOG.md)
- [Migrating from v2.2.1 to v2.3.0](https://github.com/tinfoilsh/tinfoil-icons/blob/v2.3.0/MIGRATION.md)

**v2.3.0 removes `TfMenu` and `TfServerBays`.** See the migration guide for replacements. All other v2.2.1 icon imports remain available with the redesigned artwork; Sigstore is unchanged.

In v2.3.4, `TfShield` uses a plain shield outline. Use `TfShieldCheck` for the checked shield artwork.

## Development

### Adding or Updating Icons

1. Add or update SVG files in the `svg/` directory
2. Regenerate components from SVGs:
   ```bash
   npm run sync     # Regenerates .tsx files from .svg files
   npm run build    # Build the package
   npm run catalog  # Refresh the visual catalog
   ```

The pre-commit hook automatically syncs (regenerates `.tsx` from `.svg`) before every commit. Run the build and refresh the catalog before publishing.

### Publishing

Publishing is automated via GitHub Actions with npm trusted publishing:

```bash
npm version patch  # or minor/major
git push origin main --tags
```

The workflow will automatically publish to npm when the version tag is pushed.

### Icon Generation

When you modify SVG files in `svg/`, run:

```bash
npm run sync
```

This regenerates all `.tsx` icon components from the SVG source files.
