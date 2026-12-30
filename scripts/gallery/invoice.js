'use strict';
// A syntactically valid BOLT11 invoice for display only: made-up payment hash and signature, real bech32 checksum.
const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function polymod(v) { const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1;
  for (const x of v) { const b = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((b >>> i) & 1) c ^= G[i]; } return c; }
const hrpExpand = (h) => [...[...h].map((c) => c.charCodeAt(0) >> 5), 0, ...[...h].map((c) => c.charCodeAt(0) & 31)];
function toWords(bytes) { const out = []; let acc = 0, bits = 0; for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; out.push((acc >> bits) & 31); } acc &= (1 << bits) - 1; } if (bits) out.push((acc << (5 - bits)) & 31); return out; }
const num = (n, len) => { const w = []; for (let i = 0; i < len; i++) { w.unshift(n & 31); n = Math.floor(n / 32); } return w; };
function tag(type, words) { return [CHARSET.indexOf(type), ...num(words.length, 2), ...words]; }
function make({ amount = '2100u', memo, expiry = 86400, now = Math.floor(Date.now() / 1000) }) {
  const hrp = 'lnbc' + amount;
  const hash = toWords(require('node:crypto').createHash('sha256').update(memo + now).digest());
  const data = [...num(now, 7), ...tag('p', hash), ...tag('d', toWords(Buffer.from(memo))), ...tag('x', num(expiry, 2).filter((v, i, a) => i || v || a[1] > 31 ? true : true)),
    ...toWords(require('node:crypto').randomBytes(65)).slice(0, 103), 0];
  const sigPad = data.length; void sigPad;
  const pm = polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ 1;
  const chk = [0, 1, 2, 3, 4, 5].map((i) => (pm >>> (5 * (5 - i))) & 31);
  return hrp + '1' + [...data, ...chk].map((v) => CHARSET[v]).join('');
}
module.exports = { make };
if (require.main === module) console.log(make({ memo: 'Friday supper, two seats' }));
