# Handoff: Recipes & Reads boxed title + cover media port, and iOS-aligned `•••` More options menu (`sidecar` / `sidecar-ios`)

**Status:** done in the Sidecar extension, checked against its `main` at `6def0063` (2026-12-29). Kept as the record of what was asked for and why. The boxed title, cover controls, `•••` menu, sensitive tag and pills came in with sidecar #868, the countdown button with #918, the whole docked thumbnails with #919, and the one-line pills with #920. `sidecar-ios` has not been checked against this list.

**Where Sidecar differs from what is written below:**
- The countdown offers `5/10/15/25/30` seconds, not `5/10/15/30`. The full-size composer counts down along a line; only the side panel uses the ring (#931).
- Post is half its row up to 220px wide.
- The icon row has no Relays button.
- The side panel's `•••` has one more row, which opens the full-size composer for polls, articles and recipes.
- Schedule post is not built, and none is planned. The row appears only when a host supplies a scheduler, so nobody sees it.

**Reference implementation (Zap Cooking):**
- `src/lib/sidecar/mount.ts` (`.mono-lf-title`, `.mono-lf-cover-*`, `coverPicker()`, Reads inline `uploadInlineImage()`, `.mono-more-*` bottom sheet / popover, `.mono-opt-chips`, NIP-36 `content-warning` tag, scheduling wire-up, docked footer chevron & circular `×`)
- Spec updates in `editor-matrix` (`docs/composer-component.md`, `README.md` gallery)

---

## Why this handoff exists

During live review of the standalone Monocomposer against iOS and desktop usage, two groups of UX polish and feature gaps surfaced that applied directly to Sidecar's shared composer shell and long-form (`longform.js` / `styles.css`) panes:

1. **Recipes & Reads title tightness and cover media port:**
   - The `Recipe name` / `Article title` input felt visually tight and lacked a clear box outline (`26px`–`32px`, `padding: 4px 0`, bottom-rule only).
   - Cover upload copy and affordances need to be immediately intuitive (no internal placeholder wording), wired to the shared `uploadMedia` port on both Recipes and Reads, and consistent with inline image upload in Reads.
2. **iOS-aligned `•••` ("More options") overflow menu & missing publish flags:**
   - Primary creation actions (`Media`, `GIF`, `Emoji`, `Relays`) belong cleanly on the left while secondary publish modifiers (**Mark as sensitive / NSFW**, **Proof of work**, **Schedule post**) collapse into a single flush-right `•••` menu — rendered as a grabber-handle bottom sheet on mobile (`<= 640px`) and an anchored popover on desktop (`> 640px`).
   - **Mark as sensitive (NIP-36 `['content-warning', '']`)** and **Schedule post** were missing from the shared toolbar surface. (Sidecar now has the first.)

---

## 1. Recipes & Reads: boxed title input (`.lf-title`)

When this was written, `.lf-form .lf-title` in `sidecar/styles.css` used `font-size: 26px; padding: 4px 0; border: none; border-bottom: 1px solid var(--border); background: none;` (and Monocomposer had `32px`).

**Update `.lf-title` on both Recipes and Articles/Reads** so the font size breathes comfortably inside a visible input box outline matching the rest of the form:

```css
.lf-form .lf-title {
  width: 100%;
  box-sizing: border-box;
  background: var(--input-bg, var(--bg-2));
  border: 1px solid var(--border);
  border-radius: 10px;
  color: var(--text);
  font-family: var(--font-display, 'Playfair Display', Georgia, serif);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  padding: 10px 14px;
  margin: 4px 0 12px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.lf-form .lf-title:focus {
  border-color: var(--accent, var(--gold-soft));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent, var(--gold-soft)) 22%, transparent);
}

@media (max-width: 520px) {
  .lf-form .lf-title {
    font-size: 20px;
    padding: 9px 12px;
  }
}
```

- Placeholders: `'Recipe name'` on Recipes, `'Article title'` (or `'Title'`) on Reads.

---

## 2. Recipes & Reads: intuitive cover media port (`uploadMedia`)

A Read has one cover image. **A recipe has up to ten photos, and the first is its cover**: any other can be made the cover, each has its own alt text and remove, and the picker goes away at ten. Zap Cooking draws a recipe's photos as equal tiles with a `Cover` badge; Sidecar draws the cover large, as described here, with the rest in a strip under it.

Sidecar's `imagePicker(...)` in `longform.js` (`.lf-drop` / `.lf-cover`) follows these details:

- **Empty dropzone copy & affordance (`.lf-drop`):**
  - Icon tile (`Image` icon) on the left + two-line copy stack on the right:
    - Heading: **`Add a cover photo`** (Recipes) / **`Add a cover image`** (Reads)
    - Subtext: **`Click to upload or drop an image — shown at the top and in link previews`**
  - Never expose internal implementation copy (e.g. `"upload lands with the media port"`).
  - Clicking opens `<input type="file" accept="image/*">`; dragging a file highlights the dashed border (`.drop-target`) and drops directly into `uploadMedia(file, pubkey, { info })`.
  - While uploading, apply `.is-uploading` diagonal animated stripes and swap heading/subtext to `Uploading cover photo…` / `Sending to your media server`.
- **Paste-URL fallback disclosure (`.lf-disclose`):**
  - Single-line link button directly under the dropzone: **`Or paste an image URL`**.
  - Reveals an inline `type="url"` input (`https://…`) + **`Use link`** button (validating `^https?://\S+$`, submitting on `Enter`).
- **Filled cover preview (`.lf-cover`; Reads in both apps, Recipes in Sidecar):**
  - Full-width **`aspect-ratio: 1.91 / 1`**, `border-radius: 12px`, `object-fit: cover`.
  - Bottom-left frosted pill badge: `Cover photo` (Recipes) / `Cover image` (Reads).
  - Top-right frosted pill controls: **`Replace`** (re-opens file picker) and circular **`×`** remove button.
  - Drag-and-drop directly onto the filled cover replaces it in place.
- **Draft & validation state:**
  - Treat a set cover URL as non-empty draft content (`recipeHasContent` / `articleHasContent`) so setting only a cover persists to local drafts and satisfies Recipes' required-photo check.
- **Reads inline body image upload:**
  - Toolbar **Image** button (`Upload image`, `.lf-tool.is-uploading`) plus image `paste` and `drop` on the Markdown body textarea upload via `uploadMedia`, inserting `\n\n![Uploading <name>…]()\n\n` while in flight, swapping to `![](<url>)` on success, and cleaning up the placeholder on error (matching the `editor-matrix` `longform` contract).

---

## 3. Toolbar icon consolidation, PoW repositioning, and the `•••` ("More options") popup menu

### Consolidating the toolbar icon row & repositioning PoW / Countdown
Previously, the compose toolbar placed Proof of work (the hammer button with its standalone difficulty popover) and the Send countdown timer directly in the bottom icon row alongside Media/GIF/Emoji/Relays, which crowded narrow viewports and split publish modifiers across multiple popovers.

**Consolidate the icon row to this exact structure:**
- **Left group (primary creation tools only):** compact `42×38px` icon buttons for **`Media`**, **`GIF`**, **`Emoji`**, and **`Relays`** on Notes (and **`Emoji`**, **`Relays`** on Polls).
  - **Remove** the standalone **Proof of work (hammer)** button and standalone **Send countdown (timer)** button/popover from the main icon row. The countdown moves beside Post (below).
- **Last button:** a single **`•••`** (`More options`) button, right after the others, with a small accent indicator dot in its top-right corner whenever any secondary publish modifier (NSFW, PoW, or Schedule) is active.
- **Active status chips at the end of the icon row (`.mono-opt-chips`):** whenever **Proof of work** (e.g. `PoW 20b ×` with the pickaxe icon), **Sensitive (NSFW)**, or a **scheduled time** is active, render a compact removable pill chip in the icon row itself, at its right end, so active modifiers stay visible after the popup closes.
  - **Narrow screens:** the row keeps its one line. Chips that don't fit fold to the icon and `×`, then to the icon alone (`28×28px`, pressing it opens that setting), with the label kept as the accessible name. Recount on resize and whenever a chip comes or goes. Only at about 320px, with two or more chips, does the row wrap.

### Responsive presentation
- **Desktop (`> 640px`):** anchored popup menu (`width: 352px`) positioned directly above the `•••` button with a `More options` header and `×` close button, dismissing on Escape or outside click.
- **Mobile / narrow panel (`<= 640px`):** fixed full-width bottom sheet with dim backdrop, top grabber handle (`36×4px`), `More options` header, and full-width touch rows (`min-height: 48px`) with iOS-style pill switches (`44×26px`).

### Menu rows (in order)
1. **Mark as sensitive** *(Notes & Polls)*: iOS pill toggle (`role="switch"`). When enabled, appends the NIP-36 tag `['content-warning', '']` to the event's `tags` array on publish (and scheduled publish), and resets to `false` on successful publish or Clear.
2. **Proof of work** *(Notes & Polls — moved here from the toolbar)*: Pickaxe icon + iOS pill toggle + live difficulty description (e.g. `20 bits · A few seconds, sometimes fifteen.`) + 4-column inline difficulty pills (`16`, `18`, `20`, `22`) revealed when toggled on. Automatically disabled with explanatory subtext when a schedule time is set (cannot mine a future-dated scheduled event client-side before handoff to a scheduler).
3. **Schedule post** *(Notes & Polls — **unavailable in Sidecar until scheduling is built**)*:
   > **Sidecar launch note:** Scheduled posting is **not built in Sidecar yet**. Keep this row **hidden / unavailable** in Sidecar (gated behind a host capability / feature flag such as `schedule: false` or omitted when no scheduler service is supplied) until Sidecar's scheduling backend and UI are ready to launch. Do not render a dead or stubbed row in production Sidecar.
   - **Reserved slot & target behavior (once enabled):** sits after **Proof of work** as a chevron row drilling into an inline Schedule sub-view with:
     - `datetime-local` picker bounded by the host's min/max schedule window
     - Quick preset buttons (`In 1 hour`, `Tomorrow 9 AM`)
     - `Clear` + `Save` actions
     - While scheduled: primary submit button reads **`Schedule`** (instead of `Post`), `sendDelay` countdown is skipped, and `pow` is disabled. Resets after successful schedule or Clear. The skip is for that post only: clearing the time brings the countdown back, and the saved countdown setting is never written.

### Send countdown: its own button beside Post
Move **Send countdown** out of `•••`. It is on by default, and inside the menu nothing on screen says so until Post is pressed and doesn't send.
- **Button:** a clock and the seconds (`10s`) just left of `#compose-post`, docked or not. Muted text, no accent chip, no `•••` dot, no `×`: it is a saved setting and not a choice for this post.
- **Off:** the clock alone. It stays on screen, because it is the only control in the composer that turns the countdown back on.
- **Hidden:** while a schedule time is set (clearing it brings the button back, with the setting unchanged), and on Article and Recipe, which never wait.
- **Pressed:** opens only this setting, anchored to the button (bottom sheet at `<= 640px`): iOS pill toggle, summary subtext (`You have 10 seconds to cancel.`), and 4-column duration pills (`5s`, `10s`, `15s`, `30s`), backed by the existing account countdown preference. Opening it closes `•••`, and the other way around.
- Sidecar's ring review replaces the composer, so there is no swap with Cancel to build.

---

## 4. Floating footer & mobile chrome alignment

For the full-page and narrow-panel composer:
- **Post width**: half of its row, the same in the open composer and in the docked bar (`flex: 0 0 50%; min-width: max-content;`). Below 375px wide, 44%, so one docked thumbnail still fits beside the countdown.
- **Docked thumbnails**: show whole ones only, never a cut-off one and no sideways scroll. When some don't fit, the last that does is dimmed under a `+N` counting the rest (one picture and `+3` on a 390px phone with four). Recount when the room changes: on resize, on docking, and as Cancel replaces the countdown.
- **Docked footer**: remove the redundant character counter from the floating bar while keeping `Post` flush-right (`.compose-dock.is-docked #compose-post { margin-inline-start: auto; }`, since `#compose-count` previously acted as the flex spacer); use a compact circular `×` button for Cancel/Close beside Post where applicable; keep the chevron-down button to jump to the toolbar/bottom on shorter viewports.
- **More options popover scroll**: on desktop (`> 640px`), reposition the anchored popover on page/container scroll (ignoring scrolls inside the popover list itself) and auto-close it if the `•••` trigger scrolls out of the viewport or behind the docked Post bar.
- **Drafts view (leaks the Sidecar extension had, since fixed)**: opening **Saved drafts** from any composer tab must hide *all* active-composer chrome, not just the note editor and post-type selector (`#845`):
  - **Poll form leak**: `compose.js` `showTab('drafts')` omitted `pollEditor.wrap` from `.drafts-away` and `styles.css` omitted `.poll-editor` from `.compose-sheet:has(#compose-drafts-pane:not(.hidden))`, leaving the entire Poll editor visible below `Back to composer`.
  - **Inline offer / error / status leaks**: `styles.css` omitted `.http-row` (`longform.js` `"Use https"` prompt), `#compose-err`, and `#compose-status` from `.compose-sheet:has(#compose-drafts-pane:not(.hidden))`, allowing active alerts/offers from the draft behind to leak under Saved drafts.
  - **Stale docked bar**: `showTab()` did not call `placeDock()`, so when `list.style.minHeight` preserved sheet height (preventing `ResizeObserver` from firing), `.compose-dock.is-docked` could remain floating over Saved drafts. Call `placeDock()` inside `showTab()`.
  - **`+ New draft` from Article/Recipe**: `longform.js`'s `#compose-drafts-pane` click handler only switched `setMode('note', { keepList: true })` for `.saved-draft-open` rows and not `.compose-drafts-new`, causing `+ New draft` from Article/Recipe to return to the long-form tab instead of the new Note.
- **Dev reply-to test field** *(where present)*: keep collapsible by default (`34px` collapsed row) with concise hint copy (`"Paste a kind 1 note ID."`).

---

## Acceptance checklist for Sidecar adoption

- [x] `.lf-form .lf-title` uses boxed `22px` (desktop) / `20px` (mobile) styling with visible `1px` border, `10px` radius, `10px 14px` padding, and focus ring on both Recipes and Articles.
- [x] Cover picker on Recipes & Articles (up to ten photos on a recipe, the first the cover) uses plain upload instructions, click/drop on both empty zone and filled `1.91:1` cover, `.is-uploading` stripes, and `"Or paste an image URL"` disclosure.
- [x] Main toolbar icon row is consolidated to `[Media] [GIF] [Emoji]` on the left (`[Emoji]` on Polls; no Relays button in Sidecar) followed by `•••`; standalone PoW (hammer) and Send countdown (timer) buttons are removed from the toolbar.
- [x] `•••` popup menu (popover on desktop `> 640px`, bottom sheet on narrow/mobile `<= 640px`) houses `Mark as sensitive`, `Proof of work` (with inline `16/18/20/22` pills), and reserves row #3 for `Schedule post`. Desktop popover tracks `•••` on scroll and closes if `•••` scrolls out of view or behind the docked bar.
- [x] Active modifiers light the dot on `•••` and render removable status chips (`PoW 20b ×`, `Sensitive (NSFW) ×`, etc.) at the end of the icon row, folding to icons when they don't fit instead of adding a line.
- [x] Send countdown is a muted button left of Post (clock + `10s` when on, clock alone when off) that opens only its own toggle and `5s/10s/15s/25s/30s` pills. It is not in `•••`, and is hidden on Article and Recipe and while a schedule time is set, returning unchanged when the time is cleared.
- [x] `Schedule post` stays **hidden/unavailable in Sidecar** (feature-gated off) until Sidecar's scheduled-posting feature is built and ready to launch.
- [x] `Mark as sensitive` emits `['content-warning', '']` (NIP-36) on published kind 1 / poll events and resets after publish/clear.
- [x] When scheduling is enabled by a host, `Proof of work` disables cleanly while a schedule time is set.
- [x] Post is half the width of its row, docked or not, up to 220px.
- [x] Docked thumbnails are never cut off; the last one that fits shows `+N` when others don't.
- [x] Docked footer hides `#compose-count` while keeping `#compose-post` flush-right on desktop and mobile.
- [x] Saved drafts hides all active composer chrome from Note, Poll, Article, and Recipe tabs (`.lf-mode-row`, `.lf-form`, `.poll-editor`, `#compose-opt-chips`, `.http-row`, `#compose-err`, `#compose-status`), immediately undocks `.compose-dock`, and `+ New draft` from Article/Recipe switches cleanly back to Note mode.
- [ ] Run `editor-matrix` conformance suite before and after with zero regressions. (No record of a run for this work.)
