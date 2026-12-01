// Section pages (parallel version): lists built only from content already on the site.
// Every title and sentence comes from src/data (pages, news, noas); only service words come from site.json ui.
import fs from 'node:fs';
import * as cheerio from 'cheerio';
import { dataFor, type Page, type Story } from './data';
import { type Lang, t as uiFor, stripLang } from './i18n';
import { countryStories } from './countries';

const T = (s: string) => s.replace(/\s+/g, ' ').trim();
const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', es: 'es-ES' };

// ---------- files: format and size ----------
export type FileInfo = { ext: string; size: string };
const local = (href: string) => decodeURI(href.replace('{{BASE}}', '').replace(/[?#].*$/, ''));
export const fileExists = (href: string) => { try { return fs.statSync('public' + local(href)).isFile(); } catch { return false; } };
export function fileInfo(href: string, lang: Lang): FileInfo | null {
  let bytes = 0;
  try { bytes = fs.statSync('public' + local(href)).size; } catch { return null; }
  const ui = uiFor(lang) as Record<string, string>;
  const kb = bytes / 1024;
  const size = kb < 1000
    ? `${Math.max(1, Math.round(kb)).toLocaleString(LOCALE[lang])} ${ui.sxKB}`
    : `${(kb / 1024).toLocaleString(LOCALE[lang], { maximumFractionDigits: 1, minimumFractionDigits: 1 })} ${ui.sxMB}`;
  const ext = (local(href).match(/\.([a-z0-9]+)$/i)?.[1] || '').toUpperCase();
  return { ext, size };
}
const isDocHref = (h: string) => /\.(pdf|docx?|xlsx?|pptx?|zip)$/i.test(local(h));
// link texts that only point ("click here", "ici", "Download the Declaration") are not titles
const POINTER = /^(please\s+)?(click|here|ici|aqu[ií]|cliquer|veuillez|haga|download|t[ée]l[ée]charger|descargar)\b/i;
const goodText = (s: string) => s.length >= 13 && s.length <= 80 && !POINTER.test(s);

// ---------- continents: ISO 3166 code -> UN M49 region (Africa, Americas, Asia, Europe, Oceania) ----------
const M49: Record<string, string> = {};
const put = (region: string, codes: string) => codes.split(' ').forEach(c => { M49[c] = region; });
put('africa', 'DZ AO BJ BW BI CM CV CI CD EG GQ SZ GH GW KE LS LR MG MW ML MR MU NA NG RW ST SN SC SL ZA TG UG TZ ZM ZW');
put('americas', 'AR AW BB BM BR CA CL CO CR SV GD GT GY HN JM MX PA PY PE PR US VE VG');
// UN M49 puts Cyprus, Georgia, Türkiye and Palestine in Western Asia; Chinese Taipei and Hong Kong in Eastern Asia
put('asia', 'AF KH TW CY GE HK IN ID JP MY MV MN NP PS PH KR SA SG LK TH TR');
put('europe', 'BE BG HR CZ DK FR DE GB GR HU IS IE IT LV LI LT MT MC ME NL PL PT MD SK SI ES SE CH UA');
put('oceania', 'AU CK FJ NZ PW PG');
export const CONTINENTS = ['africa', 'americas', 'asia', 'europe', 'oceania'] as const;
export const continentOf = (code: string) => M49[code.toUpperCase()] ?? '';
export const continentLabel = (key: string, lang: Lang) => (uiFor(lang) as Record<string, string>)['sx' + key[0].toUpperCase() + key.slice(1)] ?? key;

// ---------- one NOA: its stories and best practices ----------
export function noaContent(code: string, lang: Lang) {
  const D = dataFor(lang);
  const practices = countryStories(code, D.practices, lang);
  // every best practice is also published in News with the same title and date: News lists the rest
  const twin = new Set(practices.map(p => `${p.title.trim()}|${p.date}`));
  const news = countryStories(code, D.news, lang).filter(n => !twin.has(`${n.title.trim()}|${n.date}`));
  return { practices, news };
}

// ---------- Grants: dates from the page's own "Important Dates" table ----------
const MONTHS: Record<string, number> = {};
['january february march april may june july august september october november december',
  'janvier février mars avril mai juin juillet août septembre octobre novembre décembre',
  'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre']
  .forEach(row => row.split(' ').forEach((m, i) => { MONTHS[m] = i; }));
// "April 2026" -> the whole of April; "30 June 2026, 17:00 CET" -> that day
export function parseWhen(s: string): { start: Date; end: Date } | null {
  const low = s.toLowerCase();
  const m = low.match(/(?:(\d{1,2})\s+(?:de\s+)?)?([a-zà-ÿ]+)\s+(?:de\s+)?(\d{4})/);
  if (!m || MONTHS[m[2]] === undefined) return null;
  const y = +m[3], mo = MONTHS[m[2]];
  if (m[1]) { const d = +m[1]; return { start: new Date(Date.UTC(y, mo, d)), end: new Date(Date.UTC(y, mo, d, 23, 59, 59)) }; }
  return { start: new Date(Date.UTC(y, mo, 1)), end: new Date(Date.UTC(y, mo + 1, 0, 23, 59, 59)) };
}
export type GrantKind = 'open' | 'close' | 'results' | '';
export const grantKind = (what: string): GrantKind =>
  /\b(close|fermeture|cierre)\b/i.test(what) ? 'close'
    : /\b(open|ouverture|comienza)\b/i.test(what) ? 'open'
      : /\b(result|annonce|anuncio)/i.test(what) ? 'results' : '';
export function grantsDates(lang: Lang) {
  const $ = cheerio.load(dataFor(lang).page('/noas/grants/').body);
  const rows = $('table').first().find('tr').map((_, tr) => ({ when: T($(tr).find('td').eq(0).text()), what: T($(tr).find('td').eq(1).text()) })).get().filter(r => r.when && r.what);
  const items = rows.map(r => ({ ...r, kind: grantKind(r.what), at: parseWhen(r.when) }));
  const opens = items.filter(i => i.kind === 'open' && i.at);
  const close = items.find(i => i.kind === 'close' && i.at) ?? null;
  return { items, firstOpen: opens.length ? opens.reduce((a, z) => (z.at!.start < a.at!.start ? z : a)) : null, close };
}
// funded projects: news about awarded grants, picked on the English titles and followed to the French / Spanish
// translation of the same story (xlang); a story that has no English twin is checked on its own title
const FUNDED_EN = /\b(awarded|awardees|awards more grants|now funded|grants announced|grants programme supports|grants to impact|use WOA grants|with WOA grant|grant helps)\b/i;
const FUNDED_LOCAL: Record<Lang, RegExp> = {
  en: FUNDED_EN,
  fr: /(subventions?.*(accordées|décernées|lauréats|attributions|profitent|se servent|favorise|aide la mise))|recevoir une subvention/i,
  es: /^(?!.*otorgarán).*subsidios?.*(otorgó|otorga |reciben|recibieron|beneficiarios|adjudican|utiliza|usan|ayudan)|se otorgó|se adjudican/i,
};
// translated news <-> English story (made by scripts/xlang.mjs; optional, as in data.ts)
const XL_FILES = import.meta.glob('../data/xlang.json', { eager: true, import: 'default' }) as Record<string, any>;
const XL = (XL_FILES['../data/xlang.json'] ?? { fr: {}, es: {} }) as Record<'fr' | 'es', Record<string, string>>;
export function fundedProjects(lang: Lang): Story[] {
  const en = new Set(dataFor('en').news.filter(n => /grant/i.test(n.title) && FUNDED_EN.test(n.title) && !/to be awarded/i.test(n.title)).map(n => n.path));
  return dataFor(lang).news.filter(n => {
    if (lang === 'en') return en.has(n.path);
    const twin = XL[lang][n.path];
    return twin ? en.has(twin) : FUNDED_LOCAL[lang].test(n.title);
  });
}

// ---------- OLY: what happens after registering, quoted from the 2017 launch story ----------
// "All applicants will receive a WOA certificate honouring their achievements." (news 983 and its translations)
const OLY_LAUNCH = '/news/983/';
const CERT_RX: Record<Lang, RegExp> = { en: /[^.]*\bapplicants will receive a WOA certificate[^.]*\./i, fr: /[^.]*\brecevront un certificat de la WOA[^.]*\./i, es: /[^.]*\bsolicitantes recibirán un certificado de la WOA[^.]*\./i };
export function olyAfterRegister(lang: Lang): { sentences: string[]; source: Story } | null {
  const D = dataFor(lang);
  const story = lang === 'en' ? D.news.find(n => n.path.includes(OLY_LAUNCH)) : D.news.find(n => (XL[lang][n.path] ?? '').includes(OLY_LAUNCH));
  if (!story) return null;
  const text = T(cheerio.load(story.body).root().text());
  const m = text.match(CERT_RX[lang]);
  return m ? { sentences: [m[0].trim()], source: story } : null;
}

// ---------- About: governance documents already on the site ----------
export type GovDoc = { href: string; title: string; year: string; kind: string; info: FileInfo; source?: Story };
const GOV_KIND = (h: string) => (/noa_guide\//.test(h) ? '' : /constitu|statuts|estatutos/i.test(h) ? 'constitution' : /strategic_plan/i.test(h) ? 'strategic' : /audit/i.test(h) ? 'audit' : /joint-declaration/i.test(h) ? 'declaration' : '');
// the year written in the file name ("2013_2016" -> "2013–2016"); the 2012 file's first page reads "In force as from 2011"
const YEAR_FROM_DOC: Record<string, string> = { '120424_woa_constitution.pdf': '2011' };
const yearOf = (h: string) => {
  const f = local(h).split('/').pop()!;
  if (YEAR_FROM_DOC[f]) return YEAR_FROM_DOC[f];
  const r = f.match(/((?:19|20)\d{2})[_-]((?:19|20)\d{2})/); if (r) return `${r[1]}–${r[2]}`;
  return f.match(/(?:19|20)\d{2}/g)?.pop() ?? '';
};
export function governanceDocs(lang: Lang): GovDoc[] {
  const D = dataFor(lang);
  const found = new Map<string, { labels: string[]; texts: string[]; source?: Story }>();
  const add = (href: string, o: { label?: string; text?: string; source?: Story }) => {
    if (!GOV_KIND(href) || !isDocHref(href) || !fileExists(href)) return;
    const e = found.get(href) ?? { labels: [], texts: [] };
    if (o.label) e.labels.push(T(o.label));
    if (o.text) e.texts.push(T(o.text));
    if (o.source && !e.source) e.source = o.source;
    found.set(href, e);
  };
  // About and its tabs: the side-column downloads, with their labels
  for (const p of D.pages.filter(p => /^\/woa\/about\//.test(stripLang(p.path)))) for (const d of p.downloads) add(d.href, { label: d.label });
  // news: links in the text (the oldest story that links a file is its source)
  for (const n of [...D.news].reverse()) {
    const $ = cheerio.load(n.body);
    $('a[href]').each((_, a) => { add($(a).attr('href')!, { text: $(a).text(), source: n }); });
  }
  const ORDER = ['constitution', 'strategic', 'audit', 'declaration'];
  const out: GovDoc[] = [];
  for (const [href, e] of found) {
    const info = fileInfo(href, lang); if (!info) continue;
    // title: the label the site gives the file, else a descriptive link text, else the title of the story that links it
    const title = e.labels[0] ?? e.texts.find(goodText) ?? e.source?.title ?? '';
    if (!title) continue;
    out.push({ href, title, year: yearOf(href), kind: GOV_KIND(href), info, source: e.labels.length ? undefined : e.source });
  }
  return out.sort((a, z) => ORDER.indexOf(a.kind) - ORDER.indexOf(z.kind) || z.year.localeCompare(a.year));
}

// ---------- NOA Guide: every downloadable file in the chapters ----------
export type GuideDoc = { href: string; title: string; chapter: { label: string; href: string }; info: FileInfo };
export function guideDownloads(lang: Lang): GuideDoc[] {
  const D = dataFor(lang);
  const tabs = D.page('/noas/noa-guide/').tabs.slice(1).filter(t => !/\/best-practices\/$/.test(t.href));
  const seen = new Map<string, GuideDoc>();
  const texts = new Map<string, string[]>();
  const labels = new Map<string, string>();
  const chapterOf = new Map<string, { label: string; href: string }>();
  for (const t of tabs) {
    const path = t.href.replace('{{BASE}}', '');
    const p: Page | undefined = D.pages.find(x => x.path === path);
    if (!p) continue;
    const ch = { label: t.label, href: t.href };
    const note = (href: string) => { if (!/\/library\/noa_guide\//.test(href) || !isDocHref(href)) return false; if (!chapterOf.has(href)) chapterOf.set(href, ch); return true; };
    for (const d of p.downloads) if (note(d.href) && !labels.has(d.href)) labels.set(d.href, T(d.label));
    const $ = cheerio.load(p.body);
    $('a[href]').each((_, a) => { const h = $(a).attr('href')!; if (($(a).hasClass('doc') || isDocHref(h)) && note(h)) texts.set(h, [...(texts.get(h) ?? []), T($(a).text())]); });
  }
  for (const [href, ch] of chapterOf) {
    // the label in the chapter's download list (as on olympians.org), else a descriptive link text from the chapter
    const title = labels.get(href) ?? (texts.get(href) ?? []).find(goodText);
    const info = title ? fileInfo(href, lang) : null;
    if (title && info) seen.set(href, { href, title, chapter: ch, info });
  }
  return [...seen.values()];
}
