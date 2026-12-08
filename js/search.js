/* Shared search helpers: hero/search bars with suggestions + the Search Results page (advanced search). */
(function () {
  const { esc } = App;

  /** Turns any search form into: autocomplete + redirect to the right page. */
  App.bindSearchForm = (form, { typeSelector, defaultType = 'all' } = {}) => {
    if (!form) return;
    const input = form.querySelector('input[type="search"], input[name="q"]');
    const getType = () => (typeSelector ? (form.querySelector(typeSelector) || {}).value || defaultType : defaultType);
    App.attachSuggest(input, { getType, onPick: (s) => { location.href = App.url(App.suggestTarget(s)); } });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      const city = form.querySelector('[name="city"]');
      const type = getType();
      const p = new URLSearchParams();
      if (q) p.set('q', q);
      if (city && city.value) p.set('city', city.value);
      if (type === 'local') location.href = App.url('pages/services.html?' + p);
      else if (type === 'digital') location.href = App.url('pages/skills.html?' + p);
      else { p.set('type', 'all'); location.href = App.url('pages/search.html?' + p); }
    });
  };

  /* ------------------------------------------------------- Search Results */
  App.page('search', async () => {
    const qs = App.params();
    const state = { q: qs.q || '', type: qs.type || 'all', category: qs.category || '', city: qs.city || '', minPrice: qs.minPrice || '', maxPrice: qs.maxPrice || '', rating: qs.rating || '', sort: qs.sort || 'popular', page: 1, tab: qs.tab || 'listings' };
    const form = document.getElementById('adv-form');
    const cities = API.citiesSync();
    form.elements.city.innerHTML = '<option value="">All cities</option>' + cities.map((c) => `<option>${c}</option>`).join('');
    const fillCats = () => {
      const t = form.elements.type.value;
      const cats = API.categoriesSync(t === 'all' ? '' : t);
      form.elements.category.innerHTML = '<option value="">All categories</option>' + cats.map((c) => `<option value="${c.id}">${esc(c.name)}${t === 'all' ? ` (${c.type === 'local' ? 'Local' : 'Digital'})` : ''}</option>`).join('');
    };
    form.elements.type.value = state.type; fillCats();
    ['q', 'category', 'city', 'minPrice', 'maxPrice', 'rating', 'sort'].forEach((k) => { if (form.elements[k]) form.elements[k].value = state[k]; });
    form.elements.type.addEventListener('change', fillCats);
    App.attachSuggest(form.elements.q, { getType: () => form.elements.type.value, onPick: (s) => { location.href = App.url(App.suggestTarget(s)); } });
    document.getElementById('adv-toggle').onclick = (e) => { const p = document.getElementById('adv-panel'); p.hidden = !p.hidden; e.currentTarget.setAttribute('aria-expanded', !p.hidden); };
    if (qs.city || qs.category || qs.minPrice || qs.maxPrice || qs.rating) document.getElementById('adv-panel').hidden = false;

    const results = document.getElementById('results'), pager = document.getElementById('pager'), count = document.getElementById('result-count');
    const tabs = document.getElementById('search-tabs');

    async function run() {
      results.className = state.tab === 'providers' ? 'grid providers' : 'grid cards';
      results.innerHTML = App.skeletons(6);
      count.textContent = 'Searching…';
      try {
        const sync = () => { const p = new URLSearchParams(); ['q', 'type', 'category', 'city', 'minPrice', 'maxPrice', 'rating', 'sort', 'tab'].forEach((k) => { if (state[k] && !(k === 'type' && state[k] === 'all') && !(k === 'sort' && state[k] === 'popular') && !(k === 'tab' && state[k] === 'listings')) p.set(k, state[k]); }); history.replaceState(null, '', '?' + p); };
        sync();
        const [lr, pr] = await Promise.all([
          API.listings.query({ ...state, category: state.category || undefined, type: state.type, perPage: 15 }),
          API.providers.list({ q: state.q, city: state.city, specialization: state.type === 'all' ? '' : state.type }),
        ]);
        tabs.querySelector('[data-tab="listings"] b').textContent = lr.total;
        tabs.querySelector('[data-tab="providers"] b').textContent = pr.total;
        if (state.tab === 'providers') {
          const sl = Pagination.slice(pr.items, state.page, 15);
          count.innerHTML = `<b>${pr.total}</b> provider${pr.total === 1 ? '' : 's'} found${state.q ? ` for “${esc(state.q)}”` : ''}`;
          results.innerHTML = sl.items.length ? sl.items.map(App.providerCard).join('') : App.empty({ icon: 'users', title: 'No providers match your search', text: 'Try a different keyword or clear the filters.' });
          Pagination.render(pager, { total: pr.total, page: sl.page, perPage: 15, label: 'providers', onChange: (p) => { state.page = p; run(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
        } else {
          count.innerHTML = `<b>${lr.total}</b> result${lr.total === 1 ? '' : 's'}${state.q ? ` for “${esc(state.q)}”` : ''}`;
          results.innerHTML = lr.items.length ? lr.items.map(App.listingCard).join('') : App.empty({ icon: 'search', title: 'No results found', text: 'Try a different keyword, remove some filters, or browse by category.', action: `<a class="btn btn-primary" href="${App.url('pages/categories.html')}">Browse categories</a>` });
          Pagination.render(pager, { total: lr.total, page: lr.page, perPage: 15, label: 'results', onChange: (p) => { state.page = p; run(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
        }
        App.revealAll();
      } catch (err) {
        results.innerHTML = App.errorState(err.message, 'retry-search');
        document.getElementById('retry-search').onclick = run;
      }
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const min = form.elements.minPrice.value, max = form.elements.maxPrice.value;
      if (min && max && +min > +max) return App.toast('Minimum price cannot be higher than maximum price.', 'error');
      ['q', 'type', 'category', 'city', 'minPrice', 'maxPrice', 'rating', 'sort'].forEach((k) => { state[k] = form.elements[k].value.trim(); });
      state.page = 1; run();
    });
    form.elements.sort.addEventListener('change', () => { state.sort = form.elements.sort.value; state.page = 1; run(); });
    document.getElementById('adv-reset').onclick = () => { form.reset(); fillCats(); Object.assign(state, { q: '', type: 'all', category: '', city: '', minPrice: '', maxPrice: '', rating: '', sort: 'popular', page: 1 }); run(); };
    tabs.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
      tabs.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
      state.tab = t.dataset.tab; state.page = 1; run();
    }));
    tabs.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === state.tab));
    run();
  });
})();
