# Handoff: Memeify `Adjust` tab, host-curated fonts, and countdown `bar` contrast (`sidecar` / `sidecar-ios`)

**Status:** implemented and browser-verified in Zap Cooking web (`dmnyc/zapcooking#13` and `dmnyc/zapcooking#14`, 2026-12-18); ready to adopt upstream in `sidecar` (and countdown contrast check for `sidecar-ios`).
**Reference implementation (Zap Cooking):**
- `src/lib/vendor/sidecar/memeify.js` (`ADJUST_FIELDS`, `SEPIA_LUT`, `normalizeAdjust`, `hasAdjustEdits`, `applyAdjustFilter`, `Adjust` tab UI & event wiring)
- `src/lib/sidecar/mount.ts` (`.meme-adjust-*` layout CSS + `.mono-post--counting` dual-layer `clip-path` label CSS)
- `src/lib/sidecar/memeify.test.ts` (unit tests for curated fonts, `normalizeAdjust`, serialization/dirty checks, and pixel math)
- Spec updates in [docs/memeify-spec.md](memeify-spec.md) and [docs/composer-component.md](composer-component.md)

---

## Why this handoff exists

Zap Cooking synced `composer-core.js` and `sidecar-styles.css` verbatim to Sidecar `d8bae890`, but had to branch `memeify.js` from `cc68e1b6` (before Sidecar `#837`) for two reasons:

1. **General-purpose photo adjustments instead of a sepia-only Colorizer:** users needed `Brightness`, `Contrast`, `Saturation`, `Warmth`, `Vignette`, and `Sharpness` alongside quick `B&W`, `Sepia`, and `Invert` toggles rather than `#837`'s saturation-only + 4-sepia-preset `Color` tab.
2. **App-curated local fonts:** Zap Cooking bundles 11 kitchen/display fonts (`static/fonts/meme/`) instead of Sidecar's 17 faces.

Adopting **`Adjust`** upstream in `sidecar/memeify.js` and adding an optional **`fonts` override** lets Zap Cooking return to verbatim vendoring of `memeify.js` with zero drift.

---

## 1. Replace or upgrade `Color` (`#837`) with `Adjust` in `sidecar/memeify.js`

### State schema (`version: 1`)

Store a sparse `adjust` object (or `null` when untouched) alongside `rotate`, `crop`, `output`, and `boxes`:

```json
{
  "version": 1,
  "rotate": 0,
  "crop": null,
  "adjust": {
    "brightness": 12,
    "contrast": 24,
    "saturation": 35,
    "warmth": 32,
    "vignette": 38,
    "sharpness": 35,
    "sepia": "warm",
    "sepiaAmount": 75,
    "invert": false
  },
  "output": null,
  "boxes": []
}
```

- `normalizeAdjust(adjust)` rounds and clamps each numeric field to its range (`brightness`, `contrast`, `saturation`, `warmth` in `-100..100`; `vignette`, `sharpness` in `0..100`), omits any field equal to `0`, validates `sepia` against `SEPIA_TONE_SET` (`'classic' | 'warm' | 'faded' | 'deep'`, mapping legacy `true` → `'classic'`), clamps optional `sepiaAmount` to `0..100` (omitted at `100` or when `sepia` is absent), keeps `invert: true` only when strictly `true`, and returns `null` when the object is empty.
- **Lossless 1:1 migration from Sidecar `#837` (`meme.color`):** in `deserializeState(meme)`, if `meme.adjust` is absent and `meme.color` is present, migrate it transparently with zero fidelity loss:
  - `color.saturation` (`0..100`, default `100`) → `adjust.saturation = Math.round(clamp(color.saturation, 0, 100)) - 100` (so `0%` becomes `-100` B&W and `100%` omits `saturation`).
  - `color.tone` (`classic` / `warm` / `faded` / `deep`) → `adjust.sepia = color.tone` (exact same 4 tone ids and quadratic Bézier LUTs).

### Pipeline order & exact pixel math (`applyAdjustFilter(rgba, width, height, adjust)`)

Pipeline order across both static images and animated GIF frames:

```
rotate → crop → resize → applyAdjustFilter → draw captions → encode
```

Captions always render **after** adjustments so text remains sharp and unaffected by `B&W`, `Sepia`, `Invert`, `Vignette`, or `Sharpness`. Alpha is always preserved (skip pixels where `rgba[i + 3] === 0`).

1. **Brightness** (`bVal = brightness / 100`):
   - `bGain = bVal >= 0 ? 1 + bVal * 0.25 : 1 + bVal * 0.45`
   - `bOffset = bVal * 55`
   - `c = c * bGain + bOffset`
2. **Contrast** (`cVal = contrast / 100`):
   - `cFactor = cVal >= 0 ? 1 + cVal * 0.9 : 1 + cVal * 0.65`
   - `c = 128 + (c - 128) * cFactor`
