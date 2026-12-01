import type { Core } from '@strapi/strapi';

// Content types whose published entries the site build reads through the public REST API
const PUBLIC_READ = ['page', 'news-item', 'practice', 'noa', 'leader', 'honorary-member', 'redirect', 'nav-item', 'ui-string', 'site-setting', 'video', 'document', 'faq'];

/*
 * How the admin looks to editors. Everything here is Content Manager configuration (labels, help, layout, list
 * columns); it changes no field names, so the site build (scripts/cms-pull.mjs) is not affected.
 * The left menu folders live in src/content-structure/groups.json.
 *
 *   list   columns of the list (at most five)
 *   sort   default sort: field, direction
 *   main   field shown for an entry in relations and titles
 *   edit   rows of the edit form: [field, width of 12]. Content first, then settings, then "Advanced" (technical) fields
 *   labels per-type label + help (overrides the shared LABELS below)
 *   locked fields filled by the system: shown, not editable
 */
type Row = [string, number][];
type TypeConf = { list?: string[]; sort?: [string, 'ASC' | 'DESC']; main?: string; edit?: Row[]; labels?: Record<string, [string, string?, string?]>; locked?: string[] };

const ADV = 'Advanced · ';
const REVIEW: Row = [['review_status', 6], ['review_note', 6]];

