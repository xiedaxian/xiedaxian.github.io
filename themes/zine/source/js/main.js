/* Zine · interactions: theme, search, nav, progress, toc, copy */
(function () {
  'use strict';

  var doc = document;
  var rootEl = doc.documentElement;
  var root = rootEl.getAttribute('data-root') || '/';
  if (root.charAt(root.length - 1) !== '/') root += '/';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };

  /* ---------------- Theme ---------------- */
  var THEME_KEY = 'zine-theme';
  var toggle = $('[data-theme-toggle]');
  var themeLabel = $('[data-theme-label]');
  var mql = window.matchMedia('(prefers-color-scheme: dark)');

  function applyTheme(theme, persist) {
    rootEl.setAttribute('data-theme', theme);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
    }
    if (toggle) {
      toggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      toggle.setAttribute('aria-label', theme === 'dark' ? '切换到日间模式' : '切换到夜间模式');
    }
    if (themeLabel) themeLabel.textContent = theme === 'dark' ? '日' : '夜';
  }

  var saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
  applyTheme(saved || rootEl.getAttribute('data-theme') || (mql.matches ? 'dark' : 'light'), false);

  if (toggle) {
    toggle.addEventListener('click', function () {
      applyTheme(rootEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
    });
  }
  if (mql.addEventListener) {
    mql.addEventListener('change', function (e) {
      var stored = null;
      try { stored = localStorage.getItem(THEME_KEY); } catch (err) {}
      if (!stored) applyTheme(e.matches ? 'dark' : 'light', false);
    });
  }

  /* ---------------- Mobile nav ---------------- */
  var mobileNav = $('[data-mobile-nav]');
  var navOpenBtn = $('[data-nav-open]');
  var navCloseBtn = $('[data-nav-close]');

  function openNav() {
    if (!mobileNav) return;
    mobileNav.classList.add('is-open');
    mobileNav.removeAttribute('aria-hidden');
    doc.body.classList.add('nav-open');
    if (navOpenBtn) navOpenBtn.setAttribute('aria-expanded', 'true');
    var first = mobileNav.querySelector('a, button');
    if (first) first.focus({ preventScroll: true });
  }
  function closeNav() {
    if (!mobileNav) return;
    mobileNav.classList.remove('is-open');
    mobileNav.setAttribute('aria-hidden', 'true');
    doc.body.classList.remove('nav-open');
    if (navOpenBtn) navOpenBtn.setAttribute('aria-expanded', 'false');
  }
  if (navOpenBtn) navOpenBtn.addEventListener('click', openNav);
  if (navCloseBtn) navCloseBtn.addEventListener('click', closeNav);
  if (mobileNav) {
    $$('a', mobileNav).forEach(function (a) { a.addEventListener('click', closeNav); });
  }

  /* ---------------- Reading progress ---------------- */
  var progress = $('[data-progress]');
  function updateProgress() {
    if (!progress) return;
    var h = doc.documentElement.scrollHeight - window.innerHeight;
    var pct = h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0;
    progress.style.width = pct + '%';
  }

  /* ---------------- Header state ---------------- */
  var header = $('[data-header]');
  function updateHeader() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      updateProgress();
      updateHeader();
      ticking = false;
    });
  }, { passive: true });
  updateProgress();
  updateHeader();

  /* ---------------- Search ---------------- */
  var overlay = $('[data-search]');
  var input = $('[data-search-input]');
  var resultsEl = $('[data-search-results]');
  var countEl = $('[data-search-count]');
  var data = null;
  var loading = false;
  var activeIndex = -1;
  var lastFocus = null;

  function loadData() {
    if (data || loading) return Promise.resolve(data);
    loading = true;
    return fetch(root + 'search.json')
      .then(function (res) { return res.ok ? res.json() : []; })
      .then(function (json) {
        data = Array.isArray(json) ? json.map(function (item) {
          item._title = String(item.title || '').toLowerCase();
          item._cats = String(item.cats || '').toLowerCase();
          item._tags = String(item.tags || '').toLowerCase();
          item._text = String(item.text || '').toLowerCase();
          return item;
        }) : [];
        return data;
      })
      .catch(function () { data = []; return data; })
      .finally(function () { loading = false; });
  }

  function openSearch() {
    if (!overlay) return;
    lastFocus = doc.activeElement;
    overlay.hidden = false;
    doc.body.classList.add('search-open');
    if (input) {
      input.value = '';
      input.focus();
    }
    renderResults([], '');
    loadData().then(function () {
      if (input && input.value.trim()) runSearch(input.value);
    });
  }

  function closeSearch() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    doc.body.classList.remove('search-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function scoreItem(item, terms, q) {
    var score = 0;
    var ok = true;
    terms.forEach(function (t) {
      var hit = false;
      if (item._title.indexOf(t) > -1) { score += 30; hit = true; }
      if (item._tags.indexOf(t) > -1) { score += 16; hit = true; }
      if (item._cats.indexOf(t) > -1) { score += 12; hit = true; }
      if (item._text.indexOf(t) > -1) { score += 4; hit = true; }
      if (!hit) ok = false;
    });
    if (ok && item._title.indexOf(q) > -1) score += 40;
    return ok ? score : -1;
  }

  function runSearch(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) { renderResults([], ''); return; }
    if (!data) {
      loadData().then(function () { runSearch(q); });
      return;
    }
    var terms = q.split(/\s+/).filter(Boolean);
    var matches = [];
    data.forEach(function (item) {
      var score = scoreItem(item, terms, q);
      if (score > -1) matches.push({ item: item, score: score });
    });
    matches.sort(function (a, b) { return b.score - a.score; });
    renderResults(matches.slice(0, 20).map(function (m) { return m.item; }), q);
  }

  function renderResults(items, q) {
    if (!resultsEl) return;
    resultsEl.innerHTML = '';
    activeIndex = -1;
    if (countEl) countEl.textContent = q ? (items.length + ' RESULTS') : 'READY';

    if (!q) {
      var hint = doc.createElement('p');
      hint.className = 'search-hint';
      hint.innerHTML = '输入标题、标签或关键词。按 <kbd>↑</kbd> <kbd>↓</kbd> 选择，<kbd>Enter</kbd> 打开，<kbd>Esc</kbd> 关闭。';
      resultsEl.appendChild(hint);
      return;
    }
    if (!items.length) {
      var empty = doc.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = '没有找到「' + q + '」，换个词试试。';
      resultsEl.appendChild(empty);
      return;
    }

    items.forEach(function (item, i) {
      var a = doc.createElement('a');
      a.className = 'search-result';
      a.href = root.replace(/\/$/, '') + item.url;
      a.dataset.index = i;

      var time = doc.createElement('time');
      time.textContent = item.date || '';
      var strong = doc.createElement('strong');
      strong.textContent = item.title || '';
      var small = doc.createElement('small');
      small.textContent = [item.cats, item.tags].filter(Boolean).join(' · ');

      a.appendChild(time);
      a.appendChild(strong);
      a.appendChild(small);
      resultsEl.appendChild(a);
    });
  }

  function setActive(next) {
    var items = $$('.search-result', resultsEl);
    if (!items.length) return;
    activeIndex = (next + items.length) % items.length;
    items.forEach(function (el, i) {
      el.classList.toggle('is-active', i === activeIndex);
      if (i === activeIndex) el.scrollIntoView({ block: 'nearest' });
    });
  }

  if (overlay) {
    $$('[data-search-open]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openSearch();
      });
    });
    $$('[data-search-close]').forEach(function (btn) {
      btn.addEventListener('click', closeSearch);
    });
    var backdrop = $('.search-backdrop', overlay);
    if (backdrop) backdrop.addEventListener('click', closeSearch);

    if (input) {
      input.addEventListener('input', function () { runSearch(input.value); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIndex + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIndex - 1); }
        else if (e.key === 'Enter') {
          var active = $('.search-result.is-active', resultsEl) || $('.search-result', resultsEl);
          if (active) { e.preventDefault(); window.location.href = active.href; }
        }
      });
    }
    if (resultsEl) {
      resultsEl.addEventListener('mousemove', function (e) {
        var row = e.target.closest('.search-result');
        if (!row) return;
        setActive(Number(row.dataset.index));
      });
    }

    doc.addEventListener('keydown', function (e) {
      var key = e.key;
      var isTyping = /^(INPUT|TEXTAREA|SELECT)$/.test((doc.activeElement || {}).tagName) || (doc.activeElement || {}).isContentEditable;
      if ((e.metaKey || e.ctrlKey) && String(key).toLowerCase() === 'k') {
        e.preventDefault();
        if (overlay.hidden) openSearch(); else closeSearch();
        return;
      }
      if (key === '/' && !isTyping && overlay.hidden && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (key === 'Escape') {
        if (!overlay.hidden) closeSearch();
        else closeNav();
      }
    });
  }

  /* ---------------- TOC active state ---------------- */
  var tocLinks = $$('.toc-body a[href^="#"], .toc-mobile a[href^="#"]');
  if (tocLinks.length) {
    var map = new Map();
    tocLinks.forEach(function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      var heading = doc.getElementById(id);
      if (heading) {
        a.dataset.tocId = id;
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(a);
      }
    });
    var headings = Array.from(map.keys()).map(function (id) {
      return doc.getElementById(id);
    }).filter(Boolean).sort(function (a, b) {
      return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
    });
    var currentId = null;
    function syncToc() {
      var found = headings[0];
      headings.forEach(function (h) {
        if (h.getBoundingClientRect().top <= 130) found = h;
      });
      if (found && found.id !== currentId) {
        currentId = found.id;
        tocLinks.forEach(function (a) {
          a.classList.toggle('is-current', a.dataset.tocId === found.id);
        });
      }
    }
    window.addEventListener('scroll', syncToc, { passive: true });
    syncToc();
  }

  /* ---------------- Copy code ---------------- */
  $$('figure.highlight').forEach(function (fig) {
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-code';
    btn.textContent = 'COPY';
    btn.setAttribute('aria-label', '复制代码');
    fig.appendChild(btn);

    btn.addEventListener('click', function () {
      var code = fig.querySelector('.code pre') || fig.querySelector('pre');
      var text = code ? code.innerText : '';
      var done = function () {
        btn.textContent = 'COPIED';
        btn.classList.add('is-done');
        window.setTimeout(function () {
          btn.textContent = 'COPY';
          btn.classList.remove('is-done');
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback);
      } else {
        fallback();
      }
      function fallback() {
        var ta = doc.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        doc.body.appendChild(ta);
        ta.select();
        try { doc.execCommand('copy'); done(); } catch (e) {}
        doc.body.removeChild(ta);
      }
    });
  });

  /* ---------------- Table wrappers ---------------- */
  $$('.post-body table').forEach(function (table) {
    if (table.closest('figure.highlight')) return;
    var wrap = doc.createElement('div');
    wrap.className = 'table-wrap';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  /* ---------------- External links & lazy images ---------------- */
  $$('.post-body a[href^="http"]').forEach(function (a) {
    var host = '';
    try { host = new URL(a.href).host; } catch (e) {}
    if (host && host !== window.location.host) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
  });
  $$('.post-body img').forEach(function (img, i) {
    if (i > 0) img.loading = 'lazy';
    img.decoding = 'async';
  });

  rootEl.classList.remove('no-js');
})();
