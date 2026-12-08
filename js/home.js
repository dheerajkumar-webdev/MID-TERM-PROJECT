/* Homepage */
(function () {
  const { esc } = App;

  App.page('home', async () => {
    // Sections load independently so a failure in one does not break the page.
    const section = async (id, fn) => {
      const el = document.getElementById(id);
      try { el.innerHTML = await fn(); } catch (err) { el.innerHTML = App.errorState(err.message, id + '-retry'); }
    };
    const catCard = (c) => App.categoryCard(c, `${c.count} ${c.type === 'local' ? 'service' : 'skill'}${c.count === 1 ? '' : 's'}`);

    await Promise.all([
      section('home-local-cats', async () => (await API.categories.list('local')).slice(0, 8).map(catCard).join('')),
      section('home-digital-cats', async () => (await API.categories.list('digital')).slice(0, 8).map(catCard).join('')),
      section('home-popular', async () => (await API.providers.list({ sort: 'orders', limit: 4 })).items.map(App.providerCard).join('')),
      section('home-top', async () => (await API.providers.list({ sort: 'rating', limit: 4 })).items.map(App.providerCard).join('')),
      section('home-reviews', async () => {
        const r = await API.reviews.list({ rating: 5, page: 1, perPage: 12 });
        const items = r.items.filter((x) => x.comment).slice(0, 3);
        return items.map((x) => `<figure class="quote-card reveal">${icon('quote')}<blockquote>${esc(x.comment)}</blockquote><figcaption>${App.avatar({ id: x.customerId, name: x.customerName, avatar: x.customerAvatar }, 42)}<div><b>${esc(x.customerName)}</b><small>on “${esc(x.listingTitle)}”</small></div>${App.stars(x.rating)}</figcaption></figure>`).join('');
      }),
    ]);

    try {
      const s = await API.stats.home();
      const set = (id, v, suf = '') => { const el = document.getElementById(id); if (el) App.countUp(el, v, 1400, suf); };
      set('st-providers', s.providers); set('st-services', s.services + s.skills); set('st-orders', s.completed, '+'); set('st-cities', s.cities);
      document.getElementById('st-rating').textContent = s.avgRating.toFixed(1);
    } catch { /* stats are decorative */ }

    // Provider-count stat on the two marketplace cards
    API.categories.list().then((all) => {
      const l = all.filter((c) => c.type === 'local').reduce((a, c) => a + c.count, 0);
      const d = all.filter((c) => c.type === 'digital').reduce((a, c) => a + c.count, 0);
      const a = document.getElementById('mk-local-count'), b = document.getElementById('mk-digital-count');
      if (a) a.textContent = `${l} live services`; if (b) b.textContent = `${d} live skills`;
    }).catch(() => {});
  });
})();
