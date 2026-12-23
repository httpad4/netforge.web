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
    container.innerHTML = `
      <a class="user-chip" href="profile.html" aria-label="View your profile" title="${name}">${icon('user')} <span class="btn-auth-label">${name}</span></a>
      <button type="button" class="icon-btn" data-signout aria-label="Sign out" title="Sign out">${icon('logout')}</button>`;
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
    rail.append(railAuth);
    const railAdmin = document.createElement('a');
    railAdmin.href = 'admin.html';
    railAdmin.className = 'rail-link admin-link';
    railAdmin.setAttribute('aria-label', 'Admin');
    railAdmin.title = 'Admin';
    railAdmin.hidden = !isAdmin;
    railAdmin.innerHTML = icon('shield');
    rail.appendChild(railAdmin);

    const mobileBar = document.createElement('div');
    mobileBar.className = 'mobile-topbar';
    mobileBar.innerHTML = brandHTML + `<a href="admin.html" class="icon-btn admin-link" aria-label="Admin" title="Admin"${isAdmin ? '' : ' hidden'}>${icon('shield')}</a>`;

    const auth = document.createElement('div');
    auth.className = 'shell-auth';
    auth.id = 'nav-auth';

    const content = document.createElement('div');
    content.className = 'app-content';

    canvas.append(rail, mobileBar, auth, content);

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
        <div class="nf-loader__bar" aria-hidden="true"><span class="nf-loader__bar-fill"></span></div>
        <p class="nf-loader__sub" id="nf-loader-sub">Syncing module progress &bull; Preparing interactive labs</p>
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

  function showLoader(statusText, subText) {
    const el = ensureLoader();
    if (statusText) setLoaderStatus(statusText, subText);
    else if (subText) setLoaderStatus(null, subText);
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

  function setLoaderStatus(statusText, subText) {
    if (!loaderEl) return; // no active loader (e.g. internal navigation)
    if (typeof statusText === 'string' && statusText) {
      const s = document.getElementById('nf-loader-status');
      if (s) s.textContent = statusText;
    }
    if (typeof subText === 'string' && subText) {
      const sub = document.getElementById('nf-loader-sub');
      if (sub) sub.textContent = subText;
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

  window.NetForgeUI = {
    esc,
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
    document.documentElement.setAttribute('data-theme', 'light');
    buildShell();
    loadMe();
    setInterval(trackStudyTick, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();