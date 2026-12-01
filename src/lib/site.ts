import * as cheerio from 'cheerio';
import { timelineVisual, agendaVisual } from './visual-extra';
import { visualize, foldLongRuns } from './visual';
import fs from 'node:fs';
import { type Lang, t as uiFor, ALL_LANGS } from './i18n';
import { dataFor } from './data';

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = (p: string) => (/^(https?:|mailto:|tel:|#)/.test(p) ? p : BASE + (p.startsWith('/') ? p : '/' + p));
export const ORIGIN = 'https://olympians.org';

// Navigation: four sections; item labels as on olympians.org. Top items open the section landings.
export type NavItem = { label: string; href: string; icon?: string; children?: NavItem[] };
// menu, social links and contact email come from src/data/site.json (edited in the CMS)
import SITE from '../data/site.json';
import VIDEO_DATA from '../data/videos.json';
export const NAV: NavItem[] = SITE.nav;
export const SOCIAL: { label: string; href: string; icon: string }[] = SITE.social;
export const EMAIL: string = SITE.email;

export const b = (s: string | null | undefined) => (s ?? '').replaceAll('{{BASE}}', BASE);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const fmtDate = (iso?: string | null) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export const slugify = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

// titles and covers of the videos come from 11 · Videos in the CMS (src/data/videos.json)
const VIDEOS = VIDEO_DATA as Record<string, { title: string | null; cover: string | null }>;
const attr = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export function videoHtml(id: string, lang: Lang = 'en') {
  const v = VIDEOS[id];
  const cover = v?.cover ? b(v.cover) : fs.existsSync(`public/yt/${id}.jpg`) ? `${BASE}/yt/${id}.jpg` : '';
  const thumb = cover ? `<img src="${cover}" alt="" loading="lazy" onerror="this.remove()">` : '';
  const label = uiFor(lang).playVideo + (v?.title ? `: ${v.title}` : '');
  return `<div class="video"><button type="button" class="video-btn" data-yt="${id}" aria-label="${attr(label)}">${thumb}<span class="video-play"><svg class="icon"><use href="#i-play"/></svg></span></button></div>`;
}

export type Toc = { id: string; text: string }[];

// Forms from the original markup (label, control, <br>) -> fields in a compact grid: each label with its control,
// short personal fields (names, email, phone, dates) two in a row, checkboxes as one group. Text inside the form stays full width.
const HALF = /name|first|last|e-?mail|phone|tel|date/i;
const NOT_HALF = /position|organi[sz]|venue|title|project|company|user/i;
export function tidyFormHtml(html: string, lang: Lang = 'en') { const $ = cheerio.load(`<div id="r">${html}</div>`, null, false); tidyForms($, $('#r'), lang); return $('#r').html()!; }
const plainText = (t: string) => t.replace(/\s+/g, ' ').replace(/[:*\s]+$/, '').trim();
const htmlText = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// fields whose own label already says they are optional ("Optionally, explain…") get no extra "(optional)"
const SAYS_OPTIONAL = /^\s*(optionally|optional|facultati|en option|optionnel|opcional)/i;
// hidden fields of the imported forms that people must not fill in (anti-spam traps of the original site)
const TRAP_NAME = /^(control|management|captcha)$/i;
// autocomplete and keyboard by field name or label (WCAG 1.3.5); "tel" accepts any format, so international numbers fit
const AUTOFILL: [RegExp, string, string?][] = [
  [/first.?name|given|pr[ée]nom/i, 'given-name'],
  [/last.?name|surname|nom de famille|apellido/i, 'family-name'],
  [/^(your.?name|name|nom|nombre)$/i, 'name'],
  [/e-?mail|courriel|correo/i, 'email', 'email'],
  [/phone|t[ée]l[ée]phone|tel[ée]fono/i, 'tel', 'tel'],
  [/^(organi[sz]ation|organisation|organización|company.?name)$/i, 'organization'],
];
function tidyForms($: cheerio.CheerioAPI, r: cheerio.Cheerio<any>, lang: Lang = 'en') {
  const ids = new Set<string>(r.find('[id]').map((_, e) => $(e).attr('id')).get());
  const uniq = (base: string) => { let id = base; for (let k = 2; ids.has(id); k++) id = `${base}-${k}`; ids.add(id); return id; };
  // service texts for the page script (messages, "(optional)", day / month / year…), in the page language
  const ui = uiFor(lang) as unknown as Record<string, string>;
  const formText = Object.fromEntries(Object.entries(ui).filter(([k]) => k.startsWith('form')));
  const privacyHref = url(lang === 'en' ? '/privacy-policy/' : `/${lang}/privacy-policy/`);
  r.find('form').each((_, f) => {
    const $f = $(f);
    // the page script checks the answers and shows its own messages (GOV.UK error summary) instead of the browser's bubbles
    $f.attr('novalidate', '').attr('data-msg', JSON.stringify(formText));
    // an imported anti-spam field ("Leave this field empty", "Control", "Management") is hidden from view, keyboard and screen readers, at the end of the form
    $f.find('label').filter((_, l) => /leave this field empty/i.test($(l).text())).each((_, l) => {
      const $l = $(l); const $i = $f.find(`[id="${$l.attr('for') || ''}"]`).first();
      const hp = $('<div class="hp-field" aria-hidden="true"></div>');
      $f.append(hp); hp.append($l); if ($i.length) hp.append($i.attr('tabindex', '-1').attr('autocomplete', 'off'));
    });
    $f.find('input[type=text], input:not([type])').filter((_, i) => TRAP_NAME.test($(i).attr('name') || '') && !$(i).closest('.hp-field').length).each((_, i) => {
      const $i = $(i); let lab = $i.prev(); while (lab.is('br')) lab = lab.prev();
      const hp = $('<div class="hp-field" aria-hidden="true"></div>');
      $f.append(hp); if (lab.is('label') && !lab.find('input,select,textarea').length) hp.append(lab); hp.append($i.attr('tabindex', '-1').attr('autocomplete', 'off'));
    });
    $f.find('input').filter((_, i) => /e-?mail/i.test($(i).attr('name') || '') && /^(text|)$/.test($(i).attr('type') || '')).attr('type', 'email');
    // a group of checkboxes with "required" on its first box only would demand that box; the page script checks "at least one" instead
    const groups = new Map<string, any[]>();
    $f.find('input[type=checkbox][name]').each((_, c) => { const n = $(c).attr('name')!; groups.set(n, [...(groups.get(n) || []), c]); });
    for (const [, boxes] of groups) if (boxes.length > 1 && boxes.some(b => $(b).attr('required') !== undefined)) { boxes.forEach(b => $(b).removeAttr('required')); $(boxes[0]).attr('data-group-required', ''); }
    // a form with nothing required (Contact) still needs a way to answer: its email field and its only message box are required
    if (!$f.find('[required]').length) { $f.find('input[type=email]').first().attr('required', ''); const ta = $f.find('textarea'); if (ta.length === 1) ta.attr('required', ''); }
    // date of birth: three short boxes (day, month, year) instead of three lists, same names for the server (GOV.UK date input)
    $f.find('select[name="DoB_Day"]').each((_, d) => {
      const ul = $(d).closest('ul'); if (!ul.length) return;
      let lab = ul.prev(); while (lab.is('br')) lab = lab.prev();
      if (!lab.is('label')) return;
      const req = ul.find('select[required]').length > 0 ? ' required' : '';
      const id = uniq('f-dob');
      const fs = $(`<fieldset class="field field-date" data-date aria-describedby="${id}-hint"></fieldset>`);
      fs.append($('<legend></legend>').html(lab.html() || ''));
      fs.append(`<p class="field-hint" id="${id}-hint">${htmlText(ui.formDobHint)}</p>`);
      const row = $('<div class="date-input"></div>');
      ([['DoB_Day', ui.formDay, 'bday-day', 'day'], ['DoB_Month', ui.formMonth, 'bday-month', 'month'], ['DoB_Year', ui.formYear, 'bday-year', 'year']] as const).forEach(([name, label, ac, part]) => {
        row.append(`<div class="date-part date-${part}"><label for="${id}-${part}">${htmlText(label)}</label><input type="text" id="${id}-${part}" name="${name}" inputmode="numeric" autocomplete="${ac}" spellcheck="false"${req}></div>`);
      });
      fs.append(row);
      lab.before(fs); lab.remove(); ul.remove();
    });
    // photos: one picker for several files instead of Photo1..Photo4; the page script sends them as Photo1..Photo4 again
    const photos = $f.find('input[type=file]').filter((_, i) => /^photo\d+$/i.test($(i).attr('name') || ''));
    if (photos.length) {
      const first = photos.first();
      const prefix = String(first.attr('name')).replace(/\d+$/, '');
      const req = photos.toArray().some(p => $(p).attr('required') !== undefined);
      photos.slice(1).remove();
      first.removeAttr('name').attr('id', first.attr('id') || uniq('f-photos')).attr('multiple', '').attr('accept', 'image/jpeg,image/png').attr('data-files', prefix)
        .attr('data-max', '4').attr('data-max-size', String(5 * 1024 * 1024));
      if (req) first.attr('required', '');
    }
    // groups of radios / checkboxes with their question -> fieldset with the question as legend
    const choice = new Map<string, any[]>();
    $f.find('input[type=checkbox][name], input[type=radio][name]').each((_, c) => { const n = $(c).attr('name')!; choice.set(n, [...(choice.get(n) || []), c]); });
    for (const [, inputs] of choice) {
      if (inputs.length < 2) continue;
      const labels = inputs.map(i => $(i).closest('label'));
      if (labels.some(l => !l.length)) continue;
      const ul = labels[0].closest('ul');
      const inUl = ul.length > 0 && labels.every(l => l.closest('ul').is(ul));
      if (!inUl && !labels.every(l => l.parent().is(labels[0].parent()))) continue;
      let q = (inUl ? ul : labels[0]).prev(); while (q.is('br')) q = q.prev();
      if (!q.is('label') || q.find('input,select,textarea').length) continue;
      const fs = $('<fieldset class="field field-choice"></fieldset>');
      fs.append($('<legend></legend>').html(q.html() || ''));
      q.before(fs); q.remove();
      if (inUl) fs.append(ul.addClass('choice-list'));
      else { const box = $('<div class="choice-list"></div>'); labels.forEach(l => box.append(l)); fs.append(box); }
      // an "Other…" box right after the group belongs to it
      let nx = fs.next(); while (nx.is('br')) nx = nx.next();
      if (nx.is('input[type=text]') && !nx.attr('id')) fs.append(nx);
    }
    $f.find('label').each((_, l) => {
      const $l = $(l);
      if ($l.closest('.hp-field, .field-date').length) return;
      if ($l.find('input,select,textarea').length) { $l.addClass('field-check'); return; }
      let next = $l.next();
      while (next.is('br')) { const n = next.next(); next.remove(); next = n; }
      if (!next.is('input,select,textarea') && !(next.is('ul') && next.find('select').length && !next.find('label').length)) return;
      const key = `${next.attr('name') || ''} ${next.attr('autocomplete') || ''} ${$l.text()}`;
      const half = next.is('input') && /^(text|email|tel|date|)$/.test(next.attr('type') || '') && HALF.test(key) && !NOT_HALF.test(key);
      const field = $(`<div class="field${half ? ' field-half' : ''}"></div>`);
      $l.before(field); field.append($l, next);
      // the label names its control (screen readers, clicking the label focuses the field); date parts get their own names
      const ctrls = next.is('ul') ? next.find('select') : next;
      const base = 'f-' + (String(ctrls.first().attr('name') || $l.text()).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'field');
      let id = base; for (let k = 2; ids.has(id); k++) id = `${base}-${k}`; ids.add(id);
      $l.attr('id', `${id}-label`);
      ctrls.each((k, c) => { const $c = $(c); if (!$c.attr('id')) $c.attr('id', k ? `${id}-${k + 1}` : id); if (k) { const o = plainText($c.find('option').first().text()); $c.attr('aria-label', o ? `${plainText($l.text())} ${o}` : plainText($l.text())); } });
      $l.attr('for', ctrls.first().attr('id'));
    });
    $f.find('br').remove();
    // controls left without a label ("Other" boxes, extra photo uploads): named by their placeholder or the field above
    $f.find('input,select,textarea').each((_, c) => {
      const $c = $(c); const t = $c.attr('type');
      if (['hidden', 'submit', 'button', 'checkbox', 'radio'].includes(t || '') || $c.attr('aria-label') || $c.closest('label').length) return;
      const id = $c.attr('id'); if (id && $f.find(`label[for="${id}"]`).length) return;
      const prevLabel = $c.prevAll('.field, ul').first().find('label').first().text() || $c.parent().prevAll('.field').first().find('label').first().text() || $f.find('.field label').last().text();
      const name = $c.attr('placeholder') || plainText(prevLabel);
      if (name) $c.attr('aria-label', name);
    });
    // autocomplete and the right keyboard: names, email, phone (any format), organisation, country
    $f.find('input, select').each((_, c) => {
      const $c = $(c); const type = $c.attr('type') || 'text';
      if ($c.closest('.hp-field').length || ['hidden', 'submit', 'button', 'checkbox', 'radio', 'file', 'date'].includes(type) || $c.closest('.field-date').length) return;
      const ac = $c.attr('autocomplete');
      if ($c.is('select')) { if (!ac && ($c.find('option').length > 30 || /country/i.test($c.attr('name') || ''))) $c.attr('autocomplete', 'country-name'); return; }
      const id = $c.attr('id');
      const labEl = id ? $f.find(`label[for="${id}"]`).first().clone() : null;
      labEl?.find('em, i').remove();
      const label = labEl ? plainText(labEl.text()) : '';
      const name = $c.attr('name') || '';
      const hit = AUTOFILL.find(([re]) => re.test(name)) || AUTOFILL.find(([re]) => re.test(label));
      if (!hit) return;
      const [, token, kind] = hit;
      if (!ac || ac === 'tel-national') $c.attr('autocomplete', token);
      if (kind && /^(text|)$/.test($c.attr('type') || '')) $c.attr('type', kind);
    });
    // required vs optional, one rule for every form (GOV.UK): only optional questions say "(optional)"; consent boxes stay as they are
    $f.find('.field, .field-date, .field-choice').each((_, q) => {
      const $q = $(q);
      if ($q.closest('.hp-field').length || $q.parents('.field').length) return;
      const ctrls = $q.find('input, select, textarea').not('[type=hidden]');
      if (!ctrls.length || ctrls.filter('[required], [data-group-required]').length) return;
      const lab = $q.is('fieldset') ? $q.children('legend').first() : $q.children('label').first();
      if (!lab.length || SAYS_OPTIONAL.test(lab.text())) return;
      const mark = $(`<span class="optional">${htmlText(ui.formOptional)}</span>`);
      const hint = lab.children('em, i').first();
      if (hint.length) { hint.before(mark); mark.after(' '); } else lab.append(' ', mark);
    });
    // who receives the answers, with a link to the privacy policy: one line above the send button
    const send = $f.find('button[type=submit], button:not([type]), input[type=submit]').last();
    if (send.length && ui.formPrivacy) {
      const [before, after = ''] = ui.formPrivacy.split('{link}');
      send.before(`<p class="form-privacy">${htmlText(before)}<a href="${privacyHref}">${htmlText(ui.privacy)}</a>${htmlText(after)}</p>`);
    }
    // long forms keep a draft in the browser tab (page script)
    if ($f.find('input, select, textarea').not('[type=hidden], [type=submit], [type=button], [type=checkbox], [type=radio], .hp-field *').length > 12) $f.attr('data-draft', '');
    // runs of fields, checkboxes and the button (directly in the form or in a fieldset) -> one grid
    $f.find('fieldset').add($f).each((_, box) => {
      const kids = $(box).children().toArray();
      let grid: any = null;
      for (const k of kids) {
        const $k = $(k);
        const inGrid = $k.is('.field, .field-check, .form-privacy, button, input[type=submit]') || ($k.is('ul') && $k.find('.field').length > 0);
        if (!inGrid) { grid = null; continue; }
        if (!grid) { grid = $('<div class="form-grid"></div>'); $k.before(grid); }
        grid.append($k);
      }
    });
    // a short field without a short neighbour takes the whole row
    $f.find('.form-grid').each((_, g) => {
      const items = $(g).children().toArray();
      for (let i = 0; i < items.length; i++) {
        if (!$(items[i]).hasClass('field-half')) continue;
        if ($(items[i + 1]).hasClass('field-half')) { i++; continue; }
        $(items[i]).removeClass('field-half');
      }
    });
  });
}

// links from the original text: a stray quote before "mailto:", renamed files, new tabs that can't reach back
export function fixLinks($: cheerio.CheerioAPI, r: cheerio.Cheerio<any>) {
  r.find('a[href]').each((_, a) => {
    const $a = $(a); let h = $a.attr('href')!;
    if (/[“”"]mailto:\/?$/.test(h) && /^\S+@\S+$/.test($a.text().trim())) h = 'mailto:' + $a.text().trim();
    h = h.replace(/^[\s"'“”‘’]+/, '').replace(/\/library\/noa_guide\/noa_start_up_guide\.pdf$/, '/library/noa_guide/noa_start_up_guide_en.pdf');
    $a.attr('href', h);
    if ($a.attr('target') === '_blank' && !/noopener/.test($a.attr('rel') || '')) $a.attr('rel', (($a.attr('rel') || '') + ' noopener').trim());
  });
}

// ---------- Accessibility (next): link names ----------
// Links from the original text that say only "here" / "ici" / "aquí", or show only a picture, get a name screen readers can use:
// the title of the page they open, the row of the table they sit in, the document's file name, the nearest heading, or the website.
// The visible words stay exactly as in the source; the extra words are visually hidden (and kept out of the search index).
const VAGUE = /^(click here|here|ici|cliquez ici|cliquer ici|clique ici|aqu[ií]|(haga |haz )?(click|clic|clik) aqu[ií]|pinche aqu[ií]|view|afficher|voir|ver|read more|lire la suite|leer m[aá]s|lee m[aá]s|learn more|en savoir plus|ver m[aá]s|more|plus|m[aá]s)$/i;
const DOC_FILE = /\.(pdf|docx?|xlsx?|pptx?|zip|jpe?g|png|gif|webp)$/i;
let titleMap: Map<string, string> | null = null;
const titles = () => {
  if (titleMap) return titleMap;
  const m = new Map<string, string>();
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  for (const l of ALL_LANGS) {
    m.set(l === 'en' ? '/' : `/${l}/`, uiFor(l).org);
    for (const n of navFor(l)) { m.set(n.href, n.label); for (const c of n.children || []) m.set(c.href, c.label); }
    const d = dataFor(l);
    for (const x of [...d.pages, ...d.news, ...d.practices]) if (x.title && !/^(news|nouvelles|noticias)$/i.test(x.title.trim())) m.set(x.path, clean(x.title));
  }
  for (const l of ALL_LANGS) for (const r of dataFor(l).redirects) if (!m.has(r.from) && m.has(r.to)) m.set(r.from, m.get(r.to)!);
  return (titleMap = m);
};
// "/woa-next/fr/news/12/x/#top" -> title of that page on this site, if it is one of ours
export const pageTitleOf = (href: string) => {
  let p = href.replace(/[?#].*$/, '');
  if (/^https?:\/\/(www\.)?olympians\.org\//i.test(p)) p = p.replace(/^https?:\/\/(www\.)?olympians\.org/i, '');
  if (!p.startsWith('/')) return undefined;
  if (BASE && (p === BASE || p.startsWith(BASE + '/'))) p = p.slice(BASE.length) || '/';
  if (DOC_FILE.test(p)) return undefined;
  if (!p.endsWith('/')) p += '/';
  return titles().get(p);
};
const fileLabel = (href: string) => {
  let f = href.replace(/[?#].*$/, '').split('/').pop() || '';
  try { f = decodeURIComponent(f); } catch {}
  f = f.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/\.original$/i, '').replace(/[-_](l|t|s|m|lg|sm|large|small|thumb|original)$/i, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return f ? f.charAt(0).toUpperCase() + f.slice(1) : '';
};
const hostLabel = (href: string) => { try { return new URL(href).hostname.replace(/^www\./, ''); } catch { return ''; } };
const nearestHeading = ($: cheerio.CheerioAPI, el: any, root: any) => {
  for (let cur = $(el); cur.length && !cur.is(root); cur = cur.parent()) {
    for (const sib of cur.prevAll().toArray()) {
      const s = $(sib);
      const h = s.is('h1,h2,h3,h4,h5,h6') ? s : s.find('h1,h2,h3,h4,h5,h6').last();
      const t = h.text().replace(/\s+/g, ' ').trim();
      if (t) return t;
    }
  }
  return '';
};
const short = (s: string) => (s.length > 100 ? s.slice(0, 100).replace(/\s+\S*$/, '') + '…' : s);
export function nameLinks($: cheerio.CheerioAPI, r: cheerio.Cheerio<any>, lang: Lang = 'en') {
  const ui = uiFor(lang) as Record<string, string>;
  const newTab = ui.newTab || '(opens in a new tab)';
  const hidden = (text: string) => $('<span class="sr-only" data-pagefind-ignore></span>').text(text);
  const context = (a: any, imageOnly: boolean) => {
    const $a = $(a); const href = $a.attr('href') || '';
    const td = $a.closest('td,th');
    const row = !imageOnly && td.length ? td.parent().children('td,th').not(td).toArray().map(c => $(c).text().replace(/\s+/g, ' ').trim()).find(Boolean) : '';
    const file = DOC_FILE.test(href.replace(/[?#].*$/, '')) ? fileLabel(href) : '';
    const img = imageOnly ? fileLabel($a.find('img').first().attr('src') || '') : '';
    return short(pageTitleOf(href) || row || file || nearestHeading($, a, r) || hostLabel(href) || img || '');
  };
  r.find('a[href]').each((_, a) => {
    const $a = $(a);
    if ($a.attr('aria-label') || $a.attr('aria-labelledby') || $a.find('.sr-only').length) return;
    const text = $a.text().replace(/\s+/g, ' ').trim();
    const imgs = $a.find('img');
    if (!text && imgs.length && imgs.toArray().every(i => !($(i).attr('alt') || '').trim())) {
      const name = context(a, true);
      if (name) $a.attr('aria-label', name);
    } else if (text && VAGUE.test(text.replace(/[.,:;!?…]+$/, '').trim())) {
      const ctx = context(a, false);
      if (ctx && ctx.toLowerCase() !== text.toLowerCase()) $a.append(hidden(` – ${ctx}`));
    }
  });
  // links that open a new tab say so (after the visible words, or at the end of the link's own name)
  r.find('a[target="_blank"]').each((_, a) => {
    const $a = $(a);
    if ($a.find('[data-nt]').length) return;
    const label = $a.attr('aria-label');
    if (label) { if (!label.includes(newTab)) $a.attr('aria-label', `${label} ${newTab}`); }
    else $a.append(hidden(` ${newTab}`).attr('data-nt', ''));
  });
}

// Post-process an extracted body: base paths, videos, tables, headings ids, lazy images.
export function prose(html: string, opts: { toc?: boolean; visual?: boolean; legal?: boolean; faq?: boolean; lang?: Lang; fold?: boolean } = {}): { html: string; toc: Toc } {
  const $ = cheerio.load(`<div id="r">${b(html)}</div>`, null, false);
  const r = $('#r');
  fixLinks($, r);
  r.find('img[src]').each((_, im) => { const $i = $(im); if ($i.attr('width') || $i.attr('height')) return; const sz = imgSize($i.attr('src')); if (sz) $i.attr('width', String(sz.w)).attr('height', String(sz.h)); });
  r.find('div.video[data-yt]').each((_, el) => { $(el).replaceWith(videoHtml($(el).attr('data-yt')!, opts.lang)); });
  r.find('div.video[data-fb]').each((_, el) => {
    const src = decodeURIComponent($(el).attr('data-fb')!);
    const href = (src.match(/href=([^&]+)/) || [])[1];
    $(el).replaceWith(`<p><a class="btn btn-outline" href="${href ? decodeURIComponent(href) : src}" target="_blank" rel="noopener"><svg class="icon"><use href="#i-facebook"/></svg>Facebook</a></p>`);
  });
  // paragraphs that only wrap a video -> unwrap
  r.find('p').each((_, p) => { const k = $(p).children(); if (k.length === 1 && k.is('.video') && !$(p).text().trim()) $(p).replaceWith(k); });
  // year-by-year text (History) -> timeline
  const yearPs = r.children('p').filter((_, p) => /^\d{4}$/.test($(p).text().trim()) && $(p).find('strong,b').length > 0);
  if (yearPs.length >= 4) {
    const ol = $('<ol class="timeline"></ol>');
    yearPs.first().before(ol);
    let li: any = null;
    ol.nextAll().each((_, el) => {
      const isYear = yearPs.toArray().includes(el as any);
      if (isYear) { li = $('<li><div class="tl-body"></div></li>'); ol.append(li); $(el).addClass('tl-year'); li.prepend(el); return; }
      if (li) li.children('.tl-body').append(el);
    });
  }
  r.find('a[href="#"]').each((_, a) => { $(a).replaceWith($(a).contents()); });
  // important information, made from the original's own markers ("Please note", "Important", ...): a quiet box with an icon
  r.find('p').each((_, el) => {
    const p = $(el); if (p.closest('td, th, li, .callout, summary, form').length) return;
    const t = p.text().replace(/\s+/g, ' ').trim();
    if (/^(please note|important|note:|attention|veuillez noter|attention :|remarque|tenga en cuenta|importante|nota:)/i.test(t)) p.wrap('<div class="callout"></div>');
  });
  r.find('img').attr('loading', 'lazy').attr('decoding', 'async');
  r.find('a[target="_blank"]').attr('rel', 'noopener');
  r.find('table').each((_, t) => {
    const T = $(t);
    // drop rows that are completely empty
    T.find('tr').each((_, tr) => { if (!$(tr).text().replace(/\u00a0/g, ' ').trim() && !$(tr).find('img,a').length) $(tr).remove(); });
    const rows = T.find('tr');
    // a single wide cell row = caption (e.g. a date in an agenda)
    rows.each((_, tr) => { const c = $(tr).children('td,th'); if (c.length === 1 && rows.length > 1 && (+(c.attr('colspan') || 1) > 1)) $(tr).addClass('caption-row'); });
    const cand = rows.filter((_, tr) => !$(tr).hasClass('caption-row')).first();
    const cells = cand.children('td,th');
    const looksHead = cand.parent().is('thead') || cand.find('th').length > 0 || (cells.length > 1 && cells.toArray().every(c => { const tx = $(c).text().trim(); return tx.length > 0 && tx.length < 30 && ($(c).find('strong,b').length > 0 || /^(time|activity|location|date|name|country|title)$/i.test(tx)); }));
    if (looksHead && rows.length > 1 && cells.length > 1) {
      const labels = cells.toArray().map(c => $(c).text().replace(/\s+/g, ' ').trim());
      cand.addClass('thead-row');
      rows.not(cand).not('.caption-row').each((_, tr) => { $(tr).children('td,th').each((i, td) => { if (labels[i]) $(td).attr('data-label', labels[i]); }); });
      T.addClass('has-head');
    }
    T.wrap('<div class="table"></div>');
  });
  tidyForms($, r, opts.lang || 'en');
  if (opts.visual) visualize($, r, { legal: opts.legal, faq: opts.faq });
  if (opts.visual && !opts.legal) { timelineVisual($, r); agendaVisual($, r); }
  if (opts.visual || opts.fold) { const ui = uiFor(opts.lang || 'en'); foldLongRuns($, r, { more: ui.readMore, less: ui.showLess }); }
  const toc: Toc = [];
  const used = new Set<string>();
  r.find('h2').not('.tab-title').each((_, h) => {
    const text = $(h).text().replace(/\s+/g, ' ').trim();
    if (!text || text.length > 90) return;
    let id = slugify(text) || 'section'; let n = 2; while (used.has(id)) id = slugify(text) + '-' + n++;
    used.add(id); $(h).attr('id', id); toc.push({ id, text });
  });
  // no h2 in the text: lift every heading one level so the outline goes h1 -> h2 (the class keeps the old look)
  if (!r.find('h2').length && r.find('h3').length) {
    r.find('h3,h4,h5').each((_, h) => {
      const lvl = +(h as any).tagName.slice(1);
      (h as any).tagName = 'h' + (lvl - 1);
      $(h).addClass('lvl-' + lvl);
    });
  }
  nameLinks($, r, opts.lang || 'en');
  // soft hyphens break Figma import & search; drop them
  return { html: r.html()!.replace(/­/g, ''), toc: opts.toc === false ? [] : toc };
}

export const textOf = (html: string) => cheerio.load(html).text().replace(/\s+/g, ' ').trim();
// summary for search results: the page's own one, or the first sentences of its text cut at a word (~155 characters)
export const summaryOf = (html: string) => { const $s = cheerio.load(html); $s('form, script, style, table, figure, .video').remove(); const t = $s.root().text().replace(/\s+/g, ' ').trim(); if (t.length <= 155) return t || undefined; const cut = t.slice(0, 155); return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:–-]$/, '') + '…'; };
// a few scraped summaries start with the original site's "Skip to main content" link text: those fall back to the text
export const pageDesc = (p: { desc?: string; body: string }) => (p.desc && !/skip to main content/i.test(p.desc) ? p.desc.trim() : summaryOf(p.body)?.replace(/^skip to main content\s*/i, ''));

// Some files on olympians.org are missing (the server answers with an error page); skip those images.
export const imgOk = (src?: string | null) => {
  if (!src) return false;
  const p = src.replace('{{BASE}}', '').replace(BASE, '');
  if (/^https?:/.test(p)) return true;
  try { return fs.statSync('public' + decodeURI(p)).size > 0; } catch { return false; }
};

// srcset from the smaller WebP copies made by scripts/resize-images.mjs (falls back to the original only)
let imgWidths: Record<string, { w: number; c: string | null } | number> | null = null;
const imgInfo = (p: string) => { if (!imgWidths) { try { imgWidths = JSON.parse(fs.readFileSync('public/_img/manifest.json', 'utf8')); } catch { imgWidths = {}; } } const v = imgWidths![p]; return typeof v === 'number' ? { w: v, c: null } : v; };
// dominant colour of a photo, used as its background until it loads (slow connections see colour, not a white hole)
// intrinsic size of a local photo, for width/height attributes (no layout shift while it loads)
export const imgSize = (src?: string | null) => { if (!src) return undefined; const p = decodeURI(src.replace('{{BASE}}', '').replace(BASE, '')); if (/^https?:/.test(p)) return undefined; const i = imgInfo(p) as any; return i?.w && i?.h ? { w: i.w as number, h: i.h as number } : undefined; };
export const phColor = (src?: string | null) => { if (!src) return undefined; const p = decodeURI(src.replace('{{BASE}}', '').replace(BASE, '')); const c = imgInfo(p)?.c; return c ? `background-color:${c}` : undefined; };
export const srcset = (src?: string | null) => {
  if (!src) return undefined;
  const p = decodeURI(src.replace('{{BASE}}', '').replace(BASE, ''));
  if (/^https?:/.test(p)) return undefined;
  const w = imgInfo(p)?.w; if (!w) return undefined;
  const parts = [480, 960].filter(x => w > x * 1.15 && fs.existsSync(`public/_img/${x}${p}.webp`)).map(x => `${BASE}/_img/${x}${encodeURI(p)}.webp ${x}w`);
  return parts.length ? [...parts, `${b(src)} ${w}w`].join(', ') : undefined;
};
export const LOGO = `${BASE}/_img/logo-144.png`;
// name that pairs the same photo on two pages, so it can travel from one to the other (view transitions, global.css)
export const vt = (key: string) => { let h = 5381; for (const c of key) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return `--vt:vt-${h.toString(36)}`; };

// Split a sentence into word spans for the scroll "light up" effect (text stays one readable line for screen readers).
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// numbers written with a space between thousands ("100 000") stay one word
const glue = (s: string) => s.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1\u00a0');
export const words = (s: string) => glue(s).split(/[ \t\n\r]+/).filter(Boolean).map(w => `<span class="w">${esc(w)}</span>`).join(' ');
// same, but words after the first sentence are marked as the quieter second tone
export const words2 = (s: string) => { const m = s.match(/^(.+?[.!?])\s+(.+)$/s); if (!m) return words(s); return words(m[1]) + ' ' + glue(m[2]).split(/[ \t\n\r]+/).filter(Boolean).map(w => `<span class="w w2">${esc(w)}</span>`).join(' '); };

// Menu in a given language: labels as on olympians.org, links with the language prefix
import { L as Lp, navLabel as navL } from './i18n';
export const navFor = (lang: Lang): NavItem[] => NAV.map(n => ({ ...n, label: navL(n.href, n.label, lang), href: Lp(n.href, lang), children: n.children?.map(c => ({ ...c, label: navL(c.href, c.label, lang), href: Lp(c.href, lang) })) }));

// Real national flags in their own proportions (public/flags-real/<iso>.svg, from flagcdn.com;
// Chinese Taipei uses the flag it competes under in the Olympic Movement). Height is fixed, width follows the flag.
const flagRatio = new Map<string, number>();
export const realFlag = (code: string, h = 36) => {
  const c = code.toLowerCase(); const file = `public/flags-real/${c}.svg`;
  if (!flagRatio.has(c)) {
    let r = 1.5;
    try { const svg = fs.readFileSync(file, 'utf8'); const vb = svg.match(/viewBox="([^"]+)"/)?.[1].trim().split(/[\s,]+/).map(Number); if (vb && vb[2] > 0 && vb[3] > 0) r = vb[2] / vb[3]; } catch { return null; }
    flagRatio.set(c, r);
  }
  return { src: `${BASE}/flags-real/${c}.svg`, w: Math.round(h * flagRatio.get(c)!), h };
};
