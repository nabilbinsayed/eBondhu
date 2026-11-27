// eBondhu landing page: language, theme, the ledger, and small reveals.
// Preferences use the same keys as the app (eb.lang, eb.theme), so a choice
// made here carries into /app/ on the same site.

(function () {
  var root = document.documentElement;
  root.classList.add('js');

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }

  // ── Language ─────────────────────────────────────────
  // Bangla is written in the HTML; English lives in data-en.
  var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-en]'));
  nodes.forEach(function (el) { el.dataset.bn = el.innerHTML; });
  var titles = {
    bn: document.title,
    en: 'eBondhu · A ledger for your study and your days',
  };

  function setLang(lang) {
    root.lang = lang;
    nodes.forEach(function (el) { el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.bn; });
    document.title = titles[lang];
  }
  if (root.lang === 'en') setLang('en');

  document.getElementById('lang').addEventListener('click', function () {
    var next = root.lang === 'en' ? 'bn' : 'en';
    setLang(next);
    store('eb.lang', next);
  });

  // ── Theme ────────────────────────────────────────────
  document.getElementById('theme').addEventListener('click', function () {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    store('eb.theme', next);
  });
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      var saved = null;
      try { saved = localStorage.getItem('eb.theme'); } catch (err) { /* ignore */ }
      if (!saved || saved === 'system') root.dataset.theme = e.matches ? 'dark' : 'light';
    });
  } catch (e) { /* old Safari */ }

  // ── Top bar border once scrolled ─────────────────────
  var top = document.querySelector('.top');
  function onScroll() { top.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ── The ledger: a year of days, one square each ──────
  // Seeded so it looks the same on every visit. The year gets steadier
  // towards the end, the way a habit settles in.
  var ledger = document.getElementById('ledger');
  if (ledger) {
    var seed = 20261128;
    var rand = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    var weeks = 53;
    var frag = document.createDocumentFragment();
    for (var w = 0; w < weeks; w++) {
      var settle = w / weeks;
      var examWeek = w === 20 || w === 21 || w === 44 || w === 45;
      for (var d = 0; d < 7; d++) {
        var i = document.createElement('i');
        var r = rand();
        var skip = r < (0.38 - settle * 0.3) && !examWeek;
        var level = 0;
        if (!skip) {
          var base = 1 + settle * 2.2 + (examWeek ? 1.4 : 0) + (d === 5 ? -0.8 : 0);
          level = Math.max(1, Math.min(4, Math.round(base + (rand() - 0.5) * 1.8)));
        }
        if (w === weeks - 1 && d > 5) level = 0; // today is not over yet
        if (level) i.className = 'h' + level;
        i.style.setProperty('--w', w);
        frag.appendChild(i);
      }
    }
    ledger.appendChild(frag);
    var scroller = document.getElementById('ledger-scroll');
    scroller.scrollLeft = scroller.scrollWidth;
  }

  // ── Reveal sections as they come into view ───────────
  var targets = document.querySelectorAll('.sec-head, .index li, .sheet, .ledger-card, .sync-diagram, .card, .dial-card, .help, .get-card');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        if (e.target.classList.contains('ledger-card')) ledger.classList.add('ready');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    Array.prototype.forEach.call(targets, function (el, n) {
      el.classList.add('reveal');
      el.style.transitionDelay = (el.matches('.index li, .card, .get-card') ? (n % 3) * 70 : 0) + 'ms';
      io.observe(el);
    });
  }
})();
