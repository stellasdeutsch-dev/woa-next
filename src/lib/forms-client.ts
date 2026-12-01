// Forms in the browser (imported by the page script in src/layouts/Base.astro).
// Markup comes from tidyForms() in src/lib/site.ts; service texts in the page language come as JSON in data-msg on each form
// (src/data/site.json ui.* keys starting with "form").
// - Check on submit (GOV.UK pattern): error summary at the top with links, a message under each field, values kept,
//   a message disappears as soon as its field is valid. The browser's own bubbles are off (novalidate).
// - Date of birth: three short boxes, checked as a real date with a plausible year.
// - Long country lists: a combobox (WAI-ARIA APG, list autocomplete) over the native select, which still holds the value.
// - Photos: one picker with a list of chosen files, sent as Photo1..Photo4 as before.
// - Long forms (data-draft): what is typed is kept in sessionStorage for the tab and restored after a reload.
// - Sending: with the CMS connected (PUBLIC_CMS_URL) answers go to 92 · Form submissions in WOA Admin; without it, or if
//   sending fails, everything typed stays on the page with a message and a link to the organisation's own form.

type Msg = Record<string, string>;
type Ctrl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Unit = {
  id: string;            // id of the element the summary link focuses
  focus: HTMLElement;
  box: HTMLElement;      // .field / fieldset / consent label
  describe: HTMLElement; // gets aria-describedby for the message
  controls: HTMLElement[];
  check: () => { msg: string; bad: HTMLElement[] };
};

const EN: Msg = {
  formSent: 'Thank you, your message has been sent.',
  formFailed: 'Your message could not be sent.',
  formOriginal: 'Open the form on olympians.org',
  formGroup: 'Select at least one option.',
  formErrorTitle: 'There is a problem',
  formErrorPrefix: 'Error',
  formFill: 'Fill in “{label}”',
  formAnswer: 'Answer “{label}”',
  formSelect: 'Select an option for “{label}”',
  formFirstName: 'Enter your first name',
  formLastName: 'Enter your last name',
  formName: 'Enter your name',
  formEmail: 'Enter your email address',
  formEmailFormat: 'Enter an email address in the correct format, like name@example.com',
  formPhone: 'Enter your phone number',
  formCountry: 'Select a country from the list',
  formCheck: 'Tick “{label}”',
  formRadio: 'Select one option',
  formDate: 'Enter a real date',
  formDob: 'Enter your date of birth',
  formDobPart: 'Date of birth must include a day, month and year',
  formDobReal: 'Date of birth must be a real date',
  formDobYear: 'Enter a year between {min} and {max}',
  formShowList: 'Show the list',
  formResults: '{n} results',
  formFileRemove: 'Remove {name}',
  formFileType: '{name} must be a JPEG or PNG',
  formFileSize: '{name} must be 5 MB or smaller',
  formFileCount: 'Select up to {max} photos',
  formFileMissing: 'Select at least one photo',
  formMB: 'MB',
  formDraft: 'Your earlier answers have been restored.',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/; // the same check as the server (cms/src/plugins/woa/server/forms.js)
const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const YEAR_MIN = 1900;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const short = (s: string, n = 60) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n) > 20 ? s.lastIndexOf(' ', n) : n).replace(/[\s,.;:]+$/, '') + '…');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let uid = 0;
const ensureId = (el: HTMLElement, base: string) => (el.id ||= `${base}-${++uid}`);
const describe = (el: HTMLElement, id: string, on: boolean) => {
  const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(x => x && x !== id);
  if (on) ids.push(id);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' ')); else el.removeAttribute('aria-describedby');
};
// the visible question of a field, without "(optional)", hints and "*" markers
const cleanLabel = (el: Element | null | undefined) => {
  if (!el) return '';
  const c = el.cloneNode(true) as Element;
  c.querySelectorAll('.optional, em, i, .field-hint, input, select, textarea').forEach(x => x.remove());
  c.querySelectorAll('b, strong').forEach(x => { if (/^\s*\*\s*$/.test(x.textContent || '')) x.remove(); });
  return (c.textContent || '').replace(/\s+/g, ' ').replace(/[\s:*]+$/, '').trim();
};

