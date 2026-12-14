# Composer findings the cases cannot run

What the composers got wrong that a case in `cases.js` cannot check: where the caret is drawn
rather than what the text is, and what a reply publishes rather than how it is typed. Each
finding says what went wrong, the rule that prevents it, and how to check it by hand or in
an app's own tests. A finding that a case can check is a case instead, and is listed here only
to say so.

✅ done · ❌ has the bug · ? not yet checked · — does not apply.

| Finding | Sidecar | Web | iOS | Android |
|---|---|---|---|---|
| [The caret goes back to the first line when everything is deleted](#the-caret-after-deleting-everything) | ✅ | ? | — native placeholder | — native placeholder |
| [Pasted HTML paragraphs keep their blank line](#pasted-html-paragraphs) (case `rich-html-only-paragraphs`) | ✅ | ? | ? | ? |
| [A contenteditable serializer reads only visible lines](#reading-only-visible-lines) (cases `shift-enter-then-enter`, `paste-trailing-newline-*`) | ✅ | ? | — native text view | — native text view |
| [Forward Delete above a mention pill joins the lines and keeps the pill](#forward-delete-above-a-mention-pill) | ✅ | ? | — native text view | — native text view |
| [Cutting a pasted media URL drops its empty line](#cutting-a-pasted-media-url) | ✅ | ? | ? | ? |
| [A failed link preview keeps the space after the link](#a-failed-link-preview-keeps-whitespace) | ✅ | ? | ? | ? |
| [A comment names its root's kind](#a-comments-root-kind) | ✅ | ? | ? | ? |
| [A reply to anything but a note is a comment](#replies-to-articles-and-recipes) (lab `reply-article`) | ✅ | ? | ? | ? |
| [A hashtag is a t tag](#hashtags) (lab `note-hashtag`) | ✅ | ? | ? | ? |
| [A picture's imeta from what the server answered](#a-pictures-imeta) (lab `note-image`, advice) | ✅ | ? | ? | ? |
| [Reply tags carry relay hints and author pubkeys](#reply-tags-carry-relay-hints-and-author-pubkeys) (lab `reply-note`, `reply-nested`, advice) | ✅ | ? | ? | ? |
| [A relay draft is decrypted once per version](#a-relay-draft-is-decrypted-once) | ❌ every live draft, every read | ✅ | ? | ? |
| [Each file uploading holds its place in the strip](#uploads-hold-their-place) | ◐ pictures in place; videos on the add button | ✅ | ? | ? |
| [Note pictures wait for the post](#note-pictures-wait-for-the-post) | ✅ | ✅ | ? | ? |
| [Memeify edits staged images before upload](#memeify-edits-staged-images-before-upload) ([spec](memeify-spec.md)) | ◐ staged local only (remote URLs planned) | ✅ | ? | ? |
| [The client tag names a handler](#the-client-tag-names-a-handler) | — no handler published | ✅ | ? | ? |
| [A note and a poll are separate drafts](#a-note-and-a-poll-are-separate-drafts) | ✅ | ✅ | ? | ? |
| [A scheduled note is signed for its time](#scheduling) (unplanned for Sidecar) | — not planned | ✅ | ? | ? |

## The caret after deleting everything

Type something, delete it all, and the caret must be back on the first line, on the
placeholder's first letter, as in an editor never typed in. In a `contenteditable` it went a
line lower.

**Why.** Deleting everything leaves the `<br>` a browser keeps to hold the emptied line open.
An editor that keeps it (removing it by hand cuts the browser's undo history, so Select All,
Delete, Undo brings nothing back in Firefox) still counts as empty and shows its placeholder.
A placeholder drawn in the flow (`::before { display: block }`) takes the first line itself
and pushes the `<br>`'s line, and the caret on it, below.

**The rule.** The placeholder lies over the first line and takes no room: out of the flow
(`position: absolute`, no `top`, so it stays where it was drawn), with the editor's own
inline padding so it wraps and aligns as the text will.

**Check.** Type a word, delete it, look at the caret. Sidecar's test measures it:
`test/placeholder-caret.browser.test.js`.

## Pasted HTML paragraphs

Two paragraphs pasted from an app that puts only HTML on the clipboard must keep the blank
line between them: `<p>one</p><p>two</p>` is `one\n\ntwo`, as the browser's own plain text of
it reads. A line break inside a paragraph stays one line break. The cases
`rich-html-only-paragraphs` and `rich-html-only-line-break` run it. A bare editor fails the
first too, so this is browser behavior an app has to handle; Sidecar handles it now.

## Reading only visible lines

A `contenteditable` DOM often holds nodes that draw nothing on screen or end a line in more
than one way. Serializing them naively adds a blank line that was never visible in Write and
first shows up in Preview or the published note.

**The rules.**

- **Empty blocks are not lines.** A `<div>` or `<p>` with no non-ZWSP text, no `<br>`, and no
  pill has zero height on screen and must not emit a newline.
- **A text node ending in `\n` already ended the line.** Firefox's `execCommand('insertText')`
  can leave a literal `\n` at the end of a text node right before a `<div>`. Treat
  `s.endsWith('\n')` as the start of a new line so the following block does not emit a second
  break.
- **Line-holding `<br>` walks through inline wrappers.** When deciding whether a `<br>` only
  holds its line open, ignore empty inline/text siblings (zero-width spaces, empty `<span>`s)
  and walk up through inline wrappers to the enclosing block (`<div>`, `<p>`, or the editor
  root), so `<div>Hello<br><span></span></div><div>World</div>` and `one<span><br></span>two`
  serialize to the breaks drawn on screen.

**Check.** The cases `shift-enter-then-enter`, `paste-trailing-newline-then-type`,
`paste-trailing-newline-then-enter`, and `paste-trailing-newline-before-line` cover the
keyboard and clipboard paths; a bare `contenteditable` fails them in Chrome (and two of them
in Firefox). Sidecar's `test/composer-line-breaks.browser.test.js` also tests the DOM shapes
directly.

**Where it stands.** Sidecar handles all three in `serializeEditor` (`composer-core.js`,
`fix/paste-link-newline`).

## Forward Delete above a mention pill

When a line starts with a non-editable mention pill (`@derekross word`) and the caret sits on
the line above it (either at the end of text or on an empty line), pressing `Delete` (forward
delete, or `Ctrl+D` on macOS) must pull the pill line up right after the caret
(`above‸@derekross word`). Instead, browsers swallowed the mention pill along with the line
break, leaving only the next word (`above‸ word`).

**Why.** Browsers encode line breaks in `contenteditable` in several ways — `<br>`, a literal
`\n` inside a text node (from `Shift+Enter` or pasted text), sibling `<div>`/`<p>` blocks, or
a mix of bare inline nodes and blocks — and Chrome can also wrap zero-width anchors in
`<span style="background-color: rgba(0, 0, 0, 0);">\u200B</span>` after a block merge.
Without a plain zero-width-space (`\u200B`) text anchor immediately before a pill after `<br>`,
`\n`, or a block boundary, both Chrome and Firefox extend forward `Delete` across the break
into the `contenteditable="false"` pill. Even *with* an anchor, Firefox eats the pill when
joining a bare line with a `<div>` block (or a `<div>` block with a bare pill), and Chrome
swallows a pill across a literal `\n` unless only the single `\n` character is deleted. In
addition, mention autocomplete must not strip `\n` when trimming whitespace before an inserted
pill, or `Shift+Enter` followed by `@mention` collapses onto the previous line.

**The rule.**

- **Anchor pills at every line start.** Keep a plain `\u200B` text node directly before any
  mention pill at the start of the editor, after `<br>`, after a block element (`<div>`/`<p>`),
  or after a text node ending in `\n`, ignoring empty inline/style-span wrappers. Never let
  `\u200B` reach serialized or saved text.
- **Delete only the line break across `<br>` or `\n`.** On forward `Delete` (and `Ctrl+D`) at
  the end of a line directly before a pill-starting line — and symmetrically on `Backspace` at
  the start of a pill line — ensure a plain `\u200B` anchor sits before the pill, then delete
  only the `<br>` or the single `\n` character via `execCommand('delete')` so native undo
  stays intact.
- **Normalize mixed block joins before native merge.** When one side is a block (`<div>`/`<p>`)
  and the other is bare text/pill (or a bare `<br>` sits above `<div>pill</div>`), wrap the
  bare side into a sibling `<div>` with a plain `\u200B` text anchor before the pill, restore
  the caret, and let native `Delete`/`Backspace` merge the two blocks cleanly in both Chrome
  and Firefox.
- **Preserve `\n` in autocomplete.** Trim only horizontal whitespace (`/[ \t\u00a0]+$/`) before
  inserting a mention pill so `Shift+Enter` + `@name` stays on the new line.

**Check.** Put the caret on the line above `@derekross word` (both at the end of a text line
and on a blank line, across `<br>`, `Shift+Enter` / literal `\n`, `<div>` blocks, and mixed
bare/block encodings) and press `Delete`: `@derekross word` moves up directly after the caret
with the pill intact, and `Backspace` right in front of `@derekross` does the same. Sidecar's
`test/mention-pill-line-start.browser.test.js` tests all of these shapes in both Chrome and
Firefox (alongside `test/mention-pill-editing.browser.test.js`).

**Where it stands.** Sidecar handles all of these in `composer-core.js` (`anchorPills`,
`pillAhead`, `pillBehind`, `normalizeBlockJoinBeforePill`, `selectAcItem`, and the
`Delete`/`Backspace` `keydown` handler).

## Cutting a pasted media URL

When a composer offers to turn a pasted image or video URL into an attachment (`attachOffer`),
cutting only the URL characters out of its text node leaves the line wrapper behind: an empty
`<div></div>` (zero height in Write, serialized as a blank line in Preview) or a leftover
`<br>` in a `<br>`-hydrated draft.

**The rule.** When the removed URL stood alone on its line (no other real text or pills between
surrounding `<br>`s or block boundaries), remove the empty slot, one surrounding `<br>`
(keeping a lone `<br>` inside a non-editor `<div>`/`<p>` so a blank line above the URL stays
intact), and any now-empty enclosing `<div>`/`<p>` blocks inside the editor. If the URL
shared its line with other words, remove only the URL text and leave the line.

**Check.** Type `first`, press Enter, paste an image URL, press Enter, type `third`, then
click "Attach this image": Write, Preview, and the published note must hold `first\nthird`,
not `first\n\nthird`. Check the URL on the last line and inside a restored draft too.
Sidecar's `test/composer-line-breaks.browser.test.js` runs it in Chrome and Firefox.

**Where it stands.** Sidecar cleans up the empty block and `<br>` in `removeUrlFromEditor`
(`composer-core.js`, `fix/paste-link-newline`).

## A failed link preview keeps whitespace

In a `white-space: pre-wrap` preview, inserting a block link-card placeholder after a URL
trims the leading whitespace that follows the link so the card does not get a double gap. If
the metadata lookup returns nothing and the placeholder is simply removed, that trimmed space
or line break disappears (`https://example.comnext`).

**The rule.** Save the leading whitespace trimmed after a block link-card placeholder (clearing
it if another block follows immediately), and restore it as a text node when the lookup misses
and the placeholder is removed with a following sibling.

**Check.** Preview `https://example.com\nnext` and `https://example.com next` with link
cards on and a missing OG response: the line break or space before `next` must remain.
Sidecar's `test/composer-line-breaks.browser.test.js` runs it.

**Where it stands.** Sidecar tracks `_trimmedLead` in `renderNotePreview` and restores it in
`renderLinkCard` (`composer-core.js`, `fix/paste-link-newline`).

## A comment's root kind

A NIP-22 comment's `K` tag is the kind of its root: `30023` for a comment on an article,
`30023` for a recipe, and only `1` when the root is a note. Sidecar's forced kind 1111 reply
wrote `K` = `1` whatever it answered, so a comment on an article was filed under notes. A
comment on an addressable event (an article, a recipe) should also carry its address: `A`
for the root and `a` for the parent, beside `E` and `e`, which Sidecar adds.

## Replies to articles and recipes

A reply to a kind 1 note is a kind 1 note (NIP-10). A reply to anything else, an article or a
recipe included, is a kind 1111 comment (NIP-22). Sidecar answers only a comment with a
comment and everything else with a kind 1 note, so its reply to a recipe was a note that Zap
Cooking's comments did not show; it now comments, with `A`, `E`, `K` and `P` for the root and
`a`, `e`, `k` and `p` for the parent. The comment form for each kind of root, and what each
app shows under a recipe, should agree.

## Hashtags

`#EditorLab` in a note publishes a `t` tag, lowercase: `["t", "editorlab"]` (NIP-24). Clients
and relays find posts by hashtag through `#t` filters, so a hashtag with no tag is a word
nobody's search finds. Sidecar wrote the hashtag in the text and no tag; it now tags each
once, lowercase, and not a `#` inside a link or code or before a bare number. The lab's
`note-hashtag` runs it.

## A picture's imeta

A Blossom server answers an upload with the file's URL, type and hash, and NIP-92 lets a note
carry them in an `imeta` tag (`url`, `m`, `x`, `dim`), so a reader can size the picture and
check it before fetching. Allowed, not required: the lab reports it as advice.

**Where it stands.** Sidecar now writes an `imeta` tag (`url`, `m`, `x`, `dim`, plus `alt`
when described) for every picture it uploads, while a pasted bare link with nothing known about
it still tags nothing (`imetaTagsForMedia` in `composer-core.js`, `test/video-imeta.test.js`,
and lab `note-image`).

## Reply tags carry relay hints and author pubkeys

NIP-10 `e` tags (`["e", id, relay, marker, pubkey]`) and NIP-22 `E`/`e` tags carry a relay
hint and the referenced event's author pubkey so readers can find the thread without guessing
across relays.

**The rule.** Include a valid `wss://` write-relay hint (never a private address) and the
author's pubkey on root and parent `e`/`E` tags. A nested reply keeps the root's relay hint
and author pubkey from the parent event rather than dropping them.

**Where it stands.** Sidecar adds relay hints and author pubkeys on NIP-10 replies and NIP-22
comments (`replyTags` and `replyHintAuthors` in `composer-core.js`, `test/reply-tags.test.js`,
and lab `reply-note` / `reply-nested` / `reply-comment` / `reply-article`).

## A relay draft is decrypted once

Every NIP-37 draft is encrypted to the author, so opening one is a signer request: a
prompt in a remote signer (Amber, Primal) and a popup in some extensions. A composer that
decrypts every draft it reads asks the signer once per draft each time the list is read, for
drafts it already holds. On Zap Cooking this was reported as the signer asking for the same
thing over and over.

**The rule.** Remember, per account, each draft version (its `d` and `created_at`) already
opened, and do not ask the signer for it again. Nor for a version this device pushed itself,
nor for one whose `d` was deleted here, nor when the local copy has unpushed edits that will
replace it anyway. A version the signer refused or timed out on is asked again after a day,
not on the next read. Pushes are gated the same way: a draft whose content has not changed
since it was last sent is not sent again.

**Where it stands.** Sidecar's relay draft list (`list()` in `composer-core.js`) decrypts
every live wrap each time it runs; it runs only when asked, which keeps the count down, but
every Check is one request per draft. Zap Cooking's composer keeps a seen-versions map
(`src/lib/composerDrafts.ts`, `needsDecrypt`) and tests the count: a second open decrypts
nothing, a newer version is opened once, a pushed draft is never decrypted back.

## Uploads hold their place

While a file uploads, the strip shows a cell for it where the picture will land, striped as
the add button is, one per file. Without one, nothing on screen says which files are on the
way or where they will go, and the strip jumps as each one arrives. A failed upload takes its
cell away and says why.

**Where it stands.** Sidecar now stages note pictures in the strip immediately so each one
already holds its cell; while Post or "Upload media now" uploads it, that thumbnail carries the
moving stripes and its row (and the folded attachments line) reads "Uploading…". Videos still
upload on add and stripe the add button (`is-uploading`). Zap Cooking's composer adds a
placeholder cell per file as well (`uploadingCell` in `src/lib/sidecar/mount.ts`), and Post
waits until every upload is done.

## Note pictures wait for the post

Uploading a picture the moment it is chosen or pasted puts files on Blossom for drafts that are
abandoned, edited away, or written under the wrong account before switching.

**The rule.** Prepare a note's picture when it is added (type and size checks, HEIC refused,
private metadata stripped, pictures over 2048 px on their longest edge redrawn at 2048 when
smaller, large PNGs re-encoded) and keep it in browser storage until the draft leaves the
browser: Post (before the review countdown starts, as the account posting then, so the review
shows the links it will carry) or Save to relays (another device cannot read local storage).
Allow uploading one picture early from its row ("Upload media now") so its link can be copied
before Post, sharing the same upload path so tapping twice or pressing Post never sends the
file twice. Each upload fills its slot in place in strip order; a partial failure keeps the
slots that went up so retrying sends only the rest. A slot whose stored file is gone is drawn
as missing and stops Post: a note never goes out without a picture its author attached.
Removing a thumbnail or discarding the draft deletes the stored file.

**Check.** Add a picture to a note: nothing hits Blossom. Switch accounts or discard: still
nothing uploaded. Press Post: it uploads as the posting account before the review countdown
starts, and the note publishes with its URL and `imeta` tag. Sidecar's
`test/staged-uploads.browser.test.js` and `test/staged-media.test.js` run it.

**Where it stands.** Sidecar stages note pictures in IndexedDB (`sidecar-staged-media`,
shared by the panel and the full-size composer; `stageMedia`, `finalizeMedia`,
`uploadStagedNow` in `composer-core.js`). Videos and media outside notes (articles, recipes,
profile pictures and banners) still upload when added.

## Memeify edits staged images before upload

Adding meme text, cropping, rotating, or resizing and compressing a picture works best while the picture is still staged
locally in browser storage — before it hits Blossom and gets an immutable hash and URL.

**The rules.**

- **Staged local images and remote image URLs (lazy rehost).** Show the editor entry point on
  staged local JPEG, PNG, WebP, and GIF slots (`localId && !url && !isVideo && !quote`) **and**
  on non-video, non-quote remote `http(s)` image URL slots (pasted URLs, already-uploaded
  URLs, and GIF-picker URLs). Never show it on videos or quote blocks. For remote URLs, fetch
  bytes on click (direct CORS first, falling back to an SSRF-guarded same-origin proxy on the
  web or private-host-checked extension fetch in Sidecar, validated by magic bytes and capped
  at 25 MB). Leave the original URL untouched on Cancel; only stage into IndexedDB (preserving
  `alt` and recording `sourceUrl`) when edits are applied so the edited meme rehosts to the
  author's media server on upload/post, and revert to `sourceUrl` on Reset.
- **Non-destructive until publish.** Keep `originalBlob` and structured state (`rotate`,
  `crop`, `output`, up to 5 `boxes`) beside the rendered `blob` in IndexedDB. Reopening always edits the
  untouched original so text never double-bakes and GIFs never compound quantization loss.
- **Guardrails enforced upfront.** Refuse images smaller than 200 × 200 px; pre-fit a valid
  centered 3:1 or 1:3 crop when an image exceeds 3:1; grey out and disable any fixed-ratio crop
  preset that cannot fit at `>= 200 px` on both sides (and disable the `…` extra-presets
  toggle if none of its presets fit).
- **Animated local GIFs stay animated.** Decode and re-encode GIF89a frames client-side (capped
  at 640 px and 200 frames), baking crop, rotation, and caption boxes onto every frame.
- **17 bundled local fonts and white-background visibility.** Zero external font requests;
  new boxes inherit font, ink, size, alignment, and caps from the previous box (`w` resizable
  in `[0.2, 0.96]`); inactive `.meme-box` dashed frames carry a subtle dark drop-shadow so they
  stay visible over white-background images.
- **Composable resize & compression (`Size` tab).** Users can downscale dimensions (presets
  or linked `W × H` stored as aspect-invariant `maxEdge`), pick output format (`Auto`, `WebP`,
  `JPEG` with white matte for alpha, `PNG`) and quality (`30%–95%`) — or GIF palette size
  (`256`/`128`/`64`) and `Half FPS` — alongside Text and Crop & rotate, with a live debounced
  before/after byte estimate and `1×–8×` zoom/pan detail inspection of the actual encoded
  output (floating zoom controls, wheel, double-click, drag-to-pan, and keyboard shortcuts).
  Captions render at final output resolution.
- **Watermark-free export.** Memeify never stamps a domain or brand watermark onto user
  uploads (captioned or not), avoiding both intrusive branding and brand-safety risk on
  decentralized relays.

- **Accidental backdrop clicks never lose unapplied work.** Clicking outside the modal closes
  only when nothing changed since open (and the pointer did not start inside the card). When
  unapplied text, box style/position, crop, rotation, or size/compression edits exist, clicking the backdrop
  keeps the modal and editing state intact and shows a polite inline hint pointing to `Apply`
  or `Cancel`; explicit `Cancel`, `×`, and `Escape` still close immediately.

Full contract, constants, state schema, and font list: [docs/memeify-spec.md](memeify-spec.md).

**Check.** Stage a local photo, open Memeify, add a caption and crop, apply, reopen (still edits
clean original), reset (restores original), then edit again and post: Blossom receives the
rendered blob with updated `imeta` dimensions. Repeat with a small image (confirm unusable crop
presets are disabled), a `Size` resize + WebP/JPEG compression combined with caption and rotation (confirm live byte
savings, zoom/pan detail inspection of the encoded preview, crisp text at output dimensions, and watermark-free corners), and a local animated GIF
(confirm output remains animated `image/gif`, including downscale + 64 colors + Half FPS). Sidecar's
`test/memeify.test.js` and `test/memeify.browser.test.js` run it.

**Where it stands.** Sidecar ships staged-local Memeify in `memeify.js`, wired into
`composer-core.js`, `compose.js`, and `sidepanel.js` (remote image URL lazy rehosting is
tracked in `docs/handoff-2026-12-13-memeify-remote-urls.md`). Zap Cooking's web monocomposer
ships both staged-local Memeify and remote image URL lazy rehosting (via `/api/media-proxy` +
`src/lib/sidecar/remoteImage.ts`). WordsWithZaps does not ship it yet.

## Lightning invoices preview as interactive cards

Pasting a BOLT11 invoice (`lnbc…`, `lntb…`, `lnbcrt…`, with optional `lightning:` or `nostr:`
prefix) into a note should preview as the same interactive invoice card readers will see —
amount, memo, expiry state, Copy, Pay pill, and inline QR — rather than a 250-character wall of
bech32 text.

**The rules.**

- **URLs and code take precedence.** Append the BOLT11 token after URLs, fenced code, and
  inline backticks so invoices inside code blocks or URLs stay code or URLs, and existing
  capture-group indices stay intact.
- **Validate before rendering; never drop content.** Verify the BIP-173 bech32 checksum and
  structure (`7` timestamp words + `104` signature words + `6` checksum words). Invalid or
  truncated matches fall back to raw inline text (`.ln-invalid`).
- **Exact Zap Cooking card anatomy.** Header with filled bolt + "Lightning Invoice" + optional
  "Expired" / "Paid ✓" badge; bold sat amount (or "Any amount", dimmed when expired); optional
  decoded description; Copy (bare invoice without prefix), Pay pill (vivid but inert in
  composer preview so you cannot pay your own draft; muted "Expired" when expired; live
  Pay → Paying… → ✓ Paid when a pay callback is wired), and lazy uppercase `192 × 192` inline
  QR toggle.
- **Block spacing and context-strip budget.** Valid cards trim surrounding newlines via
  `pushBlock` (and reset `white-space: normal` inside `pre-wrap` previews). In truncated reply
  and quote strips (`maxLen`), valid cards render as fixed-size blocks rather than counting
  250+ bech32 chars against `maxLen`; invalid fallbacks count as normal text.

Full contract, regex, decoder details, and cross-app checklist:
[docs/lightning-invoice-spec.md](lightning-invoice-spec.md).

**Check.** Paste an active invoice (with `lightning:` prefix), an expired invoice, an
amountless invoice, a 1-char-corrupted invoice, and an invoice inside a code fence into Preview:
active and expired render cards, amountless shows "Any amount", corrupted shows raw inline text,
fenced stays code, Copy puts the bare invoice on the clipboard, QR toggles a real uppercase QR
with zero overflow at 320 px (dark, light, RTL). Sidecar's `test/lightning-invoice-preview.test.js`
and `test/lightning-invoice-preview.browser.test.js` run it.

**Where it stands.** Zap Cooking web ships the canonical `LightningInvoiceCard.svelte` via
`NoteContent.svelte` (used in both feed and composer previews). Sidecar ships the matching
pure-JS implementation (`decodeBolt11`, `bolt11Sats`, `lightningInvoiceEl`, `PREVIEW_RE` `m[5]`)
in `composer-core.js`, `styles.css`, `compose.html`, and `sidepanel.html`. WordsWithZaps can
port directly from [docs/lightning-invoice-spec.md](lightning-invoice-spec.md).

## The client tag names a handler

NIP-89's `client` tag can carry a kind 31990 handler's address and a relay hint after the
name: `["client", "Zap Cooking", "31990:<pubkey>:zap-cooking"]`. A client that reads it can
show the app's name and picture and link to it, rather than a bare word.

**Where it stands.** Sidecar writes `["client", "Sidecar"]` on purpose: it publishes no
handler, and an address that points nowhere is dead bytes on every note. To match, Sidecar
would publish its own 31990 first, then add the address in one place (`CLIENT_TAG` in
`sidepanel.js` and the copies in `compose.js`, `longform.js`, `thread.js`,
`highlight-event.js` and `composer-core.js`'s `draftToEvent`). Zap Cooking's composer, notes,
polls and relay drafts carry the full form.

## A note and a poll are separate drafts

A composer with a Note tab and a Poll tab keeps a draft for each. What is written on one tab
stays there: switching tabs saves the draft being left and brings back the other tab's own
draft, or a blank one. Neither one's text, attachments or options show up on the other.

**Why.** With one draft shared by both tabs, a note written on Notes became the poll's
question on Polls, and options filled in on Polls rode along unseen on Notes. The draft
saved and listed as a poll or a note depending on whether its options happened to be
filled. A blank poll had to be dropped by hand on the way back to Notes, and a filled one
hid the Media button there, since a poll cannot carry attachments. Two things being written
were one draft, and either could overwrite the other.

**The rule.** One draft per kind being written, each with its own id. The tab a draft
belongs to is its kind: a note opens on Notes, a poll on Polls. Opening a draft from the
list switches to its tab without touching the other tab's draft. Opening the composer on a
tab restores that tab's most recent draft, never one of the other kind. New on the Poll tab
starts a new poll. A Poll tab has no "Remove poll": the poll is the draft, not
something attached to one, and leaving the tab is how a person stops writing it. A remove
button there could only empty the tab, or turn the draft back into a note on the wrong
tab.

**Check.** Write a note, switch to Poll and write a question with two options, switch back
and forth: each tab shows only its own. The drafts list shows a note and a poll. Close and
reopen on Note: the note, with no poll. Open the poll from the list: it opens on Poll, and
the note is still on Note.

**Where it stands.** Sidecar's full-size composer keeps the poll in a draft slot of its own
beside the note's (`pollSlotKey` in `composer-core.js`, `pollSlot` and `slotFor` in
`compose.js`), and its Poll and Note tabs move the editor between the two
(`SidecarComposePublish`'s `inPoll` and `openPoll`). Its poll editor has no Remove poll
(`buildPollEditor` with `removable: false`; the side panel, which no longer starts polls,
keeps the button). The address names the slot (`?poll`), so a reload stays on the poll. A
note saved with a poll in it before the split is moved to the poll slot when either composer
opens it (`movePollOutOfNote`), or set aside under Saved drafts when a poll is already in
progress there. The side panel's Saved drafts lists the poll and opens it on the Poll tab.
Sidecar's `test/poll-own-draft.browser.test.js` runs the check above. Zap Cooking's composer
keeps one draft per tab (`editorTab` and `swapEditorTo` in `src/lib/sidecar/mount.ts`) and
hides Remove poll.

## Scheduling

Not planned for Sidecar. It may come later, possibly as part of a paid version. Written
down here because Zap Cooking ships it, and the rules it settled on are what any composer
that adds it would need.

A note can be given a time to go out. The composer signs it then, for that time, and hands
it to a scheduler that publishes it when the time comes. Nothing is published at the moment
of signing.

**The rules.**

- **One route out.** A note leaves the composer by exactly one route: scheduled (a time is
  set), mined (proof of work is on), or published now. A scheduled note never reaches the
  miner or the publish queue, and a note whose time was cleared is an ordinary post.
- **A time beats proof of work.** Mining re-stamps `created_at` as it runs, which would undo
  the time, so a note with a time is never mined, whatever the proof-of-work setting says.
- **Signed for the time.** `created_at` is the publish time, not the moment of signing.
- **Bounds.** The picker offers nothing sooner than 5 minutes or later than 90 days. At the
  moment of submitting, the time only has to be 3 minutes off, so someone who picked "in 5
  minutes" and spent a minute finishing the sentence is not told to pick again.
- **A poll's run counts from the publish time.** A poll set to run a day closes a day after it
  goes out, not a day after it was written.
- **Rescheduling never doubles a post.** Editing a scheduled post keeps the original
  scheduled until the new time is taken, then replaces it. While rescheduling, Post now is
  refused ("posting it now would post it twice"), and if the replacement lands but the
  original cannot be removed, the person is told to cancel it.

**Check.** Schedule a note for 6 minutes out: nothing is published; at the time it appears,
with that `created_at`. Turn proof of work on and schedule: no nonce tag. Schedule a poll set
to run a day: its `endsAt` is a day after the publish time. Reschedule a scheduled post and
press Post now: refused, nothing published.

**Where it stands.** Sidecar has no scheduler, and none is planned. An extension cannot count on being awake
at the time, so it would need a scheduler service to hold signed events, as Zap Cooking's
`/api/schedule` does; and since the events are signed ahead, the service only holds
them, never keys. Zap Cooking's rules live in `src/lib/composerSchedule.ts`
(`composerSubmitRoute`, `pickerBounds`, `pollCloseForSchedule`, `ReschedulingTarget`), used by
its old note composer. Its new composer (`src/lib/sidecar/mount.ts`) does not schedule yet.
