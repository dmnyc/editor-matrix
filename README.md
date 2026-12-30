<h1 align="center"><img src="docs/brand/header.png" alt="editor-matrix" width="100%"></h1>

The text editing people expect from any social app, written down as a checklist and run
against every Nostr composer we ship, plus optional add-ons that improve the experience.

Someone arriving from a mainstream social app expects the box they write in to just work, the
way TextEdit or Notes does. Many Nostr clients fall short of that, and ours did too until a
case caught it. Every composer bug that reached our users was ordinary text editing that nobody
had checked: a space typed into an empty note vanished, a word typed against a mention joined
the mention, Delete in front of a mention did nothing, rich text dragged in from a web page
kept its fonts and colors. This repository is that expectation, as cases a machine can run.

It is used by:

- **[Sidecar](https://github.com/dmnyc/sidecar)**: the note composers (full-size tab and side panel), in Chrome and Firefox.
- **Zap Cooking**: web ([zapcooking/frontend](https://github.com/zapcooking/frontend)),
  iOS ([zapcooking/zapcooking_ios](https://github.com/zapcooking/zapcooking_ios)) and
  Android ([zapcooking/zap_cooking_android](https://github.com/zapcooking/zap_cooking_android)):
  short notes, replies, long-form articles and recipes.
- **WordsWithZaps**: Nostr note and game-sharing composer.
- The standalone composer component and its mobile versions, as they are built: the cases
  are its conformance spec.

## Core and add-ons

The matrix draws one line through everything a composer does.

| | **Core** | **Add-ons** |
|---|---|---|
| What it is | The editing every text box must get right: typing, whitespace, caret movement, selection, deleting, undo and redo, paste, drag and drop, characters and input methods. | Features on top of editing that an app turns on when it fits its use: media and image editing, polls, drafts, articles, recipes, invoice cards and the like. |
| Required? | Yes. Every composer, in every app. | No. An app that leaves one off loses nothing here. |
| Checked by | [`cases.js`](cases.js), run against every app. | Each add-on's own spec, and cases that run only when the add-on is on. |
| A failure means | A bug in the app. | A bug only when the add-on is on, and only against its own spec. |

**Image editing is an add-on, never core.** [Memeify](#memeify) (captions, crop, rotate, resize
and compress for a picture before it is uploaded) is off unless an app asks for it. A composer
that attaches pictures as they are is complete, and a composer without Memeify is not behind
one with it. The same goes for every other row of the add-ons below. The full list of
add-ons, with the default for each, is in
[docs/composer-component.md](docs/composer-component.md#features-options).

## Gallery

Sidecar's composer on the desktop, in Chrome: the full-size tab, and the side panel where noted.
The Zap Cooking monocomposer has its own section below, and the countdown section also shows
Sidecar on iOS, whose composer uses the bar. Editing itself is behavior rather than a picture, so these show what is built on
top of it.
The screenshots use test accounts and photos from Unsplash, credited below. Most of the Sidecar ones are
taken by a script, so they can be [retaken](scripts/gallery/README.md) when its composer changes.

### Everyday composing

On in a plain note composer.

<table>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-mention-suggest.webp" alt="@-mention suggestions" width="300"><br><b>@-mention suggestions</b><br>Typing "@Bea" opens a suggestion list that finds a followed account by name.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-mention-pill.webp" alt="Mention pills" width="300"><br><b>Mention pills</b><br>A chosen mention becomes an inline pill in the text, and the caret carries on after it.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-emoji-picker.webp" alt="Emoji picker" width="300"><br><b>Emoji picker</b><br>A searchable picker under the toolbar, with a tab for each of the nine groups.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-link-offers.webp" alt="Link cleanup offers" width="300"><br><b>Link cleanup offers</b><br>A link with tracking parameters and a plain http:// link each get a quiet one-tap offer under the editor, never applied unasked.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-media-strip.webp" alt="Attachment strip" width="300"><br><b>Attachment strip</b><br>An attached picture sits in a strip beside the text, held locally until Post, with its ALT badge and remove button.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-alt-text.webp" alt="Alt text" width="300"><br><b>Alt text</b><br>Each attachment can carry a description, with a character counter, published with the picture.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-preview-invoice-code.webp" alt="Preview" width="300"><br><b>Preview</b><br>The Preview tab draws the note as it will read: a Lightning invoice card (amount, memo, expiry, Pay, Copy, QR) and a code block with a copy button.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-published-receipt.webp" alt="Publish receipt" width="300"><br><b>Publish receipt</b><br>After posting: the note is live, with Check my note, Copy event ID, Write another and Open saved drafts.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-reply.webp" alt="Replying" width="300"><br><b>Replying</b><br>The note being answered is held above the editor, and the button reads Reply.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-saved-drafts.webp" alt="Saved drafts" width="300"><br><b>Saved drafts</b><br>A note, a poll and an article kept in this browser, each with upload to relays and delete, plus a section for encrypted drafts on relays.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-notes-on-hold.webp" alt="Notes set aside" width="300"><br><b>Notes set aside</b><br>New draft sets the note aside and opens an empty one. Saved drafts shows how many notes are set aside out of 50, and a cloud mark says whether each copy on the relays is current or was changed since it was saved.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-sticky-dock.webp" alt="Sticky dock" width="300"><br><b>Sticky dock</b><br>On a long note, the offer to attach a pasted link stays pinned at the top, and Post and small attachments float in a frosted footer at the bottom.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-quoted-article.webp" alt="Quoting an article" width="300"><br><b>Quoting an article</b><br>A quoted article shows its cover, title and summary under the note.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/reply-page-overlay.webp" alt="Reply over the page" width="300"><br><b>Reply over the page</b><br>Reply opens over the page being read, with the note being answered shown above the editor.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/panel-reply.webp" alt="Side panel: reply" width="300"><br><b>Side panel: reply</b><br>The same composer in the side panel, replying with the note held above the editor and the draft marked Saved.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/panel-saved-drafts.webp" alt="Side panel: drafts" width="300"><br><b>Side panel: drafts</b><br>Drafts in this browser and drafts on the account's relays, listed under their own headings.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/panel-check-my-note.webp" alt="Side panel: Check my note" width="300"><br><b>Side panel: Check my note</b><br>After posting, which relays serve the note back and which do not, in words.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/panel-compose-menu.webp" alt="Side panel: compose button" width="300"><br><b>Side panel: compose button</b><br>One button offers a note, saved drafts (with a count), a reply to the post on the page, or a comment on the page.</td></tr>
</table>

### Send countdown: ring, line or bar

The review countdown is optional but recommended. A published kind 1 note is effectively
permanent, since a delete request only asks relays and clients to drop it, so the countdown is
the one chance to read the note and cancel. It can be drawn as a ring, a line or a bar; the
behavior is the same. On the desktop its setting is
the clock just left of Post.

<table>
<tr>
<td valign="top" width="33%"><img src="docs/gallery/sidecar/panel-send-countdown.webp" alt="Ring: Sidecar's side panel" width="300"><br><b>Ring: Sidecar's side panel</b><br>The panel is narrow, so the seconds sit in a ring under the note, with Post now and Cancel below it.</td>
<td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-send-countdown.webp" alt="Line: Sidecar full size" width="300"><br><b>Line: Sidecar full size</b><br>Post shows the whole note for review. The seconds lead a line that runs down, with Cancel and Post now at its end.</td>
<td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/countdown-bar.webp" alt="Bar: Zap Cooking monocomposer" width="300"><br><b>Bar: Zap Cooking monocomposer</b><br>The Post button becomes a bar that fills as the seconds run ("Post now (19s)"; press it to skip the wait), with a round red Cancel button (an X in a circle) beside it.</td></tr>
<tr>
<td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/post-idle.webp" alt="Before posting" width="300"><br><b>Before posting</b><br>No countdown running: Post is half the width of its row, and the clock beside it says a 10 second wait will start.</td>
<td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-countdown-setting.webp" alt="Countdown setting: Sidecar" width="300"><br><b>Countdown setting: Sidecar</b><br>Pressing the clock beside Post opens only this setting: a switch and 5, 10, 15, 25 and 30 second presets.</td>
<td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/countdown-settings.webp" alt="Countdown setting: Zap Cooking" width="300"><br><b>Countdown setting: Zap Cooking</b><br>Pressing the clock beside Post opens only this setting: a switch and the length presets.</td></tr>
<tr>
<td valign="top" width="33%"><img src="docs/gallery/sidecar-ios/countdown-bar.webp" alt="Bar: Sidecar on iOS" width="300"><br><b>Bar: Sidecar on iOS</b><br>The same bar on the phone, beside the round red Cancel button, with the note's preview in view.</td>
<td valign="top" width="33%"><img src="docs/gallery/sidecar-ios/countdown-setting.webp" alt="Countdown setting on iOS" width="300"><br><b>Countdown setting on iOS</b><br>The same setting in the iOS app: a switch and 5, 10, 15, 25 and 30 second presets.</td>
<td></td></tr>
</table>

### Optional add-ons

Off unless an app turns them on. [Memeify](#memeify) and every other kind of image editing
sit here, never in the core.

<table>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/memeify-text.webp" alt="Memeify: text" width="300"><br><b>Memeify: text</b><br>Draggable, resizable caption text on a picture, with font, size, caps, alignment and ink color.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/memeify-crop.webp" alt="Memeify: crop and rotate" width="300"><br><b>Memeify: crop and rotate</b><br>Aspect presets (Free, 1:1, 4:5, 16:9 and more) over a rule-of-thirds grid, rotation, and the resulting pixel size.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/memeify-size.webp" alt="Memeify: size and format" width="300"><br><b>Memeify: size and format</b><br>Output width, format (Auto, WebP, JPEG, PNG) and quality, with a live before and after file size.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/memeify-link.webp" alt="Memeify: a picture that is only a link" width="300"><br><b>Memeify: a picture that is only a link</b><br>A pasted image link gets the Memeify button, in the thumbnail and in the attachments list. The picture is fetched only when you open it.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-poll.webp" alt="Polls" width="300"><br><b>Polls</b><br>The text becomes the question, with numbered choices, a multiple-choice option, a duration, and a note about clients that cannot show polls.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-proof-of-work.webp" alt="Proof of work" width="300"><br><b>Proof of work</b><br>With 22 bits set, Post mines a nonce in the background, shows bits, elapsed time and the best result so far, and offers Stop mining.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/memeify-adjust.webp" alt="Memeify: adjust" width="300"><br><b>Memeify: adjust</b><br>B&amp;W, Sepia and Invert, with four sepia styles and a strength slider. Brightness, contrast and the other sliders fold away under one row.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/compose-more-options.webp" alt="More options" width="300"><br><b>More options</b><br>The ••• button holds Mark as sensitive (NIP-36) and Proof of work. The send countdown is not one of them: it is the clock beside Post.</td><td></td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/article-form.webp" alt="Articles: the form" width="300"><br><b>Articles: the form</b><br>A title, cover image, summary, topics, a markdown toolbar and body, with word count and reading time.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/article-topics-paste.webp" alt="Articles: pasted topics" width="300"><br><b>Articles: pasted topics</b><br>A list pasted with commas and line breaks becomes one topic chip per item.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/article-preview.webp" alt="Articles: preview" width="300"><br><b>Articles: preview</b><br>The article as it will read, with title, cover, summary, headings, lists and quotes.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/recipe-form-top.webp" alt="Recipes: title and photos" width="300"><br><b>Recipes: title and photos</b><br>A boxed title and up to ten photos. The first is the cover, drawn large, with ALT, Replace and remove.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/recipe-form-lists.webp" alt="Recipes: lists and notes" width="300"><br><b>Recipes: lists and notes</b><br>Ingredients and directions are editable lists with drag handles, move up, edit and remove, followed by chef's notes and categories.</td><td valign="top" width="33%"><img src="docs/gallery/sidecar/recipe-preview.webp" alt="Recipes: preview" width="300"><br><b>Recipes: preview</b><br>The recipe drawn from what will be published: cover, summary, category, notes, details, ingredients and directions.</td></tr>
</table>

<table>
<tr><td valign="top" width="33%"><img src="docs/gallery/sidecar/recipe-category-suggestions.webp" alt="Recipes: category suggestions" width="440"><br><b>Recipes: category suggestions</b><br>Typing "Br" suggests matching categories, each with its emoji.</td><td></td><td></td></tr>
</table>

### Zap Cooking monocomposer

The same editing core on the web, in Zap Cooking's own look, with the add-ons it turns on
(including Memeify's photo Adjust tab and 11 curated local fonts).

<table>
<tr><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/note-media.webp" alt="Attaching a picture" width="300"><br><b>Attaching a picture</b><br>The picture sits in a strip beside the text, with its ALT badge, the Memeify and crop buttons, and a remove button.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/alt-text.webp" alt="Alt text" width="300"><br><b>Alt text</b><br>A description for each attachment, with a character counter, published with the picture.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/attachments-drawer.webp" alt="Attachments drawer" width="300"><br><b>Attachments drawer</b><br>Several pictures open into a list with their file names, a Memeify button and an upload-now button for each.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/preview-invoice.webp" alt="Preview" width="300"><br><b>Preview</b><br>The Preview tab draws the note as it will read, with a Lightning invoice card (amount, memo, expiry, Pay, Copy, QR).</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/saved-drafts.webp" alt="Saved drafts" width="300"><br><b>Saved drafts</b><br>Notes, polls, recipes and reads in one list, with a filter for each kind, a mark for the relay copy, Save to relays, Sync now and New note. The back arrow returns to the note.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/relay-picker.webp" alt="Relay picker" width="300"><br><b>Relay picker</b><br>The globe button chooses where a note goes: all relays, each with a checkbox, or Pantry only.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/proof-of-work.webp" alt="Proof of work" width="300"><br><b>Proof of work</b><br>Turned on in More options, it shows as a chip at the end of the tools row with its difficulty (16 bits here) and an X to turn it off.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/poll.webp" alt="Polls" width="300"><br><b>Polls</b><br>The text is the question, with choices that can carry a picture, a multiple-choice option, and a duration.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/memeify-text.webp" alt="Memeify: text" width="300"><br><b>Memeify: text</b><br>Captions on a picture, with font, size, caps, alignment and ink color. Zap Cooking bundles its own set of fonts.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/memeify-crop.webp" alt="Memeify: crop and rotate" width="300"><br><b>Memeify: crop and rotate</b><br>Aspect presets over a rule-of-thirds grid, with rotation and the resulting pixel size.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/memeify-adjust.webp" alt="Memeify: photo adjustments" width="300"><br><b>Memeify: photo adjustments</b><br>Brightness, contrast, saturation, warmth, vignette and sharpness sliders with B&amp;W, Sepia and Invert quick toggles.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/memeify-adjust-bw.webp" alt="Memeify: B&amp;W quick toggle" width="300"><br><b>Memeify: B&amp;W quick toggle</b><br>One-tap grayscale with per-slider double-click reset and full reset.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/memeify-size.webp" alt="Memeify: size and format" width="300"><br><b>Memeify: size and format</b><br>Output width, format and quality, with a live before and after file size.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/memeify-adjust-sepia.webp" alt="Memeify: sepia variants and strength" width="300"><br><b>Memeify: sepia reveal</b><br>Toggling Sepia reveals Classic, Amber, Faded and Espresso grades with a Strength slider.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/countdown-bar-light.webp" alt="Countdown bar in light theme" width="300"><br><b>Countdown bar in light theme</b><br>Dual-layer clipped label keeps &ldquo;Post now (Ns)&rdquo; legible across both the unfilled track and the filled edge.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/more-options-mobile.webp" alt="More options on a phone" width="300"><br><b>More options on a phone</b><br>A bottom sheet with Mark as sensitive (NIP-36), Proof of work with its difficulty, and Schedule post.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/recipes-cover.webp" alt="Recipes: title and photos" width="300"><br><b>Recipes: title and photos</b><br>A boxed title and up to ten photos by click, drop or URL. The first is the cover, and each has ALT and Memeify.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/reads-cover.webp" alt="Reads: title and cover" width="300"><br><b>Reads: title and cover</b><br>A boxed article title and a cover image with ALT and Replace. The Markdown toolbar can upload pictures into the body.</td></tr>
<tr><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/more-options.webp" alt="More options on the desktop" width="300"><br><b>More options on the desktop</b><br>The same choices in a popover above the ••• button. The send countdown is not one of them: it has its own button beside Post.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/options-folded.webp" alt="Chosen options on a phone" width="300"><br><b>Chosen options on a phone</b><br>When the chips would not fit beside the tools they shrink to icons, so the row keeps its height.</td><td valign="top" width="33%"><img src="docs/gallery/zapcooking-web/expanded.webp" alt="Expanded composer" width="300"><br><b>Expanded composer</b><br>The expand button gives the composer the whole window, under a thin bar whose arrow and logo go back and keep the draft.</td></tr>
</table>

### Photo credits

Photos from [Unsplash](https://unsplash.com?utm_source=editor-matrix&utm_medium=referral): the pier by
[Pietro De Grandi](https://unsplash.com/@peter_mc_greats?utm_source=editor-matrix&utm_medium=referral), the pumpkin-shaped loaf by
[Jana Ohajdova](https://unsplash.com/@jankao?utm_source=editor-matrix&utm_medium=referral), and the kitchen window by
[Chris Linnett](https://unsplash.com/@chrislinnett?utm_source=editor-matrix&utm_medium=referral).

## The core

The editing every composer must get right, run by `cases.js` with no feature switched on.

### How it works

- **`cases.js`** is the list. A case is steps a person takes and the text the editor must
  hold afterwards, with `‸` where the caret must be (the runner types `‸` and compares). It
  names no app, browser or key code. Case ids are stable: reports, bug reports and native
  runners refer to them.
- **`cases.json`** is the same list for runners that are not JavaScript (XCUITest, Android
  instrumentation). Regenerate it with `node cases.js` after changing `cases.js`, and commit
  both.
- **Adapters** (`adapters/`) turn steps into one app's real input and read back the text the
  app would save or publish. Real keys, the real system clipboard, real drag and drop, never
  a synthetic event: a synthetic paste event skips the browser's own paste, so an app that
  forgot to handle paste would pass.
- **The control.** Every web run also drives a bare `contenteditable` in the same browser. A
  failure marked `[a bare editor fails too]` is browser behavior the app left unhandled
  (rich text dropped in keeps its formatting); `[app only]` is the app's own bug.

### Running

Node 22 or later, Chrome and/or Firefox installed. No dependencies.

    # Sidecar (a Sidecar checkout whose test/helpers include the real-extension drivers)
    SIDECAR_ROOT=../sidecar node run.js sidecar --browser chrome
    SIDECAR_ROOT=../sidecar node run.js sidecar --browser firefox --surface panel --only rich,paste
    SIDECAR_ROOT=../sidecar node run.js sidecar --ids enter-first,undo-paste --json results/out.json

    # Zap Cooking on the web (its dev server running; surfaces: note, reply, article)
    ZAPCOOKING_URL=http://localhost:5173 node run.js zapcooking --surface note,reply
    ZAPCOOKING_URL=http://localhost:5173 node run.js zapcooking --surface article --only undo,paste

`--only` takes groups (`whitespace caret select delete undo paste rich drop chars`), `--ids`
takes case ids, `--no-control` skips the bare editor, `--headed` (Zap Cooking) shows the browser. The exit code is 1 when any app case
fails.

Firefox has no WebDriver support for drag and drop or input methods; those cases report as
skipped, never as passed.

### When a case fails

1. Check the control column first. `[app only]` is a bug in the app. `[a bare editor fails
   too]` is the browser's default behavior, which the app must still handle when it is
   wrong for a composer (formatting dropped in, a stray `\r`).
2. Fix the app, and add a regression test in the app's own repository if the case is not
   already run there.
3. If the expectation itself is wrong, fix the case and say why in its `why` field. Platform
   behavior is the reference: macOS and iOS editing for now (Option+arrows stop at word
   ends; an undone delete comes back selected).

### Findings

[docs/findings.md](docs/findings.md) logs each run worth keeping: which app and surface, the
count before and after a change, which cases a fix turned, and what the matrix could not see.

### Adding cases

Add a case whenever a composer bug is found that no case caught, before fixing it, so the
case is seen to fail first. Keep cases app-neutral; behavior only one app has (mention
pills, attachment offers) belongs in that app's own tests. See
[docs/writing-an-adapter.md](docs/writing-an-adapter.md) for the step vocabulary and for
adding an app, including native runners.

## Add-ons

Optional features, each specified on its own. An app implements the ones it wants, and when
it does, builds them to the spec so they behave the same everywhere.

| Add-on | Specified in | Default |
|---|---|---|
| Memeify: captions, crop, rotate, resize and compress for a picture | [docs/memeify-spec.md](docs/memeify-spec.md) | off |
| Lightning invoice cards in previews | [docs/lightning-invoice-spec.md](docs/lightning-invoice-spec.md) | on |
| Recipe composer | [recipes/](recipes/README.md) | off |
| Polls, long-form articles, proof of work, NIP-37 relay drafts, link cards, GIF search, account picker | [docs/composer-component.md](docs/composer-component.md#features-options) | off |
| Mentions, drafts, media upload, quotes, replies, the review countdown (drawn as a ring, a line or a bar) | [docs/composer-component.md](docs/composer-component.md#features-options) | on in a plain note composer |

The review countdown is optional but recommended. A published kind 1 note is effectively
permanent: a delete request only asks relays and clients to drop it, and copies may already be
out. A countdown is the one chance to read the note and cancel before it leaves.

### Memeify

[docs/memeify-spec.md](docs/memeify-spec.md) specifies the client-side editor for staged local
images (including animated local GIFs) and remote image URLs: meme captions, crop, rotate,
photo adjustments, and resize and compression. It covers eligibility, non-destructive storage
that keeps the untouched original, the state schema, crop guardrails, snap guides, app-curated
bundled local fonts (Sidecar's 17 and Zap Cooking's 11 kitchen/display faces), photo
adjustments (`Adjust` mode with brightness, contrast, saturation, warmth, vignette, sharpness,
and `B&W` / `Sepia` / `Invert` quick toggles — plus [a handoff for Sidecar](docs/handoff-sidecar-memeify-adjust.md)),
an export with no watermark that matches the editor, and conformance checks.

### Lightning invoices

[docs/lightning-invoice-spec.md](docs/lightning-invoice-spec.md) specifies BOLT11 Lightning
invoice card rendering in composer previews and context strips (matching Zap Cooking web's
`LightningInvoiceCard`): regex and code-block precedence, BIP-173 checksum validation and raw
fallback, card layout, preview-inert Pay pill, lazy uppercase inline QR, and cross-app porting
notes for Sidecar, Zap Cooking, and WordsWithZaps.

### Recipe composers

The four apps that publish Zap Cooking recipes keep their recipe composers in step through
[recipes/](recipes/README.md): the rule they follow, a table of every recipe-composer behavior
with its state in each app, the exact events a recipe's fields must publish as
(`recipes/fixtures.json`), and the one list of categories with their emoji
(`recipes/categories.json`).

## The editor lab

[lab/](lab/README.md) checks what a composer signs rather than what it holds: it drives an app
through every feature against a local relay and Blossom server of its own, checks each signed
event against the NIPs and the recipe fixtures, and writes down every event it signed.

## Findings the cases cannot run

[docs/composer-findings.md](docs/composer-findings.md) lists what a case cannot check, such as where the caret is
drawn or what a reply publishes, with the rule each one needs and its state in each app.
