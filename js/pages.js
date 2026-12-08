/* Misc pages: Contact, Compare Providers, Report User, About (counters) */
(function () {
  const { esc } = App;

  /* ------------------------------------------------------------- Contact */
  App.page('contact', () => {
    const form = document.getElementById('contact-form');
    const u = App.user;
    if (u) { form.elements.name.value = u.name; form.elements.email.value = u.email; }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!App.validate(form, { name: [App.V.minLen(2, 'Please enter your name.')], email: [App.V.email], subject: [App.V.required('Please choose a subject.')], message: [App.V.minLen(15, 'Please write at least 15 characters.'), App.V.maxLen(1000)] })) return;
      App.busy(form.querySelector('button[type=submit]'), async () => {
        try {
          await API.contact.send({ name: form.elements.name.value.trim(), email: form.elements.email.value.trim(), subject: form.elements.subject.value, message: form.elements.message.value.trim() });
          form.innerHTML = `<div class="success-box"><div class="ok-ring">${icon('check')}</div><h3>Message sent!</h3><p class="muted">Thanks for reaching out. Our team will respond within 1–2 working days. (stored only in your browser.)</p><a class="btn btn-primary" href="${App.url('index.html')}">Back to home</a></div>`;
        } catch (err) { App.error(err); }
      });
    });
    const count = form.elements.message, hint = document.getElementById('msg-count');
    count.addEventListener('input', () => { hint.textContent = `${count.value.length}/1000`; });
  });

  /* ------------------------------------------------------------- About */
  App.page('about', async () => {
    try {
      const s = await API.stats.home();
      [['ab-providers', s.providers], ['ab-listings', s.services + s.skills], ['ab-customers', s.customers], ['ab-cities', s.cities]].forEach(([id, v]) => { const el = document.getElementById(id); if (el) App.countUp(el, v, 1200); });
    } catch { /* decorative */ }
  });

  /* ------------------------------------------------------------- Compare */
  App.page('compare', async () => {
    const host = document.getElementById('compare-host');
    const picker = document.getElementById('cmp-picker');
    async function render() {
      const ids = App.compare.get();
      host.innerHTML = App.skeletons(1);
      try {
        const rows = await Promise.all(ids.map((id) => API.providers.get(id).catch(() => null)));
        const ps = rows.filter(Boolean);
        // drop providers that no longer exist
        if (ps.length !== ids.length) localStorage.setItem(App.compare.key, JSON.stringify(ps.map((p) => p.id)));
        const all = await API.providers.list({ sort: 'rating' });
        picker.innerHTML = `<option value="">+ Add a provider to compare…</option>` + all.items.filter((p) => !ps.some((x) => x.id === p.id)).map((p) => `<option value="${p.id}">${esc(p.name)} — ${esc(p.title)}</option>`).join('');
        picker.disabled = ps.length >= 3;
        if (!ps.length) { host.innerHTML = App.empty({ icon: 'columns', title: 'Nothing to compare yet', text: 'Add up to 3 providers using the selector above, or press “Compare” on any provider card.', action: `<a class="btn btn-primary" href="${App.url('pages/services.html')}">Browse providers</a>` }); return; }
        const spec = (p) => ({ local: 'Local services', digital: 'Digital skills', both: 'Local + Digital' })[p.specialization];
        const best = (fn, dir = 1) => { const v = ps.map(fn); const t = dir > 0 ? Math.max(...v) : Math.min(...v.filter((x) => x > 0)); return v.map((x) => ps.length > 1 && x === t && x > 0); };
        const bRating = best((p) => p.rating), bOrders = best((p) => p.completedOrders), bExp = best((p) => p.experience), bPrice = best((p) => p.priceFrom, -1);
        const row = (label, cells) => `<tr><th scope="row">${label}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
        host.innerHTML = `<div class="table-wrap"><table class="table compare-table"><thead><tr><th></th>${ps.map((p) => `<th><div class="cmp-head"><button class="icon-btn cmp-x" data-rm="${p.id}" aria-label="Remove ${esc(p.name)}">${icon('x')}</button>${App.avatar(p, 64, 'ring')}<a href="${App.profileUrl(p.id)}"><b>${esc(p.name)}</b></a><small>${esc(p.title)}</small></div></th>`).join('')}</tr></thead><tbody>
          ${row('Work sample', ps.map((p) => { const w = (p.portfolio || [])[0]; return w && w.image ? `<span class="cg-img cmp-work"><img src="${esc(App.photo(w.image))}" alt="Work by ${esc(p.name)}" loading="lazy"></span>` : '<span class="muted">—</span>'; }))}
          ${row('Specialization', ps.map((p) => `<span class="chip ${p.specialization === 'digital' ? 'digital' : p.specialization === 'local' ? 'local' : 'both'}">${spec(p)}</span>`))}
          ${row('Rating', ps.map((p, i) => `<span class="${bRating[i] ? 'best' : ''}">${App.stars(p.rating, p.reviewsCount)}</span>`))}
          ${row('Completed orders', ps.map((p, i) => `<b class="${bOrders[i] ? 'best' : ''}">${p.completedOrders}</b>`))}
          ${row('Experience', ps.map((p, i) => `<b class="${bExp[i] ? 'best' : ''}">${p.experience} years</b>`))}
          ${row('Starting price', ps.map((p, i) => `<b class="${bPrice[i] ? 'best' : ''}">${p.priceFrom ? App.money(p.priceFrom) : '—'}</b>`))}
          ${row('Response time', ps.map((p) => esc(p.responseTime)))}
          ${row('City', ps.map((p) => esc(p.city)))}
          ${row('Availability', ps.map((p) => `<span class="avail ${p.availability}"><i></i>${App.cap(p.availability)}</span>`))}
          ${row('Working hours', ps.map((p) => `${App.fmtTime12(p.workingHours.from)} – ${App.fmtTime12(p.workingHours.to)}`))}
          ${row('Home visit', ps.map((p) => (p.specialization === 'digital' ? '<span class="muted">n/a</span>' : p.homeVisit ? `<span class="yes">${icon('check')}Yes</span>` : '<span class="no">No</span>')))}
          ${row('Emergency service', ps.map((p) => (p.specialization === 'digital' ? '<span class="muted">n/a</span>' : p.emergency ? `<span class="yes">${icon('check')}Yes</span>` : '<span class="no">No</span>')))}
          ${row('Revision policy', ps.map((p) => (p.specialization === 'local' ? '<span class="muted">n/a</span>' : esc(p.revisionPolicy || '—'))))}
          ${row('Verification', ps.map((p) => `<div class="badge-row col">${App.badges(p) || '<span class="muted">None</span>'}</div>`))}
          ${row('', ps.map((p) => `<div class="pb-actions"><a class="btn btn-primary btn-sm" href="${App.profileUrl(p.id)}">View profile</a><button class="btn btn-outline btn-sm" data-chat="${p.id}">${icon('message')}Chat</button></div>`))}
        </tbody></table></div><p class="tiny muted">Highlighted values are the best among the selected providers.</p>`;
        host.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { App.compare.toggle(b.dataset.rm); render(); });
      } catch (err) { host.innerHTML = App.errorState(err.message, 'cmp-retry'); document.getElementById('cmp-retry').onclick = render; }
    }
    picker.onchange = () => { if (picker.value) { App.compare.toggle(picker.value); render(); } };
    document.getElementById('cmp-clear').onclick = () => { App.compare.clear(); render(); };
    render();
  });

  /* ------------------------------------------------------------- Report */
  App.page('report', async () => {
    const host = document.getElementById('report-host');
    const user = App.requireAuth(['customer', 'provider']);
    if (!user) return;
    const { id, listing } = App.params();
    const REASONS = ['Late arrival / no-show', 'Poor quality of work', 'Overcharging / hidden charges', 'Unprofessional behaviour', 'Misleading profile or listing', 'Suspected fraud', 'Harassment or abuse', 'Other'];
    let target = null;
    if (id) { try { const info = API.users.basic([id])[id]; if (info) target = info; } catch { /* ignore */ } }
    host.innerHTML = `<form id="report-form" class="card form-card" novalidate>
      <div class="notice">${icon('info')}<span>Reports are reviewed by the ServiceHub admin team. False reports may lead to account action.</span></div>
      ${target ? `<div class="target-box">${App.avatar(target, 52)}<div><small class="muted">You are reporting</small><b>${esc(target.name)}</b></div><input type="hidden" name="targetId" value="${esc(target.id)}"></div>`
        : `<div class="field"><label for="rp-target">Who are you reporting? <span class="req">*</span></label><div class="combo"><input class="input" id="rp-target" name="targetName" type="search" placeholder="Type a name or profession, e.g. Bilal or electrician" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="rp-options"><div class="combo-list" id="rp-options" role="listbox" hidden></div></div><input type="hidden" name="targetId"></div>`}
      <div class="field"><label for="rp-reason">Reason <span class="req">*</span></label><select class="select" id="rp-reason" name="reason"><option value="">Select a reason</option>${REASONS.map((r) => `<option>${r}</option>`).join('')}</select></div>
      <div class="field"><label for="rp-details">Details <span class="req">*</span></label><textarea class="input" id="rp-details" name="details" rows="6" maxlength="800" placeholder="What happened? Include dates, booking details and anything that helps us investigate."></textarea><small class="hint" id="rp-count">0/800</small></div>
      <div class="field"><label class="check"><input type="checkbox" name="confirm"><span>I confirm this report is truthful to the best of my knowledge.</span></label></div>
      <div class="form-actions"><a class="btn btn-ghost" href="javascript:history.back()">Cancel</a><button class="btn btn-primary" type="submit" data-busy="Submitting…">${icon('flag')}Submit report</button></div></form>`;
    const form = document.getElementById('report-form');
    if (!target) {
      try {
        const r = await API.providers.list({ sort: 'rating' });
        const people = r.items.filter((x) => x.id !== user.id);
        const input = form.elements.targetName, box = document.getElementById('rp-options'), hidden = form.elements.targetId;
        let active = -1, shown = [];
        const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); };
        const pick = (x) => { hidden.value = x.id; input.value = `${x.name} — ${x.title}`; App.setFieldError(input, ''); close(); };
        const draw = () => {
          const words = hidden.value ? [] : input.value.toLowerCase().split(/\s+/).filter(Boolean);
          shown = people.filter((x) => words.every((w) => `${x.name} ${x.title} ${x.city}`.toLowerCase().includes(w))).slice(0, 8);
          active = -1;
          box.innerHTML = shown.length ? shown.map((x, n) => `<button type="button" role="option" class="combo-item" data-n="${n}"><b>${esc(x.name)}</b><small>${esc(x.title)} · ${esc(x.city)}</small></button>`).join('') : '<p class="combo-empty">No matching provider found.</p>';
          box.hidden = false; input.setAttribute('aria-expanded', 'true');
        };
        input.addEventListener('input', () => { hidden.value = ''; draw(); });
        input.addEventListener('focus', draw);
        input.addEventListener('blur', () => setTimeout(close, 150));
        input.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!shown.length) return; active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; box.querySelectorAll('.combo-item').forEach((el, n) => el.classList.toggle('active', n === active)); }
          else if (e.key === 'Enter') { e.preventDefault(); if (!box.hidden && shown[Math.max(0, active)]) pick(shown[Math.max(0, active)]); }
          else if (e.key === 'Escape') close();
        });
        box.addEventListener('mousedown', (e) => { const el = e.target.closest('.combo-item'); if (el) { e.preventDefault(); pick(shown[+el.dataset.n]); } });
      } catch (err) { App.error(err); }
    }
    form.elements.details.addEventListener('input', () => { document.getElementById('rp-count').textContent = `${form.elements.details.value.length}/800`; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!App.validate(form, { ...(form.elements.targetName ? { targetName: [() => (form.elements.targetId.value ? '' : 'Please choose a provider from the list.')] } : {}), reason: [App.V.required('Please select a reason.')], details: [App.V.minLen(20, 'Please describe the problem (at least 20 characters).')], confirm: [App.V.checked('Please confirm before submitting.')] })) return;
      App.busy(form.querySelector('button[type=submit]'), async () => {
        try {
          await API.reports.create({ targetId: form.elements.targetId.value, reason: form.elements.reason.value, details: form.elements.details.value.trim() + (listing ? `\n(Related listing: ${listing})` : '') });
          host.innerHTML = `<div class="card form-card"><div class="success-box"><div class="ok-ring">${icon('check')}</div><h3>Report submitted</h3><p class="muted">Thank you. Our admin team will review it and take action if needed.</p><a class="btn btn-primary" href="${App.dashboardUrl(user)}">Back to dashboard</a></div></div>`;
        } catch (err) { App.error(err); }
      });
    });
  });
})();
