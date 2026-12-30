'use strict';
// A real Sidecar extension against the editor lab's own relay and Blossom server, plus the few
// helpers the gallery shots share. Nothing leaves the machine: every other host maps to nowhere.
const fs = require('node:fs');
const path = require('node:path');

const EM = path.resolve(__dirname, '../..');
const SIDECAR = process.env.SIDECAR_ROOT;
const OUT = path.resolve(process.env.GALLERY_OUT || path.join(EM, 'results/gallery'));
const RAW = path.join(OUT, 'raw');
const photo = (name) => path.join(OUT, 'photos', name + '.jpg');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { startLab } = require(path.join(EM, 'lab/server.js'));
const { webStep, chromeAbilities } = require(path.join(EM, 'lib/web.js'));

const WAIT_ON = { noteCountdown: true, noteCountdownSecs: 15 };
const WAIT_OFF = { noteCountdown: false };

async function session(settings = WAIT_ON, { me = 'Gatsby', dev = true } = {}) {
  const { startExtension } = require(path.join(SIDECAR, 'test/helpers/real-extension.js'));
  const lab = await startLab();
  let x;
  try {
    x = await startExtension({
      chromeArgs: ['--ignore-certificate-errors', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
    });
  } catch (e) { await lab.close(); throw e; }
  const close = async () => { try { x.close(); } finally { await lab.close(); } };
  try {
    const now = () => Math.floor(Date.now() / 1000);
    await x.message({ type: 'SIDECAR_SET_RELAYS', relays: { [lab.relay]: { read: true, write: true } } });
    const profiles = { me: { name: me }, bea: { name: 'Beatrice', about: 'Pastry and long walks' }, cal: { name: 'Callum' } };
    for (const who of ['me', 'bea', 'cal']) {
      lab.seed(x.sign({ kind: 10002, created_at: now(), tags: [['r', lab.relay]], content: '' }, who));
      lab.seed(x.sign({ kind: 0, created_at: now(), tags: [], content: JSON.stringify(profiles[who]) }, who));
    }
    lab.seed(x.sign({ kind: 10063, created_at: now(), tags: [['server', lab.blossom]], content: '' }, 'me'));
    // Followed, so mention search finds them.
    lab.seed(x.sign({ kind: 3, created_at: now(), tags: [['p', x.bea], ['p', x.cal]], content: '' }, 'me'));
    await x.message({ type: 'SIDECAR_SET_SETTINGS', settings: { devReplyById: dev, showClientTag: false, nameSearch: 'follows', ...settings } });

    const open = async (url, { width = 760, height = 1100, scale = 1.3 } = {}) => {
      const page = await x.openPage(url);
      Object.assign(page, chromeAbilities(page));
      await page.viewport({ width, height, scale });
      await page.cdp('Page.bringToFront');
      return page;
    };
    const compose = async (size, query = '') => {
      const page = await open(`chrome-extension://${x.extId}/compose.html${query}`, size);
      await until(page, `!!document.querySelector('.compose-editor') && !document.documentElement.classList.contains('compose-booting')`);
      await sleep(1200);
      await page.evaluate(`(() => { const s = document.createElement('style'); s.textContent = '#compose-dev{display:none!important}'; document.head.appendChild(s); })()`);
      return page;
    };
    const panel = async () => {
      const page = await open(`chrome-extension://${x.extId}/sidepanel.html`, { width: 380, height: 780, scale: 2 });
      await sleep(4000);
      await tidyPanel(page);
      return page;
    };
    return { x, lab, now, open, compose, panel, close };
  } catch (e) { await close(); throw e; }
}

async function until(page, expr, ms = 20000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) if (await page.evaluate(`!!(${expr})`)) return;
  throw new Error('timed out waiting for ' + expr);
}

async function save(page, name, params = {}) {
  const shot = await page.cdp('Page.captureScreenshot', { format: 'png', ...params });
  fs.writeFileSync(path.join(RAW, name + '.png'), Buffer.from(shot.data, 'base64'));
}
// The window as it stands.
const full = (page, name) => save(page, name);
// Just the elements a selector matches, together, with some room around them.
async function clip(page, sel, name, { pad = 12, scale = 1.3 } = {}) {
  const r = await page.evaluate(`(() => { const q = [...document.querySelectorAll(${JSON.stringify(sel)})].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    return q.length ? { l: Math.min(...q.map((r) => r.left)), t: Math.min(...q.map((r) => r.top)), r: Math.max(...q.map((r) => r.right)), b: Math.max(...q.map((r) => r.bottom)), sx: scrollX, sy: scrollY } : null; })()`);
  if (!r) throw new Error('nothing on screen for ' + sel);
  const x = Math.max(0, r.l - pad); const y = Math.max(0, r.t - pad);
  await save(page, name, { clip: { x: x + r.sx, y: y + r.sy, width: r.r - r.l + 2 * pad, height: r.b - r.t + 2 * pad, scale } });
}

const caretToEnd = (page) => page.evaluate(`(() => { const ed = document.querySelector('.compose-editor'); ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
async function type(page, text) { await caretToEnd(page); await page.type(text); await sleep(150); }
async function clear(page) {
  await page.evaluate(`(() => { document.querySelector('.compose-editor').focus(); document.execCommand('selectAll'); document.execCommand('delete'); })()`);
  await sleep(150);
}
const paste = (page, text) => webStep(page, ['paste', { text }]);
// Click the first visible match, or the visible match with this exact text.
const click = (page, sel, text) => page.evaluate(`(() => {
  const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.getBoundingClientRect().width > 0 && (${JSON.stringify(text ?? null)} === null || b.textContent.trim() === ${JSON.stringify(text ?? null)}));
  if (!b) throw new Error('no ' + ${JSON.stringify(sel + ' ' + (text || ''))}); b.click(); })()`);
// Put text in a plain field at once.
const fill = (page, sel, text, nth = 0) => page.evaluate(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${nth}]; e.focus(); document.execCommand('insertText', false, ${JSON.stringify(text)}); e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
async function attach(page, file, sel = 'input[type=file][accept="image/*,video/*"]') {
  const { result } = await page.cdp('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(sel)})` });
  if (!result.objectId) throw new Error('no file field ' + sel);
  await page.cdp('DOM.setFileInputFiles', { files: [file], objectId: result.objectId });
  await sleep(2500);
}
const tidyPanel = (page) => page.evaluate(`[...document.querySelectorAll('button')].filter((b) => /^(Keep syncing|Got it|Not now)$/.test(b.textContent.trim()) && b.getBoundingClientRect().width).forEach((b) => b.click())`);

module.exports = { OUT, RAW, SIDECAR, WAIT_ON, WAIT_OFF, attach, caretToEnd, chromeAbilities, clear, click, clip, fill, full, paste, photo, session, sleep, tidyPanel, type, until };