export function initForms(BASE: string) {
  const CMS = (import.meta.env.PUBLIC_CMS_URL || '').replace(/\/$/, '');
  document.querySelectorAll<HTMLFormElement>('main form').forEach((form, i) => setup(form, i, CMS, BASE));
}

function setup(form: HTMLFormElement, index: number, CMS: string, BASE: string) {
  const body = document.body;
  let own: Msg = {};
  try { own = JSON.parse(form.dataset.msg || '{}'); } catch { /* texts stay English */ }
  const fromBody: Msg = {};
  for (const k of ['formSent', 'formFailed', 'formOriginal', 'formGroup']) { const v = body.dataset[k]; if (v) fromBody[k] = v; }
  const M: Msg = { ...EN, ...fromBody, ...own };
  const pageTitle = document.title;
  form.noValidate = true;
  if (CMS) form.insertAdjacentHTML('beforeend', '<input type="text" name="_hp" tabindex="-1" autocomplete="off" aria-hidden="true" class="hp-field">');

  const combos = [...form.querySelectorAll<HTMLSelectElement>('select')].filter(s => s.options.length > 30).map(s => combobox(s, M));
  const pickers = [...form.querySelectorAll<HTMLInputElement>('input[type=file][data-files]')].map(inp => filePicker(inp, M, (errs) => {
    const u = units().find(x => x.focus === inp); if (!u) return;
    if (errs.length) setError(u, errs.join('\n'), [inp]); else recheck(u);
  }));
  const draft = form.hasAttribute('data-draft') ? drafts(form, index, M, () => combos.forEach(c => c.sync())) : null;

  // ---- what to check: one unit per question
  function units(): Unit[] {
    const out: Unit[] = []; const seen = new Set<Element | string>();
    const ctrls = [...form.querySelectorAll<Ctrl>('input, select, textarea')];
    for (const el of ctrls) {
      const type = (el as HTMLInputElement).type;
      if (el.disabled || el.closest('.hp-field') || ['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
      if (el.getAttribute('role') === 'combobox') continue; // checked through its select
      const date = el.closest<HTMLElement>('[data-date]');
      if (date) { if (!seen.has(date)) { seen.add(date); out.push(dateUnit(date)); } continue; }
      if ((type === 'radio' || type === 'checkbox') && el.name) {
        const group = [...form.querySelectorAll<HTMLInputElement>(`input[type=${type}][name="${CSS.escape(el.name)}"]`)];
        if (group.length > 1) { if (!seen.has('g:' + el.name)) { seen.add('g:' + el.name); out.push(groupUnit(group, type)); } continue; }
      }
      out.push(single(el));
    }
    return out;
  }
  const boxOf = (el: HTMLElement) => el.closest<HTMLElement>('.field-date, .field-choice, .field') || el.closest<HTMLElement>('label') || el;
  function single(el: Ctrl): Unit {
    const combo = el instanceof HTMLSelectElement ? el.closest('[data-combo]')?.querySelector<HTMLInputElement>('input[role=combobox]') : null;
    const focus = (combo || el) as HTMLElement;
    const id = ensureId(focus, 'f');
    const box = boxOf(el);
    const picker = pickers.find(p => p.input === el);
    return {
      id, focus, box, describe: focus, controls: [focus],
      check: () => {
        if (picker) return { msg: el.required && !picker.files.length ? M.formFileMissing : '', bad: [focus] };
        return { msg: messageFor(el), bad: [focus] };
      },
    };
  }
  function groupUnit(group: HTMLInputElement[], type: string): Unit {
    const first = group[0];
    const box = first.closest<HTMLElement>('.field-choice') || boxOf(first);
    const id = ensureId(first, 'f');
    return {
      id, focus: first, box, describe: box.matches('fieldset') ? box : first, controls: group,
      check: () => {
        const needed = type === 'radio' ? group.some(g => g.required) : group.some(g => g.hasAttribute('data-group-required') || g.required);
        return { msg: needed && !group.some(g => g.checked) ? (type === 'radio' ? M.formRadio : M.formGroup) : '', bad: group };
      },
    };
  }
  function dateUnit(box: HTMLElement): Unit {
    const parts = [...box.querySelectorAll<HTMLInputElement>('input')];
    const [d, m, y] = parts;
    const id = ensureId(d, 'f');
    return {
      id, focus: d, box, describe: box, controls: parts,
      check: () => {
        const v = parts.map(p => p.value.trim());
        const res = (msg: string, bad: HTMLInputElement[]) => ({ msg, bad });
        if (!v.some(Boolean)) return res(parts.some(p => p.required) ? M.formDob : '', parts);
        const empty = parts.filter(p => !p.value.trim());
        if (empty.length) return res(M.formDobPart, empty);
        const [dd, mm, yy] = v.map(s => (/^\d+$/.test(s) ? parseInt(s, 10) : NaN));
        const max = new Date().getFullYear() - 10;
        if (Number.isNaN(dd) || dd < 1 || dd > 31) return res(M.formDobReal, [d]);
        if (Number.isNaN(mm) || mm < 1 || mm > 12) return res(M.formDobReal, [m]);
        if (Number.isNaN(yy) || v[2].length !== 4 || yy < YEAR_MIN || yy > max) return res(fill(M.formDobYear, { min: YEAR_MIN, max }), [y]);
        const dt = new Date(yy, mm - 1, dd);
        if (dt.getMonth() !== mm - 1) return res(M.formDobReal, [d]);
        return res('', []);
      },
    };
  }
  function messageFor(el: Ctrl): string {
    const v = el.validity;
    const label = cleanLabel(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement ? el.labels?.[0] : null) || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '';
    if (el instanceof HTMLSelectElement) {
      if (!v.valueMissing) return '';
      return el.closest('[data-combo]') || /country|pays|pa[ií]s/i.test(`${el.name} ${el.getAttribute('autocomplete')}`) ? M.formCountry : fill(M.formSelect, { label });
    }
    const type = (el as HTMLInputElement).type;
    // a consent box is named by the start of its sentence, so two boxes never get the same message
    if (type === 'checkbox' || type === 'radio') return v.valueMissing ? (type === 'radio' ? M.formRadio : fill(M.formCheck, { label: short(label) })) : '';
    const value = el.value.trim();
    const ac = (el.getAttribute('autocomplete') || '').split(/\s+/).pop();
    if (el.required && !value) {
      if (ac === 'given-name') return M.formFirstName;
      if (ac === 'family-name') return M.formLastName;
      if (ac === 'name') return M.formName;
      if (ac === 'email' || type === 'email') return M.formEmail;
      if (ac === 'tel' || type === 'tel') return M.formPhone;
      if (type === 'date' && v.badInput) return M.formDate;
      return fill(/\?\s*$/.test(label) ? M.formAnswer : M.formFill, { label });
    }
    if (type === 'date' && v.badInput) return M.formDate;
    if (value && (type === 'email' || ac === 'email') && (!EMAIL.test(value) || v.typeMismatch)) return M.formEmailFormat;
    return '';
  }

  // ---- showing and clearing messages
  const active = new Map<string, Unit>();
  function setError(u: Unit, msg: string, bad: HTMLElement[]) {
    const eid = `${u.id}-error`;
    let p = document.getElementById(eid);
    if (!p) {
      p = document.createElement('p'); p.className = 'field-error'; p.id = eid;
      if (u.box.matches('fieldset')) (u.box.querySelector(':scope > .field-hint') || u.box.querySelector(':scope > legend'))!.after(p);
      else if (u.box.matches('.field')) (u.box.querySelector(':scope > label') || u.focus).after(p);
      else u.box.before(p); // a consent box: the message stands above it
    }
    p.innerHTML = `<span class="sr-only">${esc(M.formErrorPrefix)}: </span>`; p.append(msg);
    u.box.classList.add('field-invalid');
    u.controls.forEach(c => c.removeAttribute('aria-invalid'));
    bad.forEach(c => c.setAttribute('aria-invalid', 'true'));
    describe(u.describe, eid, true);
    active.set(u.id, u);
  }
  function clearError(u: Unit) {
    const eid = `${u.id}-error`;
    document.getElementById(eid)?.remove();
    u.box.classList.remove('field-invalid');
    u.controls.forEach(c => c.removeAttribute('aria-invalid'));
    describe(u.describe, eid, false);
    active.delete(u.id);
    const summary = form.querySelector('.error-summary');
    summary?.querySelector(`a[href="#${CSS.escape(u.id)}"]`)?.closest('li')?.remove();
    if (summary && !summary.querySelector('li')) { summary.remove(); document.title = pageTitle; }
  }
  function recheck(u: Unit) { if (!u.check().msg) clearError(u); }
  function summary(errors: { u: Unit; msg: string }[]) {
    form.querySelector('.error-summary')?.remove();
    const box = document.createElement('div');
    box.className = 'error-summary'; box.tabIndex = -1;
    const hid = `es-${index}-title`;
    box.setAttribute('aria-labelledby', hid);
    box.innerHTML = `<div role="alert"><h2 class="error-summary-title" id="${hid}"><svg class="icon" aria-hidden="true"><use href="#i-bell"/></svg>${esc(M.formErrorTitle)}</h2><ul class="error-summary-list">${errors.map(e => `<li><a href="#${esc(e.u.id)}">${esc(e.msg)}</a></li>`).join('')}</ul></div>`;
    form.prepend(box);
    document.title = `${M.formErrorPrefix}: ${pageTitle}`;
    box.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    box.focus({ preventScroll: true });
  }
  // a link in the summary: the question comes into view and its field gets the focus
  form.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('.error-summary a[href^="#"]');
    if (!a) return;
    const target = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    const box = boxOf(target);
    (box.querySelector(':scope > legend, :scope > label') || box).scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    target.focus({ preventScroll: true });
  });
  const onEdit = (e: Event) => {
    if (!active.size) return;
    const t = e.target as HTMLElement;
    if ((t as HTMLInputElement).type === 'file') return; // the photo picker reports its own changes
    for (const u of [...active.values()]) if (u.box.contains(t) || u.controls.includes(t)) recheck(u);
  };
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);

  // ---- sending
  const failed = (btn: HTMLButtonElement | null) => {
    if (btn) btn.disabled = false;
    let box = form.querySelector<HTMLElement>('.form-error');
    if (!box) {
      box = document.createElement('div'); box.className = 'form-error'; box.setAttribute('role', 'alert'); box.tabIndex = -1;
      box.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-bell"/></svg><p></p>';
      const a = document.createElement('a'); a.href = body.dataset.original || 'https://olympians.org/'; a.target = '_blank'; a.rel = 'noopener'; a.className = 'link-arrow';
      a.textContent = M.formOriginal;
      box.querySelector('p')!.textContent = M.formFailed;
      box.appendChild(a);
      (btn || form.lastElementChild)?.insertAdjacentElement(btn ? 'beforebegin' : 'afterend', box);
    }
    box.focus();
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errors: { u: Unit; msg: string }[] = [];
    for (const u of units()) {
      const r = u.check();
      if (r.msg) { setError(u, r.msg, r.bad); errors.push({ u, msg: r.msg }); } else if (active.has(u.id)) clearError(u);
    }
    if (errors.length) { summary(errors); return; }
    form.querySelector('.error-summary')?.remove(); document.title = pageTitle;
    const btn = form.querySelector<HTMLButtonElement>('[type=submit], button:not([type])');
    if (!CMS) return failed(btn);
    const path = location.pathname.slice(BASE.length) || '/';
    const lang = (path.match(/^\/(fr|es)\//) || [])[1] || 'en';
    const key = (path.replace(/^\/(fr|es)(?=\/)/, '').replace(/^\/|\/$/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'home') + (index ? `-${index + 1}` : '');
    const fd = new FormData(form); fd.set('_lang', lang); fd.set('_page', path);
    // date parts go as plain numbers, as the original day / month / year lists sent them ("03" -> "3")
    form.querySelectorAll<HTMLInputElement>('[data-date] input[name]').forEach(inp => { if (/^\d+$/.test(inp.value.trim())) fd.set(inp.name, String(parseInt(inp.value, 10))); });
    // photos: one picker in the page, Photo1..Photo4 for the server as before
    const required = new Set([...form.querySelectorAll<HTMLInputElement>('[required][name]')].map(el => el.name));
    for (const p of pickers) {
      p.files.forEach((f, k) => fd.append(`${p.prefix}${k + 1}`, f, f.name));
      if (p.input.required) required.add(`${p.prefix}1`);
    }
    fd.set('_required', [...required].join(','));
    const hasFiles = pickers.some(p => p.files.length);
    if (btn) btn.disabled = true;
    try {
      const res = await fetch(`${CMS}/api/woa/forms/${key}`, { method: 'POST', body: hasFiles ? fd : new URLSearchParams(fd as any) });
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j.error || String(res.status));
      draft?.clear();
      const done = document.createElement('div'); done.className = 'form-done'; done.setAttribute('role', 'status');
      done.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg><p></p>';
      done.querySelector('p')!.textContent = j.message || M.formSent;
      form.replaceWith(done);
    } catch { failed(btn); }
  });
}

