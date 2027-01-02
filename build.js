'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;

function mkEl() {
  return {
    _html: '',
    _text: '',
    attributes: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    set innerHTML(v) { this._html = String(v); },
    get innerHTML() { return this._html; },
    set textContent(v) { this._text = String(v); },
    get textContent() { return this._text; },
    setAttribute(k, v) { this.attributes[k] = v; },
    getAttribute(k) { return this.attributes[k] || null; },
    addEventListener() {},
    querySelector() { return mkEl(); },
    querySelectorAll() { return []; },
    appendChild() {},
    remove() {},
    closest() { return null; },
    focus() {},
    blur() {}
  };
}

const els = {};
['siteHeader', 'siteFooter', 'main', 'leftNav', 'rightNav', 'searchInput', 'searchResults', 'menuToggle'].forEach((id) => { els[id] = mkEl(); });
const headEl = mkEl();
global.document = {
  getElementById: (id) => els[id] || null,
  querySelector: () => mkEl(),
  querySelectorAll: () => [],
  createElement: () => mkEl(),
  addEventListener() {},
  get activeElement() { return mkEl(); },
  head: headEl
};
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
global.history = { pushState() {} };
let CURRENT = '/';
global.location = { get pathname() { return CURRENT; }, origin: 'https://vintage-story.gamewikihub.com' };
global.window = { addEventListener() {}, scrollTo() {}, adsbygoogle: [] };
global.URL = URL;
global.setTimeout = () => {};

require('./js/data.js');
global.window.WikiData = window.WikiData;
require('./js/meta.js');
global.window.WikiMeta = window.WikiMeta;
require('./js/components/header.js');
require('./js/components/sidebar.js');
require('./js/components/footer.js');
const D = window.WikiData;
const M = window.WikiMeta;
const APP = require.resolve('./js/app.js');

