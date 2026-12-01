// News taxonomy derived from the stories' own words (title + summary), no new texts:
// - topics: a small fixed list, each one an existing section of the site (its label is that section's menu label);
// - countries: NOA Directory country names (in the story's language) named in the title or summary;
// - best practice: the story is also published in Best Practices (same title and date).
// Pure functions only (no site data imports), so scripts/taxonomy-check.mjs can run them with plain Node.
import type { Lang } from './i18n';

export type TopicKey = 'oly' | 'grants' | 'health' | 'wof' | 'oly-house' | 'ofl' | 'bp' | 'noas';
// order = priority when scores tie, and the order of the chips
export const TOPICS: { key: TopicKey; href: string; en: string; icon: string }[] = [
  { key: 'oly', href: '/olympians/oly/', en: 'OLY', icon: 'oly' },
  { key: 'grants', href: '/noas/grants/', en: 'Grants', icon: 'grant' },
  { key: 'health', href: '/olympians/health/', en: 'Health', icon: 'health' },
  { key: 'wof', href: '/olympians/wof/', en: 'WOF', icon: 'forum' },
  { key: 'oly-house', href: '/oly-house/', en: 'OLY House', icon: 'house' },
  { key: 'ofl', href: '/olympians/olympians-for-life/', en: 'Olympians for Life', icon: 'life' },
  { key: 'bp', href: '/best-practices/', en: 'Best Practices', icon: 'practice' },
  { key: 'noas', href: '/noas/', en: 'NOAs', icon: 'directory' },
];
export const TOPIC_KEYS = TOPICS.map(t => t.key);

