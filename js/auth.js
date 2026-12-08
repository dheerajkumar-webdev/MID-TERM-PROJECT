/* Authentication pages: sign in / sign up (sliding panel) and admin login. */
(function () {
  const { esc } = App;

  const safeNext = (n) => (n && /^(pages|dashboards)\/[\w\-./?=&%#]+$|^index\.html$/.test(decodeURIComponent(n)) ? decodeURIComponent(n) : '');

  const REMEMBER = 'sh_remember';

  function forgotModal(email) {
    const m = App.modal({ title: 'Reset password', size: 'sm', body: `<form id="fp" novalidate>
      <div class="field"><label for="fp-e">Account email</label><input class="input" id="fp-e" name="email" type="email" value="${esc(email)}"></div>
      <div class="field"><label for="fp-p">Registered phone number</label><input class="input" id="fp-p" name="phone" placeholder="03XX-XXXXXXX"></div>
      <div class="field"><label for="fp-n">New password</label><input class="input" id="fp-n" name="next" type="password" autocomplete="new-password"></div>
      <button class="btn btn-primary btn-block" type="submit" data-busy="Saving…">Update password</button></form>` });
    const f = m.el.querySelector('#fp');
    f.onsubmit = (e) => {
      e.preventDefault();
      if (!App.validate(f, { email: [App.V.email], phone: [App.V.phone], next: [App.V.password] })) return;
      App.busy(f.querySelector('button[type=submit]'), async () => {
        try { await API.resetPassword(f.elements.email.value, f.elements.phone.value, f.elements.next.value); m.close(); App.toast('Password updated. Please sign in.', 'success'); }
        catch (err) { App.error(err); }
      });
    };
  }

  function authPage(mode) {
    const qs = App.params();
    const next = safeNext(qs.next);
    if (App.user) { location.replace(next ? App.url(next) : App.dashboardUrl(App.user)); return; }
    const ax = document.getElementById('ax');
    const form = document.getElementById('login-form');
    const signup = document.getElementById('signup-form');

    const setMode = (m) => {
      ax.classList.toggle('is-up', m === 'up');
      document.querySelector('.ax-in').inert = m === 'up';
      document.querySelector('.ax-up').inert = m !== 'up';
      document.title = `${m === 'up' ? 'Sign up' : 'Sign in'} — ServiceHub`;
    };
    document.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
    setMode(mode);

    const saved = localStorage.getItem(REMEMBER);
    if (saved) { form.elements.email.value = saved; form.elements.remember.checked = true; }
    document.getElementById('forgot').onclick = () => forgotModal(form.elements.email.value);
    document.querySelectorAll('[data-social]').forEach((b) => (b.onclick = () => App.toast(`${b.dataset.social} sign-in is not available yet. Please use your email.`, 'info')));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!App.validate(form, { email: [App.V.email], password: [App.V.required('Please enter your password.')] })) return;
      const err = document.getElementById('login-error'); err.hidden = true;
      App.busy(form.querySelector('button[type=submit]'), async () => {
        try {
          const u = await API.auth.login(form.elements.email.value, form.elements.password.value);
          if (form.elements.remember.checked) localStorage.setItem(REMEMBER, u.email); else localStorage.removeItem(REMEMBER);
          App.user = u;
          const wrongDash = next.startsWith('dashboards/') && !next.includes(`${u.role}-dashboard`);
          location.href = next && !wrongDash && u.role !== 'admin' ? App.url(next) : App.dashboardUrl(u);
        } catch (e2) { err.hidden = false; err.querySelector('span').textContent = e2.message; }
      });
    });

    signup.elements.city.innerHTML = '<option value="">Select your city</option>' + ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Hyderabad', 'Quetta', 'Sialkot'].map((c) => `<option>${c}</option>`).join('');
    signup.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!App.validate(signup, {
        name: [App.V.minLen(3, 'Please enter your full name.')], email: [App.V.email], phone: [App.V.phone], city: [App.V.required('Please select your city.')],
        password: [App.V.password], confirm: [App.V.match('password', 'Passwords do not match.')], terms: [App.V.checked('You must accept the terms to continue.')],
      })) return;
      App.busy(signup.querySelector('button[type=submit]'), async () => {
        const v = signup.elements;
        try {
          await API.auth.signupCustomer({ name: v.name.value, email: v.email.value, phone: v.phone.value, city: v.city.value, password: v.password.value });
          await API.auth.login(v.email.value, v.password.value, 'customer');
          sessionStorage.setItem('sh_flash', JSON.stringify({ msg: 'Account created! Welcome to ServiceHub.', type: 'success' }));
          location.href = next && !next.includes('provider-dashboard') ? App.url(next) : App.url('dashboards/customer-dashboard.html');
        } catch (err) { if (err.status === 409) { App.setFieldError(v.email, err.message); v.email.focus(); } else App.error(err); }
      });
    });
  }

  App.page('login', () => authPage('in'));
  App.page('signup', () => authPage('up'));

  /* -------------------------------------------------------------- Admin login */
  App.page('admin-login', () => {
    if (App.user && App.user.role === 'admin') { location.replace(App.url('dashboards/admin-dashboard.html')); return; }
    const form = document.getElementById('admin-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!App.validate(form, { email: [App.V.email], password: [App.V.required('Please enter your password.')] })) return;
      const err = document.getElementById('login-error'); err.hidden = true;
      App.busy(form.querySelector('button[type=submit]'), async () => {
        try { await API.auth.login(form.elements.email.value, form.elements.password.value, 'admin'); location.href = App.url('dashboards/admin-dashboard.html'); }
        catch (e2) { err.hidden = false; err.querySelector('span').textContent = e2.message; }
      });
    });
  });
})();
