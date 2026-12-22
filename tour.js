/* v4.60 What's New tour (v6.0 cards: the five headline features of 6.0).
   Shows once on a brand-new user's first launch (after Welcome), and once on the first launch after each x.0 upgrade.
   Point releases never show it; Settings › What's New replays it. */
var TOUR_NEW = recall('btn-welcome') !== 'done' && !(window.Sync && Sync.connected && Sync.connected());   // decided before Welcome can set its flag
if (TOUR_NEW) store('btn-tour-new', 1);   // kept until the tour has shown, so a sign-in round trip during Welcome doesn't lose it
var TOUR_CARDS = [   // v6.0
  { img: 'tour/v6-guide.jpg', tab: 'Wine Guide', h: 'Expanded country and region pages', b: ['Every country opens with climate, grapes, wine law, history and business', 'Region and sub-region pages with key facts, tables and Diploma facts', 'All 17 countries, from France to England and Wales'] },
  { img: 'tour/v6-maps.jpg', tab: 'Maps', h: 'Upgraded appellation maps', b: ['Drawn from real appellation boundaries', 'Rivers, lakes, seas and mountain shading, with every place named', 'Pinch to zoom, then tap a place to open it'] },
  { img: 'tour/v6-learn.jpg', tab: 'Wine Learner', h: 'Daily challenges that make Diploma study fun', b: ['Daily 5: two places to guess and three facts to judge, new every morning', 'Guess the Region, one clue at a time', 'True or False on Diploma facts, with streaks to keep you going'] },
  { img: 'tour/v6-flow.jpg', tab: 'Winemaking', h: 'Winemaking process flow charts', b: ['Step-by-step maps for white, red, rosé, sparkling and fortified wines', 'See where each decision point changes the style', 'Tap any step for the detail behind it'] },
  { img: 'tour/v6-app.jpg', tab: 'Appellations', h: 'Appellations that link to your notes', b: ['Climate, soils, grapes, producers and Diploma facts for 951 appellations', 'Your wines from each one, a tap away from the tasting note', 'Your blind record there, with a jump to your Dashboard'] }
];
var TOUR_I = 0;
function tourMajor() { var m = String(window.VERSION_LABEL || '').match(/(\d+)\./); return m ? +m[1] : 0; }
function tourOpen() {
  var el = document.getElementById('tour');
  if (!el) { el = document.createElement('div'); el.id = 'tour'; el.className = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'What’s new in Tasting Notes ' + tourMajor() + '.0'); document.body.appendChild(el); }
  TOUR_I = 0; tourPaint(); el.classList.add('show'); document.documentElement.classList.add('tour-on');
  store('btn-tour', tourMajor()); store('btn-tour-new', null);
  setTimeout(function () { var c = el.querySelector('.tour-card'); if (c) { c.setAttribute('tabindex', '-1'); c.focus(); } }, 50);
}
function tourClose(go) {
  var el = document.getElementById('tour'); if (!el) return;
  el.classList.remove('show'); document.documentElement.classList.remove('tour-on');
  if (go) { var t = document.querySelector('#tabs [data-view="atlas"]'); if (t) t.click(); }
}
function tourPaint() {
  var el = document.getElementById('tour'), n = TOUR_CARDS.length, c = TOUR_CARDS[TOUR_I], last = TOUR_I === n - 1;
  el.innerHTML = '<div class="tour-card">' +
    '<div class="tour-top"><span>What’s new in ' + tourMajor() + '.0 · ' + (TOUR_I + 1) + ' of ' + n + '</span>' + (last ? '<span></span>' : '<button type="button" class="tour-skip">Skip</button>') + '</div>' +
    '<div class="tour-shot"><img src="' + c.img + '" alt="The ' + esc(c.tab) + ' screen" decoding="async"></div>' +
    '<div class="tour-tx"><div class="tour-k">' + esc(c.tab) + '</div><h2>' + esc(c.h) + '</h2><ul>' + c.b.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
    '<div class="tour-bot"><div class="tour-dots" aria-hidden="true">' + TOUR_CARDS.map(function (x, j) { return '<i' + (j === TOUR_I ? ' class="on"' : '') + '></i>'; }).join('') + '</div><div>' +
    (TOUR_I ? '<button type="button" class="tour-back">Back</button>' : '') + '<button type="button" class="tour-next">' + (last ? 'Start exploring' : 'Next') + '</button></div></div></div>';
  TOUR_CARDS.forEach(function (x, j) { if (j > TOUR_I && j <= TOUR_I + 1) { var im = new Image(); im.src = x.img; } });   // the next card's picture is ready before you tap
}
function tourStep(d) { var n = TOUR_CARDS.length; if (TOUR_I + d >= n) return tourClose(true); if (TOUR_I + d < 0) return; TOUR_I += d; tourPaint(); var c = document.querySelector('#tour .tour-card'); if (c) { c.setAttribute('tabindex', '-1'); c.focus(); } }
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
  if (cur > +seen) tourOpen();
}
window.tourCheck = tourCheck; window.tourOpen = tourOpen;
/*build*/(window.__V = window.__V || {})['tour'] = 'v6.1';
