/* Homepage option 6: Duralast plank picker (filter by collection, tap a plank for room + specs). */
(function () {
  'use strict';
  var dataEl = document.getElementById('v6-data');
  if (!dataEl) return;
  var D;
  try { D = JSON.parse(dataEl.textContent || '[]'); } catch (e) { return; }
  var by = {};
  D.forEach(function (c) { by[c.slug] = c; });
  function $(id) { return document.getElementById(id); }
  function track(name, params) {
    try { if (window.gtag) window.gtag('event', name, params); } catch (e) {}
    try { if (window.fbq) window.fbq('trackCustom', name, params); } catch (e) {}
  }
  function pick(b, scroll) {
    var c = by[b.getAttribute('data-g')];
    if (!c) return;
    var s = b.getAttribute('data-s');
    var col = null;
    for (var i = 0; i < c.colors.length; i++) if (c.colors[i].s === s) col = c.colors[i];
    if (!col) return;
    document.querySelectorAll('.v6-plank').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
    b.setAttribute('aria-pressed', 'true');
    var pv = $('v6-pv');
    pv.src = '/assets/duralast/' + c.slug + '/' + col.s + '-room-md.webp';
    pv.alt = col.n + ' ' + c.name + ' plank in a room';
    $('v6-pn').textContent = col.n;
    $('v6-pc').textContent = 'Duralast ' + c.name;
    $('v6-sp-pk').textContent = c.tierName + ', ' + c.price + ' per sq ft installed';
    $('v6-sp-w').textContent = c.wear;
    $('v6-sp-t').textContent = c.thickness;
    $('v6-sp-p').textContent = c.plank;
    $('v6-sp-k').textContent = col.k;
    var q = $('v6-pq');
    q.textContent = 'Quote ' + col.n;
    q.href = col.href;
    if (scroll) {
      track('rios_color_select', { color: col.n, collection: c.name });
      if (window.innerWidth < 900) {
        var el = $('v6-preview');
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
      }
    }
  }
  document.querySelectorAll('.v6-plank').forEach(function (b) {
    b.addEventListener('click', function () { pick(b, true); });
  });
  document.querySelectorAll('.v6-cats button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.v6-cats button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var f = b.getAttribute('data-f');
      openList();
      document.querySelectorAll('.v6-grp').forEach(function (g) { g.hidden = !(f === 'all' || g.getAttribute('data-g') === f); });
      if (f !== 'all') {
        var first = document.querySelector('.v6-grp[data-g="' + f + '"] .v6-plank');
        if (first) pick(first, false);
      }
    });
  });
  // Phones: show the first 12 planks, then "See all" (CSS only collapses at phone width).
  var list = $('v6-list'), more = $('v6-more');
  function openList() {
    if (!list || !list.classList.contains('is-short')) return;
    list.classList.remove('is-short');
    if (more) more.setAttribute('aria-expanded', 'true');
  }
  if (list && more) {
    var planks = list.querySelectorAll('.v6-plank');
    if (planks.length > 12) {
      for (var n = 12; n < planks.length; n++) planks[n].classList.add('v6-x');
      list.querySelectorAll('.v6-grp').forEach(function (g) {
        if (!g.querySelector('.v6-plank:not(.v6-x)')) g.classList.add('v6-x');
      });
      list.classList.add('is-short');
      more.addEventListener('click', function () { openList(); track('rios_colors_see_all', {}); });
    }
  }
  var q = $('v6-pq');
  if (q) q.addEventListener('click', function () { track('rios_quote_cta', { color: $('v6-pn').textContent }); });
  var start = document.querySelector('.v6-plank[data-g="v-evo-xl"][data-s="caramel"]') || document.querySelector('.v6-plank');
  if (start) pick(start, false);
})();
