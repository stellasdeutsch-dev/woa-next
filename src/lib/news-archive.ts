// News archive: the taxonomy (src/lib/taxonomy.ts) applied to the site data in each language —
// topic and country lists with counts, labels, related stories and the "next step" under an article.
import { dataFor, type Story } from './data';
import { buildTaxonomy, topicsOf, countriesOf, countryMatchers, TOPICS, type TopicKey, type StoryTax } from './taxonomy';
import { navLabel, t, type Lang } from './i18n';
import { realFlag } from './site';

const cache = new Map<string, Map<string, StoryTax>>();
const pool = (lang: Lang, kind: 'news' | 'bp') => {
  const key = `${lang}:${kind}`;
  if (!cache.has(key)) { const D = dataFor(lang); cache.set(key, buildTaxonomy(lang, kind === 'news' ? D.news : D.practices, D.practices, D.noas)); }
  return cache.get(key)!;
};
export const taxFor = (lang: Lang) => pool(lang, 'news');
// any story: a news story by its path, a best practice by its own list, anything else from its words
export function taxOf(s: { path: string; title: string; excerpt?: string; date?: string | null }, lang: Lang): StoryTax {
  return pool(lang, 'news').get(s.path) ?? pool(lang, 'bp').get(s.path)
    ?? { topics: topicsOf(s, lang), countries: countriesOf(s, countryMatchers(dataFor(lang).noas, lang)), bp: false };
}

export const topicLabel = (key: TopicKey, lang: Lang) => { const tp = TOPICS.find(x => x.key === key)!; return navLabel(tp.href, tp.en, lang); };
// label shown on a story card: its first topic (on a topic's own page, the other one)
export function cardTopic(path: string, lang: Lang, skip?: string): string | null {
  const k = pool(lang, 'news').get(path)?.topics.find(x => x !== skip);
  return k ? topicLabel(k, lang) : null;
}

export const newsTopics = (lang: Lang) => {
  const T = [...taxFor(lang).values()];
  return TOPICS.map(tp => ({ key: tp.key, icon: tp.icon, label: topicLabel(tp.key, lang), n: T.filter(x => x.topics.includes(tp.key)).length })).filter(x => x.n > 0);
};
const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', es: 'es-ES' };
// countries named in at least one story, with the NOA Directory name in the page's language
export const newsCountries = (lang: Lang) => {
  const n = new Map<string, number>();
  for (const x of taxFor(lang).values()) for (const c of x.countries) n.set(c, (n.get(c) ?? 0) + 1);
  return (dataFor(lang).noas as any[]).filter(a => n.has(a.code.toLowerCase()))
    .map(a => ({ code: a.code.toLowerCase() as string, name: String(a.country).split(',')[0].trim(), n: n.get(a.code.toLowerCase())! }))
    .sort((a, b) => a.name.localeCompare(b.name, LOCALE[lang]));
};
export const countryName = (code: string, lang: Lang) => newsCountries(lang).find(c => c.code === code)?.name ?? code.toUpperCase();
export const newsByTopic = (lang: Lang, key: string) => dataFor(lang).news.filter(s => taxFor(lang).get(s.path)!.topics.includes(key as TopicKey));
export const newsByCountry = (lang: Lang, code: string) => dataFor(lang).news.filter(s => taxFor(lang).get(s.path)!.countries.includes(code));

// related: stories that share a country or a topic come first (a shared country counts most, the broad "NOAs" topic least;
// stories the original page linked as related count too), newest first; then the latest stories
export function relatedFor(story: Story, lang: Lang, kind: 'news' | 'bp', n = 3): Story[] {
  const list = kind === 'news' ? dataFor(lang).news : dataFor(lang).practices;
  const me = taxOf(story, lang);
  const editorial = new Set((story.related ?? []).map(h => h.replace('{{BASE}}', '')));
  const score = (s: Story) => {
    const x = taxOf(s, lang);
    let v = x.countries.some(c => me.countries.includes(c)) ? 3 : 0;
    for (const k of x.topics) if (me.topics.includes(k)) v += k === 'noas' ? 0.5 : 2;
    if (editorial.has(s.path)) v += 1.5;
    return v;
  };
  const others = list.filter(s => s.path !== story.path);
  const ranked = others.map(s => ({ s, v: score(s) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v || (b.s.date ?? '').localeCompare(a.s.date ?? '')).map(x => x.s);
  const out = ranked.slice(0, n);
  for (const s of others) { if (out.length >= n) break; if (!out.includes(s)) out.push(s); }
  return out;
}

// one next step under an article, chosen by what the story is about: a programme page for its topic,
// else the NOA Directory entry of the first country it names, else Best Practices or NOAs. Text = that page's menu label.
export type NextStep = { href: string; label: string; icon: string; flag?: { src: string; w: number; h: number } };
const PROGRAMMES: TopicKey[] = ['grants', 'oly', 'health', 'wof', 'oly-house', 'ofl'];
export function nextStep(story: Story, lang: Lang, kind: 'news' | 'bp'): NextStep | null {
  const x = taxOf(story, lang);
  const topic = (k: TopicKey): NextStep => {
    const tp = TOPICS.find(y => y.key === k)!;
    return { href: tp.href, label: k === 'oly' ? t(lang).registerOly : topicLabel(k, lang), icon: tp.icon };
  };
  const prog = x.topics.find(k => PROGRAMMES.includes(k));
  if (prog) return topic(prog);
  const code = x.countries.find(c => (dataFor(lang).noas as any[]).some(a => a.code.toLowerCase() === c));
  if (code) {
    const name = String((dataFor(lang).noas as any[]).find(a => a.code.toLowerCase() === code).country).split(',')[0].trim();
    const f = realFlag(code, 18);
    return { href: `/noas/noa-directory/${code.toLowerCase()}/`, label: `${navLabel('/noas/noa-directory/', 'NOA Directory', lang)}${lang === 'fr' ? ' : ' : ': '}${name}`, icon: 'directory', flag: f ?? undefined };
  }
  if (x.topics.includes('bp') && kind === 'news') return topic('bp');
  if (x.topics.includes('noas')) return topic('noas');
  return null;
}
