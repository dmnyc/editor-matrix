# The composer component

One composer, built once, used by Sidecar, Zap Cooking (web, iOS, Android), WordsWithZaps and any other Nostr
client. Every feature Sidecar's composer has is in it, each one an option an app turns on or
off. editor-matrix is its conformance suite: the editing cases every build passes, and feature
cases that run only when the feature is on. The editing cases are the **core**, required of every
composer; every feature below is an **add-on**, optional, and an app that leaves one off is not
failing anything (see the README's "Core and add-ons").

Status: design. The code that becomes the component is Sidecar's composer today
(`composer-core.js`, with `compose.js` and the side panel's sheet as its two hosts).

## Layers

1. **The model** (no DOM, no network): the draft (text, the media strip, a quote, a poll,
   reply target, kind), the plain-text serializer, the event builder (content and tags), URL
   rules (media detection, tracking parameters, boundaries), draft summaries. Plain JavaScript
   that runs in Node, so it can be tested without a browser, and the reference a native port
   is checked against.
2. **The editor** (web): the `contenteditable` with mention pills, plain-text paste and drop,
   copy that writes plain text, the empty state, the caret rules around pills. Native apps
   build their own editor against the same model contract and the same cases.
3. **Features**: each an option, each with its own UI and its own cases (list below).
4. **Host services**, supplied by the app: everything that touches keys, relays, storage or
   the network. The component never signs, stores or fetches on its own.

## Host services

| service | used by |
|---|---|
| `signEvent(template)` | publishing; relay drafts; NIP-98 upload auth |
| `encrypt` / `decrypt` (NIP-44, own key) | relay drafts |
| `publish(event, relays)` → per-relay results | publishing, the relay report |
| `query(filter, relays)` | quotes, mentions, link lookups, relay drafts |
| `profiles.search(text)`, `profiles.get(pubkey)` | mention suggestions, pill names |
| `uploader` (Blossom server list, fallback) | media upload |
| `storage.get/set` | local drafts, settings the composer reads |
| `fetchPreview(url)` | link cards (optional; off sends nothing to the link's site) |
| `t()`, number and date formatting | every string (keys are the English text) |
| `theme` (CSS custom properties) | look; no app styles are baked in |
| `onPublished`, `onError`, `toast` | the app's own receipts and messages |

## Features (options)

Each line is an option, default in brackets for a plain note composer. Sidecar turns them all
on; an app turns on what fits its use.

**Text**
- `mentions` [on]: @ suggestions, pills (anchored across `<br>`, `\n`, and block boundaries so forward `Delete`/`Backspace` joins lines without deleting pills), `nostr:` references in content, `p` tags.
- `bareRefs` [on]: a pasted `npub…`/`note1…` becomes a `nostr:` reference.
- `codeBlocks` [on]: fenced code shown as a block, copyable.
- `emoji` [on]: the emoji picker (searchable, skin tones).
- `gif` [off]: GIF search (needs a GIF provider).
- `counter` [on]: the length meter.
- `trackingTags` [on]: offers to strip tracking parameters from links, never does it
  unasked; the known-host list is shared data. The offer follows the text: a link edited or
  typed away takes its offer with it.
- `httpsOffer` [on]: a link written `http://` is offered a switch to https, in a quiet row under
  the editor (after a paste, or a pause in typing), and switched where it was written, never
  unasked. The first Post (or Review) with one still in the text is held: the row names the
  links (three, then "and N more") and says a second press sends them as they are; a different
  set of links is asked about again. Not inside code, and not for hosts with no https to switch
  to: localhost, `.local`, `.internal`, `.lan`, `home.arpa`, bare IP addresses, one-word network
  names, `.onion`, `.i2p`. With `trackingTags`, the two fixes take the same link in either order.
- `dropTextFile` [on]: a `.txt` or `.md` file dropped on the editor loads its words where it was
  dropped (plain text in notes, replies and comments; markdown in articles and recipe notes),
  UTF-8 only and capped at 1 MB, refused with a line naming the file otherwise.

**Media**
- `media` [on]: attach images and video from files, paste or drop.
- `mediaPipeline` [on]: what happens before upload: EXIF and location stripped, orientation
  corrected, HEIC refused with a reason, HDR handled (a pasted HDR image toned to standard
  range), pictures over 2048 px on their longest edge redrawn at 2048 when that comes out
  smaller, large PNGs recompressed, video type, size and cover read.
- `upload` [on]: Blossom first (the user's own servers), then the fallback, per-file timeouts
  by size, the fallback announced, never silent. Note pictures stay in the browser's local
  store until the draft leaves it: Post (before the review countdown starts, as the account
  posting then), Save to relays, or one picture early from its row ("Upload media now"). Each
  upload fills its slot in place in strip order; a partial failure keeps the slots that went
  up, and a missing staged file stops Post so a note never goes out without an attached
  picture. Videos (and media in articles and recipes) still upload when added.
- `imeta` [on]: NIP-92 tags on every uploaded picture and video (`url`, `m`, `x`, `dim`), plus
  `alt` when described.
- `altText` [on]: the alt-text editor per attachment.
- `strip` [on]: attachments shown as a strip beside the text, not in it; **the strip is the
  order** they are published in; drag to reorder; pictures and quotes in their own blocks.
- `urlDrawer` [on]: each attachment's link, copyable with a check, under the strip. A staged
  picture shows its file name with an early "Upload media now" button, reads "Uploading…"
  while it goes (on the folded attachments line too, with stripes on its thumbnail), and
  switches to its copyable link when it lands.
- `attachOffer` [on]: a media URL pasted on its own line is offered as an attachment (cut from
  the text only when it sits on a boundary, dropping the empty line or block it stood on so no
  blank line is left behind); never done unasked. On a note taller than the window the offer
  pins to the top of it, over the editor, keeping its place so the note does not move.
- `dock` [on in a composer whose page scrolls]: while the footer's place is below the window,
  the footer floats at the bottom of it on one row (the attachments as small pictures, tap to
  reach the full-size strip, whole ones only: when some don't fit, the last that does is dimmed
  under a "+N" for the rest; a chevron-down button to jump to the tools and bottom on shorter
  viewports; a compact circular `×` close/cancel control; Post — without a redundant character
  counter crowding narrow screens), the error line above them, drawn with the card's own
  corners, borders and surface (frosted where blur is available and reduced transparency isn't
  asked for); the line being typed is kept above it.
- `lightbox` [on]: attachments open full size.
- `memeify` [off]: client-side meme caption, crop, rotate, photo adjustment, and
  resize/compression editor for staged local images (JPEG, PNG, WebP, and animated local GIFs)
  and remote image URLs (pasted URLs, already-uploaded URLs, or GIF-picker URLs — fetched on
  click and lazily staged/rehosted to the author's media server only when edits are applied).
  Runs non-destructively against `originalBlob` in local storage before upload, supports up to
  5 caption boxes with magnetic alignment guides, app-curated bundled local fonts (Sidecar's 17
  or Zap Cooking's 11 kitchen/display faces, zero external requests), expandable crop presets
  with automatic size-restriction disabling, a photo tone/adjustment tab (Sidecar's sepia
  `Color` mode or Zap Cooking's 6-slider `Adjust` mode with brightness, contrast, saturation,
  warmth, vignette, sharpness, and `B&W` / `Sepia` / `Invert` quick toggles), a composable
  `Size` mode (dimension downscale, format/quality or GIF colors/Half FPS, live before/after
  byte readout, and `1×–8×` zoom/pan detail preview of the encoded output), clean watermark-free
  export, and guards backdrop clicks against discarding unapplied edits.
  See [docs/memeify-spec.md](memeify-spec.md).

**Notes inside notes**
- `quotes` [on]: a pasted note reference becomes a quote block under the text, looked up and
  shown; a quote not found goes back to the text with a reason; quote placement in the strip.
- `linkCards` [off]: previews of pasted links (fetches the page; if the lookup misses, any
  space or line break trimmed after the link for the card placeholder is restored).
- `lightningInvoices` [on]: renders valid BOLT11 Lightning invoices (`lnbc…`, `lntb…`,
  `lnbcrt…`, with optional `lightning:` or `nostr:` prefix) in composer previews and context
  strips as interactive invoice cards (matching Zap Cooking web: amount or "Any amount",
  description, expiry badge, Copy, preview-inert Pay pill, and lazy uppercase inline QR).
  Validates BIP-173 bech32 checksums and falls back to raw inline text on invalid matches;
  URLs, fenced code, and inline backticks take precedence. See
  [docs/lightning-invoice-spec.md](lightning-invoice-spec.md).

**Kinds and modes**
- `replies` [on]: reply threading tags (NIP-10 for notes, NIP-22 for comments), carrying relay
  hints and author pubkeys on root and parent tags; the reply header links the note being
  answered to its thread in the posting account's client.
- `replyQuoteSwitch` [on, needs `replies` and `quotes`]: "Quote instead" under the post being
  answered and "Reply instead" under the one being quoted turn one into the other, with
  everything written so far. See
  [Switching between a reply and a quote](composer-findings.md#switching-between-a-reply-and-a-quote).
- `polls` [off]: poll editor and tags, kept in its own draft slot separate from the note
  draft so switching between Note and Poll never mixes them.
- `longform` [off]: articles (kind 30023) with Write and Preview. The title field uses a
  boxed display input (`22px` desktop / `20px` mobile, `1px` border, `10px` radius, `10px 14px`
  padding, focus ring) so the outline reads clearly instead of crowding a bottom rule. The
  cover image uses the same media upload port as notes (`uploadMedia`): a clickable and
  drag-and-drop dropzone with plain instructions (no internal placeholder copy), animated
  upload stripes while sending, a one-line "Or paste an image URL" disclosure fallback, and a
  full-width `1.91:1` cover preview with `Cover image` badge, Replace, and Remove controls
  (dropping onto the preview replaces it). A picture pasted, dropped or picked via the toolbar
  goes into the body as GitHub does: an `![Uploading name…]()` line while it uploads, replaced
  by `![](url)` when it lands, in a paragraph of its own (blank lines around it), and taken
  out again if the upload fails. Every picture's alt text can be set from the Preview.
  Publishing always goes through a review of the whole piece (the button says Review), with
  Publish or Back to editor and no timer; `sendDelay` does not apply.
- `recipes` [off]: the Zap Cooking recipe form and its markdown sections and tags. Shares the
  same boxed display title input (`22px` desktop / `20px` mobile, `1px` border, `10px` radius)
  as `longform`, and takes up to ten photos through the same `uploadMedia` port: click, drop
  (several at once) or a pasted URL, with upload stripes while sending. The first photo is the
  cover, marked as such, and any other can be made the cover. Each photo has its own alt text
  and remove, and the picker goes away at ten. How the photos are drawn is the app's: Zap
  Cooking web shows equal tiles with a `Cover` badge, a Cover button on the rest, and Memeify
  on each; Sidecar draws the cover large at `1.91:1` with Replace and Remove, and the rest in a
  strip under it. Photos are part of the recipe draft, and a recipe with none cannot be
  published.

**Before and after sending**
- `accountPicker` [off]: choose which of the user's accounts posts (note, reply, comment,
  full-page composer), failing closed on account mismatch and keeping the chosen account across
  a Note/Poll switch.
- `drafts` [on]: autosave locally; reopen exactly as written; a set-aside note when a quote
  interrupts; a separate draft slot for polls; the saved-drafts list, asking twice before
  deleting any draft (notes, polls, articles, recipes). New draft sets the note on screen aside
  and opens an empty one; a fresh start sets the old note aside rather than deleting it; nothing
  is deleted to make room, and where there is a limit the list shows how full it is and New
  draft stops at it. A compose button or a prefilled share pressed while another surface holds
  the note has that surface set it aside and open the new one. Closing a composer that holds a
  draft says "Draft saved". Local drafts and relay drafts are listed under their own headings;
  a local draft's relay mark says when it has changed since it was saved there; a posted
  draft's relay copy is blanked, and one whose blank failed is kept out of the list and blanked
  again on the next read. A draft keeps one `d` for its whole life, including through an
  autosave. Saved drafts holds 50 set aside. A draft deleted in another app (a blank, an
  encrypted empty draft, or a NIP-09 kind 5) is removed here unless edited since. Every draft on
  the relays is read: each relay on its own, paged, without `#k`.
- `relayDrafts` [off]: NIP-37 drafts on the user's private relays, explicit, never automatic.
- `moreOptions` [off]: an iOS-aligned `•••` overflow menu, the last of the compose toolbar's
  buttons (rendering as a grabber-handle bottom sheet with dim backdrop on narrow viewports
  `<= 640px`, and an anchored popover above `•••` on desktop). Keeps primary creation tools
  uncluttered on the left (`Media`, `GIF`, `Emoji`, `Relays`) while housing secondary publish
  options inside one sheet: **Mark as sensitive**
  (`nsfw`, NIP-36), **Proof of work** (toggle + inline difficulty pills, automatically
  disabled when a schedule time is set), and **Schedule post** (chevron drilling into a date/time
  picker with quick presets). The send countdown is not in it: see `sendDelay`. Active options
  light a dot on `•••` and render removable status chips at the end of the toolbar's own row.
  The row does not grow to hold them: chips that don't fit drop their label and keep an icon and
  `×`, then the icon alone, with the label kept as the accessible name. An icon on its own opens
  its setting, where it can be turned off. Only a very narrow screen (about 320px) with two or
  more chips wraps.
- `nsfw` [off]: marks a note or poll as sensitive, appending the NIP-36 `['content-warning', '']`
  tag to the signed event and resetting after publish or clear.
- `schedule` [off]: schedules a note or poll for future publication when the host supplies a
  scheduler service (changing the primary CTA to `Schedule`, skipping `sendDelay`, disabling
  `pow` while a schedule time is active, and supporting dry-run mode). Skipping the countdown is
  for that post only: clearing the time brings it back, and the saved setting never
  changes. Remains hidden inside `moreOptions` on hosts that have not built scheduled posting yet (such as Sidecar today).
- `pow` [off]: proof of work, cancellable (automatically disabled while `schedule` is active).
- `sendDelay` [on]: the review countdown before an irreversible publish. Optional, but
  recommended: a published kind 1 note is effectively permanent, since a delete request (NIP-09)
  only asks relays and clients to drop it and copies may already be out, so the countdown is the
  one chance to read it and cancel. It applies to notes: staged pictures upload before the
  countdown starts so the review shows the links it will carry, and articles and recipes always
  review without one.
  Its control is a button of its own just left of Post, not a row in `•••`: a clock and the
  seconds ("10s") when pressing Post will start a wait, the clock alone when the countdown is
  off, so there is always a way to turn it on. Without it the first sign of a countdown is that
  Post didn't send. Pressing it opens only this setting (toggle + duration pills), anchored to
  the button. It is quiet text, not one of the accent chips, and lights no dot on `•••`: chips
  are choices for this one post, while this is a saved setting. It is hidden when a schedule time
  is set (and returns, with the setting as it was, when the time is cleared) and on articles and
  recipes, which never wait. In a reply it shows and sets whether
  replies wait. In `bar` style Cancel takes its place while the countdown runs.
- `countdownStyle` [`ring`] (needs `sendDelay`): how the countdown is drawn. Two styles, the same
  behavior. `ring` (Sidecar on the desktop) replaces the composer with a review of the note, its
  seconds, Cancel and Post now: the seconds sit in a ring in the narrow side panel, and lead a
  line that runs down in the full-size composer. `bar` (the Zap Cooking monocomposer and Sidecar on iOS) turns the Post button into
  a wide bar that fills left to right as the seconds run ("Post now (Ns)"; pressing it skips the
  wait) with a round red Cancel button (an X in a circle) beside it. In `bar` style, the label
  must stay legible on both the unfilled track and the filled portion in light and dark themes
  (for example, a dual-layer `clip-path` label switching between theme foreground over the
  unfilled track and `--color-on-action` over the filled edge). In either style the countdown's
  on/off and length are the account's one setting, nothing is signed until the count runs out,
  and a canceled post never reaches the signer.
- `duplicateGuard` [on]: the same note twice in a row is caught.
- `relayReport` [on]: which relays took the note, which refused, and why, in words, plus "Check
  my note" to ask each relay directly whether it serves the published event back.
- `clientTag` [option]: the app's own `client` tag, off when the user says so.

## Conformance

editor-matrix grows in three ways to cover this:

1. **Cases name the features they need** (`features: ['attachOffer']`), as they name driver
   capabilities today; an adapter lists the features its build turns on, and the rest skip.
2. **`read()` returns the draft, not only the text**: `{ text, media: [...], quote, offers,
   tags }`, so a case can say "pasting this URL offers an attachment", "dragging the second
   picture first reorders the strip", "copying a URL from the drawer puts exactly it on the
   clipboard".
3. **A publish check**: for a sample of cases, the signed event's content and tags, compared
   with what the draft showed.

The model layer gets its own unit tests in the component's repository; the cases test the
whole thing through real input.

## Getting there from Sidecar

In place first, then out:

1. Draw the service boundary inside Sidecar: `installComposer(deps)` already takes most of
   the services above (`NT`, `call`, profile lookups, relay pool, upload notices); make it
   the only way the composer reaches the extension.
2. Turn each feature into an option read from one config, with Sidecar passing everything on.
   Sidecar keeps working and its tests keep passing at every step.
3. Lift the model and the editor into the component's own repository; Sidecar depends on it.
4. Wrap it for the web as a custom element (`<nostr-composer>`) with an ESM API, so a Svelte
   app (zap.cooking) or anything else mounts it without a framework adapter.
5. Mobile: native editors against the model's contract, checked by the same cases.
