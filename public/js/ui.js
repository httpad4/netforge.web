'use strict';

/* Shared page shell: floating icon rail, mobile tab bar, auth modal, toasts, helpers. */

(function () {
  const { icon } = window.NetForgeIcons;

  const NAV_ITEMS = [
    { href: 'index.html', label: 'Home', icon: 'home', page: 'index' },
    { href: 'dashboard.html', label: 'Dashboard', icon: 'grid', page: 'dashboard' },
    { href: 'modules.html', label: 'Modules', icon: 'layers', page: 'modules' },
    { href: 'lesson.html?slug=subnet-calculator-lab', label: 'Labs', icon: 'terminal', page: 'labs' },
    { href: 'glossary.html', label: 'Glossary', icon: 'dictionary', page: 'glossary' },
  ];

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function currentPage() {
    return document.body.getAttribute('data-page') || '';
  }

  function renderAuthNav(container, user) {
    if (!container) return;
    if (!user) {
      container.innerHTML = `<button type="button" class="btn btn-cta-green btn-sm" data-open-auth aria-haspopup="dialog" aria-label="Sign in or create account" title="Sign in or create account">${icon('user')} <span class="btn-auth-label">Sign in</span></button>`;
      return;
    }
    const name = esc(user.display_name || user.username);
    const profileLink = `<a class="user-chip" href="profile.html" aria-label="View your profile" title="${name}">${icon('user')} <span class="btn-auth-label">${name}</span></a>`;
    const signoutBtn = `<button type="button" class="icon-btn" data-signout aria-label="Sign out" title="Sign out">${icon('logout')}</button>`;
    // In the vertical rail, keep the Account button as the bottom-most item.
    container.innerHTML = container.classList.contains('rail-auth')
      ? signoutBtn + profileLink
      : profileLink + signoutBtn;
    container.querySelector('[data-signout]').addEventListener('click', async () => {
      try { await window.NetForgeApi.apiPost('/auth/logout'); } catch (err) {}
      markInternalNavigation();
      window.location.href = '/index.html';
    });
  }

  function activePage() {
    const page = currentPage();
    if (page === 'lesson' || page === 'labs') return 'labs';
    if (page === 'profile' || page === 'certificate') return 'dashboard';
    return page;
  }

  function buildShell() {
    const active = activePage();
    const isAdmin = !!(window.NetForgeAuth && window.NetForgeAuth.user && window.NetForgeAuth.user.is_admin);

    const frame = document.createElement('div');
    frame.className = 'app-frame';
    const canvas = document.createElement('div');
    canvas.className = 'app-canvas';
    frame.appendChild(canvas);

    const brandHTML = `<a class="brand-mark" href="index.html" aria-label="NetForge home">N<span class="brand-dot">.</span></a>`;

    const rail = document.createElement('nav');
    rail.className = 'icon-rail';
    rail.setAttribute('aria-label', 'Primary');
    const railAuth = document.createElement('div');
    railAuth.className = 'shell-auth rail-auth';

    rail.innerHTML = brandHTML + NAV_ITEMS.map((item) => {
      const on = item.page === active;
      return `<a class="rail-link${on ? ' active' : ''}" href="${item.href}" aria-label="${item.label}" title="${item.label}"${on ? ' aria-current="page"' : ''}>${icon(item.icon)}</a>`;
    }).join('');
    const railAdmin = document.createElement('a');
    railAdmin.href = 'admin.html';
    railAdmin.className = 'rail-link admin-link';
    railAdmin.setAttribute('aria-label', 'Admin');
    railAdmin.title = 'Admin';
    railAdmin.hidden = !isAdmin;
    railAdmin.innerHTML = icon('shield');
    rail.appendChild(railAdmin);
    rail.append(railAuth);

    const mobileBar = document.createElement('div');
    mobileBar.className = 'mobile-topbar';
    mobileBar.innerHTML = brandHTML + `<a href="admin.html" class="icon-btn admin-link" aria-label="Admin" title="Admin"${isAdmin ? '' : ' hidden'}>${icon('shield')}</a>`;

    const auth = document.createElement('div');
    auth.className = 'shell-auth';
    auth.id = 'nav-auth';

    const topActions = document.createElement('div');
    topActions.className = 'shell-top-actions';
    const utilities = document.createElement('div');
    utilities.className = 'shell-utilities';
    utilities.innerHTML = `
      <div class="nf-search" id="nf-search">
        <button type="button" class="nf-search__toggle" data-search-toggle aria-label="Search modules and lessons" aria-expanded="false" aria-controls="nf-search-results" title="Search modules...">${icon('search')}</button>
        <input class="nf-search__input" id="nf-search-input" type="search" placeholder="Search modules..." autocomplete="off" spellcheck="false" aria-label="Search modules and lessons" tabindex="-1" />
        <button type="button" class="nf-search__clear" data-search-clear aria-label="Clear search" title="Clear search" hidden tabindex="-1">${icon('close')}</button>
      </div>
      <button type="button" class="nf-theme-toggle" data-theme-toggle aria-label="Switch to dark mode" aria-pressed="false" title="Switch to dark mode">${icon('moon')}</button>`;
    const results = document.createElement('div');
    results.className = 'nf-search__results';
    results.id = 'nf-search-results';
    results.setAttribute('aria-label', 'Search results');
    results.hidden = true;
    topActions.append(utilities, auth, results);

    const content = document.createElement('div');
    content.className = 'app-content';

    canvas.append(rail, mobileBar, topActions, content);

    // Move existing page content into the shared canvas (keeps all DOM hooks).
    const main = document.querySelector('#main');
    if (main) content.appendChild(main);
    const footer = document.querySelector('.site-footer');
    if (footer) content.appendChild(footer);

    const skip = document.querySelector('.skip-link');
    if (skip) { skip.after(frame); } else { document.body.prepend(frame); }

    const tabbar = document.createElement('nav');
    tabbar.className = 'mobile-tabbar';
    tabbar.setAttribute('aria-label', 'Primary mobile');
    tabbar.innerHTML = NAV_ITEMS.map((item) => {
      const on = item.page === active;
      return `<a href="${item.href}"${on ? ' class="active" aria-current="page"' : ''}>${icon(item.icon)}<span>${item.label}</span></a>`;
    }).join('');
    document.body.appendChild(tabbar);
  }

  function toast(message, type = 'info') {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-wrap';
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.setAttribute('role', 'status');
    t.innerHTML = `${icon(type === 'success' ? 'checkCircle' : type === 'error' ? 'alert' : 'info')} <span>${esc(message)}</span>`;
    wrap.appendChild(t);
    setTimeout(() => {
      t.classList.add('toast-out');
      setTimeout(() => t.remove(), 300);
    }, 3600);
  }

  function badgeToast(badges) {
    (badges || []).forEach((b) => toast(`Badge earned: ${b.title}`, 'success'));
  }

  // ---------------------------------------------------------------------
  // Auth modal
  // ---------------------------------------------------------------------
  let modalEl = null;
  let modalHistoryActive = false;

  function buildModal() {
    modalEl = document.createElement('div');
    modalEl.className = 'modal-backdrop';
    modalEl.hidden = true;
    modalEl.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button type="button" class="icon-btn modal-close" data-close-auth aria-label="Close">${icon('close')}</button>
        <h2 id="auth-title" class="modal-title">Sign in to NetForge</h2>
        <div class="tabbar" role="tablist" aria-label="Authentication mode">
          <button type="button" role="tab" class="tab-btn active" data-tab="login" aria-selected="true">Sign in</button>
          <button type="button" role="tab" class="tab-btn" data-tab="register" aria-selected="false">Create account</button>
        </div>
        <div data-tabpanel="login">
          <form class="stack" id="login-form" novalidate>
            <label class="field">
              <span class="field-label">Username or email</span>
              <input name="identifier" type="text" autocomplete="username" required />
            </label>
            <label class="field">
              <span class="field-label">Password</span>
              <input name="password" type="password" autocomplete="current-password" required />
            </label>
            <p class="form-error" hidden></p>
            <button type="submit" class="btn btn-cta-green btn-block">Sign in</button>
          </form>
        </div>
        <div data-tabpanel="register" hidden>
          <form class="stack" id="register-form" novalidate>
            <label class="field">
              <span class="field-label">Username</span>
              <input name="username" type="text" autocomplete="username" required minlength="3" maxlength="20" />
            </label>
            <label class="field">
              <span class="field-label">Email</span>
              <input name="email" type="email" autocomplete="email" required />
            </label>
            <label class="field">
              <span class="field-label">Display name <span class="muted-inline">(optional)</span></span>
              <input name="display_name" type="text" maxlength="40" />
            </label>
            <label class="field">
              <span class="field-label">Password <span class="muted-inline">(8+ characters)</span></span>
              <input name="password" type="password" autocomplete="new-password" required minlength="8" />
            </label>
            <p class="form-error" hidden></p>
            <button type="submit" class="btn btn-cta-green btn-block">Create account &amp; sign in</button>
          </form>
        </div>
      </div>`;

    modalEl.querySelector('[data-close-auth]').addEventListener('click', () => closeAuthModal());
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeAuthModal();
    });

    modalEl.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => setAuthTab(btn.getAttribute('data-tab')));
    });

    modalEl.querySelector('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = modalEl.querySelector('#login-form');
      const errorEl = f.querySelector('.form-error');
      errorEl.hidden = true;
      try {
        await window.NetForgeApi.apiPost('/auth/login', {
          identifier: f.identifier.value.trim(),
          password: f.password.value,
        });
        window.location.reload();
      } catch (err) {
        errorEl.textContent = err.message;
        errorEl.hidden = false;
      }
    });

    modalEl.querySelector('#register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = modalEl.querySelector('#register-form');
      const errorEl = f.querySelector('.form-error');
      errorEl.hidden = true;
      try {
        await window.NetForgeApi.apiPost('/auth/register', {
          username: f.username.value.trim(),
          email: f.email.value.trim(),
          display_name: f.display_name.value.trim(),
          password: f.password.value,
        });
        window.location.reload();
      } catch (err) {
        errorEl.textContent = err.message;
        errorEl.hidden = false;
      }
    });

    document.body.appendChild(modalEl);
  }

  function setAuthTab(tab) {
    modalEl.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    modalEl.querySelector('[data-tabpanel="login"]').hidden = tab !== 'login';
    modalEl.querySelector('[data-tabpanel="register"]').hidden = tab !== 'register';
  }

  function openAuthModal(tab) {
    if (!modalEl) buildModal();
    const wanted = tab === 'login' || tab === 'register' ? tab : null;
    const wasHidden = modalEl.hidden;
    if (wanted) setAuthTab(wanted);
    modalEl.hidden = false;
    if (wasHidden && !modalHistoryActive) {
      try { window.history.pushState({ nfAuthModal: true }, ''); modalHistoryActive = true; } catch (err) {}
    }
    const input = modalEl.querySelector('[data-tabpanel]:not([hidden]) input') || modalEl.querySelector('input');
    if (input) input.focus();
    document.addEventListener('keydown', escClose);
  }

  function closeAuthModal(fromPop) {
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    document.removeEventListener('keydown', escClose);
    if (modalHistoryActive) {
      modalHistoryActive = false;
      if (!fromPop) {
        try { window.history.back(); } catch (err) {}
      }
    }
  }

  function escClose(e) {
    if (e.key === 'Escape') closeAuthModal();
  }

  // Browser/app Back closes the dialog first instead of leaving the page.
  window.addEventListener('popstate', () => {
    if (modalEl && !modalEl.hidden) closeAuthModal(true);
  });

  /* Open the auth dialog from any [data-open-auth] control */
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open-auth]');
    if (!opener) return;
    e.preventDefault();
    openAuthModal(opener.getAttribute('data-tab-reg'));
  });

  // ---------------------------------------------------------------------
  // Auth state
  // ---------------------------------------------------------------------
  async function loadMe() {
    try {
      const user = await window.NetForgeApi.apiGet('/auth/me');
      window.NetForgeAuth = { user, loaded: true };
    } catch (err) {
      window.NetForgeAuth = { user: null, loaded: true };
    }
    renderAuthNav(document.querySelector('#nav-auth'), window.NetForgeAuth.user);
    renderAuthNav(document.querySelector('.rail-auth'), window.NetForgeAuth.user);
    const isAdmin = !!(window.NetForgeAuth.user && window.NetForgeAuth.user.is_admin);
    document.querySelectorAll('.admin-link').forEach((el) => { el.hidden = !isAdmin; });
    document.dispatchEvent(new CustomEvent('nf:authchange'));
  }

  function requireAuthPage() {
    return new Promise((resolve) => {
      const check = () => {
        if (window.NetForgeAuth && window.NetForgeAuth.loaded) {
          resolve(Boolean(window.NetForgeAuth.user));
        }
      };
      if (window.NetForgeAuth && window.NetForgeAuth.loaded) return check();
      document.addEventListener('nf:authchange', check, { once: false });
      check();
    });
  }

  function fmtDate(s) {
    if (!s) return '';
    const d = new Date((s || '').replace(' ', 'T') + 'Z');
    if (Number.isNaN(d.getTime())) return s;
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function fmtDateTime(s) {
    if (!s) return '';
    const d = new Date((s || '').replace(' ', 'T') + 'Z');
    if (Number.isNaN(d.getTime())) return s;
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function relativeTime(s) {
    if (!s) return '';
    const d = new Date((s || '').replace(' ', 'T') + 'Z');
    const diff = Date.now() - d.getTime();
    const mins = Math.round(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.round(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return fmtDate(s);
  }

  // ---------------------------------------------------------------------
  // Client-side study activity (powers the dashboard's 7-day learning chart)
  // ---------------------------------------------------------------------
  const STUDY_KEY = 'nf-study-seconds';
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function readStudySeconds() {
    try { return JSON.parse(localStorage.getItem(STUDY_KEY) || '{}') || {}; }
    catch (err) { return {}; }
  }

  function localDayKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function trackStudyTick() {
    if (document.visibilityState !== 'visible') return;
    const store = readStudySeconds();
    const key = localDayKey();
    store[key] = (Number(store[key]) || 0) + 15;
    try { localStorage.setItem(STUDY_KEY, JSON.stringify(store)); } catch (err) {}
  }

  function getWeeklyHours() {
    const store = readStudySeconds();
    const today = new Date();
    const mondayOffset = (today.getDay() + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - mondayOffset);
    let hasLocal = false;
    const hours = WEEKDAYS.map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const secs = Number(store[localDayKey(d)]) || 0;
      if (secs > 0) hasLocal = true;
      return Math.max(0, Math.round((secs / 3600) * 10) / 10);
    });
    return { days: WEEKDAYS, hours, hasLocal };
  }

  // ---------------------------------------------------------------------
  // Loading overlay (full-screen, reusable)
  // ---------------------------------------------------------------------
  const LOADER_DURATION_MS = 3000;

  let loaderEl = null;
  let loaderHideTimer = null;
  let loaderDurationTimer = null;

  function loaderMarkup() {
    return `
      <div class="nf-loader__bg" aria-hidden="true">
        <svg class="nf-loader__topo nf-loader__topo--tr" viewBox="0 0 320 260" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M34 52h72l34 34 58-58h64" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M140 86l38 38h70M106 52v56l34 44M242 28v44l-32 32" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="34" cy="52" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="106" cy="52" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="140" cy="86" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="198" cy="28" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="262" cy="28" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="242" cy="72" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="210" cy="104" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="248" cy="124" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="178" cy="124" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="140" cy="152" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="106" cy="108" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
        </svg>
        <svg class="nf-loader__topo nf-loader__topo--bl" viewBox="0 0 320 260" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M40 210h70l40-40 52 52h78" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M150 170l-34-34H58M202 222l34-34v-52M110 210v-44" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="40" cy="210" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="110" cy="210" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="110" cy="166" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="150" cy="170" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="116" cy="136" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="58" cy="136" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="202" cy="222" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="236" cy="188" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="236" cy="136" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="280" cy="222" r="4.5" fill="#fff" stroke="currentColor" stroke-width="1.5"/>
        </svg>
      </div>
      <div class="nf-loader__center" role="status" aria-live="polite" aria-atomic="true">
        <div class="nf-loader__badge" aria-hidden="true">
          <span class="nf-loader__badge-n">N</span><span class="nf-loader__badge-dot">.</span>
        </div>
        <div class="nf-loader__wordmark">NetForge</div>
        <div class="nf-loader__spinner" aria-hidden="true">
          <svg class="nf-loader__ring" viewBox="0 0 72 72" focusable="false">
            <circle class="nf-loader__ring-track" cx="36" cy="36" r="31"></circle>
            <circle class="nf-loader__ring-arc" cx="36" cy="36" r="31"></circle>
          </svg>
          <svg class="nf-loader__node-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">
            <circle cx="6" cy="6" r="2.2" fill="currentColor" stroke="none"></circle>
            <circle cx="18" cy="7" r="2.2" fill="currentColor" stroke="none"></circle>
            <circle cx="12" cy="18" r="2.2" fill="currentColor" stroke="none"></circle>
            <path d="M8 7.2 10.2 15.8M15.9 8.9 13.7 15.8M8.2 6.3l7.6.6"></path>
          </svg>
        </div>
        <p class="nf-loader__status" id="nf-loader-status">Initializing network modules...</p>
      </div>`;
  }

  function ensureLoader() {
    if (loaderEl && document.body.contains(loaderEl)) return loaderEl;
    loaderEl = document.getElementById('nf-loader');
    if (!loaderEl) {
      loaderEl = document.createElement('div');
      loaderEl.id = 'nf-loader';
      loaderEl.className = 'nf-loader';
      loaderEl.innerHTML = loaderMarkup();
      // Insert as first element so it covers immediately.
      const parent = document.body || document.documentElement;
      parent.insertBefore(loaderEl, parent.firstChild);
    }
    return loaderEl;
  }

  function showLoader(statusText) {
    const el = ensureLoader();
    if (statusText) setLoaderStatus(statusText);
    el.classList.remove('is-hidden');
    el.setAttribute('aria-busy', 'true');
    clearTimeout(loaderHideTimer);
    clearTimeout(loaderDurationTimer);
    // Fixed 3s display: avoids flashing on fast loads and always dismisses
    // even if an initial API request hangs or fails.
    loaderDurationTimer = setTimeout(() => {
      hideLoader();
    }, LOADER_DURATION_MS);
    return el;
  }

  function setLoaderStatus(statusText) {
    if (!loaderEl) return; // no active loader (e.g. internal navigation)
    if (typeof statusText === 'string' && statusText) {
      const s = document.getElementById('nf-loader-status');
      if (s) s.textContent = statusText;
    }
  }

  function hideLoader() {
    const el = loaderEl || document.getElementById('nf-loader');
    if (!el || el.classList.contains('is-hidden')) return;
    clearTimeout(loaderHideTimer);
    clearTimeout(loaderDurationTimer);
    el.setAttribute('aria-busy', 'false');
    // Fade then remove from layout flow.
    el.classList.add('is-hidden');
    loaderHideTimer = setTimeout(() => {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      loaderEl = null;
    }, 320);
  }

  function markPageReady(statusText) {
    if (statusText) setLoaderStatus(statusText);
    // update status only; showLoader's 3s timer controls dismissal
  }

  // Only site entry and login/register reloads show the 3s boot loader.
  // Same-tab internal link clicks (navigation bar, in-page links) mark the
  // next load so the destination skips the overlay.
  const INTERNAL_NAV_KEY = 'nf-internal-nav';

  function markInternalNavigation() {
    try { sessionStorage.setItem(INTERNAL_NAV_KEY, '1'); } catch (err) {}
  }

  function wasInternalNavigation() {
    try {
      if (sessionStorage.getItem(INTERNAL_NAV_KEY) === '1') {
        sessionStorage.removeItem(INTERNAL_NAV_KEY);
        return true;
      }
    } catch (err) {}
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    return !!(nav && nav.type === 'back_forward');
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
      let url;
      try { url = new URL(a.getAttribute('href'), location.href); } catch (err) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      markInternalNavigation();
    });

    if (wasInternalNavigation()) {
      const stale = document.getElementById('nf-loader');
      if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
    } else {
      // Show immediately on site entry / auth reload (before page fetches run).
      showLoader();
    }
  }

  // ---------------------------------------------------------------------
  // Theme toggle (localStorage + prefers-color-scheme, applied before paint)
  // ---------------------------------------------------------------------
  const THEME_KEY = 'nf-theme';

  function getTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function syncThemeToggle() {
    const btn = document.querySelector('[data-theme-toggle]');
    if (!btn) return;
    const dark = getTheme() === 'dark';
    btn.innerHTML = icon(dark ? 'sun' : 'moon');
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-pressed', String(dark));
    btn.title = label;
  }

  function applyTheme(theme, persist) {
    if (theme !== 'dark' && theme !== 'light') return;
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (err) {}
    }
    syncThemeToggle();
  }

  function initThemeToggle() {
    syncThemeToggle();
    const btn = document.querySelector('[data-theme-toggle]');
    if (btn) {
      btn.addEventListener('click', () => applyTheme(getTheme() === 'dark' ? 'light' : 'dark', true));
    }
    const mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) {
      mq.addEventListener('change', (e) => {
        let stored = null;
        try { stored = localStorage.getItem(THEME_KEY); } catch (err) {}
        if (!stored) applyTheme(e.matches ? 'dark' : 'light', false);
      });
    }
    window.addEventListener('storage', (e) => {
      if (e.key === THEME_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
        applyTheme(e.newValue, false);
      }
    });
  }

  // ---------------------------------------------------------------------
  // Global search (published modules, lessons, quizzes & labs)
  // ---------------------------------------------------------------------
  let catalogPromise = null;
  let catalog = { modules: [], lessons: [] };

  function loadCatalog() {
    if (catalogPromise) return catalogPromise;
    if (!window.NetForgeApi) return Promise.resolve(null);
    catalogPromise = window.NetForgeApi.apiGet('/catalog')
      .then((data) => {
        catalog = { modules: data && data.modules ? data.modules : [], lessons: data && data.lessons ? data.lessons : [] };
        return catalog;
      })
      .catch(() => catalog);
    return catalogPromise;
  }

  function searchCatalog(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out = [];
    catalog.modules.forEach((m, i) => {
      const title = (m.title || '').toLowerCase();
      const hay = `${m.title || ''} ${m.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return;
      out.push({
        kind: 'Module',
        title: m.title,
        sub: `Module ${i + 1}${m.total_lessons ? ` · ${m.total_lessons} lessons` : ''}`,
        href: m.first_lesson_slug ? `lesson.html?slug=${encodeURIComponent(m.first_lesson_slug)}` : 'modules.html',
        icon: 'layers',
        rank: title.startsWith(q) ? 0 : 1,
      });
    });
    catalog.lessons.forEach((l) => {
      const title = (l.title || '').toLowerCase();
      const hay = `${l.title || ''} ${l.module_title || ''}`.toLowerCase();
      if (!hay.includes(q)) return;
      const isLab = l.lesson_type === 'lab';
      const isQuiz = l.lesson_type === 'quiz';
      out.push({
        kind: isLab ? 'Lab' : isQuiz ? 'Quiz' : 'Lesson',
        title: l.title,
        sub: l.module_title || '',
        href: `lesson.html?slug=${encodeURIComponent(l.slug)}`,
        icon: isLab ? 'terminal' : isQuiz ? 'quiz' : 'book',
        rank: title.startsWith(q) ? 0 : 2,
      });
    });
    out.sort((a, b) => a.rank - b.rank);
    return out.slice(0, 9);
  }

  function renderSearchResults(query) {
    const results = document.getElementById('nf-search-results');
    if (!results) return;
    const q = query.trim();
    if (!q) {
      results.hidden = true;
      results.innerHTML = '';
      return;
    }
    const items = searchCatalog(q);
    if (!items.length) {
      results.innerHTML = `<div class="nf-search__empty">No modules, lessons, or labs match &ldquo;${esc(q)}&rdquo;</div>`;
    } else {
      results.innerHTML = items.map((r) => `
        <a class="nf-search__item" href="${r.href}">
          <span class="nf-search__item-icon">${icon(r.icon)}</span>
          <span class="nf-search__item-text"><strong>${esc(r.title)}</strong><small>${esc(r.sub)}</small></span>
          <span class="nf-search__item-kind">${r.kind}</span>
        </a>`).join('');
    }
    results.hidden = false;
  }

  function syncSearchToggle() {
    const wrap = document.getElementById('nf-search');
    const input = document.getElementById('nf-search-input');
    const toggle = wrap && wrap.querySelector('[data-search-toggle]');
    if (!wrap || !input || !toggle) return;
    const hasQuery = !!input.value.trim();
    const open = wrap.classList.contains('is-open');
    const label = !open ? 'Search modules and lessons' : hasQuery ? 'Go to top result' : 'Close search';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  }

  function openSearch() {
    const wrap = document.getElementById('nf-search');
    const input = document.getElementById('nf-search-input');
    if (!wrap || !input) return;
    wrap.classList.add('is-open');
    input.tabIndex = 0;
    const toggle = wrap.querySelector('[data-search-toggle]');
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
    input.focus();
    syncSearchToggle();
    loadCatalog().then(() => {
      if (wrap.classList.contains('is-open')) renderSearchResults(input.value);
    });
  }

  function closeSearch(clear) {
    const wrap = document.getElementById('nf-search');
    const input = document.getElementById('nf-search-input');
    if (!wrap || !input) return;
    if (clear) input.value = '';
    wrap.classList.remove('is-open');
    input.tabIndex = -1;
    input.blur();
    const toggle = wrap.querySelector('[data-search-toggle]');
    const clearBtn = wrap.querySelector('[data-search-clear]');
    const results = document.getElementById('nf-search-results');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    if (clearBtn) clearBtn.hidden = true;
    if (results) { results.hidden = true; results.innerHTML = ''; }
    syncSearchToggle();
  }

  function initSearch() {
    const wrap = document.getElementById('nf-search');
    if (!wrap) return;
    const input = wrap.querySelector('#nf-search-input');
    const toggle = wrap.querySelector('[data-search-toggle]');
    const clearBtn = wrap.querySelector('[data-search-clear]');
    const results = document.getElementById('nf-search-results');

    toggle.addEventListener('click', () => {
      if (wrap.classList.contains('is-open')) {
        const q = input.value.trim();
        if (!q) { closeSearch(true); return; }
        const first = results.querySelector('.nf-search__item');
        if (first) { markInternalNavigation(); window.location.href = first.getAttribute('href'); return; }
        input.focus();
      } else {
        openSearch();
      }
      syncSearchToggle();
    });
    input.addEventListener('input', () => {
      clearBtn.hidden = !input.value;
      renderSearchResults(input.value);
      syncSearchToggle();
    });
    clearBtn.addEventListener('click', () => {
      input.value = '';
      clearBtn.hidden = true;
      renderSearchResults('');
      input.focus();
      syncSearchToggle();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSearch(true);
      } else if (e.key === 'Enter') {
        const first = results.querySelector('.nf-search__item');
        if (first) {
          e.preventDefault();
          markInternalNavigation();
          window.location.href = first.getAttribute('href');
        }
      }
    });
    document.addEventListener('pointerdown', (e) => {
      if (!wrap.classList.contains('is-open') || wrap.contains(e.target) || results.contains(e.target)) return;
      results.hidden = true;
      if (!input.value.trim()) closeSearch(true);
    });

    loadCatalog();
  }

  window.NetForgeUI = {
    esc,
    getTheme,
    applyTheme,
    openSearch,
    closeSearch,
    toast,
    badgeToast,
    openAuthModal,
    closeAuthModal,
    requireAuthPage,
    fmtDate,
    fmtDateTime,
    relativeTime,
    getWeeklyHours,
    showLoader,
    hideLoader,
    setLoaderStatus,
    markPageReady,
    markInternalNavigation,
  };

  function init() {
    buildShell();
    initThemeToggle();
    initSearch();
    loadMe();
    setInterval(trackStudyTick, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();