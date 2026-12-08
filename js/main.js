/* =========================================================================
   ServiceHub — core UI helpers (header, footer, cards, modals, toasts,
   validation, wishlist, compare, boot sequence)
   ========================================================================= */
(function () {
  'use strict';
  const ROOT = document.body.dataset.root || '';
  const PAGE = document.body.dataset.page || '';

  const App = {
    ROOT, PAGE,
    pages: {},
    user: null,
    wishSet: new Set(),
  };
  window.App = App;

  /* ---------------------------------------------------------------- utils */
  App.url = (p) => (/^(https?:|#|mailto:)/.test(p) ? p : ROOT + p);
  App.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  App.money = (n) => 'Rs ' + Number(n || 0).toLocaleString('en-PK');
  const parseDate = (s) => new Date(s && s.length === 10 ? s + 'T12:00:00' : s);
  App.fmtDate = (s) => (s ? parseDate(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  App.fmtDateTime = (s) => (s ? parseDate(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
  App.fmtTime = (s) => parseDate(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  App.fmtTime12 = (t) => { if (!/^\d{2}:\d{2}$/.test(t || '')) return t || '—'; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
  App.timeAgo = (s) => {
    const diff = (Date.now() - parseDate(s).getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + ' min ago';
    if (diff < 86400) return Math.floor(diff / 3600) + ' h ago';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' d ago';
    return App.fmtDate(s);
  };
  App.todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** Current page path relative to the site root (used for ?next= redirects). */
  App.here = () => (ROOT ? location.pathname.split('/').slice(-2).join('/') : location.pathname.split('/').pop()) + location.search + location.hash;
  App.initials = (name) => String(name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  App.hueFor = (str) => { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  App.debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  App.params = () => Object.fromEntries(new URLSearchParams(location.search));
  App.cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
  App.$ = (sel, root = document) => root.querySelector(sel);
  App.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  App.avatar = (u, size = 40, cls = '') => {
    const name = (u && u.name) || '?';
    if (u && u.avatar) return `<span class="avatar ${cls}" style="width:${size}px;height:${size}px"><img src="${App.esc(u.avatar)}" alt="${App.esc(name)}" loading="lazy"></span>`;
    const h = App.hueFor((u && u.id) || name);
    return `<span class="avatar ${cls}" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px;background:linear-gradient(135deg,hsl(${h} 70% 52%),hsl(${(h + 40) % 360} 70% 42%))" aria-label="${App.esc(name)}">${App.esc(App.initials(name))}</span>`;
  };

  App.stars = (rating, count) => {
    const r = Math.round((rating || 0) * 2) / 2;
    let s = '';
    for (let i = 1; i <= 5; i++) s += `<span class="star ${i <= r ? 'on' : i - 0.5 === r ? 'half' : ''}">${icon('star')}</span>`;
    return `<span class="stars" title="${rating || 0} out of 5">${s}<b>${rating ? Number(rating).toFixed(1) : 'New'}</b>${count !== undefined ? `<small>(${count})</small>` : ''}</span>`;
  };

  /** Only shows badges for checks marked as completed in the data. */
  App.badges = (p, { compact = false } = {}) => {
    const v = p.verification || {};
    const out = [];
    if (v.identity === 'approved') out.push(`<span class="vbadge ok" title="Identity Verified">${icon('shieldCheck')}${compact ? '' : 'Identity Verified'}</span>`);
    if (v.phone === 'approved') out.push(`<span class="vbadge ok" title="Phone Verified">${icon('phone')}${compact ? '' : 'Phone Verified'}</span>`);
    if (v.profile === 'approved') out.push(`<span class="vbadge ok" title="Profile Approved">${icon('award')}${compact ? '' : 'Profile Approved'}</span>`);
    if (p.applicationStatus === 'pending') out.push(`<span class="vbadge warn">${icon('clock')}Pending Verification</span>`);
    if (p.applicationStatus === 'rejected') out.push(`<span class="vbadge bad">${icon('x')}Verification Rejected</span>`);
    return out.join('');
  };
  App.verifiedTick = (p) => (p && p.verified ? `<span class="tick" title="Verified provider">${icon('shieldCheck')}</span>` : '');

  const STATUS = {
    pending: ['Pending', 'warn'], confirmed: ['Confirmed', 'info'], 'in-progress': ['In Progress', 'purple'], completed: ['Completed', 'ok'], cancelled: ['Cancelled', 'bad'],
    active: ['Active', 'ok'], suspended: ['Suspended', 'bad'], inactive: ['Inactive', 'muted'], approved: ['Approved', 'ok'], rejected: ['Rejected', 'bad'],
    open: ['Open', 'warn'], resolved: ['Resolved', 'ok'], dismissed: ['Dismissed', 'muted'], published: ['Published', 'ok'], hidden: ['Hidden', 'muted'], new: ['New', 'info'],
  };
  App.statusBadge = (s) => { const [l, c] = STATUS[s] || [App.cap(s), 'muted']; return `<span class="badge ${c}">${l}</span>`; };

  /* -------------------------------------------------------------- feedback */
  App.toast = (msg, type = 'info', ms = 3600) => {
    let host = document.getElementById('toasts');
    if (!host) { host = document.createElement('div'); host.id = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `${icon(type === 'success' ? 'checkCircle' : type === 'error' ? 'alert' : 'info')}<span>${App.esc(msg)}</span><button aria-label="Dismiss">${icon('x')}</button>`;
    host.appendChild(t);
    const close = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
    t.querySelector('button').onclick = close;
    setTimeout(close, ms);
  };
  App.error = (err) => App.toast((err && err.message) || 'Something went wrong. Please try again.', 'error', 4800);

  /** Opens a modal. Returns { el, close }. */
  App.modal = ({ title, body, footer = '', size = '', onClose, dismissible = true }) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${App.esc(title || 'Dialog')}">
      <div class="modal-head"><h3>${title || ''}</h3>${dismissible ? `<button class="icon-btn" data-close aria-label="Close">${icon('x')}</button>` : ''}</div>
      <div class="modal-body">${body}</div>${footer ? `<div class="modal-foot">${footer}</div>` : ''}</div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => wrap.classList.add('show'));
    const prevFocus = document.activeElement;
    const close = () => {
      wrap.classList.remove('show');
      setTimeout(() => { wrap.remove(); if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('modal-open'); }, 220);
      document.removeEventListener('keydown', esc);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      if (onClose) onClose();
    };
    const esc = (e) => { if (e.key === 'Escape' && dismissible) close(); };
    document.addEventListener('keydown', esc);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap && dismissible) close(); });
    wrap.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    const first = wrap.querySelector('input,select,textarea,button.btn');
    if (first) setTimeout(() => first.focus(), 60);
    return { el: wrap, close };
  };

  /** Confirmation modal — resolves true / false. */
  App.confirm = ({ title = 'Are you sure?', message = '', confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) => new Promise((resolve) => {
    let decided = false;
    const m = App.modal({
      title, size: 'sm', body: `<p class="muted">${message}</p>`,
      footer: `<button class="btn btn-ghost" data-no>${cancelText}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${confirmText}</button>`,
      onClose: () => { if (!decided) resolve(false); },
    });
    m.el.querySelector('[data-no]').onclick = () => { decided = true; m.close(); resolve(false); };
    m.el.querySelector('[data-yes]').onclick = () => { decided = true; m.close(); resolve(true); };
  });

  /** Asks why a booking is being cancelled. Resolves with the reason, or null. */
  App.cancelReason = ({ noun = 'booking' } = {}) => new Promise((resolve) => {
    let result = null;
    const REASONS = ['Plans changed', 'Booked by mistake', 'Found another provider', 'Price is too high', 'Provider is not responding', 'Schedule does not suit', 'Other'];
    const m = App.modal({
      title: `Cancel this ${noun}?`, size: 'sm', onClose: () => resolve(result),
      body: `<form id="cr-form" novalidate><p class="muted">Please tell us why you are cancelling. This cannot be undone.</p>
        <div class="field"><label for="cr-reason">Reason <span class="req">*</span></label><select class="select" id="cr-reason" name="reason"><option value="">Select a reason</option>${REASONS.map((r) => `<option>${r}</option>`).join('')}</select></div>
        <div class="field"><label for="cr-note">More details</label><textarea class="input" id="cr-note" name="note" rows="3" maxlength="300"></textarea></div></form>`,
      footer: `<button class="btn btn-ghost" data-close>Keep it</button><button class="btn btn-danger" data-yes>Cancel ${noun}</button>`,
    });
    const f = m.el.querySelector('#cr-form');
    f.onsubmit = (e) => e.preventDefault();
    m.el.querySelector('[data-yes]').onclick = () => {
      const other = f.elements.reason.value === 'Other';
      if (!App.validate(f, { reason: [App.V.required('Please select a reason.')], note: [(v) => (other && v.trim().length < 5 ? 'Please write your reason.' : '')] })) return;
      const note = f.elements.note.value.trim();
      result = other ? note : f.elements.reason.value + (note ? ` – ${note}` : '');
      m.close();
    };
  });

  /** Adds a show/hide eye button to every password field, including ones rendered later. */
  App.enhancePasswords = () => {
    document.querySelectorAll('input[type=password]:not([data-eye])').forEach((input) => {
      input.dataset.eye = '1';
      let wrap = input.parentElement;
      if (!wrap.classList.contains('pw-wrap')) { wrap = document.createElement('div'); wrap.className = 'pw-wrap'; input.before(wrap); wrap.appendChild(input); }
      wrap.querySelectorAll('.pw-toggle').forEach((b) => b.remove());
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'pw-toggle'; btn.setAttribute('aria-label', 'Show password'); btn.innerHTML = icon('eye');
      btn.onclick = () => {
        const show = input.type === 'password'; input.type = show ? 'text' : 'password';
        btn.innerHTML = icon(show ? 'eyeOff' : 'eye'); btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      };
      wrap.appendChild(btn);
    });
  };
  new MutationObserver(() => App.enhancePasswords()).observe(document.documentElement, { childList: true, subtree: true });

  /** Runs an async action while disabling a button and showing a spinner. */
  App.busy = async (btn, fn) => {
    if (btn.disabled) return;
    const html = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = `<span class="spinner sm"></span> ${btn.dataset.busy || 'Please wait…'}`;
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = html; }
  };

  /* ---------------------------------------------------------- UI snippets */
  App.skeletons = (n = 6, kind = 'card') => Array.from({ length: n }, () =>
    kind === 'row' ? '<div class="skeleton skel-row"></div>' : '<div class="skel-card"><div class="skeleton skel-media"></div><div class="skeleton skel-line w60"></div><div class="skeleton skel-line"></div><div class="skeleton skel-line w40"></div></div>').join('');
  App.empty = ({ icon: ic = 'inbox', title = 'Nothing here yet', text = '', action = '' } = {}) =>
    `<div class="empty-state"><div class="empty-ic">${icon(ic)}</div><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${action}</div>`;
  App.errorState = (msg, retryId = 'retry-btn') =>
    `<div class="empty-state error"><div class="empty-ic">${icon('alert')}</div><h3>Couldn't load this</h3><p>${App.esc(msg || 'Please try again.')}</p><button class="btn btn-primary" id="${retryId}">${icon('refresh')} Try again</button></div>`;

  /** Bundled photos are stored as "assets/..." and need the page's path prefix; uploads are data URLs. */
  App.photo = (src) => (/^assets\//.test(src || '') ? App.url(src) : src);
  App.categoryCard = (c, countLabel) => `<a class="cat-card photo reveal" href="${App.url(`pages/${c.type === 'local' ? 'services' : 'skills'}.html?category=${c.id}`)}">
    <span class="cc-img"><img src="${App.url(`assets/photos/${c.id}-1.jpg`)}" data-cat="${App.esc(c.id)}" alt="" loading="lazy" onerror="this.onerror=null;this.src=ServiceArt(this.dataset.cat,this.dataset.cat)"></span>
    <span class="cc-body"><span><b>${App.esc(c.name)}</b><small>${countLabel}</small></span><i class="cc-go">${icon('arrowRight')}</i></span></a>`;

  /** Small square photo for table rows. src may be undefined -> category illustration. */
  App.mini = (src, cat, id) => `<span class="mini-thumb"><img src="${App.esc(App.photo(src || ServiceArt(cat, id || cat)))}" alt="" loading="lazy"></span>`;
  /** Photo strip of the category's example work (excludes the listing's own photo). */
  App.catGallery = (l) => {
    const cid = l.categoryId || (l.category && l.category.id); if (!cid) return '';
    const own = (l.images && l.images[0]) || '';
    const pics = [1, 2, 3, 4].map((n) => `assets/photos/${cid}-${n}.jpg`).filter((x) => x !== own);
    return `<section class="card"><h2>Related work photos</h2><div class="cat-gallery">${pics.map((x) => `<span class="cg-img"><img src="${App.esc(App.url(x))}" alt="${App.esc(l.category ? l.category.name : '')} work" loading="lazy" onerror="this.parentNode.remove()"></span>`).join('')}</div></section>`;
  };
  App.thumb = (l) => {
    const hue = (l.category && l.category.hue) || 168;
    const img = l.images && l.images[0];
    const src = img || ServiceArt((l.category && l.category.id) || l.categoryId, l.id);
    return `<div class="thumb" style="--h:${hue}"><img src="${App.esc(App.photo(src))}" alt="${App.esc(l.title)}" loading="lazy"></div>`;
  };

  const detailsUrl = (l) => App.url(`pages/${l.type === 'digital' ? 'skill' : 'service'}-details.html?id=${l.id}`);
  App.detailsUrl = detailsUrl;
  App.profileUrl = (id) => App.url(`pages/provider-profile.html?id=${id}`);

  App.listingCard = (l) => {
    const p = l.provider || {};
    const isDigital = l.type === 'digital';
    const wished = App.wishSet.has(l.id);
    return `<article class="listing-card reveal">
      <a class="lc-media" href="${detailsUrl(l)}" aria-label="${App.esc(l.title)}">${App.thumb(l)}
        <span class="chip lc-chip ${isDigital ? 'digital' : 'local'}">${icon(l.category.icon || 'grid')}${App.esc(l.category.name)}</span></a>
      <button class="wish-btn ${wished ? 'is-active' : ''}" data-wish data-type="${l.type}" data-id="${l.id}" aria-label="Add to wishlist" aria-pressed="${wished}">${icon('heart')}</button>
      <div class="lc-body">
        <a class="lc-provider" href="${App.profileUrl(p.id)}">${App.avatar({ id: p.id, name: p.name, avatar: p.avatar }, 26)}<span>${App.esc(p.name)}</span>${App.verifiedTick(p)}</a>
        <h3 class="lc-title"><a href="${detailsUrl(l)}">${App.esc(l.title)}</a></h3>
        <div class="lc-meta">${App.stars(l.rating, l.reviewsCount)}
          <span class="meta-item">${isDigital ? `${icon('clock')}${l.packages.basic.delivery}d delivery` : `${icon('pin')}${App.esc(l.city)}`}</span></div>
        <div class="lc-foot"><span class="price"><small>From</small> <b>${App.money(l.priceFrom)}</b>${!isDigital && l.priceUnit ? `<small class="unit">${App.esc(l.priceUnit.replace('starting price', 'start'))}</small>` : ''}</span>
          <a class="btn btn-sm btn-primary" href="${detailsUrl(l)}">${isDigital ? 'View packages' : 'Book now'}</a></div>
      </div></article>`;
  };

  App.providerCard = (p) => {
    const cmp = App.compare.has(p.id);
    const spec = { local: 'Local services', digital: 'Digital skills', both: 'Local + Digital' }[p.specialization];
    const wished = App.wishSet.has(p.id);
    return `<article class="provider-card reveal">
      <button class="wish-btn flat ${wished ? 'is-active' : ''}" data-wish data-type="provider" data-id="${p.id}" aria-label="Save provider" aria-pressed="${wished}">${icon('heart')}</button>
      <a href="${App.profileUrl(p.id)}" class="pc-top">${App.avatar(p, 72, 'ring')}
        <h3>${App.esc(p.name)} ${App.verifiedTick(p)}</h3><p class="muted">${App.esc(p.title)}</p></a>
      <div class="pc-tags"><span class="chip ${p.specialization === 'digital' ? 'digital' : p.specialization === 'local' ? 'local' : 'both'}">${spec}</span>
        <span class="avail ${p.availability}"><i></i>${App.cap(p.availability)}</span></div>
      <div class="pc-stats"><div>${App.stars(p.rating)}<small>${p.reviewsCount} reviews</small></div><div><b>${p.completedOrders}</b><small>orders done</small></div><div><b>${p.experience}y</b><small>experience</small></div></div>
      <div class="pc-meta"><span>${icon('pin')}${App.esc(p.city)}</span>${p.priceFrom ? `<span>From <b>${App.money(p.priceFrom)}</b></span>` : ''}</div>
      <div class="pc-actions"><a class="btn btn-primary btn-sm" href="${App.profileUrl(p.id)}">View profile</a>
        <button class="btn btn-outline btn-sm ${cmp ? 'is-active' : ''}" data-compare="${p.id}">${icon('columns')}${cmp ? 'Added' : 'Compare'}</button></div></article>`;
  };

  App.revealAll = () => {
    const els = document.querySelectorAll('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    if (!App._io) App._io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); App._io.unobserve(e.target); } }), { threshold: 0.08 });
    els.forEach((e) => App._io.observe(e));
  };

  App.countUp = (el, to, dur = 1200, suffix = '') => {
    const start = performance.now();
    const step = (t) => { const k = Math.min(1, (t - start) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString() + suffix; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  /* ------------------------------------------------------------ validation */
  App.V = {
    required: (m = 'This field is required.') => (v) => (String(v ?? '').trim() ? '' : m),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim()) ? '' : 'Enter a valid email address.'),
    phone: (v) => (/^03\d{2}-?\d{7}$/.test(String(v).trim()) ? '' : 'Enter a valid mobile number, e.g. 0300-1234567.'),
    cnic: (v) => (/^\d{5}-\d{7}-\d$/.test(String(v).trim()) ? '' : 'CNIC must be 13 digits in the format 12345-1234567-1.'),
    minLen: (n, m) => (v) => (String(v).trim().length >= n ? '' : m || `Please enter at least ${n} characters.`),
    maxLen: (n) => (v) => (String(v).length <= n ? '' : `Please keep this under ${n} characters.`),
    password: (v) => (v.length >= 6 && /[a-zA-Z]/.test(v) && /\d/.test(v) ? '' : 'Use at least 6 characters, including a letter and a number.'),
    match: (other, m) => (v, form) => (v === form.elements[other].value ? '' : m || 'Values do not match.'),
    num: (min, max, m) => (v) => { const n = Number(v); return v !== '' && !isNaN(n) && n >= min && (max === undefined || n <= max) ? '' : m || `Enter a number${max !== undefined ? ` between ${min} and ${max}` : ` of at least ${min}`}.`; },
    checked: (m = 'Please accept to continue.') => (v) => (v ? '' : m),
    futureDate: (m = 'Please choose today or a future date.') => (v) => (v && v >= App.todayStr() ? '' : m),
  };
  App.setFieldError = (el, msg) => {
    const node = el.length !== undefined && !el.tagName ? el[0] : el; // RadioNodeList
    const field = node.closest('.field') || node.closest('.pw-wrap')?.parentElement || node.parentElement;
    field.classList.toggle('is-invalid', !!msg);
    let e = field.querySelector(':scope > .field-error');
    if (msg) { if (!e) { e = document.createElement('p'); e.className = 'field-error'; e.setAttribute('role', 'alert'); field.appendChild(e); } e.textContent = msg; }
    else if (e) e.remove();
  };
  App.validate = (form, rules) => {
    let ok = true, first = null;
    for (const [name, fns] of Object.entries(rules)) {
      const el = form.elements[name];
      if (!el) continue;
      const val = el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value;
      let err = '';
      for (const fn of fns) { err = fn(val, form); if (err) break; }
      App.setFieldError(el, err);
      if (err) { ok = false; first = first || (el.focus ? el : el[0]); }
      if (!el.dataset.liveBound && el.addEventListener) {
        el.dataset.liveBound = '1';
        const live = () => { const v = el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value; let e2 = ''; for (const fn of fns) { e2 = fn(v, form); if (e2) break; } if (el.closest('.field')?.classList.contains('is-invalid')) App.setFieldError(el, e2); };
        el.addEventListener('input', live); el.addEventListener('change', live);
      }
    }
    if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return ok;
  };

  /** Resize + compress an uploaded image to a data URL so it fits in LocalStorage. */
  App.readImage = (file, maxW = 640, quality = 0.78) => new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected.'));
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return reject(new Error('Please choose a PNG, JPG, WEBP or GIF image.'));
    if (file.size > 6 * 1024 * 1024) return reject(new Error('Image is too large (max 6 MB).'));
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('Could not read the file.'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('This image could not be opened.'));
      img.onload = () => {
        const k = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });

  /* ----------------------------------------------------------------- auth */
  App.dashboardUrl = (u) => {
    if (!u) return App.url('pages/login.html');
    if (u.role === 'admin') return App.url('dashboards/admin-dashboard.html');
    if (u.role === 'provider') return App.url(API.providerStatusSync(u.id) === 'approved' ? 'dashboards/provider-dashboard.html' : 'pages/provider-status.html');
    return App.url('dashboards/customer-dashboard.html');
  };
  App.requireAuth = (roles) => {
    let u = App.user;
    // A customer who is also a provider moves between the two dashboards with the same login.
    const other = u && u.canSwitch && roles && !roles.includes(u.role) && roles.find((r) => r !== 'admin');
    if (other && API.switchMode(other)) u = App.user = API.currentUser();
    if (!u) {
      const next = encodeURIComponent(App.here());
      const loginPage = roles && roles.length === 1 && roles[0] === 'admin' ? 'pages/admin-login.html' : 'pages/login.html';
      location.replace(App.url(`${loginPage}?next=${next}${roles && roles[0] === 'provider' ? '&role=provider' : ''}`));
      return null;
    }
    if (roles && !roles.includes(u.role)) {
      sessionStorage.setItem('sh_flash', JSON.stringify({ msg: 'You do not have access to that page.', type: 'error' }));
      location.replace(App.dashboardUrl(u));
      return null;
    }
    return u;
  };
  App.logout = async () => { await API.auth.logout(); sessionStorage.setItem('sh_flash', JSON.stringify({ msg: 'You have been logged out.', type: 'success' })); location.href = App.url('index.html'); };

  /* ------------------------------------------------------ wishlist / compare */
  App.compare = {
    key: 'sh_compare',
    get() { try { return JSON.parse(localStorage.getItem(this.key)) || []; } catch { return []; } },
    has(id) { return this.get().includes(id); },
    toggle(id) {
      let list = this.get();
      if (list.includes(id)) list = list.filter((x) => x !== id);
      else { if (list.length >= 3) { App.toast('You can compare up to 3 providers. Remove one first.', 'error'); return false; } list.push(id); }
      localStorage.setItem(this.key, JSON.stringify(list));
      App.updateCompareBar();
      return list.includes(id);
    },
    clear() { localStorage.removeItem(this.key); App.updateCompareBar(); },
  };
  App.updateCompareBar = () => {
    const n = App.compare.get().length;
    let bar = document.getElementById('compare-pill');
    if (PAGE === 'compare' || !n) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('a'); bar.id = 'compare-pill'; bar.className = 'compare-pill'; bar.href = App.url('pages/compare.html'); document.body.appendChild(bar); }
    bar.innerHTML = `${icon('columns')}<span>Compare providers</span><b>${n}</b>`;
  };

  document.addEventListener('click', async (e) => {
    const w = e.target.closest('[data-wish]');
    if (w) {
      e.preventDefault();
      if (!App.user) { App.toast('Log in as a customer to save favourites.', 'info'); setTimeout(() => (location.href = App.url('pages/login.html?next=' + encodeURIComponent(App.here()))), 900); return; }
      if (App.user.role !== 'customer') return App.toast('Only customer accounts can use the wishlist.', 'info');
      try {
        const r = await API.wishlist.toggle({ type: w.dataset.type, id: w.dataset.id });
        document.querySelectorAll(`[data-wish][data-id="${w.dataset.id}"]`).forEach((b) => { b.classList.toggle('is-active', r.added); b.setAttribute('aria-pressed', r.added); });
        r.added ? App.wishSet.add(w.dataset.id) : App.wishSet.delete(w.dataset.id);
        App.toast(r.added ? 'Added to your wishlist' : 'Removed from wishlist', r.added ? 'success' : 'info', 2200);
        if (App.onWishlistChange) App.onWishlistChange(w.dataset.id, r.added);
      } catch (err) { App.error(err); }
      return;
    }
    const c = e.target.closest('[data-compare]');
    if (c) {
      e.preventDefault();
      const on = App.compare.toggle(c.dataset.compare);
      document.querySelectorAll(`[data-compare="${c.dataset.compare}"]`).forEach((b) => {
        b.classList.toggle('is-active', on);
        const txt = b.querySelector('.cmp-txt'); if (txt) txt.textContent = on ? 'Added to compare' : 'Compare';
        else if (!b.dataset.keep) b.innerHTML = `${icon('columns')}${on ? 'Added' : 'Compare'}`;
      });
      if (on) App.toast('Added to compare', 'success', 1800);
    }
    const ch = e.target.closest('[data-chat]');
    if (ch) { e.preventDefault(); App.startChat(ch.dataset.chat); return; }
    const lo = e.target.closest('[data-logout]');
    if (lo) { e.preventDefault(); App.logout(); }
  });

  /** Opens (or creates) a chat with another user and jumps to the dashboard messages tab. */
  App.startChat = async (otherId) => {
    if (!App.user) { App.toast('Please log in to message providers.', 'info'); setTimeout(() => (location.href = App.url('pages/login.html?next=' + encodeURIComponent(App.here()))), 800); return; }
    if (App.user.role === 'admin') return App.toast('Admin accounts cannot start chats.', 'info');
    try {
      const c = await API.messages.start(otherId);
      const dash = App.user.role === 'provider' ? 'provider-dashboard.html' : 'customer-dashboard.html';
      location.href = App.url(`dashboards/${dash}#messages/${c.id}`);
    } catch (err) { App.error(err); }
  };

  /** Search autocomplete (uses synchronous suggestion helper from the mock API). */
  App.attachSuggest = (input, { getType = () => 'all', onPick } = {}) => {
    const box = document.createElement('div'); box.className = 'suggest-box'; box.hidden = true; box.setAttribute('role', 'listbox');
    input.parentElement.style.position = 'relative'; input.parentElement.appendChild(box);
    input.setAttribute('autocomplete', 'off');
    let items = [], idx = -1;
    const render = () => {
      const q = input.value;
      items = API.suggestions(q, getType());
      idx = -1;
      if (!q.trim()) { box.hidden = true; return; }
      box.innerHTML = items.length ? items.map((s, i) => `<button type="button" class="suggest-item" role="option" data-i="${i}"><span class="si">${icon(s.icon || 'search')}</span><span><b>${App.esc(s.label)}</b><small>${App.esc(s.sub)}</small></span></button>`).join('')
        : `<div class="suggest-empty">No suggestions — press Enter to search “${App.esc(q)}”</div>`;
      box.hidden = false;
    };
    const pick = (s) => { box.hidden = true; if (onPick) onPick(s); };
    input.addEventListener('input', App.debounce(render, 120));
    input.addEventListener('focus', () => { if (input.value.trim()) render(); });
    input.addEventListener('keydown', (e) => {
      const btns = box.querySelectorAll('.suggest-item');
      if (e.key === 'ArrowDown' && btns.length) { e.preventDefault(); idx = (idx + 1) % btns.length; }
      else if (e.key === 'ArrowUp' && btns.length) { e.preventDefault(); idx = (idx - 1 + btns.length) % btns.length; }
      else if (e.key === 'Enter' && idx >= 0) { e.preventDefault(); pick(items[idx]); return; }
      else if (e.key === 'Escape') { box.hidden = true; return; }
      btns.forEach((b, i) => b.classList.toggle('active', i === idx));
    });
    box.addEventListener('mousedown', (e) => { const b = e.target.closest('.suggest-item'); if (b) { e.preventDefault(); pick(items[+b.dataset.i]); } });
    document.addEventListener('click', (e) => { if (!box.contains(e.target) && e.target !== input) box.hidden = true; });
  };
  App.suggestTarget = (s) => {
    if (s.kind === 'provider') return `pages/provider-profile.html?id=${s.id}`;
    if (s.kind === 'listing') return `pages/${s.type === 'digital' ? 'skill' : 'service'}-details.html?id=${s.id}`;
    return `pages/${s.type === 'digital' ? 'skills' : 'services'}.html?category=${s.id}`;
  };

  /* --------------------------------------------------------- header/footer */
  const LOGO = `<span class="logo-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3DBBA5"/><stop offset="1" stop-color="#1F8F80"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#lg)"/><path d="M21 11.2c-1-1.4-2.7-2.2-4.6-2.2-2.7 0-4.7 1.4-4.7 3.5 0 4.4 9.6 2.5 9.6 7 0 2.1-2.1 3.7-5 3.7-2.1 0-3.9-.9-5-2.4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="24.5" cy="8" r="2" fill="#fff"/></svg></span>`;
  App.logo = LOGO;
  App.brand = (href = 'index.html') => `<a class="brand" href="${App.url(href)}" aria-label="ServiceHub home">${LOGO}<span class="brand-name">Service<b>Hub</b></span></a>`;

  function navLinks() {
    const l = [['index.html', 'Home', 'home'], ['pages/services.html', 'Local Services', 'services'], ['pages/skills.html', 'Digital Skills', 'skills'],
      ['pages/categories.html', 'Categories', 'categories'], ['about.html', 'About', 'about'], ['contact.html', 'Contact', 'contact']];
    return l.map(([h, t, k]) => `<a href="${App.url(h)}" class="${PAGE === k || (k === 'services' && /service-details/.test(PAGE)) || (k === 'skills' && /skill-details/.test(PAGE)) ? 'active' : ''}">${t}</a>`).join('');
  }

  function renderHeader() {
    const host = document.getElementById('site-header');
    if (!host) return;
    const u = App.user;
    const unread = u ? API.unreadCount(u.id) : 0;
    const dash = App.dashboardUrl(u);
    const actions = u ? `
      <button class="icon-btn notif-btn" id="notif-toggle" aria-label="Notifications" aria-haspopup="true">${icon('bell')}${unread ? `<span class="dot-count">${unread > 9 ? '9+' : unread}</span>` : ''}</button>
      <div class="user-menu"><button class="user-btn" id="user-toggle" aria-haspopup="true">${App.avatar(u, 34)}<span class="uname">${App.esc(u.name.split(' ')[0])}</span>${icon('chevronDown')}</button>
        <div class="dropdown" id="user-dd" hidden>
          <div class="dd-head"><b>${App.esc(u.name)}</b><small>${App.cap(u.role)} account</small></div>
          <a href="${dash}">${icon('grid')}Dashboard</a>
          ${u.role === 'customer' ? `<a href="${App.url('dashboards/customer-dashboard.html#bookings')}">${icon('calendar')}My Bookings</a><a href="${App.url('dashboards/customer-dashboard.html#wishlist')}">${icon('heart')}Wishlist</a>` : ''}
          ${u.role !== 'admin' ? `<a href="${App.url(`dashboards/${u.role}-dashboard.html#messages`)}">${icon('message')}Messages</a>` : ''}
          <button data-logout>${icon('logout')}Log out</button></div></div>`
      : `<a class="btn btn-outline-light btn-sm" href="${App.url('pages/login.html')}">Sign In</a>
         <a class="btn btn-primary btn-sm" href="${App.url('pages/provider-register.html')}">Become a Provider</a>`;
    host.className = 'site-header';
    host.innerHTML = `<div class="container nav-wrap">${App.brand()}
      <nav class="nav-links" aria-label="Main">${navLinks()}</nav>
      <div class="nav-actions">${actions}</div>
      <button class="nav-toggle" id="nav-toggle" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button></div>
      <div class="mobile-drawer" id="mobile-drawer"><nav>${navLinks()}</nav><div class="md-actions">${u
        ? `<a class="btn btn-primary btn-block" href="${dash}">Go to Dashboard</a><button class="btn btn-outline-light btn-block" data-logout>Log out</button>`
        : `<a class="btn btn-primary btn-block" href="${App.url('pages/login.html')}">Sign In</a><a class="btn btn-outline-light btn-block" href="${App.url('pages/provider-register.html')}">Become a Provider</a>`}</div></div>`;

    const toggle = document.getElementById('nav-toggle');
    toggle.onclick = () => { const o = host.classList.toggle('open'); toggle.setAttribute('aria-expanded', o); toggle.innerHTML = icon(o ? 'x' : 'menu'); document.body.classList.toggle('nav-open', o); };
    const ut = document.getElementById('user-toggle'), dd = document.getElementById('user-dd');
    if (ut) { ut.onclick = (e) => { e.stopPropagation(); dd.hidden = !dd.hidden; }; }
    const nt = document.getElementById('notif-toggle');
    if (nt) nt.onclick = async (e) => {
      e.stopPropagation();
      let pop = document.getElementById('notif-pop');
      if (pop) { pop.remove(); return; }
      pop = document.createElement('div'); pop.id = 'notif-pop'; pop.className = 'dropdown notif-pop';
      pop.innerHTML = `<div class="dd-head"><b>Notifications</b></div>${Preloader.spinner()}`;
      nt.parentElement.appendChild(pop);
      try {
        const list = await API.notifications.list();
        const nUrl = u.role === 'admin' ? 'dashboards/admin-dashboard.html#reports' : `dashboards/${u.role}-dashboard.html#notifications`;
        pop.innerHTML = `<div class="dd-head"><b>Notifications</b><a href="${App.url(nUrl)}">View all</a></div>` + (list.slice(0, 5).map((n) => `<a class="np-item ${n.read ? '' : 'unread'}" href="${App.url(n.link || 'index.html')}"><b>${App.esc(n.title)}</b><span>${App.esc(n.message)}</span><small>${App.timeAgo(n.createdAt)}</small></a>`).join('') || '<p class="muted pad">You are all caught up.</p>');
      } catch (err) { pop.innerHTML = `<p class="muted pad">${App.esc(err.message)}</p>`; }
    };
    document.addEventListener('click', () => { if (dd) dd.hidden = true; const p = document.getElementById('notif-pop'); if (p) p.remove(); });
  }

  function renderFooter() {
    const host = document.getElementById('site-footer');
    if (!host) return;
    if (PAGE !== 'home') { host.remove(); return; }
    host.className = 'site-footer';
    host.innerHTML = `<div class="container">
      <div class="foot-grid">
        <div class="foot-brand">${App.brand()}<p>Find local services. Hire digital experts. All in one hub. A two-in-one marketplace for home services and creative skills.</p>
          <div class="foot-badges"><span>${icon('shieldCheck')}Verified profiles</span><span>${icon('lock')}Safe &amp; private</span></div></div>
        <div><h4>Marketplace</h4><a href="${App.url('pages/services.html')}">Local Services</a><a href="${App.url('pages/skills.html')}">Digital Skills</a><a href="${App.url('pages/categories.html?type=local')}">Local Categories</a><a href="${App.url('pages/categories.html?type=digital')}">Skill Categories</a><a href="${App.url('pages/compare.html')}">Compare Providers</a></div>
        <div><h4>Company</h4><a href="${App.url('about.html')}">About Us</a><a href="${App.url('contact.html')}">Contact Us</a><a href="${App.url('pages/provider-register.html')}">Become a Provider</a><a href="${App.url('pages/report.html')}">Report a Provider</a></div>
        <div><h4>Account</h4><a href="${App.url('pages/login.html')}">Log in</a><a href="${App.url('pages/signup.html')}">Customer Sign up</a><a href="${App.url('pages/login.html?role=provider')}">Provider Login</a><a href="${App.url('pages/admin-login.html')}">Admin Login</a></div>
      </div>
      <div class="foot-bottom"><p>© ${new Date().getFullYear()} ServiceHub. All rights reserved.</p></div></div>`;
  }

  /* ----------------------------------------------------------------- boot */
  App.page = (name, fn) => { App.pages[name] = fn; };

  App.boot = async () => {
    document.body.classList.add('is-loading');
    try {
      await API.init();
      App.user = API.currentUser();
      if (App.user && App.user.role === 'customer') App.wishSet = new Set(API.wishlistIds(App.user.id).map((w) => w.id));
      const MEMBERS_ONLY = ['services', 'skills', 'categories', 'search', 'service-details', 'skill-details', 'provider-profile', 'compare', 'report', 'booking'];
      if (!App.user && MEMBERS_ONLY.includes(PAGE)) {
        sessionStorage.setItem('sh_flash', JSON.stringify({ msg: 'Please sign in or sign up to continue.', type: 'info' }));
        location.replace(App.url('pages/login.html?next=' + encodeURIComponent(App.here())));
        return;
      }
      renderHeader(); renderFooter(); App.updateCompareBar();
      const flash = sessionStorage.getItem('sh_flash');
      if (flash) { sessionStorage.removeItem('sh_flash'); const f = JSON.parse(flash); setTimeout(() => App.toast(f.msg, f.type), 400); }
      const fn = App.pages[PAGE];
      if (fn) await fn();
      App.revealAll();
    } catch (err) {
      console.error(err);
      const main = document.querySelector('main') || document.body;
      main.insertAdjacentHTML('afterbegin', `<div class="container section">${App.errorState(err.message || 'Unexpected error', 'boot-retry')}</div>`);
      const r = document.getElementById('boot-retry'); if (r) r.onclick = () => location.reload();
    } finally {
      Preloader.hide();
    }
  };

  window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); });
  document.addEventListener('DOMContentLoaded', () => setTimeout(App.boot, 0));
})();
