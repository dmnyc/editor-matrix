'use strict';
// Every picture in docs/gallery/sidecar/ that these scripts can take, by group. A group opens its
// own browser through `open`, which shoot.js closes when the group ends, passes or not.
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const path = require('node:path');
const vm = require('node:vm');
const { make } = require('./invoice.js');
const S = require('./session.js');

const { WAIT_ON, WAIT_OFF, attach, clear, click, clip, fill, full, paste, photo, sleep, type, until } = S;
const CARD = '.compose-sheet';
const ARTICLE = {
  title: 'Why I cook with the window open',
  summary: 'Smoke, steam and a cold evening: a short defense of the draft.',
  body: '## The case\n\nA window cracked open does three things: it clears the smoke, it keeps the steam off the glass, and it tells the neighbors dinner is on.\n\n- **Smoke** leaves faster\n- *Steam* stays off the glass\n- Neighbors drop by\n\n> Good cooking is half ventilation.',
};
const LIGHTS = 'I flew over your lawn at dusk and the lights were visible from three thousand feet.';
const tool = (page, name) => page.evaluate(`[...document.querySelectorAll('.compose-add-icon')].find((b) => ${name}.test(b.title || b.getAttribute('aria-label') || '')).click()`);
const mode = async (page, name) => { await click(page, '.compose-mode', name); await sleep(900); };
const openDrafts = async (page) => { await click(page, '#compose-drafts-btn'); await sleep(1500); };
const memeModal = async (page, name) => {
  await page.evaluate(`document.querySelector('.meme-mode-btn').closest('[role=dialog], .modal, .meme-modal').setAttribute('data-gal', '1')`);
  await clip(page, '[data-gal="1"]', name, { pad: 14 });
};
const caption = async (page) => {
  await until(page, `document.querySelector('.meme-text-input')`);
  await sleep(2000);
  await fill(page, '.meme-text-input', 'From my pier group'); await sleep(500);
  await click(page, '.meme-add-btn'); await sleep(700);
  await fill(page, '.meme-text-input', 'I need more support'); await sleep(800);
};
const modal = async (page, name) => {
  await S.tidyPanel(page); await sleep(500);
  await clip(page, '#modal', name, { pad: 8, scale: 1 });
};
const panelNote = async (page, text) => {
  await page.evaluate(`(() => { document.querySelector('#modal .compose-editor').focus(); document.execCommand('selectAll'); document.execCommand('delete'); })()`);
  await page.type(text); await sleep(1500);
};

