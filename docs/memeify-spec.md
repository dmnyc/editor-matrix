# Memeify: client-side meme, crop, and rotate editor

Memeify lets a person add meme text, crop, or rotate a staged picture before it ever leaves the
browser. It runs locally on the staged blob, keeps the original untouched until publish, and
never uploads anything just to edit it.

Sidecar ships the reference implementation (`memeify.js`, wired into `composer-core.js`,
`compose.js`, and `sidepanel.js`). Any composer built on the shared contract (including Zap
Cooking's monocomposer) should follow these rules so editing, cropping, animation, and upload
behave the same everywhere.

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
      "width": 0.9,
      "size": 0.095,
      "font": "oswald",
      "ink": "white",
      "align": "center",
      "caps": true,
      "outline": true
    }
  ]
}
```

- `rotate`: snapped to `{ 0, 90, 180, 270 }` clockwise degrees.
- `crop`: `null` (full frame) or `{ x, y, w, h }` normalized to `[0, 1]` in the **rotated**
  coordinate space. Full-frame crops (`x <= 0.001 && y <= 0.001 && w >= 0.999 && h >= 0.999`)
  normalize to `null`.
- `boxes`: 0 to **5** caption boxes (`MAX_BOXES = 5`), coordinates `x, y` normalized to
  `[0.04, 0.96]` of the **cropped** output canvas, `width` in `[0.25, 0.96]`, `size` in
  `[0.04, 0.24]` (fraction of `min(imgW, imgH)`, default `0.095`, step `0.014`).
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
- **Toggles:** `AA` (ALL CAPS, default on) and `Outline` (contrasting stroke, default on).
- **Inks (`MEME_INKS`):**
  - `white`: fill `#ffffff`, stroke `#000000`
  - `black`: fill `#111111`, stroke `#ffffff`
  - `yellow`: fill `#ffd83d`, stroke `#000000`
- **Bundled local fonts (`MEME_FONTS` — zero external requests):**
  1. `oswald` — Oswald (700)
  2. `bangers` — Bangers (400)
  3. `rowdies` — Rowdies (700)
  4. `archivo` — Archivo (800)
  5. `barlow-condensed` — Barlow Condensed (700)
  6. `manrope` — Manrope (700)
  7. `comic-neue` — Comic Neue (700)
  8. `special-elite` — Special Elite (400)
  9. `playfair` — Playfair Display (700)
- **Word wrap:** wraps on whitespace using `ctx.measureText`, preserves explicit newlines, and
  splits unbroken tokens (URLs, CJK, long hashtags) by grapheme/character when wider than the
  box width.
- **Magnetic snap guides:** while dragging a caption box on the stage, snap to horizontal
  center (`SNAP_GUIDES_X = [0.5]`) and vertical center / rule-of-thirds
  (`SNAP_GUIDES_Y = [1/3, 0.5, 2/3]`) whenever within `8px` (`SNAP_THRESHOLD_PX = 8`). Draw
  subtle dashed guide lines while snapped. Holding **Alt / Option** bypasses snapping for free
  placement.
- **Box width handles:** left and right edge handles on the selected box resize `width`
  symmetrically within `[0.25, 0.96]`.

## Watermark rule

- When **any caption box contains non-whitespace text**, draw a subtle bottom-right watermark
  (`WATERMARK_TEXT`, default `"sidecar.top"`; host apps may override with their own brand or
  empty string) at `max(11, round(min(imgW, imgH) * 0.022))` px, low-contrast translucent ink
  with a soft shadow so it reads cleanly on dark or light photos without distracting from the
  image.
- **Plain crop/rotate edits with no caption text stay watermark-free.**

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

## Conformance checks

Sidecar verifies Memeify with:

- `test/memeify.test.js` — unit tests for geometry, rotation, crop normalization,
  `canFitCropPreset`, `autoCropForRatio`, box clamping, 5-box cap, snap guides, word wrap,
  state serialization/deserialization, GIF89a decode/encode round-trip, and watermark logic.
- `test/memeify.browser.test.js` — end-to-end Chrome tests covering staged-only eligibility,
  non-destructive reopen from `originalBlob`, crop presets + disabled state on small images,
  expandable `More` presets, rotation + reciprocal preset mapping, magnetic snap guides + Alt
  bypass, 5-box cap, no spurious textarea scrollbar, animated GIF edit & export, reset,
  and Blossom upload of the rendered meme with updated `imeta`.
