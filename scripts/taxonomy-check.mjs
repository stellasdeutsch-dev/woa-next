// Checks the news taxonomy (src/lib/taxonomy.ts) on the real data, without a build:
//   node scripts/taxonomy-check.mjs            counts per topic and country in each language, 20 random examples
//   node scripts/taxonomy-check.mjs oly en 50  every story of one topic in one language (first 50)
// It also compares French and Spanish stories with their English original (src/data/xlang.json): a topic found
// in one language and not in the other shows where the word lists differ.
import fs from 'node:fs';
import { buildTaxonomy, TOPICS } from '../src/lib/taxonomy.ts';
const read = f => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const sfx = { en: '', fr: '.fr', es: '.es' };
const tax = {}, news = {};
for (const l of ['en', 'fr', 'es']) {
  news[l] = read('news' + sfx[l]);
  tax[l] = buildTaxonomy(l, news[l], read('practices' + sfx[l]), read('noas' + sfx[l]));
}
const [topic, lang = 'en', max = 1000] = process.argv.slice(2);
if (topic) {
  const hits = news[lang].filter(s => tax[lang].get(s.path).topics.includes(topic));
  console.log(`${topic} (${lang}): ${hits.length}`);
  for (const s of hits.slice(0, +max)) console.log(`  ${s.date} ${s.title}  [${tax[lang].get(s.path).topics.join(', ')}]`);
  process.exit(0);
}
for (const l of ['en', 'fr', 'es']) {
  const T = [...tax[l].values()];
  const per = TOPICS.map(t => `${t.key} ${T.filter(x => x.topics.includes(t.key)).length}`).join(' · ');
  const withC = T.filter(x => x.countries.length).length, codes = new Set(T.flatMap(x => x.countries));
  console.log(`${l}: ${T.length} stories · no topic ${T.filter(x => !x.topics.length).length} · two topics ${T.filter(x => x.topics.length === 2).length} · best practice ${T.filter(x => x.bp).length} · with a country ${withC} (${codes.size} countries)`);
  console.log(`   ${per}`);
}
// agreement with the English original
const xl = read('xlang');
for (const l of ['fr', 'es']) {
  const diff = {};
  let pairs = 0;
  for (const [p, en] of Object.entries(xl[l])) {
    const a = tax[l].get(p), e = tax.en.get(en); if (!a || !e) continue; pairs++;
    for (const k of new Set([...a.topics, ...e.topics])) if (a.topics.includes(k) !== e.topics.includes(k)) (diff[k] ??= []).push(`${a.topics.includes(k) ? l : 'en'} only: ${news.en.find(s => s.path === en).title}`);
  }
  console.log(`\n${l} vs en (${pairs} pairs): ` + Object.entries(diff).map(([k, v]) => `${k} ${v.length}`).join(' · '));
  for (const [k, v] of Object.entries(diff)) for (const x of v.slice(0, 4)) console.log(`   ${k}: ${x}`);
}
// 20 random English examples with topics (fixed seed so the list is the same on every run)
let seed = Number(process.env.SEED || 7); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const withT = news.en.filter(s => tax.en.get(s.path).topics.length);
console.log('\n20 random English stories with a topic:');
for (let i = 0; i < 20; i++) { const s = withT[Math.floor(rnd() * withT.length)]; const x = tax.en.get(s.path); console.log(`  [${x.topics.join(', ')}]${x.countries.length ? ' {' + x.countries.join(',') + '}' : ''} ${s.title}`); }
