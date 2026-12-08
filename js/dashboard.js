/* Shared dashboard shell + components used by the Customer, Provider and Admin dashboards:
   sidebar/hash routing, bookings table, messages (chat), notifications, profile, settings. */
(function () {
  const { esc } = App;

  /* ------------------------------------------------------------- shell */
  /** items: [{ id, label, icon, render(host, arg), badge?() }] */
  App.dashboard = ({ roles, title, items, home }) => {
    const user = App.requireAuth(roles);
    if (!user) return;
    const root = document.getElementById('dash-root');
    root.innerHTML = `<div class="dash">
      <aside class="sidebar" id="sidebar"><div class="sb-head">${App.brand()}<button class="icon-btn only-mobile sb-collapse-m" id="sb-collapse-m" type="button" aria-label="Shrink or expand menu" aria-expanded="true" title="Shrink / expand menu">${icon('chevronLeft')}</button><button class="icon-btn only-mobile" id="sb-close" aria-label="Close menu">${icon('x')}</button></div>
        <div class="sb-user">${App.avatar(user, 44)}<div><b>${esc(user.name)}</b><small>${App.cap(user.role)}</small></div></div>
        <nav class="sb-nav">${items.map((it) => `<a href="${it.href ? App.url(it.href) : '#' + it.id}" data-id="${it.id}" class="${it.id === 'logout' ? 'danger' : ''}">${icon(it.icon)}<span>${it.label}</span><em class="sb-badge" data-badge="${it.id}" hidden></em></a>`).join('')}${user.role === 'admin' ? '' : user.role === 'provider' && user.canSwitch ? `<a class="sb-switch" href="${App.url('dashboards/customer-dashboard.html')}">${icon('user')}<span>Switch to Customer</span></a>` : user.canSwitch ? `<a class="sb-switch" href="${App.url('dashboards/provider-dashboard.html')}">${icon('briefcase')}<span>Switch to Provider</span></a>` : user.role === 'customer' && !user.hasProvider ? `<a class="sb-switch" href="${App.url('pages/provider-register.html')}">${icon('briefcase')}<span>Become a Provider</span></a>` : ''}</nav>
        <a class="sb-site"  href="${App.url('index.html')}">${icon('arrowLeft')}<span>Back to website</span></a></aside>
      <div class="sb-scrim" id="sb-scrim"></div>
      <div class="dash-main"><header class="dash-top"><button class="icon-btn only-mobile" id="sb-open" aria-label="Open menu">${icon('menu')}</button><button class="icon-btn sb-collapse" id="sb-collapse" type="button" aria-label="Collapse or expand sidebar" aria-expanded="true" title="Collapse / expand sidebar">${icon('menu')}</button><h1 id="dash-title">${title}</h1>
        <div class="dt-actions"><a class="icon-btn" href="#notifications" aria-label="Notifications" title="Notifications">${icon('bell')}<span class="dot-count" id="top-notif" hidden></span></a></div></header>
        <main class="dash-content" id="dash-content" tabindex="-1"></main></div></div>`;
    const content = document.getElementById('dash-content');
    const open = (v) => document.getElementById('sidebar').classList.toggle('open', v) || document.getElementById('sb-scrim').classList.toggle('show', v);
    document.getElementById('sb-open').onclick = () => open(true);
    document.getElementById('sb-close').onclick = () => open(false);
    document.getElementById('sb-scrim').onclick = () => open(false);
    // desktop: collapse sidebar to icons only / expand again (remembered)
    const dashEl = root.querySelector('.dash'), collapseBtn = document.getElementById('sb-collapse');
    const setCollapsed = (c, save) => {
      dashEl.classList.toggle('is-collapsed', c);
      collapseBtn.setAttribute('aria-expanded', String(!c));
      if (save) { try { localStorage.setItem('sh_sb_collapsed', c ? '1' : '0'); } catch (e) { /* ignore */ } }
      setTimeout(() => window.dispatchEvent(new Event('resize')), 520);
    };
    try { if (localStorage.getItem('sh_sb_collapsed') === '1') dashEl.classList.add('is-collapsed'); } catch (e) { /* ignore */ }
    collapseBtn.setAttribute('aria-expanded', String(!dashEl.classList.contains('is-collapsed')));
    collapseBtn.onclick = () => setCollapsed(!dashEl.classList.contains('is-collapsed'), true);
    // phone/tablet drawer: same idea, shrink to an icon rail and back
    const mBtn = document.getElementById('sb-collapse-m');
    const setM = (c, save) => {
      dashEl.classList.toggle('m-collapsed', c);
      mBtn.setAttribute('aria-expanded', String(!c));
      if (save) { try { localStorage.setItem('sh_sb_collapsed_m', c ? '1' : '0'); } catch (e) { /* ignore */ } }
    };
    try { if (localStorage.getItem('sh_sb_collapsed_m') === '1') setM(true, false); } catch (e) { /* ignore */ }
    mBtn.onclick = () => setM(!dashEl.classList.contains('m-collapsed'), true);

    const refreshBadges = () => {
      const unread = API.unreadCount(user.id);
      const top = document.getElementById('top-notif'); top.hidden = !unread; top.textContent = unread > 9 ? '9+' : unread;
      items.forEach((it) => {
        const el = document.querySelector(`[data-badge="${it.id}"]`); if (!el) return;
        let n = it.badge ? it.badge() : it.id === 'notifications' ? unread : it.id === 'messages' ? API.unreadMessages(user.id) : 0;
        el.hidden = !n; el.textContent = n;
      });
    };
    App.refreshBadges = refreshBadges;

    let renderToken = 0;
    async function route() {
      const [id, ...rest] = (location.hash.slice(1) || home).split('/');
      if (id === 'logout') { const ok = await App.confirm({ title: 'Log out?', message: 'You will need to log in again to access your dashboard.', confirmText: 'Log out' }); if (ok) App.logout(); else location.hash = '#' + home; return; }
      const it = items.find((x) => x.id === id) || items.find((x) => x.id === home);
      document.querySelectorAll('.sb-nav a').forEach((a) => a.classList.toggle('active', a.dataset.id === it.id));
      document.getElementById('dash-title').textContent = it.label;
      document.title = `${it.label} — ServiceHub`;
      open(false);
      const my = ++renderToken;
      if (content.firstElementChild && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        content.classList.add('is-out'); await new Promise((r) => setTimeout(r, 230));
        if (my !== renderToken) return;
        content.classList.remove('is-out');
      }
      content.innerHTML = `<div class="dash-loading">${Preloader.spinner('Loading ' + it.label.toLowerCase() + '…')}</div>`;
      try { await it.render(content, rest.join('/'), () => my === renderToken); }
      catch (err) { console.error(err); if (my === renderToken) { content.innerHTML = App.errorState(err.message, 'dash-retry'); document.getElementById('dash-retry').onclick = route; } }
      refreshBadges(); App.revealAll(); window.scrollTo({ top: 0 });
    }
    window.addEventListener('hashchange', route);
    App.dashRoute = route;
    refreshBadges(); route();
  };

  /* ---------------------------------------------------- bookings table */
  /** opts: { role, types: ['local'|'digital'|undefined], title, emptyText } */
  App.bookingsTable = async (host, opts) => {
    const { role } = opts;
    const state = { status: '', q: '', page: 1, type: opts.type || '' };
    const isDigitalOnly = opts.type === 'digital';
    host.innerHTML = `${opts.intro || ''}<div class="toolbar"><div class="search-box">${icon('search')}<input class="input" type="search" id="bt-q" placeholder="Search by title, ID or name…" aria-label="Search"></div>
      ${opts.showType ? `<select class="select" id="bt-type" aria-label="Type"><option value="">All types</option><option value="local">Local bookings</option><option value="digital">Digital orders</option></select>` : ''}
      <select class="select" id="bt-status" aria-label="Status"><option value="">All statuses</option>${['pending', 'confirmed', 'in-progress', 'completed', 'cancelled'].map((s) => `<option value="${s}">${App.cap(s.replace('-', ' '))}</option>`).join('')}</select></div>
      <div class="status-pills" id="bt-pills"></div><div id="bt-list"></div><div id="bt-pager"></div>`;
    const list = host.querySelector('#bt-list');
    const pills = host.querySelector('#bt-pills');
    async function load() {
      list.innerHTML = App.skeletons(5, 'row');
      try {
        const res = await API.bookings.list({ ...state, perPage: 15, page: state.page });
        // status counts for pills
        const all = await API.bookings.list({ type: state.type || undefined });
        const counts = { '': all.length }; all.forEach((b) => (counts[b.status] = (counts[b.status] || 0) + 1));
        pills.innerHTML = [['', 'All'], ['pending', 'Pending'], ['confirmed', 'Confirmed'], ['in-progress', 'In progress'], ['completed', 'Completed'], ['cancelled', 'Cancelled']].map(([v, l]) => `<button class="pill ${state.status === v ? 'active' : ''}" data-s="${v}">${l} <b>${counts[v] || 0}</b></button>`).join('');
        pills.querySelectorAll('.pill').forEach((p) => p.onclick = () => { state.status = p.dataset.s; state.page = 1; host.querySelector('#bt-status').value = state.status; load(); });
        if (!res.total) { list.innerHTML = App.empty({ icon: 'calendar', title: opts.emptyTitle || 'Nothing here yet', text: state.q || state.status ? 'No results match your filters.' : opts.emptyText || '', action: opts.emptyAction || '' }); host.querySelector('#bt-pager').innerHTML = ''; return; }
        list.innerHTML = `<div class="table-wrap"><table class="table responsive"><thead><tr><th>ID</th><th>${isDigitalOnly ? 'Skill' : opts.type === 'local' ? 'Service' : 'Service / Skill'}</th><th>${role === 'customer' ? 'Provider' : role === 'admin' ? 'Customer → Provider' : 'Customer'}</th><th>Date</th><th>Price</th><th>Status</th><th class="right">Actions</th></tr></thead><tbody>
          ${res.items.map((b) => `<tr><td data-l="ID" class="mono">#${esc(b.id.replace('bkg_', '').toUpperCase().slice(0, 8))}</td>
            <td data-l="${isDigitalOnly ? 'Skill' : 'Service'}"><div class="cell-media">${App.mini(b.listingImage, b.listingCat, b.listingId)}<div><b class="trunc">${esc(b.listingTitle)}</b><small class="muted">${b.type === 'digital' ? `Digital · ${App.cap(b.package || '')}` : 'Local service'}</small></div></div></td>
            <td data-l="${role === 'customer' ? 'Provider' : 'Customer'}">${role === 'admin' ? `${esc(b.customerName)} <small class="muted">→ ${esc(b.providerName)}</small>` : esc(role === 'customer' ? b.providerName : b.customerName)}</td>
            <td data-l="Date">${App.fmtDate(b.date)}${b.type === 'local' && b.time ? `<small class="muted">${App.fmtTime12(b.time)}</small>` : b.dueDate ? `<small class="muted">Due ${App.fmtDate(b.dueDate)}</small>` : ''}</td>
            <td data-l="Price"><b>${App.money(b.price)}</b></td><td data-l="Status">${App.statusBadge(b.status)}${role === 'admin' && b.updatedAt ? `<small class="muted">since ${App.fmtDate(b.updatedAt)}</small>` : ''}</td>
            <td class="right actions"><a class="btn btn-outline btn-sm" href="${App.url('pages/booking.html?id=' + b.id)}">Details</a>${rowActions(b)}</td></tr>`).join('')}</tbody></table></div>`;
        Pagination.render(host.querySelector('#bt-pager'), { total: res.total, page: res.page, perPage: 15, label: isDigitalOnly ? 'orders' : 'bookings', onChange: (p) => { state.page = p; load(); } });
        list.querySelectorAll('[data-act]').forEach((btn) => btn.onclick = async () => {
          const st = btn.dataset.act;
          let reason = '';
          if (st === 'cancelled') { reason = await App.cancelReason({ noun: btn.dataset.type === 'digital' ? 'order' : 'booking' }); if (reason === null) return; }
          App.busy(btn, async () => { try { await API.bookings.updateStatus(btn.dataset.id, st, reason); App.toast('Status updated.', 'success'); App.refreshBadges && App.refreshBadges(); if (opts.onChange) opts.onChange(); load(); } catch (err) { App.error(err); } });
        });
        list.querySelectorAll('[data-review]').forEach((btn) => btn.onclick = () => App.reviewModal(btn.dataset.review, btn.dataset.title, () => load()));
      } catch (err) { list.innerHTML = App.errorState(err.message, 'bt-retry'); document.getElementById('bt-retry').onclick = load; }
    }
    const rowActions = (b) => {
      const a = (st, label, cls) => `<button class="btn ${cls} btn-sm" data-act="${st}" data-id="${b.id}" data-type="${b.type}">${label}</button>`;
      if (role === 'customer') return (['pending', 'confirmed'].includes(b.status) ? a('cancelled', 'Cancel', 'btn-ghost danger-text') : '') + (b.status === 'completed' && !opts.reviewedIds?.has(b.id) ? `<button class="btn btn-primary btn-sm" data-review="${b.id}" data-title="${esc(b.listingTitle)}">Review</button>` : '');
      if (role === 'provider') return b.status === 'pending' ? a('confirmed', 'Accept', 'btn-primary') + a('cancelled', 'Decline', 'btn-ghost danger-text') : b.status === 'confirmed' ? a('in-progress', 'Start', 'btn-primary') : b.status === 'in-progress' ? a('completed', 'Complete', 'btn-primary') : '';
      return '';
    };
    if (role === 'customer') { try { const mine = await API.reviews.list({ customerId: App.user.id }); opts.reviewedIds = new Set(mine.items.map((r) => r.bookingId).filter(Boolean)); } catch { opts.reviewedIds = new Set(); } }
    host.querySelector('#bt-q').addEventListener('input', App.debounce((e) => { state.q = e.target.value.trim(); state.page = 1; load(); }, 300));
    host.querySelector('#bt-status').onchange = (e) => { state.status = e.target.value; state.page = 1; load(); };
    const t = host.querySelector('#bt-type'); if (t) t.onchange = (e) => { state.type = e.target.value; state.page = 1; load(); };
    load();
  };

  /* ------------------------------------------------------------ messages */
  App.renderMessages = async (host, arg) => {
    const me = App.user;
    let activeId = arg || '';
    host.innerHTML = `<div class="chat ${activeId ? 'show-thread' : ''}" id="chat"><aside class="chat-list" id="chat-list">${Preloader.spinner()}</aside><section class="chat-thread" id="chat-thread"></section></div>`;
    const chat = host.querySelector('#chat'), listEl = host.querySelector('#chat-list'), thread = host.querySelector('#chat-thread');
    let convos = [];
    async function loadList() {
      convos = await API.messages.conversations();
      listEl.innerHTML = `<div class="cl-head"><h3>Conversations</h3></div>` + (convos.length ? convos.map((c) => `<button class="cl-item ${c.id === activeId ? 'active' : ''}" data-id="${c.id}">${App.avatar(c.other, 42)}<div><b>${esc(c.other.name)}</b><span>${c.last ? (c.last.mine ? 'You: ' : '') + esc(c.last.text.slice(0, 40)) : 'No messages yet'}</span></div><small>${c.last ? App.timeAgo(c.last.at) : ''}</small>${c.unread ? `<em>${c.unread}</em>` : ''}</button>`).join('')
        : `<div class="pad">${App.empty({ icon: 'message', title: 'No conversations', text: me.role === 'customer' ? 'Open a provider profile and press “Chat” to start.' : 'Customers will appear here when they message you.' })}</div>`);
      listEl.querySelectorAll('.cl-item').forEach((b) => b.onclick = () => { location.hash = `#messages/${b.dataset.id}`; });
    }
    async function loadThread() {
      if (!activeId) { chat.classList.remove('show-thread'); thread.innerHTML = `<div class="chat-empty">${icon('message')}<h3>Select a conversation</h3><p class="muted">Your messages will appear here.</p></div>`; return; }
      chat.classList.add('show-thread');
      thread.innerHTML = Preloader.spinner();
      try {
        const t = await API.messages.thread(activeId);
        App.refreshBadges && App.refreshBadges();
        const draw = (msgs) => `<div class="msg-list" id="msg-list">${msgs.length ? msgs.map((m) => `<div class="msg ${m.from === me.id ? 'mine' : ''}"><p>${esc(m.text)}</p><small>${App.fmtTime(m.at)}</small></div>`).join('') : '<p class="muted center pad">Say hello 👋</p>'}</div>`;
        thread.innerHTML = `<header class="th-head"><button class="icon-btn only-mobile" id="th-back" aria-label="Back">${icon('arrowLeft')}</button>${App.avatar(t.other, 40)}<div><b>${esc(t.other.name)}</b><small class="muted">${App.cap(t.other.role)}</small></div>${t.other.role === 'provider' ? `<a class="btn btn-ghost btn-sm" href="${App.profileUrl(t.other.id)}">View profile</a>` : ''}</header>${draw(t.messages)}
          <form class="msg-form" id="msg-form"><input class="input" name="text" placeholder="Type a message…" autocomplete="off" maxlength="1000" aria-label="Message"><button class="btn btn-primary" type="submit" aria-label="Send">${icon('send')}</button></form>`;
        const ml = thread.querySelector('#msg-list'); ml.scrollTop = ml.scrollHeight;
        thread.querySelector('#th-back').onclick = () => { location.hash = '#messages'; };
        const form = thread.querySelector('#msg-form');
        form.onsubmit = async (e) => {
          e.preventDefault();
          const text = form.elements.text.value.trim(); if (!text) return;
          form.elements.text.value = '';
          try {
            const m = await API.messages.send(activeId, text);
            t.messages.push(m); ml.outerHTML = draw(t.messages); const nl = thread.querySelector('#msg-list'); nl.scrollTop = nl.scrollHeight;
            loadList();
            // simulated reply so the chat feels alive
            const typing = document.createElement('div'); typing.className = 'msg typing'; typing.innerHTML = '<p><i></i><i></i><i></i></p>'; thread.querySelector('#msg-list').appendChild(typing); nl.scrollTop = nl.scrollHeight;
            API.messages.simulateReply(activeId).then((r) => { if (activeId !== t.id) return; typing.remove(); t.messages.push(r); thread.querySelector('#msg-list').outerHTML = draw(t.messages); const l2 = thread.querySelector('#msg-list'); l2.scrollTop = l2.scrollHeight; API.messages.thread(activeId); loadList(); }).catch(() => typing.remove());
          } catch (err) { form.elements.text.value = text; App.error(err); }
        };
        form.elements.text.focus();
      } catch (err) { thread.innerHTML = App.errorState(err.message, 'th-retry'); document.getElementById('th-retry').onclick = loadThread; }
    }
    await loadList(); await loadThread();
  };

  /* ------------------------------------------------------- notifications */
  App.renderNotifications = async (host) => {
    const ICONS = { booking: 'calendar', message: 'message', review: 'star', system: 'info', verification: 'shieldCheck', earning: 'wallet', report: 'flag', order: 'briefcase' };
    let filter = 'all', page = 1;
    async function load() {
      const all = await API.notifications.list();
      const items = filter === 'unread' ? all.filter((n) => !n.read) : all;
      const sl = Pagination.slice(items, page, 15);
      host.innerHTML = `<div class="toolbar"><div class="status-pills"><button class="pill ${filter === 'all' ? 'active' : ''}" data-f="all">All <b>${all.length}</b></button><button class="pill ${filter === 'unread' ? 'active' : ''}" data-f="unread">Unread <b>${all.filter((n) => !n.read).length}</b></button></div><button class="btn btn-outline btn-sm" id="mark-all" ${all.some((n) => !n.read) ? '' : 'disabled'}>${icon('check')}Mark all as read</button></div>
        ${sl.items.length ? `<ul class="notif-list">${sl.items.map((n) => `<li class="notif ${n.read ? '' : 'unread'}"><span class="n-ic">${icon(ICONS[n.type] || 'bell')}</span><div class="n-body"><b>${esc(n.title)}</b><p>${esc(n.message)}</p><small>${App.timeAgo(n.createdAt)}</small></div><div class="n-act">${n.link ? `<a class="btn btn-ghost btn-sm" href="${App.url(n.link)}" data-read="${n.id}">Open</a>` : ''}${n.read ? '' : `<button class="icon-btn" data-mark="${n.id}" title="Mark as read" aria-label="Mark as read">${icon('check')}</button>`}<button class="icon-btn" data-del="${n.id}" title="Delete" aria-label="Delete">${icon('trash')}</button></div></li>`).join('')}</ul>` : App.empty({ icon: 'bell', title: filter === 'unread' ? 'No unread notifications' : 'No notifications yet', text: 'We will let you know when something happens.' })}<div id="n-pager"></div>`;
      Pagination.render(host.querySelector('#n-pager'), { total: items.length, page: sl.page, perPage: 15, label: 'notifications', onChange: (p) => { page = p; load(); } });
      host.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { filter = b.dataset.f; page = 1; load(); });
      host.querySelector('#mark-all').onclick = async () => { await API.notifications.markAll(); App.toast('All marked as read.', 'success', 1800); load(); App.refreshBadges(); };
      host.querySelectorAll('[data-mark]').forEach((b) => b.onclick = async () => { await API.notifications.markRead(b.dataset.mark); load(); App.refreshBadges(); });
      host.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { await API.notifications.remove(b.dataset.del); load(); App.refreshBadges(); });
      host.querySelectorAll('[data-read]').forEach((a) => a.addEventListener('click', () => API.notifications.markRead(a.dataset.read)));
    }
    await load();
  };

  /* ------------------------------------------------------------- profile */
  App.renderProfile = async (host, { extra } = {}) => {
    const u = (await API.users.get(App.user.id));
    host.innerHTML = `<div class="two-col"><section class="card"><h3>Personal information</h3><form id="pf-form" novalidate>
      <div class="avatar-up"><div id="av-prev">${u.avatar ? `<img src="${esc(u.avatar)}" alt="Profile picture">` : App.avatar(u, 84)}</div><div><label class="btn btn-outline btn-sm" for="av-file">${icon('upload')}Change picture</label><input type="file" id="av-file" accept="image/*" hidden>${u.avatar ? '<button type="button" class="link-btn" id="av-rm">Remove</button>' : ''}<small class="hint" id="av-msg">PNG or JPG up to 6 MB.</small></div></div>
      <div class="field"><label for="pf-name">Full name</label><input class="input" id="pf-name" name="name" value="${esc(u.name)}"></div>
      <div class="field-row"><div class="field"><label for="pf-email">Email</label><input class="input" id="pf-email" name="email" type="email" value="${esc(u.email)}"></div><div class="field"><label for="pf-phone">Phone</label><input class="input" id="pf-phone" name="phone" value="${esc(u.phone || '')}"></div></div>
      <div class="field"><label for="pf-city">City</label><input class="input" id="pf-city" name="city" value="${esc(u.city || '')}"></div>
      <div class="form-actions"><span></span><button class="btn btn-primary" type="submit" data-busy="Saving…">Save changes</button></div></form></section>
      <section class="card"><h3>Account</h3><ul class="kv"><li><span>Role</span><b>${App.cap(u.role)}</b></li><li><span>Status</span><b>${App.statusBadge(u.status)}</b></li><li><span>Member since</span><b>${App.fmtDate(u.createdAt)}</b></li></ul>${u.role === 'customer' ? `<a class="btn btn-outline btn-block mt" href="${App.url('pages/report.html')}">${icon('flag')}Report a provider</a>` : ''}</section></div>${extra ? '<div id="profile-extra"></div>' : ''}`;
    let avatar = u.avatar;
    const form = host.querySelector('#pf-form');
    host.querySelector('#av-file').onchange = async (e) => { try { avatar = await App.readImage(e.target.files[0], 256); host.querySelector('#av-prev').innerHTML = `<img src="${avatar}" alt="Preview">`; host.querySelector('#av-msg').textContent = 'Preview updated — press Save.'; } catch (err) { App.toast(err.message, 'error'); } };
    const rm = host.querySelector('#av-rm'); if (rm) rm.onclick = () => { avatar = null; host.querySelector('#av-prev').innerHTML = App.avatar({ ...u, avatar: null }, 84); host.querySelector('#av-msg').textContent = 'Picture will be removed when you Save.'; };
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!App.validate(form, { name: [App.V.minLen(3, 'Please enter your full name.')], email: [App.V.email], phone: [App.V.phone] })) return;
      App.busy(form.querySelector('button[type=submit]'), async () => {
        try { const nu = await API.users.updateProfile({ name: form.elements.name.value.trim(), email: form.elements.email.value.trim(), phone: form.elements.phone.value.trim(), city: form.elements.city.value.trim(), avatar }); App.user = nu; App.toast('Profile updated.', 'success'); document.querySelector('.sb-user').innerHTML = `${App.avatar(nu, 44)}<div><b>${esc(nu.name)}</b><small>${App.cap(nu.role)}</small></div>`; }
        catch (err) { if (/email/i.test(err.message)) App.setFieldError(form.elements.email, err.message); else App.error(err); }
      });
    };
    if (extra) await extra(host.querySelector('#profile-extra'));
  };

  /* ------------------------------------------------------------ settings */
  App.renderSettings = async (host) => {
    const PREF = 'sh_prefs_' + App.user.id;
    const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } })();
    const P = (k, d = true) => (prefs[k] === undefined ? d : prefs[k]);
    host.innerHTML = `<div class="two-col"><section class="card"><h3>${icon('lock')} Change password</h3><form id="pw-form" novalidate>
        <div class="field"><label for="pw-cur">Current password</label><input class="input" id="pw-cur" name="current" type="password" autocomplete="current-password"></div>
        <div class="field"><label for="pw-new">New password</label><input class="input" id="pw-new" name="next" type="password" autocomplete="new-password"><small class="hint">6+ characters, with a letter and a number</small></div>
        <div class="field"><label for="pw-new2">Confirm new password</label><input class="input" id="pw-new2" name="confirm" type="password" autocomplete="new-password"></div>
        <div class="form-actions"><span></span><button class="btn btn-primary" type="submit" data-busy="Updating…">Update password</button></div></form></section>
      <div class="stack"><section class="card"><h3>${icon('bell')} Preferences</h3><div class="switch-list">
        ${[['pEmail', 'Email notifications', 'Booking and order updates'], ['pPush', 'Browser notifications', 'Real-time alerts'], ['pTips', 'Tips & offers', 'Occasional product news']].map(([k, t, d]) => `<label class="switch-row"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" class="switch" data-pref="${k}" ${P(k, k !== 'pTips') ? 'checked' : ''}></label>`).join('')}</div></section></div></div>`;
    host.querySelectorAll('[data-pref]').forEach((c) => c.onchange = () => { prefs[c.dataset.pref] = c.checked; localStorage.setItem(PREF, JSON.stringify(prefs)); App.toast('Preference saved.', 'success', 1500); });
    const f = host.querySelector('#pw-form');
    f.onsubmit = (e) => {
      e.preventDefault();
      if (!App.validate(f, { current: [App.V.required('Enter your current password.')], next: [App.V.password, (v, fm) => (v === fm.elements.current.value ? 'New password must be different.' : '')], confirm: [App.V.match('next', 'Passwords do not match.')] })) return;
      App.busy(f.querySelector('button[type=submit]'), async () => { try { await API.auth.changePassword(f.elements.current.value, f.elements.next.value); f.reset(); App.toast('Password updated.', 'success'); } catch (err) { App.setFieldError(f.elements.current, err.message); } });
    };
  };

  App.statCard = (label, value, ic, { sub = '', tone = '' } = {}) => `<div class="stat-card ${tone}"><span class="sc-ic">${icon(ic)}</span><div><small>${label}</small><b>${value}</b>${sub ? `<em>${sub}</em>` : ''}</div></div>`;
  App.activityList = (items) => `<ul class="activity">${items.map((n) => `<li><span class="a-dot"></span><div><b>${esc(n.title)}</b><p>${esc(n.message)}</p></div><small>${App.timeAgo(n.createdAt)}</small></li>`).join('')}</ul>`;
})();
