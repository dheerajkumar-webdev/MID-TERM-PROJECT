/* Admin Dashboard — only reachable by the admin role (enforced in the UI and in the mock API). */
(function () {
  const { esc } = App;
  const maskCnic = (c) => String(c || '').replace(/^(\d{5})-\d{7}-(\d)$/, '$1-*******-$2');

  App.page('admin-dashboard', () => {
    App.dashboard({
      roles: ['admin'], title: 'Overview', home: 'overview',
      items: [
        { id: 'overview', label: 'Overview', icon: 'grid', render: overview },
        { id: 'users', label: 'Users', icon: 'users', render: (h) => userTable(h, { role: '', title: 'All users' }) },
        { id: 'providers', label: 'Provider Management', icon: 'briefcase', render: providers },
        { id: 'customers', label: 'Customer Management', icon: 'user', render: (h) => userTable(h, { role: 'customer', title: 'Customers' }) },
        { id: 'services', label: 'Local Services Management', icon: 'home', render: (h) => listingsAdmin(h, 'local') },
        { id: 'skills', label: 'Digital Skills Management', icon: 'layers', render: (h) => listingsAdmin(h, 'digital') },
        { id: 'bookings', label: 'Bookings Management', icon: 'calendar', render: (h) => App.bookingsTable(h, { role: 'admin', type: 'local', emptyTitle: 'No bookings' }) },
        { id: 'orders', label: 'Orders Management', icon: 'package', render: (h) => App.bookingsTable(h, { role: 'admin', type: 'digital', emptyTitle: 'No orders' }) },
        { id: 'verification', label: 'Provider Verification Requests', icon: 'shieldCheck', render: verification, badge: () => (API.pendingApplicationsSync ? API.pendingApplicationsSync() : 0) },
        { id: 'reviews', label: 'Reviews Management', icon: 'star', render: reviews },
        { id: 'reports', label: 'Reports and Complaints', icon: 'flag', render: reports },
        { id: 'categories', label: 'Category Management', icon: 'tag', render: categories },
        { id: 'statistics', label: 'Platform Statistics', icon: 'barChart', render: statistics },
        { id: 'settings', label: 'Settings', icon: 'settings', render: settings },
        { id: 'logout', label: 'Logout', icon: 'logout', render: () => {} },
      ],
    });
  });

  /* helper: generic toolbar + paged table */
  function paged(host, { filters = '', fetch, row, head, label, perPage = 15, empty, intro = '', cls = '' }) {
    const state = { q: '', page: 1 };
    host.innerHTML = `${intro ? `<p class="muted">${intro}</p>` : ''}<div class="toolbar"><div class="search-box">${icon('search')}<input class="input" type="search" id="pg-q" placeholder="Search…" aria-label="Search"></div>${filters}</div><div id="pg-list"></div><div id="pg-pager"></div>`;
    const list = host.querySelector('#pg-list');
    const read = () => host.querySelectorAll('.toolbar select').forEach((s) => (state[s.name] = s.value));
    async function load() {
      read(); list.innerHTML = App.skeletons(5, 'row');
      try {
        const res = await fetch({ ...state, perPage });
        if (!res.total) { list.innerHTML = empty || App.empty({ icon: 'search', title: 'No results', text: 'Try different search terms or filters.' }); host.querySelector('#pg-pager').innerHTML = ''; return; }
        list.innerHTML = `<div class="table-wrap"><table class="table responsive ${cls}"><thead><tr>${head.map((h) => `<th class="${h === 'Actions' ? 'right' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${res.items.map((it) => row(it, head)).join('')}</tbody></table></div>`;
        Pagination.render(host.querySelector('#pg-pager'), { total: res.total, page: res.page, perPage, label, onChange: (p) => { state.page = p; load(); } });
        state.page = res.page;
        if (host.onRendered) host.onRendered(list, res, load);
      } catch (err) { list.innerHTML = App.errorState(err.message, 'pg-retry'); document.getElementById('pg-retry').onclick = load; }
    }
    host.querySelector('#pg-q').oninput = App.debounce((e) => { state.q = e.target.value.trim(); state.page = 1; load(); }, 300);
    host.querySelectorAll('.toolbar select').forEach((s) => (s.onchange = () => { state.page = 1; load(); }));
    host.reload = load; load();
    return { reload: load };
  }
  const sel = (name, label, opts) => `<select class="select" name="${name}" aria-label="${label}"><option value="">${label}</option>${opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`;
  const guard = (btn, fn, ok) => App.busy(btn, async () => { try { await fn(); if (ok) App.toast(ok, 'success'); } catch (err) { App.error(err); } });

  /* ------------------------------------------------------------- overview */
  async function overview(host) {
    const s = await API.stats.admin();
    host.innerHTML = `<section class="welcome admin"><div><h2>Platform overview</h2><p>${s.pendingApplications ? `<b>${s.pendingApplications}</b> provider application${s.pendingApplications === 1 ? '' : 's'} waiting for review · ` : ''}${s.openReports ? `<b>${s.openReports}</b> open report${s.openReports === 1 ? '' : 's'}` : 'No open reports'}</p></div><div class="btn-row"><a class="btn btn-primary" href="#verification">${icon('shieldCheck')}Review applications</a><a class="btn btn-outline-light" href="#reports">${icon('flag')}Reports</a></div></section>
      <div class="stat-grid">${App.statCard('Total users', s.users, 'users')}${App.statCard('Total providers', s.providers, 'briefcase')}${App.statCard('Total customers', s.customers, 'user')}${App.statCard('Total services', s.services, 'home', { tone: 'ok' })}${App.statCard('Total skills', s.skills, 'layers', { tone: 'pink' })}${App.statCard('Total bookings', s.bookings + s.orders, 'calendar', { sub: `${s.bookings} local · ${s.orders} digital` })}${App.statCard('Total revenue', App.money(s.revenue), 'wallet', { tone: 'ok', sub: `Platform fee ${App.money(s.platformEarnings)}` })}${App.statCard('Average rating', s.avgRating + ' ★', 'star', { sub: `${s.reviews} reviews` })}</div>
      <div class="two-col"><section class="card"><div class="card-head"><h3>Bookings & orders</h3><small class="muted">Last 6 months</small></div><div class="chart-box"><canvas id="c1" role="img"></canvas></div></section><section class="card"><div class="card-head"><h3>Booking status</h3></div><div class="donut-wrap"><div class="chart-box sm"><canvas id="c2" role="img"></canvas></div><div id="c2-leg"></div></div></section></div>
      <div class="two-col"><section class="card"><div class="card-head"><h3>Recent users</h3><a class="link" href="#users">View all</a></div><ul class="mini-list">${s.recentUsers.map((u) => `<li>${App.avatar(u, 38)}<div><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div><span class="badge ${u.role === 'provider' ? 'purple' : u.role === 'admin' ? 'info' : 'muted'}">${App.cap(u.role)}</span></li>`).join('')}</ul></section>
        <section class="card"><div class="card-head"><h3>Recent bookings</h3><a class="link" href="#bookings">View all</a></div><ul class="mini-list">${s.recentBookings.map((b) => `<li><span class="ml-ic ${b.type}">${icon(b.type === 'digital' ? 'layers' : 'home')}</span><div><b class="trunc">${esc(b.listingTitle)}</b><small>${esc(b.customerName)} → ${esc(b.providerName)}</small></div>${App.statusBadge(b.status)}</li>`).join('')}</ul></section></div>
      <section class="card"><div class="card-head"><h3>Platform reports</h3></div><div class="report-tiles"><a href="#verification"><b>${s.pendingApplications}</b><span>Pending applications</span></a><a href="#reports"><b>${s.openReports}</b><span>Open reports</span></a><a href="#reviews"><b>${s.reviews}</b><span>Total reviews</span></a><a href="#statistics"><b>${s.byCity.length}</b><span>Active cities</span></a></div></section>`;
    Charts.line(host.querySelector('#c1'), { labels: s.months.map((m) => m.label), series: [{ name: 'Bookings', values: s.months.map((m) => m.bookings), color: '#1F8F80' }, { name: 'New users', values: s.months.map((m) => m.users), color: '#22C3A6' }] });
    Charts.donut(host.querySelector('#c2'), { labels: s.byStatus.map((x) => App.cap(x.label)), values: s.byStatus.map((x) => x.value), center: s.bookings + s.orders });
    host.querySelector('#c2-leg').innerHTML = Charts.legend(s.byStatus.map((x) => App.cap(x.label)), s.byStatus.map((x) => x.value));
  }

  /* ------------------------------------------------------------ user table */
  function userTable(host, { role, title }) {
    paged(host, {
      filters: `${role ? '' : sel('role', 'All roles', [['customer', 'Customers'], ['provider', 'Providers'], ['admin', 'Admins']])}${sel('status', 'All statuses', [['active', 'Active'], ['suspended', 'Suspended']])}`,
      fetch: (p) => API.users.list({ ...p, role: role || p.role }),
      head: ['User Name', 'Email', 'Account Role', 'Registration Date', 'Account Status', 'Actions'], label: 'users',
      row: (u) => `<tr><td data-l="Name"><div class="cell-media">${App.avatar(u, 36)}<b>${esc(u.name)}</b></div></td><td data-l="Email">${esc(u.email)}</td><td data-l="Role"><span class="badge ${u.role === 'provider' ? 'purple' : u.role === 'admin' ? 'info' : 'muted'}">${App.cap(u.role)}</span></td><td data-l="Registered">${App.fmtDate(u.createdAt)}</td><td data-l="Status">${App.statusBadge(u.status)}</td>
        <td class="right actions"><button class="btn btn-outline btn-sm" data-view="${u.id}">${icon('eye')}View Profile</button>${u.role === 'admin' ? '' : `<button class="btn btn-sm ${u.status === 'active' ? 'btn-ghost danger-text' : 'btn-primary'}" data-status="${u.id}" data-to="${u.status === 'active' ? 'suspended' : 'active'}" data-name="${esc(u.name)}">${u.status === 'active' ? 'Suspend' : 'Activate'}</button>`}</td></tr>`,
    });
    host.onRendered = (list, res, reload) => {
      list.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => viewUser(b.dataset.view));
      list.querySelectorAll('[data-status]').forEach((b) => b.onclick = async () => {
        const to = b.dataset.to;
        if (!(await App.confirm({ title: `${to === 'suspended' ? 'Suspend' : 'Activate'} account?`, message: `${esc(b.dataset.name)} will ${to === 'suspended' ? 'no longer be able to log in and their listings will be hidden' : 'regain access to the platform'}.`, confirmText: to === 'suspended' ? 'Suspend' : 'Activate', danger: to === 'suspended' }))) return;
        guard(b, async () => { await API.users.setStatus(b.dataset.status, to); reload(); }, `Account ${to === 'suspended' ? 'suspended' : 'activated'}.`);
      });
    };
    host.reload();
  }

  async function viewUser(id) {
    const m = App.modal({ title: 'User profile', size: 'md', body: Preloader.spinner() });
    try {
      const u = await API.users.get(id); const p = u.provider;
      m.el.querySelector('.modal-body').innerHTML = `<div class="pb-top">${App.avatar(u, 64, 'ring')}<div><h3>${esc(u.name)}</h3><p class="muted">${esc(u.email)}</p><div class="badge-row"><span class="badge purple">${App.cap(u.role)}</span>${App.statusBadge(u.status)}</div></div></div>
        <ul class="kv mt"><li><span>Phone</span><b>${esc(u.phone || '—')}</b></li><li><span>City</span><b>${esc(u.city || '—')}</b></li><li><span>Registered</span><b>${App.fmtDate(u.createdAt)}</b></li>${p ? `<li><span>Provider type</span><b>${App.cap(p.specialization)}</b></li><li><span>Title</span><b>${esc(p.title)}</b></li><li><span>Application</span><b>${App.statusBadge(p.applicationStatus)}</b></li><li><span>CNIC</span><b>${esc(maskCnic(p.cnic))}</b></li><li><span>Rating</span><b>${p.rating || '—'} (${p.reviewsCount})</b></li>` : ''}</ul>${p ? `<a class="btn btn-outline btn-block mt" href="${App.profileUrl(p.id)}">View public profile</a>` : ''}`;
    } catch (err) { m.el.querySelector('.modal-body').innerHTML = App.errorState(err.message, 'vu-retry'); }
  }

  /* ---------------------------------------------------------- providers */
  function providers(host) {
    paged(host, {
      filters: `${sel('applicationStatus', 'All applications', [['approved', 'Approved'], ['pending', 'Pending'], ['rejected', 'Rejected']])}${sel('specialization', 'All types', [['local', 'Local'], ['digital', 'Digital'], ['both', 'Both']])}`,
      fetch: (p) => API.providers.list({ ...p, admin: true }),
      head: ['Provider', 'Type', 'City', 'Verification', 'Application', 'Account', 'Actions'], label: 'providers',
      row: (p) => `<tr><td data-l="Provider"><div class="cell-media">${App.avatar(p, 36)}<div><b>${esc(p.name)}</b><small class="muted">${esc(p.title)}</small></div></div></td><td data-l="Type"><span class="chip ${p.specialization === 'digital' ? 'digital' : p.specialization === 'local' ? 'local' : 'both'}">${App.cap(p.specialization)}</span></td><td data-l="City">${esc(p.city)}</td>
        <td data-l="Verification"><div class="badge-row compact">${App.badges(p, { compact: true }) || '<span class="muted">—</span>'}</div></td><td data-l="Application">${App.statusBadge(p.applicationStatus)}</td><td data-l="Account">${App.statusBadge(p.status)}</td>
        <td class="right actions"><button class="btn btn-outline btn-sm" data-review="${p.id}">Review</button>${p.applicationStatus === 'approved' ? `<button class="btn btn-sm ${p.status === 'active' ? 'btn-ghost danger-text' : 'btn-primary'}" data-status="${p.id}" data-to="${p.status === 'active' ? 'suspended' : 'active'}" data-name="${esc(p.name)}">${p.status === 'active' ? 'Suspend' : 'Activate'}</button>` : ''}</td></tr>`,
    });
    host.onRendered = (list, res, reload) => {
      list.querySelectorAll('[data-review]').forEach((b) => b.onclick = () => reviewProvider(b.dataset.review, reload));
      list.querySelectorAll('[data-status]').forEach((b) => b.onclick = async () => {
        const to = b.dataset.to;
        if (!(await App.confirm({ title: `${to === 'suspended' ? 'Suspend' : 'Activate'} provider?`, message: `${esc(b.dataset.name)}'s profile and listings will be ${to === 'suspended' ? 'hidden from customers' : 'visible again'}.`, confirmText: to === 'suspended' ? 'Suspend' : 'Activate', danger: to === 'suspended' }))) return;
        guard(b, async () => { await API.users.setStatus(b.dataset.status, to); reload(); }, `Provider ${to === 'suspended' ? 'suspended' : 'activated'}.`);
      });
    };
    host.reload();
  }

  /** Review modal: full application details + verification toggles + approve / reject. */
  async function reviewProvider(id, done) {
    const m = App.modal({ title: 'Provider application', size: 'lg', body: Preloader.spinner() });
    async function draw() {
      try {
        const p = await API.providers.get(id);
        const u = await API.users.get(id);
        const vsel = (k) => `<select class="select sm" data-v="${k}">${['pending', 'approved', 'rejected'].map((o) => `<option value="${o}" ${p.verification[k] === o ? 'selected' : ''}>${App.cap(o)}</option>`).join('')}</select>`;
        m.el.querySelector('.modal-body').innerHTML = `<div class="pb-top">${App.avatar(p, 64, 'ring')}<div><h3>${esc(p.name)} ${App.statusBadge(p.applicationStatus)}</h3><p class="muted">${esc(p.title)} · ${esc(p.city)}</p></div></div>
          <div class="two-col mt"><div><h4>Personal & contact</h4><ul class="kv"><li><span>Email</span><b>${esc(p.email)}</b></li><li><span>Phone</span><b>${esc(p.phone)}</b></li><li><span>CNIC</span><b>${esc(maskCnic(p.cnic))}</b></li><li><span>Address</span><b>${esc(p.address)}</b></li><li><span>Submitted</span><b>${App.fmtDateTime(p.submittedAt)}</b></li></ul></div>
          <div><h4>Professional</h4><ul class="kv"><li><span>Type</span><b>${App.cap(p.specialization)}</b></li><li><span>Experience</span><b>${p.experience} years</b></li><li><span>Starting price</span><b>${p.priceFrom ? App.money(p.priceFrom) : '—'}</b></li><li><span>Qualifications</span><b>${esc(p.qualifications || '—')}</b></li><li><span>Service area</span><b>${esc((p.serviceArea || []).join(', ') || '—')}</b></li></ul></div></div>
          <h4 class="mt">Description</h4><p class="prose">${esc(p.description)}</p>
          <h4 class="mt">Listings submitted (${p.listings.length})</h4>${p.listings.length ? `<ul class="mini-list">${p.listings.map((l) => `<li><span class="ml-ic ${l.type}">${icon(l.type === 'digital' ? 'layers' : 'home')}</span><div><b>${esc(l.title)}</b><small>${esc(l.category.name)} · from ${App.money(l.priceFrom)}</small></div>${App.statusBadge(l.status)}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
          <h4 class="mt">Verification status</h4><div class="vgrid"><label>Phone ${vsel('phone')}</label><label>Identity ${vsel('identity')}</label><label>Profile ${vsel('profile')}</label></div><p class="tiny muted">Public badges are shown only for checks set to “Approved”.</p>
          ${p.applicationStatus === 'rejected' && p.rejectionReason ? `<div class="notice warn">${icon('alert')}<span>Rejection reason: ${esc(p.rejectionReason)}</span></div>` : ''}
          <div class="modal-actions">${p.applicationStatus !== 'approved' ? `<button class="btn btn-primary" id="rp-ok">${icon('check')}Approve provider</button>` : ''}${p.applicationStatus !== 'rejected' ? `<button class="btn btn-outline danger-text" id="rp-no">${icon('x')}Reject application</button>` : ''}</div>`;
        m.el.querySelectorAll('[data-v]').forEach((s) => s.onchange = async () => { try { await API.providers.setVerification(id, s.dataset.v, s.value); App.toast('Verification updated.', 'success', 1500); done && done(); } catch (err) { App.error(err); } });
        const ok = m.el.querySelector('#rp-ok'); if (ok) ok.onclick = () => guard(ok, async () => { await API.providers.review(id, 'approved'); await draw(); done && done(); }, 'Provider approved. Their listings are now live.');
        const no = m.el.querySelector('#rp-no'); if (no) no.onclick = () => rejectDialog(id, async () => { await draw(); done && done(); });
      } catch (err) { m.el.querySelector('.modal-body').innerHTML = App.errorState(err.message, 'rp-retry'); }
    }
    draw();
  }
  function rejectDialog(id, after) {
    const m = App.modal({ title: 'Reject application', size: 'sm', body: `<form novalidate><div class="field"><label>What is the problem with?</label><div class="chip-check"><label><input type="checkbox" name="failed" value="identity"><span>Identity (CNIC)</span></label><label><input type="checkbox" name="failed" value="phone"><span>Phone</span></label><label><input type="checkbox" name="failed" value="profile" checked><span>Profile details</span></label></div></div><div class="field"><label for="rj">Reason (sent to the provider) <span class="req">*</span></label><textarea class="input" id="rj" name="reason" rows="4" maxlength="300" placeholder="e.g. CNIC image was unclear. Please resubmit."></textarea></div></form>`, footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-danger" id="rj-go">Reject</button>' });
    m.el.querySelector('#rj-go').onclick = (e) => {
      const f = m.el.querySelector('form');
      if (!App.validate(f, { reason: [App.V.minLen(10, 'Please give a reason (at least 10 characters).')] })) return;
      guard(e.currentTarget, async () => { await API.providers.review(id, 'rejected', f.elements.reason.value.trim(), [...f.querySelectorAll('[name=failed]:checked')].map((c) => c.value)); m.close(); await after(); }, 'Application rejected.');
    };
  }

  /* ------------------------------------------------- verification requests */
  async function verification(host) {
    async function load() {
      const res = await API.providers.list({ admin: true, applicationStatus: 'pending', sort: 'newest' });
      host.innerHTML = `<div class="notice">${icon('info')}<span> Approving a provider marks all checks as approved and publishes their listings.</span></div>` + (res.items.length ? `<div class="grid req-grid">${res.items.map((p) => `<article class="card req-card"><div class="pb-top">${App.avatar(p, 52)}<div><h3>${esc(p.name)}</h3><p class="muted">${esc(p.title)} · ${esc(p.city)}</p></div></div><div class="tags"><span class="chip ${p.specialization === 'digital' ? 'digital' : p.specialization === 'local' ? 'local' : 'both'}">${App.cap(p.specialization)}</span><span class="chip">${p.experience} yrs exp.</span></div><ul class="kv"><li><span>Phone</span><b>${p.verification.phone === 'approved' ? 'Verified' : 'Not verified'}</b></li><li><span>CNIC</span><b>${esc(maskCnic(p.cnic))}</b></li><li><span>Submitted</span><b>${App.timeAgo(p.submittedAt)}</b></li></ul>
        <div class="btn-row"><button class="btn btn-outline btn-sm" data-r="${p.id}">Review details</button><button class="btn btn-primary btn-sm" data-ok="${p.id}">${icon('check')}Approve</button><button class="btn btn-ghost btn-sm danger-text" data-no="${p.id}">Reject</button></div></article>`).join('')}</div>` : App.empty({ icon: 'shieldCheck', title: 'No pending applications', text: 'New provider applications will appear here.' })) + `
        <div class="card mt"><div class="card-head"><h3>Previously decided</h3></div><div id="decided"></div></div>`;
      host.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => reviewProvider(b.dataset.r, load));
      host.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => guard(b, async () => { await API.providers.review(b.dataset.ok, 'approved'); App.refreshBadges(); load(); }, 'Provider approved.'));
      host.querySelectorAll('[data-no]').forEach((b) => b.onclick = () => rejectDialog(b.dataset.no, load));
      const rej = await API.providers.list({ admin: true, applicationStatus: 'rejected' });
      host.querySelector('#decided').innerHTML = rej.items.length ? `<ul class="mini-list">${rej.items.map((p) => `<li>${App.avatar(p, 36)}<div><b>${esc(p.name)}</b><small>${esc(p.rejectionReason || '')}</small></div>${App.statusBadge('rejected')}<button class="btn btn-outline btn-sm" data-r="${p.id}">Review</button></li>`).join('')}</ul>` : '<p class="muted">No rejected applications.</p>';
      host.querySelectorAll('#decided [data-r]').forEach((b) => b.onclick = () => reviewProvider(b.dataset.r, load));
    }
    await load();
  }

  /* ------------------------------------------------------------ listings */
  const approval = (l) => (l.status === 'active' ? '<span class="badge ok">Approved</span>'
    : l.status === 'inactive' ? '<span class="badge muted">Paused by provider</span>'
    : l.provider && l.provider.applicationStatus === 'rejected' ? '<span class="badge bad">Rejected</span>' : '<span class="badge warn">Not approved yet</span>');

  function listingsAdmin(host, type) {
    const cats = API.categoriesSync(type);
    paged(host, {
      intro: 'Listings are approved together with the provider in Provider Verification Requests.',
      filters: `${sel('category', 'All categories', cats.map((c) => [c.id, c.name]))}${sel('status', 'All statuses', [['active', 'Approved'], ['pending', 'Not approved'], ['inactive', 'Paused by provider']])}`,
      fetch: (p) => API.listings.adminList(type, p),
      head: [type === 'local' ? 'Service' : 'Skill', 'Provider', 'Category', 'Price', 'Rating', 'Approval', 'Date', 'Actions'], cls: 'compact', label: type === 'local' ? 'services' : 'skills',
      row: (l) => `<tr><td data-l="Listing"><div class="cell-media">${App.thumb(l)}<div><b class="trunc">${esc(l.title)}</b><small class="muted">${esc(l.city)}</small></div></div></td><td data-l="Provider">${esc(l.provider ? l.provider.name : '—')}</td><td data-l="Category">${esc(l.category.name)}</td><td data-l="Price"><b>${App.money(l.priceFrom)}</b></td><td data-l="Rating">${l.rating ? l.rating + ' ★' : '—'}</td><td data-l="Approval">${approval(l)}</td><td data-l="Date" class="nowrap">${l.status === 'pending' ? `<small class="muted">Submitted</small>${App.fmtDate(l.createdAt)}` : `<small class="muted">Approved</small>${App.fmtDate(l.approvedAt || l.createdAt)}`}</td>
        <td class="right actions"><a class="btn btn-outline btn-sm" href="${App.detailsUrl(l)}">View</a><button class="btn btn-ghost btn-sm danger-text" data-del="${l.id}" data-title="${esc(l.title)}" aria-label="Delete">${icon('trash')}</button></td></tr>`,
    });
    host.onRendered = (list, res, reload) => {
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (await App.confirm({ title: 'Delete listing?', message: `“${b.dataset.title}” will be removed permanently.`, confirmText: 'Delete', danger: true })) guard(b, async () => { await API.listings.remove(type, b.dataset.del); reload(); }, 'Listing deleted.'); });
    };
    host.reload();
  }

  /* ------------------------------------------------------------- reviews */
  function reviews(host) {
    paged(host, {
      filters: `${sel('rating', 'All ratings', [5, 4, 3, 2, 1].map((n) => [n, n + ' stars']))}${sel('status', 'All statuses', [['published', 'Published'], ['hidden', 'Hidden']])}`,
      fetch: async (p) => { const r = await API.reviews.list({ admin: true, rating: p.rating || undefined, status: p.status || undefined }); const q = (p.q || '').toLowerCase(); const items = r.items.filter((x) => !q || [x.comment, x.customerName, x.listingTitle, x.providerName].some((t) => String(t).toLowerCase().includes(q))); return { ...Pagination.slice(items, p.page, p.perPage), total: items.length }; },
      head: ['Customer', 'Listing / Provider', 'Rating', 'Comment', 'Date', 'Status', 'Actions'], label: 'reviews',
      row: (r) => `<tr><td data-l="Customer"><b>${esc(r.customerName)}</b></td><td data-l="Listing"><b class="trunc">${esc(r.listingTitle)}</b><small class="muted">${esc(r.providerName)}</small></td><td data-l="Rating">${App.stars(r.rating)}</td><td data-l="Comment"><span class="clamp">${esc(r.comment || '—')}</span></td><td data-l="Date">${App.fmtDate(r.createdAt)}</td><td data-l="Status">${App.statusBadge(r.status)}</td>
        <td class="right actions"><button class="btn btn-outline btn-sm" data-hide="${r.id}" data-to="${r.status === 'published' ? 'hidden' : 'published'}">${r.status === 'published' ? 'Hide' : 'Publish'}</button><button class="btn btn-ghost btn-sm danger-text" data-del="${r.id}" aria-label="Delete review">${icon('trash')}</button></td></tr>`,
    });
    host.onRendered = (list, res, reload) => {
      list.querySelectorAll('[data-hide]').forEach((b) => b.onclick = () => guard(b, async () => { await API.reviews.setStatus(b.dataset.hide, b.dataset.to); reload(); }, 'Review updated.'));
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (await App.confirm({ title: 'Delete review?', message: 'This review will be permanently removed and ratings will be recalculated.', confirmText: 'Delete', danger: true })) guard(b, async () => { await API.reviews.remove(b.dataset.del); reload(); }, 'Review deleted.'); });
    };
    host.reload();
  }

  /* ------------------------------------------------------------- reports */
  async function reports(host) {
    let tab = 'reports';
    async function load() {
      host.innerHTML = `<div class="tabs"><button class="tab ${tab === 'reports' ? 'active' : ''}" data-t="reports">User reports</button><button class="tab ${tab === 'contact' ? 'active' : ''}" data-t="contact">Contact messages</button></div><div id="rp-body">${Preloader.spinner()}</div>`;
      host.querySelectorAll('.tab').forEach((t) => t.onclick = () => { tab = t.dataset.t; load(); });
      const body = host.querySelector('#rp-body');
      try {
        if (tab === 'reports') {
          const items = await API.reports.list();
          body.innerHTML = items.length ? `<div class="table-wrap"><table class="table responsive rp-table"><thead><tr><th>Reported</th><th>Reporter</th><th>Reason</th><th>Details</th><th>Provider reply</th><th>Date</th><th>Status</th><th class="right">Actions</th></tr></thead><tbody>${items.map((r) => `<tr><td data-l="Reported"><b>${esc(r.targetName)}</b><small class="muted">${App.cap(r.targetRole || '')}</small></td><td data-l="Reporter">${esc(r.reporterName)}</td><td data-l="Reason">${esc(r.reason)}</td><td data-l="Details"><span class="clamp">${esc(r.details)}</span></td><td data-l="Provider reply">${r.response ? `<div class="rp-reply"><span class="badge ok">Replied</span> <small class="muted">${App.fmtDate(r.respondedAt)}</small><p>${esc(r.response)}</p></div>` : '<span class="muted">No reply yet</span>'}</td><td data-l="Date">${App.fmtDate(r.createdAt)}</td><td data-l="Status">${App.statusBadge(r.status)}</td>
            <td class="right actions">${r.status === 'open' ? `<button class="btn btn-primary btn-sm" data-s="${r.id}" data-to="resolved">Resolve</button><button class="btn btn-ghost btn-sm" data-s="${r.id}" data-to="dismissed">Dismiss</button>` : `<button class="btn btn-outline btn-sm" data-s="${r.id}" data-to="open">Reopen</button>`}<button class="btn btn-ghost btn-sm danger-text" data-susp="${r.targetId}" data-name="${esc(r.targetName)}">Suspend user</button></td></tr>`).join('')}</tbody></table></div>` : App.empty({ icon: 'flag', title: 'No reports', text: 'Reports submitted by users will appear here.' });
          body.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => guard(b, async () => { await API.reports.setStatus(b.dataset.s, b.dataset.to); load(); }, 'Report updated.'));
          body.querySelectorAll('[data-susp]').forEach((b) => b.onclick = async () => { if (await App.confirm({ title: 'Suspend this user?', message: `${esc(b.dataset.name)} will lose access until reactivated.`, confirmText: 'Suspend', danger: true })) guard(b, async () => { await API.users.setStatus(b.dataset.susp, 'suspended'); }, 'User suspended.'); });
        } else {
          const items = await API.contact.list();
          body.innerHTML = items.length ? `<ul class="notif-list">${items.map((c) => `<li class="notif ${c.status === 'new' ? 'unread' : ''}"><span class="n-ic">${icon('mail')}</span><div class="n-body"><b>${esc(c.subject)} — ${esc(c.name)}</b><p>${esc(c.message)}</p><small>${esc(c.email)} · ${App.timeAgo(c.createdAt)}</small></div><div class="n-act">${App.statusBadge(c.status)}${c.status === 'new' ? `<button class="btn btn-outline btn-sm" data-c="${c.id}" data-to="resolved">Mark resolved</button>` : ''}</div></li>`).join('')}</ul>` : App.empty({ icon: 'mail', title: 'No contact messages', text: 'Messages sent from the Contact page will appear here.' });
          body.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => guard(b, async () => { await API.contact.setStatus(b.dataset.c, b.dataset.to); load(); }, 'Marked as resolved.'));
        }
      } catch (err) { body.innerHTML = App.errorState(err.message, 'rp-retry2'); document.getElementById('rp-retry2').onclick = load; }
    }
    await load();
  }

  /* ---------------------------------------------------------- categories */
  async function categories(host) {
    let type = 'local';
    const ICON_CHOICES = ['wrench', 'bolt', 'snow', 'sparkle', 'hammer', 'roller', 'washer', 'home', 'shield', 'leaf', 'film', 'camera', 'image', 'pen', 'hexagon', 'edit', 'book', 'code', 'megaphone', 'layout', 'grid', 'tag'];
    async function load() {
      const cats = await API.categories.list(type);
      host.innerHTML = `<div class="toolbar"><div class="tabs flat"><button class="tab ${type === 'local' ? 'active' : ''}" data-t="local">Local services</button><button class="tab ${type === 'digital' ? 'active' : ''}" data-t="digital">Digital skills</button></div><button class="btn btn-primary" id="cat-add">${icon('plus')}Add category</button></div>
        <div class="grid cat-admin">${cats.map((c) => `<div class="card cat-row" style="--h:${c.hue}"><span class="cat-ic">${icon(c.icon)}</span><div><b>${esc(c.name)}</b><small class="muted">${esc(c.description)}</small><small>${c.count} active listing${c.count === 1 ? '' : 's'}</small></div><div class="actions"><button class="icon-btn" data-edit="${c.id}" aria-label="Edit ${esc(c.name)}">${icon('edit')}</button><button class="icon-btn danger-text" data-del="${c.id}" data-name="${esc(c.name)}" aria-label="Delete ${esc(c.name)}">${icon('trash')}</button></div></div>`).join('')}</div>`;
      host.querySelectorAll('.tab').forEach((t) => t.onclick = () => { type = t.dataset.t; load(); });
      host.querySelector('#cat-add').onclick = () => form(null);
      host.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => form(cats.find((c) => c.id === b.dataset.edit)));
      host.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (await App.confirm({ title: 'Delete category?', message: `“${b.dataset.name}” will be removed. Categories with listings cannot be deleted.`, confirmText: 'Delete', danger: true })) guard(b, async () => { await API.categories.remove(b.dataset.del); load(); }, 'Category deleted.'); });
    }
    function form(c) {
      const m = App.modal({ title: c ? 'Edit category' : 'Add category', size: 'sm', body: `<form novalidate><div class="field"><label for="cn">Name <span class="req">*</span></label><input class="input" id="cn" name="name" maxlength="40" value="${esc(c ? c.name : '')}"></div><div class="field"><label for="cd">Description</label><input class="input" id="cd" name="description" maxlength="90" value="${esc(c ? c.description : '')}"></div><div class="field"><label>Icon</label><div class="icon-pick">${ICON_CHOICES.map((i) => `<label><input type="radio" name="icon" value="${i}" ${(c ? c.icon : 'grid') === i ? 'checked' : ''}><span>${icon(i)}</span></label>`).join('')}</div></div><div class="field"><label for="ch">Colour hue (0–360)</label><input class="input" id="ch" name="hue" type="number" min="0" max="360" value="${c ? c.hue : 260}"></div></form>`, footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="cat-save">Save</button>' });
      m.el.querySelector('#cat-save').onclick = (e) => {
        const f = m.el.querySelector('form');
        if (!App.validate(f, { name: [App.V.minLen(3, 'Enter a category name (3+ characters).')], hue: [App.V.num(0, 360, '0–360')] })) return;
        guard(e.currentTarget, async () => { await API.categories.save({ id: c && c.id, type, name: f.elements.name.value, description: f.elements.description.value, icon: f.elements.icon.value, hue: f.elements.hue.value }); m.close(); load(); }, 'Category saved.');
      };
    }
    await load();
  }

  /* ---------------------------------------------------------- statistics */
  async function statistics(host) {
    const s = await API.stats.admin();
    host.innerHTML = `<div class="stat-grid">${App.statCard('Revenue (gross)', App.money(s.revenue), 'wallet', { tone: 'ok' })}${App.statCard('Platform earnings', App.money(s.platformEarnings), 'trending', { sub: 'Commission' })}${App.statCard('Pending applications', s.pendingApplications, 'shieldCheck', { tone: 'warn' })}${App.statCard('Open reports', s.openReports, 'flag', { tone: 'pink' })}</div>
      <div class="two-col"><section class="card"><div class="card-head"><h3>Revenue by month</h3></div><div class="chart-box"><canvas id="s1" role="img"></canvas></div></section><section class="card"><div class="card-head"><h3>New users by month</h3></div><div class="chart-box"><canvas id="s2" role="img"></canvas></div></section></div>
      <div class="two-col"><section class="card"><div class="card-head"><h3>Top categories by bookings</h3></div><div class="chart-box"><canvas id="s3" role="img"></canvas></div></section><section class="card"><div class="card-head"><h3>Providers by city</h3></div><div class="chart-box"><canvas id="s4" role="img"></canvas></div></section></div>`;
    Charts.bar(host.querySelector('#s1'), { labels: s.months.map((m) => m.label), values: s.months.map((m) => m.revenue) });
    Charts.line(host.querySelector('#s2'), { labels: s.months.map((m) => m.label), series: [{ name: 'Users', values: s.months.map((m) => m.users), color: '#22C3A6' }] });
    const top = s.byCategory.slice(0, 7); Charts.bar(host.querySelector('#s3'), { labels: top.map((c) => c.label), values: top.map((c) => c.value), color: '#3DBBA5' });
    Charts.bar(host.querySelector('#s4'), { labels: s.byCity.map((c) => c.label), values: s.byCity.map((c) => c.value), color: '#1F8F80' });
  }

  /* ------------------------------------------------------------ settings */
  async function settings(host) {
    const st = API.settingsSync();
    host.innerHTML = `<section class="card"><h3>${icon('sliders')} Platform settings</h3><form id="ps-form" novalidate><div class="field-row"><div class="field"><label for="ps-c">Platform commission (%)</label><input class="input" id="ps-c" name="commission" type="number" min="0" max="50" value="${st.commission}"><small class="hint">Applied to platform earnings (0–50%).</small></div></div>
      <div class="switch-list"><label class="switch-row"><span><b>Allow new registrations</b><small>Turn off to block customer & provider sign-ups</small></span><input type="checkbox" class="switch" name="allowRegistrations" ${st.allowRegistrations ? 'checked' : ''}></label></div>
      <div class="form-actions"><span></span><button class="btn btn-primary" type="submit" data-busy="Saving…">Save settings</button></div></form></section><div id="acct"></div>`;
    const f = host.querySelector('#ps-form');
    f.onsubmit = (e) => { e.preventDefault(); if (!App.validate(f, { commission: [App.V.num(0, 50, 'Enter a value between 0 and 50.')] })) return; guard(f.querySelector('button[type=submit]'), () => API.settings.update({ commission: +f.elements.commission.value, allowRegistrations: f.elements.allowRegistrations.checked }), 'Settings saved.'); };
    await App.renderSettings(host.querySelector('#acct'));
  }
})();