3. **Warmth** (`wVal = warmth / 100`, quartic midtone-weighted so pure black and pure white stay clean):
   - `lumN = clamp((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, 0, 1)`
   - `t = 2 * lumN - 1; wScale = 1 - t * t * t * t`
   - `r += wVal * 28 * wScale; g += wVal * 6 * wScale; b -= wVal * 28 * wScale`
4. **Sepia** (`norm.sepia` in `'classic' | 'warm' | 'faded' | 'deep'`, `sepiaAmt = (norm.sepiaAmount ?? 100) / 100`):
   - Exact same 4 darkroom quadratic Bézier LUTs from Sidecar `#837` (`Classic`, `Amber`/`warm`, `Faded`, `Espresso`/`deep`), indexed by BT.709 luminance `0..255`.
   - When `sepiaAmt < 1`, linearly blends original RGB toward the LUT output (`c = c + (lutC - c) * sepiaAmt`).
5. **Saturation** (`sVal = saturation / 100`, `sat = 1 + sVal`):
   - Runs **after** Sepia (matching `#837`) so users can mute or boost sepia intensity if desired.
   - `lum = 0.2126 * r + 0.7152 * g + 0.0722 * b`
   - `sat <= 0` sets `r = g = b = lum`; otherwise `c = lum + (c - lum) * sat`.
6. **Invert** (`norm.invert === true`):
   - `r = 255 - r; g = 255 - g; b = 255 - b`
   - Runs **before** Vignette so corners darken rather than turning bright white when both are enabled.
7. **Vignette** (`vVal = vignette / 100`, `vStrength = vVal * 0.68`):
   - Elliptical normalized distance `dist = hypot((px + 0.5) * 2 / w - 1, (py + 0.5) * 2 / h - 1)`.
   - For `dist > 0.45`: `u = clamp((dist - 0.45) / 0.964, 0, 1); falloff = u * u * (3 - 2 * u); mul = 1 - falloff * vStrength`.
8. **Sharpness** (`sharpVal = sharpness / 100`, optional second pass only when `sharpVal > 0 && width >= 3 && height >= 3`):
   - 3×3 Gaussian-weighted unsharp mask (`[1, 2, 1; 2, 4, 2; 1, 2, 1] / 16`, `amount = sharpVal * 1.8`) on a `new Uint8ClampedArray(rgba)` snapshot.
   - Skip center pixels with `alpha === 0`, and substitute the center pixel's RGB whenever a neighbor has `alpha === 0` so transparent PNG edges never pick up dark halos.

### UI & interaction contract

- **Tab strip:** `Text | Crop & rotate | Adjust | Size` (4 tabs, equal-flex segmented bar).
- **Slider grid (`.meme-adjust-grid`):** 6 sliders in a 2-column grid (`grid-template-columns: repeat(2, minmax(0, 1fr))`), collapsing to `1fr` at `@media (max-width: 520px)` — fits Sidecar's 320 px side panel cleanly without horizontal overflow.
- **Per-slider reset:** double-clicking any slider or its label resets that channel to `0`.
- **Quick-toggle row (`.meme-color-actions`):**
  - `B&W` (`aria-pressed`): toggles `saturation: -100` and clears `sepia: false`; remembers `preBwSaturation` so toggling off restores the user's prior saturation.
  - `Sepia` (`aria-pressed`, `aria-expanded`): toggles sepia on/off (remembering the last chosen variant, defaulting to `'classic'`); if `saturation === -100` when turning `Sepia` on, restores `preBwSaturation` so sepia renders warm instead of grayscale.
  - **Conditional Sepia tray (`.meme-sepia-tray`, hidden when Sepia is off):** reveals Sidecar's 4 swatch buttons (`.meme-tone-group` / `.meme-tone-btn` / `.meme-tone-swatch`, already in `styles.css`) for `Classic`, `Amber`, `Faded`, and `Espresso` alongside a `Strength` (`0–100%`, double-click resets to `100%`) slider. Toggling visibility calls `sizeStage()` so short viewports never clip the canvas or `Apply`.
  - `Invert` (`aria-pressed`): toggles `invert: !curInvert`; stacks cleanly with `B&W`, `Sepia`, and every slider.
  - `Reset adjustments` (`.meme-color-reset`, `margin-inline-start: auto`): hidden when `!hasAdjustEdits(adjust)`.
- **Reopen mode & dirty guard:**
  - Opening an adjust-only image (no caption text and no crop/rotate) opens directly in `Adjust`.
  - `hasMemeEdits` and `hasUnsavedChanges` both include `adjust` so backdrop-click protection guards unapplied slider/toggle edits.

### CSS to add to `sidecar/styles.css`

