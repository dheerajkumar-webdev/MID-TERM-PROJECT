/* Customer Dashboard */
(function () {
  const { esc } = App;

  App.page('customer-dashboard', () => {
    App.dashboard({
      roles: ['customer'], title: 'Overview', home: 'overview',
      items: [
        { id: 'overview', label: 'Overview', icon: 'grid', render: overview },
        { id: 'find-services', label: 'Local Services', icon: 'home', href: 'pages/services.html' },
        { id: 'find-skills', label: 'Digital Skills', icon: 'layers', href: 'pages/skills.html' },
        { id: 'bookings', label: 'My Bookings', icon: 'calendar', render: (h) => App.bookingsTable(h, { role: 'customer', type: 'local', emptyTitle: 'No bookings yet', emptyText: 'Book a local service professional to get started.', emptyAction: `<a class="btn btn-primary" href="${App.url('pages/services.html')}">Browse local services</a>` }) },
        { id: 'orders', label: 'My Orders', icon: 'briefcase', render: (h) => App.bookingsTable(h, { role: 'customer', type: 'digital', emptyTitle: 'No orders yet', emptyText: 'Hire a digital expert for your next project.', emptyAction: `<a class="btn btn-primary" href="${App.url('pages/skills.html')}">Explore digital skills</a>` }) },
        { id: 'wishlist', label: 'Wishlist', icon: 'heart', render: wishlist },
        { id: 'messages', label: 'Messages', icon: 'message', render: App.renderMessages },
        { id: 'notifications', label: 'Notifications', icon: 'bell', render: App.renderNotifications },
        { id: 'reviews', label: 'Reviews', icon: 'star', render: reviews },
        { id: 'profile', label: 'My Profile', icon: 'user', render: (h) => App.renderProfile(h) },
        { id: 'settings', label: 'Settings', icon: 'settings', render: App.renderSettings },
        { id: 'logout', label: 'Logout', icon: 'logout', render: () => {} },
      ],
    });
  });

  const go = (h) => `href="#${h}"`;
  async function overview(host) {
    const [s, all, notifs, wish] = await Promise.all([API.stats.customer(), API.bookings.list(), API.notifications.list(), API.wishlist.list()]);
    const upcoming = all.filter((b) => ['pending', 'confirmed'].includes(b.status) && b.date >= App.todayStr()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    host.innerHTML = `<section class="welcome"><div><h2>Hello, ${esc(App.user.name.split(' ')[0])} 👋</h2><p>Here is what is happening with your bookings and orders.</p></div></section>
      <div class="stat-grid">${App.statCard('Total bookings', s.total, 'calendar')}${App.statCard('Active bookings', s.active, 'clock', { tone: 'warn' })}${App.statCard('Completed', s.completed, 'checkCircle', { tone: 'ok' })}${App.statCard('Favourites', s.favourites, 'heart', { tone: 'pink' })}${App.statCard('Average rating given', s.avgRating ? s.avgRating + ' ★' : '—', 'star', { sub: `${s.reviewsGiven} review${s.reviewsGiven === 1 ? '' : 's'}` })}${App.statCard('Total spending', App.money(s.spending), 'wallet', { sub: 'Completed only' })}</div>
      <div class="two-col wide-left"><section class="card"><div class="card-head"><h3>Upcoming bookings & orders</h3><a class="link" ${'href="#bookings"'}>View all</a></div>
        ${upcoming.length ? `<ul class="mini-list">${upcoming.map((b) => `<li><span class="ml-ic ${b.type}">${icon(b.type === 'digital' ? 'layers' : 'home')}</span><div><b>${esc(b.listingTitle)}</b><small>${esc(b.providerName)} · ${App.fmtDate(b.date)}${b.time && b.time !== '—' ? ' · ' + App.fmtTime12(b.time) : ''}</small></div>${App.statusBadge(b.status)}<a class="btn btn-ghost btn-sm" href="${App.url('pages/booking.html?id=' + b.id)}">Details</a></li>`).join('')}</ul>` : App.empty({ icon: 'calendar', title: 'Nothing upcoming', text: 'Your next confirmed bookings will show up here.' })}</section>
        <section class="card"><div class="card-head"><h3>Quick actions</h3></div><div class="quick-grid"><a href="${App.url('pages/services.html')}">${icon('home')}<span>Local services</span></a><a href="${App.url('pages/skills.html')}">${icon('layers')}<span>Digital skills</span></a><a href="${App.url('pages/compare.html')}">${icon('columns')}<span>Compare</span></a><a ${go('messages')}>${icon('message')}<span>Messages</span></a><a ${go('wishlist')}>${icon('heart')}<span>Wishlist</span></a><a href="${App.url('pages/report.html')}">${icon('flag')}<span>Report</span></a></div></section></div>
      <section class="card"><div class="card-head"><h3>Recent activity</h3><a class="link" ${go('notifications')}>All notifications</a></div>${notifs.length ? App.activityList(notifs.slice(0, 5)) : App.empty({ icon: 'bell', title: 'No activity yet' })}</section>`;
  }

  async function wishlist(host) {
    async function load() {
      const items = await API.wishlist.list();
      if (!items.length) { host.innerHTML = App.empty({ icon: 'heart', title: 'Your wishlist is empty', text: 'Tap the heart on any service, skill or provider to save it here.', action: `<a class="btn btn-primary" href="${App.url('pages/services.html')}">Start exploring</a>` }); return; }
      const listings = items.filter((i) => i.kind === 'listing').map((i) => i.data), provs = items.filter((i) => i.kind === 'provider').map((i) => i.data);
      host.innerHTML = `${listings.length ? `<h3 class="sec-h">Saved services & skills <span class="count">${listings.length}</span></h3><div class="grid cards">${listings.map(App.listingCard).join('')}</div>` : ''}${provs.length ? `<h3 class="sec-h">Saved providers <span class="count">${provs.length}</span></h3><div class="grid providers">${provs.map(App.providerCard).join('')}</div>` : ''}`;
      App.revealAll();
    }
    App.onWishlistChange = () => setTimeout(load, 250);
    await load();
  }

  async function reviews(host) {
    const [mine, pending] = await Promise.all([API.reviews.list({ customerId: App.user.id, page: 1, perPage: 50 }), API.reviews.pendingForMe()]);
    const pend = await Promise.all(pending.map(async (b) => b));
    host.innerHTML = `${pend.length ? `<section class="card"><div class="card-head"><h3>Waiting for your review <span class="count">${pend.length}</span></h3></div><ul class="mini-list">${pend.map((b) => `<li><span class="ml-ic ${b.type}">${icon('star')}</span><div><b>${esc(b.listingTitle)}</b><small>Completed ${App.fmtDate(b.updatedAt)}</small></div><button class="btn btn-primary btn-sm" data-rv="${b.id}" data-t="${esc(b.listingTitle)}">Write review</button></li>`).join('')}</ul></section>` : ''}
      <section class="card"><div class="card-head"><h3>My reviews <span class="count">${mine.total}</span></h3></div>${mine.items.length ? `<div id="my-rv"></div><div id="my-rv-pager"></div>` : App.empty({ icon: 'star', title: 'No reviews yet', text: 'After a booking is completed you can rate the provider here.' })}</section>`;
    host.querySelectorAll('[data-rv]').forEach((b) => b.onclick = () => App.reviewModal(b.dataset.rv, b.dataset.t, () => App.dashRoute()));
    if (mine.items.length) {
      let page = 1; const box = host.querySelector('#my-rv');
      const draw = () => { const sl = Pagination.slice(mine.items, page, 15); box.innerHTML = sl.items.map((r) => `<article class="rv-item"><div class="rv-top"><div><b>${esc(r.listingTitle)}</b><small>${esc(r.providerName)} · ${App.fmtDate(r.createdAt)}</small></div>${App.stars(r.rating)}</div><p>${esc(r.comment || 'No written comment.')}</p></article>`).join(''); Pagination.render(host.querySelector('#my-rv-pager'), { total: mine.items.length, page: sl.page, perPage: 15, label: 'reviews', onChange: (p) => { page = p; draw(); } }); };
      draw();
    }
  }
})();
