// RSS feed of the latest 30 news items in each language: /rss.xml, /fr/rss.xml, /es/rss.xml (linked from <head> in Base.astro)
import type { APIRoute } from 'astro';
import { dataFor } from '../../lib/data';
import { url } from '../../lib/site';
import { LANG_PARAMS, pageLang, t, L, navLabel, type Lang } from '../../lib/i18n';

export function getStaticPaths() { return LANG_PARAMS; }

const RSS_LANG: Record<Lang, string> = { en: 'en-gb', fr: 'fr-fr', es: 'es-es' };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// excerpts are plain text; a stray tag or entity from the original site is reduced to text
const plain = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const rfc822 = (iso: string) => new Date(`${iso}T00:00:00Z`).toUTCString();

export const GET: APIRoute = ({ params, site }) => {
  const lang = pageLang(params); const tr = t(lang);
  const abs = (p: string) => new URL(url(p), site).href;
  const items = [...dataFor(lang).news].filter(n => n.date).sort((a, b) => (a.date! < b.date! ? 1 : a.date! > b.date! ? -1 : 0)).slice(0, 30);
  const title = `${navLabel('/news/', 'News', lang)} – ${tr.org}`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(title)}</title>
<link>${esc(abs(L('/news/', lang)))}</link>
<atom:link href="${esc(abs(L('/rss.xml', lang)))}" rel="self" type="application/rss+xml"/>
<description>${esc(title)}</description>
<language>${RSS_LANG[lang]}</language>
${items[0] ? `<lastBuildDate>${rfc822(items[0].date!)}</lastBuildDate>\n` : ''}${items.map(n => {
    const link = esc(abs(n.path));
    const desc = plain(n.excerpt || '');
    return `<item><title>${esc(plain(n.title))}</title><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${rfc822(n.date!)}</pubDate>${desc ? `<description>${esc(desc)}</description>` : ''}</item>`;
  }).join('\n')}
</channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
