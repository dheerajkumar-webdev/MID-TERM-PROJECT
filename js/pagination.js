/* Reusable pagination component.
   Pagination.render(container, { total, page, perPage, onChange, label }) */
(function () {
  function pageList(page, pages) {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    const out = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(pages - 1, page + 1);
    if (start > 2) out.push('…');
    for (let i = start; i <= end; i++) out.push(i);
    if (end < pages - 1) out.push('…');
    out.push(pages);
    return out;
  }

  window.Pagination = {
    slice(items, page, perPage) {
      const pages = Math.max(1, Math.ceil(items.length / perPage));
      const p = Math.min(Math.max(1, page), pages);
      return { items: items.slice((p - 1) * perPage, p * perPage), page: p, pages, total: items.length, perPage };
    },
    render(container, { total, page, perPage, onChange, label = 'results' }) {
      if (!container) return;
      const pages = Math.max(1, Math.ceil(total / perPage));
      if (!total) { container.innerHTML = ''; return; }
      const from = (page - 1) * perPage + 1;
      const to = Math.min(total, page * perPage);
      container.innerHTML = `
        <div class="pagination">
          <p class="pagination-info">Showing <strong>${from}–${to}</strong> of <strong>${total}</strong> ${label}</p>
          ${pages > 1 ? `<nav class="pagination-nav" aria-label="Pagination">
            <button class="page-btn" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevronLeft')}<span>Prev</span></button>
            ${pageList(page, pages).map((p) => p === '…'
              ? '<span class="page-gap">…</span>'
              : `<button class="page-btn num ${p === page ? 'is-current' : ''}" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`).join('')}
            <button class="page-btn" data-page="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next page"><span>Next</span>${icon('chevronRight')}</button>
          </nav>` : ''}
        </div>`;
      container.querySelectorAll('.page-btn').forEach((b) => b.addEventListener('click', () => {
        const p = +b.dataset.page;
        if (p >= 1 && p <= pages && p !== page) onChange(p);
      }));
    },
  };
})();
