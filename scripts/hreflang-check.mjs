// hreflang check over dist/: every alternate must exist and must list this page back. Usage: node scripts/hreflang-check.mjs
import fs from 'node:fs'; import path from 'node:path';
const SITE = 'https://stellasdeutsch-dev.github.io/woa-next';
const files = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!/^(pagefind|_astro|_img)$/.test(f)) walk(p); } else if (f === 'index.html') files.push(p); } }; walk('dist');
const urlOf = f => SITE + '/' + path.relative('dist', path.dirname(f)).split(path.sep).filter(Boolean).join('/') + (path.dirname(f) === 'dist' ? '' : '/');
const alts = new Map();
for (const f of files) { const h = fs.readFileSync(f, 'utf8'); if (/http-equiv="refresh"/.test(h)) continue; alts.set(decodeURI(urlOf(f)), [...h.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]+)"/g)].map(m => [m[1], decodeURI(m[2])])); }
let pairs = 0, missing = 0, oneWay = 0, noSelf = 0; const ex = [];
for (const [u, list] of alts) {
  if (list.length && !list.some(([, h]) => h === u)) { noSelf++; if (ex.length < 6) ex.push('no self: ' + u); }
  for (const [l, h] of list) { if (l === 'x-default' || h === u) continue; pairs++;
    const back = alts.get(h); if (!back) { missing++; if (ex.length < 6) ex.push('missing: ' + u + ' -> ' + h); continue; }
    if (!back.some(([, x]) => x === u)) { oneWay++; if (ex.length < 6) ex.push('one-way: ' + u + ' -> ' + h); } }
}
console.log(`pages ${alts.size}, hreflang pairs ${pairs}, missing targets ${missing}, one-way ${oneWay}, without self ${noSelf}`); ex.forEach(e => console.log('  ' + e));
process.exit(missing + oneWay + noSelf ? 1 : 0);
