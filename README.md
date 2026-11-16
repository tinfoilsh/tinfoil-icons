# Tinfoil Icons

Icon library for Tinfoil projects: React components compatible with react-icons, and a Swift package.

## Installation

```bash
npm install @tinfoilsh/tinfoil-icons
```

## Usage

```tsx
import { TfBrain, TfKey } from '@tinfoilsh/tinfoil-icons';

<TfBrain size={24} color="#005050" />
<TfKey size="2em" className="text-teal" />
```

Icons accept the react-icons props: `size` (default `1em`), `color` (default `currentColor`), `title`, `className`, `style`, and other SVG attributes. UI artwork is padded so a 20-unit drawing sits in a 24-unit viewBox, for a visual size closer to Heroicons; pass an explicit `viewBox` to override it.

See the [visual catalog](https://github.com/tinfoilsh/tinfoil-icons/blob/main/CATALOG.md) for every export.

v2.3.0 removed `TfMenu` and `TfServerBays`; see the [v2.3.0 migration guide](https://github.com/tinfoilsh/tinfoil-icons/blob/v2.3.0/MIGRATION.md). In v2.3.4, `TfShield` is a plain shield outline; use `TfShieldCheck` for the checked shield. In v2.3.5, `TfCloud` uses the redesigned smiling cloud (also exported as `TfCloudFace`); use `TfCloudPlain` for a cloud without a face.

### Animated icons

Some icons have animated versions, exported from `@tinfoilsh/tinfoil-icons/animated` as `Tf<Name>Animated`; each file in [`svg/animated/`](svg/animated) has one. They take the same props plus `animation`:

```tsx
import { TfChat2Animated } from '@tinfoilsh/tinfoil-icons/animated';

<a href="/chat">
  <TfChat2Animated size={16} /> Chat
</a>
```

- `hover` (default) responds to the icon's closest link, button, or focusable element. Icons with a hover pose, such as arrows and chevrons, move to it when a mouse or pen enters or the element gains focus, hold it, and return when the pointer leaves or focus moves away. The others play their motion once on hover, focus, or click; hovering back in or clicking while it plays restarts it from the current pose. On touch screens a tap plays the motion once.
- `appear` plays the motion once when the icon first comes on screen, starting before it is painted, then responds like `hover`.
- `loop` repeats the motion while the icon is on screen.
- `none` renders the static artwork.

At rest each animated icon matches its static icon; `TfLockOpeningAnimated` rests as `TfLockLocked`. When the user prefers reduced motion, icons only dim briefly instead of moving, and do not loop or play as they appear. The entry is marked `'use client'`, so static icons stay usable in React Server Components.

### Swift

Add `https://github.com/tinfoilsh/tinfoil-icons` as a Swift package dependency and use its `TinfoilIcons` library, for iOS 18 and macOS 15 or later.

```swift
import TinfoilIcons

Image(tinfoil: .brainCircuit)
    .font(.title2)
    .foregroundStyle(.teal)

Label("Delete", tinfoil: .trash)

UIImage(tinfoil: .key, with: UIImage.SymbolConfiguration(pointSize: 17))
```

Every SVG in `svg/` is a case of `TinfoilIcon`, named in camel case: `brain-circuit.svg` is `.brainCircuit`. The icons are symbols, so they are used like SF Symbols: they take the foreground style, follow the font's size and the image scale, and work in labels, menus, and toolbars. Their artwork is drawn at 96% of the font's size. They have one color, including Sigstore, and one weight, and are not animated.

## Development

Add or update SVG files in `svg/`; the React components are generated from them at build time. The Swift package is generated too, but committed: refresh it with `npm run swift`. It takes artwork made of filled paths only.

Animated artwork in `svg/animated/` is the static drawing split into paths and groups named with `data-part`, in the same 20-unit viewBox and without fills; frames and layers that are hidden at rest have `opacity="0"`. Its motion is the matching export in `src/animated/motions.ts`: `build` is the motion played once, which `loop` repeats, and `hold` or `holdFrames`, when present, is the pose or frames held on hover. The build checks that every part a motion moves exists. Then:

```bash
npm test         # generate the components, build, and run the tests
npm run catalog  # refresh CATALOG.md
npm run swift    # refresh the Swift package
xcodebuild test -scheme TinfoilIcons -destination 'platform=macOS'  # test the Swift package
```

To publish, run `npm version patch` (or `minor`/`major`) and `git push origin main --tags`; the workflow publishes the tag to npm, and Swift packages resolve the same tag.

## Reporting Vulnerabilities

Please report security vulnerabilities by either:

- Emailing [security@tinfoil.sh](mailto:security@tinfoil.sh)
- Opening an issue on GitHub on this repository

We aim to respond to (legitimate) security reports within 24 hours.
