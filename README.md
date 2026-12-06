# Tinfoil Icons

Icons for Tinfoil's apps and websites, as React components compatible with react-icons and as a Swift package. [CATALOG.md](CATALOG.md) shows every icon.

The icons are proprietary to Tinfoil. They are public only so that Tinfoil's open-source apps can be built, and no one else may use them; see [LICENSE](LICENSE).

## React

```bash
npm install @tinfoilsh/tinfoil-icons
```

```tsx
import { TfKey } from '@tinfoilsh/tinfoil-icons';
import { TfChat2Animated } from '@tinfoilsh/tinfoil-icons/animated';

<TfKey size={24} />
<TfChat2Animated size={16} animation="hover" />
```

Icons take the react-icons props (`size`, `color`, `title`, `className`, `style`). Animated icons, exported as `Tf<Name>Animated`, also take `animation`: `hover` (default), `appear`, `loop`, or `none`.

## Swift

Add `https://github.com/tinfoilsh/tinfoil-icons` as a package dependency and import `TinfoilIcons` (iOS 18 or macOS 15 and later):

```swift
Image(tinfoil: .brainCircuit)
Label("Delete", tinfoil: .trash)
```

Each SVG is a case of `TinfoilIcon` in camel case (`brain-circuit.svg` is `.brainCircuit`), used like an SF Symbol.

## Development

```bash
npm test         # generate the components, build, and run the tests
npm run catalog  # refresh CATALOG.md
npm run swift    # refresh the committed Swift package
xcodebuild test -scheme TinfoilIcons -destination 'platform=macOS'
```

To publish, run `npm version patch` (or `minor`/`major`) and `git push origin main --tags`; the tag publishes to npm, and Swift packages resolve the same tag.

## Reporting Vulnerabilities

Please report security vulnerabilities by either:

- Emailing [security@tinfoil.sh](mailto:security@tinfoil.sh)
- Opening an issue on GitHub on this repository

We aim to respond to (legitimate) security reports within 24 hours.