module.exports = {
  async everyday(open) {
    const { compose } = await open(WAIT_ON);
    const page = await compose({ height: 1000 });
    await type(page, 'Dinner at the pier on Friday, @Bea'); await sleep(1800);
    await clip(page, CARD, 'compose-mention-suggest');
    await page.press('Enter'); await sleep(600);
    await type(page, ' and bring the good glasses.');
    await clip(page, CARD, 'compose-mention-pill');

    await clear(page);
    await paste(page, 'Menu for Friday: https://example.com/supper?utm_source=newsletter&utm_medium=email&id=7 and the old guest list at http://example.org/guests');
    await sleep(1500);
    await clip(page, CARD, 'compose-link-offers');

    await clear(page);
    await paste(page, 'Coffee is on me. Settle up whenever:\n\n' + make({ amount: '2100u', memo: 'Friday supper, two seats' }) + '\n\n```js\nconst tip = 0.2 * total;\n```');
    await sleep(800);
    await click(page, '#tab-preview'); await sleep(1800);
    await clip(page, CARD, 'compose-preview-invoice-code');

    await click(page, '#tab-write'); await sleep(300);
    await clear(page);
    await type(page, 'Great night ');
    await tool(page, '/emoji/i'); await sleep(800);
    await page.evaluate('window.scrollTo(0, 0)');
    await clip(page, CARD, 'compose-emoji-picker');
  },

  async menus(open) {
    const { compose } = await open(WAIT_ON);
    const page = await compose({ height: 1000 });
    await type(page, 'Dinner at the pier on Friday. Bring a jacket.'); await sleep(1500);
    await click(page, '.compose-more-btn'); await sleep(900);
    await full(page, 'compose-more-options');
    // Opening the clock's setting closes More options.
    await page.evaluate(`document.querySelector('.compose-wait').click()`); await sleep(900);
    await full(page, 'compose-countdown-setting');
  },

  async media(open) {
    const { compose } = await open(WAIT_ON);
    const page = await compose();
    await type(page, 'Last light from the end of the pier.');
    await attach(page, photo('pier'));
    await click(page, '.compose-thumb-alt'); await sleep(500);
    await fill(page, '.compose-alt-text', 'A wooden pier at dusk, the sun low over the water and a lamp lit at the end.'); await sleep(400);
    await clip(page, CARD, 'compose-alt-text');
    await click(page, '.compose-alt-save'); await sleep(500);
    await clip(page, CARD, 'compose-media-strip');

    await click(page, '.compose-thumb-meme');
    await caption(page);
    await page.evaluate(`document.querySelector('.meme-font-select').focus()`);
    await memeModal(page, 'memeify-text');
    await click(page, '.meme-mode-btn', 'Crop & rotate'); await sleep(800);
    await click(page, '.meme-preset-btn', '16:9'); await sleep(800);
    await memeModal(page, 'memeify-crop');
    await click(page, '.meme-mode-btn', 'Size'); await sleep(800);
    await click(page, '.meme-size-preset-btn', '800'); await sleep(800);
    await click(page, '.meme-format-btn', 'WebP'); await sleep(1500);
    await memeModal(page, 'memeify-size');
  },

  // A picture attached from a pasted link. Its host is made up, so the page is handed the bytes.
  async 'media-link'(open) {
    const { compose } = await open(WAIT_ON);
    const page = await compose();
    const link = 'https://pics.example/pier.jpg';
    const b64 = fs.readFileSync(photo('pier')).toString('base64');
    await page.evaluate(`(() => { const real = window.fetch.bind(window); const bytes = Uint8Array.from(atob(${JSON.stringify(b64)}), (c) => c.charCodeAt(0));
      window.fetch = async (input, init) => (String(typeof input === 'string' ? input : input.url) === ${JSON.stringify(link)}
        ? new Response(new Blob([bytes], { type: 'image/jpeg' }), { status: 200, headers: { 'content-type': 'image/jpeg' } }) : real(input, init)); })()`);
    await type(page, 'Last light from the end of the pier. ');
    await paste(page, link);
    await until(page, `document.querySelector('.attach-accept')`); await sleep(600);
    await click(page, '.attach-accept');
    await until(page, `document.querySelectorAll('.compose-thumb').length === 1`); await sleep(1200);
    await page.evaluate(`document.querySelectorAll('.compose-thumb img').forEach((i) => { i.src = 'data:image/jpeg;base64,' + ${JSON.stringify(b64)}; })`);
    await click(page, '.compose-media-toggle'); await sleep(900);
    await clip(page, CARD, 'memeify-link');
    await click(page, '.compose-media-toggle'); await sleep(400);
    await click(page, '.compose-thumb-meme');
    await caption(page);
    await click(page, '.meme-mode-btn', 'Adjust'); await sleep(900);
    await click(page, '[data-adjust-quick=sepia]'); await sleep(600);
    await page.evaluate(`(() => { const s = document.querySelector('[data-adjust=warmth]'); s.value = '30'; for (const t of ['input', 'change']) s.dispatchEvent(new Event(t, { bubbles: true })); })()`);
    await sleep(1500);
    await memeModal(page, 'memeify-adjust');
  },

  async 'sticky-dock'(open) {
    const { compose } = await open(WAIT_ON);
    const page = await compose({ height: 700 });
    await type(page, ['Supper at the end of the pier on Friday, if the weather holds.',
      'Bring a chair and something warm to drink. The grill is going from six and the lanterns go up at dusk.',
      'Last year the wind picked up around eight and we all moved to the lee side of the boathouse, which turned out to be the best seat in the place.',
      'If you can, bring a dish to share. I am doing grilled corn and a big salad, and Bea has promised the pumpkin bread.',
      'Kids are welcome. There is a rail, but keep an eye on the little ones near the steps.',
      'More details to follow once the forecast firms up.'].join('\n\n'));
    await sleep(800);
    await attach(page, photo('pier'));
    await S.caretToEnd(page);
    await page.press('Enter'); await page.press('Enter');
    await paste(page, 'https://pics.example/pier-at-dusk.jpg'); await sleep(1500);
    await page.evaluate(`window.scrollTo(0, 0)`); await sleep(500);
    await page.evaluate(`window.scrollTo(0, 230)`); await sleep(900);
    await full(page, 'compose-sticky-dock');
  },

  async countdown(open) {
    const { compose } = await open({ noteCountdown: true, noteCountdownSecs: 30 });
    const page = await compose();
    await type(page, 'Bring a jacket. The pier gets cold after sunset.'); await sleep(500);
    await click(page, '#compose-post'); await sleep(1500);
    await clip(page, CARD, 'compose-send-countdown');
  },

  async receipt(open) {
    const { compose } = await open(WAIT_OFF);
    const page = await compose();
    await type(page, 'Lanterns are up. See you Friday.'); await sleep(500);
    await click(page, '#compose-post');
    await until(page, `/is live/.test(document.querySelector('.compose-sheet').innerText)`); await sleep(800);
    await clip(page, CARD, 'compose-published-receipt');
  },

  async 'proof-of-work'(open) {
    const { x, compose } = await open(WAIT_OFF);
    await x.message({ type: 'SIDECAR_SET_SETTINGS', settings: { powBy: { [x.me]: 22 } } });
    const page = await compose();
    await type(page, 'This one carries a little proof of work.'); await sleep(500);
    await click(page, '#compose-post');
    // Luck can end the mining at once, and then there is nothing to show: run it again.
    await until(page, `/Stop mining/i.test(document.querySelector('.compose-sheet').innerText)`, 5000); await sleep(500);
    await clip(page, CARD, 'compose-proof-of-work');
  },

  async poll(open) {
    const { compose } = await open(WAIT_ON);
    const page = await compose();
    await mode(page, 'Poll');
    await type(page, 'Where should we eat on Friday?');
    for (const [i, choice] of ['The pier grill', 'Noodle bar', 'Cook at home'].entries()) {
      if (!(await page.evaluate(`document.querySelectorAll('.poll-option-input').length > ${i}`))) await click(page, '.poll-add-option');
      await sleep(150);
      await fill(page, '.poll-option-input', choice, i);
    }
    await sleep(600);
    await clip(page, CARD, 'compose-poll');
  },

  // Opened on a reply already begun, as a link to compose.html?reply= does.
  async reply(open) {
    const { x, lab, now, compose } = await open(WAIT_ON);
    const to = x.sign({ kind: 1, created_at: now() - 600, tags: [], content: LIGHTS }, 'bea');
    lab.seed(to);
    await x.message({ type: 'SIDECAR_SECRET_SET', store: 'drafts', value: { [x.me + '|r:' + to.id]: { text: '', media: [], savedAt: Date.now(), replyTo: { id: to.id, pubkey: to.pubkey, kind: 1, tags: [], content: to.content } } } });
    const page = await compose({}, '?reply=' + to.id);
    await until(page, `document.querySelector('.reply-target-kind')`);
    await type(page, 'The pier was lit for the guests. Come down next Friday.'); await sleep(1500);
    await clip(page, CARD, 'compose-reply');
  },

  async 'quoted-article'(open) {
    const { x, lab, now, compose } = await open(WAIT_ON);
    const cover = await new Promise((ok, no) => {
      const r = https.request(lab.blossom + '/upload', { method: 'PUT', rejectUnauthorized: false, headers: { 'content-type': 'image/jpeg' } }, (m) => {
        let d = ''; m.on('data', (c) => { d += c; }); m.on('end', () => { try { ok(JSON.parse(d).url); } catch (e) { no(e); } });
      });
      r.on('error', no); r.end(fs.readFileSync(photo('window')));
    });
    const article = x.sign({ kind: 30023, created_at: now() - 600, tags: [['d', 'window-open'], ['title', ARTICLE.title], ['summary', ARTICLE.summary], ['image', cover]], content: '## The case\n\nA window cracked open clears the smoke.' }, 'bea');
    lab.seed(article);
    const naddr = await x.evaluate(`'nostr:' + NostrTools.nip19.naddrEncode({ kind: 30023, pubkey: ${JSON.stringify(article.pubkey)}, identifier: 'window-open', relays: [${JSON.stringify(lab.relay)}] })`);
    await x.message({ type: 'SIDECAR_SECRET_SET', store: 'drafts', value: { [x.me]: { text: 'Cold evenings are the best reason to try this.\n\n' + naddr, media: [{ quote: naddr }], savedAt: Date.now() } } });
    const page = await compose({ height: 1300 });
    await until(page, `((i) => i && i.complete && i.naturalWidth > 0)(document.querySelector('.quote-block .article-face-cover'))`); await sleep(800);
    await clip(page, CARD, 'compose-quoted-article');
  },

  async drafts(open) {
    const { compose } = await open(WAIT_OFF);
    const page = await compose();
    await type(page, 'Notes for the pier supper: bring chairs, a thermos and the lantern.'); await sleep(1500);
    await mode(page, 'Poll');
    await type(page, 'Where should we eat on Friday?'); await sleep(1500);
    await mode(page, 'Article');
    await fill(page, '.lf-article .lf-title', ARTICLE.title); await sleep(1500);
    await mode(page, 'Note');
    await openDrafts(page);
    await clip(page, CARD, 'compose-saved-drafts');
  },

  async 'notes-on-hold'(open) {
    const { compose } = await open(WAIT_OFF);
    const page = await compose();
    const upload = async () => {
      await click(page, '.saved-draft-cloud'); await sleep(1500);
      await page.evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Use these relays')?.click()`); await sleep(4000);
    };
    const back = async () => { await click(page, '.compose-drafts-back'); await sleep(1200); };
    const fresh = async () => { await click(page, '.compose-drafts-new'); await sleep(1800); };
    await type(page, 'Notes for the pier supper: bring chairs, a thermos and the lantern.'); await sleep(1500);
    await openDrafts(page); await upload(); await back();
    await type(page, ' Also the good blankets.'); await sleep(1500);
    await openDrafts(page); await fresh();
    await type(page, 'Menu for Friday: grilled corn, a big salad, and the pumpkin bread.'); await sleep(1500);
    await openDrafts(page); await upload(); await back();
    await openDrafts(page); await fresh();
    await type(page, 'Shopping list: corn, limes, butter, a loaf from the bakery.'); await sleep(1500);
    await openDrafts(page);
    await clip(page, CARD, 'compose-notes-on-hold');
  },

  async 'article-form'(open) {
    const { compose } = await open(WAIT_OFF);
    const page = await compose({ height: 1300 });
    await mode(page, 'Article');
    for (const k of ['title', 'summary', 'body']) await fill(page, '.lf-article .lf-' + k, ARTICLE[k]);
    for (const topic of ['cooking', 'kitchen']) {
      await fill(page, '.lf-article .lf-chip-input', topic);
      await page.evaluate(`document.querySelector('.lf-article .lf-chip-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
    }
    await sleep(600);
    await clip(page, CARD, 'article-form');
  },

  async 'article-preview'(open) {
    const { compose } = await open(WAIT_OFF);
    const page = await compose({ height: 1500 });
    await mode(page, 'Article');
    for (const k of ['title', 'summary', 'body']) await fill(page, '.lf-article .lf-' + k, ARTICLE[k]);
    await attach(page, photo('window'), '.lf-article input[type=file]');
    await click(page, '.compose-tab', 'Preview'); await sleep(1800);
    await clip(page, CARD, 'article-preview');
  },

  async 'article-topics'(open) {
    const { compose } = await open(WAIT_OFF);
    const page = await compose({ height: 1300 });
    await mode(page, 'Article');
    await fill(page, '.lf-article .lf-title', ARTICLE.title);
    await fill(page, '.lf-article .lf-summary', ARTICLE.summary);
    await page.evaluate(`document.querySelector('.lf-article .lf-chip-input').focus()`);
    await paste(page, 'cooking, kitchen\nventilation, steam, smoke'); await sleep(1200);
    await page.evaluate(`document.querySelector('.lf-article .lf-chip-input').scrollIntoView({ block: 'center' })`); await sleep(400);
    await clip(page, '.lf-article .lf-summary, .lf-article .lf-chips', 'article-topics-paste', { pad: 24 });
  },

  async recipe(open) {
    const { compose } = await open(WAIT_OFF);
    const page = await compose({ height: 2500 });
    const FORM = '.lf-recipe-write:not(.lf-article-write)';
    const put = async (sel, text, nth = 0) => {
      await page.evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(FORM + ' ' + sel)})].at(${nth}); e.scrollIntoView({ block: 'center' }); e.focus(); })()`);
      await page.type(text); await sleep(120);
    };
    const add = async (sel, text, nth) => { await put(sel, text, nth); await page.press('Enter'); await sleep(400); };
    await mode(page, 'Recipe'); await sleep(300);
    await put('.lf-title', 'Pumpkin Bread');
    await put('.lf-summary', 'Moist, spiced and better the next day.');
    for (const [i, v] of ['20', '1 hr', '8'].entries()) await put('.lf-details input', v, i);
    for (const v of ['2 cups flour', '1 can pumpkin', '1 tsp cinnamon']) await add('.lf-list-input', v, 0);
    for (const v of ['Mix the dry ingredients.', 'Fold in the pumpkin.', 'Bake at 350°F for an hour.']) await add('.lf-list-input', v, -1);
    await put('.lf-notes', 'Use cold butter.\n\nRest it overnight.');
    await attach(page, photo('loaf'), FORM + ' .lf-images input[type=file]');
    await add('.lf-chip-input', 'Bread'); await sleep(700);
    await page.evaluate('window.scrollTo(0, 0)'); await sleep(300);
    await clip(page, CARD, 'recipe-form');
    await click(page, '.compose-tab', 'Preview'); await sleep(1800);
    await clip(page, CARD, 'recipe-preview');
    await click(page, '.compose-tab', 'Write'); await sleep(800);
    await put('.lf-chip-input', 'Br'); await sleep(900);
    await clip(page, `${FORM} .lf-chips, ${FORM} .lf-chip-hints`, 'recipe-category-suggestions', { pad: 18 });
  },

  // Reply from the page's right-click menu: the composer opens over the page itself.
  async 'reply-overlay'(open) {
    const { x, lab, now } = await open(WAIT_ON);
    const text = 'Does anyone want sourdough this weekend? I have a loaf to spare and a jar of the pumpkin butter.';
    const note = x.sign({ kind: 1, created_at: now() - 300, tags: [], content: text }, 'bea');
    lab.seed(note);
    const nevent = await x.evaluate(`NostrTools.nip19.neventEncode({ id: ${JSON.stringify(note.id)}, author: ${JSON.stringify(note.pubkey)}, relays: [${JSON.stringify(lab.relay)}] })`);
    const card = 'padding:18px 20px;border:1px solid #d8d2c5;border-radius:14px;background:#fff;margin-bottom:14px';
    const srv = http.createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><title>Feed</title><body style="font-family:system-ui;background:#f4f1ea;color:#1c1b1a;padding:40px;margin:0">
        <div style="max-width:620px;margin:0 auto"><h2 style="margin:0 0 20px">Home</h2>
        <article style="${card}"><strong>Beatrice</strong> <span style="color:#8a8578">· 5m</span><p style="line-height:1.5">${text}</p><a href="/notes/${nevent}">View note</a></article>
        <article style="${card}"><strong>Callum</strong> <span style="color:#8a8578">· 22m</span><p style="line-height:1.5">Pier supper is on for Friday. Bring a chair.</p></article></div>`);
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    try {
      const url = `http://127.0.0.1:${srv.address().port}/`;
      const page = await x.openPage(url);
      Object.assign(page, S.chromeAbilities(page));
      await page.viewport({ width: 1000, height: 760, scale: 1.3 }); await sleep(800);
      // Chrome hides a web page's address from the worker here, so the page is found as the open tab.
      await x.worker(`(async () => {
        const tab = (await chrome.tabs.query({})).find((t) => t.active && !/^(chrome-extension|about):/.test(t.url || ''));
        if (!tab) throw new Error('no page tab');
        startReply({ menuItemId: 'sidecar-reply-link', linkUrl: ${JSON.stringify(url + 'notes/' + nevent)}, pageUrl: ${JSON.stringify(url)} }, tab); })()`);
      let frame = null;
      for (let i = 0; i < 120 && !frame; i++) {
        const hit = (await x.targets()).find((t) => t.type === 'iframe' && String(t.url).includes('reply-overlay.html?overlay=1'));
        if (hit) frame = await x.attachTarget(hit.targetId); else await sleep(150);
      }
      if (!frame) throw new Error('the reply overlay did not open');
      await frame.waitFor(`(document.querySelector('#compose-reply-target .reply-target-name') || {}).textContent === 'Beatrice'`, 12000); await sleep(800);
      await fill(frame, '#compose-slot .compose-editor', 'Yes please! I will bring the butter.'); await sleep(1200);
      await full(page, 'reply-page-overlay');
    } finally { srv.close(); }
  },

  async 'panel-reply'(open) {
    const { x, lab, now, panel } = await open(WAIT_ON, { me: 'Tester', dev: false });
    const mine = x.sign({ kind: 1, created_at: now() - 7200, tags: [], content: 'Lanterns are up at the pier.' }, 'me');
    lab.seed(mine);
    lab.seed(x.sign({ kind: 1, created_at: now() - 600, tags: [['e', mine.id, '', 'root'], ['p', x.me]], content: LIGHTS }, 'bea'));
    const page = await panel();
    const button = `document.querySelector('#modal .notif-act[data-reply-note]')`;
    for (let i = 0; i < 12; i++) {
      await page.evaluate(`document.getElementById('notif-bell-btn').click()`); await sleep(1500);
      if (await page.evaluate(`!!${button}`)) break;
      await page.evaluate(`document.querySelector('#modal .modal-x')?.click()`); await sleep(800);
    }
    await page.evaluate(`${button}.click()`);
    await until(page, `document.querySelector('#modal .reply-target')`); await sleep(1000);
    await panelNote(page, 'The pier was lit for the guests. Come down next Friday.');
    await modal(page, 'panel-reply');
  },

  async 'panel-countdown'(open) {
    const { panel } = await open(WAIT_ON, { me: 'Tester', dev: false });
    const page = await panel();
    await page.evaluate(`document.getElementById('compose-note-btn').click()`); await sleep(1500);
    await panelNote(page, 'Bring a jacket. The pier gets cold after sunset.');
    await S.tidyPanel(page);
    await click(page, '#modal button.primary', 'Post');
    await until(page, `document.querySelector('#modal .countdown-ring')`); await sleep(3500);
    await modal(page, 'panel-send-countdown');
  },

  // Two drafts written "on the phone" wait on the relay, encrypted to the account as NIP-37 has it.
  async 'panel-drafts'(open) {
    const { x, lab, now, panel } = await open(WAIT_OFF, { me: 'Tester', dev: false });
    const ctx = vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, setTimeout, clearTimeout, console, URL });
    ctx.self = ctx.window = ctx.globalThis = ctx;
    vm.runInContext(fs.readFileSync(path.join(S.SIDECAR, 'nostr-tools.js'), 'utf8'), ctx);
    // The published test key of Sidecar's own test helper, never a real account.
    vm.runInContext(`{ const sk = new Uint8Array(32).fill(5); const ck = NostrTools.nip44.v2.utils.getConversationKey(sk, NostrTools.getPublicKey(sk)); this.enc = (s) => NostrTools.nip44.v2.encrypt(s, ck); }`, ctx);
    const n = now();
    lab.seed(x.sign({ kind: 10013, created_at: n - 9000, tags: [], content: ctx.enc(JSON.stringify([['relay', lab.relay]])) }, 'me'));
    for (const [i, [content, ago]] of [['Written on my phone, on the train: a first line for the post about the lanterns', 2100], ['Idea for the Sunday thread: what a draft is when it lives on a relay', 10800]].entries()) {
      lab.seed(x.sign({ kind: 31234, created_at: n - ago, tags: [['d', 'phone-' + i], ['k', '1'], ['expiration', String(n + 86400)]], content: ctx.enc(JSON.stringify({ kind: 1, created_at: n - ago, tags: [], content })) }, 'me'));
    }
    await x.message({ type: 'SIDECAR_SECRET_SET', store: 'drafts', value: { [x.me]: { text: 'Notes for the pier supper: bring chairs, a thermos and the lantern.', media: [], savedAt: Date.now() } } });
    const page = await panel();
    const press = (text) => page.evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(text)} && b.getBoundingClientRect().width)?.click()`);
    await page.evaluate(`document.getElementById('compose-note-btn').click()`); await sleep(1200);
    await press('Resume draft'); await sleep(1200);
    await click(page, '#modal .compose-drafts-btn'); await sleep(1500);
    await press('Check your relays');
    await until(page, `/Written on my phone/.test(document.querySelector('#modal').innerText)`); await sleep(1500);
    await modal(page, 'panel-saved-drafts');
  },
};
