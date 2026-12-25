'use strict';

(function () {
  const { icon } = window.NetForgeIcons;
  const { esc } = window.NetForgeUI;

  const MODULE_ICONS = ['layers', 'layers', 'cpu', 'link', 'globe', 'wifi', 'shield', 'terminal'];
  const LESSON_URL = (slug) => slug ? `lesson.html?slug=${encodeURIComponent(slug)}` : 'modules.html';
  const LAB_FALLBACKS = {
    subnet: 'subnet-calculator-lab',
    osi: 'osi-layer-match-lab',
    terminal: 'simulated-terminal-lab',
  };

  function paintStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = icon(el.getAttribute('data-icon'), 'icon-lg');
    });
    const arrow = document.getElementById('modules-arrow');
    if (arrow) arrow.innerHTML = icon('arrowRight');
    document.querySelectorAll('.feature-arrow').forEach((el) => {
      el.innerHTML = icon('arrowRight');
    });
  }

  function renderPath(modules) {
    const list = document.getElementById('curriculum-list');
    if (!list) return;
    list.innerHTML = modules.slice(0, 8).map((m, i) => `
      <li>
        <a href="${LESSON_URL(m.first_lesson_slug)}">
          <span class="path-num" aria-hidden="true">${i + 1}</span>
          <span class="path-icon" aria-hidden="true">${icon(MODULE_ICONS[i] || 'layers')}</span>
          <span class="path-title">${esc(m.title)}</span>
          <span class="path-desc">${esc(m.description)}</span>
          <span class="path-count">${m.total_lessons} lessons <span aria-hidden="true">→</span></span>
        </a>
      </li>`).join('');
  }

  function bindLiveLinks(modules, lessons) {
    if (modules && modules.length) {
      const start = document.getElementById('hero-start');
      if (start) start.setAttribute('href', LESSON_URL(modules[0].first_lesson_slug));
    }
    const labs = (lessons || []).filter((l) => l.lesson_type === 'lab');
    const find = (slug, word) => {
      const hit = labs.find((l) => l.slug === slug) || labs.find((l) => (l.title || '').toLowerCase().includes(word));
      return hit ? hit.slug : slug;
    };
    const pairs = [
      ['lab-subnet', find(LAB_FALLBACKS.subnet, 'subnet')],
      ['lab-osi', find(LAB_FALLBACKS.osi, 'osi')],
      ['lab-terminal', find(LAB_FALLBACKS.terminal, 'terminal')],
    ];
    pairs.forEach(([id, slug]) => {
      const a = document.getElementById(id);
      if (a) a.setAttribute('href', LESSON_URL(slug));
    });
  }

  async function loadCurriculum() {
    const list = document.getElementById('curriculum-list');
    let modules;
    try {
      const data = await window.NetForgeApi.apiGet('/modules');
      modules = data.modules;
    } catch (err) {
      list.innerHTML = `<li class="empty-state">Could not load the curriculum. Is the server running?</li>`;
      return;
    }
    renderPath(modules);

    try {
      const catalog = await window.NetForgeApi.apiGet('/catalog');
      bindLiveLinks(modules, catalog.lessons);
    } catch (err) {
      bindLiveLinks(modules, []);
    }
  }

  function initFooter() {
    const yearEl = document.getElementById('footer-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    document.querySelectorAll('.footer-col-title').forEach((btn) => {
      btn.addEventListener('click', () => {
        const col = btn.closest('.footer-col');
        const open = !col.classList.contains('open');
        col.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
    });

    const backToTop = document.querySelector('.back-to-top');
    if (backToTop) {
      backToTop.addEventListener('click', () => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      });
    }
  }

  function updateHeroAuth() {
    const btn = document.getElementById('hero-signup');
    const auth = window.NetForgeAuth;
    if (!btn || !auth || !auth.loaded) return;

    if (auth.user) {
      btn.innerHTML = `${icon('check')} Signed up`;
      btn.classList.add('signed-in-pill');
      btn.setAttribute('aria-disabled', 'true');
      btn.removeAttribute('data-open-auth');
      btn.removeAttribute('data-tab-reg');
    } else {
      btn.innerHTML = `Sign up free`;
      btn.classList.remove('signed-in-pill');
      btn.removeAttribute('aria-disabled');
      btn.setAttribute('data-open-auth', '');
      btn.setAttribute('data-tab-reg', 'register');
    }
  }

  function init() {
    paintStaticIcons();
    initFooter();

    // "Sign up free" shows a checkmark once the user has an account;
    // while signed out the shared [data-open-auth] handler opens the
    // registration tab of the auth modal.
    document.addEventListener('nf:authchange', updateHeroAuth);
    updateHeroAuth();
    loadCurriculum().finally(() => {
      const ui = window.NetForgeUI;
      if (ui && ui.markPageReady) ui.markPageReady();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
