# Memeify: client-side meme, crop, and rotate editor

Memeify lets a person add meme text, crop, or rotate a staged picture before it ever leaves the
browser. It runs locally on the staged blob, keeps the original untouched until publish, and
never uploads anything just to edit it.

Sidecar ships the reference implementation (`memeify.js`, wired into `composer-core.js`,
`compose.js`, and `sidepanel.js`). Any composer built on the shared contract (including Zap
Cooking's monocomposer and WordsWithZaps) should follow these rules so editing, cropping,
animation, watermarks, and upload behave the same everywhere.

## Eligibility

Memeify applies **only to staged local images** that have not yet been uploaded:

- **Allowed:** staged slots with a `localId`, no `url`, `!isVideo`, `!quote`, and MIME in
  `{ image/jpeg, image/png, image/webp, image/gif }`.
- **Excluded:** remote GIF-picker URLs (e.g. Tenor / nostr.build GIFs, which already carry
  captions and a remote `url`), videos, quote blocks, and pictures already uploaded (including
  a staged picture whose early "Upload media now" succeeded).
- **Minimum size:** both width and height must be at least **200 px** (`MIN_DIM = 200`).
  Smaller images cannot be edited and open with a clear error message rather than upscaling.
- **In-flight lock:** opening Memeify is blocked while that slot is uploading early
  (`isStagedUploading(localId)`), and the drawer button is disabled during upload.

## Non-destructive storage lifecycle

Edits are stored beside the untouched original inside the local staged-media IndexedDB store
(`sidecar-staged-media`):

| Field on staged record | Role |
|---|---|
| `blob` | Current blob that thumbnails, Preview, and Blossom upload read. |
| `originalBlob` | Preserved untouched on the first edit; reopening Memeify always decodes `originalBlob || blob` so repeated edits never double-bake text, re-quantize GIFs, or compound JPEG loss. |
| `mime`, `size`, `width`, `height` | Updated from the rendered output (or restored from `originalBlob` on reset). |
| `meme` | Structured edit state (below), or `null` when unedited/reset. |

On the draft media entry (`draft.media[i]`):

- `memed: true` marks an active edit (controls button active state and tooltip "Edit meme text"
  vs "Memeify").
- `memeRev` increments on every apply or reset so thumbnail object-URL caches, Preview, and
  duplicate-guard fingerprints invalidate immediately.
- Once uploaded (via Post, Save to relays, or Upload media now), `memed` and `memeRev` are
  cleared along with `localId`, and the rendered `blob` is what lands on Blossom with
  accurate `imeta` dimensions.
- Resetting an edited picture restores `originalBlob` as `blob`, clears `meme` and `memed`,
  and bumps `memeRev`.

## Structured state schema (`version: 1`)

```json
{
  "version": 1,
  "rotate": 0,
  "crop": null,
  "boxes": [
    {
      "id": "b1",
      "text": "GM NOSTR",
      "x": 0.5,
      "y": 0.86,
      "w": 0.92,
      "size": 0.095,
      "font": "oswald",
      "ink": "white",
      "align": "center",
      "caps": true
    }
  ]
}
```

- `rotate`: snapped to `{ 0, 90, 180, 270 }` clockwise degrees.
- `crop`: `null` (full frame) or `{ x, y, w, h }` normalized to `[0, 1]` in the **rotated**
  coordinate space. Full-frame crops (`x <= 0.001 && y <= 0.001 && w >= 0.999 && h >= 0.999`)
  normalize to `null`.
- `boxes`: 0 to **5** caption boxes (`MAX_BOXES = 5`):
  - `text`: capped at 400 characters.
  - `x`, `y`: normalized to `[0.06, 0.94]` of the **cropped** output canvas.
  - `w`: box wrap width normalized to `[0.2, 0.96]` (`MIN_WIDTH = 0.2`, `MAX_WIDTH = 0.96`,
    `DEFAULT_WIDTH = 0.92`).
  - `size`: font height as a fraction of `min(imgW, imgH)` in `[0.04, 0.24]`
    (`DEFAULT_SIZE = 0.095`, `SIZE_STEP = 0.014`).
  - `font`: id from `MEME_FONTS` (defaults to `oswald`).
  - `ink`: id from `MEME_INKS` (defaults to `white`).
  - `align`: `left`, `center`, or `right` (defaults to `center`).
  - `caps`: boolean ALL CAPS transform (defaults to `true`).
- New boxes added with `+ Text` inherit `size`, `font`, `ink`, `align`, and `caps` from the
  previous box, so multi-caption memes stay visually cohesive without re-picking fonts or inks.
- `hasMemeEdits(state)` is true iff any box has non-whitespace text, `crop` is non-null, or
  `rotate !== 0`. Applying with no edits behaves like Reset (clears edits and restores the
  original).

## Geometry, rotation, and crop guardrails

- **Bounds:** valid output dimensions require `width >= 200`, `height >= 200`, and aspect
  ratio `<= 3:1` in either orientation (`MAX_RATIO = 3`, tolerance `RATIO_EPS = 0.015`).
- **Auto-crop on extreme ratios:** if the source image is wider than 3:1 or taller than 1:3,
  the modal opens directly in **Crop** mode with a centered 3:1 or 1:3 frame pre-fitted
  (`autoCropForRatio`), so the author can slide it before applying.
- **Primary crop presets:** `Free`, `1:1`, `4:5`, `16:9`.
- **More crop presets** (behind a `…` disclosure toggle that expands/collapses a second row):
  `4:3`, `3:2`, `2:1`, `3:1`, `3:4`, `2:3`, `9:16`, `1:2`.
- **Size-restriction disabling:** before enabling any fixed-ratio preset, compute
  `canFitCropPreset(rotW, rotH, ratio)` — fit the largest centered rectangle of that ratio
  inside the rotated image and verify `validateDimensions(sw, sh).ok` (both sides `>= 200 px`
  and ratio within 3:1). Presets that cannot fit are **disabled and visually greyed out**
  (`disabled`, `aria-disabled="true"`). If none of the extra presets in `More` can fit, the
  `…` button itself is disabled.
- **Rotate 90° CW/CCW:** rotates the image and transforms any active crop rectangle with it
  (`rotateCropRect`). If a fixed-ratio preset was active, remap it to its reciprocal preset
  when available (e.g. `16:9` ↔ `9:16`, `4:3` ↔ `3:4`, `3:2` ↔ `2:3`, `2:1` ↔ `1:2`) if
  it fits the new orientation; otherwise fall back to `Free`.
- **Handles:** 8 resize handles (4 corners + 4 edges) plus dragging inside the frame to pan.
  Enforces minimum pixel size (200 px) and max aspect ratio (3:1) during drag. Keyboard nudging
  in Crop mode moves the frame by 2% (5% with Shift).

## Caption text boxes and magnetic snap guides

- **Limit:** up to **5** text boxes (`MAX_BOXES = 5`). Adding a box cycles through
  `SPAWN_SPOTS = [0.86, 0.14, 0.5, 0.32, 0.68]` (bottom, top, center, upper-mid, lower-mid),
  picking the first unoccupied vertical slot. When 5 boxes exist, the `+ Text` button is
  disabled.
- **Text input:** auto-growing `<textarea>` that sizes cleanly to its content (accounting for
  vertical border thickness so no spurious scrollbar appears on short captions) and caps at
  `82px` height with `overflow-y: auto` only beyond that.
- **Alignment:** `left`, `center`, `right`.
- **Caps toggle:** `AA` (ALL CAPS, default on). Every ink draws its contrasting outline stroke
  automatically for legibility over photos.
- **Inks (`MEME_INKS`):**
  - `white`: fill `#ffffff`, stroke `#000000`
  - `black`: fill `#111111`, stroke `#ffffff`
  - `yellow`: fill `#ffd83d`, stroke `#000000`
- **Bundled local fonts (`MEME_FONTS` — 17 faces, zero external requests):**
  1. `oswald` — Oswald (`Oswald`, 700)
  2. `bangers` — Bangers (`Bangers`, 400)
  3. `rowdies` — Rowdies (`Rowdies`, 700)
  4. `archivo` — Archivo (`Archivo`, 800)
  5. `manrope` — Manrope (`Manrope`, 700)
  6. `comic-neue` — Comic Neue (`Comic Neue`, 700)
  7. `special-elite` — Special Elite (`Special Elite`, 400)
  8. `fascinate` — Fascinate (`Fascinate`, 400)
  9. `limelight` — Limelight (`Limelight`, 400)
  10. `film-noir` — Film Noir (`Noto Serif Display Condensed`, 800)
  11. `yuji-syuku` — Yuji Syuku (`Yuji Syuku`, 400)
  12. `cinzel` — Cinzel (`Cinzel`, 700)
  13. `im-fell` — IM FELL English (`IM FELL English SC`, 400)
  14. `syncopate` — Syncopate (`Syncopate`, 700)
  15. `nixie-gothic` — Nixie Gothic (`Nixie Gothic`, 400)
  16. `fraunces` — Fraunces (`Fraunces`, 700)
  17. `playfair` — Playfair Display (`Playfair Display`, 700)
- **Word wrap:** wraps on whitespace using `ctx.measureText`, preserves explicit newlines, and
  splits unbroken tokens (URLs, CJK, long hashtags) by grapheme/character when wider than the
  box width.
- **Magnetic snap guides:** while dragging a caption box on the stage, snap to horizontal
  center (`SNAP_GUIDES_X = [0.5]`) and vertical center / rule-of-thirds
  (`SNAP_GUIDES_Y = [1/3, 0.5, 2/3]`) whenever within `8px` (`SNAP_THRESHOLD_PX = 8`). Draw
  subtle dashed guide lines while snapped. Holding **Alt / Option** bypasses snapping for free
  placement.
- **Box chrome & resize handles:**
  - Inactive `.meme-box` dashed white outlines carry a subtle dark drop-shadow
    (`filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.55))`) so unselected caption frames remain
    visible over white or bright-background images.
  - Active box shows left and right edge handles to resize `w` symmetrically within `[0.2, 0.96]`,
    a bottom-right circular scale handle (`.meme-box-scale`) to drag-scale `size`, and a
    top-right `×` button to remove the box.

## Watermark rule and editor/export parity

- **Captions only:** draw the bottom-right watermark (`WATERMARK_TEXT`, default `"sidecar.top"`;
  host apps override with their own brand or empty string) **only when at least one caption box
  contains non-whitespace text**. Plain crop/rotate edits stay watermark-free.
- **Proportional sizing (`watermarkMetrics`):**
  - Font size: `wmSize = Math.max(11, Math.round(minDim * 0.026))` (uncapped above 11 px so
    high-res exports keep the exact same proportion as smaller canvases), weight `600`
    (`Manrope` 600 preloaded alongside caption fonts in `ensureFontsLoaded`).
  - Narrow-image safeguard: if `ctx.measureText(WATERMARK_TEXT).width` exceeds
    `Math.max(48, imgW * 0.45)`, shrink proportionally down to a `9 px` floor.
  - Insets: `insetX = Math.max(6, Math.round(minDim * 0.014))`,
    `insetY = Math.max(5, Math.round(minDim * 0.011))`.
  - Stroke halo: `lineWidth = Math.max(1.5, wmSize * 0.18)`.
- **Editor/export coordinate parity:** the live stage preview canvas must draw in **logical
  output dimensions** (`outW × outH`) via `ctx.setTransform(scale, 0, 0, scale, 0, 0)` rather
  than in small CSS screen pixels. That guarantees the watermark and caption text occupy the
  exact same percentage of the image in the editor pane and the exported file.
- **Adaptive light/dark corner sampling (`detectWatermarkTone`):**
  - Sample the actual rendered pixels behind the watermark's bottom-right bounding rect
    (accounting for any active canvas transform `ctx.getTransform()` on scaled preview canvases).
  - Compute alpha-weighted perceived sRGB luma (`0.299 R + 0.587 G + 0.114 B`, ignoring pixels
    with alpha `< 0.15`).
  - Switch at `WATERMARK_LIGHT_BG_LUMA = 0.60`:
    - `light` (`luma < 0.60` or transparent): fill `rgba(255, 255, 255, 0.72)`, stroke
      `rgba(0, 0, 0, 0.48)`.
    - `dark` (`luma >= 0.60`, e.g., white-background memes or bright corners): fill
      `rgba(0, 0, 0, 0.68)`, stroke `rgba(255, 255, 255, 0.68)`.
  - For animated GIFs, resolve tone consistently (or pass `watermarkTone`) so the watermark
    does not flicker between light and dark ink mid-loop.

## Rendering and animated local GIF support

- **Static images (JPEG / PNG / WebP / single-frame GIF):**
  - Rendered onto an EXIF-free `<canvas>` capped at **2048 px** on the longest edge
    (`MAX_EXPORT_EDGE = 2048`).
  - Output MIME preserves PNG for PNGs (keeping transparency) and uses JPEG (quality `0.92`)
    for JPEGs / WebPs / static GIFs (or WebP when smaller/appropriate).
- **Animated local GIFs (`image/gif` with `> 1` frame):**
  - Pure-JS GIF89a decoder and encoder (`decodeGif`, `encodeGif`) — zero external dependencies
    or WASM bundles.
  - Rejects files over **25 MB** (`MAX_GIF_BYTES`).
  - Caps output dimensions at **640 px** on the longest edge (`MAX_GIF_EXPORT_EDGE = 640`) and
    **200 frames** (`MAX_GIF_FRAMES = 200`), preserving per-frame delays and loop count.
  - Composites disposal methods cleanly, rotates/crops every frame, draws all caption boxes +
    watermark on every frame, quantizes with a palette per frame / shared palette, and outputs
    an animated `image/gif` blob.
  - Live preview inside the modal animates the decoded frames at their original timing while
    the user drags text or adjusts crop.
- **Download button:** lets the user save the rendered meme locally before or without posting,
  using `downloadFileName(name, mime, hasText)` (appends `-meme` when captioned, `-edited` when
  cropped/rotated only).

## Entry points and UI affordances

- **Thumbnail pill (`.compose-thumb-meme`):** sits at the top-left of every eligible staged
  thumbnail as a compact two-glyph accent-rimmed pill showing **`T | crop`** (separated by a
  hairline divider) so both captioning and cropping are legible at a glance without locale text.
  - Active/edited state (`.has-meme`) uses a solid accent fill.
  - On multi-image strips where reorder steppers occupy the top-left corner, the pill shifts
    clear so controls never collide on 72 px (panel) or 128 px (full composer) thumbnails.
- **Links / attachments drawer button (`.compose-media-meme`):** appears beside "Upload media
  now" on each staged image row so keyboard and screen-reader users have a direct labeled entry
  point.
- **Modal:** opens over the composer with `role="dialog"`, `aria-modal="true"`, two modes
  (`Text` and `Crop`), `Rotate` button, `Reset` (only when edited), `Download`, `Cancel`, and
  `Apply`. Restores focus to the triggering element on close and never mutates the underlying
  editor selection or draft text.
  - **Accidental outside-click guard:** when the modal opens, capture a normalized baseline
    snapshot of `{ rotate, crop, boxes }` (ignoring transient box `id`s). On backdrop
    (`.meme-overlay`) clicks:
    - Ignore clicks whose `pointerdown` started inside `.meme-modal` so dragging a text
      selection or resize/crop handle onto the backdrop never closes the editor.
    - If `hasUnsavedChanges(current, baseline)` is true (unapplied text, added/removed boxes,
      font/ink/size/align/caps/width/position edits, crop, or rotation), keep the modal open
      with all unapplied work and cursor position intact, and display a polite inline status
      hint (`role="status"`, `aria-live="polite"`: *"Apply to keep your changes, or Cancel to
      close."*) that clears automatically or on the next edit inside the modal.
    - Clean backdrop clicks (no unsaved changes) and explicit `Cancel`, `×`, or `Escape`
      still close immediately so the modal never traps the user.

## Conformance checks

Sidecar verifies Memeify with:

- `test/memeify.test.js` — unit tests for geometry, rotation, crop normalization,
  `canFitCropPreset`, `autoCropForRatio`, box clamping, 5-box cap, snap guides, word wrap,
  state serialization/deserialization, GIF89a decode/encode round-trip, proportional watermark
  scaling, adaptive light/dark corner sampling (`detectWatermarkTone`), `hasUnsavedChanges`, and legibility guards.
- `test/memeify.browser.test.js` — end-to-end Chrome tests covering staged-only eligibility,
  non-destructive reopen from `originalBlob`, crop presets + disabled state on small images,
  expandable `More` presets, rotation + reciprocal preset mapping, magnetic snap guides + Alt
  bypass, 5-box cap, no spurious textarea scrollbar, animated GIF edit & export, reset,
  editor/export watermark parity, accidental backdrop-click protection (unapplied edits + inside-to-outside pointer drag release), and Blossom upload of the rendered meme with updated `imeta`.
