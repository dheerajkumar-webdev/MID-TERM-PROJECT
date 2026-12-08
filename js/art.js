/* ServiceHub illustrations: original SVG artwork used when a listing or work sample has no uploaded photo.
   App-independent: ServiceArt(categoryId, seed) returns a data URL. The seed changes colours and surroundings. */
(function () {
  const R = (x, y, w, h, f, r = 0, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
  const C = (x, y, r, f, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
  const P = (d, f, e = '') => `<path d="${d}" fill="${f}" ${e}/>`;
  const L = (d, c, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const W = '#ffffff', D = '#254741', M = '#acc1be', S = '#d9e7e5', WOOD = '#b9824f', WOOD2 = '#8f5f36', G = '#3f8f5f', G2 = '#2f7049', SKY = '#bfe0f5', Y = '#f2b53c', RED = '#d9584a';
  /* [wall, floor, accent] */
  const PAL = [['#e0eeec', '#b9d4cf', '#39a694'], ['#f3e8da', '#d8c3a5', '#c0662f'], ['#e2eee6', '#bcd3c3', '#2f8260'], ['#e9eeeb', '#c1d8d4', '#589d91'], ['#f6e5e2', '#dcbcb6', '#b24a52'], ['#e6ebee', '#c3ccd2', '#1f7a8c']];

  const screen = (inner) => R(80, 62, 240, 156, D, 10) + R(90, 72, 220, 136, W, 3) + inner + R(184, 218, 32, 22, M) + R(150, 238, 100, 9, D, 4);
  const SCENE = {
    plumbing: (a) => R(120, 150, 160, 22, W, 8) + P('M135 172h130l-16 42h-98z', W) + R(186, 214, 28, 36, S) + L('M200 150v-42q0-18 22-18h20v20', M, 12) + R(180, 118, 40, 10, M, 5) + P('M242 118q9 14 0 18q-9-4 0-18', '#4aa3df') + L('M120 250v-28h66M214 232h66v18', a, 10),
    electrician: (a) => R(118, 55, 120, 180, W, 8) + R(132, 70, 92, 34, S, 4) + [0, 1, 2].map((i) => R(138 + i * 29, 120, 22, 52, D, 4) + R(142 + i * 29, 126, 14, 20, i === 1 ? RED : G, 3)).join('') + L('M150 172q0 45 -48 50M178 172v78M206 172q0 40 80 46', a, 6) + P('M292 66l-30 52h22l-10 44l42-62h-24l14-34z', Y),
    'ac-repair': (a) => R(80, 62, 240, 74, W, 16) + R(96, 112, 208, 10, S, 5) + R(272, 80, 28, 8, a, 4) + [130, 170, 210, 250].map((x) => L(`M${x} 150q-14 18 0 36t0 36`, '#6fb7e8', 5)).join('') + R(300, 170, 62, 60, S, 8) + C(331, 200, 20, M) + L('M331 182v36M313 200h36', D, 4),
    cleaning: (a) => P('M120 165h70l-8 85h-54z', a) + L('M122 165q33-52 66 0', D, 5) + [[118, 150, 14], [150, 142, 19], [182, 152, 13], [104, 120, 8], [196, 112, 10]].map(([x, y, r]) => C(x, y, r, W, 'opacity=".9"')).join('') + R(238, 140, 50, 110, W, 10) + R(248, 116, 28, 26, a) + P('M240 100h48v18h-34l-14 12z', D) + R(246, 175, 34, 40, S, 4) + L('M335 60v150', WOOD, 8) + P('M308 205h54l12 45h-78z', Y),
    carpentry: (a) => R(60, 190, 280, 22, WOOD, 4) + R(80, 212, 18, 40, WOOD2) + R(302, 212, 18, 40, WOOD2) + R(110, 164, 150, 26, '#d7a56d', 3) + L('M130 172h60M170 181h70', WOOD2, 3) + P('M105 120l120-40l10 22l-120 40z', S) + L('M112 142l8-4l2 9l9-5l2 9l9-5', M, 3) + R(222, 66, 42, 44, a, 12) + L('M300 82v82', WOOD2, 12) + R(274, 68, 52, 24, D, 5),
    painting: (a) => R(60, 45, 190, 205, W) + R(60, 45, 120, 205, a, 0, 'opacity=".85"') + R(180, 45, 34, 150, a, 0, 'opacity=".85"') + R(215, 92, 100, 34, D, 10) + R(220, 96, 90, 26, a, 9) + L('M318 109h20v50h-60v30', M, 6) + R(268, 185, 20, 62, D, 8) + P('M300 205h56l-6 45h-44z', S) + R(300, 200, 56, 12, a, 4),
    appliance: (a) => R(95, 55, 105, 195, W, 12) + L('M95 125h105', S, 4) + R(180, 80, 7, 30, M, 3) + R(180, 140, 7, 50, M, 3) + R(220, 115, 115, 135, W, 12) + R(232, 127, 55, 13, S, 4) + C(315, 134, 8, a) + C(278, 195, 40, M) + C(278, 195, 30, SKY) + P('M250 198q14-12 28 0t28 0q-6 28-28 28t-28-28', a, 'opacity=".7"'),
    maintenance: (a) => P('M80 135l105-80l105 80z', a) + R(105, 132, 160, 118, W) + R(165, 180, 42, 70, WOOD) + R(122, 155, 32, 32, SKY) + R(216, 155, 32, 32, SKY) + L('M285 245l45-70', M, 14) + C(335, 166, 20, M) + C(341, 157, 10, '#f4f8f7') + R(260, 228, 40, 22, D, 4) + L('M270 228v-8h20v8', D, 4),
    'pest-control': (a) => R(100, 120, 72, 130, a, 18) + R(118, 100, 36, 22, D, 4) + L('M154 108h48q22 0 28 22', D, 8) + R(112, 160, 48, 42, W, 6) + [[244, 125], [262, 150], [238, 163], [275, 122], [286, 168], [260, 188]].map(([x, y]) => C(x, y, 5, '#8fd0c0')).join('') + C(310, 225, 17, D) + C(310, 204, 9, D) + L('M295 218l-18-8M295 232l-18 10M325 218l18-8M325 232l18 10M304 197l-8-12M316 197l8-12', D, 3) + L('M284 200l52 52', RED, 6),
    gardening: (a) => R(0, 0, 400, 250, SKY) + C(330, 55, 28, Y) + R(0, 200, 400, 100, '#7cb866') + R(75, 130, 14, 90, WOOD2) + C(82, 120, 44, G) + C(110, 142, 30, G2) + R(165, 175, 90, 38, a, 10) + L('M250 180l48-48', D, 7) + C(188, 218, 20, D) + C(188, 218, 8, M) + C(242, 218, 20, D) + C(242, 218, 8, M) + [300, 325, 350].map((x, i) => L(`M${x} 232v-22`, G2, 4) + C(x, 207, 9, i % 2 ? Y : RED)).join(''),
    'video-editing': (a) => screen(R(98, 80, 204, 76, '#0a2624', 3) + P('M188 98l32 20l-32 20z', W) + [0, 1, 2, 3, 4].map((i) => R(100 + i * 41, 164, 37, 20, i % 2 ? a : M, 3)).join('') + R(100, 190, 150, 8, G, 3) + L('M210 160v42', RED, 3)),
    photography: (a) => R(105, 105, 190, 125, D, 16) + R(135, 88, 62, 22, D, 6) + R(105, 130, 190, 26, a) + C(215, 170, 52, M) + C(215, 170, 40, '#0a2624') + C(215, 170, 24, '#337268') + C(204, 158, 8, W, 'opacity=".8"') + R(262, 114, 20, 11, W, 3) + P('M330 60l8 18l18 8l-18 8l-8 18l-8-18l-18-8l18-8z', Y),
    'photo-editing': (a) => screen(R(98, 80, 160, 120, SKY) + C(225, 105, 14, Y) + P('M98 200l55-70l40 48l25-25l40 47z', G) + P('M178 80v120h80v-120z', a, 'opacity=".28"') + [0, 1, 2, 3].map((i) => L(`M268 ${96 + i * 28}h34`, M, 4) + C(276 + (i * 9) % 22, 96 + i * 28, 6, a)).join('')),
    'graphic-design': (a) => R(75, 60, 170, 185, W, 8) + C(135, 125, 38, a) + R(150, 130, 68, 68, Y, 6, 'opacity=".9"') + P('M110 215l36-62l36 62z', RED, 'opacity=".85"') + [a, Y, RED, G, D].map((c, i) => R(262, 62 + i * 33, 48, 28, c, 5)).join('') + L('M322 240l32-120', WOOD, 11) + P('M350 122l-3-32q18 6 14 35z', D),
    'logo-design': (a) => R(75, 55, 250, 190, W, 10) + [100, 140, 180, 220].map((y) => L(`M75 ${y}h250`, '#ecf4f3', 1.5)).join('') + [125, 175, 225, 275].map((x) => L(`M${x} 55v190`, '#ecf4f3', 1.5)).join('') + P('M200 85l56 32v64l-56 32l-56-32v-64z', a) + C(200, 149, 30, W) + P('M200 128l20 34h-40z', Y) + L('M262 240l60-62', D, 9) + P('M255 248l4-16l12 11z', D),
    'content-writing': (a) => R(105, 45, 165, 210, W, 8) + R(125, 66, 90, 14, a, 4) + [100, 118, 136, 154, 172, 190, 208].map((y, i) => R(125, y, i % 3 === 2 ? 85 : 125, 7, S, 3)).join('') + P('M262 190l70-112l22 14l-70 112l-26 14z', D) + P('M262 190l22 14l-26 14z', Y) + C(78, 214, 26, a) + R(72, 205, 12, 18, W, 3),
    ebook: (a) => R(130, 50, 130, 190, a, 8) + R(130, 50, 16, 190, '#00000033', 4) + R(165, 80, 72, 11, W, 4) + R(165, 100, 52, 7, W, 3, 'opacity=".75"') + C(200, 160, 34, W, 'opacity=".9"') + P('M180 172l20-32l20 32z', a) + R(258, 130, 78, 118, D, 12) + R(265, 141, 64, 92, W, 3) + [155, 169, 183, 197, 211].map((y) => R(273, y, 48, 5, M, 2)).join(''),
    'web-dev': (a) => screen(R(90, 72, 220, 18, S) + [100, 112, 124].map((x, i) => C(x, 81, 4, [RED, Y, G][i])).join('') + R(98, 98, 204, 42, a, 4) + R(110, 110, 80, 8, W, 3) + R(110, 124, 46, 8, Y, 3) + [0, 1, 2].map((i) => R(98 + i * 70, 148, 64, 52, '#eef6f5', 5) + R(106 + i * 70, 180, 48, 5, M, 2) + C(130 + i * 70, 164, 9, a)).join('')),
    'digital-marketing': (a) => R(70, 60, 225, 180, W, 10) + [45, 70, 62, 100, 128].map((h, i) => R(92 + i * 38, 218 - h, 24, h, i === 4 ? a : M, 4)).join('') + L('M95 150l45-22l36 10l78-60', G, 6) + P('M250 72l20-3l-3 21z', G) + P('M300 120l55-30v90l-55-30z', a) + R(278, 120, 26, 30, D, 5) + L('M290 150v30', D, 9),
    'ui-ux': (a) => [[85, a], [165, D], [245, G]].map(([x, c], i) => { const y = i === 1 ? 45 : 68; return R(x, y, 70, 160, D, 13) + R(x + 5, y + 8, 60, 144, W, 8) + R(x + 12, y + 20, 46, 40, c, 6, 'opacity=".85"') + R(x + 12, y + 70, 46, 7, M, 3) + R(x + 12, y + 84, 32, 7, S, 3) + R(x + 12, y + 122, 46, 18, c, 8); }).join(''),
  };

  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const cache = new Map();
  window.ServiceArt = (category, seed = '') => {
    const key = category + '|' + seed;
    if (cache.has(key)) return cache.get(key);
    const h = hash(seed);
    // numbered ids step through colours/layouts so neighbouring listings never look alike
    const digits = String(seed).replace(/\D/g, '');
    const n = digits ? Number(digits.slice(-6)) : h;
    const [wall, floor, a] = PAL[n % PAL.length];
    const draw = SCENE[category] || SCENE.maintenance;
    const flip = n % 2 !== Math.floor(n / 6) % 2 ? 'transform="translate(400 0) scale(-1 1)"' : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">${R(0, 0, 400, 300, wall)}${R(0, 250, 400, 50, floor)}`
      + `<ellipse cx="205" cy="252" rx="140" ry="9" fill="#00000018"/><g ${flip}>${''}${draw(a)}</g></svg>`;
    const url = 'data:image/svg+xml,' + encodeURIComponent(svg);
    cache.set(key, url);
    return url;
  };
})();
