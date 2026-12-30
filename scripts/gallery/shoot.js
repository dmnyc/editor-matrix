'use strict';
// Retakes the Sidecar pictures in the README's gallery. See README.md beside this file.
//   SIDECAR_ROOT=/path/to/sidecar node scripts/gallery/shoot.js [group…] [--write]
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const args = process.argv.slice(2);
const write = args.includes('--write');
const S = require('./session.js');
const shots = require('./shots.js');
const names = args.filter((a) => a !== '--write');
const unknown = names.filter((n) => !shots[n]);
if (!S.SIDECAR || unknown.length) {
  console.error(unknown.length ? 'No such group: ' + unknown.join(', ') : 'Set SIDECAR_ROOT to a Sidecar checkout.');
  console.error('Groups: ' + Object.keys(shots).join(' '));
  process.exit(2);
}

const PHOTOS = {
  pier: 'https://unsplash.com/photos/3HUIfGKE2ew/download?force=true&w=1800',
  loaf: 'https://unsplash.com/photos/g79dN23gW1g/download?force=true&w=1800',
  window: 'https://images.unsplash.com/photo-1761964699603-876224da990f?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
};
async function getPhotos() {
  await Promise.all(Object.entries(PHOTOS).filter(([n]) => !fs.existsSync(S.photo(n))).map(async ([n, url]) => {
    const r = await fetch(url);
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error(`photo ${n}: ${r.status}`);
    fs.writeFileSync(S.photo(n), Buffer.from(await r.arrayBuffer()));
  }));
}

// PNG to the gallery's webp: cut where a picture is part of a longer shot, no wider than `w`.
const MENU = { y: 285, h: 790 };
const CUTS = {
  'compose-more-options': [['compose-more-options', MENU]],
  'compose-countdown-setting': [['compose-countdown-setting', MENU]],
  'recipe-form': [['recipe-form-top', { y: 0, h: 1530 }], ['recipe-form-lists', { y: 1480 }]],
};
const WIDTH = { 'panel-reply': 680, 'panel-send-countdown': 680, 'panel-saved-drafts': 720 };
function convert(raw) {
  const png = path.join(S.RAW, raw + '.png');
  const head = fs.readFileSync(png).subarray(16, 24);
  const [w, h] = [head.readUInt32BE(0), head.readUInt32BE(4)];
  return (CUTS[raw] || [[raw, { y: 0 }]]).map(([name, { y, h: cut }]) => {
    const max = WIDTH[name] || 1000;
    execFileSync('cwebp', ['-quiet', '-q', '86', '-m', '6', '-crop', 0, y, w, Math.min(cut || h, h - y), ...(w > max ? ['-resize', max, 0] : []), png, '-o', path.join(S.OUT, name + '.webp')].map(String));
    return name + '.webp';
  });
}

async function run(name) {
  const opened = [];
  const open = async (...a) => { const s = await S.session(...a); opened.push(s); return s; };
  let timer;
  try {
    await Promise.race([shots[name](open), new Promise((_, no) => { timer = setTimeout(() => no(new Error('took over 150 seconds')), 150000); })]);
    console.log('ok   ' + name);
    return true;
  } catch (e) {
    console.log(`FAIL ${name}: ${e.message}`);
    return false;
  } finally {
    clearTimeout(timer);
    for (const s of opened) await s.close().catch(() => {});
  }
}

(async () => {
  fs.rmSync(S.RAW, { recursive: true, force: true });
  for (const d of [S.RAW, path.join(S.OUT, 'photos')]) fs.mkdirSync(d, { recursive: true });
  await getPhotos();
  const queue = names.length ? names : Object.keys(shots);
  const failed = [];
  await Promise.all([1, 2, 3].map(async () => { for (let n; (n = queue.shift());) if (!(await run(n))) failed.push(n); }));
  const made = fs.readdirSync(S.RAW).map((f) => path.basename(f, '.png')).flatMap(convert);
  if (write && !failed.length) for (const f of made) fs.copyFileSync(path.join(S.OUT, f), path.join(__dirname, '../../docs/gallery/sidecar', f));
  console.log(`${made.length} pictures in ${S.OUT}${write && !failed.length ? ', copied to docs/gallery/sidecar' : ''}`);
  if (failed.length) console.log('Failed: ' + failed.join(' ') + (write ? ' (nothing copied)' : ''));
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