const CONF: Record<string, TypeConf> = {
  'api::page.page': {
    list: ['title', 'path', 'section', 'updatedAt'], sort: ['title', 'ASC'], main: 'title',
    edit: [[['title', 12]], [['path', 6], ['section', 6]], [['hero', 6], ['desc', 6]], [['body', 12]], [['downloads', 12]], [['side', 12]], [['tabs', 12]], [['date', 6]], REVIEW,
      [['orig', 6], ['bg', 6]], [['position', 6]], [['related', 12]]],
    labels: {
      path: ['Site address', 'Where the page lives, e.g. /woa/about/mission/ (French and Spanish start with /fr or /es). Set it once: changing it breaks links to the page', '/woa/about/…'],
      section: ['Section', 'Small text above the title, e.g. "WOA | About"'],
      date: ['Date', 'Only for pages that show a date'],
    },
  },
  'api::news-item.news-item': {
    list: ['title', 'date', 'featured', 'updatedAt'], sort: ['date', 'DESC'], main: 'title',
    edit: [[['title', 12]], [['date', 6], ['featured', 6]], [['image', 6], ['excerpt', 6]], [['body', 12]], [['desc', 12]], [['downloads', 12]], [['hero', 6], ['categories', 6]], [['side', 12]], [['tabs', 12]], REVIEW,
      [['path', 6], ['news_id', 6]], [['orig', 6], ['img', 6]], [['bg', 6], ['section', 6]], [['position', 6]], [['related', 12]]],
    labels: {
      title: ['Title', 'The headline. The site address is made from it when you first save'],
      date: ['Date', 'Publication date shown on the story and used to sort news. Empty = today'],
      featured: ['Featured', 'Yes = shown first among the news on the home page'],
      image: ['Picture', 'Shown on news cards and at the top of the story. Upload a new one to replace it'],
      hero: ['Header background', 'Optional wide picture behind the title'],
      categories: ['Categories', 'Optional; the list is kept in "Lists for drop-downs"'],
      path: [`${ADV}Site address`, 'Filled in on save from the title and the number, e.g. /news/2071/title-of-the-story/. Change only to fix a broken address'],
      news_id: [`${ADV}Article number`, 'Filled in on save (the next free number). It is part of the site address'],
      section: [`${ADV}Section`, 'Small text above the title; usually empty for news'],
    },
  },
  'api::practice.practice': {
    list: ['title', 'date', 'updatedAt'], sort: ['date', 'DESC'], main: 'title',
    edit: [[['title', 12]], [['date', 6], ['section', 6]], [['image', 6], ['excerpt', 6]], [['body', 12]], [['desc', 12]], [['downloads', 12]], [['hero', 6]], [['side', 12]], [['tabs', 12]], REVIEW,
      [['path', 6], ['slug', 6]], [['orig', 6], ['img', 6]], [['bg', 6], ['position', 6]], [['related', 12]]],
    labels: {
      title: ['Title', 'The headline. The site address is made from it when you first save'],
      date: ['Date', 'Shown on the story and used to sort the list. Empty = today'],
      section: ['Section', 'Small text above the title, e.g. "Best Practice". Empty = the same as the latest story'],
      image: ['Picture', 'Shown on cards and at the top of the story. Upload a new one to replace it'],
      hero: ['Header background', 'Optional wide picture behind the title'],
      path: [`${ADV}Site address`, 'Filled in on save from the title, e.g. /best-practices/title-of-the-story/'],
      slug: [`${ADV}Address part`, 'Filled in on save from the title'],
    },
  },
  'api::noa.noa': {
    list: ['country', 'name', 'olyCount', 'updatedAt'], sort: ['country', 'ASC'], main: 'country',
    edit: [[['country', 6], ['name', 6]], [['olyCount', 6], ['country_ref', 6]], [['fields', 12]], REVIEW, [['code', 6], ['position', 6]], [['flag', 6]]],
    labels: {
      country: ['Country', 'As shown in the NOA directory'], name: ['Association name', 'Full name of the National Olympians Association'],
      olyCount: ['Olympians registered for OLY', 'Number shown next to the association'], fields: ['Contacts', 'Address, phone, email, website, president… One line each, in the order shown on the site'],
      country_ref: ['Country in the list', 'Links the NOA to the shared list of countries'],
      code: [`${ADV}Country code`, 'Three letters, e.g. FRA. Used in the address of the directory entry'], flag: [`${ADV}Original flag file`, 'Site path of the imported flag'],
    },
  },
  'api::leader.leader': {
    list: ['name', 'role', 'meta', 'order'], sort: ['order', 'ASC'], main: 'name',
    edit: [[['name', 6], ['role', 6]], [['meta', 6], ['photo', 6]], [['bio', 12]], [['order', 6]], REVIEW, [['img', 6]]],
    labels: { role: ['Role', 'e.g. President, Vice-President'], meta: ['Sport and country', 'Written as "Sport | Country"', 'Athletics | Kenya'], photo: ['Photo', 'Portrait shown on the Leadership page'], img: [`${ADV}Original photo file`, 'Site path of the imported photo; used when no photo is uploaded'], order: ['Place in the list', 'Lower numbers come first'] },
  },
  'api::honorary-member.honorary-member': {
    list: ['name', 'role', 'order'], sort: ['order', 'ASC'], main: 'name',
    edit: [[['name', 6], ['role', 6]], [['order', 6]]],
    labels: { role: ['Title', 'e.g. Honorary President'], order: ['Place in the list', 'Lower numbers come first'] },
  },
  'api::redirect.redirect': {
    list: ['from', 'to', 'updatedAt'], sort: ['order', 'ASC'], main: 'from',
    edit: [[['from', 6], ['to', 6]], [['order', 6]]],
    labels: { from: ['Old address', 'Address that no longer exists, e.g. /old-page/', '/old-page/'], to: ['New address', 'Where visitors are sent instead', '/woa/about/'], order: [`${ADV}Order`] },
  },
  'api::nav-item.nav-item': {
    list: ['label', 'href', 'parent', 'order'], sort: ['order', 'ASC'], main: 'label',
    edit: [[['label', 6], ['href', 6]], [['parent', 6], ['order', 6]], [['icon', 6]]],
    labels: {
      label: ['Menu text', 'Words shown in the menu'], href: ['Link', 'Site address the item opens, e.g. /woa/about/ (the same in every language)', '/woa/about/'],
      parent: ['Under', 'Top-level item this one sits under. Empty = a top-level item'], order: ['Place in the menu', 'Lower numbers come first; the whole menu is numbered in one sequence'],
      icon: [`${ADV}Icon`, 'Icon in the drop-down, one of: about, olympism, leadership, contact, oly, at, health, life, forum, guide, grant, directory, house, practice, skills, news, history, mission, vision, calendar, mail, globe, chart, heart, target'],
    },
  },
  'api::ui-string.ui-string': {
    list: ['value', 'appears_on', 'key'], sort: ['order', 'ASC'], main: 'value',
    edit: [[['value', 12]], [['appears_on', 6], ['key', 6]], [['order', 6]]],
    labels: { value: ['Text', 'Words shown on the site in this language'], appears_on: ['Where it appears'], key: [`${ADV}Key`, 'Name the site code uses for this text; it cannot be changed'], order: [`${ADV}Order`] },
    locked: ['key', 'appears_on'],
  },
  'api::site-setting.site-setting': {
    main: 'email', edit: [[['email', 6]], [['social', 12]]],
    labels: { email: ['Contact email', 'Shown in the footer and on the Contact page'], social: ['Social media links', 'Icons in the footer, in this order'] },
  },
  'api::video.video': {
    list: ['title', 'youtube_id', 'thumbnail', 'updatedAt'], sort: ['title', 'ASC'], main: 'title',
    edit: [[['title', 6], ['youtube_id', 6]], [['thumbnail', 6], ['note', 6]], [['used_on', 12]]],
    labels: { title: ['Title', 'Name of the video shown on the site'], note: ['Note', 'For editors only; not shown on the site'] },
    locked: ['used_on'],
  },
  'api::document.document': {
    list: ['title', 'category', 'language', 'file'], sort: ['title', 'ASC'], main: 'title',
    edit: [[['title', 6], ['file', 6]], [['category', 6], ['language', 6]], [['used_on', 12]], [['site_path', 6]]],
    labels: { title: ['Document name', 'Shown as the link text, after a document icon'], file: ['File', 'PDF, Word or Excel. Upload a new file to replace it on every page where it is linked'], category: ['Category', 'Site section the document belongs to'], language: ['Language', 'Language of the document itself'], site_path: [`${ADV}Original file`, 'Site path of the imported file; used when no file is uploaded'] },
    locked: ['used_on'],
  },
  'api::faq.faq': {
    list: ['question', 'page', 'order', 'updatedAt'], sort: ['order', 'ASC'], main: 'question',
    edit: [[['question', 12]], [['answer', 12]], [['page', 6], ['order', 6]]],
    labels: { page: ['Page', 'Address of the page this question is shown on'], order: ['Place on the page', 'Lower numbers come first'] },
  },
  'api::event.event': {
    list: ['title', 'event_type', 'year', 'start_date'], sort: ['year', 'DESC'], main: 'title',
    edit: [[['title', 6], ['event_type', 6]], [['start_date', 6], ['end_date', 6]], [['location', 6], ['year', 6]], [['image', 6], ['edition', 6]], [['description', 12]], [['page', 6]]],
    labels: { page: ['Page', 'Address of the event page on the site'], edition: ['Games edition', 'e.g. Paris 2024'] },
  },
  'api::grant.grant': {
    list: ['name', 'grant_status', 'deadline', 'updatedAt'], sort: ['order', 'ASC'], main: 'name',
    edit: [[['name', 6], ['grant_status', 6]], [['deadline', 6], ['amount', 6]], [['description', 12]], [['apply_url', 6], ['page', 6]], [['order', 6]]],
    labels: { grant_status: ['Status', 'open, upcoming or closed'], page: ['Page', 'Address of the grant page on the site'], apply_url: ['Application link', 'Where applicants apply'], order: ['Place in the list', 'Lower numbers come first'] },
  },
  'api::partner.partner': {
    list: ['name', 'logo', 'website', 'order'], sort: ['order', 'ASC'], main: 'name',
    edit: [[['name', 6], ['logo', 6]], [['website', 6], ['page', 6]], [['description', 12]], [['order', 6]]],
    labels: { page: ['Page', 'Address of the partner page on the site'], order: ['Place in the list', 'Lower numbers come first'] },
  },
  'api::news-category.news-category': { list: ['name', 'order'], sort: ['order', 'ASC'], main: 'name', edit: [[['name', 6], ['order', 6]]] },
  'api::document-category.document-category': { list: ['name', 'order'], sort: ['order', 'ASC'], main: 'name', edit: [[['name', 6], ['order', 6]], [['documents', 6]]], labels: { documents: ['Documents in this category'] } },
  'api::country.country': { list: ['name', 'code'], sort: ['name', 'ASC'], main: 'name', edit: [[['name', 6], ['code', 6]]] },
  'api::event-type.event-type': { list: ['name', 'order'], sort: ['order', 'ASC'], main: 'name', edit: [[['name', 6], ['order', 6]], [['events', 6]]], labels: { events: ['Events of this type'] } },
  'api::form.form': {
    list: ['title', 'page', 'active', 'updatedAt'], sort: ['title', 'ASC'], main: 'title',
    edit: [[['title', 6], ['active', 6]], [['success_message', 12]], [['recipients', 6], ['newsletter_optin', 6]], [['page', 6], ['key', 6]], [['fields', 12]]],
    labels: { title: ['Form name'], page: ['Page', 'Address of the page with this form'], key: [`${ADV}Form key`, 'Name the site uses to send answers; do not change'], fields: [`${ADV}Fields`, 'The questions of the form, as read from the site'] },
    locked: ['key', 'fields'],
  },
  'api::form-submission.form-submission': {
    list: ['name', 'email', 'form', 'reply_status', 'createdAt'], sort: ['createdAt', 'DESC'], main: 'email',
    edit: [[['reply_status', 6], ['form', 6]], [['name', 6], ['email', 6]], [['note', 12]], [['page', 6], ['lang', 6]], [['data', 12]], [['form_key', 6]]],
    labels: {
      reply_status: ['Status', 'new → in_progress → answered. Mark spam to hide it from "new"'], note: ['Internal note', 'For WOA staff only; the sender never sees it'],
      page: ['Sent from page'], lang: ['Site language'], data: ['All answers', 'Exactly as sent; also shown as a table in the panel on the right'], form_key: [`${ADV}Form key`],
    },
    locked: ['form', 'name', 'email', 'page', 'lang', 'data', 'form_key'],
  },
  'api::subscriber.subscriber': {
    list: ['email', 'name', 'lang', 'subscription', 'consent_at'], sort: ['createdAt', 'DESC'], main: 'email',
    edit: [[['email', 6], ['name', 6]], [['subscription', 6], ['lang', 6]], [['source', 6], ['consent_at', 6]]],
    labels: { subscription: ['Subscription', 'unsubscribed = must not get the newsletter'], source: ['Signed up on', 'Page where the person ticked the newsletter box'] },
    locked: ['consent_at', 'source'],
  },
  'plugin::woa.audit': { list: ['createdAt', 'user_name', 'action', 'type_label', 'title'], sort: ['createdAt', 'DESC'], main: 'title' },
  'plugin::woa.review-log': { list: ['createdAt', 'user_name', 'title', 'from_status', 'to_status'], sort: ['createdAt', 'DESC'], main: 'title' },
  'plugin::woa.version': { list: ['createdAt', 'user_name', 'action', 'type_label', 'title'], sort: ['createdAt', 'DESC'], main: 'title' },
};

