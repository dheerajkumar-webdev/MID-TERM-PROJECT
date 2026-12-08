/* Booking flow: booking / order modal + Booking Details page. */
(function () {
  const { esc } = App;
  const SLOTS = ['09:00', '10:30', '12:00', '14:00', '16:00', '18:00', '20:00'];

  /** Opens the booking (local) or order (digital) dialog for a listing. */
  App.openBooking = (l, pkgKey = 'standard') => {
    if (!App.user) {
      App.toast('Please log in as a customer to continue.', 'info');
      setTimeout(() => (location.href = App.url('pages/login.html?next=' + encodeURIComponent(App.here()))), 900);
      return;
    }
    if (App.user.role !== 'customer') return App.toast('Only customer accounts can book services or hire experts.', 'info');
    const isDigital = l.type === 'digital';
    const me = App.user;
    let pkg = pkgKey;
    const priceNow = () => (isDigital ? l.packages[pkg].price : l.price);
    const body = isDigital ? `<form id="bk-form" novalidate>
        <div class="pkg-pick">${['basic', 'standard', 'premium'].map((k) => `<label class="pkg-opt"><input type="radio" name="package" value="${k}" ${k === pkg ? 'checked' : ''}><span><b>${l.packages[k].name}</b><em>${App.money(l.packages[k].price)}</em><small>${l.packages[k].delivery} days · ${esc(l.packages[k].revisions)} rev.</small></span></label>`).join('')}</div>
        <div class="field"><label for="bk-req">Project requirements <span class="req">*</span></label><textarea class="input" id="bk-req" name="requirements" rows="5" maxlength="800" placeholder="Describe what you need, style references, deadlines, etc."></textarea></div>
        <div class="summary-box"><div class="sm-item">${App.mini(l.images && l.images[0], l.categoryId, l.id)}<span>Skill</span><b>${esc(l.title)}</b></div><div><span>Selected package</span><b id="sm-pkg"></b></div><div><span>Delivery time</span><b id="sm-del"></b></div><div class="total"><span>Total</span><b id="sm-total"></b></div></div></form>`
      : `<form id="bk-form" novalidate>
        <div class="field-row"><div class="field"><label for="bk-date">Preferred date <span class="req">*</span></label><input class="input" type="date" id="bk-date" name="date" min="${App.todayStr()}"></div>
        <div class="field"><label for="bk-time">Preferred time <span class="req">*</span></label><select class="select" id="bk-time" name="time"><option value="">Select a time</option>${SLOTS.map((s) => `<option value="${s}">${App.fmtTime12(s)}</option>`).join('')}</select></div></div>
        <div class="field"><label for="bk-addr">Service address <span class="req">*</span></label><textarea class="input" id="bk-addr" name="address" rows="2" maxlength="200" placeholder="House no., street, area">${''}</textarea><small class="hint">Service city: ${esc(l.city)}</small></div>
        <div class="field"><label for="bk-notes">Notes for the provider <small class="muted">(optional)</small></label><textarea class="input" id="bk-notes" name="notes" rows="3" maxlength="300" placeholder="Describe the issue or any access instructions"></textarea></div>
        <div class="summary-box"><div class="sm-item">${App.mini(l.images && l.images[0], l.categoryId, l.id)}<span>Service</span><b>${esc(l.title)}</b></div><div class="total"><span>Estimated charge</span><b>${App.money(l.price)}</b></div></div></form>`;
    const m = App.modal({ title: isDigital ? `Order: ${esc(l.title)}` : `Book: ${esc(l.title)}`, body, size: 'md',
      footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="bk-submit" data-busy="${isDigital ? 'Placing order…' : 'Sending request…'}">${isDigital ? 'Place order' : 'Confirm booking request'}</button>` });
    const form = m.el.querySelector('#bk-form');
    const refresh = () => {
      if (!isDigital) return;
      const k = l.packages[pkg];
      m.el.querySelector('#sm-pkg').textContent = `${k.name} — ${App.money(k.price)}`;
      m.el.querySelector('#sm-del').textContent = `${k.delivery} days`;
      m.el.querySelector('#sm-total').textContent = App.money(k.price);
    };
    if (isDigital) form.querySelectorAll('[name=package]').forEach((r) => r.onchange = () => { pkg = r.value; refresh(); });
    refresh();
    m.el.querySelector('#bk-submit').onclick = (e) => {
      const rules = isDigital ? { requirements: [App.V.minLen(15, 'Please describe your requirements (at least 15 characters).')] }
        : { date: [App.V.futureDate()], time: [App.V.required('Please choose a time slot.')], address: [App.V.minLen(8, 'Please enter your full address.')] };
      if (!App.validate(form, rules)) return;
      App.busy(e.currentTarget, async () => {
        try {
          const f = Object.fromEntries(new FormData(form));
          const b = await API.bookings.create({ type: l.type, listingId: l.id, ...f, package: isDigital ? pkg : undefined });
          m.close();
          const done = App.modal({ title: '', size: 'sm', dismissible: true, body: `<div class="success-box"><div class="ok-ring">${icon('check')}</div><h3>${isDigital ? 'Order placed!' : 'Booking request sent!'}</h3>
            <p class="muted">${esc(l.title)} · ${App.money(b.price)}<br>Status: <b>Pending</b> — the provider will confirm shortly.</p>
            <a class="btn btn-primary btn-block" href="${App.url('pages/booking.html?id=' + b.id)}">View ${isDigital ? 'order' : 'booking'} details</a>
            <a class="btn btn-ghost btn-block" href="${App.url('dashboards/customer-dashboard.html#' + (isDigital ? 'orders' : 'bookings'))}">Go to my ${isDigital ? 'orders' : 'bookings'}</a></div>` });
        } catch (err) { App.error(err); }
      });
    };
  };

  /* -------------------------------------------------------- Booking details */
  App.page('booking', async () => {
    const user = App.requireAuth();
    if (!user) return;
    const host = document.getElementById('detail');
    const { id } = App.params();
    if (!id) { host.innerHTML = App.empty({ icon: 'calendar', title: 'No booking selected', action: `<a class="btn btn-primary" href="${App.dashboardUrl(user)}">Go to dashboard</a>` }); return; }
    host.innerHTML = App.skeletons(1);
    async function load() {
      try {
        const b = await API.bookings.get(id);
        const isDigital = b.type === 'digital';
        const p = b.provider;
        const role = b.customerId === user.id ? 'customer' : b.providerId === user.id ? 'provider' : user.role;
        document.title = `${isDigital ? 'Order' : 'Booking'} ${b.id} — ServiceHub`;
        const steps = ['pending', 'confirmed', 'in-progress', 'completed'];
        const hist = {}; (b.history || []).forEach((h) => (hist[h.status] = h.at));
        const cancelled = b.status === 'cancelled';
        const stepIdx = steps.indexOf(b.status);
        const tl = cancelled
          ? `<ol class="timeline"><li class="done"><i>${icon('check')}</i><div><b>Requested</b><small>${App.fmtDateTime(hist.pending)}</small></div></li><li class="bad"><i>${icon('x')}</i><div><b>Cancelled</b><small>${App.fmtDateTime(hist.cancelled || b.updatedAt)}</small></div></li></ol>`
          : `<ol class="timeline">${steps.map((s, i) => `<li class="${i < stepIdx ? 'done' : i === stepIdx ? 'current' : ''}"><i>${i <= stepIdx ? icon('check') : ''}</i><div><b>${({ pending: 'Requested', confirmed: 'Confirmed', 'in-progress': 'In progress', completed: 'Completed' })[s]}</b><small>${hist[s] ? App.fmtDateTime(hist[s]) : 'Waiting'}</small></div></li>`).join('')}</ol>`;
        const actions = [];
        if (role === 'customer' && ['pending', 'confirmed'].includes(b.status)) actions.push(`<button class="btn btn-danger btn-block" data-act="cancelled" data-confirm="Cancel this ${isDigital ? 'order' : 'booking'}? The provider will be notified.">${icon('x')}Cancel ${isDigital ? 'order' : 'booking'}</button>`);
        if (role === 'provider') {
          if (b.status === 'pending') actions.push(`<button class="btn btn-primary btn-block" data-act="confirmed">${icon('check')}Accept request</button>`);
          if (b.status === 'confirmed') actions.push(`<button class="btn btn-primary btn-block" data-act="in-progress">${icon('play')}Start work</button>`);
          if (b.status === 'in-progress') actions.push(`<button class="btn btn-primary btn-block" data-act="completed">${icon('checkCircle')}Mark as completed</button>`);
          if (['pending', 'confirmed'].includes(b.status)) actions.push(`<button class="btn btn-danger btn-block" data-act="cancelled" data-confirm="Decline / cancel this ${isDigital ? 'order' : 'booking'}?">${icon('x')}Decline / cancel</button>`);
        }
        if (role === 'customer' && b.status === 'completed' && !b.review) actions.push(`<button class="btn btn-primary btn-block" id="leave-review">${icon('star')}Leave a review</button>`);
        const pk = isDigital && b.listing ? b.listing.packages[b.package] : null;
        host.innerHTML = `<nav class="crumbs"><a href="${App.dashboardUrl(user)}">Dashboard</a> / <span>${isDigital ? 'Order' : 'Booking'} details</span></nav>
          <div class="page-title-row"><div><h1>${isDigital ? 'Order' : 'Booking'} <span class="mono">#${esc(b.id.replace('bkg_', '').toUpperCase())}</span></h1><p class="muted">Placed on ${App.fmtDateTime(b.createdAt)}</p></div>${App.statusBadge(b.status)}</div>
          <div class="detail-grid"><div class="detail-main">
            <section class="card"><h2>Progress</h2>${tl}${cancelled ? `<div class="cancel-note"><b>Cancellation reason</b><p>${esc([...(b.history || [])].reverse().find((h) => h.status === 'cancelled')?.reason || 'Not provided')}</p></div>` : ''}</section>
            <section class="card"><h2>${isDigital ? 'Order' : 'Service'} information</h2>${b.listing && b.listing.images && b.listing.images[0] ? `<div class="bk-photo">${App.thumb(b.listing)}</div>` : ''}<div class="facts">
              <div class="fact">${icon(b.listing ? b.listing.category.icon : 'briefcase')}<div><small>${isDigital ? 'Skill' : 'Service'}</small><b>${b.listing ? `<a href="${App.detailsUrl(b.listing)}">${esc(b.listingTitle)}</a>` : esc(b.listingTitle)}</b></div></div>
              <div class="fact">${icon('calendar')}<div><small>${isDigital ? 'Order date' : 'Booking date'}</small><b>${App.fmtDate(b.date)}</b></div></div>
              ${isDigital ? `<div class="fact">${icon('package')}<div><small>Package</small><b>${esc(App.cap(b.package))}${pk ? ` · ${pk.delivery} days` : ''}</b></div></div><div class="fact">${icon('clock')}<div><small>Delivery due</small><b>${App.fmtDate(b.dueDate)}</b></div></div>`
                : `<div class="fact">${icon('clock')}<div><small>Booking time</small><b>${App.fmtTime12(b.time)}</b></div></div><div class="fact wide">${icon('pin')}<div><small>Location</small><b>${esc(b.address || '—')}${b.city && !String(b.address || '').includes(b.city) ? `, ${esc(b.city)}` : ''}</b></div></div>`}
              <div class="fact">${icon('wallet')}<div><small>Price</small><b>${App.money(b.price)}</b></div></div>
              <div class="fact">${icon('info')}<div><small>Status</small><b>${App.statusBadge(b.status)}</b></div></div></div>
              ${isDigital && b.requirements ? `<h4 class="mt">Requirements</h4><p class="prose">${esc(b.requirements)}</p>` : ''}${!isDigital && b.notes ? `<h4 class="mt">Notes</h4><p class="prose">${esc(b.notes)}</p>` : ''}</section>
            ${p ? `<section class="card"><h2>Provider information</h2><div class="pb-top">${App.avatar(p, 64, 'ring')}<div><h3><a href="${App.profileUrl(p.id)}">${esc(p.name)}</a> ${App.verifiedTick(p)}</h3><p class="muted">${esc(p.title)} · ${esc(p.city)}</p><div class="badge-row">${App.badges(p)}</div></div></div>
              <div class="pb-actions">${role === 'customer' ? `<button class="btn btn-outline btn-sm" data-chat="${p.id}">${icon('message')}Chat with provider</button><a class="btn btn-outline btn-sm" href="${App.url(`pages/report.html?id=${p.id}`)}">${icon('flag')}Report</a>` : ''}<a class="btn btn-outline btn-sm" href="${App.profileUrl(p.id)}">${icon('user')}View profile</a></div></section>` : ''}
            ${role !== 'customer' && b.customer ? `<section class="card"><h2>Customer</h2><div class="pb-top">${App.avatar(b.customer, 52)}<div><h3>${esc(b.customer.name)}</h3><p class="muted">${esc(b.customer.city || '')}</p></div></div>${role === 'provider' ? `<div class="pb-actions"><button class="btn btn-outline btn-sm" data-chat="${b.customer.id}">${icon('message')}Message customer</button></div>` : ''}</section>` : ''}
            ${b.review ? `<section class="card"><h2>Review</h2><div class="rv-item"><div class="rv-top"><div><b>${role === 'customer' ? 'Your review' : 'Customer review'}</b><small>${App.fmtDate(b.review.createdAt)}</small></div>${App.stars(b.review.rating)}</div><p>${esc(b.review.comment || 'No written comment.')}</p></div></section>` : ''}
          </div><aside class="detail-side"><div class="card book-card"><h3>Summary</h3><ul class="kv"><li><span>${isDigital ? 'Package' : 'Service charge'}</span><b>${isDigital ? esc(App.cap(b.package)) : App.money(b.price)}</b></li><li><span>Payment method</span><b>${isDigital ? 'Pay on delivery' : 'Cash after service'}</b></li><li><span>Payment status</span><b>${cancelled ? 'Not charged' : b.status === 'completed' ? 'Due to provider' : 'Pay after completion'}</b></li><li class="total"><span>Total</span><b>${App.money(b.price)}</b></li></ul>
            ${actions.join('') || `<p class="muted small center">${b.status === 'completed' ? 'This booking is complete.' : cancelled ? 'This booking was cancelled.' : 'No actions available.'}</p>`}</div></aside></div>`;
        host.querySelectorAll('[data-act]').forEach((btn) => btn.onclick = async () => {
          let reason = '';
          if (btn.dataset.act === 'cancelled') { reason = await App.cancelReason({ noun: isDigital ? 'order' : 'booking' }); if (reason === null) return; }
          else if (btn.dataset.confirm && !(await App.confirm({ title: 'Please confirm', message: btn.dataset.confirm, confirmText: 'Yes, continue', cancelText: 'Go back', danger: btn.dataset.act === 'cancelled' }))) return;
          App.busy(btn, async () => { try { await API.bookings.updateStatus(b.id, btn.dataset.act, reason); App.toast('Status updated.', 'success'); await load(); } catch (err) { App.error(err); } });
        });
        const lr = document.getElementById('leave-review'); if (lr) lr.onclick = () => App.reviewModal(b.id, b.listingTitle, load);
      } catch (err) { host.innerHTML = App.empty({ icon: 'lock', title: err.message || 'Could not load booking', action: `<a class="btn btn-primary" href="${App.dashboardUrl(user)}">Back to dashboard</a>` }); }
    }
    load();
  });
})();