// ---- country list: editable combobox with list autocomplete (WAI-ARIA APG); the hidden native select keeps the value
function combobox(sel: HTMLSelectElement, M: Msg) {
  const opts = [...sel.options].filter(o => o.value !== '' && !o.disabled).map(o => ({ value: o.value, text: o.text.replace(/\s+/g, ' ').trim(), key: norm(o.text) }));
  const id = sel.id || `combo-${++uid}`;
  const listId = `${id}-list`;
  const wrap = document.createElement('div'); wrap.className = 'combo'; wrap.dataset.combo = '';
  const input = document.createElement('input');
  input.type = 'text'; input.id = id; input.className = 'combo-input';
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', listId);
  input.setAttribute('autocomplete', sel.getAttribute('autocomplete') || 'off');
  input.spellcheck = false;
  if (sel.required) input.setAttribute('aria-required', 'true');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'combo-toggle'; btn.tabIndex = -1;
  btn.setAttribute('aria-label', M.formShowList); btn.setAttribute('aria-controls', listId); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg>';
  const list = document.createElement('ul');
  list.id = listId; list.className = 'combo-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
  const lab = sel.labels?.[0]; if (lab) { ensureId(lab, 'lbl'); list.setAttribute('aria-labelledby', lab.id); }
  const status = document.createElement('div'); status.className = 'sr-only'; status.setAttribute('role', 'status');
  sel.id = `${id}-select`; sel.hidden = true; sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
  sel.before(wrap); wrap.append(input, btn, list, status, sel);
  if (lab) lab.htmlFor = id;

  let shown: typeof opts = []; let activeIdx = -1; let statusTimer = 0;
  const items = new Map<string, HTMLLIElement>();
  opts.forEach((o, k) => {
    const li = document.createElement('li');
    li.id = `${id}-opt-${k}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false'); li.textContent = o.text; li.dataset.value = o.value;
    items.set(o.value, li);
  });
  const empty = document.createElement('li'); empty.className = 'combo-empty'; empty.textContent = document.body.dataset.noResults || 'No results';
  const isOpen = () => !list.hidden;
  const setOpen = (on: boolean) => {
    list.hidden = !on; input.setAttribute('aria-expanded', String(on)); btn.setAttribute('aria-expanded', String(on));
    if (!on) setActive(-1);
  };
  const setActive = (k: number) => {
    if (activeIdx >= 0 && shown[activeIdx]) { const li = items.get(shown[activeIdx].value)!; li.classList.remove('is-active'); li.setAttribute('aria-selected', 'false'); }
    activeIdx = k;
    if (k >= 0 && shown[k]) {
      const li = items.get(shown[k].value)!; li.classList.add('is-active'); li.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const render = (q: string) => {
    setActive(-1);
    const n = norm(q);
    if (!n) shown = opts;
    else {
      const starts = opts.filter(o => o.key.startsWith(n));
      const words = opts.filter(o => !o.key.startsWith(n) && o.key.split(/[\s(/-]+/).some(w => w.startsWith(n)));
      const inside = opts.filter(o => !o.key.startsWith(n) && !words.includes(o) && o.key.includes(n));
      shown = [...starts, ...words, ...inside];
    }
    list.replaceChildren(...(shown.length ? shown.map(o => items.get(o.value)!) : [empty]));
    clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => { status.textContent = fill(M.formResults, { n: shown.length }); }, 400);
  };
  const setValue = (value: string) => {
    if (sel.value === value) return;
    sel.value = value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const choose = (o: (typeof opts)[number]) => { input.value = o.text; setValue(o.value); setOpen(false); };
  const exact = () => opts.find(o => o.key === norm(input.value));
  input.addEventListener('input', () => {
    const hit = exact();
    setValue(hit ? hit.value : '');
    render(input.value); setOpen(true);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen()) { render(input.value); setOpen(true); if (e.altKey) return; const cur = shown.findIndex(o => o.value === sel.value); setActive(cur >= 0 ? cur : 0); return; }
      if (!e.altKey) setActive(Math.min(activeIdx + 1, shown.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen()) { render(input.value); setOpen(true); setActive(shown.length - 1); return; }
      setActive(activeIdx <= 0 ? 0 : activeIdx - 1);
    } else if (e.key === 'Enter') {
      if (isOpen() && activeIdx >= 0 && shown[activeIdx]) { e.preventDefault(); choose(shown[activeIdx]); }
      else if (isOpen()) { e.preventDefault(); const hit = exact() || (shown.length === 1 ? shown[0] : null); if (hit) choose(hit); else setOpen(false); }
    } else if (e.key === 'Escape') {
      if (isOpen()) { e.preventDefault(); setOpen(false); }
      else if (input.value) { e.preventDefault(); input.value = ''; setValue(''); }
    }
  });
  input.addEventListener('click', () => { if (!isOpen()) { render(sel.value ? '' : input.value); setOpen(true); } });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep the focus in the input
  list.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLLIElement>('li[role=option]'); if (!li) return;
    const o = opts.find(x => x.value === li.dataset.value); if (o) choose(o);
    input.focus();
  });
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => { if (isOpen()) setOpen(false); else { render(''); setOpen(true); } input.focus(); });
  wrap.addEventListener('focusout', (e) => {
    if (wrap.contains(e.relatedTarget as Node)) return;
    setOpen(false);
    const hit = exact();
    if (hit) { input.value = hit.text; setValue(hit.value); }
  });
  const sync = () => { const o = opts.find(x => x.value === sel.value); input.value = o ? o.text : ''; };
  sync();
  return { sync };
}

// ---- photos: one picker, a list of chosen files with size and a remove button
function filePicker(input: HTMLInputElement, M: Msg, changed: (errors: string[]) => void) {
  const prefix = input.dataset.files || 'Photo';
  const max = Number(input.dataset.max) || 4;
  const maxSize = Number(input.dataset.maxSize) || 5 * 1024 * 1024;
  const files: File[] = [];
  const list = document.createElement('ul'); list.className = 'file-list'; list.hidden = true;
  input.after(list);
  const nf = new Intl.NumberFormat(document.documentElement.lang || 'en', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const size = (n: number) => `${nf.format(Math.max(n, 0.1 * 1048576) / 1048576)} ${M.formMB}`;
  const render = () => {
    list.replaceChildren(...files.map((f, k) => {
      const li = document.createElement('li');
      li.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-doc"/></svg><span class="file-name"></span><span class="file-size"></span><button type="button" class="icon-btn file-remove"><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></button>';
      li.querySelector('.file-name')!.textContent = f.name;
      li.querySelector('.file-size')!.textContent = size(f.size);
      const b = li.querySelector('button')!;
      b.setAttribute('aria-label', fill(M.formFileRemove, { name: f.name }));
      b.addEventListener('click', () => {
        files.splice(k, 1); render();
        (list.querySelectorAll<HTMLButtonElement>('.file-remove')[Math.min(k, files.length - 1)] || input).focus();
        changed([]);
      });
      return li;
    }));
    list.hidden = !files.length;
  };
  input.addEventListener('change', () => {
    const picked = [...(input.files || [])];
    input.value = '';
    const errors: string[] = [];
    for (const f of picked) {
      if (!PHOTO_TYPES.includes(f.type)) { errors.push(fill(M.formFileType, { name: f.name })); continue; }
      if (f.size > maxSize) { errors.push(fill(M.formFileSize, { name: f.name })); continue; }
      if (files.some(x => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified)) continue;
      if (files.length >= max) { errors.push(fill(M.formFileCount, { max })); break; }
      files.push(f);
    }
    render();
    changed(errors);
  });
  return { input, prefix, files };
}

// ---- drafts of long forms: kept for this tab in sessionStorage, restored after a reload, cleared after sending
function drafts(form: HTMLFormElement, index: number, M: Msg, restored: () => void) {
  const key = `woa-draft:${location.pathname}:${index}`;
  const fields = () => [...form.elements].filter((el): el is Ctrl => {
    const c = el as Ctrl; const type = (c as HTMLInputElement).type;
    return !!c.name && !c.closest('.hp-field') && c.name !== '_hp' && !['file', 'hidden', 'password', 'submit', 'button'].includes(type);
  });
  const collect = () => {
    const d: Record<string, string[]> = {};
    for (const el of fields()) {
      const type = (el as HTMLInputElement).type;
      (d[el.name] ||= []);
      if (type === 'checkbox' || type === 'radio') { if ((el as HTMLInputElement).checked) d[el.name].push(el.value); }
      else d[el.name].push(el.value);
    }
    return d;
  };
  try {
    const raw = sessionStorage.getItem(key);
    const d: Record<string, string[]> | null = raw ? JSON.parse(raw) : null;
    if (d && Object.values(d).some(v => v.some(x => x && x.trim()))) {
      const seen: Record<string, number> = {};
      for (const el of fields()) {
        const vals = d[el.name]; if (!vals) continue;
        const type = (el as HTMLInputElement).type;
        if (type === 'checkbox' || type === 'radio') (el as HTMLInputElement).checked = vals.includes(el.value);
        else { const k = seen[el.name] = (seen[el.name] ?? -1) + 1; if (vals[k] !== undefined) el.value = vals[k]; }
      }
      restored();
      const note = document.createElement('p'); note.className = 'form-draft'; note.setAttribute('role', 'status');
      note.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-clock"/></svg><span></span>';
      note.querySelector('span')!.textContent = M.formDraft;
      form.prepend(note);
    }
  } catch { /* storage blocked: the form works without a draft */ }
  let t = 0;
  const save = () => { clearTimeout(t); t = window.setTimeout(() => { try { sessionStorage.setItem(key, JSON.stringify(collect())); } catch { /* storage full or blocked */ } }, 400); };
  form.addEventListener('input', save);
  form.addEventListener('change', save);
  return { clear: () => { clearTimeout(t); try { sessionStorage.removeItem(key); } catch { /* nothing to clear */ } } };
}
