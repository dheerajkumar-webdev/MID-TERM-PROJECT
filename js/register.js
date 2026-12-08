/* Provider multi-step registration (6 steps) + Provider Verification Status page.
   All verification is SIMULATED — no real identity checks happen and no files are uploaded or stored. */
(function () {
  const { esc } = App;

  const CITY_AREAS = {
    Karachi: ['DHA', 'Clifton', 'Gulshan-e-Iqbal', 'North Nazimabad', 'PECHS'], Lahore: ['Gulberg', 'DHA', 'Johar Town', 'Model Town', 'Bahria Town'],
    Islamabad: ['F-7', 'F-10', 'G-11', 'E-11', 'Bahria Enclave'], Rawalpindi: ['Saddar', 'Bahria Town', 'Satellite Town'], Faisalabad: ['Peoples Colony', 'D Ground', 'Madina Town'],
    Multan: ['Cantt', 'Gulgasht', 'Bosan Road'], Peshawar: ['Hayatabad', 'University Town', 'Saddar'], Hyderabad: ['Latifabad', 'Qasimabad', 'Hirabad'],
    Quetta: ['Satellite Town', 'Jinnah Road'], Sialkot: ['Cantt', 'Paris Road'],
  };
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const STEPS = ['Account type', 'Personal info', 'Professional', 'Verification', 'Portfolio', 'Complete'];

  App.page('provider-register', () => {
    const me = App.user && App.user.role === 'customer' && !App.user.hasProvider ? App.user : null;
    if (App.user && !me) {
      const host = document.getElementById('step-host');
      const admin = App.user.role === 'admin';
      host.innerHTML = `<div class="success-box"><div class="ok-ring">${icon('info')}</div><h3>${admin ? 'Admin accounts cannot register as providers' : 'You already have a provider profile'}</h3><a class="btn btn-primary" href="${admin ? App.dashboardUrl(App.user) : App.url('dashboards/provider-dashboard.html')}">Go to ${admin ? 'my' : 'provider'} dashboard</a></div>`;
      return;
    }
    const host = document.getElementById('step-host');
    const stepper = document.getElementById('stepper');
    const D = { specialization: '', workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], hoursFrom: '09:00', hoursTo: '18:00', serviceArea: [], phoneVerified: false, idFront: '', idBack: '', certs: [], localImages: [], portfolio: [], pkg: {} };
    if (me) Object.assign(D, { name: me.name, email: me.email, phone: me.phone || '', city: me.city || '', avatar: me.avatar || null });
    let step = 1, maxStep = 1;
    const hasLocal = () => D.specialization !== 'digital';
    const hasDigital = () => D.specialization !== 'local';

    const drawStepper = () => {
      stepper.innerHTML = STEPS.map((s, i) => `<li class="${i + 1 < step ? 'done' : i + 1 === step ? 'current' : ''}"><i>${i + 1 < step ? icon('check') : i + 1}</i><span>${s}</span></li>`).join('');
      stepper.style.setProperty('--p', `${((step - 1) / (STEPS.length - 1)) * 100}%`);
    };
    const nav = (back = true, next = 'Continue') => `<div class="form-actions">${back ? '<button type="button" class="btn btn-ghost" id="st-back">' + icon('arrowLeft') + ' Back</button>' : '<span></span>'}<button type="submit" class="btn btn-primary" id="st-next" data-busy="Please wait…">${next} ${icon('arrowRight')}</button></div>`;
    const go = (n) => { step = n; maxStep = Math.max(maxStep, n); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const val = (form, name) => (form.elements[name] ? form.elements[name].value.trim() : '');
    const csv = (s) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

    function render() {
      drawStepper();
      host.className = 'card form-card step-' + step;
      [step1, step2, step3, step4, step5, step6][step - 1]();
      const back = document.getElementById('st-back'); if (back) back.onclick = () => { save(false); go(step - 1); };
    }
    let save = () => {};

    /* -------- Step 1: account type */
    function step1() {
      const opts = [['local', 'home', 'Local Service Provider', 'Plumbers, electricians, cleaners and other on-site professionals.'], ['digital', 'layers', 'Digital Skills Provider', 'Designers, editors, writers, developers and online freelancers.'], ['both', 'sparkle', 'Both', 'Offer local home services and digital skills from one profile.']];
      host.innerHTML = `<h2>What would you like to offer?</h2><p class="muted">One provider account, one dashboard — your profile adapts to your choice.</p>
        <form id="f" novalidate><div class="type-grid" role="radiogroup">${opts.map(([v, ic, t, d]) => `<label class="type-card ${D.specialization === v ? 'selected' : ''}"><input type="radio" name="specialization" value="${v}" ${D.specialization === v ? 'checked' : ''}><span class="tc-ic">${icon(ic)}</span><b>${t}</b><small>${d}</small><span class="tc-check">${icon('check')}</span></label>`).join('')}</div>
        <p class="field-error" id="type-err" hidden>Please choose an account type to continue.</p>${nav(false)}</form>`;
      const f = host.querySelector('#f');
      f.querySelectorAll('input').forEach((i) => i.onchange = () => { D.specialization = i.value; document.getElementById('type-err').hidden = true; f.querySelectorAll('.type-card').forEach((c) => c.classList.toggle('selected', c.contains(i) && i.checked)); });
      f.onsubmit = (e) => { e.preventDefault(); if (!D.specialization) { document.getElementById('type-err').hidden = false; return; } go(2); };
    }

    /* -------- Step 2: personal info */
    function step2() {
      host.innerHTML = `<h2>Personal information</h2><p class="muted">Your private details are never shown on your public profile.</p>
        <div class="notice warn">${icon('alert')}<span>Please enter a sample CNIC number, not your real one. Details are saved only in this browser.</span></div>
        <form id="f" novalidate><div class="avatar-up"><div id="av-prev">${D.avatar ? `<img src="${esc(D.avatar)}" alt="Profile preview">` : icon('user')}</div><div><label class="btn btn-outline btn-sm" for="av-file">${icon('upload')}Upload profile picture</label><input type="file" id="av-file" accept="image/*" hidden><small class="hint" id="av-msg">PNG or JPG, optional.</small></div></div>
        <div class="field-row"><div class="field"><label for="p-name">Full name <span class="req">*</span></label><input class="input" id="p-name" name="name" value="${esc(D.name || '')}" autocomplete="name"></div>
          <div class="field"><label for="p-email">Email address <span class="req">*</span></label><input class="input" id="p-email" name="email" type="email" value="${esc(D.email || '')}" autocomplete="email" ${me ? 'readonly' : ''}></div></div>
        <div class="field-row"><div class="field"><label for="p-phone">Phone number <span class="req">*</span></label><input class="input" id="p-phone" name="phone" value="${esc(D.phone || '')}" placeholder="0300-1234567" inputmode="tel"></div>
          <div class="field"><label for="p-cnic">CNIC number <span class="req">*</span></label><input class="input" id="p-cnic" name="cnic" value="${esc(D.cnic || '')}" placeholder="12345-1234567-1" inputmode="numeric" maxlength="15"><small class="hint">13 digits — format 12345-1234567-1</small></div></div>
        <div class="field-row"><div class="field"><label for="p-city">City <span class="req">*</span></label><select class="select" id="p-city" name="city"><option value="">Select city</option>${Object.keys(CITY_AREAS).map((c) => `<option ${D.city === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
          <div class="field"><label for="p-addr">Complete address <span class="req">*</span></label><input class="input" id="p-addr" name="address" value="${esc(D.address || '')}" autocomplete="street-address"></div></div>
        ${me ? '<p class="muted">You will keep the same email and password. You can switch between Customer and Provider from your dashboard.</p>' : `<div class="field-row"><div class="field"><label for="p-pw">Password <span class="req">*</span></label><input class="input" id="p-pw" name="password" type="password" value="${esc(D.password || '')}" autocomplete="new-password"><small class="hint">6+ characters with a letter and a number</small></div>
          <div class="field"><label for="p-pw2">Confirm password <span class="req">*</span></label><input class="input" id="p-pw2" name="confirm" type="password" value="${esc(D.password || '')}" autocomplete="new-password"></div></div>`}${nav()}</form>`;
      const f = host.querySelector('#f');
      f.elements.cnic.addEventListener('input', (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 13); e.target.value = d.length > 12 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d; });
      host.querySelector('#av-file').onchange = async (e) => {
        try { D.avatar = await App.readImage(e.target.files[0], 320); host.querySelector('#av-prev').innerHTML = `<img src="${D.avatar}" alt="Profile preview">`; host.querySelector('#av-msg').textContent = 'Looks good!'; }
        catch (err) { App.toast(err.message, 'error'); }
      };
      save = (full = true) => { ['name', 'email', 'phone', 'cnic', 'city', 'address', 'password'].forEach((k) => (D[k] = val(f, k))); };
      f.onsubmit = (e) => {
        e.preventDefault();
        if (!App.validate(f, { name: [App.V.minLen(3, 'Please enter your full name.')], email: [App.V.email], phone: [App.V.phone], cnic: [App.V.cnic], city: [App.V.required('Please select your city.')], address: [App.V.minLen(10, 'Please enter your complete address.')], ...(me ? {} : { password: [App.V.password], confirm: [App.V.match('password', 'Passwords do not match.')] }) })) return;
        App.busy(document.getElementById('st-next'), async () => {
          if (!me && await API.auth.emailExists(val(f, 'email'))) { App.setFieldError(f.elements.email, 'An account with this email already exists. Try logging in.'); f.elements.email.focus(); return; }
          if (D.city !== val(f, 'city')) D.serviceArea = [];
          save(); go(3);
        });
      };
    }

    /* -------- Step 3: professional */
    function step3() {
      const lc = API.categoriesSync('local'), dc = API.categoriesSync('digital');
      const areas = (CITY_AREAS[D.city] || []).concat(hasDigital() ? ['Online / Remote'] : []);
      host.innerHTML = `<h2>Professional information</h2><p class="muted">Help customers understand your expertise.</p>
        <form id="f" novalidate><div class="field-row">
          ${hasLocal() ? `<div class="field"><label for="c-local">Professional category (local) <span class="req">*</span></label><select class="select" id="c-local" name="localCategory"><option value="">Select category</option>${lc.map((c) => `<option value="${c.id}" ${D.localCategory === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>` : ''}
          ${hasDigital() ? `<div class="field"><label for="c-dig">Professional category (digital) <span class="req">*</span></label><select class="select" id="c-dig" name="digitalCategory"><option value="">Select category</option>${dc.map((c) => `<option value="${c.id}" ${D.digitalCategory === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>` : ''}</div>
        <div class="field-row"><div class="field"><label for="c-title">Professional title <span class="req">*</span></label><input class="input" id="c-title" name="title" value="${esc(D.title || '')}" placeholder="e.g. Certified Plumber / Logo Designer" maxlength="60"></div>
          <div class="field"><label for="c-spec">Specialization <span class="req">*</span></label><input class="input" id="c-spec" name="specializationNote" value="${esc(D.specializationNote || '')}" placeholder="e.g. Kitchen & bathroom fittings" maxlength="80"></div></div>
        <div class="field-row"><div class="field"><label for="c-exp">Experience (years) <span class="req">*</span></label><input class="input" id="c-exp" name="experience" type="number" min="0" max="50" value="${esc(D.experience ?? '')}"></div>
          <div class="field"><label for="c-price">Pricing — starting price (Rs) <span class="req">*</span></label><input class="input" id="c-price" name="pricing" type="number" min="200" step="50" value="${esc(D.pricing || '')}"></div></div>
        <div class="field"><label for="c-desc">Professional description <span class="req">*</span></label><textarea class="input" id="c-desc" name="description" rows="4" maxlength="600" placeholder="Tell customers about your experience, approach and what makes you different.">${esc(D.description || '')}</textarea></div>
        <div class="field"><label for="c-qual">Qualifications <small class="muted">(if relevant)</small></label><input class="input" id="c-qual" name="qualifications" value="${esc(D.qualifications || '')}" placeholder="e.g. NAVTTC certified electrician, BS Computer Science"></div>
        <div class="field"><label>Working days <span class="req">*</span></label><div class="chip-check">${DAYS.map((d) => `<label><input type="checkbox" name="days" value="${d}" ${D.workingDays.includes(d) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div><p class="field-error" id="days-err" hidden>Select at least one working day.</p></div>
        <div class="field-row"><div class="field"><label for="c-from">Working hours — from</label><input class="input" id="c-from" name="hoursFrom" type="time" value="${D.hoursFrom}"></div><div class="field"><label for="c-to">Working hours — to</label><input class="input" id="c-to" name="hoursTo" type="time" value="${D.hoursTo}"></div></div>
        <div class="field"><label>Service area <span class="req">*</span> <small class="muted">${D.city ? `(areas of ${esc(D.city)})` : ''}</small></label><div class="chip-check">${areas.map((a) => `<label><input type="checkbox" name="area" value="${esc(a)}" ${D.serviceArea.includes(a) ? 'checked' : ''}><span>${esc(a)}</span></label>`).join('') || '<span class="muted">Choose a city in the previous step.</span>'}</div><p class="field-error" id="area-err" hidden>Select at least one service area.</p></div>${nav()}</form>`;
      const f = host.querySelector('#f');
      save = () => {
        ['localCategory', 'digitalCategory', 'title', 'specializationNote', 'experience', 'pricing', 'description', 'qualifications', 'hoursFrom', 'hoursTo'].forEach((k) => { if (f.elements[k]) D[k] = val(f, k); });
        D.workingDays = [...f.querySelectorAll('[name=days]:checked')].map((x) => x.value); D.serviceArea = [...f.querySelectorAll('[name=area]:checked')].map((x) => x.value);
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const rules = { title: [App.V.minLen(3, 'Please enter your professional title.')], specializationNote: [App.V.minLen(3, 'Please describe your specialization.')], experience: [App.V.num(0, 50, 'Enter your experience in years (0–50).')], pricing: [App.V.num(200, undefined, 'Enter a starting price of at least Rs 200.')], description: [App.V.minLen(40, 'Please write at least 40 characters about yourself.')], hoursTo: [(v) => (v > f.elements.hoursFrom.value ? '' : 'End time must be after start time.')] };
        if (hasLocal()) rules.localCategory = [App.V.required('Please select a local category.')];
        if (hasDigital()) rules.digitalCategory = [App.V.required('Please select a digital category.')];
        let ok = App.validate(f, rules);
        const days = f.querySelectorAll('[name=days]:checked').length, ar = f.querySelectorAll('[name=area]:checked').length;
        document.getElementById('days-err').hidden = !!days; document.getElementById('area-err').hidden = !!ar;
        if (!days || !ar) ok = false;
        if (!ok) return;
        save(); go(4);
      };
    }

    /* -------- Step 4: verification */
    function step4() {
      host.innerHTML = `<h2>Verification</h2><p class="muted">Verify your phone and attach your documents. Files stay on this device.</p>
        <form id="f" novalidate><div class="verif-grid">
          <section class="vcard"><header>${icon('phone')}<div><h3>Phone verification</h3><small>${esc(D.phone)}</small></div><span class="badge ${D.phoneVerified ? 'ok' : 'warn'}" id="ph-badge">${D.phoneVerified ? 'Verified' : 'Not verified'}</span></header>
            <div id="ph-body">${D.phoneVerified ? `<p class="muted small">${icon('checkCircle')} Phone number verified.</p>` : `<p class="tiny muted">Step 1: tap "Send code". Step 2: type the 6-digit code below and tap Verify.</p><button type="button" class="btn btn-outline btn-sm" id="send-code">Send verification code</button><div id="sms-box"></div><div class="otp-row"><input class="input" id="otp" inputmode="numeric" maxlength="6" placeholder="Enter 6-digit code" aria-label="Verification code" disabled><button type="button" class="btn btn-primary btn-sm" id="verify" disabled>Verify</button></div><p class="field-error" id="otp-err" hidden>Incorrect code. Please try again.</p>`}</div></section>
          <section class="vcard"><header>${icon('shieldCheck')}<div><h3>Identity verification</h3><small>CNIC front & back</small></div><span class="badge warn">Pending review</span></header>
            <div class="file-row"><label class="file-btn">${icon('upload')}<span id="fr-front">${esc(D.idFront || 'CNIC front')}</span><input type="file" name="idFront" accept="image/*" hidden></label><label class="file-btn">${icon('upload')}<span id="fr-back">${esc(D.idBack || 'CNIC back')}</span><input type="file" name="idBack" accept="image/*" hidden></label></div><p class="field-error" id="id-err" hidden>Please add both CNIC images.</p></section>
          <section class="vcard"><header>${icon('award')}<div><h3>Certificates</h3><small>Required: trade, skill or training certificate</small></div><span class="badge warn">Required</span></header>
            <label class="file-btn wide">${icon('upload')}<span id="fr-cert">${D.certs.length ? esc(D.certs.join(', ')) : 'Upload certificate(s)'}</span><input type="file" name="certs" accept="image/*,.pdf" multiple hidden></label><p class="field-error" id="cert-err" hidden>Please upload at least one certificate.</p></section>
          <section class="vcard status"><header>${icon('clock')}<div><h3>Profile verification status</h3><small>What customers will see after review</small></div></header>
            <ul class="vstatus"><li><span>Phone</span><span class="badge ${D.phoneVerified ? 'ok' : 'warn'}" id="vs-phone">${D.phoneVerified ? 'Verified' : 'Pending'}</span></li><li><span>Identity</span><span class="badge warn">Pending</span></li><li><span>Profile approval</span><span class="badge warn">Pending</span></li></ul>
            <p class="tiny muted">Badges appear on your profile only after each check is approved.</p></section></div>${nav()}</form>`;
      const f = host.querySelector('#f');
      f.querySelector('[name=idFront]').onchange = (e) => { D.idFront = e.target.files[0] ? e.target.files[0].name : ''; document.getElementById('fr-front').textContent = D.idFront || 'CNIC front'; };
      f.querySelector('[name=idBack]').onchange = (e) => { D.idBack = e.target.files[0] ? e.target.files[0].name : ''; document.getElementById('fr-back').textContent = D.idBack || 'CNIC back'; };
      f.querySelector('[name=certs]').onchange = (e) => { D.certs = [...e.target.files].map((x) => x.name); document.getElementById('fr-cert').textContent = D.certs.join(', ') || 'Upload certificate(s)'; if (D.certs.length) document.getElementById('cert-err').hidden = true; };
      const sc = f.querySelector('#send-code');
      if (sc) {
        let code = '', timer = null;
        const body = document.getElementById('ph-body'), otp = body.querySelector('#otp'), vb = body.querySelector('#verify');
        sc.onclick = () => {
          code = String(Math.floor(100000 + Math.random() * 900000));
          body.querySelector('#sms-box').innerHTML = `<div class="sms-bubble">${icon('message')}<span>Your ServiceHub code is <b>${code}</b></span></div>`;
          otp.disabled = false; vb.disabled = false; otp.value = ''; otp.focus(); body.querySelector('#otp-err').hidden = true;
          let left = 30; sc.disabled = true; sc.textContent = `Resend code in ${left}s`;
          clearInterval(timer); timer = setInterval(() => { left -= 1; if (!document.body.contains(sc)) return clearInterval(timer); if (left <= 0) { clearInterval(timer); sc.disabled = false; sc.textContent = 'Resend code'; } else sc.textContent = `Resend code in ${left}s`; }, 1000);
        };
        const check = () => {
          if (code && otp.value.trim() === code) { clearInterval(timer); D.phoneVerified = true; document.getElementById('ph-badge').className = 'badge ok'; document.getElementById('ph-badge').textContent = 'Verified'; body.innerHTML = `<p class="muted small">${icon('checkCircle')} Phone number verified.</p>`; const vs = document.getElementById('vs-phone'); vs.className = 'badge ok'; vs.textContent = 'Verified'; App.toast('Phone verified', 'success'); }
          else body.querySelector('#otp-err').hidden = false;
        };
        vb.onclick = check;
        otp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
        otp.oninput = () => { otp.value = otp.value.replace(/\D/g, ''); body.querySelector('#otp-err').hidden = true; };
      }
      save = () => {};
      f.onsubmit = (e) => { e.preventDefault(); const noId = !D.idFront || !D.idBack, noCert = !D.certs.length; document.getElementById('id-err').hidden = !noId; document.getElementById('cert-err').hidden = !noCert; if (noId || noCert) return; go(5); };
    }

    /* -------- Step 5: portfolio / service details */
    function step5() {
      const pk = (k, name, defs) => `<div class="pkg-col"><h4>${name}</h4>
        <div class="field"><label>Price (Rs)</label><input class="input" name="${k}_price" type="number" min="500" step="50" value="${esc(D.pkg[k + '_price'] ?? defs[0])}"></div>
        <div class="field"><label>Delivery (days)</label><input class="input" name="${k}_delivery" type="number" min="1" max="60" value="${esc(D.pkg[k + '_delivery'] ?? defs[1])}"></div>
        <div class="field"><label>Revisions</label><input class="input" name="${k}_revisions" value="${esc(D.pkg[k + '_revisions'] ?? defs[2])}" placeholder="e.g. 2 or Unlimited"></div>
        <div class="field"><label>What's included <small class="muted">(one per line)</small></label><textarea class="input" name="${k}_features" rows="4">${esc(D.pkg[k + '_features'] ?? defs[3])}</textarea></div></div>`;
      host.innerHTML = `<h2>${hasLocal() && hasDigital() ? 'Service & portfolio details' : hasLocal() ? 'Service details' : 'Portfolio & packages'}</h2><p class="muted">Your first listing — you can add more from your dashboard anytime.</p>
        <form id="f" novalidate>
        ${hasLocal() ? `<section class="sub-section"><h3>${icon('home')} Local service</h3>
          <div class="field-row"><div class="field"><label>Service name <span class="req">*</span></label><input class="input" name="l_name" value="${esc(D.l_name || '')}" placeholder="e.g. Leak detection & pipe repair" maxlength="80"></div><div class="field"><label>Service charges (Rs) <span class="req">*</span></label><input class="input" name="l_price" type="number" min="200" step="50" value="${esc(D.l_price || D.pricing || '')}"></div></div>
          <div class="field"><label>Service description <span class="req">*</span></label><textarea class="input" name="l_desc" rows="3" maxlength="500">${esc(D.l_desc || '')}</textarea></div>
          <div class="field-row"><div class="field"><label>Visit / inspection charges (Rs)</label><input class="input" name="l_charges" type="number" min="0" step="50" value="${esc(D.l_charges ?? '500')}"></div>
            <div class="field"><label>Estimated arrival time</label><select class="select" name="l_eta">${['30–45 min', '45–60 min', '1–2 hours', 'Same day'].map((o) => `<option ${D.l_eta === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div></div>
          <div class="toggle-row"><label class="check"><input type="checkbox" name="l_home" ${D.l_home !== false ? 'checked' : ''}><span>Home visit available</span></label><label class="check"><input type="checkbox" name="l_emg" ${D.l_emg ? 'checked' : ''}><span>Emergency service available</span></label></div>
          <div class="field"><label>Photos of your work <small class="muted">(up to 4, shown on your service)</small></label><div class="img-up" id="l-imgs"></div></div></section>` : ''}
        ${hasDigital() ? `<section class="sub-section"><h3>${icon('layers')} Digital skill</h3>
          <div class="field"><label>Skill name <span class="req">*</span></label><input class="input" name="d_name" value="${esc(D.d_name || '')}" placeholder="e.g. Minimal modern logo design" maxlength="80"></div>
          <div class="field"><label>Description <span class="req">*</span></label><textarea class="input" name="d_desc" rows="3" maxlength="500">${esc(D.d_desc || '')}</textarea></div>
          <div class="field-row"><div class="field"><label>Skills & expertise <span class="req">*</span> <small class="muted">(comma separated)</small></label><input class="input" name="d_skills" value="${esc(D.d_skills || '')}" placeholder="Branding, Typography, Social media"></div><div class="field"><label>Software expertise <small class="muted">(comma separated)</small></label><input class="input" name="d_soft" value="${esc(D.d_soft || '')}" placeholder="Photoshop, Figma"></div></div>
          <div class="field"><label>Revision policy</label><input class="input" name="d_rev" value="${esc(D.d_rev || '2 free revisions within 7 days')}"></div>
          <h4 class="mt">Packages <span class="req">*</span></h4><div class="pkg-cols">${pk('basic', 'Basic', ['3000', '3', '1', 'Core deliverable\nFinal files'])}${pk('standard', 'Standard', ['6000', '5', '3', 'Everything in Basic\nSource files\nPriority support'])}${pk('premium', 'Premium', ['10000', '7', 'Unlimited', 'Everything in Standard\nExtended licence\nFast delivery'])}</div>
          <div class="field mt"><label>Photos of your work <small class="muted">(up to 6, shown on your skill)</small></label><div class="img-up" id="d-imgs"></div></div></section>` : ''}${nav()}</form>`;
      const f = host.querySelector('#f');
      const imgUploader = (hostId, list, max) => {
        const box = document.getElementById(hostId); if (!box) return;
        const draw = () => { box.innerHTML = list.map((x, i) => `<div class="img-tile"><img src="${x.image}" alt="${esc(x.title)}"><button type="button" data-i="${i}" aria-label="Remove image">${icon('x')}</button></div>`).join('') + (list.length < max ? `<label class="img-add">${icon('plus')}<span>Add</span><input type="file" accept="image/*" multiple hidden></label>` : '');
          box.querySelectorAll('button[data-i]').forEach((b) => b.onclick = () => { list.splice(+b.dataset.i, 1); draw(); });
          const inp = box.querySelector('input'); if (inp) inp.onchange = async (e) => { for (const file of [...e.target.files].slice(0, max - list.length)) { try { list.push({ image: await App.readImage(file, 520), title: file.name.replace(/\.[^.]+$/, '') }); } catch (err) { App.toast(err.message, 'error'); } } draw(); }; };
        draw();
      };
      imgUploader('l-imgs', D.localImages, 4); imgUploader('d-imgs', D.portfolio, 6);
      save = () => {
        ['l_name', 'l_price', 'l_desc', 'l_charges', 'l_eta', 'd_name', 'd_desc', 'd_skills', 'd_soft', 'd_rev'].forEach((k) => { if (f.elements[k]) D[k] = val(f, k); });
        if (f.elements.l_home) { D.l_home = f.elements.l_home.checked; D.l_emg = f.elements.l_emg.checked; }
        ['basic', 'standard', 'premium'].forEach((k) => ['price', 'delivery', 'revisions', 'features'].forEach((x) => { const el = f.elements[`${k}_${x}`]; if (el) D.pkg[`${k}_${x}`] = el.value; }));
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const rules = {};
        if (hasLocal()) Object.assign(rules, { l_name: [App.V.minLen(5, 'Please enter a service name.')], l_price: [App.V.num(200, undefined, 'Enter a price of at least Rs 200.')], l_desc: [App.V.minLen(30, 'Please describe your service (at least 30 characters).')] });
        if (hasDigital()) {
          Object.assign(rules, { d_name: [App.V.minLen(5, 'Please enter a skill name.')], d_desc: [App.V.minLen(30, 'Please describe your skill (at least 30 characters).')], d_skills: [App.V.minLen(3, 'Add at least one skill.')] });
          ['basic', 'standard', 'premium'].forEach((k) => Object.assign(rules, { [`${k}_price`]: [App.V.num(500, undefined, 'Min Rs 500')], [`${k}_delivery`]: [App.V.num(1, 60, '1–60 days')], [`${k}_revisions`]: [App.V.required('Required')], [`${k}_features`]: [App.V.required('List at least one item')] }));
        }
        if (!App.validate(f, rules)) return;
        if (hasDigital()) { const b = +f.elements.basic_price.value, s = +f.elements.standard_price.value, p = +f.elements.premium_price.value; if (!(b <= s && s <= p)) { App.setFieldError(f.elements.standard_price, 'Prices should increase: Basic ≤ Standard ≤ Premium.'); f.elements.standard_price.focus(); return; } }
        save(); go(6);
      };
    }

    /* -------- Step 6: review & submit, then success */
    function step6() {
      const mask = (c) => c.replace(/^(\d{5})-\d{7}-(\d)$/, '$1-*******-$2');
      const lcName = (API.categorySync(D.localCategory) || {}).name, dcName = (API.categorySync(D.digitalCategory) || {}).name;
      host.innerHTML = `<h2>Review & submit</h2><p class="muted">Check your details. You can go back to edit anything.</p>
        <form id="f" novalidate><div class="review-grid">
          <div class="rv-card"><h4>Account</h4><ul class="kv"><li><span>Type</span><b>${{ local: 'Local Service Provider', digital: 'Digital Skills Provider', both: 'Local + Digital' }[D.specialization]}</b></li><li><span>Name</span><b>${esc(D.name)}</b></li><li><span>Email</span><b>${esc(D.email)}</b></li><li><span>Phone</span><b>${esc(D.phone)} ${D.phoneVerified ? '(verified)' : ''}</b></li><li><span>CNIC</span><b>${esc(mask(D.cnic))}</b></li><li><span>City</span><b>${esc(D.city)}</b></li></ul></div>
          <div class="rv-card"><h4>Professional</h4><ul class="kv"><li><span>Title</span><b>${esc(D.title)}</b></li><li><span>Category</span><b>${esc([lcName, dcName].filter(Boolean).join(' + '))}</b></li><li><span>Experience</span><b>${esc(D.experience)} years</b></li><li><span>Starting price</span><b>${App.money(D.pricing)}</b></li><li><span>Hours</span><b>${App.fmtTime12(D.hoursFrom)} – ${App.fmtTime12(D.hoursTo)}</b></li><li><span>Service area</span><b>${esc(D.serviceArea.join(', '))}</b></li></ul></div>
          <div class="rv-card"><h4>Listing</h4><ul class="kv">${hasLocal() ? `<li><span>Service</span><b>${esc(D.l_name)} · ${App.money(D.l_price)}</b></li>` : ''}${hasDigital() ? `<li><span>Skill</span><b>${esc(D.d_name)}</b></li><li><span>Packages</span><b>${App.money(D.pkg.basic_price)} / ${App.money(D.pkg.standard_price)} / ${App.money(D.pkg.premium_price)}</b></li>` : ''}<li><span>Images</span><b>${D.localImages.length + D.portfolio.length} added</b></li></ul></div></div>
        <div class="field mt"><label class="check"><input type="checkbox" name="terms"><span>I confirm the information is correct and I agree to the verification review.</span></label></div>${nav(true, 'Submit application')}</form>`;
      const f = host.querySelector('#f');
      f.onsubmit = (e) => {
        e.preventDefault();
        if (!App.validate(f, { terms: [App.V.checked('Please confirm to submit your application.')] })) return;
        App.busy(document.getElementById('st-next'), async () => {
          try {
            const payload = { ...D, title: D.title, experience: +D.experience, pricing: +D.pricing };
            if (hasLocal()) payload.local = { name: D.l_name, description: D.l_desc, price: +D.l_price, charges: D.l_charges, homeVisit: D.l_home !== false, emergency: !!D.l_emg, eta: D.l_eta, images: D.localImages };
            if (hasDigital()) {
              const P = (k, name) => ({ name, price: +D.pkg[`${k}_price`], delivery: +D.pkg[`${k}_delivery`], revisions: String(D.pkg[`${k}_revisions`]), features: D.pkg[`${k}_features`].split('\n').map((x) => x.trim()).filter(Boolean) });
              payload.digital = { name: D.d_name, description: D.d_desc, skills: csv(D.d_skills), software: csv(D.d_soft || ''), revisionPolicy: D.d_rev, packages: { basic: P('basic', 'Basic'), standard: P('standard', 'Standard'), premium: P('premium', 'Premium') }, portfolio: D.portfolio };
            }
            await API.auth.registerProvider(payload);
            App.user = API.currentUser();
            success();
          } catch (err) { if (err.status === 409) { App.toast(err.message, 'error'); go(2); } else App.error(err); }
        });
      };
    }

    function success() {
      step = 6; stepper.querySelectorAll('li').forEach((li) => { li.className = 'done'; li.querySelector('i').innerHTML = icon('check'); }); stepper.style.setProperty('--p', '100%');
      host.className = 'card form-card';
      host.innerHTML = `<div class="success-box big"><div class="ok-ring">${icon('check')}</div><h2>Application submitted!</h2><p class="muted">Thanks, ${esc(D.name.split(' ')[0])}. Your provider application is now <span class="badge warn">Pending</span></p>
        <ol class="sim-steps" id="sim"><li class="done">${icon('checkCircle')}<span>Application received</span></li><li id="sim-1">${icon('clock')}<span>Phone check ${D.phoneVerified ? '' : '(not verified)'}</span></li><li id="sim-2">${icon('clock')}<span>Identity review</span></li><li id="sim-3">${icon('clock')}<span>Profile review</span></li></ol>
        <p class="tiny muted">You can follow the review on your application status page.</p>
        <div class="btn-row"><a class="btn btn-primary" href="${App.url('pages/provider-status.html')}">View verification status</a><a class="btn btn-outline" href="${App.url('index.html')}">Back to home</a></div></div>`;
      [['sim-1', D.phoneVerified ? 'done' : 'pending', 700], ['sim-2', 'review', 1500], ['sim-3', 'review', 2300]].forEach(([id, st, t]) => setTimeout(() => { const li = document.getElementById(id); if (!li) return; li.className = st === 'done' ? 'done' : 'review'; li.querySelector('svg').outerHTML = icon(st === 'done' ? 'checkCircle' : 'refresh'); }, t));
    }
    render();
  });

  /* ------------------------------------------------- Verification status */
  App.page('provider-status', async () => {
    const user = App.requireAuth(['provider']);
    if (!user) return;
    const host = document.getElementById('status-host');
    async function load() {
      host.innerHTML = App.skeletons(1);
      try {
        const p = await API.providers.mine();
        const st = p.applicationStatus;
        const vrow = (label, ic, v, desc) => `<li class="vrow ${v}"><span class="vr-ic">${icon(ic)}</span><div><b>${label}</b><small>${desc}</small></div>${App.statusBadge(v === 'approved' ? 'approved' : v === 'rejected' ? 'rejected' : 'pending')}</li>`;
        const banner = { pending: ['warn', 'clock', 'Application pending', 'Our team is reviewing your profile. This usually takes 1–2 working days.'], approved: ['ok', 'checkCircle', 'Application approved', 'Your profile is verified and your listings are live.'], rejected: ['bad', 'alert', 'Application rejected', p.rejectionReason || 'Your application did not meet our requirements.'] }[st];
        host.innerHTML = `<div class="status-banner ${banner[0]}">${icon(banner[1])}<div><h2>${banner[2]}</h2><p>${esc(banner[3])}</p></div>${App.statusBadge(st)}</div>
          <div class="two-col"><section class="card"><h3>Verification checklist</h3><ul class="vlist">${vrow('Phone verification', 'phone', p.verification.phone, { approved: 'Verified', rejected: 'Problem found, see reason above', pending: 'Not verified yet' }[p.verification.phone])}${vrow('Identity verification', 'shieldCheck', p.verification.identity, p.verification.identity === 'rejected' ? 'Problem found with your CNIC' : 'CNIC review')}${vrow('Profile approval', 'award', p.verification.profile, 'Final review by admin')}</ul>
            <p class="tiny muted">Public badges are shown only for checks marked as approved.</p></section>
          <section class="card"><h3>Application summary</h3><ul class="kv"><li><span>Name</span><b>${esc(p.name)}</b></li><li><span>Type</span><b>${{ local: 'Local Service Provider', digital: 'Digital Skills Provider', both: 'Local + Digital' }[p.specialization]}</b></li><li><span>Title</span><b>${esc(p.title)}</b></li><li><span>City</span><b>${esc(p.city)}</b></li><li><span>CNIC</span><b>${esc((p.cnic || '').replace(/^(\d{5})-\d{7}-(\d)$/, '$1-*******-$2'))}</b></li><li><span>Submitted</span><b>${App.fmtDateTime(p.submittedAt)}</b></li></ul></section></div>
          <section class="card"><div class="btn-row">${st === 'rejected' ? `${p.verification.identity === 'rejected' ? '<div class="field"><label for="re-front">New CNIC front photo</label><input class="input" id="re-front" type="file" accept="image/*"></div><div class="field"><label for="re-back">New CNIC back photo</label><input class="input" id="re-back" type="file" accept="image/*"></div>' : ''}<button class="btn btn-primary" data-resubmit>${icon('refresh')}Resubmit application</button>` : ''}${st === 'approved' ? `<a class="btn btn-primary" href="${App.url('dashboards/provider-dashboard.html')}">${icon('grid')}Go to provider dashboard</a>` : `${App.user.canSwitch ? `<a class="btn btn-outline" href="${App.url('dashboards/customer-dashboard.html')}">${icon('user')}Use as customer meanwhile</a>` : `<a class="btn btn-outline" href="${App.url('index.html')}">Back to home</a>`}`}</div></section>`;
        host.querySelectorAll('[data-resubmit]').forEach((b) => b.onclick = () => {
          if ([...host.querySelectorAll('input[type=file]')].some((i) => !i.files.length)) return App.toast('Please add both new CNIC photos first.', 'error');
          App.busy(b, async () => { try { await API.providers.resubmit(); App.toast('Application sent for review.', 'success'); await load(); } catch (err) { App.error(err); } });
        });
      } catch (err) { host.innerHTML = App.errorState(err.message, 'st-retry'); document.getElementById('st-retry').onclick = load; }
    }
    load();
  });
})();
