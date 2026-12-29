(() => {
  const root = document.querySelector('[data-policy-root]');
  if (!root) return;

  const switcher = root.querySelector('[data-policy-switcher]');
  const sections = [...root.querySelectorAll('.wording-comparison[data-comparison-id]')];
  if (!switcher || !sections.length) return;

  const byId = new Map(sections.map((el) => [el.dataset.comparisonId, el]));
  const tabs = [...switcher.querySelectorAll('[data-series-tab]')];
  const periodGroups = [...switcher.querySelectorAll('[data-series-periods]')];
  const periodBtns = [...switcher.querySelectorAll('[data-comparison-trigger]')];
  const defaultId = root.dataset.defaultComparison || sections[0].dataset.comparisonId;

  // Remember the most recently selected comparison per series so switching tabs feels natural.
  const lastBySeries = new Map();
  for (const sec of sections) {
    if (!lastBySeries.has(sec.dataset.series)) {
      lastBySeries.set(sec.dataset.series, sec.dataset.comparisonId);
    }
  }

  let currentMode = 'merged';
  let currentOnlyChanges = true;
  let activeId = null;

  function resolveRequestedId() {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('compare');
    if (q && byId.has(q)) return q;
    const h = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
    if (h && byId.has(h)) return h;
    return defaultId;
  }

  function applyReadingState(section) {
    const modeInput = section.querySelector(`.wording-modes input[value="${currentMode}"]`);
    if (modeInput && !modeInput.checked) {
      modeInput.checked = true;
    }
    const filterInput = section.querySelector('.wording-filter input[type="checkbox"]');
    if (filterInput && filterInput.checked !== currentOnlyChanges) {
      filterInput.checked = currentOnlyChanges;
    }
  }

  function activate(id, { push = false, replace = false } = {}) {
    const targetId = byId.has(id) ? id : defaultId;
    const target = byId.get(targetId);
    if (!target) return;

    const series = target.dataset.series;
    lastBySeries.set(series, targetId);
    activeId = targetId;

    for (const sec of sections) {
      const isCurrent = sec === target;
      sec.hidden = !isCurrent;
      sec.classList.toggle('is-active', isCurrent);
    }

    applyReadingState(target);

    for (const tab of tabs) {
      const selected = tab.dataset.seriesTab === series;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
    }

    for (const grp of periodGroups) {
      grp.hidden = grp.dataset.seriesPeriods !== series;
    }

    for (const btn of periodBtns) {
      const pressed = btn.dataset.comparisonTrigger === targetId;
      btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    }

    const url = new URL(window.location.href);
    url.searchParams.delete('compare');
    url.hash = targetId;
    const nextUrl = url.pathname + url.search + url.hash;

    if (push) {
      history.pushState({ comparisonId: targetId }, '', nextUrl);
    } else if (replace) {
      history.replaceState({ comparisonId: targetId }, '', nextUrl);
    }
  }

  // Keep mode & filter state synchronized when user changes controls in the active section.
  root.addEventListener('change', (ev) => {
    const input = ev.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.type === 'radio' && input.closest('.wording-modes')) {
      currentMode = input.value === 'split' ? 'split' : 'merged';
    } else if (input.type === 'checkbox' && input.closest('.wording-filter')) {
      currentOnlyChanges = input.checked;
    }
  });

  // Series tab clicks + keyboard navigation (Left/Right/Home/End).
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      const series = tab.dataset.seriesTab;
      const targetId = lastBySeries.get(series) || defaultId;
      if (targetId !== activeId) {
        activate(targetId, { push: true });
      }
    });
    tab.addEventListener('keydown', (ev) => {
      const idx = tabs.indexOf(tab);
      let next = -1;
      if (ev.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      else if (ev.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      else if (ev.key === 'Home') next = 0;
      else if (ev.key === 'End') next = tabs.length - 1;
      if (next >= 0) {
        ev.preventDefault();
        tabs[next].focus();
        tabs[next].click();
      }
    });
  }

  // Period button clicks.
  for (const btn of periodBtns) {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.comparisonTrigger;
      if (targetId && targetId !== activeId) {
        activate(targetId, { push: true });
      }
    });
  }

  // Copy stable link button.
  root.addEventListener('click', async (ev) => {
    const btn = ev.target instanceof Element ? ev.target.closest('[data-copy-link]') : null;
    if (!btn) return;
    const cid = btn.getAttribute('data-copy-link') || activeId || defaultId;
    const url = new URL(window.location.href);
    url.searchParams.delete('compare');
    url.hash = cid;
    try {
      await navigator.clipboard.writeText(url.toString());
      const prev = btn.textContent;
      btn.textContent = '已复制链接';
      window.setTimeout(() => { btn.textContent = prev; }, 1600);
    } catch {
      window.location.hash = cid;
    }
  });

  window.addEventListener('popstate', () => {
    activate(resolveRequestedId(), { push: false, replace: false });
  });

  window.addEventListener('hashchange', () => {
    const targetId = resolveRequestedId();
    if (targetId !== activeId) {
      activate(targetId, { push: false, replace: false });
    }
  });

  // Enable progressive-enhancement UI.
  switcher.hidden = false;
  root.classList.add('is-interactive');
  const params = new URLSearchParams(window.location.search);
  const rawQuery = params.get('compare');
  const rawHash = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
  const initialId = resolveRequestedId();
  const shouldReplace = Boolean(rawQuery || (rawHash && !byId.has(rawHash)));
  activate(initialId, { replace: shouldReplace });
  if (rawHash && byId.has(rawHash)) {
    window.requestAnimationFrame(() => window.scrollTo(0, 0));
    window.addEventListener('load', () => window.scrollTo(0, 0), { once: true });
  }
})();
