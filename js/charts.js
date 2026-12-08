/* Lightweight canvas charts (no chart library). Bar, line and donut. */
(function () {
  const PALETTE = ['#1F8F80', '#3DBBA5', '#22C3A6', '#F5A524', '#F0506E', '#2E9CC0', '#A3B3AF'];

  function setup(canvas, height) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.parentElement.clientWidth || 300;
    const h = height || 240;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '12px "Plus Jakarta Sans", system-ui, sans-serif';
    return { ctx, w, h };
  }
  const fmt = (v) => (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1000 ? Math.round(v / 1000) + 'k' : String(v));
  function niceMax(v) {
    if (v <= 0) return 4;
    const pow = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / pow;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
  }

  function axes(ctx, w, h, pad, max) {
    ctx.strokeStyle = 'rgba(8,30,28,.08)'; ctx.fillStyle = '#8C9B98'; ctx.lineWidth = 1;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (h - pad.t - pad.b) * (1 - i / 4);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillText(fmt(Math.round(max * i / 4)), pad.l - 8, y);
    }
  }

  const registry = new Map();
  function register(canvas, fn) {
    registry.set(canvas, fn); fn();
  }
  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => registry.forEach((fn, c) => { if (document.body.contains(c)) fn(); else registry.delete(c); }), 150);
  });

  window.Charts = {
    PALETTE,
    bar(canvas, { labels, values, color = '#1F8F80', height = 240, prefix = '' }) {
      register(canvas, () => {
        const { ctx, w, h } = setup(canvas, height);
        const pad = { t: 16, r: 12, b: 30, l: 46 };
        const max = niceMax(Math.max(...values, 1));
        axes(ctx, w, h, pad, max);
        const n = values.length;
        const slot = (w - pad.l - pad.r) / n;
        const bw = Math.min(38, slot * 0.55);
        values.forEach((v, i) => {
          const x = pad.l + slot * i + (slot - bw) / 2;
          const bh = (h - pad.t - pad.b) * (v / max);
          const y = h - pad.b - bh;
          const g = ctx.createLinearGradient(0, y, 0, h - pad.b);
          g.addColorStop(0, Array.isArray(color) ? color[i % color.length] : color); g.addColorStop(1, '#3DBBA5');
          ctx.fillStyle = g;
          const r = Math.min(6, bw / 2, bh);
          ctx.beginPath();
          ctx.moveTo(x, h - pad.b); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
          ctx.lineTo(x + bw - r, y); ctx.quadraticCurveTo(x + bw, y, x + bw, y + r); ctx.lineTo(x + bw, h - pad.b);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#8C9B98'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          const lbl = String(labels[i]);
          ctx.fillText(lbl.length > 9 ? lbl.slice(0, 8) + '…' : lbl, x + bw / 2, h - pad.b + 8);
        });
        canvas.setAttribute('aria-label', labels.map((l, i) => `${l}: ${prefix}${values[i]}`).join(', '));
      });
    },
    line(canvas, { labels, series, height = 240 }) {
      register(canvas, () => {
        const { ctx, w, h } = setup(canvas, height);
        const pad = { t: 16, r: 16, b: 30, l: 50 };
        const all = series.flatMap((s) => s.values);
        const max = niceMax(Math.max(...all, 1));
        axes(ctx, w, h, pad, max);
        const n = labels.length;
        const xAt = (i) => pad.l + (w - pad.l - pad.r) * (n === 1 ? 0.5 : i / (n - 1));
        const yAt = (v) => h - pad.b - (h - pad.t - pad.b) * (v / max);
        ctx.fillStyle = '#8C9B98'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        labels.forEach((l, i) => ctx.fillText(l, xAt(i), h - pad.b + 8));
        series.forEach((s, si) => {
          const col = s.color || PALETTE[si];
          const g = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
          g.addColorStop(0, col + '40'); g.addColorStop(1, col + '00');
          ctx.beginPath();
          s.values.forEach((v, i) => (i ? ctx.lineTo(xAt(i), yAt(v)) : ctx.moveTo(xAt(i), yAt(v))));
          ctx.lineTo(xAt(n - 1), h - pad.b); ctx.lineTo(xAt(0), h - pad.b); ctx.closePath();
          ctx.fillStyle = g; ctx.fill();
          ctx.beginPath(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
          s.values.forEach((v, i) => (i ? ctx.lineTo(xAt(i), yAt(v)) : ctx.moveTo(xAt(i), yAt(v))));
          ctx.stroke();
          s.values.forEach((v, i) => { ctx.beginPath(); ctx.fillStyle = '#fff'; ctx.arc(xAt(i), yAt(v), 4, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); });
        });
        canvas.setAttribute('aria-label', series.map((s) => `${s.name}: ` + s.values.join(', ')).join('; '));
      });
    },
    donut(canvas, { labels, values, colors = PALETTE, height = 200, center = '' }) {
      register(canvas, () => {
        const { ctx, w, h } = setup(canvas, height);
        const total = values.reduce((a, b) => a + b, 0) || 1;
        const r = Math.min(w, h) / 2 - 8;
        const cx = w / 2, cy = h / 2;
        let a = -Math.PI / 2;
        values.forEach((v, i) => {
          const da = (v / total) * Math.PI * 2;
          ctx.beginPath(); ctx.strokeStyle = colors[i % colors.length]; ctx.lineWidth = r * 0.32;
          ctx.arc(cx, cy, r * 0.82, a, a + Math.max(0, da - 0.02)); ctx.stroke();
          a += da;
        });
        ctx.fillStyle = '#0A2624'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(center || total, cx, cy - 6);
        ctx.font = '12px "Plus Jakarta Sans", system-ui, sans-serif'; ctx.fillStyle = '#8C9B98';
        ctx.fillText('total', cx, cy + 14);
        canvas.setAttribute('aria-label', labels.map((l, i) => `${l}: ${values[i]}`).join(', '));
      });
    },
    legend(labels, values, colors = PALETTE) {
      return `<ul class="chart-legend">${labels.map((l, i) => `<li><i style="background:${colors[i % colors.length]}"></i><span>${l}</span><b>${values[i]}</b></li>`).join('')}</ul>`;
    },
  };
})();
