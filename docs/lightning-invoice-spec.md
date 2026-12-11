# Lightning invoice cards in composer and note previews

When a note contains a BOLT11 Lightning invoice (`lnbc…`, `lntb…`, `lnbcrt…`, with an optional
`lightning:` or `nostr:` URI prefix), composer previews, reply context strips, and note viewers
render it as an interactive invoice card rather than a 250-character wall of bech32 text.

The visual format originates in Zap Cooking web (`src/components/LightningInvoiceCard.svelte`)
and is implemented with zero external dependencies in Sidecar (`composer-core.js`, `styles.css`).
This spec defines the exact detection, decoding, fallback, layout, and preview-vs-live semantics
so **Sidecar**, **Zap Cooking** (web, iOS, Android), and **WordsWithZaps** render and behave
identically.

## Detection and tokenizer precedence

- **Pattern:**

  ```regex
  /(?:(?:lightning|nostr):)?((?:lnbc|lntb|lnbcrt)[0-9a-z]{50,})/gi
  ```

  - Matches mainnet (`lnbc`), testnet (`lntb`), and regtest (`lnbcrt`) invoices, lowercase or
    uppercase, bare or prefixed with `lightning:` or `nostr:`.
  - Capture group extracts the bare invoice string (stripped of `lightning:` / `nostr:`), used
    for decoding, copying, QR generation, and payment. Retain the full matched text (`m[0]`) for
    invalid fallback so prefixes are never lost on a false positive.