// Labels and help shared by fields with the same name in several types
const LABELS: Record<string, [string, string?, string?]> = {
  title: ['Title'], section: ['Section'], date: ['Date'], desc: ['Summary for search engines', 'One or two sentences shown in Google results and when the link is shared. Empty = made from the text'],
  body: ['Text', 'The main text. Imported text is HTML; new text can be written normally or in Markdown'], side: ['Side column', 'Optional text in a narrow column next to the main text'],
  hero: ['Header image', 'Wide picture at the top of the page. Upload a new one to replace it'], image: ['Picture', 'Upload a new one to replace it'],
  bg: [`${ADV}Original header file`, 'Site path of the imported picture; used when no image is uploaded'], img: [`${ADV}Original picture file`, 'Site path of the imported picture; used when no picture is uploaded'],
  tabs: ['Tabs', 'Links shown as tabs above the text, to the other pages of this section'], downloads: ['Documents to download', 'Shown as a list of document links. An uploaded file wins over the address'],
  related: [`${ADV}Related pages`, 'List of site addresses'], orig: [`${ADV}Address on olympians.org`, 'Where this came from on the old site'], position: [`${ADV}Order in the list`, 'Set by the import; newer items do not need it'],
  review_status: ['Review status', 'needs_review = ask a colleague to check it; it appears on the home page under "Awaiting review"'], review_note: ['Note for the reviewer', 'What to check, or what to change'],
  excerpt: ['Teaser', 'One or two sentences on news cards'], featured: ['Featured'], news_id: ['Article number'], slug: ['Address part'],
  country: ['Country'], name: ['Name'], olyCount: ['Olympians registered for OLY'], code: ['Code'], fields: ['Contacts'], flag: ['Original flag file'],
  role: ['Role'], meta: ['Sport | Country'], photo: ['Photo'], bio: ['Biography'], order: ['Order', 'Lower numbers come first'],
  youtube_id: ['YouTube id', 'The part after watch?v= in the YouTube address', 'dQw4w9WgXcQ'], thumbnail: ['Cover image', 'Shown before the video plays; empty = the picture from YouTube'],
  used_on: ['Used on pages', 'Filled in automatically: pages of the site that show it'], note: ['Note'], file: ['File'],
  site_path: ['Original file'], language: ['Language'], category: ['Category'],
  question: ['Question'], answer: ['Answer'], page: ['Page', 'Site address of the page'],
  edition: ['Games edition'], year: ['Year'], event_type: ['Type'], start_date: ['Starts'], end_date: ['Ends'], location: ['Place'], description: ['Description'],
  status: ['Status'], deadline: ['Deadline'], amount: ['Amount'], apply_url: ['Application link'], website: ['Website', 'Full address, https://…', 'https://'], logo: ['Logo'],
  key: ['Key'], recipients: ['Alert emails', 'Who should get an email about new answers once an email service is connected; separate with commas'], success_message: ['Thank-you text', 'Shown after sending; empty = the standard text'],
  active: ['Accepting answers', 'No = the form is hidden and answers are refused'], newsletter_optin: ['Has a newsletter box', 'Yes = people can tick "send me the newsletter"'], form: ['Form'], form_key: ['Form key'], email: ['Email'], lang: ['Language'], data: ['Answers'],
  consent_at: ['Consent given'], source: ['Signed up on'], categories: ['Categories'], country_ref: ['Country in the list'],
  action: ['Action'], type_label: ['Section'], uid: ['Content type'], entry_id: ['Entry id'], grant_status: ['Status'], user_name: ['Editor'], user_email: ['Editor email'],
  changed_fields: ['Changed fields'], from_status: ['From'], to_status: ['To'],
  createdAt: ['Created'], updatedAt: ['Last changed'], publishedAt: ['Published'],
};

