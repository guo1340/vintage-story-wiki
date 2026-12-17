// The static link remains usable offline and with scripts disabled.
(() => {
  const anchor = document.querySelector('a[data-gwh-news]');
  if (!anchor) return;
  fetch('https://gamewikihub.com/news/headlines.json', {credentials:'omit', referrerPolicy:'no-referrer'})
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      const item = data?.[anchor.dataset.gwhNews];
      if (!item || !/^https:\/\/gamewikihub\.com\/news\/[a-z0-9-]+\/$/.test(item.link)
          || typeof item.title !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(item.event)) return;
      const headline = document.createElement('a');
      headline.href = item.link;
      headline.textContent = item.event + ' · ' + item.title + ' →';
      headline.style.cssText = 'display:block;max-width:100%;margin:12px 0;font:600 15px/1.5 system-ui;overflow-wrap:anywhere;text-transform:none;letter-spacing:normal;text-decoration:underline;text-underline-offset:3px';
      const group = anchor.parentElement;
      if (group && group.querySelectorAll('a').length > 1) group.after(headline);
      else anchor.after(headline);
    }).catch(()=>{ /* Keep the archive link on slow or unavailable networks. */ });
})();
