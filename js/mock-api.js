/* =========================================================================
   ServiceHub — FAKE / MOCK API
   -------------------------------------------------------------------------
   * Seed data is loaded from /data/*.json with the native Fetch API.
   * All changes are persisted in the browser's LocalStorage.
   * Every API call returns a Promise and has an artificial network delay,
     so loading states can be shown.
   * IMPORTANT: this is a frontend-only academic project. There is NO server,
     NO real authentication and NO real security. Passwords are stored in
     plain text in LocalStorage purely to simulate a login flow.
   ========================================================================= */
(function () {
  'use strict';

  const ROOT = (document.body && document.body.dataset.root) || '';
  const DB_KEY = 'sh_db_v5';
  const SESSION_KEY = 'sh_session_v1';
  const COLLECTIONS = ['users', 'providers', 'services', 'skills', 'bookings', 'reviews',
    'categories', 'notifications', 'messages', 'reports'];

  let db = null;

  /* ---------- helpers ---------- */
  const clone = (o) => (o === undefined ? o : JSON.parse(JSON.stringify(o)));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const now = () => new Date().toISOString().slice(0, 19);
  const uid = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  class ApiError extends Error {
    constructor(message, status = 400) { super(message); this.name = 'ApiError'; this.status = status; }
  }

  function save() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {
      throw new ApiError('Browser storage is full. Try removing some uploaded images or delete old uploads.', 507);
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }

  async function loadSeed() {
    try {
      const entries = await Promise.all(COLLECTIONS.map(async (name) => {
        const res = await fetch(`${ROOT}data/${name}.json`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return [name, await res.json()];
      }));
      return Object.fromEntries(entries);
    } catch (err) {
      // Opened from disk (file://) -> fetch is blocked by the browser. Use bundled copy.
      console.info('[ServiceHub] fetch() of JSON failed (' + err.message + '). Using bundled seed data.');
      if (!window.SEED_DATA) await loadScript(`${ROOT}js/seed-data.js`);
      return clone(window.SEED_DATA);
    }
  }

  /** Seed data was generated around SEED_DATE. Shift every date so the sample data always
      looks "current" (upcoming bookings stay upcoming, recent activity stays recent). */
  const SEED_DATE = new Date('2026-12-01T12:00:00');
  const DATE_KEYS = new Set(['createdAt', 'updatedAt', 'date', 'dueDate', 'submittedAt', 'at']);
  function shiftSeedDates(seed) {
    const today = new Date(); today.setHours(12, 0, 0, 0);
    const days = Math.round((today - SEED_DATE) / 86400000);
    if (!days) return;
    const shift = (s) => {
      const d = new Date(s.length === 10 ? s + 'T12:00:00' : s);
      if (isNaN(d)) return s;
      d.setDate(d.getDate() + days);
      const pad = (n) => String(n).padStart(2, '0');
      const ymd = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      return s.length === 10 ? ymd : `${ymd}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    };
    const walk = (o) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        Object.keys(o).forEach((k) => {
          const v = o[k];
          if (DATE_KEYS.has(k) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) o[k] = shift(v);
          else if (v && typeof v === 'object') walk(v);
        });
      }
    };
    walk(seed);
    // Keep sample history believable: never in the future, and each step after the previous one.
    const limit = now();
    const cap = (v) => (v && v > limit ? limit : v);
    (seed.bookings || []).forEach((b) => {
      b.createdAt = cap(b.createdAt); b.updatedAt = cap(b.updatedAt);
      let last = b.createdAt;
      (b.history || []).forEach((h) => { h.at = cap(h.at); if (h.at < last) h.at = last; last = h.at; });
    });
  }

  /** Wraps a synchronous operation in a fake network request. */
  async function request(fn, delay = 40) {
    await wait(delay);
    const result = fn();
    return clone(result);
  }

  const find = (col, id) => db[col].find((x) => x.id === id);
  const must = (col, id, label = 'Record') => {
    const r = find(col, id);
    if (!r) throw new ApiError(`${label} not found.`, 404);
    return r;
  };

  function session() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
  }
  function currentUser() {
    const s = session();
    if (!s || !db) return null;
    const u = find('users', s.userId);
    if (!u || u.status !== 'active') return null;
    return u;
  }
  function requireUser(roles) {
    const u = currentUser();
    if (!u) throw new ApiError('Please log in to continue.', 401);
    if (roles && !roles.includes(u.role)) throw new ApiError('You do not have permission for this action.', 403);
    return u;
  }
  function safeUser(u) {
    if (!u) return null;
    const { password, ...rest } = u;
    return clone(rest);
  }

  /** Public provider data — private fields (CNIC, address, phone, email) are never exposed. */
  const SAMPLE_PHOTO = {"plumbing": [4, 1, 2], "electrician": [2, 4, 3], "ac-repair": [3, 2, 1], "cleaning": [3, 2, 4], "carpentry": [4, 1, 3], "painting": [4, 2, 1], "appliance": [1, 3, 2], "maintenance": [4, 3, 1], "pest-control": [2, 3, 1], "gardening": [4, 1, 3], "video-editing": [4, 1, 2], "photography": [1, 3, 2], "photo-editing": [1, 2, 3], "graphic-design": [1, 2, 3], "logo-design": [1, 2, 3], "content-writing": [1, 2, 3], "ebook": [1, 2, 3], "web-dev": [1, 2, 3], "digital-marketing": [1, 2, 3], "ui-ux": [1, 2, 3]};
  const SAMPLE_TEXT = {"plumbing": [["Kitchen sink leak fixed", "Replaced a cracked pipe joint under the sink and tested it for leaks."], ["New bathroom fittings", "Installed a new basin mixer, shower set and drain pipes."], ["Blocked drain cleared", "Opened a blocked kitchen drain without breaking any tiles."]], "electrician": [["Main breaker box upgrade", "Replaced old breakers and labelled every circuit for safety."], ["New house wiring", "Completed wiring, switches and sockets for two rooms."], ["UPS and inverter setup", "Connected an inverter with battery backup for lights and fans."]], "ac-repair": [["Split AC deep service", "Cleaned filters and coils to bring back strong cooling."], ["Gas leak repair and refill", "Found the leaking joint, sealed it and refilled the gas."], ["New AC installation", "Mounted indoor and outdoor units with neat pipe work."]], "cleaning": [["Full home deep cleaning", "Cleaned kitchen, bathrooms, floors and windows in one visit."], ["Sofa and carpet shampoo", "Removed stains and dust from a sofa set and two carpets."], ["Move-in cleaning", "Prepared an empty apartment before the family moved in."]], "carpentry": [["Custom wardrobe", "Built and fitted a sliding-door wardrobe to the room size."], ["Kitchen cabinet repair", "Replaced damaged hinges and realigned all cabinet doors."], ["Wooden study table", "Made a study table with drawers from solid wood."]], "painting": [["Bedroom repaint", "Filled cracks and applied two coats of washable paint."], ["Exterior weather coating", "Painted outer walls with weather resistant paint."], ["Feature wall design", "Created a two-tone accent wall for a living room."]], "appliance": [["Washing machine repair", "Replaced a faulty drain pump so the machine empties properly."], ["Refrigerator cooling fix", "Changed the thermostat and restored normal cooling."], ["Microwave repair", "Repaired the heating circuit and tested all settings."]], "maintenance": [["Roof seepage treatment", "Sealed roof cracks and applied a waterproof coating."], ["Seasonal home check-up", "Inspected plumbing, wiring and fittings and fixed small faults."], ["Door and window repair", "Repaired locks, handles and loose window frames."]], "pest-control": [["Termite treatment", "Treated wooden frames and walls against termites."], ["Cockroach control", "Applied gel treatment in the kitchen and storage areas."], ["Mosquito spray", "Sprayed the lawn and drains to reduce mosquitoes."]], "gardening": [["Lawn makeover", "Levelled the ground and planted fresh grass."], ["Hedge trimming", "Shaped hedges and removed dry branches."], ["Balcony garden", "Set up pots, soil and plants on a small balcony."]], "video-editing": [["Wedding highlight film", "Cut hours of footage into a short film with music."], ["YouTube video edit", "Added captions, transitions and sound clean-up."], ["Product promo video", "Edited a short advert for social media."]], "photography": [["Wedding event shoot", "Covered the ceremony and delivered edited photos."], ["Product photo session", "Shot clean product photos for an online store."], ["Corporate headshots", "Took professional portraits for an office team."]], "photo-editing": [["Portrait retouching", "Balanced skin tones and cleaned up the background."], ["Property photo enhancement", "Corrected light and colour for real estate listings."], ["Old photo restoration", "Repaired scratches and faded colours in a family photo."]], "graphic-design": [["Social media post set", "Designed matching posts for a food brand."], ["Event flyer design", "Made a print-ready flyer with clear event details."], ["Brochure layout", "Arranged text and images into a folded brochure."]], "logo-design": [["Cafe logo", "Designed a logo with colour and single-tone versions."], ["Brand identity kit", "Delivered logo, colours, fonts and business card."], ["Mascot logo", "Drew a friendly mascot for a youth brand."]], "content-writing": [["Website copy", "Wrote home, about and service page text."], ["SEO blog articles", "Researched and wrote articles around chosen keywords."], ["Product descriptions", "Wrote short, clear descriptions for an online shop."]], "ebook": [["Ebook layout and design", "Formatted chapters and designed the cover."], ["Recipe ebook", "Arranged recipes and photos into a readable book."], ["Business guide", "Edited and designed a short guide for download."]], "web-dev": [["Business website", "Built a responsive five-page website for a company."], ["Online store setup", "Added product pages, cart and order form."], ["Landing page", "Created a fast single page for a product launch."]], "digital-marketing": [["Social media campaign", "Planned posts and adverts for a month-long campaign."], ["Search ads setup", "Set up keywords, adverts and a daily budget."], ["Page growth plan", "Prepared a content calendar and tracked results."]], "ui-ux": [["Mobile app screens", "Designed the main screens and user flow of an app."], ["Website redesign", "Reworked layout to make booking simpler."], ["Clickable prototype", "Built a prototype for testing with users."]]};

  function publicProvider(p, { includePrivate = false } = {}) {
    if (!p) return null;
    const u = find('users', p.id) || {};
    const out = clone(p);
    // Give every work sample a category and a description so it can be shown with details.
    const cats = [...db.services, ...db.skills].filter((l) => l.providerId === p.id).map((l) => l.categoryId);
    const fallback = cats.length ? cats : [...(p.localCategories || []), ...(p.digitalCategories || [])];
    const used = {};
    out.portfolio = (out.portfolio || []).map((it, i) => {
      const cat = it.cat || fallback[i % (fallback.length || 1)] || 'maintenance';
      const name = (find('categories', cat) || {}).name || 'Service';
      // Built-in samples (no photo, no description) get a title and description that explain the job.
      let { title, description, image } = it;
      if (!image && !description && SAMPLE_PHOTO[cat]) image = `assets/photos/${cat}-${SAMPLE_PHOTO[cat][(used[cat] || 0) % 3]}.jpg`;
      if (!it.image && !description && SAMPLE_TEXT[cat]) { used[cat] = used[cat] || 0; [title, description] = SAMPLE_TEXT[cat][used[cat]++ % 3]; }
      return { ...it, title, image, cat, categoryName: name, description: description || `${name} work completed in ${p.city}.` };
    });
    out.name = u.name; out.avatar = u.avatar || null; out.status = u.status; out.joined = u.createdAt;
    out.badges = badgesFor(p);
    out.verified = out.badges.includes('identity') && out.badges.includes('profile');
    if (!includePrivate) { delete out.cnic; delete out.address; }
    else { out.email = u.email; out.phone = u.phone; }
    return out;
  }
  function badgesFor(p) {
    const b = [];
    if (p.verification.identity === 'approved') b.push('identity');
    if (p.verification.phone === 'approved') b.push('phone');
    if (p.verification.profile === 'approved') b.push('profile');
    return b;
  }
  const collectionFor = (type) => (type === 'digital' || type === 'skill' ? 'skills' : 'services');
  const listingPrice = (l) => (l.type === 'digital' ? l.packages.basic.price : l.price);

  function isListingPublic(l) {
    if (l.status !== 'active') return false;
    const p = find('providers', l.providerId);
    const u = find('users', l.providerId);
    return p && u && p.applicationStatus === 'approved' && u.status === 'active';
  }
  function enrichListing(l) {
    const p = find('providers', l.providerId);
    const u = find('users', l.providerId) || {};
    const c = find('categories', l.categoryId) || {};
    const out = clone(l);
    out.priceFrom = listingPrice(l);
    out.category = { id: c.id, name: c.name, icon: c.icon, hue: c.hue };
    out.provider = p ? {
      id: p.id, name: u.name, avatar: u.avatar || null, title: p.title, city: p.city,
      availability: p.availability, rating: p.rating, responseTime: p.responseTime, applicationStatus: p.applicationStatus,
      verified: badgesFor(p).includes('identity') && badgesFor(p).includes('profile'),
    } : null;
    return out;
  }

  function pushNotification(userId, title, message, type = 'system', link = '') {
    db.notifications.unshift({ id: uid('ntf'), userId, title, message, type, link, read: false, createdAt: now() });
  }
  const admins = () => db.users.filter((u) => u.role === 'admin');

  function recalcRatings(listingId, providerId) {
    const pub = db.reviews.filter((r) => r.status === 'published');
    const l = find('services', listingId) || find('skills', listingId);
    if (l) {
      const rs = pub.filter((r) => r.listingId === listingId).map((r) => r.rating);
      l.rating = rs.length ? +(rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(1) : 0;
      l.reviewsCount = rs.length;
    }
    const p = find('providers', providerId);
    if (p) {
      const rs = pub.filter((r) => r.providerId === providerId).map((r) => r.rating);
      p.rating = rs.length ? +(rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(1) : 0;
      p.reviewsCount = rs.length;
    }
  }
  function recalcPriceFrom(providerId) {
    const p = find('providers', providerId);
    if (!p) return;
    const prices = [...db.services, ...db.skills].filter((l) => l.providerId === providerId && l.status !== 'deleted').map(listingPrice);
    p.priceFrom = prices.length ? Math.min(...prices) : 0;
  }

  function paginate(items, page = 1, perPage = 9) {
    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / perPage));
    const p = Math.min(Math.max(1, +page || 1), pages);
    return { items: items.slice((p - 1) * perPage, p * perPage), total, page: p, pages, perPage };
  }

  function matchesText(text, q) {
    return String(text || '').toLowerCase().includes(q);
  }

  /* =======================================================================
     PUBLIC API
     ======================================================================= */
  const API = {
    ApiError,
    ready: null,

    async init() {
      if (db) return;
      const stored = localStorage.getItem(DB_KEY);
      if (stored) {
        try { db = JSON.parse(stored); } catch { db = null; }
      }
      if (!db || !db.users) {
        const seed = await loadSeed();
        shiftSeedDates(seed);
        db = { ...seed, wishlists: {}, contacts: [],
          settings: { platformName: 'ServiceHub', commission: 10, currency: 'Rs', allowRegistrations: true, maintenance: false },
          meta: { seededAt: now(), version: 1 } };
        save();
      }
    },

    resetPassword(email, phone, next) {
      return request(() => {
        const digits = (v) => String(v || '').replace(/\D/g, '');
        const u = db.users.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
        if (!u || u.role === 'admin' || digits(u.phone) !== digits(phone)) throw new ApiError('Email and phone number do not match any account.', 404);
        u.password = next; save();
      });
    },

    /* ---------- sync helpers (no network delay) ---------- */
    currentUser: () => { const u = currentUser(); return u && { ...safeUser(u), hasProvider: !!find('providers', u.id), canSwitch: !!(u.wasCustomer && find('providers', u.id)) }; },
    /** Switch an account that has a provider profile between customer and provider mode. */
    switchMode(role) {
      const u = currentUser();
      if (!u || u.role === 'admin' || !['customer', 'provider'].includes(role) || !u.wasCustomer || !find('providers', u.id)) return false;
      u.role = role; save();
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: u.id, role, at: now() }));
      return true;
    },
    session,
    isReady: () => !!db,
    categoriesSync: (type) => clone(db.categories.filter((c) => !type || c.type === type)),
    categorySync: (id) => clone(find('categories', id)),
    settingsSync: () => clone(db.settings),
    unreadCount(userId) {
      return db.notifications.filter((n) => n.userId === userId && !n.read).length;
    },
    unreadMessages(userId) {
      return db.messages.filter((c) => c.participants.includes(userId)).reduce((a, c) => a + ((c.unread && c.unread[userId]) || 0), 0);
    },
    wishlistIds(userId) { return clone(db.wishlists[userId] || []); },
    pendingApplicationsSync: () => db.providers.filter((p) => p.applicationStatus === 'pending').length,
    providerStatusSync(id) { const p = find('providers', id); return p ? p.applicationStatus : null; },
    citiesSync() {
      return [...new Set(db.providers.map((p) => p.city))].sort();
    },
    suggestions(q, type = 'all') {
      q = q.trim().toLowerCase();
      if (q.length < 1) return [];
      const out = [];
      db.categories.filter((c) => (type === 'all' || c.type === type) && matchesText(c.name, q))
        .slice(0, 4).forEach((c) => out.push({ kind: 'category', label: c.name, sub: c.type === 'local' ? 'Local service category' : 'Digital skill category', id: c.id, type: c.type, icon: c.icon }));
      const lists = [...(type !== 'digital' ? db.services : []), ...(type !== 'local' ? db.skills : [])];
      lists.filter((l) => isListingPublic(l) && matchesText(l.title, q)).slice(0, 5)
        .forEach((l) => out.push({ kind: 'listing', label: l.title, sub: l.type === 'local' ? 'Local service' : 'Digital skill', id: l.id, type: l.type, icon: (find('categories', l.categoryId) || {}).icon }));
      db.providers.filter((p) => p.applicationStatus === 'approved').forEach((p) => {
        const u = find('users', p.id);
        if (out.length < 10 && u && u.status === 'active' && matchesText(u.name, q)) out.push({ kind: 'provider', label: u.name, sub: p.title, id: p.id, icon: 'user' });
      });
      return out.slice(0, 10);
    },

    /* ---------- AUTH (simulated — not secure!) ---------- */
    auth: {
      login(email, password, role) {
        return request(() => {
          email = String(email || '').trim().toLowerCase();
          const u = db.users.find((x) => x.email.toLowerCase() === email);
          if (!u || u.password !== password) throw new ApiError('Invalid email or password.', 401);
          if (role && u.role !== role) {
            const names = { customer: 'customer', provider: 'provider', admin: 'admin' };
            throw new ApiError(`This account is registered as a ${names[u.role]}. Please use the correct login.`, 403);
          }
          if (u.status !== 'active') throw new ApiError('This account has been suspended. Please contact support.', 403);
          localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: u.id, role: u.role, at: now() }));
          const out = safeUser(u);
          if (u.role === 'provider') out.applicationStatus = (find('providers', u.id) || {}).applicationStatus;
          return out;
        }, 200);
      },
      logout() {
        localStorage.removeItem(SESSION_KEY);
        return Promise.resolve(true);
      },
      signupCustomer(data) {
        return request(() => {
          const email = data.email.trim().toLowerCase();
          if (!db.settings.allowRegistrations) throw new ApiError('New registrations are temporarily disabled by the admin.');
          if (db.users.some((u) => u.email.toLowerCase() === email)) throw new ApiError('An account with this email already exists.', 409);
          const u = { id: uid('usr'), name: data.name.trim(), email, password: data.password, role: 'customer',
            phone: data.phone, city: data.city, status: 'active', createdAt: now(), avatar: null };
          db.users.push(u);
          pushNotification(u.id, 'Welcome to ServiceHub', 'Explore local services and digital experts in one place.', 'system', 'index.html');
          save();
          localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: u.id, role: u.role, at: now() }));
          return safeUser(u);
        }, 700);
      },
      emailExists(email) {
        return request(() => db.users.some((u) => u.email.toLowerCase() === String(email).trim().toLowerCase()), 250);
      },
      /** Multi-step provider application. Creates user + provider profile + initial listings (pending). */
      registerProvider(data) {
        return request(() => {
          const email = data.email.trim().toLowerCase();
          if (!db.settings.allowRegistrations) throw new ApiError('New registrations are temporarily disabled by the admin.');
          const mine = currentUser();
          const upgrade = mine && mine.role === 'customer' && mine.email.toLowerCase() === email && !find('providers', mine.id) ? mine : null;
          if (!upgrade && db.users.some((u) => u.email.toLowerCase() === email)) throw new ApiError('An account with this email already exists.', 409);
          const id = upgrade ? upgrade.id : uid('usr');
          let user = { id, name: data.name.trim(), email, password: data.password, role: 'provider', phone: data.phone,
            city: data.city, status: 'active', createdAt: now(), avatar: data.avatar || null };
          const spec = data.specialization;
          const lc = spec !== 'digital' ? [data.localCategory].filter(Boolean) : [];
          const dc = spec !== 'local' ? [data.digitalCategory].filter(Boolean) : [];
          const provider = {
            id, title: data.title, specialization: spec, localCategories: lc, digitalCategories: dc,
            experience: +data.experience || 0, specializationNote: data.specializationNote || '', description: data.description, qualifications: data.qualifications || '',
            city: data.city, serviceArea: data.serviceArea, availability: 'available', responseTime: '~1 hour',
            completedOrders: 0, rating: 0, reviewsCount: 0, priceFrom: +data.pricing || 0,
            workingDays: data.workingDays || [], workingHours: { from: data.hoursFrom, to: data.hoursTo },
            homeVisit: !!(data.local && data.local.homeVisit), emergency: !!(data.local && data.local.emergency),
            eta: (data.local && data.local.eta) || '', serviceCharges: (data.local && data.local.charges) ? `Rs ${data.local.charges} visit charges` : '',
            skills: (data.digital && data.digital.skills) || [], software: (data.digital && data.digital.software) || [],
            revisionPolicy: (data.digital && data.digital.revisionPolicy) || '',
            portfolio: ((data.digital && data.digital.portfolio) || []).concat((data.local && data.local.images) || [])
              .map((img, i) => ({ id: uid('pf'), title: img.title || `Work sample ${i + 1}`, hue: 260, image: img.image || null })),
            verification: { phone: data.phoneVerified ? 'approved' : 'pending', identity: 'pending', profile: 'pending' },
            applicationStatus: 'pending', rejectionReason: '', cnic: data.cnic, address: data.address, submittedAt: now(),
          };
          if (upgrade) user = Object.assign(upgrade, { name: user.name, phone: user.phone, city: user.city, avatar: user.avatar || upgrade.avatar, role: 'provider', wasCustomer: true });
          else db.users.push(user);
          db.providers.push(provider);
          if (data.local && lc[0]) {
            db.services.push({ id: uid('svc'), type: 'local', providerId: id, categoryId: lc[0], title: data.local.name,
              description: data.local.description, price: +data.local.price, priceUnit: 'starting price', city: data.city,
              serviceArea: data.serviceArea, homeVisit: !!data.local.homeVisit, emergency: !!data.local.emergency,
              eta: data.local.eta || '1–2 hours', workingDays: data.workingDays, workingHours: { from: data.hoursFrom, to: data.hoursTo },
              rating: 0, reviewsCount: 0, orders: 0, status: 'pending', createdAt: now(), images: (data.local.images || []).map((x) => x.image) });
          }
          if (data.digital && dc[0]) {
            db.skills.push({ id: uid('skl'), type: 'digital', providerId: id, categoryId: dc[0], title: data.digital.name,
              description: data.digital.description, packages: data.digital.packages, software: data.digital.software || [],
              city: data.city, rating: 0, reviewsCount: 0, orders: 0, status: 'pending', createdAt: now(), images: (data.digital.portfolio || []).slice(0, 4).map((x) => x.image) });
          }
          pushNotification(id, 'Application submitted', 'Your provider application is pending review. We will notify you once it is approved.', 'verification', 'pages/provider-status.html');
          admins().forEach((a) => pushNotification(a.id, 'New provider application', `${user.name} applied as a ${spec === 'both' ? 'local & digital' : spec} provider.`, 'verification', 'dashboards/admin-dashboard.html#verification'));
          save();
          localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: id, role: 'provider', at: now() }));
          return { user: safeUser(user), provider: publicProvider(provider, { includePrivate: true }) };
        }, 1100);
      },
      changePassword(current, next) {
        return request(() => {
          const u = requireUser();
          if (u.password !== current) throw new ApiError('Current password is incorrect.');
          u.password = next; save();
          return true;
        });
      },
    },

    /* ---------- USERS ---------- */
    users: {
      list(params = {}) {
        return request(() => {
          requireUser(['admin']);
          let items = db.users.slice();
          if (params.role) items = items.filter((u) => u.role === params.role);
          if (params.status) items = items.filter((u) => u.status === params.status);
          if (params.q) { const q = params.q.toLowerCase(); items = items.filter((u) => matchesText(u.name, q) || matchesText(u.email, q)); }
          items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          const res = paginate(items.map(safeUser), params.page, params.perPage || 10);
          return res;
        });
      },
      get(id) {
        return request(() => {
          const me = requireUser();
          if (me.role !== 'admin' && me.id !== id) throw new ApiError('Not allowed.', 403);
          const u = safeUser(must('users', id, 'User'));
          if (u.role === 'provider') u.provider = publicProvider(find('providers', id), { includePrivate: true });
          return u;
        });
      },
      /** Name-only lookup used by chat / reviews — exposes no private data. */
      basic(ids) {
        const map = {};
        ids.forEach((id) => { const u = find('users', id); if (u) map[id] = { id, name: u.name, avatar: u.avatar || null, role: u.role }; });
        return clone(map);
      },
      updateProfile(patch) {
        return request(() => {
          const u = requireUser();
          ['name', 'phone', 'city', 'avatar'].forEach((k) => { if (patch[k] !== undefined) u[k] = patch[k]; });
          if (patch.email && patch.email !== u.email) {
            const e = patch.email.trim().toLowerCase();
            if (db.users.some((x) => x.email.toLowerCase() === e && x.id !== u.id)) throw new ApiError('This email is already in use.');
            u.email = e;
          }
          save();
          return safeUser(u);
        });
      },
      setStatus(id, status) {
        return request(() => {
          const me = requireUser(['admin']);
          const u = must('users', id, 'User');
          if (u.id === me.id) throw new ApiError('You cannot change the status of your own admin account.');
          u.status = status;
          pushNotification(id, status === 'active' ? 'Account activated' : 'Account suspended',
            status === 'active' ? 'Your account is active again.' : 'Your account has been suspended by the admin.', 'system', '');
          save();
          return safeUser(u);
        });
      },
    },

    /* ---------- PROVIDERS ---------- */
    providers: {
      list(params = {}) {
        return request(() => {
          const me = currentUser();
          const isAdmin = me && me.role === 'admin';
          let items = db.providers.filter((p) => {
            const u = find('users', p.id);
            if (!u) return false;
            if (isAdmin && params.admin) return true;
            return p.applicationStatus === 'approved' && u.status === 'active';
          });
          if (params.applicationStatus) items = items.filter((p) => p.applicationStatus === params.applicationStatus);
          if (params.specialization) items = items.filter((p) => p.specialization === params.specialization || (params.specialization !== 'both' && p.specialization === 'both'));
          if (params.city) items = items.filter((p) => p.city === params.city);
          if (params.q) {
            const q = params.q.toLowerCase();
            items = items.filter((p) => matchesText(find('users', p.id).name, q) || matchesText(p.title, q) || [...p.localCategories, ...p.digitalCategories].some((c) => matchesText((find('categories', c) || {}).name, q)));
          }
          const sort = params.sort || 'rating';
          if (sort === 'rating') items.sort((a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount);
          if (sort === 'orders') items.sort((a, b) => b.completedOrders - a.completedOrders);
          if (sort === 'newest') items.sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
          const mapped = items.map((p) => publicProvider(p, { includePrivate: isAdmin && params.admin }));
          return params.page ? paginate(mapped, params.page, params.perPage || 10) : { items: mapped.slice(0, params.limit || mapped.length), total: mapped.length };
        });
      },
      get(id) {
        return request(() => {
          const p = must('providers', id, 'Provider');
          const me = currentUser();
          const isOwnerOrAdmin = me && (me.id === id || me.role === 'admin');
          const u = find('users', id);
          if (!isOwnerOrAdmin && (p.applicationStatus !== 'approved' || !u || u.status !== 'active')) throw new ApiError('This provider profile is not available.', 404);
          const out = publicProvider(p, { includePrivate: isOwnerOrAdmin });
          out.listings = [...db.services, ...db.skills].filter((l) => l.providerId === id && (isOwnerOrAdmin ? l.status !== 'deleted' : isListingPublic(l))).map(enrichListing);
          return out;
        });
      },
      updateMine(patch) {
        return request(() => {
          const u = requireUser(['provider']);
          const p = must('providers', u.id, 'Provider');
          const allowed = ['title', 'specializationNote', 'description', 'experience', 'qualifications', 'serviceArea', 'availability', 'responseTime',
            'workingDays', 'workingHours', 'homeVisit', 'emergency', 'eta', 'serviceCharges', 'skills', 'software', 'revisionPolicy', 'priceFrom'];
          allowed.forEach((k) => { if (patch[k] !== undefined) p[k] = patch[k]; });
          save();
          return publicProvider(p, { includePrivate: true });
        });
      },
      addPortfolio(item) {
        return request(() => {
          const u = requireUser(['provider']);
          const p = must('providers', u.id);
          const it = { id: uid('pf'), title: item.title || 'Work sample', description: item.description || '', cat: item.cat || null, date: now(), hue: 215, image: item.image || null };
          p.portfolio.unshift(it); save();
          return it;
        }, 500);
      },
      removePortfolio(itemId) {
        return request(() => {
          const u = requireUser(['provider']);
          const p = must('providers', u.id);
          p.portfolio = p.portfolio.filter((x) => x.id !== itemId); save();
          return true;
        });
      },
      /** Admin: approve / reject an application. */
      review(id, decision, reason = '', failed = []) {
        return request(() => {
          requireUser(['admin']);
          const p = must('providers', id, 'Provider');
          if (decision === 'approved') {
            p.applicationStatus = 'approved';
            p.verification = { phone: 'approved', identity: 'approved', profile: 'approved' };
            p.rejectionReason = '';
            [...db.services, ...db.skills].filter((l) => l.providerId === id && l.status === 'pending').forEach((l) => { l.status = 'active'; l.approvedAt = now(); });
            pushNotification(id, 'Application approved 🎉', 'Your provider profile is approved. Your listings are now live.', 'verification', 'dashboards/provider-dashboard.html');
          } else {
            p.applicationStatus = 'rejected';
            failed.filter((k) => ['phone', 'identity', 'profile'].includes(k)).forEach((k) => { p.verification[k] = 'rejected'; });
            p.verification.profile = 'rejected';
            p.rejectionReason = reason || 'Application did not meet our requirements.';
            p.reviewedAt = now();
            pushNotification(id, 'Application rejected', p.rejectionReason, 'verification', 'pages/provider-status.html');
          }
          recalcPriceFrom(id);
          save();
          return publicProvider(p, { includePrivate: true });
        });
      },
      setVerification(id, key, value) {
        return request(() => {
          requireUser(['admin']);
          const p = must('providers', id, 'Provider');
          if (!['phone', 'identity', 'profile'].includes(key)) throw new ApiError('Unknown verification check.');
          p.verification[key] = value; save();
          return publicProvider(p, { includePrivate: true });
        }, 250);
      },
      /** Provider sends a rejected application back for review. */
      resubmit() {
        return request(() => {
          const u = requireUser(['provider']);
          const p = must('providers', u.id);
          if (p.applicationStatus !== 'rejected') throw new ApiError('Only a rejected application can be resubmitted.');
          p.applicationStatus = 'pending'; p.rejectionReason = ''; p.submittedAt = now();
          Object.keys(p.verification).forEach((k) => { if (p.verification[k] === 'rejected') p.verification[k] = 'pending'; });
          admins().forEach((a) => pushNotification(a.id, 'Application resubmitted', `${u.name} sent the application for review again.`, 'verification', 'dashboards/admin-dashboard.html#verification'));
          save();
          return publicProvider(p, { includePrivate: true });
        }, 600);
      },
      mine() {
        return request(() => {
          const u = requireUser(['provider']);
          return publicProvider(must('providers', u.id), { includePrivate: true });
        }, 200);
      },
    },

    /* ---------- LISTINGS (services = local, skills = digital) ---------- */
    listings: {
      query(params = {}) {
        return request(() => {
          const type = params.type || 'all';
          let items = [...(type !== 'digital' ? db.services : []), ...(type !== 'local' ? db.skills : [])].filter(isListingPublic);
          const cats = [].concat(params.category || []).filter(Boolean);
          if (cats.length) items = items.filter((l) => cats.includes(l.categoryId));
          if (params.city) items = items.filter((l) => l.city === params.city);
          if (params.q) {
            const q = params.q.trim().toLowerCase();
            items = items.filter((l) => matchesText(l.title, q) || matchesText(l.description, q) ||
              matchesText((find('categories', l.categoryId) || {}).name, q) || matchesText((find('users', l.providerId) || {}).name, q));
          }
          if (params.minPrice) items = items.filter((l) => listingPrice(l) >= +params.minPrice);
          if (params.maxPrice) items = items.filter((l) => listingPrice(l) <= +params.maxPrice);
          if (params.rating) items = items.filter((l) => l.rating >= +params.rating);
          if (params.available) items = items.filter((l) => (find('providers', l.providerId) || {}).availability === 'available');
          if (params.emergency) items = items.filter((l) => l.type === 'local' && l.emergency);
          if (params.homeVisit) items = items.filter((l) => l.type === 'local' && l.homeVisit);
          if (params.verified) items = items.filter((l) => { const p = find('providers', l.providerId); return p && p.verification.identity === 'approved' && p.verification.profile === 'approved'; });
          if (params.maxDelivery) items = items.filter((l) => l.type === 'digital' && l.packages.basic.delivery <= +params.maxDelivery);
          const sorters = {
            popular: (a, b) => b.orders - a.orders,
            rating: (a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount,
            'price-asc': (a, b) => listingPrice(a) - listingPrice(b),
            'price-desc': (a, b) => listingPrice(b) - listingPrice(a),
            newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
          };
          items.sort(sorters[params.sort] || sorters.popular);
          if (params.limit) return { items: items.slice(0, params.limit).map(enrichListing), total: items.length };
          const res = paginate(items, params.page, params.perPage || 9);
          res.items = res.items.map(enrichListing);
          return res;
        });
      },
      get(type, id) {
        return request(() => {
          const l = must(collectionFor(type), id, type === 'digital' ? 'Skill' : 'Service');
          const me = currentUser();
          const canSeeHidden = me && (me.id === l.providerId || me.role === 'admin');
          if (!isListingPublic(l) && !canSeeHidden) throw new ApiError('This listing is not available right now.', 404);
          const out = enrichListing(l);
          out.providerFull = publicProvider(find('providers', l.providerId));
          return out;
        });
      },
      mine() {
        return request(() => {
          const u = requireUser(['provider']);
          return [...db.services, ...db.skills].filter((l) => l.providerId === u.id && l.status !== 'deleted')
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(enrichListing);
        });
      },
      create(type, data) {
        return request(() => {
          const u = requireUser(['provider']);
          const p = must('providers', u.id);
          if (type === 'local' && p.specialization === 'digital') throw new ApiError('Your account is registered for digital skills only.');
          if (type === 'digital' && p.specialization === 'local') throw new ApiError('Your account is registered for local services only.');
          const base = { providerId: u.id, rating: 0, reviewsCount: 0, orders: 0, createdAt: now(), city: p.city,
            status: p.applicationStatus === 'approved' ? 'active' : 'pending', approvedAt: p.applicationStatus === 'approved' ? now() : null, images: data.images || [] };
          let item;
          if (type === 'local') {
            item = { id: uid('svc'), type: 'local', ...base, categoryId: data.categoryId, title: data.title, description: data.description,
              price: +data.price, priceUnit: data.priceUnit || 'starting price', serviceArea: data.serviceArea || p.serviceArea,
              homeVisit: !!data.homeVisit, emergency: !!data.emergency, eta: data.eta || '1–2 hours',
              workingDays: data.workingDays || p.workingDays, workingHours: data.workingHours || p.workingHours };
            db.services.push(item);
            if (!p.localCategories.includes(data.categoryId)) p.localCategories.push(data.categoryId);
          } else {
            item = { id: uid('skl'), type: 'digital', ...base, categoryId: data.categoryId, title: data.title, description: data.description,
              packages: data.packages, software: data.software || [] };
            db.skills.push(item);
            if (!p.digitalCategories.includes(data.categoryId)) p.digitalCategories.push(data.categoryId);
          }
          recalcPriceFrom(u.id);
          save();
          return enrichListing(item);
        }, 600);
      },
      update(type, id, patch) {
        return request(() => {
          const me = requireUser(['provider', 'admin']);
          const l = must(collectionFor(type), id, 'Listing');
          if (me.role === 'provider' && l.providerId !== me.id) throw new ApiError('You can only edit your own listings.', 403);
          const editable = ['title', 'description', 'price', 'priceUnit', 'categoryId', 'serviceArea', 'homeVisit', 'emergency', 'eta',
            'workingDays', 'workingHours', 'packages', 'software', 'images'];
          editable.forEach((k) => { if (patch[k] !== undefined) l[k] = k === 'price' ? +patch[k] : patch[k]; });
          if (patch.status !== undefined) {
            if (me.role === 'provider' && !['active', 'inactive'].includes(patch.status)) throw new ApiError('Invalid status.');
            if (me.role === 'provider' && l.status === 'pending') throw new ApiError('This listing is waiting for admin approval.');
            l.status = patch.status;
          }
          recalcPriceFrom(l.providerId);
          save();
          return enrichListing(l);
        }, 450);
      },
      remove(type, id) {
        return request(() => {
          const me = requireUser(['provider', 'admin']);
          const col = collectionFor(type);
          const l = must(col, id, 'Listing');
          if (me.role === 'provider' && l.providerId !== me.id) throw new ApiError('You can only delete your own listings.', 403);
          db[col] = db[col].filter((x) => x.id !== id);
          Object.keys(db.wishlists).forEach((k) => { db.wishlists[k] = db.wishlists[k].filter((w) => w.id !== id); });
          recalcPriceFrom(l.providerId);
          save();
          return true;
        });
      },
      adminList(type, params = {}) {
        return request(() => {
          requireUser(['admin']);
          let items = db[collectionFor(type)].slice();
          if (params.status) items = items.filter((l) => l.status === params.status);
          if (params.category) items = items.filter((l) => l.categoryId === params.category);
          if (params.q) { const q = params.q.toLowerCase(); items = items.filter((l) => matchesText(l.title, q) || matchesText((find('users', l.providerId) || {}).name, q)); }
          items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          const res = paginate(items, params.page, params.perPage || 10);
          res.items = res.items.map(enrichListing);
          return res;
        });
      },
    },

    /* ---------- CATEGORIES ---------- */
    categories: {
      list(type) {
        return request(() => db.categories.filter((c) => !type || c.type === type).map((c) => {
          const col = c.type === 'local' ? db.services : db.skills;
          return { ...c, count: col.filter((l) => l.categoryId === c.id && isListingPublic(l)).length };
        }), 200);
      },
      save(cat) {
        return request(() => {
          requireUser(['admin']);
          if (!cat.name || !cat.name.trim()) throw new ApiError('Category name is required.');
          if (cat.id && find('categories', cat.id)) {
            Object.assign(find('categories', cat.id), { name: cat.name.trim(), description: cat.description, icon: cat.icon, hue: +cat.hue });
          } else {
            const id = cat.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
            if (find('categories', id)) throw new ApiError('A category with this name already exists.');
            db.categories.push({ id, name: cat.name.trim(), type: cat.type, icon: cat.icon || 'grid', description: cat.description || '', hue: +cat.hue || 260 });
          }
          save();
          return true;
        });
      },
      remove(id) {
        return request(() => {
          requireUser(['admin']);
          const c = must('categories', id, 'Category');
          const used = (c.type === 'local' ? db.services : db.skills).some((l) => l.categoryId === id);
          if (used) throw new ApiError('This category is used by existing listings. Move or delete those listings first.');
          db.categories = db.categories.filter((x) => x.id !== id); save();
          return true;
        });
      },
    },

    /* ---------- BOOKINGS / ORDERS ---------- */
    bookings: {
      create(data) {
        return request(() => {
          const u = requireUser(['customer']);
          const l = must(collectionFor(data.type), data.listingId, 'Listing');
          if (l && l.providerId === u.id) throw new ApiError('You cannot book your own listing.');
          if (!isListingPublic(l)) throw new ApiError('This listing is not accepting bookings right now.');
          const b = { id: uid('bkg'), type: l.type, listingId: l.id, listingTitle: l.title, providerId: l.providerId, customerId: u.id,
            status: 'pending', createdAt: now(), updatedAt: now(), notes: data.notes || '', date: data.date || now().slice(0, 10),
            time: data.time || '—', address: data.address || '', city: l.type === 'local' ? (data.city || l.city) : '',
            package: null, requirements: data.requirements || '', dueDate: null, price: 0, history: [{ status: 'pending', at: now() }] };
          if (l.type === 'local') b.price = l.price;
          else {
            const pk = l.packages[data.package] || l.packages.basic;
            b.package = data.package || 'basic'; b.price = pk.price;
            const due = new Date(); due.setDate(due.getDate() + pk.delivery);
            b.dueDate = due.toISOString().slice(0, 10);
          }
          db.bookings.unshift(b);
          l.orders += 1;
          pushNotification(l.providerId, l.type === 'local' ? 'New booking request' : 'New order received', `${u.name} requested "${l.title}".`, 'booking', 'dashboards/provider-dashboard.html#orders');
          pushNotification(u.id, l.type === 'local' ? 'Booking request sent' : 'Order placed', `Your request for "${l.title}" is pending confirmation.`, 'booking', `pages/booking.html?id=${b.id}`);
          save();
          return b;
        }, 800);
      },
      list(params = {}) {
        return request(() => {
          const me = requireUser();
          let items = db.bookings.slice();
          if (me.role === 'customer') items = items.filter((b) => b.customerId === me.id);
          if (me.role === 'provider') items = items.filter((b) => b.providerId === me.id);
          if (params.type) items = items.filter((b) => b.type === params.type);
          if (params.status) items = items.filter((b) => b.status === params.status);
          if (params.q) {
            const q = params.q.toLowerCase();
            items = items.filter((b) => matchesText(b.listingTitle, q) || matchesText(b.id, q) ||
              matchesText((find('users', b.customerId) || {}).name, q) || matchesText((find('users', b.providerId) || {}).name, q));
          }
          items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          const imgOf = (b) => { const l = find('services', b.listingId) || find('skills', b.listingId); return { listingImage: (l && l.images && l.images[0]) || '', listingCat: (l && l.categoryId) || '' }; };
          const withNames = (arr) => arr.map((b) => ({ ...b, ...imgOf(b),
            customerName: (find('users', b.customerId) || {}).name || 'Deleted user',
            providerName: (find('users', b.providerId) || {}).name || 'Deleted user' }));
          if (!params.page) return withNames(items);
          const res = paginate(items, params.page, params.perPage || 8);
          res.items = withNames(res.items);
          return res;
        });
      },
      get(id) {
        return request(() => {
          const me = requireUser();
          const b = must('bookings', id, 'Booking');
          if (me.role !== 'admin' && me.id !== b.customerId && me.id !== b.providerId) throw new ApiError('You do not have access to this booking.', 403);
          const out = clone(b);
          const l = find('services', b.listingId) || find('skills', b.listingId);
          out.listing = l ? enrichListing(l) : null;
          out.provider = publicProvider(find('providers', b.providerId));
          const cu = find('users', b.customerId);
          out.customer = cu ? { id: cu.id, name: cu.name, avatar: cu.avatar || null, city: cu.city } : null;
          out.review = db.reviews.find((r) => r.bookingId === id) || null;
          return out;
        });
      },
      updateStatus(id, status, reason = '') {
        return request(() => {
          const me = requireUser();
          const b = must('bookings', id, 'Booking');
          const flow = {
            customer: { cancelled: ['pending', 'confirmed'] },
            provider: { confirmed: ['pending'], cancelled: ['pending', 'confirmed'], 'in-progress': ['confirmed'], completed: ['in-progress'] },
          };
          const as = me.id === b.customerId ? 'customer' : me.id === b.providerId ? 'provider' : null;
          if (!as) throw new ApiError('Only the customer or provider of this booking can change it.', 403);
          const allowedFrom = flow[as][status];
          if (!allowedFrom || !allowedFrom.includes(b.status)) throw new ApiError(`Cannot change status from "${b.status}" to "${status}".`);
          b.status = status; b.updatedAt = now();
          b.history = b.history || [];
          b.history.push({ status, at: now(), by: as, reason });
          const labels = { confirmed: 'confirmed', 'in-progress': 'started', completed: 'completed', cancelled: 'cancelled', pending: 'set to pending' };
          const link = `pages/booking.html?id=${b.id}`;
          if (as !== 'customer') pushNotification(b.customerId, `${b.type === 'local' ? 'Booking' : 'Order'} ${labels[status]}`, `"${b.listingTitle}" was ${labels[status]}.${status === 'cancelled' && reason ? ` Reason: ${reason}` : ''}`, 'booking', link);
          if (as !== 'provider') pushNotification(b.providerId, `${b.type === 'local' ? 'Booking' : 'Order'} ${labels[status]}`, `"${b.listingTitle}" was ${labels[status]}${as === 'customer' ? ' by the customer' : ''}.${status === 'cancelled' && reason ? ` Reason: ${reason}` : ''}`, 'booking', link);
          if (status === 'completed') { const p = find('providers', b.providerId); if (p) p.completedOrders += 1; }
          save();
          return clone(b);
        });
      },
    },

    /* ---------- REVIEWS ---------- */
    reviews: {
      list(params = {}) {
        return request(() => {
          let items = db.reviews.slice();
          const me = currentUser();
          if (!(me && me.role === 'admin' && params.admin)) items = items.filter((r) => r.status === 'published');
          if (params.listingId) items = items.filter((r) => r.listingId === params.listingId);
          if (params.providerId) items = items.filter((r) => r.providerId === params.providerId);
          if (params.customerId) items = items.filter((r) => r.customerId === params.customerId);
          if (params.rating) items = items.filter((r) => r.rating === +params.rating);
          if (params.status) items = items.filter((r) => r.status === params.status);
          items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          const decorate = (r) => {
            const c = find('users', r.customerId) || {};
            const l = find('services', r.listingId) || find('skills', r.listingId) || {};
            const pu = find('users', r.providerId) || {};
            return { ...r, customerName: c.name || 'Former user', customerAvatar: c.avatar || null, listingTitle: l.title || 'Removed listing', providerName: pu.name || '' };
          };
          const all = items.map(decorate);
          const summary = { count: items.length, average: items.length ? +(items.reduce((a, r) => a + r.rating, 0) / items.length).toFixed(1) : 0,
            breakdown: [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: items.filter((r) => r.rating === s).length })) };
          if (!params.page) return { items: all, summary };
          const res = paginate(all, params.page, params.perPage || 5);
          res.summary = summary;
          return res;
        });
      },
      create(data) {
        return request(() => {
          const u = requireUser(['customer']);
          const b = must('bookings', data.bookingId, 'Booking');
          if (b.customerId !== u.id) throw new ApiError('You can only review your own bookings.', 403);
          if (b.status !== 'completed') throw new ApiError('You can review a booking only after it is completed.');
          if (db.reviews.some((r) => r.bookingId === b.id)) throw new ApiError('You have already reviewed this booking.');
          const rating = Math.round(+data.rating);
          if (!(rating >= 1 && rating <= 5)) throw new ApiError('Please select a rating between 1 and 5 stars.');
          const r = { id: uid('rev'), listingId: b.listingId, listingType: b.type, providerId: b.providerId, customerId: u.id,
            bookingId: b.id, rating, comment: String(data.comment || '').trim(), status: 'published', createdAt: now() };
          db.reviews.unshift(r);
          recalcRatings(b.listingId, b.providerId);
          pushNotification(b.providerId, `New ${rating}-star review`, `${u.name} reviewed "${b.listingTitle}".`, 'review', 'dashboards/provider-dashboard.html#reviews');
          save();
          return r;
        }, 600);
      },
      pendingForMe() {
        return request(() => {
          const u = requireUser(['customer']);
          return db.bookings.filter((b) => b.customerId === u.id && b.status === 'completed' && !db.reviews.some((r) => r.bookingId === b.id));
        }, 200);
      },
      setStatus(id, status) {
        return request(() => {
          requireUser(['admin']);
          const r = must('reviews', id, 'Review');
          r.status = status;
          recalcRatings(r.listingId, r.providerId); save();
          return r;
        });
      },
      remove(id) {
        return request(() => {
          requireUser(['admin']);
          const r = must('reviews', id, 'Review');
          db.reviews = db.reviews.filter((x) => x.id !== id);
          recalcRatings(r.listingId, r.providerId); save();
          return true;
        });
      },
    },

    /* ---------- WISHLIST ---------- */
    wishlist: {
      toggle(item) {
        return request(() => {
          const u = requireUser(['customer']);
          const list = db.wishlists[u.id] || (db.wishlists[u.id] = []);
          const idx = list.findIndex((w) => w.id === item.id);
          let added;
          if (idx >= 0) { list.splice(idx, 1); added = false; } else { list.unshift({ type: item.type, id: item.id, at: now() }); added = true; }
          save();
          return { added, count: list.length };
        }, 150);
      },
      list() {
        return request(() => {
          const u = requireUser(['customer']);
          return (db.wishlists[u.id] || []).map((w) => {
            if (w.type === 'provider') {
              const p = find('providers', w.id);
              return p ? { kind: 'provider', data: publicProvider(p) } : null;
            }
            const l = find(collectionFor(w.type), w.id);
            return l && isListingPublic(l) ? { kind: 'listing', data: enrichListing(l) } : null;
          }).filter(Boolean);
        });
      },
    },

    /* ---------- MESSAGES ---------- */
    messages: {
      conversations() {
        return request(() => {
          const me = requireUser();
          return db.messages.filter((c) => c.participants.includes(me.id)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((c) => {
            const otherId = c.participants.find((p) => p !== me.id);
            const o = find('users', otherId) || {};
            const last = c.messages[c.messages.length - 1];
            return { id: c.id, other: { id: otherId, name: o.name || 'Former user', avatar: o.avatar || null, role: o.role },
              last: last ? { text: last.text, at: last.at, mine: last.from === me.id } : null, unread: (c.unread && c.unread[me.id]) || 0, updatedAt: c.updatedAt };
          });
        }, 250);
      },
      thread(id) {
        return request(() => {
          const me = requireUser();
          const c = must('messages', id, 'Conversation');
          if (!c.participants.includes(me.id)) throw new ApiError('Not allowed.', 403);
          c.unread = c.unread || {}; c.unread[me.id] = 0; save();
          const otherId = c.participants.find((p) => p !== me.id);
          const o = find('users', otherId) || {};
          return { ...c, other: { id: otherId, name: o.name || 'Former user', avatar: o.avatar || null, role: o.role } };
        }, 200);
      },
      start(otherId) {
        return request(() => {
          const me = requireUser(['customer', 'provider']);
          if (otherId === me.id) throw new ApiError('You cannot message yourself.');
          must('users', otherId, 'User');
          let c = db.messages.find((x) => x.participants.includes(me.id) && x.participants.includes(otherId));
          if (!c) {
            c = { id: uid('cnv'), participants: [me.id, otherId], messages: [], updatedAt: now(), unread: {} };
            db.messages.unshift(c); save();
          }
          return { id: c.id };
        }, 250);
      },
      send(id, text) {
        return request(() => {
          const me = requireUser();
          const c = must('messages', id, 'Conversation');
          if (!c.participants.includes(me.id)) throw new ApiError('Not allowed.', 403);
          text = String(text || '').trim();
          if (!text) throw new ApiError('Message cannot be empty.');
          if (text.length > 1000) throw new ApiError('Message is too long (max 1000 characters).');
          const m = { id: uid('msg'), from: me.id, text, at: now() };
          c.messages.push(m); c.updatedAt = m.at;
          const otherId = c.participants.find((p) => p !== me.id);
          c.unread = c.unread || {}; c.unread[otherId] = (c.unread[otherId] || 0) + 1;
          save();
          return m;
        }, 200);
      },
      /** Simulated reply from the other participant (simulation only). */
      simulateReply(id) {
        return request(() => {
          const me = requireUser();
          const c = must('messages', id, 'Conversation');
          const otherId = c.participants.find((p) => p !== me.id);
          const o = find('users', otherId);
          const replies = o && o.role === 'provider'
            ? ['Thanks for your message! I will get back to you with details shortly.', 'Sure, that works for me. Shall I confirm the booking?', 'Noted! Could you share a photo or more details?', 'Yes, I am available. Let me know your preferred time.']
            : ['Thank you! Looking forward to it.', 'Great, please go ahead.', 'Okay, noted. Thanks!', 'Perfect, see you then.'];
          const m = { id: uid('msg'), from: otherId, text: replies[Math.floor(Math.random() * replies.length)], at: now() };
          c.messages.push(m); c.updatedAt = m.at;
          save();
          return m;
        }, 1400);
      },
    },

    /* ---------- NOTIFICATIONS ---------- */
    notifications: {
      list() {
        return request(() => {
          const me = requireUser();
          return db.notifications.filter((n) => n.userId === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        }, 200);
      },
      markRead(id) {
        return request(() => { const n = find('notifications', id); if (n) n.read = true; save(); return true; }, 80);
      },
      markAll() {
        return request(() => { const me = requireUser(); db.notifications.forEach((n) => { if (n.userId === me.id) n.read = true; }); save(); return true; }, 200);
      },
      remove(id) {
        return request(() => { const me = requireUser(); db.notifications = db.notifications.filter((n) => !(n.id === id && n.userId === me.id)); save(); return true; }, 150);
      },
    },

    /* ---------- REPORTS & CONTACT ---------- */
    reports: {
      create(data) {
        return request(() => {
          const me = requireUser(['customer', 'provider']);
          const target = must('users', data.targetId, 'User');
          if (target.id === me.id) throw new ApiError('You cannot report yourself.');
          const r = { id: uid('rpt'), reporterId: me.id, targetId: target.id, reason: data.reason, details: data.details, status: 'open', createdAt: now() };
          db.reports.unshift(r);
          if (find('providers', target.id)) pushNotification(target.id, 'A complaint was filed', `Reason: ${data.reason}. You can add your side of the story.`, 'report', 'dashboards/provider-dashboard.html#reports');
          admins().forEach((a) => pushNotification(a.id, 'New report submitted', `${me.name} reported ${target.name}: ${data.reason}.`, 'report', 'dashboards/admin-dashboard.html#reports'));
          save();
          return r;
        }, 700);
      },
      list(params = {}) {
        return request(() => {
          requireUser(['admin']);
          let items = db.reports.slice();
          if (params.status) items = items.filter((r) => r.status === params.status);
          return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => ({ ...r,
            reporterName: (find('users', r.reporterId) || {}).name || 'Former user',
            targetName: (find('users', r.targetId) || {}).name || 'Former user',
            targetRole: (find('users', r.targetId) || {}).role }));
        });
      },
      /** Complaints filed against the logged-in provider. The reporter's identity and free text stay private. */
      mine() {
        return request(() => {
          const me = requireUser(['provider']);
          return db.reports.filter((r) => r.targetId === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((r) => ({ id: r.id, reason: r.reason, status: r.status, createdAt: r.createdAt, response: r.response || '', respondedAt: r.respondedAt || '' }));
        });
      },
      respond(id, text) {
        return request(() => {
          const me = requireUser(['provider']);
          const r = must('reports', id, 'Report');
          if (r.targetId !== me.id) throw new ApiError('Not allowed.', 403);
          if (r.status !== 'open') throw new ApiError('This complaint is already closed.');
          r.response = text; r.respondedAt = now();
          admins().forEach((a) => pushNotification(a.id, 'Provider replied to a report', `${me.name} replied: ${text.slice(0, 80)}`, 'report', 'dashboards/admin-dashboard.html#reports'));
          save();
        });
      },
      setStatus(id, status) {
        return request(() => { requireUser(['admin']); const r = must('reports', id, 'Report'); r.status = status; save(); return r; });
      },
    },
    contact: {
      send(data) {
        return request(() => {
          db.contacts.unshift({ id: uid('msg'), ...data, status: 'new', createdAt: now() });
          admins().forEach((a) => pushNotification(a.id, 'New contact message', `${data.name}: ${data.subject}`, 'report', 'dashboards/admin-dashboard.html#reports'));
          save();
          return true;
        }, 700);
      },
      list() { return request(() => { requireUser(['admin']); return db.contacts; }); },
      setStatus(id, status) { return request(() => { requireUser(['admin']); const c = db.contacts.find((x) => x.id === id); if (c) c.status = status; save(); return true; }); },
    },

    /* ---------- STATISTICS ---------- */
    stats: {
      home() {
        return request(() => ({
          providers: db.providers.filter((p) => p.applicationStatus === 'approved').length,
          services: db.services.filter(isListingPublic).length,
          skills: db.skills.filter(isListingPublic).length,
          customers: db.users.filter((u) => u.role === 'customer').length,
          completed: db.providers.reduce((a, p) => a + p.completedOrders, 0),
          cities: new Set(db.providers.map((p) => p.city)).size,
          avgRating: +(db.reviews.reduce((a, r) => a + r.rating, 0) / Math.max(1, db.reviews.length)).toFixed(1),
        }), 150);
      },
      customer() {
        return request(() => {
          const u = requireUser(['customer']);
          const mine = db.bookings.filter((b) => b.customerId === u.id);
          const myReviews = db.reviews.filter((r) => r.customerId === u.id);
          return {
            total: mine.length,
            active: mine.filter((b) => ['pending', 'confirmed', 'in-progress'].includes(b.status)).length,
            completed: mine.filter((b) => b.status === 'completed').length,
            favourites: (db.wishlists[u.id] || []).length,
            avgRating: myReviews.length ? +(myReviews.reduce((a, r) => a + r.rating, 0) / myReviews.length).toFixed(1) : 0,
            reviewsGiven: myReviews.length,
            spending: mine.filter((b) => b.status === 'completed').reduce((a, b) => a + b.price, 0),
          };
        });
      },
      provider() {
        return request(() => {
          const u = requireUser(['provider']);
          const p = must('providers', u.id);
          const mine = db.bookings.filter((b) => b.providerId === u.id);
          const done = mine.filter((b) => b.status === 'completed');
          const commission = db.settings.commission / 100;
          const months = [];
          const d = new Date();
          for (let i = 5; i >= 0; i--) {
            const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
            const key = m.toISOString().slice(0, 7);
            months.push({ label: m.toLocaleString('en', { month: 'short' }), key,
              value: Math.round(done.filter((b) => (b.updatedAt || b.date).slice(0, 7) === key).reduce((a, b) => a + b.price * (1 - commission), 0)) });
          }
          return {
            listings: [...db.services, ...db.skills].filter((l) => l.providerId === u.id).length,
            total: mine.length,
            active: mine.filter((b) => ['pending', 'confirmed', 'in-progress'].includes(b.status)).length,
            pending: mine.filter((b) => b.status === 'pending').length,
            completed: done.length,
            earnings: Math.round(done.reduce((a, b) => a + b.price * (1 - commission), 0)),
            gross: done.reduce((a, b) => a + b.price, 0),
            commission: db.settings.commission,
            rating: p.rating, reviewsCount: p.reviewsCount, months,
          };
        });
      },
      admin() {
        return request(() => {
          requireUser(['admin']);
          const done = db.bookings.filter((b) => b.status === 'completed');
          const commission = db.settings.commission / 100;
          const months = [];
          const d = new Date();
          for (let i = 5; i >= 0; i--) {
            const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
            const key = m.toISOString().slice(0, 7);
            const inMonth = db.bookings.filter((b) => b.createdAt.slice(0, 7) === key);
            months.push({ label: m.toLocaleString('en', { month: 'short' }), key, bookings: inMonth.length,
              revenue: Math.round(done.filter((b) => (b.updatedAt || b.date).slice(0, 7) === key).reduce((a, b) => a + b.price, 0)),
              users: db.users.filter((u) => u.createdAt.slice(0, 7) === key).length });
          }
          const byStatus = ['pending', 'confirmed', 'in-progress', 'completed', 'cancelled'].map((s) => ({ label: s, value: db.bookings.filter((b) => b.status === s).length }));
          const byCategory = db.categories.map((c) => ({ label: c.name, type: c.type, value: db.bookings.filter((b) => {
            const l = find('services', b.listingId) || find('skills', b.listingId); return l && l.categoryId === c.id; }).length })).sort((a, b) => b.value - a.value);
          const byCity = [...new Set(db.providers.map((p) => p.city))].map((city) => ({ label: city, value: db.providers.filter((p) => p.city === city && p.applicationStatus === 'approved').length })).sort((a, b) => b.value - a.value);
          return {
            users: db.users.length,
            providers: db.users.filter((u) => u.role === 'provider').length,
            customers: db.users.filter((u) => u.role === 'customer').length,
            services: db.services.length, skills: db.skills.length,
            bookings: db.bookings.filter((b) => b.type === 'local').length,
            orders: db.bookings.filter((b) => b.type === 'digital').length,
            revenue: done.reduce((a, b) => a + b.price, 0),
            platformEarnings: Math.round(done.reduce((a, b) => a + b.price * commission, 0)),
            pendingApplications: db.providers.filter((p) => p.applicationStatus === 'pending').length,
            openReports: db.reports.filter((r) => r.status === 'open').length,
            reviews: db.reviews.length,
            avgRating: +(db.reviews.reduce((a, r) => a + r.rating, 0) / Math.max(1, db.reviews.length)).toFixed(1),
            months, byStatus, byCategory, byCity,
            recentUsers: db.users.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6).map(safeUser),
            recentBookings: db.bookings.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6).map((b) => ({ ...b,
              customerName: (find('users', b.customerId) || {}).name, providerName: (find('users', b.providerId) || {}).name })),
          };
        });
      },
    },

    /* ---------- SETTINGS ---------- */
    settings: {
      update(patch) {
        return request(() => {
          requireUser(['admin']);
          if (patch.commission !== undefined) {
            const c = +patch.commission;
            if (!(c >= 0 && c <= 50)) throw new ApiError('Commission must be between 0 and 50%.');
            patch.commission = c;
          }
          Object.assign(db.settings, patch); save();
          return db.settings;
        });
      },
    },

    /** Wipes LocalStorage and reloads seed JSON on next init. */
    resetData() {
      localStorage.removeItem(DB_KEY);
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('sh_compare');
      db = null;
      return Promise.resolve(true);
    },
  };

  window.API = API;
})();
