/* v4.60 What's New tour (v7.0 cards: the headline features of 7.0).
   Shows once on a brand-new user's first launch (after Welcome), and once on the first launch after each x.0 upgrade.
   A point release shows only its own card, once; Settings › What's New replays it. */
var TOUR_NEW = recall('btn-welcome') !== 'done' && !(window.Sync && Sync.connected && Sync.connected());   // decided before Welcome can set its flag
if (TOUR_NEW) store('btn-tour-new', 1);   // kept until the tour has shown, so a sign-in round trip during Welcome doesn't lose it
var TOUR_POINT = '7.3';   // the newest point release with its own card: 7.x users see only the point cards they haven't seen, once
var TOUR_CARDS = [   // v7.0: everything added since 6.0
  { p: '7.3', img: 'tour/v73-pdf.jpg', tab: 'Notebook', h: 'Tasting notes worth sharing', b: ['The Tasting Note PDF, redesigned to match the Wine List', 'A full page for each wine, with a large label photo', 'Critics’ scores and reviews; your blind guesses stay private'] },
  { p: '7.1', img: 'tour/v71-rules.jpg', tab: 'Places and Maps', h: 'The rules behind the label', b: ['Official rules for Europe’s appellations, country by country', 'Grapes, yields, ripeness, and aging, in short bullets', 'A note where the law is newer than D3'] },
  { img: 'tour/v7-home.jpg', tab: 'Wine Guide', h: 'A new home screen', b: ['Places and Maps and Wine Grapes lead the way', 'Food and Wine joins Winemaking and the Wine Learner', 'Search now finds blends and dishes, too'] },
  { img: 'tour/v7-grapes.jpg', tab: 'Wine Grapes', h: '219 full grape profiles', b: ['Maps of where each grape leads, with a numbered key', 'Benchmark appellations, Diploma facts, and a blind-tasting tip', 'Look-alikes, food matches, family, and your own bottles'] },
  { img: 'tour/v7-blends.jpg', tab: 'Wine Grapes', h: 'The Great Blends', b: ['Eleven classics, from Bordeaux to Port', 'The share of each grape, and what it brings', 'Linked to the appellations that make them'] },
  { img: 'tour/v7-compare.jpg', tab: 'Wine Grapes', h: 'See how grapes compare', b: ['Structure Grid: tap an acidity and tannin for a short list', 'Budburst, ripening, and climate range', 'Family trees, from Pinot’s children to Petite Sirah'] },
  { img: 'tour/v7-food.jpg', tab: 'Food and Wine', h: 'Classic pairings, explained', b: ['Six rules behind most great matches', '42 pairings, searchable by dish or wine', 'Every match says why it works'] },
  { img: 'tour/v7-learn.jpg', tab: 'Wine Learner', h: 'Four new games', b: ['Name That Grape and Which Is It? train your blind tasting', 'Build the Blend and Perfect Pairing', 'The Daily 5 now mixes places, grapes, food, and facts'] },
  { img: 'tour/v7-maps.jpg', tab: 'Places and Maps', h: 'Clearer maps, cleaner text', b: ['Soft mountain shading on every map', 'Main wine regions named first on country maps', 'Place notes edited throughout for clarity'] },
  { img: 'tour/v7-tell.jpg', tab: 'Dashboard and Notebook', h: 'The tell for every mix-up', b: ['Your grape mix-ups now show how to separate the two', 'Wines in your Notebook link to their Great Blend', 'Each blend’s page lists the bottles you’ve tasted'] }
];
var TOUR_I = 0, TOUR_SET = TOUR_CARDS;
function tourMajor() { var m = String(window.VERSION_LABEL || '').match(/(\d+)\./); return m ? +m[1] : 0; }
function tourOpen(point) {
  var el = document.getElementById('tour');
  if (!el) { el = document.createElement('div'); el.id = 'tour'; el.className = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'What’s new in Tasting Notes ' + TOUR_POINT); document.body.appendChild(el); }
  var had = parseFloat(recall('btn-tour-p')) || 0;
  TOUR_SET = point === true ? TOUR_CARDS.filter(function (c) { return c.p && +c.p > had; }) : TOUR_CARDS;
  TOUR_I = 0; tourPaint(); el.classList.add('show'); document.documentElement.classList.add('tour-on');
  store('btn-tour', tourMajor()); store('btn-tour-p', TOUR_POINT); store('btn-tour-new', null);
  setTimeout(function () { var c = el.querySelector('.tour-card'); if (c) { c.setAttribute('tabindex', '-1'); c.focus(); } }, 50);
}
function tourClose(go) {
  var el = document.getElementById('tour'); if (!el) return;
  el.classList.remove('show'); document.documentElement.classList.remove('tour-on');
  if (go) { var t = document.querySelector('#tabs [data-view="atlas"]'); if (t) t.click(); }
}
function tourPaint() {
  var el = document.getElementById('tour'), n = TOUR_SET.length, c = TOUR_SET[TOUR_I], last = TOUR_I === n - 1;
  el.innerHTML = '<div class="tour-card">' +
    '<div class="tour-top"><span>What’s new in ' + TOUR_POINT + (n > 1 ? ' · ' + (TOUR_I + 1) + ' of ' + n : '') + '</span>' + (last ? '<span class="tour-skip" style="visibility:hidden" aria-hidden="true">Skip</span>' : '<button type="button" class="tour-skip">Skip</button>') + '</div>' +
    '<div class="tour-shot"><img src="' + c.img + '" alt="The ' + esc(c.tab) + ' screen" decoding="async"></div>' +
    '<div class="tour-tx"><div class="tour-k">' + esc(c.tab) + '</div><h2>' + esc(c.h) + '</h2><ul>' + c.b.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
    '<div class="tour-bot"><div class="tour-dots" aria-hidden="true">' + (n < 2 ? [] : TOUR_SET).map(function (x, j) { return '<i' + (j === TOUR_I ? ' class="on"' : '') + '></i>'; }).join('') + '</div><div>' +
    (TOUR_I ? '<button type="button" class="tour-back">Back</button>' : '') + '<button type="button" class="tour-next">' + (last ? 'Explore' : 'Next') + '</button></div></div></div>';
  TOUR_SET.forEach(function (x, j) { if (j > TOUR_I && j <= TOUR_I + 1) { var im = new Image(); im.src = x.img; } });   // the next card's picture is ready before you tap
}
function tourStep(d) { var n = TOUR_SET.length; if (TOUR_I + d >= n) return tourClose(true); if (TOUR_I + d < 0) return; TOUR_I += d; tourPaint(); var c = document.querySelector('#tour .tour-card'); if (c) { c.setAttribute('tabindex', '-1'); c.focus(); } }
document.addEventListener('click', function (e) {
  if (e.target.closest('#tour .tour-next')) return tourStep(1);
  if (e.target.closest('#tour .tour-back')) return tourStep(-1);
  if (e.target.closest('#tour .tour-skip')) return tourClose(false);
  if (e.target.closest('#tourReplay')) { var s = document.getElementById('settings'); if (s) s.classList.remove('show'); tourOpen(); }
});
document.addEventListener('keydown', function (e) {
  var el = document.getElementById('tour'); if (!el || !el.classList.contains('show')) return;
  if (e.key === 'ArrowRight') tourStep(1); else if (e.key === 'ArrowLeft') tourStep(-1); else if (e.key === 'Escape') tourClose(false);
});
(function () {                                   // swipe between cards
  var x0 = null, y0 = 0;
  document.addEventListener('touchstart', function (e) { if (!e.target.closest('#tour')) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) tourStep(dx < 0 ? 1 : -1);
  }, { passive: true });
})();
/* called once the app has opened, and again when Welcome closes */
function tourCheck() {
  var w = document.getElementById('welcome'); if (w && w.classList.contains('show')) return;   // Welcome first; this runs again when it closes
  var cur = tourMajor(), seen = recall('btn-tour'); if (!cur) return;
  if (window.TN_UPDATED && typeof dirty !== 'undefined' && dirty) return;   // an update reloaded the app mid-note: wait for the next launch
  if (seen === null || seen === undefined) {
    TOUR_NEW = false; tourOpen();   // a brand-new user, or someone arriving from a version before the tour existed
    return;
  }
  if (cur > +seen) return tourOpen();
  if (cur === +seen && recall('btn-tour-p') !== TOUR_POINT) tourOpen(true);
}
window.tourCheck = tourCheck; window.tourOpen = tourOpen;
/*build*/(window.__V = window.__V || {})['tour'] = 'v7.3.1';
