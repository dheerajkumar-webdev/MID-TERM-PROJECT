/* ServiceHub — motion helpers (visual only; never changes data or text content). */
(function () {
  const reduce = false; // animations always on
  const body = () => document.body;

  /* 1) stagger index for scroll-reveal cards */
  function stagger() {
    document.querySelectorAll('.reveal:not([data-i])').forEach((el) => {
      const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.classList.contains('reveal')) : [el];
      el.style.setProperty('--i', Math.min(sibs.indexOf(el), 8));
      el.dataset.i = '1';
    });
  }

  /* 2) diagonal "wave": cards rise out of a blur, top-left → bottom-right (like the video) */
  const WAVE = '.welcome, .stat-card, .card, .table-wrap, .chat, .quick-grid a, .notice, .filters, .req-card, .tabs, .sec-h, .pb-stats > div, .stat-item, .step-item, .auth-card, .hv-card';
  function wave() {
    if (reduce || !body() || body().classList.contains('is-loading')) return;
    const W = innerWidth, H = innerHeight;
    document.querySelectorAll(WAVE).forEach((el) => {
      if (el.dataset.wv || el.classList.contains('reveal') || el.closest('.reveal, [data-wv], .modal, .toast, #preloader')) return;
      const r = el.getBoundingClientRect();
      if (!r.width || r.top > H * 1.05 || r.bottom < 0) return;
      el.dataset.wv = '1';
      const d = Math.min(0.05 + ((r.left + r.width / 2) / W) * 0.32 + ((r.top + r.height / 2) / H) * 0.5, 1.0);
      el.style.animation = `mWave .95s cubic-bezier(.22,1,.36,1) ${d.toFixed(2)}s backwards`;
      el.style.setProperty('--wd', d.toFixed(2));
    });
  }

  /* 3) numbers roll up from 0 (ends on the exact original text) */
  const NUM = /^(Rs\.?\s?|PKR\s?|\$|€|£)?(\d[\d,]*(?:\.\d+)?)(\s?[%+kKmMh])?$/;
  function countStat(b) {
    if (reduce || b.dataset.cu || body().classList.contains('is-loading')) return;
    const txt = b.textContent.trim(), m = NUM.exec(txt);
    if (!m) return;
    const to = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, comma = m[2].includes(',');
    if (!to || to > 1e8) return;
    b.dataset.cu = '1';
    const pre = m[1] || '', suf = m[3] || '';
    const show = (v) => pre + (comma ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec)) + suf;
    b.textContent = show(0);
    const host = b.closest('[data-wv]'), delay = (host ? parseFloat(host.style.getPropertyValue('--wd') || 0) : 0) * 1000 + 250;
    setTimeout(() => {
      const t0 = performance.now(), dur = 1300;
      const step = (t) => {
        const k = Math.max(0, Math.min(1, (t - t0) / dur));
        b.textContent = k < 1 ? show(to * (1 - Math.pow(1 - k, 3))) : txt;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, delay);
  }

  /* 4) sidebar: sliding active pill + floating labels when collapsed */
  let tip;
  function initSidebar() {
    const nav = document.querySelector('.sidebar .sb-nav');
    if (!nav || nav.dataset.mi) return;
    nav.dataset.mi = '1';
    const ind = document.createElement('i'); ind.className = 'sb-ind'; nav.prepend(ind); nav.classList.add('has-ind');
    const place = () => {
      const a = nav.querySelector('a.active');
      if (!a) { ind.style.opacity = 0; return; }
      ind.style.opacity = 1; ind.style.height = a.offsetHeight + 'px'; ind.style.transform = `translateY(${a.offsetTop}px)`;
    };
    // first placement without sliding from the top
    ind.classList.add('track'); place(); requestAnimationFrame(() => requestAnimationFrame(() => ind.classList.remove('track')));
    new MutationObserver(place).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'hidden'] });
    window.addEventListener('resize', place);
    // follow the links while the sidebar animates open/closed
    const dash = nav.closest('.dash');
    if (dash) new MutationObserver(() => {
      ind.classList.add('track'); const t0 = performance.now();
      const loop = (t) => { place(); if (t - t0 < 750) requestAnimationFrame(loop); else { ind.classList.remove('track'); place(); } };
      requestAnimationFrame(loop);
    }).observe(dash, { attributes: true, attributeFilter: ['class'] });

    tip = document.createElement('div'); tip.className = 'sb-tip'; document.body.appendChild(tip);
    const showTip = (a) => {
      if (!dash || !dash.classList.contains('is-collapsed') || innerWidth <= 1100) return;
      const label = a.querySelector('span'); if (!label) return;
      tip.textContent = label.textContent.trim();
      const r = a.getBoundingClientRect();
      tip.style.left = (r.right + 14) + 'px'; tip.style.top = (r.top + r.height / 2) + 'px'; tip.classList.add('show');
    };
    const hideTip = () => tip.classList.remove('show');
    document.querySelectorAll('.sidebar .sb-nav a, .sidebar .sb-site').forEach((a) => {
      a.addEventListener('mouseenter', () => showTip(a)); a.addEventListener('mouseleave', hideTip);
      a.addEventListener('focus', () => showTip(a)); a.addEventListener('blur', hideTip); a.addEventListener('click', hideTip);
    });
  }

  /* the logo svg is inserted several times with the same gradient id — make each one unique */
  function dedupeSvgIds() {
    const seen = {};
    document.querySelectorAll('svg [id]').forEach((el) => {
      const id = el.id;
      if (!seen[id]) { seen[id] = 1; return; }
      const nid = id + '-' + (++seen[id]); const svg = el.closest('svg');
      el.id = nid;
      svg.querySelectorAll('[fill],[stroke]').forEach((n) => {
        ['fill', 'stroke'].forEach((a) => { if (n.getAttribute(a) === `url(#${id})`) n.setAttribute(a, `url(#${nid})`); });
      });
    });
  }

  function scan() {
    dedupeSvgIds(); stagger(); wave(); initSidebar();
    document.querySelectorAll('.stat-card b').forEach(countStat);
  }

  const start = () => {
    scan();
    let queued = false;
    const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; scan(); }); };
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    // the moment the loading screen starts lifting, play the wave
    new MutationObserver(later).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* 5) smooth fade-out when moving to another page of the site */
  document.addEventListener('click', (e) => {
    if (reduce || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(href)) return;
    let u; try { u = new URL(a.href, location.href); } catch (err) { return; }
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    e.preventDefault();
    document.body.classList.add('page-leave');
    setTimeout(() => { location.href = u.href; }, 260);
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('page-leave'); });
})();