// Components (repeatable groups of fields inside entries)
const COMPONENTS: Record<string, { labels: Record<string, [string, string?, string?]>; edit: Row[] }> = {
  'shared.link': { labels: { label: ['Text', 'Words on the tab'], href: ['Link', 'Site address, e.g. /woa/about/, or a full web address', '/woa/about/'], selected: ['Current tab', 'Yes on the tab of the page you are editing'] }, edit: [[['label', 6], ['href', 6]], [['selected', 6]]] },
  'shared.download': { labels: { label: ['Document name', 'Link text, e.g. Annual Report 2024'], file: ['File', 'Upload or pick a file; it replaces the original address'], href: [`${ADV}Original file address`, 'Used when no file is chosen'] }, edit: [[['label', 6], ['file', 6]], [['href', 12]]] },
  'noa.field': { labels: { label: ['Kind', 'Address, Phone, Email, Website, President…'], value: ['Text'], links: [`${ADV}Links`, 'Filled by the import'] }, edit: [[['label', 6], ['value', 6]], [['links', 12]]] },
  'shared.social': { labels: { label: ['Network', 'Facebook, Instagram, LinkedIn, X…'], href: ['Profile link', 'Full address, https://…', 'https://'], icon: ['Icon', 'facebook, linkedin, x, instagram, youtube'] }, edit: [[['label', 6], ['href', 6]], [['icon', 6]]] },
};

