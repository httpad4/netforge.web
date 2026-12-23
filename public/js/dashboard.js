'use strict';

(function () {
  const { icon } = window.NetForgeIcons;
  const { esc } = window.NetForgeUI;
  const $ = (sel) => document.querySelector(sel);

  const LESSON_URL = (slug) => slug ? `lesson.html?slug=${encodeURIComponent(slug)}` : 'modules.html';
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function plural(n, word) {
    return `${n} ${word}${n === 1 ? '' : 's'}`;
  }

  // No local study-time data yet: derive a deterministic 7-day profile from
  // live progress + streak so the chart reflects real course activity.
  function fallbackHours(overall, streak) {
    const total = Math.min(overall.completedLessons || 0, 18);
    if (total === 0) return [0, 0, 0, 0, 0, 0, 0];
    const weights = [0, 1, 2, 1, 3, 2, 1];
    const todayIdx = (new Date().getDay() + 6) % 7;
    const activeDays = Math.max(1, Math.min(7, streak.current || Math.min(total, 7)));
    const active = new Set();
    for (let i = activeDays - 1; i >= 0; i -= 1) active.add((todayIdx - i + 7) % 7);
    const sum = WEEKDAYS.reduce((acc, _, i) => acc + (active.has(i) ? weights[i] : 0), 0) || 1;
    return WEEKDAYS.map((_, i) => active.has(i) ? Math.max(1, Math.round(total * weights[i] / sum)) : 0);
  }

  function renderHours(data) {
    const weekly = window.NetForgeUI.getWeeklyHours();
    const values = weekly.hasLocal
      ? weekly.hours
      : fallbackHours(data.overall, data.streak || { current: 0 });
    const max = Math.max(1, ...values);

    $('#hours-chart').innerHTML = WEEKDAYS.map((day, i) => {
      const v = Math.round(values[i] * 10) / 10;
      const height = v <= 0 ? 4 : Math.round(4 + (v / max) * 84);
      const label = v <= 0 ? '' : String(v);
      return `<div class="hour-col" role="img" aria-label="${label || '0'} ${v === 1 ? 'hour' : 'hours'} on ${day}" title="${label || '0'} ${v === 1 ? 'hour' : 'hours'} on ${day}">
        <span class="hour-value">${label}</span>
        <div class="hour-bar" style="height:${height}px" aria-hidden="true"></div>
        <span class="hour-day" aria-hidden="true">${day}</span>
      </div>`;
    }).join('');
  }

  async function init() {
    const ui = window.NetForgeUI;
    if (ui && ui.setLoaderStatus) ui.setLoaderStatus('Loading your dashboard...');

    const me = await new Promise((resolve) => {
      const check = () => resolve(window.NetForgeAuth && window.NetForgeAuth.user);
      if (window.NetForgeAuth && window.NetForgeAuth.loaded) check();
      else document.addEventListener('nf:authchange', check, { once: true });
    });

    const loading = $('#dash-loading');
    const guest = $('#guest-state');
    const content = $('#dash-content');
    const rail = $('#dash-rail');

    guest.hidden = !!me;
    if (!me) {
      loading.hidden = true;
      content.hidden = true;
      rail.hidden = true;
      if (ui && ui.markPageReady) ui.markPageReady();
      return;
    }

    if (ui && ui.setLoaderStatus) ui.setLoaderStatus('Syncing module progress...');
    let data;
    try {
      data = await window.NetForgeApi.apiGet('/progress');
    } catch (err) {
      loading.innerHTML = `<div class="callout callout-danger"><span>${icon('alert')}</span><div>Could not load progress: ${esc(err.message)}</div></div>`;
      if (ui && ui.markPageReady) ui.markPageReady();
      return;
    }
    loading.hidden = true;
    content.hidden = false;
    rail.hidden = false;

    const o = data.overall;
    const modules = data.modules || [];
    const cont = data.continueLesson;
    const completedModules = modules.filter((m) => m.isComplete).length;

    // Hero greeting + dynamic progress subtitle
    $('#hero-name').textContent = me.display_name || me.username;
    const currentIndex = cont
      ? modules.findIndex((m) => m.slug === cont.module_slug)
      : modules.findIndex((m) => !m.isComplete);
    let subtitle;
    if (o.isComplete) {
      subtitle = "You've finished every lesson in the course — nice work!";
    } else if (currentIndex >= 0) {
      const m = modules[currentIndex];
      const remaining = Math.max(1, m.totalLessons - m.completedLessons);
      subtitle = `You're ${plural(remaining, 'lesson')} from finishing Module ${currentIndex + 1}: ${m.title}.`;
    } else {
      subtitle = `${plural(o.completedLessons, 'lesson')} completed so far. Keep going!`;
    }
    $('#hero-subtitle').textContent = subtitle;

    // Active lesson callout
    const calloutTitle = $('#active-lesson-title');
    const calloutMeta = $('#active-lesson-meta');
    const calloutBtn = $('#active-lesson-btn');
    if (o.isComplete) {
      calloutTitle.textContent = 'Course complete';
      calloutMeta.textContent = 'You finished every lesson.';
      calloutBtn.textContent = 'View certificate';
      calloutBtn.setAttribute('href', 'certificate.html');
    } else {
      const current = currentIndex >= 0 ? modules[currentIndex] : modules[0];
      const lessonNo = current ? Math.min(current.totalLessons, current.completedLessons + 1) : 1;
      calloutTitle.textContent = current ? current.title : 'Start learning';
      calloutMeta.textContent = current ? `Lesson ${lessonNo} of ${current.totalLessons}` : '';
      calloutBtn.textContent = 'Continue lesson';
      const slug = (cont && current && cont.module_slug === current.slug && cont.lesson_slug)
        ? cont.lesson_slug
        : (current && current.firstLessonSlug);
      calloutBtn.setAttribute('href', LESSON_URL(slug));
    }

    // Your modules stack
    $('#module-progress-list').innerHTML = modules.map((m, i) => {
      const pct = m.totalLessons ? Math.round((m.completedLessons / m.totalLessons) * 100) : 0;
      const inProgress = !m.isComplete && m.completedLessons > 0;
      const action = m.isComplete ? 'Review' : inProgress ? 'Continue' : 'Start';
      const btnClass = inProgress ? 'btn btn-cta-green' : 'btn btn-outline-primary';
      const slug = (inProgress && cont && cont.module_slug === m.slug && cont.lesson_slug)
        ? cont.lesson_slug
        : m.firstLessonSlug;
      return `<div class="module-row">
        <b class="module-num" aria-hidden="true">${i + 1}</b>
        <div class="module-info">
          <a class="module-title" href="${LESSON_URL(m.firstLessonSlug)}">${esc(m.title)}</a>
          <div class="module-count">${m.completedLessons} of ${m.totalLessons} lessons</div>
        </div>
        <div class="module-meter" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(m.title)} progress"><span style="width:${pct}%"></span></div>
        <div class="module-action"><a class="${btnClass}" href="${LESSON_URL(slug)}" aria-label="${action} ${esc(m.title)}">${action}</a></div>
      </div>`;
    }).join('');

    // KPI cards
    $('#kpi-modules').textContent = completedModules;
    $('#kpi-lessons').textContent = o.completedLessons;

    // 7-day learning hours chart
    renderHours(data);

    // Badges strip (preserves gamification state)
    try {
      const bcat = await window.NetForgeApi.apiGet('/modules/badges');
      $('#badges-grid').innerHTML = bcat.badges.map((b) => {
        const earned = data.badges.find((eb) => eb.code === b.code);
        const detail = earned ? `Earned ${window.NetForgeUI.fmtDate(earned.earned_at)}` : b.description;
        return `<span class="badge-chip ${earned ? 'earned' : 'locked'}" title="${esc(detail)}">${icon(b.icon)}${esc(b.title)}</span>`;
      }).join('');
    } catch (err) {
      $('#badges-grid').innerHTML = `<span class="hint">Badges unavailable right now.</span>`;
    }

    if (ui && ui.markPageReady) ui.markPageReady();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
