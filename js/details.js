/* Service Details, Skill Details and Provider Public Profile pages + reviews widget + lightbox. */
(function () {
  const { esc } = App;
  const DAYS_LABEL = (d) => (d && d.length === 7 ? 'Every day' : d && d.length ? d.join(', ') : '—');

  /* ------------------------------------------------------------ lightbox */
  App.portfolioTile = (item, i) => `<button class="pf-tile" data-i="${i}" style="--h:${item.hue || 168}" aria-label="Open ${esc(item.title)}">
      <img src="${esc(App.photo(item.image) || ServiceArt(item.cat, item.id))}" alt="${esc(item.title)}" loading="lazy"><span class="pf-cap">${esc(item.title)}</span></button>`;
  App.lightbox = (items, start = 0) => {
    let i = start;
    const m = App.modal({ title: '', size: 'lg lightbox', body: '<div id="lb"></div>' });
    const draw = () => {
      const it = items[i];
      m.el.querySelector('#lb').innerHTML = `<div class="lb-stage" style="--h:${it.hue || 168}"><img src="${esc(App.photo(it.image) || ServiceArt(it.cat, it.id))}" alt="${esc(it.title)}">
        <button class="lb-nav prev" aria-label="Previous" ${items.length < 2 ? 'hidden' : ''}>${icon('chevronLeft')}</button><button class="lb-nav next" aria-label="Next" ${items.length < 2 ? 'hidden' : ''}>${icon('chevronRight')}</button></div>
        <div class="lb-cap"><b>${esc(it.title)}</b> <span class="muted">${i + 1} / ${items.length}</span><p>${esc(it.description || '')}</p><small class="muted">${esc([it.categoryName, it.date ? App.fmtDate(it.date) : ''].filter(Boolean).join(' · '))}</small></div>`;
      m.el.querySelector('.prev').onclick = () => { i = (i - 1 + items.length) % items.length; draw(); };
      m.el.querySelector('.next').onclick = () => { i = (i + 1) % items.length; draw(); };
    };
    draw();
  };
  const bindGallery = (root, items) => root.querySelectorAll('.pf-tile').forEach((t) => t.onclick = () => App.lightbox(items, +t.dataset.i));

  /* ------------------------------------------------------- reviews widget */
  async function renderReviews(host, filter, { listing } = {}) {
    let page = 1, starFilter = '';
    async function load() {
      host.innerHTML = `<div class="rv-skel">${App.skeletons(3, 'row')}</div>`;
      try {
        const res = await API.reviews.list({ ...filter, page, perPage: 15, rating: starFilter || undefined });
        const s = res.summary;
        const bd = s.breakdown.map((b) => `<button class="bar-row ${String(b.stars) === starFilter ? 'on' : ''}" data-s="${b.stars}"><span>${b.stars}★</span><i><u style="width:${s.count ? (b.count / s.count) * 100 : 0}%"></u></i><em>${b.count}</em></button>`).join('');
        host.innerHTML = `<div class="rv-summary"><div class="rv-score"><b>${s.average || '—'}</b>${App.stars(s.average)}<small>${s.count} review${s.count === 1 ? '' : 's'}</small></div><div class="rv-bars">${bd}</div></div>
          ${starFilter ? `<p class="muted small">Showing ${starFilter}-star reviews. <button class="link-btn" id="rv-clear">Show all</button></p>` : ''}
          <div id="rv-write"></div>
          <div class="rv-list">${res.items.length ? res.items.map((r) => `<article class="rv-item"><div class="rv-top">${App.avatar({ id: r.customerId, name: r.customerName, avatar: r.customerAvatar }, 38)}<div><b>${esc(r.customerName)}</b><small>${App.fmtDate(r.createdAt)}${filter.providerId && !filter.listingId ? ` · ${esc(r.listingTitle)}` : ''}</small></div>${App.stars(r.rating)}</div>${r.comment ? `<p>${esc(r.comment)}</p>` : ''}</article>`).join('')
            : App.empty({ icon: 'message', title: 'No reviews yet', text: starFilter ? 'No reviews with this rating.' : 'Be the first to share your experience after your booking is completed.' })}</div><div id="rv-pager"></div>`;
        host.querySelectorAll('.bar-row').forEach((b) => b.onclick = () => { starFilter = starFilter === b.dataset.s ? '' : b.dataset.s; page = 1; load(); });
        const clr = host.querySelector('#rv-clear'); if (clr) clr.onclick = () => { starFilter = ''; load(); };
        Pagination.render(host.querySelector('#rv-pager'), { total: res.total, page: res.page, perPage: 15, label: 'reviews', onChange: (p) => { page = p; load(); } });
        if (listing && App.user && App.user.role === 'customer') {
          const pend = (await API.reviews.pendingForMe()).filter((b) => b.listingId === listing.id);
          if (pend.length) {
            host.querySelector('#rv-write').innerHTML = `<div class="notice"><span>${icon('star')} You completed this ${listing.type === 'digital' ? 'order' : 'booking'}. How was it?</span><button class="btn btn-primary btn-sm" id="rv-btn">Write a review</button></div>`;
            host.querySelector('#rv-btn').onclick = () => App.reviewModal(pend[0].id, listing.title, () => { load(); if (App.onReviewAdded) App.onReviewAdded(); });
          }
        }
      } catch (err) { host.innerHTML = App.errorState(err.message, 'rv-retry'); host.querySelector('#rv-retry').onclick = load; }
    }
    await load();
  }
  App.renderReviews = renderReviews;

  App.reviewModal = (bookingId, title, done) => {
    let rating = 0;
    const m = App.modal({
      title: 'Write a review', body: `<form id="rv-form" novalidate><p class="muted">Rate your experience with <b>${esc(title)}</b></p>
        <div class="star-input" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="si-btn" data-n="${n}" role="radio" aria-checked="false" aria-label="${n} star${n > 1 ? 's' : ''}">${icon('star')}</button>`).join('')}</div>
        <p class="field-error" id="rv-err" hidden>Please select a star rating.</p>
        <div class="field"><label for="rv-comment">Your review <small class="muted">(optional)</small></label><textarea class="input" id="rv-comment" name="comment" rows="4" maxlength="500" placeholder="What went well? What could be better?"></textarea></div></form>`,
      footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="rv-submit">Submit review</button>',
    });
    m.el.querySelectorAll('.si-btn').forEach((b) => b.onclick = () => {
      rating = +b.dataset.n; m.el.querySelector('#rv-err').hidden = true;
      m.el.querySelectorAll('.si-btn').forEach((x) => { x.classList.toggle('on', +x.dataset.n <= rating); x.setAttribute('aria-checked', +x.dataset.n === rating); });
    });
    m.el.querySelector('#rv-submit').onclick = (e) => {
      if (!rating) { m.el.querySelector('#rv-err').hidden = false; return; }
      App.busy(e.currentTarget, async () => {
        try { await API.reviews.create({ bookingId, rating, comment: m.el.querySelector('#rv-comment').value }); m.close(); App.toast('Thanks! Your review has been posted.', 'success'); done && done(); }
        catch (err) { App.error(err); }
      });
    };
  };

  /* ----------------------------------------------------------- shared bits */
  function providerBox(p) {
    return `<div class="card prov-box"><div class="pb-top">${App.avatar(p, 64, 'ring')}<div><h3><a href="${App.profileUrl(p.id)}">${esc(p.name)}</a> ${App.verifiedTick(p)}</h3><p class="muted">${esc(p.title)}</p>
      <div class="badge-row">${App.badges(p)}</div></div></div>
      <div class="pb-stats"><div>${App.stars(p.rating)}<small>${p.reviewsCount} reviews</small></div><div><b>${p.completedOrders}</b><small>Completed orders</small></div><div><b>${esc(p.responseTime)}</b><small>Response time</small></div><div><b>${p.experience} yrs</b><small>Experience</small></div></div>
      <div class="pb-actions"><a class="btn btn-outline btn-sm" href="${App.profileUrl(p.id)}">${icon('user')}View profile</a><button class="btn btn-outline btn-sm" data-chat="${p.id}">${icon('message')}Message</button><button class="btn btn-outline btn-sm" data-compare="${p.id}" data-keep="1"><span class="cmp-txt">${App.compare.has(p.id) ? 'Added to compare' : 'Compare'}</span></button></div></div>`;
  }
  function actionBar(l) {
    const w = App.wishSet.has(l.id);
    return `<div class="detail-actions"><button class="btn btn-outline btn-sm wish-inline ${w ? 'is-active' : ''}" data-wish data-type="${l.type}" data-id="${l.id}">${icon('heart')}<span>Save</span></button>
      <a class="btn btn-outline btn-sm" href="${App.url(`pages/report.html?id=${l.providerId}&listing=${l.id}`)}">${icon('flag')}Report</a></div>`;
  }

  async function related(l, host) {
    try {
      const r = await API.listings.query({ type: l.type, category: l.categoryId, limit: 4 });
      const items = r.items.filter((x) => x.id !== l.id).slice(0, 3);
      if (!items.length) { host.remove(); return; }
      host.querySelector('.grid').innerHTML = items.map(App.listingCard).join(''); App.revealAll();
    } catch { host.remove(); }
  }

  /* ------------------------------------------------------- Service details */
  App.page('service-details', async () => {
    const host = document.getElementById('detail');
    const { id } = App.params();
    if (!id) { host.innerHTML = App.empty({ icon: 'search', title: 'No service selected', action: `<a class="btn btn-primary" href="${App.url('pages/services.html')}">Browse services</a>` }); return; }
    host.innerHTML = `<div class="detail-grid"><div>${App.skeletons(1)}</div><div>${App.skeletons(1)}</div></div>`;
    try {
      const l = await API.listings.get('local', id);
      const p = l.providerFull;
      document.title = `${l.title} — ServiceHub`;
      const off = l.status !== 'active' ? `<div class="notice warn">${icon('alert')} This listing is currently <b>${l.status}</b> and not visible to customers.</div>` : '';
      host.innerHTML = `${off}<nav class="crumbs"><a href="${App.url('index.html')}">Home</a> / <a href="${App.url('pages/services.html')}">Local Services</a> / <a href="${App.url(`pages/services.html?category=${l.categoryId}`)}">${esc(l.category.name)}</a></nav>
      <div class="detail-grid"><div class="detail-main">
        <div class="detail-hero">${App.thumb(l)}<span class="chip local">${icon(l.category.icon)}${esc(l.category.name)}</span></div>
        <div class="detail-head"><h1>${esc(l.title)}</h1><div class="lc-meta">${App.stars(l.rating, l.reviewsCount)}<span class="meta-item">${icon('pin')}${esc(l.city)}</span><span class="meta-item">${icon('briefcase')}${l.orders} orders</span></div>${actionBar(l)}</div>
        ${App.catGallery(l)}<section class="card"><h2>About this service</h2><p class="prose">${esc(l.description)}</p></section>
        <section class="card"><h2>Service details</h2><div class="facts">
          <div class="fact">${icon('home')}<div><small>Home visit</small><b>${l.homeVisit ? 'Available' : 'Not available'}</b></div></div>
          <div class="fact ${l.emergency ? 'hot' : ''}">${icon('zap')}<div><small>Emergency service</small><b>${l.emergency ? 'Available 24/7 (extra charges may apply)' : 'Not available'}</b></div></div>
          <div class="fact">${icon('clock')}<div><small>Estimated arrival</small><b>${esc(l.eta || '—')}</b></div></div>
          <div class="fact">${icon('calendar')}<div><small>Working days</small><b>${DAYS_LABEL(l.workingDays)}</b></div></div>
          <div class="fact">${icon('clock')}<div><small>Working hours</small><b>${App.fmtTime12(l.workingHours.from)} – ${App.fmtTime12(l.workingHours.to)}</b></div></div>
          <div class="fact">${icon('wallet')}<div><small>Service charges</small><b>${App.money(l.price)} <span class="muted">${esc(l.priceUnit)}</span></b></div></div></div>
          <h4 class="mt">Service area & nearby locations</h4><div class="tags">${(l.serviceArea || []).map((a) => `<span class="chip">${icon('pin')}${esc(a)}, ${esc(l.city)}</span>`).join('')}</div></section>
        <section class="card"><h2>About the provider</h2>${providerBox(p).replace('card prov-box', 'prov-box')}</section>
        <section class="card" id="reviews"><h2>Reviews</h2><div id="rv-host"></div></section>
        <section class="related"><h2>More ${esc(l.category.name)} services</h2><div class="grid cards">${App.skeletons(3)}</div></section>
      </div>
      <aside class="detail-side"><div class="book-card card"><div class="bc-price"><small>Starting from</small><b>${App.money(l.price)}</b><span>${esc(l.priceUnit)}</span></div>
        <ul class="bc-list"><li>${icon('checkCircle')}Verified on-site visit</li><li>${icon('clock')}Arrival in ${esc(l.eta || 'a few hours')}</li><li>${icon('shield')}Free cancellation before confirmation</li></ul>
        <button class="btn btn-primary btn-block btn-lg" id="book-btn" ${l.status !== 'active' ? 'disabled' : ''}>${icon('calendar')}Book this service</button>
        <button class="btn btn-outline btn-block" data-chat="${p.id}">${icon('message')}Chat with provider</button>
        <p class="tiny muted center">Booking request — no real payment is taken.</p></div></aside></div>`;
      document.getElementById('book-btn').onclick = () => App.openBooking(l);
      renderReviews(document.getElementById('rv-host'), { listingId: l.id }, { listing: l });
      related(l, host.querySelector('.related'));
    } catch (err) { host.innerHTML = App.empty({ icon: 'alert', title: err.message || 'Service not found', text: 'It may have been removed or is not available right now.', action: `<a class="btn btn-primary" href="${App.url('pages/services.html')}">Browse services</a>` }); }
  });

  /* --------------------------------------------------------- Skill details */
  App.page('skill-details', async () => {
    const host = document.getElementById('detail');
    const { id } = App.params();
    if (!id) { host.innerHTML = App.empty({ icon: 'search', title: 'No skill selected', action: `<a class="btn btn-primary" href="${App.url('pages/skills.html')}">Browse skills</a>` }); return; }
    host.innerHTML = `<div class="detail-grid"><div>${App.skeletons(1)}</div><div>${App.skeletons(1)}</div></div>`;
    try {
      const l = await API.listings.get('digital', id);
      const p = l.providerFull;
      document.title = `${l.title} — ServiceHub`;
      const portfolio = (p.portfolio || []).slice(0, 8);
      let pkg = 'standard';
      const off = l.status !== 'active' ? `<div class="notice warn">${icon('alert')} This listing is currently <b>${l.status}</b> and not visible to customers.</div>` : '';
      host.innerHTML = `${off}<nav class="crumbs"><a href="${App.url('index.html')}">Home</a> / <a href="${App.url('pages/skills.html')}">Digital Skills</a> / <a href="${App.url(`pages/skills.html?category=${l.categoryId}`)}">${esc(l.category.name)}</a></nav>
      <div class="detail-grid"><div class="detail-main">
        <div class="detail-hero">${App.thumb(l)}<span class="chip digital">${icon(l.category.icon)}${esc(l.category.name)}</span></div>
        <div class="detail-head"><h1>${esc(l.title)}</h1><div class="lc-meta">${App.stars(l.rating, l.reviewsCount)}<span class="meta-item">${icon('pin')}${esc(l.city)}</span><span class="meta-item">${icon('briefcase')}${l.orders} orders</span></div>${actionBar(l)}</div>
        ${App.catGallery(l)}<section class="card"><h2>About this skill</h2><p class="prose">${esc(l.description)}</p>
          <h4 class="mt">Software & tools</h4><div class="tags">${(l.software || []).map((s) => `<span class="chip">${esc(s)}</span>`).join('') || '<span class="muted">—</span>'}</div>
          <h4 class="mt">Revision policy</h4><p class="prose">${esc(p.revisionPolicy || 'Revisions are discussed per order.')}</p></section>
        <section class="card"><h2>Compare packages</h2><div class="table-wrap"><table class="table pkg-table"><thead><tr><th></th>${['basic', 'standard', 'premium'].map((k) => `<th>${l.packages[k].name}</th>`).join('')}</tr></thead><tbody>
          <tr><td>Price</td>${['basic', 'standard', 'premium'].map((k) => `<td><b>${App.money(l.packages[k].price)}</b></td>`).join('')}</tr>
          <tr><td>Delivery</td>${['basic', 'standard', 'premium'].map((k) => `<td>${l.packages[k].delivery} days</td>`).join('')}</tr>
          <tr><td>Revisions</td>${['basic', 'standard', 'premium'].map((k) => `<td>${esc(l.packages[k].revisions)}</td>`).join('')}</tr>
          <tr><td>Includes</td>${['basic', 'standard', 'premium'].map((k) => `<td>${l.packages[k].features.map((f) => `<span class="li-check">${icon('check')}${esc(f)}</span>`).join('')}</td>`).join('')}</tr></tbody></table></div></section>
        ${portfolio.length ? `<section class="card"><h2>Portfolio & previous work</h2><div class="pf-grid" id="pf">${portfolio.map(App.portfolioTile).join('')}</div></section>` : ''}
        <section class="card"><h2>About the provider</h2>${providerBox(p).replace('card prov-box', 'prov-box')}</section>
        <section class="card" id="reviews"><h2>Reviews</h2><div id="rv-host"></div></section>
        <section class="related"><h2>More ${esc(l.category.name)} experts</h2><div class="grid cards">${App.skeletons(3)}</div></section>
      </div>
      <aside class="detail-side"><div class="book-card card"><div class="pkg-tabs" role="tablist">${['basic', 'standard', 'premium'].map((k) => `<button role="tab" class="pkg-tab ${k === pkg ? 'active' : ''}" data-k="${k}">${l.packages[k].name}</button>`).join('')}</div><div id="pkg-body"></div>
        <button class="btn btn-primary btn-block btn-lg" id="order-btn" ${l.status !== 'active' ? 'disabled' : ''}>${icon('briefcase')}<span>Continue</span></button>
        <button class="btn btn-outline btn-block" data-chat="${p.id}">${icon('message')}Contact provider</button>
        <p class="tiny muted center">Order request — no real payment is taken.</p></div></aside></div>`;
      const drawPkg = () => {
        const k = l.packages[pkg];
        document.getElementById('pkg-body').innerHTML = `<div class="bc-price"><b>${App.money(k.price)}</b><span>${k.name} package</span></div>
          <div class="bc-meta"><span>${icon('clock')}${k.delivery}-day delivery</span><span>${icon('refresh')}${esc(k.revisions)} revision${k.revisions === '1' ? '' : 's'}</span></div>
          <ul class="bc-list">${k.features.map((f) => `<li>${icon('check')}${esc(f)}</li>`).join('')}</ul>`;
        document.querySelector('#order-btn span').textContent = `Continue (${App.money(k.price)})`;
        host.querySelectorAll('.pkg-tab').forEach((t) => t.classList.toggle('active', t.dataset.k === pkg));
      };
      host.querySelectorAll('.pkg-tab').forEach((t) => t.onclick = () => { pkg = t.dataset.k; drawPkg(); });
      drawPkg();
      document.getElementById('order-btn').onclick = () => App.openBooking(l, pkg);
      const pf = document.getElementById('pf'); if (pf) bindGallery(pf, portfolio);
      renderReviews(document.getElementById('rv-host'), { listingId: l.id }, { listing: l });
      related(l, host.querySelector('.related'));
    } catch (err) { host.innerHTML = App.empty({ icon: 'alert', title: err.message || 'Skill not found', text: 'It may have been removed or is not available right now.', action: `<a class="btn btn-primary" href="${App.url('pages/skills.html')}">Browse skills</a>` }); }
  });

  /* -------------------------------------------------------- Provider profile */
  App.page('provider-profile', async () => {
    const host = document.getElementById('detail');
    const { id } = App.params();
    if (!id) { host.innerHTML = App.empty({ icon: 'users', title: 'No provider selected', action: `<a class="btn btn-primary" href="${App.url('pages/categories.html')}">Browse categories</a>` }); return; }
    host.innerHTML = App.skeletons(1);
    try {
      const p = await API.providers.get(id);
      document.title = `${p.name} — ServiceHub`;
      const hasLocal = p.specialization !== 'digital', hasDigital = p.specialization !== 'local';
      const spec = { local: 'Local Service Provider', digital: 'Digital Skills Provider', both: 'Local + Digital Provider' }[p.specialization];
      const catNames = [...p.localCategories, ...p.digitalCategories].map((c) => (API.categorySync(c) || {}).name).filter(Boolean);
      const notLive = p.applicationStatus !== 'approved' ? `<div class="notice warn">${icon('clock')} This profile is <b>${p.applicationStatus}</b> and not visible to the public.</div>` : '';
      const listings = p.listings || [];
      const work = (listings.find((l) => l.images && l.images[0]) || {}).images;
      host.innerHTML = `${notLive}<section class="profile-head card px-head">
        <div class="px-top"><div class="px-av">${App.avatar(p, 120)}${p.verified ? `<span class="vtick-corner">${icon('check')}</span>` : ''}</div><div class="ph-info"><h1>${esc(p.name)} ${App.verifiedTick(p)}</h1><p class="ph-title">${esc(p.title)}</p>
          <div class="px-rate">${App.stars(p.rating)}<small>(${p.reviewsCount} reviews)</small></div>
          <div class="ph-meta"><span class="chip ${p.specialization === 'digital' ? 'digital' : p.specialization === 'local' ? 'local' : 'both'}">${spec}</span></div>
          <div class="badge-row">${App.badges(p)}</div></div>
          <div class="ph-actions"><button class="btn btn-primary" id="ph-book">${icon('calendar')}${hasDigital && !hasLocal ? 'Hire Now' : 'Book Now'}</button><button class="btn btn-outline" data-chat="${p.id}">${icon('message')}Message</button>
            <div class="ph-mini"><button class="btn btn-ghost wish-inline ${App.wishSet.has(p.id) ? 'is-active' : ''}" data-wish data-type="provider" data-id="${p.id}">${icon('heart')}<span>Save</span></button>
            <button class="btn btn-ghost" data-compare="${p.id}" data-keep="1">${icon('columns')}<span class="cmp-txt">${App.compare.has(p.id) ? 'Added' : 'Compare'}</span></button>
            <a class="btn btn-ghost" href="${App.url(`pages/report.html?id=${p.id}`)}" title="Report this provider">${icon('flag')}<span>Report</span></a></div></div></div>
        </div>
        <div class="ph-stats"><div><b>${p.completedOrders}+</b><small>Completed Jobs</small></div><div><b>${Math.round((p.rating || 0) / 5 * 100)}%</b><small>Success Rate</small></div><div><b>${p.experience} Years</b><small>Experience</small></div></div></section>
        <div class="tabs" id="pf-tabs" role="tablist"><button class="tab active" data-t="about">About</button><button class="tab" data-t="listings">${hasLocal && hasDigital ? 'Services & Skills' : hasLocal ? 'Services' : 'Skills & Packages'} <b>${listings.length}</b></button>${p.portfolio.length ? `<button class="tab" data-t="portfolio">${hasDigital ? 'Portfolio' : 'Work gallery'} <b>${p.portfolio.length}</b></button>` : ''}<button class="tab" data-t="reviews">Reviews <b>${p.reviewsCount}</b></button></div>
        <div id="tab-about" class="tab-panel"><div class="two-col"><section class="card"><h2>About Me</h2><div class="px-about"><div><p class="prose">${esc(p.description)}</p>
          <div class="px-line"><span class="meta-item">${icon('pin')}${esc(p.city)}, Pakistan</span><span class="avail ${p.availability}"><i></i>${App.cap(p.availability)}</span></div></div>
          ${work ? `<img src="${esc(App.photo(work[0]))}" alt="Work by ${esc(p.name)}">` : ''}</div>
          <div class="facts mt"><div class="fact">${icon('briefcase')}<div><small>Specialization</small><b>${esc(catNames.join(', ') || '—')}${p.specializationNote ? ` · ${esc(p.specializationNote)}` : ''}</b></div></div><div class="fact">${icon('award')}<div><small>Qualifications</small><b>${esc(p.qualifications || '—')}</b></div></div>
          <div class="fact">${icon('calendar')}<div><small>Working days</small><b>${DAYS_LABEL(p.workingDays)}</b></div></div><div class="fact">${icon('clock')}<div><small>Working hours</small><b>${App.fmtTime12(p.workingHours.from)} – ${App.fmtTime12(p.workingHours.to)}</b></div></div></div></section>
          <div class="stack">
          ${hasLocal ? `<section class="card"><h3>${icon('home')} Local service details</h3><ul class="kv"><li><span>Home visit</span><b>${p.homeVisit ? 'Available' : 'No'}</b></li><li><span>Emergency service</span><b>${p.emergency ? 'Available' : 'No'}</b></li><li><span>Estimated arrival</span><b>${esc(p.eta || '—')}</b></li><li><span>Service charges</span><b>${esc(p.serviceCharges || '—')}</b></li><li><span>Location</span><b>${esc(p.city)}</b></li></ul>
            <h4 class="mt">Service area / nearby locations</h4><div class="tags">${p.serviceArea.map((a) => `<span class="chip">${icon('pin')}${esc(a)}</span>`).join('')}</div></section>` : ''}
          ${hasDigital ? `<section class="card"><h3>${icon('layers')} Digital skill details</h3><h4>Skills & expertise</h4><div class="tags">${p.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join('') || '—'}</div>
            <h4 class="mt">Software expertise</h4><div class="tags">${p.software.map((s) => `<span class="chip">${esc(s)}</span>`).join('') || '—'}</div><h4 class="mt">Revision policy</h4><p class="prose">${esc(p.revisionPolicy || '—')}</p></section>` : ''}
          <section class="card privacy-note">${icon('lock')}<p class="small muted">Private details such as phone, email, address and ID numbers are never shown publicly. Use <b>Chat</b> to contact this provider.</p></section></div></div></div>
        <div id="tab-listings" class="tab-panel" hidden><div class="grid cards">${listings.length ? listings.map(App.listingCard).join('') : App.empty({ icon: 'briefcase', title: 'No active listings yet' })}</div></div>
        <div id="tab-portfolio" class="tab-panel" hidden><div class="pf-grid" id="pf">${p.portfolio.map(App.portfolioTile).join('')}</div></div>
        <div id="tab-reviews" class="tab-panel" hidden><section class="card"><h2>Customer reviews</h2><div id="rv-host"></div></section></div>`;
      const show = (t) => { host.querySelectorAll('.tab-panel').forEach((x) => (x.hidden = x.id !== `tab-${t}`)); host.querySelectorAll('#pf-tabs .tab').forEach((x) => x.classList.toggle('active', x.dataset.t === t)); App.revealAll(); };
      host.querySelectorAll('#pf-tabs .tab').forEach((t) => t.onclick = () => show(t.dataset.t));
      document.getElementById('ph-book').onclick = () => { show('listings'); document.getElementById('pf-tabs').scrollIntoView({ behavior: 'smooth' }); if (!listings.length) App.toast('This provider has no active listings yet.', 'info'); else App.toast('Choose a listing and press “Book”.', 'info', 2500); };
      const pf = document.getElementById('pf'); if (pf) bindGallery(pf, p.portfolio);
      renderReviews(document.getElementById('rv-host'), { providerId: p.id });
    } catch (err) { host.innerHTML = App.empty({ icon: 'alert', title: err.message || 'Provider not found', action: `<a class="btn btn-primary" href="${App.url('pages/categories.html')}">Browse categories</a>` }); }
  });
})();
