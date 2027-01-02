(function () {
  const D = window.WikiData;
  const C = window.WikiComponents || {};
  const siteHeader = document.getElementById('siteHeader');
  const siteFooter = document.getElementById('siteFooter');
  const loadingStatus = document.getElementById('loadingStatus');
  const main = document.getElementById('main');
  const leftNav = document.getElementById('leftNav');
  const rightNav = document.getElementById('rightNav');
  let searchInput = document.getElementById('searchInput');
  let searchResults = document.getElementById('searchResults');
  let menuToggle = document.getElementById('menuToggle');

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const category = (id) => D.categories.find((c) => c.id === id);
  const pagesIn = (id) => D.pages.filter((p) => p.category === id);
  const page = (cat, id) => D.pages.find((p) => p.category === cat && p.id === id);
  const route = () => (location.pathname.replace(/\/$/, '') || '/').replace('/index.html', '/');
  const ageLabels = ['Stone', 'Copper', 'Bronze', 'Iron', 'Steel'];

  function adSlot(kind) {
    // Keep the home feature break and the separate end-of-article slot.
    if (kind === 'banner' && route() !== '/') return '';
    const [, cat, slug] = route().split('/');
    const record = slug ? page(cat, slug) : category(cat);
    if (D.infoPages[cat] || C.winterPlanner || route() === '/smithing' || record?.example) return '';
    const banner = kind === 'banner';
    return `<div class="ad-slot ad-${esc(kind)}" role="complementary" aria-label="Advertisement"><span class="ad-label">Advertisements</span><ins class="adsbygoogle" style="display:block;${banner ? 'width:100%;height:90px;' : ''}" data-ad-client="ca-pub-1319817671788428" data-ad-slot="6141169453" ${banner ? '' : 'data-ad-format="auto"'} data-full-width-responsive="true"></ins></div>`;
  }
  function loadAds() {
    if (window.__GW_PRERENDER__) return;
    const script = document.querySelector('script[src*="/pagead/js/adsbygoogle.js"]');
    if (!script) return;

    // The asynchronous library and the initial loading screen can finish in either order.
    function start() {
      const pending = new Map();
      for (const unit of document.querySelectorAll('.ad-slot > ins.adsbygoogle:not([data-adsbygoogle-status])')) {
        pending.set(unit.parentElement, unit);
        // A push selects the next unit in DOM order. Do not let a hidden
        // sidebar take the request intended for an article.
        unit.remove();
      }
      if (!pending.size) return;
      const observer = window.ResizeObserver ? new ResizeObserver(requestVisible) : null;
      const reveal = new MutationObserver(requestVisible);
      function requestVisible() {
        if (document.documentElement.classList.contains('loading') || document.body.classList.contains('is-loading')) return;
        for (const [box, unit] of pending) {
          if (!box.isConnected || !box.clientWidth || getComputedStyle(box).visibility !== 'visible') continue;
          pending.delete(box);
          if (observer) observer.unobserve(box);
          box.appendChild(unit);
          try { window.adsbygoogle.push({}); } catch (e) { /* Ads unavailable. */ }
        }
        if (!pending.size) {
          reveal.disconnect();
          window.removeEventListener('resize', requestVisible);
        }
      }
      if (observer) pending.forEach((unit, box) => observer.observe(box));
      else window.addEventListener('resize', requestVisible);
      for (const node of [document.documentElement, document.body]) {
        reveal.observe(node, { attributes: true, attributeFilter: ['class'] });
      }
      requestVisible();
    }

    if (window.adsbygoogle) start();
    else script.addEventListener('load', start, { once: true });
  }
  function setMeta(attr, key, value) {
    let el = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.content = value || '';
  }
  function applySeo(r) {
    if (!window.WikiMeta || !document.head) return;
    const seo = window.WikiMeta.seoFor(r);
    document.title = seo.title;
    setMeta('name', 'description', seo.description);
    setMeta('name', 'keywords', seo.keywords.join(', '));
    setMeta('property', 'og:title', seo.ogTitle);
    setMeta('property', 'og:description', seo.ogDescription);
    setMeta('property', 'og:type', seo.ogType);
    setMeta('property', 'og:url', seo.canonical);
    setMeta('property', 'og:image', seo.ogImage);
    setMeta('name', 'twitter:title', seo.ogTitle);
    setMeta('name', 'twitter:description', seo.ogDescription);
    setMeta('name', 'twitter:image', seo.ogImage);
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = seo.canonical;
    let ld = document.getElementById('vsw-jsonld');
    if (!ld) {
      ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.id = 'vsw-jsonld';
      document.head.appendChild(ld);
    }
    ld.textContent = JSON.stringify(window.WikiMeta.jsonLdFor(r));
  }
  function sourceNotes(entity) {
    if (entity?.references?.length) {
      const links = entity.references.map(s => `<li><a href="${esc(s.url)}">${esc(s.label)}</a></li>`).join('');
      return `<aside class="source-notes"><b>Sources and scope</b><div class="src-meta"><span>${esc(entity.scope)}</span> <span>Updated <time datetime="${esc(entity.lastUpdated)}">${esc(entity.lastUpdated)}</time></span></div><ul>${links}</ul><a href="/contact/">Report a correction</a></aside>`;
    }
    if (entity?.releaseSources) {
      const links = entity.releaseSources.map((s) => `<li><a href="${esc(s.url)}">${esc(s.label)}</a></li>`).join('');
      return `<aside class="source-notes"><b>Developer sources</b><div class="src-meta">Guide updated <time datetime="${esc(entity.lastUpdated)}">${esc(entity.lastUpdated)}</time></div><ul>${links}</ul><a href="https://gamewikihub.com/news/#vintage-story">More Vintage Story news on GameWikiHub</a></aside>`;
    }
    const list = (entity && entity.sources || ['officialWiki', 'officialSite']).map((k) => D.sourceRegistry[k]).filter(Boolean);
    return `<aside class="source-notes"><b>Field sources</b><div class="src-meta"><span>Updated ${esc(D.site.lastUpdated)}</span><span>${esc(D.site.buildStatus)}</span></div><ul>${list.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a> - ${esc(s.note)}</li>`).join('')}</ul></aside>`;
  }
  function sectionsHTML(sections, sourced) {
    return sections.map((s, i) => `<section class="ledger-section"><h3>${C.winterPlanner || sourced ? '' : '<span>' + ageLabels[i % ageLabels.length] + '</span>'}${esc(s.h)}</h3>${s.body || ''}${s.list ? `<div class="craft-grid">${s.list.map((x, n) => `<div><i>${String(n + 1).padStart(2, '0')}</i>${esc(x)}</div>`).join('')}</div>` : ''}</section>`).join('');
  }
  function relatedBlock(p) {
    return `<div class="related-tokens">${relatedPages(p).map((r) => `<a href="${esc(r.href)}">${esc(r.label)}</a>`).join('')}</div>`;
  }
  function relatedPages(p, count = 5) {
    const sameCategory = D.pages
      .filter((candidate) => candidate.category === p.category && candidate.id !== p.id)
      .slice(0, count)
      .map((candidate) => ({ label: candidate.title, href: `/${candidate.category}/${candidate.id}` }));
    const explicit = (p.related || [])
      .filter((r) => r && r.href && r.href !== `/${p.category}`)
      .map((r) => ({ label: r.label, href: r.href }));
    if (C.winterPlanner || p.references?.length) return explicit.slice(0, count);
    const seen = new Set();
    return [...explicit, ...sameCategory].filter((item) => {
      if (seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    }).slice(0, count);
  }
  function renderChrome(active) {
    if (siteHeader && C.renderHeader && !siteHeader.innerHTML.trim()) siteHeader.innerHTML = C.renderHeader(D);
    if (siteFooter && C.renderFooter && !siteFooter.innerHTML.trim()) siteFooter.innerHTML = C.renderFooter(D);
    searchInput = document.getElementById('searchInput');
    searchResults = document.getElementById('searchResults');
    menuToggle = document.getElementById('menuToggle');
    renderLeftNav(active);
    renderRightNav();
    if (document.body) document.body.classList.add('chrome-ready');
    if (loadingStatus) loadingStatus.textContent = 'Navigation mounted. Opening field notes...';
  }
  function revealPage() {
    const finish = () => {
      if (!document.body) return;
      document.body.classList.add('app-ready');
      setTimeout(() => document.body.classList.remove('is-loading'), 280);
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(finish);
    else finish();
  }
  function renderLeftNav(active) {
    if (!leftNav) return;
    if (C.renderLeftSidebar && !leftNav.innerHTML.trim()) leftNav.innerHTML = C.renderLeftSidebar(D);
    if (C.markActiveSidebar) C.markActiveSidebar(leftNav, active);
  }
  function renderRightNav() {
    if (!rightNav) return;
    if (C.renderRightSidebar && !rightNav.innerHTML.trim()) rightNav.innerHTML = C.renderRightSidebar(D);
  }
  function progressStrip() {
    return `<div class="age-strip">${ageLabels.map((a, i) => `<div><span>${esc(a)}</span><b>${['flint', 'ore', 'alloy', 'bloom', 'cementation'][i]}</b></div>`).join('')}</div>`;
  }
  function renderHome() {
    const featured = ['first-day-guide', 'prospecting', 'survive-winter', 'cellars', 'steel-production', 'crop-farming', 'animal-husbandry', 'temporal-storms', 'best-mods'].map((id) => D.pages.find((p) => p.id === id)).filter(Boolean);
    const questions = {
      'first-day-guide': 'What do you need before nightfall?',
      prospecting: 'Where should you take your next reading?',
      'survive-winter': 'Which meal should you eat first? Check your stores against a late harvest.',
      cellars: 'How can you test a storage room?',
      'steel-production': 'What goes inside the coffin and what fuels the fires?',
      'crop-farming': 'What should you plant next?',
      'animal-husbandry': 'How much rye should you save for chickens and sheep?',
      'temporal-storms': 'Where will you wait out the storm?',
      'best-mods': 'Would you prefer a quest list or help finding a waypoint?'
    };
    main.innerHTML = `<section class="workbench-hero"><img src="/assets/images/hero/homepage-hero.svg" alt="Vintage Story voxel wilderness workbench scene" /><div class="hero-shade"><div class="climate-readout"><span>Field notes</span><span>First tools</span><span>Copper</span></div><div class="hero-copy"><span class="kicker">Survival handbook</span><h1>Vintage Story Wiki</h1><p>Choose your first copper tools, plan a winter pantry and find the next step in your workshop.</p><div class="hero-actions"><a href="/getting-started/first-day-guide">First Day</a><a href="/crafting/knapping">Knapping</a><a href="/farming/crop-farming">Farming</a><a href="/smithing/steel-production">Steel</a><a href="/survival/temporal-stability">Temporal Stability</a></div></div></div></section>${progressStrip()}<nav class="game-news" aria-label="Game updates"><strong>News</strong><a data-gwh-news="vintage-story" href="https://gamewikihub.com/news/#vintage-story">Vintage Story news on GameWikiHub</a><a href="https://gamewikihub.com/news/feed.xml" type="application/rss+xml">All games RSS</a><a href="/updates/patch-notes/">Patch guide</a></nav>
      <section class="ledger-page">
        <div class="ledger-section">
          <h2>You have 28 copper nuggets. What should you cast?</h2>
          <p>Check your tool rack first. A pickaxe breaks copper ore into chunks. A hammer turns those chunks into nuggets you can smelt. If you make only a pickaxe, your first haul can sit in storage while you search for more loose copper.</p>
          <ul>
            <li><strong>Neither tool.</strong> Set aside 40 nuggets for both heads. With 28 in hand, look for another 12. Try surface copper or pan sand or gravel.</li>
            <li><strong>Already have a pickaxe.</strong> Put 20 nuggets toward a hammer and keep eight for your next cast. A pickaxe from a Survival Goods trader works for this plan too.</li>
            <li><strong>Only a prospecting pick.</strong> Keep looking for those 12 nuggets. Breaking an ore block with a prospecting pick gives no drops.</li>
          </ul>
          <p>Count the nuggets in your inventory. A surface bit can yield one to three, so four bits cover the gap only if all four give three. If you collect less, keep counting before you head back to the molds.</p>
          <p>Found a patch? Mark it before you leave. Read the <a href="/exploration/prospecting/">prospecting guide</a> for the return trip or check the <a href="/crafting/clay-forming/">clay forming guide</a> before making molds.</p>
          <p>These tool costs and ore drops follow the <a href="https://wiki.vintagestory.at/Mining">Vintage Story mining guide for 1.22.7</a>.</p>
        </div>
      </section>
      ${adSlot('banner')}<section class="manual-layout"><div class="manual-grid">${D.categories.map((c, i) => `<a class="manual-card" href="/${esc(c.id)}"><span class="stamp">${String(i + 1).padStart(2, "0")}</span><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p><small>Browse guides</small></a>`).join('')}</div><aside class="workbench-panel"><div class="journal-title">Pinned Field Notes</div>${featured.map((p) => `<a class="field-link" href="/${esc(p.category)}/${esc(p.id)}"><b>${esc(p.title)}</b><span>${esc(questions[p.id])}</span></a>`).join('')}</aside></section>${adSlot('in-article')}`;
  }
  function fieldExample(example) {
    if (!example) return '';
    const rows = example.rows.map(([label, note], i) => {
      const pit = example === category('crafting')?.example;
      const cellar = example === category('building')?.example;
      const squares = (count, filled) => '<span aria-hidden="true" class="plan ' + (pit ? 'pit' : 'cellar') + '">' +
        Array.from({ length: count }, (_, n) => n < filled ? '<i></i>' : '<i class="empty"></i>').join('') + '</span>';
      const diagram = pit ? squares(4, i ? 1 : 4) : cellar ? squares(i ? 48 : 64, i ? 48 : 64) : '';
      return '<div><dt>' + esc(label) + '</dt><dd>' + diagram + esc(note) + '</dd></div>';
    }).join('');
    return '<section class="field-example"><h2>' + esc(example.title) + '</h2><dl>' + rows + '</dl><p>' + esc(example.end) + '</p></section>';
  }
  function renderCategory(id) {
    const c = category(id);
    if (!c) return render404(id);
    const cards = pagesIn(id).map(p => {
      const hint = c.cardNotes?.[p.id];
      return hint ? { ...p, summary: hint[0], keyInfo: [hint[1]] } : p;
    });
    if (c.pageOrder) {
      const rank = (p) => {
        const pos = c.pageOrder.indexOf(p.id);
        return pos < 0 ? c.pageOrder.length : pos;
      };
      cards.sort((a, b) => rank(a) - rank(b));
    }
    const ledger = id === 'smithing' ? `
      <h2>What if you already have three iron ingots?</h2>
      <p>Count finished iron before loading the bloomery. For an anvil you need ten ingots. Three in the chest leave seven to make. Here is a plan for 150 loose iron nuggets.</p>
      <ol>
        <li><strong>First firing</strong> · Load 120 nuggets and six charcoal. Refine the six blooms. With the original three ingots you now have nine, one short.</li>
        <li><strong>Second firing</strong> · Take 20 of the 30 remaining nuggets and one charcoal. Refine the last bloom. Keep the other ten nuggets for another project.</li>
        <li><strong>At the forge</strong> · Put five ingots aside for each half. Keep one powdered borax ready to weld them. The seven charcoal above cover only the bloomery.</li>
      </ol>
      <p>If you have four finished ingots instead of three, a single full firing gets you to ten. Check the chest before you spend bricks on a second furnace. These counts assume no metal lost while smithing.</p>` : '';
    const notes = [c.lead, c.tip].filter(Boolean).map(line => `<p>${esc(line)}</p>`).join('') + ledger + fieldExample(c.example);
    main.innerHTML = `${adSlot('banner')}<section class="category-ledger"><span class="kicker">Field section</span><h1>${esc(c.heading || c.title)}</h1><p>${esc(c.intro || c.summary)}</p>${notes}</section><section class="manual-grid wide">${cards.map((p, i) => `<a class="manual-card" href="/${esc(p.category)}/${esc(p.id)}"><span class="stamp">${esc(c.title.slice(0, 3).toUpperCase())}-${String(i + 1).padStart(2, '0')}</span><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><small>${esc(p.keyInfo.slice(0, 2).join(' / '))}</small></a>`).join('')}</section>${c.references?.length ? `<div class="category-ledger">${sourceNotes(c)}</div>` : ''}${adSlot('in-article')}`;
  }
  function renderDetail(cat, id) {
    const c = category(cat);
    const p = page(cat, id);
    if (!c || !p) return render404(cat + '/' + id);
    main.innerHTML = `${adSlot('banner')}<article class="ledger-page"><header class="ledger-head"><div><div class="breadcrumb"><a href="/${esc(c.id)}">${esc(c.title)}</a> / ${esc(p.title)}</div><h1>${esc(p.title)}</h1><p>${esc(p.summary)}</p></div></header><div class="ledger-layout"><div>${C.winterPlanner || ''}${sectionsHTML(p.sections, p.references?.length)}${C.winterPlanner || p.references?.length ? '' : relatedBlock(p)}${fieldExample(p.example)}${sourceNotes(p)}</div><aside class="article-rail"><div class="toolrack"><b>Key Information</b>${p.keyInfo.map((x) => `<span>${esc(x)}</span>`).join('')}</div><div class="inspection-card"><b>Workbench Tags</b><a href="/${esc(c.id)}">${esc(c.title)}</a>${relatedPages(p, 5).map((x) => `<a href="${esc(x.href)}">${esc(x.label)}</a>`).join('')}</div></aside></div></article>${adSlot('in-article')}`;
  }
  function renderInfo(slug) {
    const p = D.infoPages[slug];
    if (!p) return render404(slug);
    main.innerHTML = `${adSlot('banner')}<article class="ledger-page"><header class="ledger-head"><div><div class="breadcrumb">Camp Records / ${esc(p.title)}</div><h1>${esc(p.title)}</h1></div></header><div class="ledger-layout"><section class="ledger-section">${p.body}</section><aside class="inspection-card"><b>Camp Records</b><a href="/about">About</a><a href="/privacy-policy">Privacy Policy</a><a href="/contact">Contact</a></aside></div>${slug === 'contact' || slug === 'privacy-policy' ? '' : sourceNotes(p)}</article>`;
  }
  function render404(slug) {
    main.innerHTML = `<section class="ledger-page"><header class="ledger-head"><div><h1>Field Note Missing</h1><p>No field record found for <code>${esc(slug)}</code>.</p><p><a href="/">Return to camp</a></p></div></header></section>`;
  }
  function navigate() {
    const r = route();
    renderChrome(r);
    const seg = r.split('/').filter(Boolean);
    if (r === '/') renderHome();
    else if (seg.length === 1 && category(seg[0])) renderCategory(seg[0]);
    else if (seg.length === 1 && D.infoPages[seg[0]]) renderInfo(seg[0]);
    else if (seg.length === 2) renderDetail(seg[0], seg[1]);
    else render404(r);
    applySeo(r);
    setTimeout(loadAds, 0);
  }
  function go(path) {
    const clean = path.replace(/\/$/, '') || '/';
    if (clean === route()) return;
    history.pushState({}, '', clean);
    if (leftNav) leftNav.classList.remove('open');
    navigate();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const searchIndex = Array.isArray(D.searchIndex) ? D.searchIndex : [...D.categories.map((c) => ({ title: c.title, sub: 'Field Section', href: '/' + c.id, tags: c.summary })), ...D.pages.map((p) => ({ title: p.title, sub: category(p.category).title, href: '/' + p.category + '/' + p.id, tags: p.keyInfo.join(' ') })), ...Object.entries(D.infoPages).map(([k, p]) => ({ title: p.title, sub: 'Camp Record', href: '/' + k, tags: p.body }))];
  // Use directory URLs in live search and filter results as well as in static pages.
  function pageHref(href) {
    return href.replace(/^(\/[\w-]+(?:\/[\w-]+)*)(?=[?#]|$)/, '$1/');
  }

  function runSearch(q) {
    if (!searchResults) return;
    if (!q) { searchResults.classList.remove('open'); return; }
    const low = q.toLowerCase();
    const matches = searchIndex.filter((x) => (x.title + ' ' + x.sub + ' ' + x.tags).toLowerCase().includes(low)).slice(0, 12);
    searchResults.innerHTML = matches.length ? matches.map((m) => `<a href="${esc(pageHref(m.href))}">${esc(m.title)}<span>${esc(m.sub)}</span></a>`).join('') : '<div class="empty">No field notes match.</div>';
    searchResults.classList.add('open');
  }
  renderChrome(route());
  if (searchInput) searchInput.addEventListener('input', () => runSearch(searchInput.value.trim()));
  if (searchInput) searchInput.addEventListener('focus', () => runSearch(searchInput.value.trim()));
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) { if (searchResults && !e.target.closest('.search')) searchResults.classList.remove('open'); return; }
    const href = a.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('#')) return;
    const url = new URL(href, location.origin);
    if (url.origin !== location.origin) return;
    if (!window.__GW_PRERENDER__) {
      if (searchInput) searchInput.value = '';
      if (searchResults) searchResults.classList.remove('open');
      return;
    }
    e.preventDefault();
    if (searchInput) searchInput.value = '';
    if (searchResults) searchResults.classList.remove('open');
    go(url.pathname);
  });
  document.addEventListener('keydown', (e) => {
    if (searchInput && e.key === '/' && document.activeElement !== searchInput) { e.preventDefault(); searchInput.focus(); }
    if (searchResults && e.key === 'Escape') searchResults.classList.remove('open');
  });
  window.addEventListener('popstate', () => { if (window.__GW_PRERENDER__) navigate(); });
  if (menuToggle && leftNav) menuToggle.onclick = () => leftNav.classList.toggle('open');
  if (window.__GW_PRERENDER__) {
    navigate();
  } else {
    setTimeout(loadAds, 0);
  }
  revealPage();
  if (document.documentElement?.hasAttribute?.('data-gwh-static')) document.documentElement.classList.add('gwh-bound');
})();