function escAttr(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escText(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function renderMain(route) {
  CURRENT = route;
  delete require.cache[APP];
  els.main._html = '';
  els.siteHeader._html = '';
  els.siteFooter._html = '';
  els.leftNav._html = '';
  els.rightNav._html = '';
  require('./js/app.js');
  return els.main._html;
}
function headBlock(route) {
  const seo = M.seoFor(route);
  const tags = [
    `<title>${escText(seo.title)}</title>`,
    `<meta name="description" content="${escAttr(seo.description)}" />`,
    `<meta name="keywords" content="${escAttr((seo.keywords || []).join(', '))}" />`,
    `<link rel="canonical" href="${escAttr(seo.canonical)}" />`,
    ...(route === '/' ? ['<link rel="alternate" type="application/rss+xml" title="GameWikiHub news" href="https://gamewikihub.com/news/feed.xml" />'] : []),
    `<meta property="og:site_name" content="Vintage Story Wiki" />`,
    `<meta property="og:title" content="${escAttr(seo.ogTitle)}" />`,
    `<meta property="og:description" content="${escAttr(seo.ogDescription)}" />`,
    `<meta property="og:type" content="${escAttr(seo.ogType)}" />`,
    `<meta property="og:url" content="${escAttr(seo.canonical)}" />`,
    `<meta property="og:image" content="${escAttr(seo.ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escAttr(seo.ogTitle)}" />`,
    `<meta name="twitter:description" content="${escAttr(seo.ogDescription)}" />`,
    `<meta name="twitter:image" content="${escAttr(seo.ogImage)}" />`
  ];
  return '    ' + tags.join('\n    ');
}
// Directory pages are served at the trailing-slash URL. Leave files and fragments intact.
function directPageLinks(html) {
  return html.replace(/(<a\b[^>]*?\shref=["'])(\/[\w-]+(?:\/[\w-]+)*)(?=["'?#])/gi, '$1$2/');
}

function buildPage(template, route) {
  let html = template.replace(/\s*<script defer src="\/js\/hub-news\.js"><\/script>/g, '');
  if (route === '/') {
    html = html.replace('</head>', '  <script defer src="/js/hub-news.js"></script>\n  </head>');
  }
  const winter = route === '/guides/survive-winter';
  window.WikiComponents.winterPlanner = winter
    ? fs.readFileSync(path.join(ROOT, 'js/components/winter-food.html'), 'utf8')
    : '';
  if (winter) {
    html = html.replace('</head>', '  <link rel="stylesheet" href="/css/winter-food.css" />\n    <script defer src="/js/winter-food.js"></script>\n  </head>');
  }
  const info = M.routeInfo(route);
  const field = info.kind === 'category' ? info.category.example : info.page?.example;
  if (field) {
    html = html.replace('</head>', '  <link rel="stylesheet" href="/css/field-examples.css" />\n  </head>');
  }
  if (info.kind === 'info' || winter || route === '/smithing' || field) {
    html = html.replace(/\s*<script\b[^>]*\bsrc="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^"]*"[^>]*><\/script>/g, '');
  }
  html = html.replace(/<!-- vsw:head -->[\s\S]*?<!-- \/vsw:head -->/, '<!-- vsw:head -->\n' + headBlock(route) + '\n    <!-- /vsw:head -->');
  html = html.replace(/<script type="application\/ld\+json" id="vsw-jsonld">[\s\S]*?<\/script>/, '<script type="application/ld+json" id="vsw-jsonld">' + JSON.stringify(M.jsonLdFor(route)) + '</script>');
  const mainHtml = renderMain(route);
  // index.html is also the next build's input. Replace previously rendered slots
  // instead of nesting navigation or copying the homepage state to other routes.
  const home = route === '/';
  const narrowScreen = '<style id="home-width">body { min-width: 0; }</style>';
  html = html.replace(narrowScreen, '');
  if (home) html = html.replace('</head>', narrowScreen + '</head>');
  html = html.replace(/<body class="(?:is-loading|chrome-ready app-ready)">/,
    home ? '<body class="chrome-ready app-ready">' : '<body class="is-loading">');
  for (const [tag, id] of [['header','siteHeader'], ['aside','leftNav'], ['aside','rightNav'], ['footer','siteFooter']]) {
    const slot = new RegExp('(<'+tag+' [^>]*id="'+id+'">)[\\s\\S]*?(</'+tag+'>)', 'g');
    const contents = home || id === 'siteHeader' ? els[id].innerHTML : '';
    if (html.match(slot)?.length !== 1 || ((home || id === 'siteHeader') && !contents.trim())) {
      throw new Error('Missing navigation slot ' + id + ' for ' + route);
    }
    html = html.replace(slot, (_, start, end) => start + contents + end);
  }
  const fallback = '<noscript><footer class="site"><nav class="footer-links" aria-label="Site information"><a href="/privacy-policy/">Privacy Policy</a></nav></footer></noscript>';
  html = html.replace(fallback, '');
  if (!home) html = html.replace('<footer class="site" id="siteFooter"></footer>', slot => slot + fallback);
  const hideControls = '#siteHeader .search, #siteHeader .menu-toggle { display: none; } ';
  html = html.replace(hideControls, '').replace('<noscript><style>', '<noscript><style>' + hideControls);
  html = html.replace(/<main id="main">[\s\S]*?<\/main>/, '<main id="main">' + mainHtml + '</main>');
  return directPageLinks(html);
}
function routes() {
  return ['/', '/about', '/privacy-policy', '/contact']
    .concat(D.categories.map((c) => '/' + c.id))
    .concat(D.pages.map((p) => '/' + p.category + '/' + p.id));
}
function outPath(route) {
  return route === '/' ? path.join(ROOT, 'index.html') : path.join(ROOT, route.replace(/^\//, ''), 'index.html');
}
function writeSitemap(allRoutes) {
  const urls = allRoutes.map((r) => {
    const loc = M.seoFor(r).canonical;
    const info = M.routeInfo(r);
    const modified = r === '/' ? '2026-12-18' : info.page?.lastUpdated || (info.kind === 'category' && info.category.lastUpdated) || D.site.lastUpdated;
    return `  <url><loc>${loc}</loc><lastmod>${r === '/privacy-policy' ? '2026-12-30' : modified}</lastmod><changefreq>${r === '/' ? 'daily' : 'weekly'}</changefreq><priority>${r === '/' ? '1.0' : (r.split('/').filter(Boolean).length === 1 ? '0.8' : '0.7')}</priority></url>`;
  }).join('\n');
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, 'utf8');
}
function run() {
  const template = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const allRoutes = routes();
  allRoutes.forEach((route) => {
    const file = outPath(route);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, staticArticle(route, buildPage(template, route)), 'utf8');
  });
  writeSitemap(allRoutes);
  console.log('Static prerender complete: ' + allRoutes.length + ' HTML files generated.');
}
run();

// Include hand-picked next steps in the static article, even without JavaScript.
function addFurtherReading() {
  const links = {
    "crafting/windmill-power/index.html": [
      [
        "https://vintage-story.gamewikihub.com/crafting/mechanical-power/",
        "Check mechanical power requirements"
      ]
    ],
    "creatures/weapons/index.html": [
      [
        "https://gamewikihub.com/news/vintage-story-combat-preview/",
        "Read the Vintage Story 1.23 melee preview"
      ],
      [
        "https://vintage-story.gamewikihub.com/smithing/armor/",
        "Compare iron armor costs by piece"
      ]
    ],
    "exploration/biomes/index.html": [
      [
        "https://vintage-story.gamewikihub.com/exploration/ruins-lore/",
        "Explore ruins and lore"
      ]
    ],
    "exploration/cave-exploration/index.html": [
      [
        "https://vintage-story.gamewikihub.com/building/lighting/",
        "Light a mine and workshop"
      ]
    ],
    "exploration/prospecting/index.html": [
      [
        "https://vintage-story.gamewikihub.com/guides/find-ore-fast/",
        "Narrow a deep ore search"
      ]
    ],
    "farming/fruit-trees/index.html": [
      [
        "https://vintage-story.gamewikihub.com/farming/bee-keeping/",
        "Start keeping bees"
      ]
    ],
    "getting-started/index.html": [
      [
        "https://vintage-story.gamewikihub.com/",
        "Browse all Vintage Story guides"
      ]
    ],
    "guides/build-a-windmill/index.html": [
      [
        "https://vintage-story.gamewikihub.com/updates/upcoming-features/",
        "Check the Vintage Story 1.23 windmill preview"
      ]
    ],
    "guides/find-ore-fast/index.html": [
      [
        "https://vintage-story.gamewikihub.com/world-generation/ore-abundance/",
        "Understand world ore abundance settings"
      ]
    ],
    "guides/survive-winter/index.html": [
      [
        "https://vintage-story.gamewikihub.com/about/",
        "How this guide checks winter food estimates"
      ]
    ],
    "mods/qol-mods/index.html": [
      [
        "https://vintage-story.gamewikihub.com/mods/graphics-mods/",
        "Review graphics mods"
      ]
    ],
    "survival/temporal-stability/index.html": [
      [
        "https://vintage-story.gamewikihub.com/guides/temporal-storms/",
        "Prepare for a temporal storm"
      ]
    ]
  };
  const escapeText = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  for (const [name, items] of Object.entries(links)) {
    const file = require('path').join(__dirname, name);
    const doc = fs.readFileSync(file, 'utf8');
    if (doc.split('</main>').length !== 2 || doc.includes('aria-label="Further reading"')) {
      throw new Error('Unexpected article layout in ' + name);
    }
    const anchors = items.map(([url, label]) =>
      '<a style="display:block;min-width:0;padding:.5rem 0;overflow-wrap:anywhere;text-decoration:underline;text-underline-offset:.22em;color:inherit;font-size:1rem" href="' + url + '">' + escapeText(label) + '</a>'
    ).join('');
    const nav = '<nav aria-label="Further reading" style="display:flex;flex-wrap:wrap;align-items:center;gap:.55rem 1rem;margin:2.25rem 0 1.25rem;padding:1rem;border:1px solid currentColor;border-radius:.45rem;text-align:left;line-height:1.45"><strong style="font-size:.9rem">Further reading</strong>' + anchors + '</nav>';
    const end = doc.includes('<nav class="gwh-collection"') ? '<nav class="gwh-collection"' : '</main>';
    fs.writeFileSync(file, doc.replace(end, () => nav + '\n' + end));
  }
}
addFurtherReading();

// Serve the article immediately. Only interactive navigation waits for app.js.
function staticArticle(route, html) {
  const key = route.replace(/\/+$/, '');
  if (!key || key === '/404' || /<meta name="robots" content="noindex/i.test(html)) return html;
  const collections = {
    "/farming/crop-farming": "<nav class=\"gwh-collection\" aria-label=\"Related guide collection\"><a href=\"https://gamewikihub.com/guide-planner#read=vintage-story.farming.crop-farming,vintage-story.farming.food-preservation,vintage-story.guides.survive-winter\">Winter stores in Guide Planner <span aria-hidden=\"true\">→</span></a><p>Choose crops and storage, then check which food batches you can finish before they spoil.</p></nav>",
    "/farming/food-preservation": "<nav class=\"gwh-collection\" aria-label=\"Related guide collection\"><a href=\"https://gamewikihub.com/guide-planner#read=vintage-story.farming.crop-farming,vintage-story.farming.food-preservation,vintage-story.guides.survive-winter\">Winter stores in Guide Planner <span aria-hidden=\"true\">→</span></a><p>Choose crops and storage, then check which food batches you can finish before they spoil.</p></nav>",
    "/guides/survive-winter": "<nav class=\"gwh-collection\" aria-label=\"Related guide collection\"><a href=\"https://gamewikihub.com/guide-planner#read=vintage-story.farming.crop-farming,vintage-story.farming.food-preservation,vintage-story.guides.survive-winter\">Winter stores in Guide Planner <span aria-hidden=\"true\">→</span></a><p>Choose crops and storage, then check which food batches you can finish before they spoil.</p></nav>"
  };
  const pack = collections[key];
  const styles = `<style id="gwh-static">
    html[data-gwh-static] .loading-screen { display: none !important; }
    body.is-loading { overflow: auto; }
    html[data-gwh-static] body { min-width: 0; }
    html[data-gwh-static] #main { min-width: 0; visibility: visible; opacity: 1; pointer-events: auto; transform: none; }
    html[data-gwh-static]:not(.gwh-bound) :is(header .search, #menuToggle) { display: none; }
    #main .gwh-collection { display: block; margin: 2rem 0 1rem; padding: 1rem 1.15rem; border-inline-start: .22rem solid currentColor; background: color-mix(in srgb,currentColor 5%,transparent); font: inherit; line-height: 1.55; overflow-wrap: anywhere; }
    #main .gwh-collection a { display: inline-block; padding: .25rem 0; font-weight: 700; text-decoration: underline; text-underline-offset: .18em; }
    #main .gwh-collection a:focus-visible { outline: 2px solid currentColor; outline-offset: .2rem; }
    #main .gwh-collection p { margin: .3rem 0 0; color: inherit; }
  </style>`;
  return html.replace('<html lang="en">', '<html lang="en" data-gwh-static>')
    .replace(/<body class="(?:is-loading|pzw-loading|site-loading)">/, '<body class="chrome-ready app-ready">')
    .replace('</head>', () => styles + '\n</head>')
    .replace('src="/js/app.js"', 'src="/js/app.js?v=static-20270102"')
    .replace('</main>', () => (pack || '') + '</main>');
}