- **Precedence (leftmost wins):**
  - URLs (`https?://…`), fenced code blocks (` ```…``` `), and inline code (`` `…` ``) MUST win
    over BOLT11 invoices.
  - In shared tokenizers (such as Sidecar's `PREVIEW_RE`), append the invoice alternation as the
    **last** group (`m[5]`), keeping `m[1]` (URL), `m[2]` (nostr bech32), `m[3]` (fenced code),
    and `m[4]` (inline code) at their existing indices. Left-to-right scanning guarantees that
    `https://example.com/lnbc…`, `` `lnbc…` ``, and fenced invoices remain URLs or code.

## Validation and BOLT11 decoding

Every regex match MUST be validated before rendering a card:

- **BIP-173 bech32 checksum:** run the BIP-173 polymod over the expanded human-readable part
  (HRP) and 5-bit data words (`chk === 1`). Verify structural length: at least `7` timestamp
  words + `104` signature words + `6` checksum words (`data.length >= 111`).
  - Signature verification is intentionally omitted in preview/UI renderers — the paying wallet
    verifies the signature.
- **Decoded fields:**
  - `sats`: parsed from HRP amount + optional multiplier (`m` = `1e5`, `u` = `1e2`, `n` = `1e-1`,
    `p` = `1e-4`, none = `1e8`) anchored right before the `'1'` separator so amountless invoices
    (`lnbc1p…`) never misread their separator as `0 sats`. Returns `null` when amountless.
  - `timestamp`: 35-bit unix seconds (first 7 data words). Always coerce to `Number`.
  - `expiry`: BOLT11 tagged field `6` (`x`), defaulting to `3600` seconds when absent. Always
    coerce to `Number` before adding (`expiresAt = timestamp + expiry`) so string values from
    third-party decoders never concatenate.
  - `description`: BOLT11 tagged field `13` (`d`), UTF-8 decoded from 5-bit words (`null` when
    absent).
  - `descriptionHash`: BOLT11 tagged field `23` (`h`), boolean.
- **Expiry check:** `isExpired = Math.floor(Date.now() / 1000) > expiresAt`.
- **Fail-safe fallback:** if checksum or structural decoding fails (corrupted paste, truncated
  invoice, or regex false positive), render the original raw text inline
  (`<span class="ln-invalid">` with `word-break: break-all`). Never drop note content silently.

## Card anatomy (Zap Cooking format)

A valid invoice renders as a block-level card (`.ln-card`, plus `.ln-expired` when expired):

1. **Header (`.ln-header`):**
   - Left (`.ln-title`): filled Lightning bolt icon (16 px, accent color) + `"Lightning Invoice"`.
   - Right (`.ln-badge`, omitted when active and unpaid):
     - Expired: `"Expired"` in danger ink (`.ln-badge--expired`).
     - Paid (live mode): `"Paid ✓"` in success ink (`.ln-badge--paid`).
2. **Amount (`.ln-amount`):**
   - `24 px` (`1.5rem`), `700` weight, accent color (`--balance-ink` / `--color-primary`),
     `line-height: 1.2`.
   - Shows locale-formatted `"{amount} sats"` when `sats != null`, or `"Any amount"` when
     amountless.
   - Dimmed (`opacity: 0.5`) when expired (`.ln-amount--expired`).
3. **Description (`.ln-description`):**
   - Rendered only when `description` is non-empty.
   - `14 px` (`0.875rem`), secondary text color, `word-break: break-word`.
4. **Actions row (`.ln-actions`):**
   - **Left — Copy button (`.ln-icon-btn`, `36 × 36 px` circle):** copies the **bare** invoice
     (without `lightning:` or `nostr:` prefix), stops event propagation so clicking inside a
     clickable note row never navigates, and gives brief confirmation (check icon for `1200 ms`
     and/or `"Copied"` toast).
   - **Center — Pay pill (`flex: 1`, `36 px` tall, `border-radius: 9999px`, `.ln-pay-btn`):**
     - **Expired:** muted disabled pill (`.ln-pay-btn--disabled`), filled bolt + `"Expired"`.
     - **Composer preview (no live pay handler):** vivid accent pill (`.ln-pay-btn--preview`),
       filled bolt + `"Pay"`, kept inert (`disabled`, `aria-disabled="true"`, `cursor: default`)
       so the author sees the exact published appearance without risking paying their own draft.
     - **Live viewer with wallet:** interactive accent pill (`bolt + "Pay"`) → `"Paying…"` with
       spinner while in flight → disabled `"✓ Paid"` + `"Paid ✓"` badge on success; restores to
       `"Pay"` on failure/error.
     - **Live viewer without wallet:** muted disabled pill (`.ln-pay-btn--disabled`) with
       `"Connect a wallet to pay"` tooltip.
   - **Right — QR toggle (`.ln-icon-btn`, `36 × 36 px` circle):** toggles the inline QR drawer
     below, sets `aria-expanded`, and applies `.ln-icon-btn--active` while open.
5. **Inline QR drawer (`.ln-qr-inline`, hidden by default):**
   - Separated by a top hairline divider (`padding-top: 12px`).
   - Centered white rounded card (`.ln-qr-inner`, `background: #ffffff`, `border-radius: 12px`,
     `padding: 10px`) holding a `192 × 192 px` QR code encoding **`invoice.toUpperCase()`**
     (uppercase triggers QR alphanumeric mode for a smaller, more scannable matrix).
   - Drawn lazily on first open so notes with several invoices pay zero QR cost until expanded.
   - Caption underneath (`.ln-qr-hint`): `"Scan to pay"`.

## Layout, whitespace, and theme constraints

- **Card sizing:** `max-width: 480px; width: 100%; border-radius: 14px; padding: 14px 16px;
  gap: 8px; box-sizing: border-box;` with an accent-tinted `1px` border and subtle outer ring
  when active (muted border and no ring when expired).
- **Pre-wrap isolation:** composer previews and quote containers commonly use
  `white-space: pre-wrap`. Set `white-space: normal` on `.ln-card` so internal markup never
  inherits pre-wrap line breaks.
- **Surrounding newline trimming (`pushBlock`):** valid `.ln-card` blocks trim trailing
  whitespace on the preceding text node and leading whitespace on the following text run (just
  like images, quote cards, and code fences) so blank lines do not stack on top of the card's
  margin. Invalid `.ln-invalid` fallbacks stay inline and preserve surrounding spaces.
- **Truncated context strips (`maxLen`):** in reply targets and quoted-note snippets that cap
  prose length (e.g. 240–280 chars), a valid invoice card renders as a fixed-size block rather
  than counting its 250+ bech32 characters against `maxLen` (which would otherwise truncate
  almost every real invoice to `…`). An invalid match falls back to plain text and respects
  `maxLen`.
- **Responsive & RTL:** zero horizontal overflow at `320 px` width (including with QR open:
  `max-width: 100%; height: auto` on the QR canvas/SVG), themed strictly via CSS custom
  properties across dark and light palettes, and clean layout in `dir="rtl"`.

## Where it stands across apps

| App | Status | Notes |
|---|---|---|
| **Sidecar** | Shipped (`composer-core.js`, `styles.css`, `compose.html`, `sidepanel.html`) | Pure-JS `decodeBolt11` + `bolt11Sats` shared with the Send sheet; `PREVIEW_RE` `m[5]`; rendered in both `renderNotePreview` and `renderNoteText`; lazy `SidecarQR` inline QR in both side panel and full-size composer; 21-locale i18n; verified by `test/lightning-invoice-preview.test.js` and `test/lightning-invoice-preview.browser.test.js`. |
| **Zap Cooking (web)** | Shipped (`LightningInvoiceCard.svelte` via `NoteContent.svelte`) | Origin of the card format; already renders in `PostComposer` and `ReplyComposer` previews via `NoteContent`. When porting the composer contract, ensure Pay stays preview-inert inside composer Preview and code fences / inline backticks take precedence over invoices. |
| **WordsWithZaps** | Ready to port | Implement the shared regex + BIP-173 decoder (or reuse `decodeBolt11`), exact `.ln-card` anatomy, preview-inert Pay pill, uppercase lazy QR toggle, raw `.ln-invalid` fallback, and theme tokens. |

## Conformance checks

- Regex matches bare `lnbc…` / `lntb…` / `lnbcrt…`, `lightning:` prefix, `nostr:` prefix, and
  uppercase invoices; URLs, fenced code blocks, and inline backticks take precedence.
- Valid invoice with amount + description renders formatted sats, memo, active styling, Copy
  (bare invoice without prefix), inert Pay pill (preview) or live Pay flow (feed), and lazy
  uppercase QR toggle.
- Amountless invoice renders `"Any amount"`.
- Expired invoice renders `.ln-expired`, `"Expired"` badge, dimmed amount, and disabled
  `"Expired"` button.
- Corrupted 1-character typo fails BIP-173 checksum and renders raw matched text inline
  (`.ln-invalid`), never a broken card and never dropped.
- Valid invoice in a `maxLen = 240` reply/quote strip renders as a card rather than truncating
  to `…`.
- Zero horizontal overflow at `320 px` width across dark themes, light themes, and RTL with the
  inline QR drawer open.
