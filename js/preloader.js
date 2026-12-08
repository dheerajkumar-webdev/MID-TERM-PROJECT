/* Branded preloader — shown during initial load, hidden once the mock API is ready.
   Loading screen: logo fade-in + floating dots, then a circle grows from the top-left
   corner and reveals the page (same motion as the reference video). */
(function () {
  const START = Date.now();
  // First visit of the session = full ~1s loading screen; in-site page changes = quick version.
  let seen = false;
  try { seen = sessionStorage.getItem('sh_pl_seen') === '1'; sessionStorage.setItem('sh_pl_seen', '1'); } catch (e) { /* ignore */ }
  const MIN_TIME = seen ? 380 : 1100;
  const REVEAL_MS = seen ? 650 : 950;
  let hiding = false;

  // logo stroke "draws itself": measure the path so the CSS dash animation fits exactly
  const logoPath = document.querySelector('#preloader .pl-logo svg path');
  if (logoPath && logoPath.getTotalLength) { try { logoPath.parentNode.style.setProperty('--len', Math.ceil(logoPath.getTotalLength()) + 1); } catch (e) { /* ignore */ } }

  // decorative floating dots + reveal ring (pure visuals)
  const decorate = () => {
    const el = document.getElementById('preloader');
    if (!el) return;
    const ring = document.createElement('i'); ring.className = 'pl-ring'; el.appendChild(ring);
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('span');
      d.className = 'pl-dot' + (i % 5 === 0 ? ' bright' : '');
      const s = 2 + Math.random() * 4;
      d.style.cssText = `left:${Math.random() * 100}%;top:${25 + Math.random() * 65}%;width:${s}px;height:${s}px;--d:${3 + Math.random() * 3}s;--s:${(Math.random() * 2).toFixed(2)}s;--dx:${Math.round(Math.random() * 80 - 40)}px`;
      el.appendChild(d);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorate); else decorate();

  window.Preloader = {
    hide() {
      const el = document.getElementById('preloader');
      if (!el || hiding) return;
      hiding = true;
      const delay = Math.max(0, MIN_TIME - (Date.now() - START));
      setTimeout(() => {
        el.style.setProperty('--pl-dur', REVEAL_MS + 'ms');
        el.classList.add('is-hidden', 'is-leaving');
        document.body.classList.remove('is-loading');
        document.body.classList.add('page-enter');
        setTimeout(() => el.remove(), REVEAL_MS + 100);
      }, delay);
    },
    /** Inline spinner for smaller fetch operations. */
    spinner(text = 'Loading…') {
      return `<div class="inline-loader" role="status"><span class="spinner"></span><span>${text}</span></div>`;
    },
  };
  // Safety net: never leave users stuck behind the preloader.
  window.addEventListener('load', () => setTimeout(() => window.Preloader.hide(), 6000));
})();