// Where each interface text appears on the site (filled into "Where it appears" when empty)
const UI_WHERE: Record<string, string> = {
  search: 'Search button in the header and the search window', menu: 'Menu button in the header on phones and tablets', close: 'Close button of the menu, the search and the picture viewer',
  home: 'First link of the breadcrumb trail (Home › …)', skip: 'Hidden link for keyboard users at the top of every page: jumps to the text', noResults: 'Search window, when nothing is found',
  all: 'Filter button that shows all stories', prev: 'Previous-page button under lists of stories', next: 'Next-page button under lists of stories',
  share: 'Share buttons under an article', copyLink: 'Copy-link button under an article', scroll: 'Scroll hint (not shown at the moment)', language: 'Language switcher in the header (read out by screen readers)',
  registerOly: 'OLY registration button in the header', readMore: '"Read More" links on cards and long texts', privacy: 'Privacy policy link in the footer', copyright: 'Copyright line at the bottom of every page',
  org: 'Organisation name: logo text, footer, page titles in search results', notFound: 'Title of the page-not-found (404) page', breadcrumb: 'Name of the breadcrumb trail for screen readers',
  main: 'Name of the main menu for screen readers', footer: 'Name of the footer for screen readers', more: '"More" links in the footer and on the home page', letters: 'A–Z letter filter of the NOA directory',
  year: 'Year filter above lists of news', topic: 'Topic filter above the news list (read out by screen readers)', country: 'Country filter above the news list (first line of the country list)', pages: 'Page numbers under lists (read out by screen readers)', onPage: 'Heading of the "On this page" box on long pages', section: 'Section filter and tabs label',
  playVideo: 'Play button on videos', showLess: 'Button that folds a long text back after "Read More"', formSent: 'Message after a form has been sent', formFailed: 'Message when a form could not be sent',
  formOriginal: 'Link to the olympians.org form, shown when sending fails', formGroup: 'Error under a group of tick boxes when none is ticked',
  newTab: 'Hidden note read out by screen readers after links that open a new tab', results: 'Search window: number of results read out by screen readers ({n} is the number)',
  result1: 'Search window: one result found (read out by screen readers)', subMenu: 'Hidden name of the arrow button that opens a menu section ({label} is the section)',
  pager: 'Name of the previous/next page links under a page (read out by screen readers)', notFoundText: 'Sentence under the title of the page-not-found (404) page',
  // forms: "(optional)", the error summary and the messages under fields ({label} is the question, {name} a file name, {n} {min} {max} numbers)
  formOptional: 'Added after the question of an optional field', formErrorTitle: 'Heading of the error box at the top of a form', formErrorPrefix: 'Word before every error message (read out by screen readers) and in the tab title',
  formFill: 'Error: an empty required field ({label})', formAnswer: 'Error: an empty required question that ends with "?" ({label})', formSelect: 'Error: no option chosen in a list ({label})',
  formFirstName: 'Error: empty first name', formLastName: 'Error: empty last name', formName: 'Error: empty name', formEmail: 'Error: empty email address', formEmailFormat: 'Error: email address in a wrong format',
  formPhone: 'Error: empty phone number', formCountry: 'Error: no country chosen', formCheck: 'Error: a required tick box (consent) not ticked ({label} is the start of its sentence)', formRadio: 'Error: no answer chosen among round buttons', formDate: 'Error: a date that does not exist',
  formDob: 'Error: empty date of birth', formDobPart: 'Error: day, month or year of the birth date missing', formDobReal: 'Error: a birth date that does not exist', formDobYear: 'Error: birth year out of range ({min}, {max})',
  formDobHint: 'Example under "Date of birth"', formDay: 'Label of the day box', formMonth: 'Label of the month box', formYear: 'Label of the year box',
  formShowList: 'Hidden name of the arrow button that opens the country list', formResults: 'Country list: number of matches read out by screen readers ({n})',
  formFileRemove: 'Hidden name of the button that removes a chosen photo ({name})', formFileType: 'Error: a photo that is not JPEG or PNG ({name})', formFileSize: 'Error: a photo over 5 MB ({name})',
  formFileCount: 'Error: more photos than allowed ({max})', formFileMissing: 'Error: no photo chosen', formMB: 'Unit after photo sizes', formDraft: 'Note at the top of a long form when earlier answers are restored',
  formPrivacy: 'Line above the send button of every form ({link} is the privacy policy link, its text is "privacy")',
};

