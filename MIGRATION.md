# Migrating to v2.3.0

This release replaces the icon artwork with a 20 × 20 design system and adds new icons. There are 138 exports: 16 additions and two removals compared with v2.2.1. Sigstore keeps its original artwork and viewBox.

**Despite the minor version bump, this release contains breaking changes:** `TfMenu` and `TfServerBays` are no longer exported. All other v2.2.1 icon imports remain available.

See the [visual catalog](CATALOG.md) for every supported export and its artwork.

## 1. Upgrade

```bash
npm install @tinfoilsh/tinfoil-icons@2.3.0
```

Commit your application's updated package manifest and lockfile. React peer requirements are unchanged: React 16.8, 17, or 18.

## 2. Replace removed imports

| Removed export | Replacement | Guidance |
| --- | --- | --- |
| `TfMenu` | `TfSidebarOpen` / `TfSidebarClose` | Choose the icon for the action your button performs. The export is `TfSidebarClose`, not `TfSidebarClosed`. These represent sidebar controls, not a hamburger menu. |
| `TfServerBays` | `TfServer1`, `TfServer2`, or `TfServer3` | There is no exact replacement. Choose from the catalog: a vertical three-bay server, two stacked server units, or a three-unit rack. |

For example:

```tsx
import { TfSidebarOpen, TfSidebarClose } from '@tinfoilsh/tinfoil-icons';

function SidebarToggle({ isOpen, onToggle }: { isOpen: boolean; onToggle: () => void }) {
  const Icon = isOpen ? TfSidebarClose : TfSidebarOpen;
  return (
    <button onClick={onToggle} aria-label={isOpen ? 'Close sidebar' : 'Open sidebar'}>
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}
```

Search your application's imports, barrel exports, and icon maps for `TfMenu` and `TfServerBays`. Run its TypeScript check and build after replacing them.

## 3. Optional: adopt the preferred names

These compatibility names remain supported and render the same new artwork as the preferred names. Renaming them is optional; it is not required to upgrade.

| Compatibility name | Preferred name |
| --- | --- |
| `TfBarChart` | `TfChart` |
| `TfBeetle` | `TfBug` |
| `TfBoxCheck` | `TfBoxCheckmark` |
| `TfBrain` | `TfBrain1` |
| `TfBrainCircuit` | `TfBrain2` |
| `TfCert` | `TfBadge` |
| `TfContainer` | `TfContainer2` |
| `TfCpuCheck` | `TfCpuCheckmark` |
| `TfCrate` | `TfContainer1` |
| `TfGhost` | `TfGhost2` |
| `TfLock` | `TfLockLocked` |
| `TfMonitor` | `TfComputer` |
| `TfRefresh` | `TfRefresh1` |
| `TfServer` | `TfServer2` |
| `TfServerChip` | `TfServer1` |
| `TfServerRack` | `TfServer3` |
| `TfShieldCheck` | `TfShield` |
| `TfShieldX` | `TfShieldWithX` |
| `TfSparkle` | `TfStar` |
| `TfStars` | `TfStar` |
| `TfSync` | `TfCloudSync` |
| `TfTerminal` | `TfCode` |
| `TfTin` | `TfCpuSmile` |
| `TfTinDead` | `TfCpuDead` |
| `TfTinSad` | `TfCpuFrown` |
| `TfUnlock` | `TfLockUnlocked` |
| `TfUnlockOpen` | `TfLockOpened` |
| `TfOne` | `TfNumber1` |
| `TfTwo` | `TfNumber2` |
| `TfThree` | `TfNumber3` |
| `TfFour` | `TfNumber4` |
| `TfFive` | `TfNumber5` |
| `TfSix` | `TfNumber6` |
| `TfSeven` | `TfNumber7` |
| `TfEight` | `TfNumber8` |
| `TfNine` | `TfNumber9` |
| `TfTen` | `TfNumber10` |

`TfSync` is newly exported in v2.3.0, not a v2.2.1 export. It is included above for projects that used the local sync asset.

Keep the existing spellings `TfFingerprint`, `TfLightbulb`, and `TfShield`. The supplied design filenames `finger-print`, `light-bulb`, and `sheild` do not introduce alternative React exports. The document-processing icon is exported as `TfDocumentProcessing`.

## 4. Review visual changes

- Existing names now use the redesigned artwork; expect visual snapshot changes even when imports do not change.
- All icons except `TfSigstore` use a `0 0 20 20` viewBox. The `size` prop still controls the rendered height; do not force `size={20}` unless that is the size you want. Review layouts that depended on an old icon's aspect ratio, padding, or custom viewBox.
- `TfGpu` now uses the current text color and honors the `color` prop instead of retaining fixed source colors. Review it in light and dark themes.
- `TfSparkle` now uses the same star artwork as `TfStar`; `TfSync` uses the cloud-sync artwork.
- `TfBoxX` keeps its export name and uses the new box outline with a 45°-rotated plus inside it.
- `TfDocumentPlus` keeps its export name and combines the new document outline with the plus from `TfFolderPlus`.
- `TfSigstore` is unchanged, including its original colors and dimensions.
- The props API is unchanged. Keep accessible labels on icon-only buttons and mark decorative icons with `aria-hidden="true"`.

## New exports in v2.3.0

| Area | Exports |
| --- | --- |
| Audio and playback | `TfAudio`, `TfFastForward` |
| Documents and folders | `TfBook2`, `TfDocumentProcessing`, `TfFolderPlus2` |
| Development | `TfFork`, `TfFork2` |
| Privacy and identity | `TfIncognito`, `TfPersonKey2` |
| Search | `TfMagnifyingGlass`, `TfWebSearch` |
| Interface controls | `TfPlus2`, `TfSidebarOpen`, `TfSidebarClose`, `TfThumbtack` |
| Sync compatibility name | `TfSync` |
