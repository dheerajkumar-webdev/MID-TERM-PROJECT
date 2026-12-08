/* Marketplace listing pages: Local Services (services.html) and Digital Skills (skills.html) + category pages.
   The same engine powers both — behaviour switches on <body data-type="local|digital">. */
(function () {
  const { esc } = App;
  const PER_PAGE = 15;

  function initMarketplace(type) {
    const isDigital = type === 'digital';
    const qs = App.params();
    const state = {
      q: qs.q || '', category: qs.category ? qs.category.split(',') : [], city: qs.city || '', minPrice: qs.minPrice || '', maxPrice: qs.maxPrice || '',
      rating: qs.rating || '', available: qs.available === '1', emergency: qs.emergency === '1', homeVisit: qs.homeVisit === '1', verified: qs.verified === '1',
      maxDelivery: qs.maxDelivery || '', sort: qs.sort || 'popular', page: +qs.page || 1,
    };
    const cats = API.categoriesSync(type);
    const cities = API.citiesSync();
    const side = document.getElementById('filters');
    const results = document.getElementById('results');
    const pager = document.getElementById('pager');
    const count = document.getElementById('result-count');
    const chips = document.getElementById('active-chips');
    const sortSel = document.getElementById('sort');
    const searchForm = document.getElementById('mk-search');
    const searchInput = searchForm.querySelector('input');

    side.innerHTML = `
      <div class="filters-head"><h3>${icon('sliders')} Filters</h3><button class="link-btn" id="clear-filters" type="button">Clear all</button><button class="icon-btn only-mobile" id="close-filters" type="button" aria-label="Close filters">${icon('x')}</button></div>
      <div class="f-group"><h4>Category</h4>${cats.map((c) => `<label class="check"><input type="checkbox" name="category" value="${c.id}"><span>${esc(c.name)}</span></label>`).join('')}</div>
      <div class="f-group"><h4>Location</h4><select class="select" name="city" aria-label="City"><option value="">All cities</option>${cities.map((c) => `<option>${c}</option>`).join('')}</select></div>
      <div class="f-group"><h4>Price range (Rs)</h4><div class="range-row"><input class="input" type="number" min="0" name="minPrice" placeholder="Min" aria-label="Minimum price"><span>–</span><input class="input" type="number" min="0" name="maxPrice" placeholder="Max" aria-label="Maximum price"></div><p class="field-error" id="price-err" hidden>Min price cannot exceed max price.</p></div>
      <div class="f-group"><h4>Minimum rating</h4>${[['', 'Any'], ['4.5', '4.5 & up'], ['4', '4.0 & up'], ['3', '3.0 & up']].map(([v, l]) => `<label class="check radio"><input type="radio" name="rating" value="${v}"><span>${l}</span></label>`).join('')}</div>
      <div class="f-group"><h4>Availability</h4><label class="check"><input type="checkbox" name="available"><span>Available now</span></label>
        <label class="check"><input type="checkbox" name="verified"><span>Verified providers only</span></label>
        ${isDigital ? `<h4 class="mt">Basic delivery time</h4><select class="select" name="maxDelivery" aria-label="Delivery time"><option value="">Any</option><option value="2">Up to 2 days</option><option value="3">Up to 3 days</option><option value="4">Up to 4 days</option></select>`
          : `<label class="check"><input type="checkbox" name="emergency"><span>Emergency service</span></label><label class="check"><input type="checkbox" name="homeVisit"><span>Home visit</span></label>`}</div>`;

    // reflect state in controls
    const setControls = () => {
      side.querySelectorAll('[name=category]').forEach((c) => { c.checked = state.category.includes(c.value); });
      side.querySelector('[name=city]').value = state.city;
      side.querySelector('[name=minPrice]').value = state.minPrice; side.querySelector('[name=maxPrice]').value = state.maxPrice;
      side.querySelectorAll('[name=rating]').forEach((r) => { r.checked = r.value === state.rating; });
      ['available', 'verified', 'emergency', 'homeVisit'].forEach((k) => { const el = side.querySelector(`[name=${k}]`); if (el) el.checked = !!state[k]; });
      const md = side.querySelector('[name=maxDelivery]'); if (md) md.value = state.maxDelivery;
      sortSel.value = state.sort; searchInput.value = state.q;
    };
    setControls();

    function syncUrl() {
      const p = new URLSearchParams();
      if (state.q) p.set('q', state.q);
      if (state.category.length) p.set('category', state.category.join(','));
      ['city', 'minPrice', 'maxPrice', 'rating', 'maxDelivery'].forEach((k) => state[k] && p.set(k, state[k]));
      ['available', 'verified', 'emergency', 'homeVisit'].forEach((k) => state[k] && p.set(k, '1'));
      if (state.sort !== 'popular') p.set('sort', state.sort);
      if (state.page > 1) p.set('page', state.page);
      history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
    }

    function renderChips() {
      const list = [];
      state.category.forEach((id) => { const c = cats.find((x) => x.id === id); if (c) list.push([`category:${id}`, c.name]); });
      if (state.city) list.push(['city', state.city]);
      if (state.minPrice) list.push(['minPrice', `Min ${App.money(state.minPrice)}`]);
      if (state.maxPrice) list.push(['maxPrice', `Max ${App.money(state.maxPrice)}`]);
      if (state.rating) list.push(['rating', `${state.rating}★ & up`]);
      if (state.available) list.push(['available', 'Available now']);
      if (state.verified) list.push(['verified', 'Verified only']);
      if (state.emergency) list.push(['emergency', 'Emergency']);
      if (state.homeVisit) list.push(['homeVisit', 'Home visit']);
      if (state.maxDelivery) list.push(['maxDelivery', `≤ ${state.maxDelivery} days`]);
      if (state.q) list.push(['q', `“${state.q}”`]);
      chips.innerHTML = list.map(([k, l]) => `<button class="filter-chip" data-k="${k}">${esc(l)} ${icon('x')}</button>`).join('');
      chips.querySelectorAll('button').forEach((b) => b.onclick = () => {
        const [k, v] = b.dataset.k.split(':');
        if (k === 'category') state.category = state.category.filter((x) => x !== v);
        else if (typeof state[k] === 'boolean') state[k] = false; else state[k] = '';
        state.page = 1; setControls(); load();
      });
    }

    let reqId = 0;
    async function load() {
      const my = ++reqId;
      syncUrl(); renderChips();
      results.innerHTML = App.skeletons(6);
      pager.innerHTML = ''; count.textContent = 'Loading…';
      try {
        const res = await API.listings.query({ ...state, type, perPage: PER_PAGE });
        if (my !== reqId) return; // a newer request superseded this one
        count.innerHTML = `<b>${res.total}</b> ${isDigital ? 'skill' : 'service'}${res.total === 1 ? '' : 's'} found`;
        results.innerHTML = res.items.length ? res.items.map(App.listingCard).join('')
          : App.empty({ icon: 'search', title: 'No matching results', text: 'Try adjusting or clearing your filters.', action: '<button class="btn btn-primary" id="empty-clear">Clear all filters</button>' });
        const ec = document.getElementById('empty-clear'); if (ec) ec.onclick = clearAll;
        Pagination.render(pager, { total: res.total, page: res.page, perPage: PER_PAGE, label: isDigital ? 'skills' : 'services', onChange: (p) => { state.page = p; load(); document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
        state.page = res.page;
        App.revealAll();
      } catch (err) {
        results.innerHTML = App.errorState(err.message, 'retry-load');
        document.getElementById('retry-load').onclick = load;
      }
    }
    function clearAll() {
      Object.assign(state, { q: '', category: [], city: '', minPrice: '', maxPrice: '', rating: '', available: false, emergency: false, homeVisit: false, verified: false, maxDelivery: '', page: 1 });
      setControls(); load();
    }
    const onFilter = App.debounce(() => {
      state.category = [...side.querySelectorAll('[name=category]:checked')].map((c) => c.value);
      state.city = side.querySelector('[name=city]').value;
      state.minPrice = side.querySelector('[name=minPrice]').value; state.maxPrice = side.querySelector('[name=maxPrice]').value;
      const bad = state.minPrice && state.maxPrice && +state.minPrice > +state.maxPrice;
      document.getElementById('price-err').hidden = !bad;
      if (bad) return;
      state.rating = (side.querySelector('[name=rating]:checked') || {}).value || '';
      ['available', 'verified', 'emergency', 'homeVisit'].forEach((k) => { const el = side.querySelector(`[name=${k}]`); if (el) state[k] = el.checked; });
      const md = side.querySelector('[name=maxDelivery]'); if (md) state.maxDelivery = md.value;
      state.page = 1; load();
    }, 250);
    side.addEventListener('input', onFilter); side.addEventListener('change', onFilter);
    document.getElementById('clear-filters').onclick = clearAll;
    sortSel.onchange = () => { state.sort = sortSel.value; state.page = 1; load(); };
    searchForm.addEventListener('submit', (e) => { e.preventDefault(); state.q = searchInput.value.trim(); state.page = 1; load(); });
    App.attachSuggest(searchInput, { getType: () => type, onPick: (s) => { location.href = App.url(App.suggestTarget(s)); } });

    // mobile filter drawer
    const open = (v) => side.classList.toggle('open', v);
    document.getElementById('filter-toggle').onclick = () => open(true);
    document.getElementById('close-filters').onclick = () => open(false);
    load();
  }

  App.page('services', () => initMarketplace('local'));
  App.page('skills', () => initMarketplace('digital'));

  /* ------------------------------------------------------- category pages */
  App.page('categories', async () => {
    const qs = App.params();
    let type = qs.type === 'digital' ? 'digital' : 'local';
    const grid = document.getElementById('cat-grid');
    const tabs = document.querySelectorAll('#cat-tabs .tab');
    const title = document.getElementById('cat-title');
    async function load() {
      tabs.forEach((t) => t.classList.toggle('active', t.dataset.type === type));
      title.textContent = type === 'local' ? 'Local Service Categories' : 'Digital Skills Categories';
      document.getElementById('cat-sub').textContent = type === 'local' ? 'From leaking pipes to fresh paint — find trusted home service professionals near you.' : 'Hire creative and professional freelancers for your next project.';
      grid.innerHTML = App.skeletons(8);
      history.replaceState(null, '', `?type=${type}`);
      try {
        const cats = await API.categories.list(type);
        grid.innerHTML = cats.map((c) => App.categoryCard(c, `${c.count} ${type === 'local' ? 'service' : 'skill'}${c.count === 1 ? '' : 's'}`)).join('');
        App.revealAll();
      } catch (err) { grid.innerHTML = App.errorState(err.message, 'cat-retry'); document.getElementById('cat-retry').onclick = load; }
    }
    tabs.forEach((t) => t.onclick = () => { type = t.dataset.type; load(); });
    load();
  });
})();