async function ensureLocales(strapi: Core.Strapi) {
  const svc = strapi.plugin('i18n').service('locales');
  const have = (await svc.find()).map((l: any) => l.code);
  for (const [code, name] of [['fr', 'French (fr)'], ['es', 'Spanish (es)']]) if (!have.includes(code)) await svc.create({ code, name });
}

async function ensurePublicRead(strapi: Core.Strapi) {
  const role = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'public' } });
  if (!role) return;
  for (const name of PUBLIC_READ) {
    for (const action of ['find', 'findOne']) {
      const a = `api::${name}.${name}.${action}`;
      const exists = await strapi.db.query('plugin::users-permissions.permission').findOne({ where: { action: a, role: role.id } });
      if (!exists) await strapi.db.query('plugin::users-permissions.permission').create({ data: { action: a, role: role.id } });
    }
  }
}

// First admin from SEED_ADMIN_*; optional local test accounts SEED_EDITOR_* and SEED_AUTHOR_* (to try the editor roles)
async function seedUsers(strapi: Core.Strapi) {
  const users = strapi.service('admin::user');
  const seed = async (prefix: string, roleCode: string | null, first: string, last: string) => {
    const email = process.env[`SEED_${prefix}_EMAIL`]; const password = process.env[`SEED_${prefix}_PASSWORD`];
    if (!email || !password) return;
    if (await strapi.db.query('admin::user').findOne({ where: { email } })) return;
    const role = roleCode ? await strapi.db.query('admin::role').findOne({ where: { code: roleCode } }) : await strapi.service('admin::role').getSuperAdmin();
    await users.create({ email, firstname: first, lastname: last, password, isActive: true, registrationToken: null, roles: role ? [role.id] : [] });
    strapi.log.info(`[woa] ${prefix.toLowerCase()} account created: ${email}`);
  };
  if ((await strapi.db.query('admin::user').count()) === 0) await seed('ADMIN', null, 'WOA', 'Admin');
  await seed('EDITOR', 'strapi-editor', 'Test', 'Editor');
  await seed('AUTHOR', 'strapi-author', 'Test', 'Author');
}

async function configureLists(strapi: Core.Strapi) {
  const cm = strapi.plugin('content-manager').service('content-types');
  const meta = (conf: any, labels: Record<string, [string, string?, string?]>, locked: string[] = []) => Object.fromEntries(Object.entries(conf.metadatas).map(([k, m]: [string, any]) => {
    const l = labels[k] ?? LABELS[k];
    const edit = { ...m.edit, ...(l ? { label: l[0], description: l[1] ?? '', placeholder: l[2] ?? m.edit?.placeholder ?? '' } : {}), ...(locked.includes(k) ? { editable: false } : {}) };
    return [k, { ...m, edit, list: { ...m.list, ...(l ? { label: l[0].replace(ADV, '') } : {}) } }];
  }));
  const rows = (conf: any, edit: Row[]) => edit.map(row => row.filter(([n]) => conf.metadatas[n]).map(([name, size]) => ({ name, size }))).filter(r => r.length);
  for (const [uid, c] of Object.entries(CONF)) {
    try {
      const ct = strapi.contentType(uid as any);
      if (!ct) continue;
      const conf = await cm.findConfiguration(ct);
      const next = {
        settings: { ...conf.settings, mainField: c.main ?? conf.settings.mainField, defaultSortBy: c.sort?.[0] ?? conf.settings.defaultSortBy, defaultSortOrder: c.sort?.[1] ?? conf.settings.defaultSortOrder, pageSize: 20 },
        layouts: { ...conf.layouts, ...(c.list ? { list: c.list.filter(n => conf.metadatas[n]) } : {}), ...(c.edit ? { edit: rows(conf, c.edit) } : {}) },
        metadatas: meta(conf, c.labels ?? {}, c.locked),
      };
      await cm.updateConfiguration(ct, next);
    } catch (e: any) {
      strapi.log.warn(`[woa] layout for ${uid}: ${e.message}`);
    }
  }
  const comp = strapi.plugin('content-manager').service('components');
  for (const [uid, c] of Object.entries(COMPONENTS)) {
    try {
      const component = strapi.components[uid as keyof typeof strapi.components];
      if (!component) continue;
      const conf = await comp.findConfiguration(component);
      await comp.updateConfiguration(component, { settings: conf.settings, layouts: { ...conf.layouts, edit: rows(conf, c.edit) }, metadatas: meta(conf, c.labels) });
    } catch (e: any) {
      strapi.log.warn(`[woa] layout for component ${uid}: ${e.message}`);
    }
  }
}