```css
.meme-adjust-tools { display: flex; flex-direction: column; gap: 10px; }
.meme-adjust-tools.hidden { display: none; }
.meme-adjust-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
}
.meme-adjust-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}
.meme-adjust-label {
  min-width: 68px;
  font-weight: 500;
  user-select: none;
  cursor: pointer;
}
.meme-adjust-slider {
  flex: 1 1 auto;
  min-width: 60px;
  margin: 0;
  accent-color: var(--lav);
  cursor: pointer;
}
.meme-adjust-slider:disabled { opacity: 0.4; cursor: not-allowed; }
.meme-adjust-val {
  min-width: 34px;
  text-align: end;
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.meme-adjust-tools .meme-color-actions {
  padding-top: 10px;
  border-top: 1px solid var(--border);
  gap: 8px;
}
.meme-sepia-tray {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--velvet-2, rgba(255, 255, 255, 0.04));
  border: 1px solid var(--border);
}
.meme-sepia-tray.hidden { display: none; }
.meme-sepia-tray .meme-tone-group {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  width: 100%;
}
.meme-sepia-tray .meme-tone-btn {
  justify-content: center;
  height: 30px;
  padding: 0 8px;
  white-space: nowrap;
}
.meme-sepia-amt-row { width: 100%; }
.meme-sepia-amt-label { min-width: 60px; }
.meme-sepia-amt-val { min-width: 36px; }
@media (max-width: 520px) {
  .meme-adjust-grid { grid-template-columns: 1fr; gap: 6px; }
}
@media (max-width: 420px) {
  .meme-sepia-tray .meme-tone-group {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
```

### i18n keys (`locales/`)

Add strings for: `Adjust`, `Brightness`, `Contrast`, `Saturation`, `Warmth`, `Vignette`, `Sharpness`, `B&W`, `Sepia`, `Sepia style`, `Sepia strength`, `Strength`, `Invert`, `Reset adjustments`, `Double-click to reset` (`Classic`, `Amber`, `Faded`, `Espresso` are already in `#837`).

---

## 2. Support host-curated fonts in `SidecarMemeify.open(opts)`

To let downstream web apps (like Zap Cooking's 11 kitchen/display faces) vendor `memeify.js` verbatim without maintaining a fork:

- Accept an optional `fonts` array in `SidecarMemeify.open(opts)` (and/or a module-level `SidecarMemeify.configure({ fonts })` helper), defaulting to Sidecar's 17 `MEME_FONTS`.
- Resolve `fontFor(id, fonts)` against the active list, falling back to `fonts[0]` (`oswald`) when a draft references a font id not bundled by the host app.
- Keep zero external font requests — every host continues to bundle its own `.woff2` files and `@font-face` declarations locally.

---

## 3. Countdown `bar` light- and dark-theme contrast (`sidecar-ios` & bar-style hosts)

When `countdownStyle: 'bar'` is used on light themes (`dmnyc/zapcooking#13`), rendering a single white label across the button makes the unfilled track (`25%` primary tint) unreadable on white surfaces, while rendering dark text makes the filled portion unreadable.

Zap Cooking solves this cleanly with two overlapping label layers clipped at `--fill`:

```css
.mono-post-label--track {
  clip-path: inset(0 0 0 var(--fill, 0%));          /* theme foreground on light/dark track */
}
.mono-post-label--fill {
  position: absolute; inset: 0; display: grid; place-items: center;
  color: var(--color-on-action, #fff); pointer-events: none;
  clip-path: inset(0 calc(100% - var(--fill, 0%)) 0 0); /* crisp contrast over filled bar */
}
```

In `sidecar-ios` (SwiftUI), the equivalent is a `ZStack` of two `Text("Post now (\(s)s)")` views masked to the unfilled/filled `GeometryReader` widths so both light mode and dark mode maintain full WCAG contrast as the bar sweeps across the text.

---

## Verification checklist for Sidecar

- [ ] Unit tests in `test/memeify.test.js`: `normalizeAdjust` clamping/defaults, `serializeMemeState`/`deserializeState` (including `#837` `meme.color` migration), `hasMemeEdits`, `hasUnsavedChanges`, pixel checks for `brightness`, `contrast`, `saturation` (`-100` pure B&W & positive vividness), midtone-only `warmth` (pure white/black stay neutral), `sepia` Classic LUT, `invert` + `vignette` corner darkening, and `sharpness` 3×3 unsharp mask + transparent-PNG edge safety.
- [ ] Browser tests in `test/memeify.browser.test.js`: 4-tab modal (`Text`, `Crop & rotate`, `Adjust`, `Size`), 6 sliders + double-click reset, `B&W` ↔ `Sepia` mutual exclusion with saturation restore, `Invert` stacking, `Reset adjustments`, reopen directly into `Adjust`, accidental backdrop-click guard for unapplied `Adjust` edits, animated GIF frame export with `Adjust`, and layout check in a 320 px side panel / 420 px tall window (sticky `Apply` stays reachable).
- [ ] Optional `fonts` override smoke test verifying custom host font list + fallback to `fonts[0]`.
