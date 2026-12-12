# Agent notes

- Add or change icons as SVG files in `svg/`. The React components are generated at build time. The Swift package in `swift/` and the Android sources in `android/` are generated but committed: run `npm run swift` and `npm run android` after every SVG change, and `npm run catalog` to refresh `CATALOG.md`.
- The Swift package and the Android drawables take artwork made of filled paths only.
- UI artwork is a 20-unit drawing, which the components pad into a 24-unit viewBox.
- Animated artwork in `svg/animated/` is the static drawing split into paths and groups named with `data-part`, in the same 20-unit viewBox and without fills. Frames and layers hidden at rest have `opacity="0"`, so that at rest each animated icon matches its static icon.
- Each animated icon's motion is the matching export in `src/animated/motions.ts`: `build` is the motion played once, which `loop` repeats, and `hold` or `holdFrames`, when present, is the pose or frames held on hover. The build fails if a motion moves a part the artwork lacks.
- The icons are proprietary (see `LICENSE`). Do not add third-party icons or artwork whose license would conflict with it.