// "Where it appears" for interface texts that have none yet
async function describeUiStrings(strapi: Core.Strapi) {
  for (const [key, where] of Object.entries(UI_WHERE)) await strapi.db.query('api::ui-string.ui-string').updateMany({ where: { key, $or: [{ appears_on: null }, { appears_on: '' }] }, data: { appears_on: where } });
}

/*
 * Roles (written once per ROLES_VERSION; later changes in Settings → Roles are kept until the next version):
 *   Editor  all website content: create, edit, publish, delete; Media Library; reads and answers form submissions; reads change records
 *   Author  writes and edits drafts of the main content and sends them for review; cannot publish or delete
 * Neither sees the Content-Type Builder or the settings. Super Admin keeps everything.
 */
const MAIN = ['page', 'news-item', 'practice', 'noa', 'leader', 'honorary-member', 'partner', 'document', 'video', 'faq', 'event', 'grant'].map(n => `api::${n}.${n}`);
const SITE = ['nav-item', 'ui-string', 'redirect', 'site-setting'].map(n => `api::${n}.${n}`);
const LISTS = ['news-category', 'document-category', 'country', 'event-type'].map(n => `api::${n}.${n}`);
const RECORDS = ['plugin::woa.audit', 'plugin::woa.review-log', 'plugin::woa.version'];
const MEDIA = ['plugin::upload.read', 'plugin::upload.assets.create', 'plugin::upload.assets.update', 'plugin::upload.assets.download', 'plugin::upload.assets.copy-link'];
const ROLE_PLAN: Record<string, { description: string; cm: [string[], string[]][]; plugin: string[] }> = {
  'strapi-editor': {
    description: 'Edits and publishes all website content, uploads files, reads and answers form submissions. No settings.',
    cm: [[[...MAIN, ...SITE, ...LISTS], ['create', 'read', 'update', 'delete', 'publish']], [['api::form-submission.form-submission'], ['read', 'update', 'delete']],
      [['api::subscriber.subscriber'], ['create', 'read', 'update', 'delete']], [['api::form.form'], ['read', 'update']], [RECORDS, ['read']]],
    plugin: [...MEDIA, 'plugin::upload.assets.delete'],
  },
  'strapi-author': {
    description: 'Writes and edits drafts and sends them for review (Review status = needs_review). Cannot publish or delete.',
    cm: [[MAIN, ['create', 'read', 'update']], [[...SITE, ...LISTS], ['read']]],
    plugin: MEDIA,
  },
};
// bump when ROLE_PLAN or field names change: the roles are written again once (v2: reply_status / subscription)
const ROLES_VERSION = 'roles-v2';
async function setupRoles(strapi: Core.Strapi) {
  const st = strapi.store({ type: 'plugin', name: 'woa' });
  // skip only when this version ran on this database: copied content can carry the flag without the permissions
  if (await st.get({ key: ROLES_VERSION })) {
    const editor = await strapi.db.query('admin::role').findOne({ where: { code: 'strapi-editor' } });
    const has = editor && (await strapi.db.query('admin::permission').count({ where: { role: editor.id, action: 'plugin::content-manager.explorer.publish', subject: 'api::page.page' } }));
    if (has) return;
  }
  const { actionProvider } = strapi.service('admin::permission');
  const ctService = strapi.service('admin::content-type');
  const roleService = strapi.service('admin::role');
  const locales = (await strapi.plugin('i18n').service('locales').find()).map((l: any) => l.code);
  for (const [code, plan] of Object.entries(ROLE_PLAN)) {
    const role = await strapi.db.query('admin::role').findOne({ where: { code } });
    if (!role) continue;
    const permissions: any[] = [];
    for (const [uids, verbs] of plan.cm) for (const verb of verbs) {
      const action = actionProvider.get(`plugin::content-manager.explorer.${verb}`);
      for (const uid of uids) {
        if (!action?.subjects?.includes(uid)) continue;
        const [p] = ctService.getPermissionsWithNestedFields([{ ...action, subjects: [uid] }]);
        const props: any = { ...(p.properties || {}) };
        if (await actionProvider.appliesToProperty('locales', action.actionId, uid)) props.locales = locales;
        permissions.push({ action: p.action, subject: uid, properties: props, conditions: [] });
      }
    }
    for (const a of plan.plugin) if (actionProvider.get(a)) permissions.push({ action: a, subject: null, properties: {}, conditions: [] });
    await roleService.assignPermissions(role.id, permissions);
    await strapi.db.query('admin::role').update({ where: { id: role.id }, data: { description: plan.description } });
    strapi.log.info(`[woa] role ${role.name}: ${permissions.length} permissions`);
  }
  await st.set({ key: ROLES_VERSION, value: { at: new Date().toISOString() } });
}

