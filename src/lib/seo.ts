// Search and link-preview data for <head> (Base.astro): structured data (JSON-LD), Open Graph / X card details,
// the RSS link of each language and prefetch rules. Nothing here is shown on the page.
import { url, BASE, SOCIAL, EMAIL, imgOk, imgSize } from './site';
import { dataFor } from './data';
import { type Lang, t, L, navLabel, stripLang, fmtDateL } from './i18n';

export type Crumb = { label: string; href?: string };
export const OG_LOCALE: Record<Lang, string> = { en: 'en_GB', fr: 'fr_FR', es: 'es_ES' };
// default share image when a page has no photo of its own (the logo card, 600×315)
const DEFAULT_IMAGE = { path: '/images/og-image-logo.jpg', w: 600, h: 315 };
const LOGO = { path: '/images/world-olympians-association-logo-v2.png', w: 622, h: 724 };

type Input = {
  lang: Lang; title: string; description: string; canonicalHref: string; current: string; site: URL;
  image?: string | null; published?: string | null; crumbs?: Crumb[]; type?: string;
  alternates: { l: Lang; href: string }[];
};

const abs = (p: string, site: URL) => new URL(url(p), site).href;
// JSON inside <script>: "<" written as < so a title can never close the tag
const ldString = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

export function seoHead(o: Input) {
  const tr = t(o.lang);
  const ownImage = !!o.image && imgOk(o.image);
  const size = ownImage ? imgSize(o.image) : { w: DEFAULT_IMAGE.w, h: DEFAULT_IMAGE.h };
  const image = { url: ownImage ? new URL(o.image!, o.site).href : abs(DEFAULT_IMAGE.path, o.site), w: size?.w, h: size?.h, own: ownImage };
  const isArticle = (o.type === 'News' || o.type === 'Best Practice') && !!o.published;
  const isHome = stripLang(o.current) === '/' || o.current === '';
  const home = abs(L('/', o.lang), o.site);
  const orgId = home + '#organization';
  const org = { '@type': 'Organization', '@id': orgId, name: tr.org, url: home, logo: { '@type': 'ImageObject', url: abs(LOGO.path, o.site), width: LOGO.w, height: LOGO.h } };

  const graph: Record<string, unknown>[] = [];
  if (isHome) {
    const en = t('en').org;
    graph.push({ ...org, ...(tr.org !== en ? { alternateName: en } : {}), email: EMAIL, sameAs: SOCIAL.map(s => s.href) });
    graph.push({ '@type': 'WebSite', '@id': home + '#website', name: tr.org, url: home, inLanguage: o.lang, publisher: { '@id': orgId } });
  }
  if (isArticle) {
    graph.push({
      '@type': 'NewsArticle', headline: o.crumbs?.at(-1)?.label ?? o.title, description: o.description, inLanguage: o.lang,
      datePublished: o.published, ...(image.own ? { image: [image.url] } : {}),
      author: { '@type': 'Organization', name: tr.org, url: home }, publisher: org,
      mainEntityOfPage: { '@type': 'WebPage', '@id': o.canonicalHref },
    });
  }
  // breadcrumbs as shown on the page: Home, then each step; the last step (this page) needs no link
  if (o.crumbs?.length) {
    const steps: Crumb[] = [{ label: tr.home, href: L('/', o.lang) }, ...o.crumbs];
    const items = steps.filter((c, i) => c.href || i === steps.length - 1)
      .map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, ...(c.href ? { item: abs(L(c.href, o.lang), o.site) } : {}) }));
    if (items.length > 1) graph.push({ '@type': 'BreadcrumbList', itemListElement: items });
  }

  const others = o.alternates.length > 1 ? o.alternates.filter(a => a.l !== o.lang).map(a => OG_LOCALE[a.l]) : [];
  return {
    image,
    ogType: isArticle ? 'article' : 'website',
    published: isArticle ? o.published! : undefined,
    twitterCard: image.own ? 'summary_large_image' : 'summary',
    siteName: tr.org,
    locale: OG_LOCALE[o.lang],
    localeAlternates: others,
    jsonLd: graph.length ? ldString({ '@context': 'https://schema.org', '@graph': graph }) : undefined,
    rss: { href: url(L('/rss.xml', o.lang)), title: `${navLabel('/news/', 'News', o.lang)} – ${tr.org}` },
    // Chromium prefetches a page of this site when the pointer rests on its link; files (PDF, Word, images) have no trailing slash and are left out
    speculation: JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: [`${BASE}/`, `${BASE}/*/`] }, { not: { selector_matches: '[download], [target=_blank], [rel~=nofollow]' } }] }, eagerness: 'moderate' }] }),
  };
}

// <title> for pages whose original title is the same as another page's in that language (Google wants each title to name its page).
// Only words already on the site are added: the year in the address, the section name, or the article's date.
export function seoTitle(kind: 'page' | 'news' | 'bp', item: { path: string; title: string; section?: string; date?: string | null }, lang: Lang) {
  const D = dataFor(lang);
  const key = (t: string) => t.trim().toLowerCase();
  const same = (s: { title: string }) => key(s.title) === key(item.title);
  if (kind === 'news') {
    if (D.news.filter(same).length > 1 && item.date) return `${item.title} – ${fmtDateL(item.date, lang)}`;
    return item.title;
  }
  if (kind === 'page') {
    // pages whose title is a news title point to that article (canonical) and are not counted; the News and Best Practices lists are
    const newsTitles = new Set(D.news.map(n => key(n.title)));
    const lists = [{ path: '/news/', title: navLabel('/news/', 'News', lang) }, { path: '/best-practices/', title: navLabel('/best-practices/', 'Best Practices', lang) }];
    const twins = [...D.pages, ...lists].filter(p => same(p) && !newsTitles.has(key(p.title)) && !/^\/(fr|es)\/actions\/events\//.test(p.path));
    if (twins.length > 1) {
      const yearOf = (p: string) => p.match(/\/(\d{4})\/$/)?.[1];
      const y = yearOf(item.path);
      if (y && !item.title.includes(y)) return `${item.title} ${y}`;
      // the section name only when the year does not already tell the pages apart
      if (twins.filter(p => !yearOf(p.path)).length > 1 && item.section && item.section !== item.title) return `${item.title} – ${item.section}`;
    }
  }
  return item.title;
}
