# Memeify: client-side meme, crop, rotate, and resize/compression editor

**Memeify is an optional add-on, not part of the editor-matrix core.** It is off unless an app
turns it on; a composer that attaches pictures as they are is complete without it, and nothing
here applies to an app that does not offer it. See the README's "Core and add-ons".

Memeify lets a person add meme text, crop, rotate, or resize and compress an attached picture
in the browser before publish. For staged local files it edits the local blob directly; for
remote image URLs (pasted URLs, GIF-picker URLs, or already-uploaded slots) it downloads the
image on demand and lazily stages it for rehosting to the author's media server only when
edits are actually applied.

Sidecar ships the reference implementation (`memeify.js`, wired into `composer-core.js`,
`compose.js`, and `sidepanel.js`). Any composer built on the shared contract (including Zap
Cooking's monocomposer and WordsWithZaps) should follow these rules so editing, cropping,
resizing/compression, animation, clean watermark-free export, and upload behave the same
everywhere.

## Eligibility

Memeify applies to **staged local images** and **remote image URLs**:

- **Staged local slots:** slots with a `localId`, no `url`, `!isVideo`, `!quote`, and MIME in
  `{ image/jpeg, image/png, image/webp, image/gif }`.
- **Remote image URL slots:** non-video, non-quote slots with a public `http(s)` `url` (pasted
  image URLs, already-uploaded URLs from relay drafts or early upload, and remote GIF-picker
  URLs). Actual bytes are verified on open against magic bytes for
  `{ image/jpeg, image/png, image/webp, image/gif }` and capped at **25 MB**
  (`MAX_REMOTE_IMAGE_BYTES = 25 * 1024 * 1024`).
- **Excluded:** videos (`isVideo`), quote blocks (`quote`), non-`http(s)` URLs, and
  unsupported formats (SVG, HTML, AVIF, HEIC, etc. — rejected by magic-byte sniffing, never
  trusting HTTP `Content-Type` alone).
- **Minimum size:** both width and height must be at least **200 px** (`MIN_DIM = 200`).
  Smaller images cannot be edited and open with a clear error message rather than upscaling.
- **In-flight lock:** opening Memeify is blocked while a staged slot is uploading early
  (`isStagedUploading(localId)`) or while a remote URL slot is downloading bytes
  (`disabled` + `aria-busy="true"`), on both the thumbnail pill and the drawer button.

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

### Remote image URLs (lazy rehosting on Apply)

Remote images cannot be edited in place because their URL is external/immutable and browser
`<canvas>` export is blocked on hosts without CORS headers. Rather than eagerly copying
every pasted URL into IndexedDB, remote URLs convert lazily:

1. **Fetch on click:** try a direct CORS fetch first (`mode: 'cors'`, `credentials: 'omit'`,
   `referrerPolicy: 'no-referrer'`) so Blossom and CORS-enabled CDNs never touch a proxy. On
   CORS/network failure, fall back to a host-appropriate guarded fetch:
   - **Web apps:** a same-origin SSRF-guarded proxy endpoint (public `http(s)` only, manual
     redirect revalidation on every hop, same-origin `Sec-Fetch-Site` check, 25 MB streaming
     cap, magic-byte validation returning `X-Content-Type-Options: nosniff` and
     `Content-Security-Policy: default-src 'none'`).
   - **Browser extensions (Sidecar):** direct guarded fetch using extension host permissions
     (`https://*/*`) with private-host blocking (`SidecarPrivateHost.isPrivateHostname`) and
     manual redirect checking, plus the same 25 MB cap and magic-byte sniffing.
   - If a direct `200 OK` fetch already proved the payload is oversize or an unsupported format
     (e.g. SVG), surface the error immediately without a wasted fallback round-trip.
2. **Prepare before opening:** the fetched bytes are checked again whoever fetched them (magic
   bytes, 25 MB), then prepared the way a staged picture is (metadata stripped, a large photo
   drawn smaller) before Memeify opens. What Memeify edits is then what would be kept, and the
   rendered copy is no larger than a staged picture's. A remote photo opened raw renders at its
   full size, and its EXIF goes nowhere only because the canvas drops it.
3. **Cancel leaves the slot untouched:** opening Memeify on a remote URL does not write to
   IndexedDB or mutate `draft.media[i]`. Closing with `Cancel` / `Escape` (or clicking `Apply`
   with no edits) leaves the original `{ url }` intact with no re-upload.
4. **Stage and rehost on Apply:** when `onApply(rendered)` fires with active edits:
   - Guard that the slot is still in `draft.media` (user did not delete it or switch drafts
     while it downloaded).
   - Stage the prepared original via `stageMedia(originalFile)`, then store the rendered
     output via `saveStagedMeme(stagedSlot, rendered)` so reopening edits the clean original.
   - Preserve any existing `alt` description on the slot and record transient `sourceUrl: m.url`.
   - When the user later posts or clicks **Upload media now**, the staged meme uploads to the
     author's Blossom/NIP-96 server with accurate `imeta` and clears `sourceUrl`.
   - Rare IndexedDB-unavailable fallback: upload `rendered.blob` directly (never the unedited
     original) so the edited image is what lands.
5. **Reset reverts to `sourceUrl`:** if the author reopens Memeify on a rehosted remote slot
   and clicks **Reset** (or clears all edits and applies), discard the staged IndexedDB record
   and restore `{ url: m.sourceUrl, isVideo: false, alt? }` so nothing is needlessly
   re-uploaded.

**One implementation, two fetchers.** Sidecar's core holds the whole flow (`memeifySlot`,
`openRemoteMemeify`, `stageRemoteMeme`, `revertRemoteMeme` in `composer-core.js`, from
Sidecar #805), busy state included, keyed by URL so every button for that link shows it. The
page hands in only how a link is read, as `fetchRemoteImage(url)` in the core's deps: Sidecar's
pages pass `fetchRemoteImageForMemeify`, and a web app passes its CORS-first fetch with the
same-origin proxy behind it. Zap Cooking web synced `composer-core.js` to Sidecar `d8bae890` (taking `memeifySlot`,
remote-image row buttons, quoted article cards, and BlurHash `imeta` previews) and passes its
`fetchRemoteImageForMemeify` fetcher in `src/lib/sidecar/mount.ts`.

## Structured state schema (`version: 1`)

```json
{
  "version": 1,
  "rotate": 0,
  "crop": null,
  "adjust": null,
  "output": null,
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
  - `x`: normalized to `[0.06, 0.94]` (`MIN_BOX_X`, `MAX_BOX_X`) and `y`: normalized to
    `[0.06, 1]` (`MIN_BOX_Y`, `MAX_BOX_Y`) of the **cropped** output canvas. During layout,
    the vertical pixel center clamps to `[boxH / 2, imgH - boxH / 2 + bottomOverhang]` where
    `bottomOverhang = Math.min(padY + (lineHeight - fontPx) / 2, boxH * 0.25)`, so built-in
    vertical box padding and half-leading can overhang the bottom edge and let captions sit
    flush against the bottom of the frame without clipping glyphs.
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
- `output`: `null` (default export) or a sparse object of active output overrides:
  - `maxEdge`: integer longest-edge downscale cap in px (clamped between `minAllowedMaxEdge(sw, sh)` so neither side drops below `MIN_DIM = 200 px` and the export cap `MAX_EXPORT_EDGE` / `MAX_GIF_EXPORT_EDGE`; never upscales; omitted when untouched).
  - Static images only: `format` (`"image/webp"`, `"image/jpeg"`, or `"image/png"`; omitted for `"auto"`) and `quality` (rounded to 2 decimals in `[0.30, 0.95]`, omitted when equal to `DEFAULT_QUALITY = 0.92`).
  - Animated GIFs only: `gifColors` (`128` or `64`; omitted when `256`) and `gifHalfFps` (`true` to drop every other frame and merge delays onto kept frames; omitted when false).
  - Storing `maxEdge` rather than raw pixel `W × H` lets resize compose cleanly with later rotations or crop aspect changes.
- `adjust` (Zap Cooking `Adjust` tab): `null` (untouched) or a sparse object of active
  photo adjustments — integer sliders `brightness`, `contrast`, `saturation`, `warmth`
  (`-100..100`), `vignette`, `sharpness` (`0..100`), optional `sepia` variant id
  (`"classic"`, `"warm"`, `"faded"`, `"deep"`; legacy `true` normalizes to `"classic"`),
  optional `sepiaAmount` (`0..100`, omitted at default `100` or when `sepia` is unset), and
  optional boolean `invert` (`true` only; defaults are omitted). Sidecar currently stores
  `color` (`{ saturation: 0..100, tone }`, from Sidecar #837); see **Photo adjustments
  (`Adjust` mode)** below and
  [handoff-sidecar-memeify-adjust.md](handoff-sidecar-memeify-adjust.md).
- `hasMemeEdits(state)` is true iff any box has non-whitespace text, `crop` is non-null,
  `rotate !== 0`, `hasAdjustEdits(adjust)` (or `hasColorEdits(color)`) is true, or
  `hasOutputEdits(output)` is true. Applying with no edits behaves like Reset (clears edits
  and restores the original).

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
- **The stage fits the room it is given, not only the window.** The modal has a height limit
  and the stage is what gives when the controls grow: opening `More` adds two rows of presets,
  and a stage sized from the window alone was squeezed below the picture, so a frame on the
  picture's edges (4:3 on a 4:3 picture) had its top and bottom handles clipped. After sizing,
  measure the stage's actual inner height and, if it is shorter than the picture, fit the
  picture to it; do it again when `More` opens or closes, so the picture grows back.
- **Apply stays in reach on a short window.** Below the height where even the smallest picture
  and every control fit, the modal scrolls; the row with `Cancel` and `Apply` is held at its
  bottom edge (`position: sticky`, reaching through the card's bottom padding) and takes a
  surface and a top rule only while the modal overflows (`.is-overflowing`), so a tall window
  shows the plain row it always did.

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
- **Bundled local fonts (`MEME_FONTS` — zero external requests, app-curated):** every app
  bundles its own local `.woff2` files and `@font-face` rules so Memeify never fetches Google
  Fonts or third-party CDNs, and `clampBox` falls back to `MEME_FONTS[0]` (`oswald`) for any
  unknown font id.
  - **Sidecar (17 faces):** `oswald`, `bangers`, `rowdies`, `archivo` (800), `manrope`,
    `comic-neue`, `special-elite`, `fascinate`, `limelight`, `film-noir` (`Noto Serif Display
    Condensed`, 800), `yuji-syuku`, `cinzel`, `im-fell` (`IM FELL English SC`), `syncopate`,
    `nixie-gothic`, `fraunces`, `playfair`.
  - **Zap Cooking (11 curated kitchen & display faces):** `oswald` (700), `manrope` (700),
    `rowdies` (700), `comic-neue` (700), `syncopate` (700), `crafty-girls` (400),
    `croissant-one` (400), `homemade-apple` (400), `delicious-handrawn` (400), `cookie` (400),
    `cutive-mono` (400).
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
    top-right `×` button to remove the box. When a box overhangs the bottom edge of the frame,
    keep `.meme-box-scale` anchored on the frame's bottom edge so `.meme-stage-outer`'s
    `overflow: hidden` never clips the resize handle.
  - Arrow-key nudging steps from the rendered box center so reversing direction at any
    clamped edge responds on the first keypress.

## Photo adjustments (`Adjust` mode)

Zap Cooking adds a dedicated **Adjust** tab (alongside `Text`, `Crop & rotate`, and `Size`)
for non-destructive photo tuning across both static images and animated GIF frames. It sits
between resize and caption rendering in the pipeline (`rotate → crop → resize → adjust → draw
captions → encode`), so caption text stays crisp and unaffected by tone, vignette, or invert
filters.

- **6 sliders in a 3×2 grid** (single-column below 520 px; double-click any label or slider to
  reset that channel to `0`):
  - `Brightness` (`-100..+100`): combined gain (`1 + 0.25·b` positive, `1 + 0.45·b` negative)
    and offset (`b·55`).
  - `Contrast` (`-100..+100`): scales channels around `128` (`1 + 0.9·c` positive,
    `1 + 0.65·c` negative).
  - `Saturation` (`-100..+100`): BT.709 luminance blend (`sat = 1 + s/100`, where `-100`
    produces neutral grayscale and `+100` doubles chroma).
  - `Warmth` (`-100..+100`): quartic midtone-weighted temperature shift
    (`wScale = 1 - (2·lumN - 1)^4`, `+28 R / +6 G / -28 B` scaled by `w·wScale`) so pure
    blacks and pure whites stay clean instead of yellowing.
  - `Vignette` (`0..100`): elliptical smoothstep edge darkening starting past normalized radius
    `0.45` (`vStrength = v·0.68`).
  - `Sharpness` (`0..100`): 3×3 Gaussian-weighted unsharp mask (`amount = s·1.8`), run only
    when `sharpness > 0`, skipping transparent pixels and substituting center RGB for
    transparent neighbors so PNG edges never develop dark halos.
- **Quick-toggle pills & reset:**
  - `B&W` sets `saturation = -100` and clears `sepia`, remembering the prior saturation so
    toggling off restores it.
  - `Sepia` toggles sepia grading on/off (`aria-expanded`), clears `B&W` (restoring prior
    saturation if it was `-100`), and conditionally reveals a compact **Sepia tray** right
    below the pills with Sidecar #837's 4 darkroom quadratic Bézier grades (`Classic`,
    `Amber` / `warm`, `Faded`, `Espresso` / `deep`, each with its color swatch) plus a
    `Strength` (`0–100%`, double-click to reset to `100%`) blend slider. Toggling the tray
    re-runs `sizeStage()` so the stage stays cleanly fitted and `Apply` stays on screen.
  - `Invert` flips RGB around `255` (`255 - c`, alpha preserved) **before** `Vignette` so
    corners still darken cleanly on inverted images; stacks with `B&W`, `Sepia`, and every
    slider.
  - `Reset adjustments` clears all sliders and toggles (hidden when untouched).
- **Reopen mode:** opening an adjust-only edit (no caption text and no crop/rotate) opens
  directly in **Adjust**.
- **Comparison with Sidecar's `Color` tab (#837):** Sidecar currently ships a narrower `Color`
  tab (`Saturation 0..100%` + 4 sepia LUT presets: Classic, Amber, Faded, Espresso).
  [docs/handoff-sidecar-memeify-adjust.md](handoff-sidecar-memeify-adjust.md) specifies how
  Sidecar can adopt `Adjust` (and accept an optional host `fonts` list) so Zap Cooking can
  return to verbatim vendoring of `memeify.js`.

## Size & compression mode (composable with Text and Crop & rotate)

- **Render pipeline order:** `rotate → crop → resize → adjust/color → draw captions → encode`. Caption text
  renders crisply at the final output resolution instead of being softened by downscaling.
- **Dimension controls:**
  - Quick longest-edge presets: `Original`, `1600`, `1200`, `800`, `600` for static images;
    `Original`, `480`, `360`, `240` for animated GIFs. Presets that would upscale or drop
    the short side below `MIN_DIM = 200 px` are disabled.
  - Aspect-locked numeric `W × H` inputs (`maxEdgeForWidth` / `maxEdgeForHeight`) plus a
    `Reset size` button (shown only when output overrides are active).
- **Compression controls:**
  - **Static images:** format pills (`Auto`, `WebP`, `JPEG`, `PNG`) + quality slider
    (`30%–95%`, step `5%`, default `92%`). Choosing `PNG` disables the quality slider with a
    `PNG is lossless` hint; dragging quality while `Auto` is active on an alpha-carrying
    source switches format to `WebP` so compression takes effect without dropping transparency.
    Explicitly exporting `image/jpeg` on a transparent image flattens transparent pixels onto
    `#ffffff` (`destination-over`) so alpha never turns black.
  - **Animated GIFs:** palette color presets (`256`, `128`, `64`) passed into
    `buildGifPalette` / `encodeGif`, plus a `Half FPS` toggle (disabled when `< 4` frames)
    that drops every second frame and adds its delay to the kept neighbor (`thinGifFrames`) so
    total loop duration stays unchanged.
- **Live file-size readout:** debounced cancellable background encode of the current composed
  state (including text, crop, and rotation) displays
  `W × H · FMT · orig → est (-X%)` with green/amber savings styling.
- **Zoom & detail inspection (full-artboard encoded output preview):** the Size stage spans the full `.meme-stage-outer` artboard area edge-to-edge (`.is-size-artboard`) so zooming expands the image across the entire artboard rather than clipping inside a tight fitted crop box. It renders the actual
  decoded preview blob (`createImageBitmap` for static images, `decodeGif` for animated GIFs)
  as each debounced estimate finishes (falling back to an immediate `outW × outH` render while
  encoding), so zooming reveals real compression artifacts, downscaling, GIF palette
  quantization, and Half FPS timing. Supports `1×` (`Fit`) through `8×` magnification via a
  floating bottom-right `.meme-zoom-bar` (`−` / `Fit` or `N×` reset readout / `+`),
  cursor-anchored wheel zoom, double-click toggle (`Fit` ↔ `3×`), pointer drag-to-pan
  (normalized viewport coordinates stay locked on the same spot across preset/quality tweaks),
  and keyboard shortcuts (`+`/`=`, `-`, `0`, arrow keys to pan while zoomed). Disables image
  smoothing once magnified `>= 2×` past native output pixels so exact pixel edges and
  compression blocks stay crisp; resets zoom on leaving the **Size** tab.
- **Reopen mode:** opening an existing size-only edit (no caption text and no crop/rotate)
  opens directly in the **Size** tab.

## Clean watermark-free export and editor/export parity

- **No forced watermarks:** Memeify never stamps a domain or brand watermark onto user images
  or GIFs (whether captioned, cropped, rotated, or resized). Built-in composer editors should
  treat user media as clean output and avoid binding the app's brand to arbitrary user uploads.
- **Editor/export coordinate parity:** the live stage preview canvas must draw in **logical
  output dimensions** (`outW × outH`) via `ctx.setTransform(scale, 0, 0, scale, 0, 0)` rather
  than in small CSS screen pixels. That guarantees caption line breaks, font size, and stroke
  weight match identically between the editor preview and the exported file.

## Rendering and animated local GIF support

- **Static images (JPEG / PNG / WebP / single-frame GIF):**
  - Rendered onto an EXIF-free `<canvas>` capped at **2048 px** on the longest edge
    (`MAX_EXPORT_EDGE = 2048`).
  - Default (`Auto`) output MIME preserves PNG for transparent PNGs/WebPs and uses JPEG
    (quality `0.92`) for opaque sources; users can override format (`WebP`, `JPEG`, `PNG`),
    quality (`30%–95%`), and max edge in the **Size** tab.
- **Animated local GIFs (`image/gif` with `> 1` frame):**
  - Pure-JS GIF89a decoder and encoder (`decodeGif`, `encodeGif`) — zero external dependencies
    or WASM bundles.
  - Rejects files over **25 MB** (`MAX_GIF_BYTES`).
  - Caps output dimensions at **640 px** on the longest edge (`MAX_GIF_EXPORT_EDGE = 640`) and
    **200 frames** (`MAX_GIF_FRAMES = 200`), preserving per-frame delays and loop count.
  - Composites disposal methods cleanly, rotates/crops/resizes every frame (optionally thinning
    frames with `Half FPS`), draws all caption boxes on every frame, quantizes to the selected
    palette size (`256` / `128` / `64`), and outputs an animated `image/gif` blob.
  - Live preview inside the modal animates the decoded frames at their original timing while
    the user drags text or adjusts crop.
- **Download button:** lets the user save the rendered meme locally before or without posting,
  using `downloadFileName(name, mime, hasText)` (appends `-meme` when captioned, `-edited` when
  cropped/rotated only).

## Entry points and UI affordances

- **Thumbnail pill (`.compose-thumb-meme`):** sits at the top-left of every eligible staged
  or remote-URL image thumbnail as a compact two-glyph accent-rimmed pill showing **`T | crop`**
  (separated by a hairline divider) so both captioning and cropping are legible at a glance
  without locale text.
  - Active/edited state (`.has-meme`) uses a solid accent fill; remote-fetch loading state
    (`.is-loading`) disables the button with `aria-busy="true"` while bytes download.
  - On multi-image strips where reorder steppers occupy the top-left corner, the pill shifts
    clear so controls never collide on 72 px (panel) or 128 px (full composer) thumbnails.
- **Links / attachments drawer button (`.compose-media-meme`):** appears beside "Upload media
  now" on each staged image row and beside "Copy link" on each remote image URL row so keyboard
  and screen-reader users have a direct labeled entry point.
- **Modal:** opens over the composer with `role="dialog"`, `aria-modal="true"`, four modes
  (`Text`, `Crop & rotate`, `Adjust` / `Color`, and `Size`), `Rotate` button, `Reset` (only
  when edited), `Download`, `Cancel`, and `Apply`. Restores focus to the triggering element on
  close and never mutates the underlying editor selection or draft text.
  - **Accidental outside-click guard:** when the modal opens, capture a normalized baseline
    snapshot of `{ rotate, crop, adjust/color, output, boxes }` (ignoring transient box `id`s).
    On backdrop (`.meme-overlay`) clicks:
    - Ignore clicks whose `pointerdown` started inside `.meme-modal` so dragging a text
      selection or resize/crop handle onto the backdrop never closes the editor.
    - If `hasUnsavedChanges(current, baseline)` is true (unapplied text, added/removed boxes,
      font/ink/size/align/caps/width/position edits, crop, rotation, photo adjustments/color,
      or size/compression), keep the modal open
      with all unapplied work and cursor position intact, and display a polite inline status
      hint (`role="status"`, `aria-live="polite"`: *"Apply to keep your changes, or Cancel to
      close."*) that clears automatically or on the next edit inside the modal.
    - Clean backdrop clicks (no unsaved changes) and explicit `Cancel`, `×`, or `Escape`
      still close immediately so the modal never traps the user.

## Conformance checks

Sidecar verifies Memeify with:

- `test/memeify.test.js` — unit tests for geometry, rotation, crop normalization,
  `canFitCropPreset`, `autoCropForRatio`, box clamping, 5-box cap, snap guides, word wrap,
  state serialization/deserialization, GIF89a decode/encode round-trip (including 64-color palette
  quantization and `thinGifFrames`), `normalizeOutput` / `resolveOutputDimensions` / format & byte
  helpers, Size zoom viewport helpers (`computeArtboardFit`, `clampZoomViewport`, `zoomViewportAt`, `stepZoomLevel`,
  `formatZoomLabel`), watermark-free export, `hasUnsavedChanges`, and legibility guards.
- `test/memeify.browser.test.js` — end-to-end Chrome tests covering staged-only eligibility,
  non-destructive reopen from `originalBlob`, crop presets + disabled state on small images,
  expandable `More` presets, every crop handle inside the stage with `More` open (and Apply on
  screen in a 420 px window), rotation + reciprocal preset mapping, magnetic snap guides + Alt
  bypass, 5-box cap, no spurious textarea scrollbar, animated GIF edit & export, reset,
  watermark-free export, composable `Size` tab (static resize/WebP/JPEG/PNG/quality + live byte
  savings + zoom/pan detail inspection + size-only reopen + animated GIF downscale/colors/Half FPS), accidental backdrop-click
  protection (unapplied edits + inside-to-outside pointer drag release), Blossom upload of
  the rendered meme with updated `imeta`, and remote image URL lazy rehosting (CORS-first +
  guarded fallback, Cancel leaves URL untouched, Apply stages + rehosts on Post, Reset restores
  original `sourceUrl`).