/*
 * News and Best Practices: the site address is filled in on save, so an editor only writes the title.
 *   news      /news/<next free number>/<title-as-address>/   (French and Spanish start with /fr or /es)
 *   practices /best-practices/<title-as-address>/
 * Fields already filled are never changed. An empty date becomes today.
 */
const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/, '') || 'story';
function autoAddress(strapi: Core.Strapi) {
  const NEWS = 'api::news-item.news-item'; const PRACTICE = 'api::practice.practice';
  strapi.documents.use(async (ctx: any, next: any) => {
    if (![NEWS, PRACTICE].includes(ctx.uid) || !['create', 'update'].includes(ctx.action)) return next();
    const data = ctx.params?.data;
    if (!data) return next();
    const locale = ctx.params.locale || 'en';
    const prefix = locale === 'en' ? '' : `/${locale}`;
    const current = ctx.action === 'update' && ctx.params.documentId ? await strapi.db.query(ctx.uid).findOne({ where: { documentId: ctx.params.documentId, locale, publishedAt: null } }) : null;
    const value = (k: string) => (k in data ? data[k] : current?.[k]);
    const title = value('title');
    if (!title) return next();
    if (ctx.action === 'create' && !value('date')) data.date = new Date().toISOString().slice(0, 10);
    if (ctx.uid === NEWS) {
      let id = value('news_id');
      if (id == null || id === '') {
        const top = await strapi.db.query(NEWS).findMany({ select: ['news_id'], orderBy: { news_id: 'desc' }, where: { news_id: { $notNull: true } }, limit: 1 });
        id = (top[0]?.news_id ?? 0) + 1;
        data.news_id = id;
      }
      if (!value('path')) data.path = `${prefix}/news/${id}/${slugify(title)}/`;
    } else {
      const slug = value('slug') || slugify(title);
      if (!value('slug')) data.slug = slug;
      if (!value('path')) data.path = `${prefix}/best-practices/${slug}/`;
      if (ctx.action === 'create' && !value('section')) {
        const last = await strapi.db.query(PRACTICE).findOne({ select: ['section'], where: { locale, section: { $notNull: true } }, orderBy: { date: 'desc' } });
        if (last?.section) data.section = last.section;
      }
    }
    return next();
  });
}

// Homepage: "Quick start" first, then the WOA widgets, then Strapi's own. A layout the admin rearranged is kept;
// widgets added later are put in front once (HOME_VERSION).
const HOME = ['global::woa-start', 'global::woa-attention', 'global::woa-review', 'global::woa-notifications', 'global::woa-site', 'global::woa-publishing', 'global::woa-visitors', 'global::woa-translations',
  'plugin::content-manager.last-edited-entries', 'plugin::content-manager.last-published-entries', 'global::profile-info', 'global::key-statistics'];
const HOME_VERSION = 2;
async function homeLayout(strapi: Core.Strapi) {
  const store = strapi.store({ type: 'core', name: 'admin' });
  for (const u of await strapi.db.query('admin::user').findMany({ select: ['id'] })) {
    const key = `homepage-layout:${u.id}`; const mark = `woa-homepage-version:${u.id}`;
    const have: any = await store.get({ key });
    if (have && Number((await store.get({ key: mark })) ?? 1) >= HOME_VERSION) continue;
    // the stored layout is validated strictly by Strapi: only version, widgets (width 4, 6, 8 or 12) and updatedAt
    const widgets = have?.widgets?.length ? [{ uid: 'global::woa-start', width: 12 }, ...have.widgets.filter((w: any) => w.uid !== 'global::woa-start')] : HOME.map((uid, i) => ({ uid, width: i === 0 ? 12 : 6 }));
    await store.set({ key, value: { version: 1, widgets, updatedAt: new Date().toISOString() } });
    await store.set({ key: mark, value: HOME_VERSION });
  }
}

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    autoAddress(strapi);
  },
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await ensureLocales(strapi);
    await ensurePublicRead(strapi);
    await seedUsers(strapi);
    await setupRoles(strapi);
    await configureLists(strapi);
    await describeUiStrings(strapi);
    await homeLayout(strapi);
  },
};