type Rule = RegExp | ((text: string) => boolean);
// "OLY" the programme, not "OLY" after an Olympian's name ("Jacques Rogge OLY"); "OLY House" is its own topic
const OLY_NEXT = /^\s*(?:certificat|ceremon|cérémonie|ceremonia|Day|Journée|Día|Arts|post-?nomin|title|titre|título|status|statut|registration|inscription|registro|sign|presentation|présentation|recognition|letters|lettres|letras|initiative|initiative|iniciativa|celebration|party|ranks|opportunit|Games)/iu;
const olyProgramme = (text: string) => {
  for (const m of text.matchAll(/(?<![\p{L}-])OLY(?![\p{L}-])/gu)) {
    const after = text.slice(m.index! + 3);
    if (/^\s*(?:House|Hub)\b/.test(after)) continue;
    const before = text.slice(0, m.index!).trimEnd();
    const prev = before.match(/(\S+)$/)?.[1] ?? '';
    if (!prev || /[|:.!?]$/.test(prev)) return true; // starts a title or a sentence
    if (OLY_NEXT.test(after)) return true;
    if (/^[\p{Ll}«“"‘(]/u.test(prev) && !/\)$/.test(prev)) return true; // "honoured with OLY", "le titre OLY"
    if (/^(?:WOA|Association|Associação)[’']s$/u.test(prev)) return true;
  }
  return false;
};

const RULES: Record<Lang, Record<TopicKey, Rule[]>> = {
  en: {
    oly: [olyProgramme, /post-?nominal/i],
    grants: [/\bgrants?\b/i],
    health: [/health study|long[- ]term health|health of Olympians|Olympians[’']? health|mental health|\bFIMS\b|concussion|osteoarthritis/i],
    wof: [/World Olympians Forum/i, /\bWOF\b/],
    'oly-house': [/OLY House/i],
    ofl: [/Olympians? for Life/i],
    bp: [/Olympic Day/i, /best practices?/i],
    noas: [/\bNOAs?\b/, /National Olympians? Associations?|(?<!World )Olympians[’']? Associations?/i],
  },
  fr: {
    oly: [olyProgramme, /post-?nomina/i],
    grants: [/\bsubventions?\b/i, /\bgrants?\b/i], // « bourse » is a scholarship, not a WOA Grant
    health: [/[ée]tude (?:historique )?sur la sant[ée]|sant[ée] (?:à long terme )?des Olympiens|sant[ée] mentale|\bFIMS\b|commotion|arthrose/i],
    wof: [/Forum mondial des Olympiens/i, /\bWOF\b/],
    'oly-house': [/OLY House|Maison OLY/i],
    ofl: [/Olympians? for Life|Olympiens? (?:for|pour la) (?:Life|Vie)\b/i],
    bp: [/Journ[ée]e olympique/i, /bonnes? pratiques?|meilleures? pratiques?/i],
    noas: [/\bNOAs?\b|\bANOs?\b/, /associations? (?:(?!mondiale)[\p{L}-]+ )?(?:des |d[’'])Olympiens/iu],
  },
  es: {
    oly: [olyProgramme, /post-?nomina|posnomina/i],
    grants: [/\bsubvenci(?:ón|on|ones)\b|\bsubsidios?\b/i, /\bgrants?\b/i], // « beca » is a scholarship, not a WOA Grant
    health: [/estudio [^.|]{0,40}salud|salud a largo plazo|salud de los (?:atletas )?olímpicos|salud mental|\bFIMS\b|conmoci[oó]n|artrosis/i],
    wof: [/Foro Mundial de (?:los )?(?:Atletas )?Olímpicos|Foro Olímpico Mundial|Foro Internacional de Atletas de la WOA/i, /\bWOF\b/],
    'oly-house': [/OLY House|Casa OLY/i],
    ofl: [/Olympians? for Life|Olímpicos para toda la vida/i],
    bp: [/D[ií]a Ol[ií]mpico/i, /buenas? pr[aá]cticas?|mejores pr[aá]cticas/i],
    noas: [/\bNOAs?\b|\bANAOs?\b/, /Asociaci[oó]n(?:es)? (?:(?!mundial)[\p{L}]+ )?de (?:los )?(?:Atletas )?Ol[ií]mpicos/iu],
  },
};

const hit = (rules: Rule[], text: string) => rules.some(r => (typeof r === 'function' ? r(text) : r.test(text)));
const textOf = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// 0–2 topics: a word in the title counts double; a story also published in Best Practices gets that topic
export function topicsOf(story: { title: string; excerpt?: string }, lang: Lang, isPractice = false): TopicKey[] {
  const title = textOf(story.title), ex = textOf(story.excerpt || '');
  const scored = TOPICS.map((t, i) => {
    let s = (hit(RULES[lang][t.key], title) ? 2 : 0) + (hit(RULES[lang][t.key], ex) ? 1 : 0);
    if (t.key === 'bp' && isPractice) s += 3;
    return { k: t.key, s, i };
  }).filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i);
  return scored.slice(0, 2).map(x => x.k);
}

// Countries: every NOA Directory country named in the title or summary (in order of first mention).
// A name inside a longer one ("Guinea" in "Papua New Guinea") does not count separately.
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export type CountryRx = { code: string; name: string; rx: RegExp };
// other names the stories use for a directory country (only for finding it; the directory name is what is shown)
const ALIASES: Record<Lang, Record<string, string[]>> = {
  en: { cv: ['Cabo Verde'], kr: ['Korea'], md: ['Moldova'], us: ['USA', 'United States', 'U.S.'], tz: ['Tanzania'], gb: ['GB'], cz: ['Czech'] },
  fr: { kr: ['Corée'], md: ['Moldavie', 'Moldova'], us: ['États-Unis', 'USA'], tz: ['Tanzanie'] },
  es: { kr: ['Corea'], md: ['Moldavia', 'Moldova'], us: ['Estados Unidos', 'EE. UU.', 'EE.UU.'], tz: ['Tanzania'] },
};
const wordRx = (name: string) => new RegExp(`(^|[^\\p{L}])${fold(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'gu');
export const countryMatchers = (noas: { code: string; country: string }[], lang: Lang): CountryRx[] => noas.flatMap(n => {
  const name = String(n.country).split(',')[0].trim(), code = n.code.toLowerCase();
  return [...(name.length > 3 ? [{ code, name, rx: wordRx(name) }] : []), ...(ALIASES[lang][code] ?? []).map(a => ({ code, name: a, rx: wordRx(a) }))];
});
export function countriesOf(story: { title: string; excerpt?: string }, matchers: CountryRx[]): string[] {
  // the WOA Patron's title ("HSH Prince Albert II of Monaco") does not make a story about Monaco
  const t = fold(textOf(`${story.title} | ${story.excerpt || ''}`)).replace(/\b(?:prince|princesse|principe)\b[^|.]{0,30}?\b(?:of|de)\s+monaco\b/g, ' ');
  const spans: { code: string; a: number; z: number }[] = [];
  for (const c of matchers) for (const m of t.matchAll(c.rx)) { const a = m.index! + m[1].length; spans.push({ code: c.code, a, z: a + fold(c.name).length }); }
  const kept = spans.filter(s => !spans.some(o => o !== s && o.a <= s.a && o.z >= s.z && o.z - o.a > s.z - s.a));
  kept.sort((x, y) => x.a - y.a);
  return [...new Set(kept.map(s => s.code))];
}

export type StoryTax = { topics: TopicKey[]; countries: string[]; bp: boolean };
const norm = (s: string) => s.trim().replace(/\s+/g, ' ');
// taxonomy of every story in one language, keyed by path
export function buildTaxonomy(lang: Lang, news: { path: string; title: string; date?: string | null; excerpt?: string }[], practices: { title: string; date?: string | null }[], noas: { code: string; country: string }[]): Map<string, StoryTax> {
  const bpKeys = new Set(practices.map(p => `${norm(p.title)}|${p.date}`));
  const m = countryMatchers(noas, lang);
  return new Map(news.map(s => {
    const bp = bpKeys.has(`${norm(s.title)}|${s.date}`);
    return [s.path, { topics: topicsOf(s, lang, bp), countries: countriesOf(s, m), bp }];
  }));
}
