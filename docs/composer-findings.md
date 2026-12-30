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
| [Post and the attachments stay in sight on a long note](#post-and-the-attachments-stay-in-sight) | ✅ in testing | ◐ Post stays in the dialog; the strip does not | ? | ? |
| [The attach offer stays in sight on a long note](#the-attach-offer-stays-in-sight) | ✅ in testing | ? | ? | ? |
| [Closing the composer says the draft was kept](#closing-says-the-draft-was-kept) | ✅ in testing | ? | ? | ? |
| [Several notes can be in progress, and none is deleted to make room](#several-notes-in-progress) | ✅ in testing | ✅ in testing: limit 50 with the meter | ? | ? |
| [Drafts here and drafts on relays read as two places, and a posted draft stays gone](#drafts-here-and-on-relays) | ✅ in testing | ◐ blanks queued and retried, a newer copy under the same d kept; labels and mark not checked | ? | ? |
| [A draft keeps one d for its whole life](#one-draft-one-d) | ✅ | ✅ | ✅ in testing; it minted a new d on every dismiss | ? |
| [A draft deleted in another app is gone here too](#deleted-in-another-app) | ❌ the local copy keeps its mark | ✅ in testing | — lists the relays fresh; ✅ in testing for its autosave | ? |
| [Every draft on the relays is read](#every-draft-on-the-relays-is-read) | ✅ | ✅ in testing | ◐ one page of 200, write relays only | ? |
| [The drafts list can be narrowed to one kind](#the-drafts-list-filters-by-kind) | ❌ articles and recipes apart, no filters | ✅ in testing | ? | ? |
| [A draft too old for relays stays where it is](#a-draft-too-old-for-relays) | — sends only when asked | ✅ in testing | ? | ? |
| [Where drafts are written and blanked](#where-drafts-are-written-and-blanked) (proposed) | ◐ blanks its own on the private list only | ◐ falls back to the write relays, then defaults | ❌ no private list | ? |
| [A reply can become a quote, and a quote a reply](#switching-between-a-reply-and-a-quote) | ✅ in testing | ❌ planned, kinds 1 and 1111 | ? | ? |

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
moving stripes and its row (and the folded attachments line) reads "Uploading…". The stripes
keep to the picture's lower third, so it can still be seen; Zap Cooking's cover all of it, and
are to match. A button's stripes cover the whole button, which has no picture to hide. Videos still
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

## Post and the attachments stay in sight

A composer whose page scrolls with the note (a full-page composer, or a dialog that grows
with its content) puts Post and the attachment strip below the fold once the note is taller
than the window. An image attached from a pasted URL then lands out of sight, with nothing on
screen to say it was added, and Post is a scroll away.

**The rule.** While the footer's own place is below the window, the footer floats at the
bottom of the window, lined up with the card, on one row: the attachments first as small
pictures, then the character count, then Post. The pictures are Post's height (44 px), so the
row is no taller than the footer it replaces; on rows of their own, a lone picture sat in a
band of empty space above a footer that was mostly gap. A picture that has just arrived says
so (a short scale-in, none under reduced motion). Tapping one scrolls to the full-size strip, where the alt text and edit
controls are; the small strip has no controls of its own and is hidden from assistive
technology, which has the full strip already. When the footer's place scrolls into view the
footer is back in it. The error line goes with the footer, so a Post pressed while it floats
says what went wrong where it was pressed, on a row of its own above the others. Settings that
sit in the footer (Sidecar's "Always use the full-size composer") stay behind: nobody reaches
for them mid-note.

**It is drawn like the card's bottom edge, in every theme.** Its top corners, its side and top
borders and its surface are the card's own, read from the card when it floats rather than
written per theme: a square-cornered theme gets a square bar, a white card a white one, and
the small pictures are never rounder than the card.

**Frosted, where it can be.** The card's surface is a translucent layer under the controls
(Sidecar uses 72%), and what scrolls beneath it is blurred, so the note reads as passing under
the bar rather than being cut off by it. Where blur is unsupported, or reduced transparency is
asked for, the surface is solid: see-through with nothing blurred would put the note's words
under Post. Each small picture has an explicit width as well as a basis, since Firefox sizes a
flex item by the image inside it, and a full-size picture wrapped Post onto a second row.

The place the footer leaves keeps its height, so the page does not change length, and the
decision reads that place's top edge, which floating does not move: no flicker at the edge.
The browser follows the caret only to the bottom of the window (scroll padding does not reach
it), which is where the floating footer is, so after each caret move the page is nudged up by
whatever of the line the footer covers. Notes only: a review, a mining run and the drafts list
have no footer to float.

**Check.** Type 30 lines: the footer floats with Post in view, and the line being written is
above it. Paste an image URL at the end and accept the offer: its small picture appears in
view, on the same row as the count and Post. Switch to a square-cornered theme: the bar's
corners are square. Scroll to the end: the footer is back in place under the full-size strip, and the page
is the same length. Tap the small picture: the full-size strip scrolls into view.

**Where it stands.** Sidecar's full-size composer (`placeDock`, `paintDockStrip`,
`keepCaretClear` and `DOCK_FROM_SHEET`, the card's styles it copies, in `compose.js`;
`.compose-dock` in `styles.css`) uses `position: fixed` and
a placeholder rather than `position: sticky`, because the page's overflow rules make the body
a scroll container that never scrolls, and sticky stops working inside one. A composer inside
a real scroll container (a dialog that scrolls) can use sticky instead. Sidecar's side panel
scrolls the editor inside itself, so its footer never leaves the screen.
`test/compose-dock.browser.test.js` runs the check. Sidecar frosts the floating bar (`.compose-dock.is-docked::before`, with `placeDock` copying
the card's background into `--dock-bg-color` and `--dock-bg-image`). Zap Cooking's dialog
already keeps Post on its bottom edge (`.mono-foot`, `position: sticky` under `.mono-in-modal`);
its attachment strip and the `/compose` page do not follow yet. Its docked footer is solid,
not frosted; its small pictures already have their width (`.mono-dock-tile`).

## The attach offer stays in sight

The offer to attach a pasted media URL sits above the editor. On a note taller than the
window, the editor's top, and the offer with it, has scrolled away by the time a URL is pasted
at the end, so the offer appears where nobody can see it.

**The rule.** While the editor is on screen and the offer's own place is above the window, the
offer pins to the top of the window, over the editor, at the editor's width. Its place keeps
its height, so the note does not move, and it goes back there when that place scrolls into
view. Accepting or dismissing it unpins it. A composer whose editor scrolls inside a fixed
frame, with the offer outside that frame, never pins it.

**Check.** Type 30 lines and paste an image URL at the end: the offer is in view, on top of
the editor, and accepting it attaches the picture and removes the URL. Scroll to the top: the
offer is in its own place and the editor has not moved.

**Where it stands.** Sidecar (`placeAttachOffer` and `watchAttachPin` in `composer-core.js`,
`.attach-slot` and `.attach-row.is-pinned` in `styles.css`) pins only the full-size
composer's large editor. `test/attach-offer-pinned.browser.test.js` runs the check in both
composers. The pin is `position: fixed`; inside a dialog with a `transform` or `filter`, fixed
is relative to the dialog, so a composer in one should use `position: sticky` within the
dialog's scroll container instead.

## Closing says the draft was kept

A composer that saves as you write and closes without asking leaves the person wondering
whether the note survived.

**The rule.** Closing a composer that holds a draft with something in it says "Draft saved",
once, where the person is looking next. An empty composer closes without a word. Posting
closes without it too: the receipt already said what happened. Closing a whole window does not
announce every tab in it.

**Check.** Type a word and close the composer: "Draft saved". Open it empty and close it:
nothing. Post and close: nothing.

**Where it stands.** Sidecar's side panel shows it when the full-size composer's tab is closed
(`onComposeTabClosed` in `sidepanel.js`, told about the tab by the page's `composeTabUp`
message), reading the draft from the store after the page's last save lands, and only for a
tab in the panel's own window. `test/compose-close-draft-toast.browser.test.js` runs the check.
Zap Cooking's composer closes in the page it was opened from, so the page can say it directly.

## Several notes in progress

One draft per account means one note at a time: there is nowhere to put a note on hold and
start another, and a button offering a fresh start can only throw the old note away.

**The rules.**

- **New draft** in the drafts list sets the note being written aside, in the list, and opens
  an empty one, saying where the old one went. A reply on screen keeps its own draft.
- **Opening a draft never writes over another.** The one on screen goes into the list in its
  place.
- **A new note started from somewhere else does the same.** A compose button, or a button
  that opens a note with words of its own (a "share this" that prefills the editor), while
  another surface already holds the note in progress: that surface sets its note aside and
  opens the new one, and says so. It used to bring that surface forward and say the draft
  was already open there, and a prefill was dropped. Only the surface holding the note can
  do it, since its next autosave writes back over anything done to the store from outside.
  A prefill over a note in progress with no editor open does it too: the old note goes
  aside and the prefill opens in a fresh one, rather than the editor opening on the old
  note without it.
- **A fresh start keeps the old note.** A "Start fresh" offered when a saved note is found
  sets that note aside; deleting it is the list's trash, asked twice.
- **Nothing is deleted to make room.** If there is a limit, New draft stops at it, and the list
  shows how near it is: a count and a bar ("Notes set aside: 42 of 50"), a warning from 80%
  ("Almost full. Delete notes you no longer need."), and at the limit the reason New draft is
  refused ("Saved drafts is full. Delete a note to start another."). What sets a note aside on
  its own (a quote tapped over a note in progress, a draft read back from relays) still does
  past the limit: refusing there would mean writing over the note.

**Check.** Write a note, press New draft: the editor is empty and the note is in the list.
Write another and open the first from the list: they swap, both kept. Fill the list to the
limit: the bar warns at 80% and New draft is refused at the limit, with the note still on
screen and nothing deleted. With the note open in a second surface (Sidecar's full-size tab),
press the compose button in the first: the second sets its note aside and shows an empty one.
Press a prefilled share: the second shows the prefill, and the old note is in the list.

**Where it stands.** Sidecar keeps notes set aside under `pubkey|n:time` beside the note slot
(`shelveNoteDraft`, `unshelveNoteDraft`, `startNewNote`, `shelfCount`, `buildShelfMeter`,
`SHELVED_NOTE_MAX` = 50 in `composer-core.js`); it used to keep the newest 20 and drop the
rest without a word. The panel tells the tab to start a note (`SIDECAR_COMPOSE_NEW`, with the
prefill as `text`; the tab's `newDraft`). Its replies still do that past 20 (`REPLY_DRAFT_MAX` in `sidepanel.js`).
`test/new-draft.browser.test.js` and `test/quote-replace.test.js` run the checks. Zap Cooking
gives every draft its own id (`newDraftId` in `src/lib/composerDrafts.ts`) with New note and
New poll in the list (`startNewDraft` in `src/lib/sidecar/mount.ts`). It holds the same 50
(`SAVED_DRAFTS_MAX`, `setAsideCount` and `canStartNewDraft` in `composerDrafts.ts`), and draws
Sidecar's own meter (`buildShelfMeter`) under the list's title. It keeps several polls as well
as notes, so a poll set aside counts toward the 50 too. Drafts read back from the relays are
never refused. `src/lib/composerDraftsCap.test.ts` runs the limit and the meter; that New note
refuses at the limit with the note still on screen is checked by hand.

## Drafts here and on relays

A composer that keeps drafts in the browser and can also save them to relays (NIP-37) has two
copies of some drafts, and three ways for them to mislead: the list does not say which place a
draft is in, a draft edited after it was saved shows the same mark as one that was not, and a
posted draft whose relay copy could not be blanked comes back from the relays as though it had
never gone out, one tap from posting it twice.

**The rules.**

- **Two places, two headings.** The drafts list names its local part ("In this browser") and
  its relay part ("On your relays"), so neither reads as every draft there is. A local draft
  with a copy on the relays carries a mark that says so.
- **The mark says when the copies differ.** Keep a short sum of the draft at the moment it is
  saved to relays; when the local draft's sum differs, the mark changes ("Changed since you
  saved it to your relays") until it is saved again. A draft saved before sums were kept reads
  as saved.
- **Posting or deleting a draft blanks its relay copy** (same `d`, newer, empty content, which
  is how NIP-37 marks one deleted), on the relays it was saved to, or on the wider set it was
  read from when another app wrote it.
- **A blank that does not land is not forgotten.** Write down the copy's `d` and time before
  the blank is tried (the page may close first: a tab that has just posted), strike it off
  when the blank lands, keep the copy out of the relay list while it waits, and try again
  whenever the list is read. A copy saved again under the same `d` after it went (another
  app, later) is a newer draft: shown, and struck off rather than blanked.

**Check.** Save a draft to relays, then edit it: the mark changes. Post it: the relays hold
an empty draft under its `d`. Post another with the relays unreachable, then reach them and
check the relay list: the posted draft is not in it, and its blank goes out.

**Where it stands.** Sidecar (`draftSum`, the mark in `buildSavedDraftList`, `forget`,
`markGone` and the retry in `list()` in `composer-core.js`; the record is one key in the
extension's local storage, `relayGoneStore`, handed in by each page) does all four.
`test/relay-drafts.test.js` runs the record and the retry against an in-memory relay, and
`test/relay-drafts.browser.test.js` posts a draft with a relay copy in the real extension and
finds the blank. Zap Cooking pushes a note draft when the composer closes rather than on a
tap, and already queues every blank (`COMPOSER_BLANKS_KEY` in `src/lib/composerDrafts.ts`,
kept across reloads) and never brings a queued `d` back (`mergeRemote`). A relay copy
saved under a queued `d` after the blank was queued is another app's newer draft: it is taken
in and the blank dropped (`blankCutoff`, and the test "does not blank a newer draft another app
saved under a queued blank d"). Whether its list labels the two places, and shows a draft
edited since its last push (`needsPush`), is not yet checked.

## One draft, one d

A NIP-37 draft is replaceable by its `d`: saving again under the same `d` replaces the copy on
the relays, and saving under a new one adds a second copy. A composer that loses track of which
`d` its note was saved as adds a copy every time it saves. Zap Cooking iOS did that: its
composer brought a closed note back from the device on the next open, without the `d` it was
saved as, and saved it again under a new one when it was closed. Every open and close added a
copy. Its own list hid them (it showed one per text), while Sidecar and Zap Cooking web listed
them all, and deleting the visible one left the rest.

**The rules.**

- **The `d` is the draft's for its whole life.** It is chosen when the draft first has
  something in it, never on open and never for an empty draft. Editing, switching away,
  restoring and every save reuse it, and a draft read from the relays keeps the `d` it came
  with.
- **Whatever brings a draft back brings its `d`.** A copy kept on the device so the composer can
  restore it (an autosave) holds the `d` it was saved as, and saving it again goes under that
  `d`.
- **Copies already on the relays go together.** A list may show identical copies once: same
  inner kind, same text once trimmed, and the same attachments and reply or quote target
  (`imeta`, `e`, `q` and `a` tags). Text alone isn't enough, since two empty-caption picture
  drafts with different pictures are different drafts. Deleting or posting the one shown then
  blanks every copy.

**Check.** Write a note, close the composer, open it and close it again three times, then read
the relays: one wrap under one `d`. With three identical copies already on the relays (from an
older build), the list shows one; deleting it leaves none.

**Where it stands.** Sidecar's note slot keeps its relay pointer (`relay.d`) and saves under it.
Zap Cooking web keys its store by the `d` (`writeDraft` in `src/lib/composerDrafts.ts`). Zap
Cooking iOS (in testing, branch `fix/draft-duplicates`) keeps `draftId` in its autosave
(`autosaveDraftId`, `draftIdForSave` and `tieAutosave` in `ComposeViewModel.swift`), and
collapses copies with `Nip37.collapseDuplicates`, carrying the hidden ones' `d`s on the one shown
(`duplicateDTags`); deleting or posting it blanks them all. `wispTests/DraftDuplicatesTests.swift`
runs the checks.

## Deleted in another app

A draft saved to the relays from one app and deleted or posted in another stays in the first
app's own list, still marked as on the relays, unless that app notices. Saving it there again
brings the deleted draft back.

**A delete looks like one of these**, newer than the copy it deletes, under the same `d`:

1. **A blank:** a kind 31234 with empty `content`. This is NIP-37's delete, and the one to write.
2. **An encrypted blank:** content that decrypts to an empty string, or to an inner event with
   nothing in it. Older Zap Cooking iOS builds wrote an encrypted empty kind 1. Read these as
   deletes; never write them.
3. **A NIP-09 deletion:** a kind 5 by the same author with `a` = `31234:<pubkey>:<d>`. A relay
   that honors it drops every copy at or before its `created_at`, so when the app sending it
   also sends a blank at the same time, the blank goes too, and the kind 5 is all that is left.
   Read kind 5 for the `d`s the app holds copies of. Sending one alongside the blank is optional.

**The rules.**

- A local copy saved to the relays and not edited since, whose `d` was deleted after it was
  saved there, is removed.
- One edited since is kept, as new work, without its relay mark: it is no longer on the relays.
- A delete older than the local copy's save changes nothing. Neither does a newer live copy under
  the same `d`, which is another app's newer draft.
- A local copy never saved to the relays is never touched.
- Anything the device keeps to restore a draft (an autosave) is let go of when that draft is
  deleted, so the composer does not save it again.
- Reading deletions is best effort: a relay that does not answer removes nothing.

**Check.** Save a draft to the relays here, delete it in another app, then read the relays here:
it is gone from the list. Repeat with the other app sending only a kind 5 to a relay that honors
it, and with a wrap that decrypts to an empty note. Edit the draft here before reading: it is
kept, without the relay mark. Save a draft, read a delete older than the save: nothing changes.

**Where it stands.** Sidecar's list recognizes the encrypted blanks (`openRelayDrafts`) but
drops them without their `d`, never reads kind 5, and only detaches a local copy from its relay
draft when a relay draft is opened (`adoptRelayDraft`). See
`docs/handoff-2026-12-14-relay-draft-deletions.md` in Sidecar. Zap Cooking web (in testing,
branch `fix/composer-draft-sync`) does all of it: `blankedWraps`, `nip09Deletions` and the
`gone` list in `mergeRemote`, in `src/lib/composerDrafts.ts`, tested under "drafts deleted in
another app". Zap Cooking iOS reads the relays fresh for its list, so it has no stale copies; its
delete now sends a kind 5 naming every copy and a plain blank for each, and forgets an autosave
tied to one (`DraftDeletion` and `ComposeViewModel.forgetAutosave`, in testing).

## Every draft on the relays is read

A relay answers a limit with its newest events, and a deleted draft stays behind as a blank. An
account that has drafted for months holds hundreds. A read that stops at one page loses the
blanks that supersede older copies, so deleted drafts come back, and it loses older drafts too.
A filter on `#k` is not safe either: not every relay indexes it, and a blank's `k` may not match.

**The rule.** Ask each relay separately for the account's kind 31234, with no `#k`, a page at a
time (200), and ask again for what came before the oldest event it sent, until a page comes back
short (under 50, since a relay's own cap can sit below the page asked for), a page brings nothing
new, or 8 pages are read. A relay that does not answer is skipped; the read fails only when none
answers.

**Check.** Put 260 blanks and one older live draft on a relay: the draft is listed. Make one
relay time out: the others are still read.

**Where it stands.** Sidecar: `queryDraftWraps` in `composer-core.js`. Zap Cooking web (in
testing): `queryDraftWraps` in `createDraftSync`, `src/lib/composerDrafts.ts`. Zap Cooking iOS
reads one page of 200 across its top write relays in one query (`DraftsViewModel.loadDrafts`).

## The drafts list filters by kind

One list holds notes, polls, recipes, articles and replies. A few old articles are enough to push
the note someone came back for below the fold.

**The rule.**

- **One row of buttons above the list, each with its count:** All, Notes, Recipes, Articles (in the
  app's own word for them: "Reads" in Zap Cooking) and Replies. Polls count as notes.
- **Every kind is there, at zero too.** A kind left out because it has no drafts reads as a filter
  the app forgot, or as drafts gone missing. Choosing an empty one says so ("No recipe drafts.").
  Replies may be left out while there are none where reply drafts are not read from relays.
- **It opens on All, every time.** A filter left on, or one picked from the tab being written in,
  reads as drafts gone missing.
- **The headings stay.** "In this browser" and "On your relays" still divide what is shown, and the
  filter applies to both. The count on the drafts button is every draft, filtered or not.
- **For assistive technology** the row is a labeled group, the chosen button says it is pressed
  (`aria-pressed`), and choosing one keeps the keyboard focus on it when the list is redrawn.

- **Drafts that could not be opened are counted.** A signer that refuses leaves a draft out of the
  list, so the list says how many, and a sync the person asks for asks the signer again at once.

**Check.** With two articles and a recipe: All 3, Notes 0, Recipes 1, Articles 2. Choose Articles, close
the list and open it: all three are back. Choose Recipes and delete the only one: the list says there
are no recipe drafts. Refuse to open a note draft: the list says one could not be opened.

**Where it stands.** Zap Cooking web (in testing): `draftsFilterRow` in `src/lib/sidecar/mount.ts`,
run by `src/lib/sidecar/mountUploads.test.ts`; its `/drafts` page has the same filters, but always
shows all of them. Sidecar lists articles and recipes under their own heading and has no filters. Its
relay part is read only when asked, so there a count covers what has been read so far.

## A draft too old for relays

A draft sent to relays carries an expiration (90 days in Sidecar and Zap Cooking), but the copy in
the browser has none. Months later the relays have let go of it and the browser has not. Zap Cooking
then showed two things that were not so: a mark saying the draft was about to go to the relays, when
nothing was going to send it, and, on a later sync, old articles and recipes uploaded again for
another 90 days.

**The rules.**

- **The mark says what is known.** On relays, changed since, or in this browser only. Until relays
  have answered, it does not claim to know. No answer at all is not "none".
- **Opening the list may ask, and never sends.** Which drafts relays have can be read from the tags
  and dates of their wraps, with nothing decrypted.
- **A sync does not bring back what expired.** A local draft that relays do not have, last changed
  longer ago than relays keep one, stays where it is until it is edited or saved again.

**Check.** Keep an article last changed 100 days ago, with no relay copy, beside one that has a copy.
Open the list: the old one is in this browser only. Sync: it is not uploaded. Edit it and sync: it is.

**Where it stands.** Zap Cooking web (in testing): `checkUploadedArticles` and `syncDraftsFromRemote`
in `src/components/reads/articleDraftStore.ts` for articles, and `toUpload` in `src/lib/draftStore.ts`
for recipes, each run by its store's tests. Sidecar sends a draft only when Save to relays is tapped,
so nothing is uploaded again by itself.

## Where drafts are written and blanked

*Proposed: settle this here, then bring the apps to it.*

NIP-37 sends drafts to the relays on the account's private list (kind 10013), and every app reads
drafts from that list *and* the account's write relays, since other apps keep drafts there. The
apps differ on two things: where a draft goes when there is no private list, and where a blank
goes.

**The proposed rules.**

- **Read** from the private list and the write relays, as now.
- **Write** to the private list only. With no list, do not quietly pick relays: say that drafts
  are kept on this device until a private list is set up, and offer to set one up (publishing a
  kind 10013 to the write relays, as NIP-37 says). The write relays are public, and a stream of
  draft wraps there says when someone writes, even encrypted. Relays the person never chose (an
  app's defaults) are worse.
- **Blank** everywhere drafts are read (the private list and the write relays). One blank on a
  relay that held no copy costs nothing, and another app may have copied the draft to the write
  relays under the same `d`.
- **Read the private list newest-first, per account.** Cache it per account; switching accounts
  never hands one account's drafts the other's relays.

**Where it stands.** Sidecar writes to the private list only and refuses with none, matching the
proposal. It blanks a draft it saved itself on the private list only (`blank`, unless the draft
was read from the wider set). Zap Cooking web blanks everywhere it reads, but with no private
list it writes to the account's outbox relays, and failing those to its own defaults
(`getPrivateRelays` in `src/lib/nip37DraftService.ts`); its cache is per account in testing
(`fix/composer-draft-sync`). Zap Cooking iOS has no private list support: it reads, writes and
blanks on its top write relays only.

## Switching between a reply and a quote

Someone starts a reply and decides it should be a quote, or the other way around. Without a
switch they copy the text, lose the pictures and start again.

**The rule.**

- "Quote instead" sits under the post being answered, "Reply instead" under the one being
  quoted, at the end of the row that holds More.
- It is offered on any quote that can be answered, a pasted one too, once the post itself has
  loaded. A quote that can't be loaded has no switch, but is still quoted. Sidecar offers it for
  anything people post, and not for the records apps keep. Zap Cooking: kinds 1 and 1111 only.
- **Hidden while a reply holds a pasted quote.** The post being answered would take the pasted
  one's place. It comes back when that quote is removed.
- The text, the pictures (those not uploaded yet too), their alt text and the content warning stay.
- The draft moves; it isn't copied. A draft already saved where it is going is set aside in Saved
  drafts, never written over. A switch before anything is written leaves no draft.
- A quote that becomes a reply is tagged as any reply is, with the thread's root read from the
  post it answers (NIP-10 or NIP-22), not with that post as the root.

**Check.** Write a reply with a picture and a content warning, tap Quote instead, then Reply
instead: nothing is lost, and Saved drafts has one draft at most. Then paste a note into the
reply: the switch goes. Remove it: the switch is back. Sidecar's tests:
`test/reply-quote-switch.test.js` and `test/quote-with-sidecar.browser.test.js`.
