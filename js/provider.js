/* Provider Dashboard (one common dashboard for local, digital and "both" providers) */
(function () {
  const { esc } = App;
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  let P = null; // provider profile cache

  App.page('provider-dashboard', async () => {
    const user = App.requireAuth(['provider']);
    if (!user) return;
    if (API.providerStatusSync(user.id) !== 'approved') { sessionStorage.setItem('sh_flash', JSON.stringify({ msg: 'Your application must be approved before you can use the dashboard.', type: 'info' })); location.replace(App.url('pages/provider-status.html')); return; }
    P = await API.providers.mine();
    const canLocal = P.specialization !== 'digital', canDigital = P.specialization !== 'local';
    App.dashboard({
      roles: ['provider'], title: 'Overview', home: 'overview',
      items: [
        { id: 'overview', label: 'Overview', icon: 'grid', render: overview },
        { id: 'listings', label: canLocal && canDigital ? 'My Services / Skills' : canLocal ? 'My Services' : 'My Skills', icon: 'briefcase', render: listings },
        { id: 'add', label: 'Add New Listing', icon: 'plus', render: listingForm },
        { id: 'orders', label: 'Orders / Bookings', icon: 'calendar', render: (h) => App.bookingsTable(h, { role: 'provider', showType: canLocal && canDigital, type: canLocal && !canDigital ? 'local' : canDigital && !canLocal ? 'digital' : '', emptyTitle: 'No orders yet', emptyText: 'New requests from customers will appear here.' }) },
        { id: 'earnings', label: 'Earnings Overview', icon: 'wallet', render: earnings },
        { id: 'portfolio', label: 'Portfolio', icon: 'image', render: portfolio },
        { id: 'reviews', label: 'Reviews', icon: 'star', render: reviews },
        { id: 'reports', label: 'Complaints', icon: 'flag', render: complaints },
        { id: 'messages', label: 'Messages', icon: 'message', render: App.renderMessages },
        { id: 'notifications', label: 'Notifications', icon: 'bell', render: App.renderNotifications },
        { id: 'profile', label: 'My Profile', icon: 'user', render: (h) => App.renderProfile(h, { extra: profileExtra }) },
        { id: 'settings', label: 'Settings', icon: 'settings', render: App.renderSettings },
        { id: 'logout', label: 'Logout', icon: 'logout', render: () => {} },
      ],
    });
  });

  /* ------------------------------------------------------------ overview */
  async function overview(host) {
    const [s, orders, my] = await Promise.all([API.stats.provider(), API.bookings.list(), API.listings.mine()]);
    P = await API.providers.mine();
    const recent = orders.slice(0, 5);
    host.innerHTML = `<section class="welcome"><div><h2>Welcome back, ${esc(App.user.name.split(' ')[0])} 👋</h2><p>${s.pending ? `You have <b>${s.pending}</b> new request${s.pending === 1 ? '' : 's'} waiting for confirmation.` : 'You are all caught up. Keep your availability up to date to get more orders.'}</p></div>
        <div class="avail-switch"><small>Availability</small><div class="seg">${['available', 'busy', 'offline'].map((a) => `<button class="seg-btn ${P.availability === a ? 'active' : ''}" data-av="${a}"><i class="dot ${a}"></i>${App.cap(a)}</button>`).join('')}</div></div></section>
      <div class="stat-grid">${App.statCard('Total services / skills', s.listings, 'layers')}${App.statCard('Total orders', s.total, 'calendar')}${App.statCard('Active orders', s.active, 'clock', { tone: 'warn' })}${App.statCard('Completed orders', s.completed, 'checkCircle', { tone: 'ok' })}${App.statCard('Earnings', App.money(s.earnings), 'wallet', { sub: `After ${s.commission}% platform fee` })}${App.statCard('Average rating', s.rating ? s.rating + ' ★' : '—', 'star', { sub: `${s.reviewsCount} reviews` })}</div>
      <div class="two-col wide-left"><section class="card"><div class="card-head"><h3>Earnings overview</h3><small class="muted">Last 6 months</small></div><div class="chart-box"><canvas id="ch-earn" role="img"></canvas></div></section>
        <section class="card"><div class="card-head"><h3>Quick actions</h3></div><div class="quick-grid"><a href="#add">${icon('plus')}<span>Add listing</span></a><a href="#orders">${icon('calendar')}<span>Manage orders</span></a><a href="#portfolio">${icon('image')}<span>Portfolio</span></a><a href="#messages">${icon('message')}<span>Messages</span></a><a href="#earnings">${icon('wallet')}<span>Earnings</span></a><a href="${App.profileUrl(App.user.id)}">${icon('eye')}<span>Public profile</span></a></div></section></div>
      <section class="card"><div class="card-head"><h3>Recent orders</h3><a class="link" href="#orders">View all</a></div>${recent.length ? `<div class="table-wrap"><table class="table responsive"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>${recent.map((b) => `<tr><td data-l="Order"><div class="cell-media">${App.mini(b.listingImage, b.listingCat, b.listingId)}<div><b class="trunc">${esc(b.listingTitle)}</b><small class="muted">${b.type === 'digital' ? 'Digital' : 'Local'}</small></div></div></td><td data-l="Customer">${esc(b.customerName)}</td><td data-l="Date">${App.fmtDate(b.date)}</td><td data-l="Amount"><b>${App.money(b.price)}</b></td><td data-l="Status">${App.statusBadge(b.status)}</td><td class="right"><a class="btn btn-outline btn-sm" href="${App.url('pages/booking.html?id=' + b.id)}">Details</a></td></tr>`).join('')}</tbody></table></div>` : App.empty({ icon: 'calendar', title: 'No orders yet' })}</section>`;
    Charts.bar(host.querySelector('#ch-earn'), { labels: s.months.map((m) => m.label), values: s.months.map((m) => m.value), prefix: 'Rs ' });
    host.querySelectorAll('[data-av]').forEach((b) => b.onclick = async () => { try { P = await API.providers.updateMine({ availability: b.dataset.av }); host.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('active', x === b)); App.toast(`You are now ${b.dataset.av}.`, 'success', 1800); } catch (err) { App.error(err); } });
  }

  /* ------------------------------------------------------------- listings */
  async function listings(host) {
    const all = await API.listings.mine();
    let q = '', status = '', page = 1;
    const draw = () => {
      let items = all.filter((l) => (!status || l.status === status) && (!q || l.title.toLowerCase().includes(q)));
      const sl = Pagination.slice(items, page, 15);
      host.querySelector('#ls').innerHTML = sl.items.length ? `<div class="table-wrap"><table class="table responsive"><thead><tr><th>Listing</th><th>Type</th><th>Price</th><th>Orders</th><th>Rating</th><th>Status</th><th class="right">Actions</th></tr></thead><tbody>${sl.items.map((l) => `<tr><td data-l="Listing"><div class="cell-media">${App.thumb(l)}<div><b class="trunc">${esc(l.title)}</b><small class="muted">${esc(l.category.name)}</small></div></div></td><td data-l="Type"><span class="chip ${l.type === 'digital' ? 'digital' : 'local'}">${l.type === 'digital' ? 'Digital' : 'Local'}</span></td><td data-l="Price">${l.type === 'digital' ? `<b>${App.money(l.packages.basic.price)}</b><small class="muted">–${App.money(l.packages.premium.price)}</small>` : `<b>${App.money(l.price)}</b>`}</td><td data-l="Orders">${l.orders}</td><td data-l="Rating">${l.rating ? l.rating + ' ★' : '—'}</td><td data-l="Status">${App.statusBadge(l.status)}</td>
        <td class="right actions">${l.status === 'pending' ? '<small class="muted">Awaiting approval</small>' : `<button class="btn btn-outline btn-sm" data-toggle="${l.id}" data-type="${l.type}" data-to="${l.status === 'active' ? 'inactive' : 'active'}">${l.status === 'active' ? 'Pause' : 'Activate'}</button>`}<a class="btn btn-outline btn-sm" href="#add/edit/${l.type}/${l.id}">${icon('edit')}Edit</a><button class="btn btn-ghost btn-sm danger-text" data-del="${l.id}" data-type="${l.type}" data-title="${esc(l.title)}" aria-label="Delete">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div><div id="ls-pager"></div>`
        : App.empty({ icon: 'briefcase', title: all.length ? 'No listings match' : 'No listings yet', text: all.length ? 'Try changing the filters.' : 'Create your first listing to start receiving orders.', action: all.length ? '' : '<a class="btn btn-primary" href="#add">Add new listing</a>' });
      Pagination.render(host.querySelector('#ls-pager'), { total: items.length, page: sl.page, perPage: 15, label: 'listings', onChange: (p) => { page = p; draw(); } });
      host.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = () => App.busy(b, async () => { try { await API.listings.update(b.dataset.type, b.dataset.toggle, { status: b.dataset.to }); App.toast(b.dataset.to === 'active' ? 'Listing activated.' : 'Listing paused.', 'success'); await refetch(); } catch (err) { App.error(err); } }));
      host.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (!(await App.confirm({ title: 'Delete listing?', message: `“${b.dataset.title}” will be permanently removed. Existing bookings are kept.`, confirmText: 'Delete', danger: true }))) return; try { await API.listings.remove(b.dataset.type, b.dataset.del); App.toast('Listing deleted.', 'success'); await refetch(); } catch (err) { App.error(err); } });
    };
    async function refetch() { all.splice(0, all.length, ...(await API.listings.mine())); draw(); }
    host.innerHTML = `<div class="toolbar"><div class="search-box">${icon('search')}<input class="input" type="search" id="ls-q" placeholder="Search your listings…" aria-label="Search listings"></div><select class="select" id="ls-s" aria-label="Status"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Paused</option><option value="pending">Pending</option></select><a class="btn btn-primary" href="#add">${icon('plus')}Add listing</a></div><div id="ls"></div>`;
    host.querySelector('#ls-q').oninput = App.debounce((e) => { q = e.target.value.trim().toLowerCase(); page = 1; draw(); }, 250);
    host.querySelector('#ls-s').onchange = (e) => { status = e.target.value; page = 1; draw(); };
    draw();
  }

  /* --------------------------------------------------------- listing form */
  async function listingForm(host, arg) {
    const m = (arg || '').match(/^edit\/(local|digital)\/(.+)$/);
    let existing = null;
    if (m) { try { existing = (await API.listings.mine()).find((l) => l.id === m[2]); } catch { /* handled below */ } if (!existing) { host.innerHTML = App.empty({ icon: 'alert', title: 'Listing not found', action: '<a class="btn btn-primary" href="#listings">Back to listings</a>' }); return; } }
    const canLocal = P.specialization !== 'digital', canDigital = P.specialization !== 'local';
    let type = existing ? existing.type : canLocal ? 'local' : 'digital';
    let images = existing && existing.images ? existing.images.slice() : [];
    const e = existing || {};
    const draw = () => {
      const cats = API.categoriesSync(type);
      host.innerHTML = `<form class="card form-card wide" id="lf" novalidate><h2>${existing ? 'Edit listing' : 'Add new listing'}</h2>
        ${!existing && canLocal && canDigital ? `<div class="seg type-seg"><button type="button" class="seg-btn ${type === 'local' ? 'active' : ''}" data-t="local">${icon('home')}Local service</button><button type="button" class="seg-btn ${type === 'digital' ? 'active' : ''}" data-t="digital">${icon('layers')}Digital skill</button></div>` : ''}
        <div class="field-row"><div class="field"><label for="lf-title">${type === 'local' ? 'Service' : 'Skill'} title <span class="req">*</span></label><input class="input" id="lf-title" name="title" maxlength="80" value="${esc(e.title || '')}"></div>
          <div class="field"><label for="lf-cat">Category <span class="req">*</span></label><select class="select" id="lf-cat" name="categoryId"><option value="">Select category</option>${cats.map((c) => `<option value="${c.id}" ${e.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div></div>
        <div class="field"><label for="lf-desc">Description <span class="req">*</span></label><textarea class="input" id="lf-desc" name="description" rows="4" maxlength="600">${esc(e.description || '')}</textarea></div>
        ${type === 'local' ? `<div class="field-row"><div class="field"><label for="lf-price">Price (Rs) <span class="req">*</span></label><input class="input" id="lf-price" name="price" type="number" min="200" step="50" value="${esc(e.price || '')}"></div>
            <div class="field"><label for="lf-unit">Price type</label><select class="select" id="lf-unit" name="priceUnit">${['starting price', 'per visit', 'per job'].map((o) => `<option ${e.priceUnit === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
            <div class="field"><label for="lf-eta">Estimated arrival</label><select class="select" id="lf-eta" name="eta">${['30–45 min', '45–60 min', '1–2 hours', 'Same day'].map((o) => `<option ${e.eta === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div></div>
          <div class="toggle-row"><label class="check"><input type="checkbox" name="homeVisit" ${e.homeVisit !== false ? 'checked' : ''}><span>Home visit available</span></label><label class="check"><input type="checkbox" name="emergency" ${e.emergency ? 'checked' : ''}><span>Emergency service</span></label></div>`
          : `<div class="field"><label for="lf-soft">Software & tools <small class="muted">(comma separated)</small></label><input class="input" id="lf-soft" name="software" value="${esc((e.software || []).join(', '))}"></div>
          <h4>Packages <span class="req">*</span></h4><div class="pkg-cols">${['basic', 'standard', 'premium'].map((k) => { const p = (e.packages || {})[k] || { price: '', delivery: '', revisions: '', features: [] }; return `<div class="pkg-col"><h4>${App.cap(k)}</h4><div class="field"><label>Price (Rs)</label><input class="input" name="${k}_price" type="number" min="500" step="50" value="${esc(p.price)}"></div><div class="field"><label>Delivery (days)</label><input class="input" name="${k}_delivery" type="number" min="1" max="60" value="${esc(p.delivery)}"></div><div class="field"><label>Revisions</label><input class="input" name="${k}_revisions" value="${esc(p.revisions)}"></div><div class="field"><label>Included <small class="muted">(one per line)</small></label><textarea class="input" name="${k}_features" rows="4">${esc((p.features || []).join('\n'))}</textarea></div></div>`; }).join('')}</div>`}
        <div class="field"><label>Photos of your work <span class="req">*</span> <small class="muted">(1 to 4)</small></label><div class="img-up" id="lf-imgs"></div></div>
        <div class="form-actions"><a class="btn btn-ghost" href="#listings">Cancel</a><button class="btn btn-primary" type="submit" data-busy="Saving…">${existing ? 'Save changes' : 'Publish listing'}</button></div>
        ${!existing && P.applicationStatus !== 'approved' ? '<p class="tiny muted">This listing will go live once your profile is approved.</p>' : ''}</form>`;
      host.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { type = b.dataset.t; draw(); });
      const box = host.querySelector('#lf-imgs');
      const drawImgs = () => {
        box.innerHTML = images.map((x, i) => `<div class="img-tile"><img src="${App.photo(x)}" alt="Listing image ${i + 1}"><button type="button" data-i="${i}" aria-label="Remove">${icon('x')}</button></div>`).join('') + (images.length < 4 ? `<label class="img-add">${icon('plus')}<span>Add</span><input type="file" accept="image/*" multiple hidden></label>` : '');
        box.querySelectorAll('button[data-i]').forEach((b) => b.onclick = () => { images.splice(+b.dataset.i, 1); drawImgs(); });
        const inp = box.querySelector('input'); if (inp) inp.onchange = async (ev) => { for (const f of [...ev.target.files].slice(0, 4 - images.length)) { try { images.push(await App.readImage(f, 640)); } catch (err) { App.toast(err.message, 'error'); } } drawImgs(); };
      };
      drawImgs();
      const form = host.querySelector('#lf');
      form.onsubmit = (ev) => {
        ev.preventDefault();
        const rules = { title: [App.V.minLen(5, 'Title must be at least 5 characters.')], categoryId: [App.V.required('Please choose a category.')], description: [App.V.minLen(30, 'Describe your offer (at least 30 characters).')] };
        if (type === 'local') rules.price = [App.V.num(200, undefined, 'Enter a price of at least Rs 200.')];
        else ['basic', 'standard', 'premium'].forEach((k) => Object.assign(rules, { [`${k}_price`]: [App.V.num(500, undefined, 'Min Rs 500')], [`${k}_delivery`]: [App.V.num(1, 60, '1–60 days')], [`${k}_revisions`]: [App.V.required('Required')], [`${k}_features`]: [App.V.required('Add at least one item')] }));
        if (!App.validate(form, rules)) return;
        if (!existing && !images.length) { App.toast('Please add at least one photo of your work.', 'error'); box.scrollIntoView({ block: 'center' }); return; }
        const f = form.elements; const data = { title: f.title.value.trim(), categoryId: f.categoryId.value, description: f.description.value.trim(), images };
        if (type === 'local') Object.assign(data, { price: +f.price.value, priceUnit: f.priceUnit.value, eta: f.eta.value, homeVisit: f.homeVisit.checked, emergency: f.emergency.checked });
        else {
          const b = +f.basic_price.value, s = +f.standard_price.value, p = +f.premium_price.value;
          if (!(b <= s && s <= p)) { App.setFieldError(f.standard_price, 'Prices should increase: Basic ≤ Standard ≤ Premium.'); f.standard_price.focus(); return; }
          data.software = f.software.value.split(',').map((x) => x.trim()).filter(Boolean);
          data.packages = Object.fromEntries(['basic', 'standard', 'premium'].map((k) => [k, { name: App.cap(k), price: +f[`${k}_price`].value, delivery: +f[`${k}_delivery`].value, revisions: f[`${k}_revisions`].value.trim(), features: f[`${k}_features`].value.split('\n').map((x) => x.trim()).filter(Boolean) }]));
        }
        App.busy(form.querySelector('button[type=submit]'), async () => {
          try { if (existing) await API.listings.update(type, existing.id, data); else await API.listings.create(type, data); App.toast(existing ? 'Listing updated.' : 'Listing published!', 'success'); location.hash = '#listings'; }
          catch (err) { App.error(err); }
        });
      };
    };
    draw();
  }

  /* ------------------------------------------------------------- earnings */
  async function earnings(host) {
    const [s, orders] = await Promise.all([API.stats.provider(), API.bookings.list({ status: 'completed' })]);
    const pending = (await API.bookings.list()).filter((b) => ['pending', 'confirmed', 'in-progress'].includes(b.status)).reduce((a, b) => a + b.price, 0);
    let page = 1;
    host.innerHTML = `
      <div class="stat-grid">${App.statCard('Net earnings', App.money(s.earnings), 'wallet', { tone: 'ok', sub: `After ${s.commission}% fee` })}${App.statCard('Gross sales', App.money(s.gross), 'trending')}${App.statCard('Pipeline (in progress)', App.money(Math.round(pending * (1 - s.commission / 100))), 'clock', { tone: 'warn' })}${App.statCard('Completed orders', s.completed, 'checkCircle')}</div>
      <section class="card"><div class="card-head"><h3>Monthly earnings</h3></div><div class="chart-box"><canvas id="ch-m" role="img"></canvas></div></section>
      <section class="card"><div class="card-head"><h3>Completed orders</h3></div><div id="er"></div><div id="er-pager"></div></section>`;
    Charts.line(host.querySelector('#ch-m'), { labels: s.months.map((m) => m.label), series: [{ name: 'Earnings', values: s.months.map((m) => m.value), color: '#1F8F80' }] });
    const draw = () => {
      const sl = Pagination.slice(orders, page, 15);
      host.querySelector('#er').innerHTML = sl.items.length ? `<div class="table-wrap"><table class="table responsive"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Gross</th><th>Fee</th><th>Net</th></tr></thead><tbody>${sl.items.map((b) => `<tr><td data-l="Order"><b class="trunc">${esc(b.listingTitle)}</b></td><td data-l="Customer">${esc(b.customerName)}</td><td data-l="Date">${App.fmtDate(b.updatedAt)}</td><td data-l="Gross">${App.money(b.price)}</td><td data-l="Fee" class="muted">−${App.money(Math.round(b.price * s.commission / 100))}</td><td data-l="Net"><b>${App.money(Math.round(b.price * (1 - s.commission / 100)))}</b></td></tr>`).join('')}</tbody></table></div>` : App.empty({ icon: 'wallet', title: 'No completed orders yet' });
      Pagination.render(host.querySelector('#er-pager'), { total: orders.length, page: sl.page, perPage: 15, label: 'orders', onChange: (p) => { page = p; draw(); } });
    };
    draw();
  }

  /* ------------------------------------------------------------ portfolio */
  async function portfolio(host) {
    async function load() {
      P = await API.providers.mine();
      host.innerHTML = `<div class="toolbar spread"><p class="muted">Show your best work. Customers see this on your public profile. Click a sample to view its details.</p><button class="btn btn-primary" id="pf-add">${icon('upload')}Add work sample</button></div>
        ${P.portfolio.length ? `<div class="pf-cards">${P.portfolio.map((it, i) => `<article class="pf-card"><button class="pf-open" data-i="${i}" aria-label="View ${esc(it.title)}"><img src="${esc(App.photo(it.image) || ServiceArt(it.cat, it.id))}" alt="${esc(it.title)}" loading="lazy"></button>
          <div class="pf-info"><span class="chip">${esc(it.categoryName)}</span><h4>${esc(it.title)}</h4><p>${esc(it.description)}</p></div>
          <button class="pf-del" data-id="${it.id}" aria-label="Delete ${esc(it.title)}">${icon('trash')}</button></article>`).join('')}</div>` : App.empty({ icon: 'image', title: 'No work samples yet', text: 'Add photos of your best work to build trust.' })}`;
      host.querySelector('#pf-add').onclick = addSample;
      host.querySelectorAll('.pf-open').forEach((b) => (b.onclick = () => App.lightbox(P.portfolio, +b.dataset.i)));
      host.querySelectorAll('.pf-del').forEach((b) => (b.onclick = async () => { if (await App.confirm({ title: 'Delete sample?', message: 'This sample will be removed from your public profile.', confirmText: 'Delete', danger: true })) { await API.providers.removePortfolio(b.dataset.id); App.toast('Sample removed.', 'success'); load(); } }));
    }
    function addSample() {
      let image = '';
      const cats = [...API.categoriesSync('local'), ...API.categoriesSync('digital')].filter((c) => (P.specialization === 'both' ? true : c.type === P.specialization));
      const m = App.modal({ title: 'Add work sample', body: `<form id="ws" novalidate>
        <div class="field"><label for="ws-file">Photo <span class="req">*</span></label><input class="input" id="ws-file" name="photo" type="file" accept="image/*"><img class="ws-prev" alt="Preview" hidden></div>
        <div class="field"><label for="ws-title">Title <span class="req">*</span></label><input class="input" id="ws-title" name="title" maxlength="60"></div>
        <div class="field"><label for="ws-cat">Category</label><select class="select" id="ws-cat" name="cat">${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="ws-desc">Details <span class="req">*</span></label><textarea class="input" id="ws-desc" name="description" rows="3" maxlength="300" placeholder="What was the job and what did you do?"></textarea></div>
        <button class="btn btn-primary btn-block" type="submit" data-busy="Saving…">Save sample</button></form>` });
      const f = m.el.querySelector('#ws');
      f.elements.photo.onchange = async () => {
        const prev = f.querySelector('.ws-prev');
        try { image = await App.readImage(f.elements.photo.files[0], 640); prev.src = image; prev.hidden = false; App.setFieldError(f.elements.photo, ''); }
        catch (err) { image = ''; prev.hidden = true; App.toast(err.message, 'error'); }
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        if (!App.validate(f, { photo: [() => (image ? '' : 'Please choose a photo.')], title: [App.V.minLen(3, 'Please add a title.')], description: [App.V.minLen(10, 'Please add a few details.')] })) return;
        App.busy(f.querySelector('button[type=submit]'), async () => {
          try { await API.providers.addPortfolio({ image, title: f.elements.title.value.trim(), description: f.elements.description.value.trim(), cat: f.elements.cat.value }); m.close(); App.toast('Sample added.', 'success'); load(); }
          catch (err) { App.error(err); }
        });
      };
    }
    await load();
  }

  /* ----------------------------------------------------------- complaints */
  async function complaints(host) {
    const list = await API.reports.mine();
    let page = 1;
    const draw = () => {
      const sl = Pagination.slice(list, page, 15);
      host.innerHTML = `<div class="notice">${icon('shield')}<span>Complaints are reviewed by the ServiceHub admin team. To protect customers, their name and written details are not shown. You can add your side of the story while a complaint is open.</span></div>
        ${list.length ? sl.items.map((r) => `<article class="card complaint"><div class="card-head"><div><h3>${esc(r.reason)}</h3><small class="muted">Received ${App.fmtDate(r.createdAt)}</small></div>${App.statusBadge(r.status)}</div>
          ${r.response ? `<p class="reply"><b>Your reply</b><br>${esc(r.response)}</p>` : r.status === 'open' ? `<form data-id="${r.id}" novalidate><div class="field"><textarea class="input" name="text" rows="2" maxlength="400" placeholder="Explain what happened from your side" aria-label="Your reply"></textarea></div><button class="btn btn-primary btn-sm" type="submit">Send reply</button></form>` : ''}</article>`).join('') + '<div id="cp-pager"></div>' : App.empty({ icon: 'shieldCheck', title: 'No complaints', text: 'Nothing has been reported about your account. Keep up the good work.' })}`;
      Pagination.render(host.querySelector('#cp-pager'), { total: list.length, page: sl.page, perPage: 15, label: 'complaints', onChange: (p) => { page = p; draw(); } });
      host.querySelectorAll('form[data-id]').forEach((f) => (f.onsubmit = (e) => {
        e.preventDefault();
        if (!App.validate(f, { text: [App.V.minLen(10, 'Please write at least 10 characters.')] })) return;
        App.busy(f.querySelector('button'), async () => {
          try { const text = f.elements.text.value.trim(); await API.reports.respond(f.dataset.id, text); list.find((r) => r.id === f.dataset.id).response = text; App.toast('Reply sent to admin.', 'success'); draw(); }
          catch (err) { App.error(err); }
        });
      }));
    };
    draw();
  }

  /* -------------------------------------------------------------- reviews */
  async function reviews(host) {
    host.innerHTML = '<section class="card"><div class="card-head"><h3>Customer reviews</h3></div><div id="rv-host"></div></section>';
    await App.renderReviews(host.querySelector('#rv-host'), { providerId: App.user.id });
  }

  /* ------------------------------------------------- provider profile extras */
  async function profileExtra(host) {
    P = await API.providers.mine();
    const canLocal = P.specialization !== 'digital', canDigital = P.specialization !== 'local';
    host.innerHTML = `<section class="card"><div class="card-head"><h3>Professional profile</h3><a class="btn btn-ghost btn-sm" href="${App.profileUrl(P.id)}">${icon('eye')}View public profile</a></div><form id="pp-form" novalidate>
      <div class="field-row"><div class="field"><label for="pp-title">Professional title</label><input class="input" id="pp-title" name="title" value="${esc(P.title)}" maxlength="60"></div><div class="field"><label for="pp-exp">Experience (years)</label><input class="input" id="pp-exp" name="experience" type="number" min="0" max="50" value="${P.experience}"></div></div>
      <div class="field"><label for="pp-desc">Description</label><textarea class="input" id="pp-desc" name="description" rows="4" maxlength="600">${esc(P.description)}</textarea></div>
      <div class="field-row"><div class="field"><label for="pp-qual">Qualifications</label><input class="input" id="pp-qual" name="qualifications" value="${esc(P.qualifications || '')}"></div><div class="field"><label for="pp-resp">Typical response time</label><select class="select" id="pp-resp" name="responseTime">${['~15 min', '~30 min', '~1 hour', '~2 hours', 'within a day'].map((o) => `<option ${P.responseTime === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div></div>
      <div class="field-row"><div class="field"><label>Working hours — from</label><input class="input" name="from" type="time" value="${P.workingHours.from}"></div><div class="field"><label>Working hours — to</label><input class="input" name="to" type="time" value="${P.workingHours.to}"></div><div class="field"><label for="pp-av">Availability</label><select class="select" id="pp-av" name="availability">${['available', 'busy', 'offline'].map((o) => `<option value="${o}" ${P.availability === o ? 'selected' : ''}>${App.cap(o)}</option>`).join('')}</select></div></div>
      <div class="field"><label>Working days</label><div class="chip-check">${DAYS.map((d) => `<label><input type="checkbox" name="days" value="${d}" ${P.workingDays.includes(d) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
      ${canLocal ? `<div class="field-row"><div class="field"><label>Service area <small class="muted">(comma separated)</small></label><input class="input" name="area" value="${esc(P.serviceArea.join(', '))}"></div><div class="field"><label>Service charges note</label><input class="input" name="charges" value="${esc(P.serviceCharges || '')}"></div></div>
        <div class="toggle-row"><label class="check"><input type="checkbox" name="homeVisit" ${P.homeVisit ? 'checked' : ''}><span>Home visit available</span></label><label class="check"><input type="checkbox" name="emergency" ${P.emergency ? 'checked' : ''}><span>Emergency service</span></label></div>` : ''}
      ${canDigital ? `<div class="field-row"><div class="field"><label>Skills <small class="muted">(comma separated)</small></label><input class="input" name="skills" value="${esc(P.skills.join(', '))}"></div><div class="field"><label>Software <small class="muted">(comma separated)</small></label><input class="input" name="software" value="${esc(P.software.join(', '))}"></div></div><div class="field"><label>Revision policy</label><input class="input" name="revisionPolicy" value="${esc(P.revisionPolicy || '')}"></div>` : ''}
      <div class="form-actions"><span></span><button class="btn btn-primary" type="submit" data-busy="Saving…">Save professional profile</button></div></form></section>
      <section class="card"><div class="card-head"><h3>Verification</h3><a class="link" href="${App.url('pages/provider-status.html')}">Details</a></div><div class="badge-row">${App.badges(P) || '<span class="muted">No badges yet</span>'}</div></section>`;
    const f = host.querySelector('#pp-form'); const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
    f.onsubmit = (e) => {
      e.preventDefault();
      if (!App.validate(f, { title: [App.V.minLen(3, 'Enter your professional title.')], experience: [App.V.num(0, 50, '0–50 years')], description: [App.V.minLen(40, 'Write at least 40 characters.')], to: [(v) => (v > f.elements.from.value ? '' : 'End time must be after start time.')] })) return;
      const days = [...f.querySelectorAll('[name=days]:checked')].map((x) => x.value); if (!days.length) return App.toast('Select at least one working day.', 'error');
      const patch = { title: f.elements.title.value.trim(), experience: +f.elements.experience.value, description: f.elements.description.value.trim(), qualifications: f.elements.qualifications.value.trim(), responseTime: f.elements.responseTime.value, availability: f.elements.availability.value, workingHours: { from: f.elements.from.value, to: f.elements.to.value }, workingDays: days };
      if (canLocal) Object.assign(patch, { serviceArea: list(f.elements.area.value), serviceCharges: f.elements.charges.value.trim(), homeVisit: f.elements.homeVisit.checked, emergency: f.elements.emergency.checked });
      if (canDigital) Object.assign(patch, { skills: list(f.elements.skills.value), software: list(f.elements.software.value), revisionPolicy: f.elements.revisionPolicy.value.trim() });
      App.busy(f.querySelector('button[type=submit]'), async () => { try { P = await API.providers.updateMine(patch); App.toast('Professional profile saved.', 'success'); } catch (err) { App.error(err); } });
    };
  }
})();
