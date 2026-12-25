/* Tasting Notes 2 — Notebook, tasting card, PDF, sync status, start-up. */
var NB = { field: '(no filter)', value: '(all)', sort: 'Date & Wine #', group: 'Date, then Event', desc: true, q: '', mode: 'all', style: '', top: false, month: false, fav: false };   // mode/style/top/month: the quick-filter chips
var SEL = {}, selecting = false;

function setView(v) {
  view = v; document.body.setAttribute('data-view', v);
  $$('#tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-view') === v)); });
  if (v === 'notebook') renderNotebook();
  if (v === 'dash' && window.renderDash) renderDash();
  if (v === 'atlas' && window.renderAtlas) renderAtlas();   // v4.0
  window.scrollTo(0, 0);
}
$('tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var v = b.getAttribute('data-view');
  if (v === 'taste' && view !== 'taste' && !dirty && window.setIdle) setIdle(true);   // v3.59: coming to Tasting from elsewhere, nothing is open until you choose
  if (v === 'atlas' && window.AT && AT.stack && AT.stack.length) {   // v4.24 the Wine Guide tab always opens its home screen (Continue where you left off is there)
    var top = AT.stack[AT.stack.length - 1]; if (top && top.t !== 'home') { AT.stack.push({ t: 'home' }); if (window.atSave) atSave(); }
  }
  setView(v); });
/* reconnect Google on the taps that matter (Safari only opens Google's window from a tap) */
document.addEventListener('click', function (e) {
  if (!e.target.closest('#saveBtn, #nextBtn, #tabs button[data-view="notebook"]')) return;
  if (!Sync.connected() || Sync.signedIn() || !navigator.onLine) return;
  Sync.signIn().then(function () { Sync.soon(); }, function () {});
}, true);

function setData(all) {
  ALL = all || [];
  WINES = ALL.filter(function (w) { return w.ymd && w.wineNo !== ''; }).map(function (w) { return { d: w.ymd, n: Number(w.wineNo) }; });
  var pick = function (keys) { var seen = {};
    ALL.forEach(function (w) { keys.forEach(function (k) { var v = String(w[k] || '').trim(); if (v && !seen[v.toLowerCase()]) seen[v.toLowerCase()] = v; }); });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return a.localeCompare(b); }); };
  LISTS = { grape: pick(['gGrape', 'aGrape']), country: pick(['gCountry', 'aCountry']), region: pick(['gRegion', 'aRegion']), event: pick(['event']) };
  ['grape', 'country', 'region', 'event'].forEach(function (k) {
    var seen = {}, all = (LISTS[k] || []).concat(WSET_LISTS[k] || []).filter(function (v) { var key = answerKey(v); if (seen[key]) return false; seen[key] = 1; return true; });
    $('dl-' + k).innerHTML = all.map(function (v) { var lb = k === 'region' && window.D3LBL ? D3LBL[answerKey(v)] : ''; return '<option value="' + esc(v) + '"' + (lb ? ' label="' + esc(lb) + '"' : '') + '>'; }).join(''); });
  if (view === 'notebook') renderNotebook();
  if (view === 'dash' && window.renderDash) renderDash();
  if (ALL.length && typeof rvSweepStart === 'function') rvSweepStart();
}
function refreshPhotoIds() { return DB.keys('photos').then(function (k) { PHOTO_IDS = {}; (k || []).forEach(function (id) { PHOTO_IDS[id] = true; }); }); }
function fillThumbs(wines) {
  var need = wines.filter(function (w) { return PHOTO_IDS[w.id] && !THUMBS[w.id]; });
  if (!need.length) return;
  Promise.all(need.map(function (w) { return Photos.urls(w.id).then(function (x) { if (x) THUMBS[w.id] = x; }); })).then(function () { if (view === 'notebook') renderNotebook(); });
}

/* ====================================================================== Notebook list */
function shownWines() {
  var wines = applyFilterSort(ALL, NB.field, NB.value, NB.sort, NB.desc ? 'Descending' : 'Ascending'), q = NB.q.trim().toLowerCase();
  wines = wines.filter(quickOk);
  if (!q) return wines;
  var keys = ['producer', 'event', 'aGrape', 'aRegion', 'aCountry', 'aVintage', 'gGrape', 'gRegion', 'gCountry', 'appNotes', 'aromas', 'noseNotes', 'flavors', 'tanNature', 'palate', 'qReason', 'aReason', 'quality', 'color'];
  return wines.filter(function (w) { return keys.some(function (k) { return String(w[k] || '').toLowerCase().indexOf(q) >= 0; }); });
}
/* ---- quick filters: one tap, pinned under the search */
function nbStyle(w) { var s = window.wStyle ? wStyle(w) : w.type; return s === 'Sparkling' || s === 'Fortified' ? s : w.type || ''; }
function quickOk(w) {
  if (NB.mode === 'blind' && w.open) return false;
  if (NB.mode === 'open' && !w.open) return false;
  if (NB.style && nbStyle(w) !== NB.style) return false;
  if (NB.top && w.quality !== 'Outstanding') return false;
  if (NB.month) { var t = today().slice(0, 7); if ((w.ymd || '').slice(0, 7) !== t) return false; }
  if (NB.fav && !w.fav) return false;
  return true;
}
function quickOn() { return NB.mode !== 'all' || !!NB.style || NB.top || NB.month || NB.fav; }
function paintQuick() {
  var el = $('nbQuick'); if (!el) return;
  var chip = function (attr, val, label, on) { return '<button type="button" class="qchip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-q' + attr + '="' + val + '">' + label + '</button>'; };
  el.innerHTML = chip('mode', 'all', 'All', NB.mode === 'all' && !quickOn()) + chip('mode', 'blind', 'Blind', NB.mode === 'blind') + chip('mode', 'open', 'Open', NB.mode === 'open') + '<i class="qsep" aria-hidden="true"></i>' +
    ['Red', 'White', 'Rosé', 'Sparkling', 'Fortified'].map(function (t) { return chip('style', t, '<i class="qdot q-' + t.replace('é', 'e').toLowerCase() + '"></i>' + t, NB.style === t); }).join('') + '<i class="qsep" aria-hidden="true"></i>' +
    chip('fav', '1', STAR_ICON + 'Favorites', NB.fav) + chip('top', '1', 'Outstanding', NB.top) + chip('month', '1', 'This month', NB.month);
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('#nbQuick .qchip, #list [data-qmode]'); if (!b) return;
  if (b.hasAttribute('data-qmode')) { var m = b.getAttribute('data-qmode'); if (m === 'all') { NB.mode = 'all'; NB.style = ''; NB.top = false; NB.month = false; NB.fav = false; } else NB.mode = NB.mode === m ? 'all' : m; }
  else if (b.hasAttribute('data-qstyle')) { var s = b.getAttribute('data-qstyle'); NB.style = NB.style === s ? '' : s; }
  else if (b.hasAttribute('data-qtop')) NB.top = !NB.top;
  else if (b.hasAttribute('data-qmonth')) NB.month = !NB.month;
  else if (b.hasAttribute('data-qfav')) NB.fav = !NB.fav;
  saveNb();
});
/* ---- a row's right side: the blind score as a colored chip, your quality call, the critics' average */
var QCLS = { 'Outstanding': 'q-out', 'Very Good': 'q-vg', 'Good': 'q-g', 'Acceptable': 'q-a', 'Poor': 'q-p', 'Faulty': 'q-p' };
/* ---- v3.5 favorites: a gold star on the row and the card; the card's button adds or removes it */
var STAR = '<svg class="fav-star" viewBox="0 0 20 20" role="img" aria-label="Favorite"><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>';
var STAR_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>';
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-fav]'); if (!b) return;
  var id = b.getAttribute('data-fav'), w = ALL.filter(function (x) { return x.id === id; })[0]; if (!w) return;
  var on = !w.fav;
  api('appSetFav', id, on).then(function (x) {
    if (!x) return; setData(x.all);
    var nw = ALL.filter(function (y) { return y.id === id; })[0];
    if (nw && $('cardSheet').classList.contains('show')) { var hd = $('cardBody').querySelector('.tc-head'), tmp = document.createElement('div'); tmp.innerHTML = cardHTML(nw); var nh = tmp.querySelector('.tc-head'); if (hd && nh) hd.outerHTML = nh.outerHTML; }
    toast(on ? 'Added to Favorites' : 'Removed from Favorites');
  });
});
function badgesHTML(w) {                                                // your quality call and the critics; open / unrevealed wines say so
  var h = '';
  if (w.quality) h += '<span class="b-q ' + (QCLS[w.quality] || '') + '">' + esc(w.quality) + '</span>';
  var cs = window.criticScore ? criticScore(w) : null; if (cs !== null) h += '<span class="b-cr">Critics ' + Math.round(cs) + '</span>';
  if (w.open) h += '<em class="b-open">Tasted open</em>';
  else if (w.score === '') h += '<em class="b-open">Blind \u00b7 not revealed</em>';
  // v3.9: the blind score and hit dots are off the Notebook list (they stay on the wine card)
  return h;
}
function scoreBand(s) { if (s === '' || s == null) return ''; s = Number(s); return s >= 3 ? 's-hi' : s >= 2 ? 's-mid' : 's-lo'; }   // the same green, gold and pink as the Notebook chips and the Dashboard
function wineColor(w) { var t = (window.CHIPC && CHIPC[w.type]) || {}, c = t[w.color]; return c ? 'linear-gradient(180deg,' + c[0] + ',' + c[1] + ')' : (SWC[w.color] || ''); }
function idParts(w) {                                                  // the identity line in whole parts: a line never ends on a dot
  return [['g', w.aGrape], ['r', w.aRegion], ['c', w.aCountry], ['v', w.aVintage]].filter(function (x) { return x[1]; }).map(function (x) {   // v4.41 grape, place and country open the Wine Guide
    var h = x[0] === 'g' ? guideGrapes(x[1]) : x[0] === 'r' ? guideApp(w.aRegion, w.aCountry) : x[0] === 'c' && window.D3G && D3G.countries.indexOf(x[1]) >= 0 ? guideBtn({ t: 'country', c: x[1] }, esc(x[1])) : esc(x[1]);
    return '<span class="idp">' + h + '</span>'; }).join('');
}
function idLine(w) { return [w.aGrape, w.aRegion, w.aCountry, w.aVintage].filter(Boolean).join(' · '); }
function labHTML(w, cls) {
  var th = THUMBS[w.id];
  var wc = wineColor(w);   // no photo: the tile is filled with the wine's own color
  return th ? '<img class="lab ' + (cls || '') + '" src="' + th.thumb + '" data-full="' + th.full + '" alt="Label">' : '<span class="lab none ' + (cls || '') + (wc ? ' filled' : '') + '" style="--wc:' + (SWC[w.color] || 'var(--line-2)') + (wc ? ';--wcg:' + wc : '') + '"' + (w.color ? ' role="img" aria-label="' + esc(w.color) + '"' : '') + '></span>';
}
function dotsHTML(w) { if (w.open || !w.hits) return ''; return '<span class="dots">' + w.hits.map(function (h) { return '<i class="' + (h === null ? '' : h === 0.5 ? 'h' : h ? 'y' : 'n') + '"></i>'; }).join('') + '</span>'; }
function syncAgo() {                                                   // "Synced 2 min ago" under the search, for people using a Google Sheet
  if (!window.Sync || !Sync.connected()) return '';
  var st = Sync.state(), t = +(Sync.config().lastSync || 0);
  if (st === 'syncing') return ' · <span class="sy">Syncing…</span>';
  if (st === 'signin') return ' · <span class="sy warn">Sync paused</span>';
  if (st === 'error') return ' · <span class="sy warn">Not synced</span>';
  if (!t) return '';
  var m = Math.round((Date.now() - t) / 60000);
  return ' · <span class="sy">Synced ' + (m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + '</span>';
}
setInterval(function () { var sh = $('showing'); if (sh && sh.querySelector('.sy') && !document.hidden) { var y = sh.querySelector('.sy'); y.outerHTML = syncAgo().replace(/^ · /, ''); } }, 60000);
function rowHTMLnb(w) {
  var title = w.producer || w.aGrape || 'Not yet revealed', sub = w.producer ? idLine(w) : !w.aGrape && w.gGrape ? 'My guess: ' + [w.gGrape, w.gRegion].filter(Boolean).join(' · ') : idLine(w);
  var acts = selecting || !w.ymd ? '' : '<div class="ract" aria-hidden="true"><button type="button" class="ra edit" tabindex="-1" data-edit="' + w.ymd + '|' + w.wineNo + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5l3 3L6 13H3v-3z"/></svg>Edit</button><button type="button" class="ra share" tabindex="-1" data-pdf1="' + esc(w.id) + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10V2M5 4.8L8 2l3 2.8M4.5 7H3.5v7h9V7h-1"/></svg>PDF</button><button type="button" class="ra del" tabindex="-1" data-del="' + esc(w.id) + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>Delete</button></div>';
  var photo = !!THUMBS[w.id] || !!PHOTO_IDS[w.id], cols = 2 + (selecting ? 1 : 0) + (photo ? 1 : 0);   // a label photo shows when there is one (v3.2: no color stripe)
  return '<div class="rw2">' + acts + '<button type="button" class="row c' + cols + (SEL[w.id] ? ' sel' : '') + '" data-id="' + esc(w.id) + '">' + (selecting ? '<span class="pick">' + (SEL[w.id] ? '✓' : '') + '</span>' : '') + (photo ? labHTML(w) : '') +
    '<span class="w"><b' + (w.producer || w.aGrape ? '' : ' class="un"') + '>' + (w.fav ? STAR + ' ' : '') + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '<small>' + esc(['Wine ' + w.wineNo, w.color].filter(Boolean).join(' · ')) + '</small></span>' +
    '<span class="sc b-col">' + badgesHTML(w) + '</span></button></div>';
}
/* v3.47: Group by, chosen in Filter and Sort. Groups come in a natural order (newest dates and vintages first, quality
   from Outstanding down, colors light to dark); within a group the wines keep the chosen sort. Blanks go last. */
var GROUPS = [['None', ''], ['Date, then Event', 'ymd'], ['Tasting / Event', 'event'], ['Wine type', 'style'], ['Color', 'color'], ['Grape (actual)', 'aGrape'],
  ['Country (actual)', 'aCountry'], ['Region (actual)', 'aRegion'], ['Vintage (actual)', 'aVintage'], ['Quality', 'quality'], ['Blind or open', 'open']];
function grpField() { var g = GROUPS.filter(function (x) { return x[0] === NB.group; })[0]; return g ? g[1] : ''; }
function grpKey(w, f) {
  if (f === 'style') return nbStyle(w);
  if (f === 'open') return w.open ? 'Tasted open' : 'Tasted blind';
  if (f === 'color') return w.color ? nice(w.color) : '';
  return String(w[f] || '').trim();
}
function grpOrder(wines, f) {
  var keys = {}, newest = !(NB.sort === 'Date & Wine #' && !NB.desc);
  wines.forEach(function (w) { var k = grpKey(w, f), d = w.ymd || ''; if (!(k in keys) || d > keys[k]) keys[k] = d; });
  var rank = function (k) {
    if (f === 'ymd' || f === 'aVintage') return newest ? -Number(String(k).replace(/\D/g, '') || 0) : Number(String(k).replace(/\D/g, '') || 0);
    if (f === 'event') return newest ? -Number(keys[k].replace(/\D/g, '') || 0) : Number(keys[k].replace(/\D/g, '') || 0);
    if (f === 'quality') return -idx(L.quality, k);
    if (f === 'style') return idx(['White', 'Rosé', 'Red', 'Sparkling', 'Fortified'], k);
    if (f === 'color') { var w0 = wines.filter(function (w) { return grpKey(w, f) === k; })[0]; return idx(L.type, w0.type) * 100 + idx(L.colorAll, w0.color); }
    if (f === 'open') return k === 'Tasted blind' ? 0 : 1;
    return 0;
  };
  var list = Object.keys(keys).sort(function (a, b) { if (!a !== !b) return a ? -1 : 1; var d = rank(a) - rank(b); return d || a.localeCompare(b); });
  var pos = {}; list.forEach(function (k, n) { pos[k] = n; });
  var evp = {};                                                         // v3.48: by date, then by tasting event (in the order the event's first wine comes)
  if (f === 'ymd') wines.forEach(function (w, n) { var k = (w.ymd || '') + '|' + (w.event || ''); if (!(k in evp)) evp[k] = n + (w.event ? 0 : 1e6); });   // wines with no event come last on their date
  return wines.slice().sort(function (a, b) { return pos[grpKey(a, f)] - pos[grpKey(b, f)] || (f === 'ymd' ? evp[(a.ymd || '') + '|' + (a.event || '')] - evp[(b.ymd || '') + '|' + (b.event || '')] : 0); });   // stable: the chosen sort holds inside each group
}
function grpLabel(k, f) {
  if (f === 'ymd') return k ? new Date(k + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date';
  if (f === 'event') return k || 'No event';
  if (f === 'quality' && k) return k + ' quality';
  return k || 'Not recorded';
}
function renderNotebook() {
  var f = grpField(), wines = shownWines(), html = '', last = null, lastEv = null, split = false;
  if (f) wines = grpOrder(wines, f);
  var filtered = NB.field !== '(no filter)' && NB.value !== '(all)';
  $('showing').innerHTML = !ALL.length ? '' : (filtered ? esc(NB.field) + ': <b>' + esc(NB.value) + '</b> · ' : '') + wines.length + ' of ' + ALL.length + ' wine' + (ALL.length === 1 ? '' : 's') +
    (NB.q.trim() ? ' matching “' + esc(NB.q.trim()) + '”' : '') + (f && NB.group !== 'Date, then Event' ? ' · grouped by ' + esc(NB.group.replace(/ \(actual\)$/, '').toLowerCase()) : '') + ' · ' + esc(NB.sort.toLowerCase()) + syncAgo();
  $('nbCount').textContent = ALL.length + ' wine' + (ALL.length === 1 ? '' : 's');
  $('filterBtn').classList.toggle('on', filtered || NB.sort !== 'Date & Wine #' || !NB.desc || NB.group !== 'Date, then Event');
  paintQuick();
  wines.forEach(function (w) {
    var gk = f ? grpKey(w, f) : null;
    if (f && gk !== last) {
      var grp = wines.filter(function (x) { return grpKey(x, f) === gk; });
      var evs = f === 'ymd' ? grp.map(function (x) { return x.event || ''; }).filter(function (v, j, a) { return a.indexOf(v) === j; }) : [];
      split = evs.length > 1 || (evs.length === 1 && !!evs[0]);           // the date's wines come under their event
      var sum = (f === 'ymd' || f === 'event') && gk && grp.length > 1 && !selecting && !(f === 'ymd' && evs.length === 1 && evs[0]) ? '<button type="button" class="lnk fsum" data-fsum="' + esc((f === 'event' ? 'e:' : 'd:') + gk) + '">Summary \u203a</button> ' : '';
      var pen = f === 'ymd' && gk && !selecting ? '<button type="button" class="grp-ed" data-evdate="' + esc(gk) + '" aria-label="Name the event for this date"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 2.5l2.5 2.5L6 12.5l-3.2.7.7-3.2z"/></svg></button>' : '';
      html += '<div class="grp"><b>' + esc(grpLabel(gk, f)) + pen + '</b><span>' + sum + esc(grp.length + ' wine' + (grp.length === 1 ? '' : 's')) + '</span></div>';
      last = gk; lastEv = null;
    }
    if (f === 'ymd' && split && (w.event || '') !== lastEv) {
      lastEv = w.event || '';
      var eg = wines.filter(function (x) { return x.ymd === w.ymd && (x.event || '') === lastEv; });
      html += '<div class="sgrp"><b>' + esc(lastEv || 'No event') + '</b><span>' + (lastEv && eg.length > 1 && !selecting ? '<button type="button" class="lnk fsum" data-fsum="' + esc('x:' + w.ymd + '|' + lastEv) + '">Summary \u203a</button> ' : '') + esc(eg.length + ' wine' + (eg.length === 1 ? '' : 's')) + '</span></div>';
    }
    html += rowHTMLnb(w);
  });
  $('list').innerHTML = wines.length ? html : (ALL.length ? '<div class="empty"><h3>No wines to show</h3><p>Nothing matches. Try clearing the search, the filter' + (quickOn() ? ', or tap <button type="button" class="lnk" data-qmode="all">All</button> above' : '') + '.</p></div>'
    : '<div class="empty first"><h3>Your notebook is empty</h3><p>Click <button type="button" class="lnk" data-go="taste">Tasting</button> above to start a new tasting note</p></div>');
  $('nbView').classList.toggle('selecting', selecting);
  fillThumbs(wines);
}
$('q').addEventListener('input', function () { NB.q = this.value; clearTimeout(this.t); this.t = setTimeout(renderNotebook, 120); });   // redraw once typing pauses
$('list').addEventListener('click', function (e) {
  if (e.target.closest('.ract')) return;
  var r = e.target.closest('.row'); if (!r) return; var id = r.getAttribute('data-id');
  if (SWIPE.justMoved) { SWIPE.justMoved = false; return; }
  if (SWIPE.open) { closeSwipe(); return; }
  if (selecting) { if (SEL[id]) delete SEL[id]; else SEL[id] = true; paintSel(); r.classList.toggle('sel', !!SEL[id]); r.querySelector('.pick').textContent = SEL[id] ? '✓' : ''; return; }
  var w = ALL.filter(function (x) { return x.id === id; })[0]; if (!w) return;
  openCard(w);
});
function openCard(w) {
  findPrice(w); findReviews(w); $('cardBody').innerHTML = cardHTML(w); sheet('cardSheet'); var pn = $('cardSheet').querySelector('.panel'); pn.scrollTop = 0;   // each wine opens at its top
  pn.style.setProperty('--phh', pn.querySelector('.ph').offsetHeight + 'px');                     // the wine's name and photo stay pinned just under Done
}
$('cardClose').onclick = function () { sheet('cardSheet', false); };
document.addEventListener('click', function (e) {
  var at = e.target.closest('[data-addto]');   // v3.11: a new wine on this wine's date, next number, same event
  if (at) { var d0 = at.getAttribute('data-addto'), e0 = at.getAttribute('data-ev'); startAt(d0, e0).then(function (ok) { if (ok) sheet('cardSheet', false); }); return; }
  var ed = e.target.closest('[data-edit]');
  if (ed) { var p = ed.getAttribute('data-edit').split('|'); guard('Open this wine?').then(function (go) { if (!go) return; sheet('cardSheet', false); openWine(p[0], +p[1]); }); return; }
  var one = e.target.closest('[data-pdf1]');
  if (one) { var w = ALL.filter(function (x) { return x.id === one.getAttribute('data-pdf1'); })[0]; if (w) sharePdf([w], w.producer || w.aGrape || 'Tasting note'); return; }
  var im = e.target.closest('.card img.lab, .row img.lab'); if (im && !selecting && e.target.closest('.card')) { showPhoto(im.getAttribute('data-full')); }
});

/* ---- Filter sheet */
$('filterBtn').onclick = function () {
  $('fField').innerHTML = FILTERS.map(function (f) { return '<option>' + esc(f[0]) + '</option>'; }).join(''); $('fField').value = NB.field; fillValues();
  $('sField').innerHTML = SORTS.map(function (s) { return '<option>' + esc(s[0]) + '</option>'; }).join(''); $('sField').value = NB.sort;
  $('gField').innerHTML = GROUPS.map(function (g) { return '<option>' + esc(g[0]) + '</option>'; }).join(''); $('gField').value = NB.group;
  paintOrd(); sheet('filterSheet');
};
function fillValues() { var o = filterOptions(ALL, NB.field); if (o.indexOf(NB.value) < 0) NB.value = '(all)'; $('fValue').innerHTML = o.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join(''); $('fValue').value = NB.value; $('fValue').disabled = NB.field === '(no filter)'; }
function paintOrd() { $$('#ordSeg button').forEach(function (b) { b.classList.toggle('on', (b.getAttribute('data-o') === 'd') === NB.desc); }); }
function saveNb() { store(NB_KEY, { field: NB.field, value: NB.value, sort: NB.sort, group: NB.group, desc: NB.desc, mode: NB.mode, style: NB.style, top: NB.top, month: NB.month, fav: NB.fav, dv: 2 }); renderNotebook(); }
$('fField').onchange = function () { NB.field = this.value; NB.value = '(all)'; fillValues(); saveNb(); };
$('fValue').onchange = function () { NB.value = this.value; saveNb(); };
$('sField').onchange = function () { NB.sort = this.value; saveNb(); };
$('gField').onchange = function () { NB.group = this.value; saveNb(); };
$('ordSeg').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; NB.desc = b.getAttribute('data-o') === 'd'; paintOrd(); saveNb(); };
$('fReset').onclick = function () { NB.field = '(no filter)'; NB.value = '(all)'; NB.sort = 'Date & Wine #'; NB.group = 'Date, then Event'; NB.desc = true; $('fField').value = NB.field; fillValues(); $('sField').value = NB.sort; $('gField').value = NB.group; paintOrd(); saveNb(); };
$('filterDone').onclick = function () { sheet('filterSheet', false); };
$('fSelect').onclick = function () { sheet('filterSheet', false); setSelecting(true); };
$('fPdf').onclick = function () { sheet('filterSheet', false); var f = NB.field !== '(no filter)' && NB.value !== '(all)'; sharePdf(shownWines(), f ? NB.value : ''); };
$('selBtn').onclick = function () { setSelecting(!selecting); };
$('pdfBtn').onclick = function () { var f = NB.field !== '(no filter)' && NB.value !== '(all)'; sharePdf(shownWines(), f ? NB.value : ''); };

/* ---- select → Share PDF / Send to a Friend */
function setSelecting(on) { selecting = on; if (!on) SEL = {}; $('selbar').classList.toggle('show', on); $('selBtn').textContent = on ? 'Cancel' : 'Select'; renderNotebook(); paintSel(); }
function paintSel() { var n = Object.keys(SEL).length; $('selN').textContent = n + ' selected'; $('selPdf').disabled = $('selSend').disabled = $('selWl').disabled = !n; }
function selectedWines() { return shownWines().filter(function (w) { return SEL[w.id]; }); }
$('selDone').onclick = function () { setSelecting(false); };
$('selAll').onclick = function () { shownWines().forEach(function (w) { SEL[w.id] = true; }); renderNotebook(); paintSel(); };
$('selPdf').onclick = function () { var l = selectedWines(); sharePdf(l, flightTitle(l)); };
$('selWl').onclick = function () { var l = selectedWines(); if (l.length) wineListAsk(l); };   // v3.58: a Wine List of any wines you pick
$('selSend').onclick = function () {
  var list = selectedWines(), title = flightTitle(list); toast('Preparing the file…');
  Backup.make(list.map(function (w) { return w.id; }), true, title).then(function (file) {
    readyToShare(new Blob([JSON.stringify(file)], { type: 'application/json' }), fileSafe(title) + '.tasting.json', title,
      'Your file of ' + list.length + ' wine' + (list.length === 1 ? '' : 's') + ' is ready. Your friend opens it in the app with Settings › Restore or Import.');
  }).catch(function (err) { toast(err.message || 'Could not share'); });
};

/* ====================================================================== the tasting card */
function cap(s) { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function sent(s) { s = cap(s); return s && !/[.!?]$/.test(s) ? s + '.' : s; }
function lw(v) { return nice(v).toLowerCase(); }
/* ---- the written note, in the full sentences of the WSET Systematic Approach.
   Each assessed term is stated as a sentence ("The acidity is Medium Plus.") with the SAT term capitalized;
   descriptors are grouped by where they come from (primary, secondary, tertiary) using the Lexicon;
   the taster's own comments follow in the same voice. */
function andList(a) { a = a.filter(Boolean); return a.length < 2 ? (a[0] || '') : a.length === 2 ? a[0] + ' and ' + a[1] : a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1]; }   // v3.30: serial comma for three or more
function term(v) { return nice(v); }                                   // SAT terms keep their capitals: Pale, Medium Plus, Off-Dry
var RIPE = { 'unripe fruit': 'Unripe', 'ripe fruit': 'Ripe', 'dried fruit': 'Dried', 'cooked fruit': 'Cooked' };
var ORIGIN_WORD = { p: 'primary', s: 'secondary', t: 'tertiary' };
/* ---- the written note, following the WSET L4 Tasting Guidance (Issue 1.4, 2023):
   - every structural component is named with its single SAT level ("The acidity is Medium Plus.")
   - clarity and condition are written first in their sections ("The wine is Clear." "The nose is Clean."); a fault is flagged
   - aromas and flavors follow the Lexicon: specific descriptors grouped by type, in Lexicon order, without cluster names
     ("primary aromas of blackcurrant, black cherry and mint; secondary aromas of vanilla"); "autolysis" is never
     written for a still wine (say "lees contact"),
     "simple" is stated when chosen, and fruit character (ripe, cooked…) follows
   - order follows the SAT: Nose = intensity, aromas, development; Palate = sweetness … flavor intensity, flavors, other
     observations, finish
   - Quality states the level, then specific reasons drawn from the note; Bottle aging uses the SAT wording and gives reasons */
var CLUSTER_NAME = { 'Red fruit': 'red fruit', 'Black fruit': 'black fruit', 'Citrus fruit': 'citrus fruit', 'Green fruit': 'green fruit',
  'Stone fruit': 'stone fruit', 'Tropical fruit': 'tropical fruit', 'Dried and cooked fruit': 'dried fruit', 'Flowers': 'floral',
  'Herbaceous': 'herbaceous', 'Herbal': 'herbal', 'Pepper and licorice': 'spice', 'Sweet spice': 'sweet spice', 'Oak': 'oak',
  'Lees and autolysis': 'lees contact', 'Malolactic': 'malolactic', 'Earth and savory': 'bottle age', 'Nut, honey and caramel': 'nut and honey',
  'Mineral': 'mineral', 'Flor': 'flor', 'Fruit style': '' };
var CLUSTER_ORDER = []; LEXFAM.forEach(function (f) { f.clusters.forEach(function (c) { CLUSTER_ORDER.push(c[0]); }); });
/* v3.29 descriptors in sentences: common words lowercase, proper nouns keep their capital (Meyer lemon, Earl Grey, Bing cherry) */
var PROPER_W = {}, PROPER_P = { 'dr pepper': 'Dr Pepper', 'coca cola': 'Coca-Cola', 'coca-cola': 'Coca-Cola', 'jolly rancher': 'Jolly Rancher', 'earl grey': 'Earl Grey', 'granny smith': 'Granny Smith',
  'herbes de provence': 'herbes de Provence', 'turkish delight': 'Turkish delight', 'black forest': 'Black Forest', 'key lime': 'key lime', 'christmas cake': 'Christmas cake', 'christmas pudding': 'Christmas pudding', 'pink lady': 'Pink Lady', 'grand marnier': 'Grand Marnier' };
['Meyer', 'Bing', 'Rainier', 'Morello', 'Marasca', 'Amarena', 'Montmorency', 'Bosc', 'Bartlett', 'Anjou', 'Comice', 'Concord', 'Mission', 'Medjool', 'Seville', 'Valencia', 'Marcona', 'Kalamata', 'Cavaillon',
 'Darjeeling', 'Assam', 'Sichuan', 'Szechuan', 'Tahitian', 'Madagascar', 'Mexican', 'Thai', 'Chinese', 'Indian', 'Turkish', 'Sicilian', 'Spanish', 'Moroccan', 'Italian', 'French', 'English', 'Asian',
 'Mediterranean', 'Provençal', 'Provence', 'Christmas', 'Cox', 'Fuji', 'Gala', 'Honeycrisp', 'Bramley', 'Calvados', 'Cointreau', 'Chartreuse', 'Amaretto', 'Nutella', 'Werther'].forEach(function (n) { PROPER_W[n.toLowerCase()] = n; });
function descWord(t) {
  t = String(t || '').trim().replace(/[.;:]+$/, ''); var l = t.toLowerCase();
  if (window.WORDHOME && WORDHOME[l]) return wordLabel(WORDHOME[l].w).toLowerCase();
  var out = t.split(/(\s+|-)/).map(function (w) { var k = w.toLowerCase(); if (PROPER_W[k]) return PROPER_W[k]; if (/[A-Z]/.test(w.slice(1)) || (w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w))) return w; return k; }).join('');
  Object.keys(PROPER_P).forEach(function (ph) { out = out.replace(new RegExp('\\b' + ph.replace(/[-]/g, '[- ]') + '\\b', 'i'), PROPER_P[ph]); });
  return out;
}
function descParts(raw, noun) {                                        // noun: 'aromas' or 'flavors'
  var seen = {}, toksIn = String(raw || '').split(/\s*,\s*/).map(function (t) { return t.trim().replace(/[.;:]+$/, ''); }).filter(function (t) { var k = t.toLowerCase(); if (!t || seen[k]) return false; seen[k] = 1; return true; });
  var byType = { p: {}, s: {}, t: {} }, own = [], ripe = [], simple = false, words = { p: [], s: [], t: [] };
  toksIn.forEach(function (t) {
    var k = t.toLowerCase();
    if (k === 'simple') { simple = true; return; }
    if (RIPE[k]) { ripe.push(RIPE[k]); return; }
    var h = WORDHOME[k]; if (!h) { own.push(descWord(t)); return; }
    var lab = wordLabel(h.w).toLowerCase(); (byType[h.t][h.c] = byType[h.t][h.c] || []).push(lab); words[h.t].push(lab);
  });
  var used = ['p', 's', 't'].filter(function (o) { return Object.keys(byType[o]).length; });
  var groups = used.map(function (o) {
    var cl = Object.keys(byType[o]).sort(function (a, b) { return CLUSTER_ORDER.indexOf(a) - CLUSTER_ORDER.indexOf(b); });
    return [].concat.apply([], cl.map(function (c) { return byType[o][c]; }));   // descriptors only, no cluster names
  });
  var list = '';
  if (used.length > 1 || (used.length === 1 && used[0] !== 'p')) {
    var parts = used.map(function (o, i) { return ORIGIN_WORD[o] + ' ' + noun + ' of ' + andList(groups[i]); });
    list = parts.length === 1 ? parts[0] : parts.length === 2 ? parts[0] + ' and ' + parts[1] : parts.slice(0, -1).join('; ') + '; and ' + parts[parts.length - 1];   // semicolons only when three groups carry their own commas
  } else if (used.length) list = noun + ' of ' + andList(groups[0]);
  if (simple && list) list = 'simple ' + list;
  return { list: list, own: own, ripe: ripe, simple: simple && !list, words: words, types: used };
}
function descSentences(raw, noun) {
  var d = descParts(raw, noun), out = [];
  if (d.list) out.push('It shows ' + d.list + '.');
  else if (d.simple) out.push('The ' + noun + ' are simple.');
  if (d.own.length) out.push((d.list ? 'There are also notes of ' : 'It shows ' + noun + ' of ') + andList(d.own) + '.');
  if (d.ripe.length) out.push('The fruit character is ' + andList(d.ripe) + '.');
  return out.join(' ');
}
function rank(v, list) { return (S[list] || []).indexOf(v); }
function qualityReasons(w) {                                           // specific evidence for each reason the taster ticked
  var bl = String(w.blic || '').split(/\s*,\s*/).filter(Boolean).map(function (x) { return x.toLowerCase(); }), R = [];
  var a = descParts(w.aromas, 'aromas'), fl0 = String(w.flavors || '').split(/\s*,\s*/).filter(Boolean), f = descParts((fl0.some(isSame) ? [String(w.aromas || '')] : []).concat(fl0.filter(function (x) { return !isSame(x); })).join(', '), 'flavors');
  var fruitInt = w.flavInt || w.noseInt;
  if (bl.indexOf('balance') >= 0) {
    var struct = [w.acidity && term(w.acidity) + ' acidity', w.tannin && term(w.tannin) + ' tannins'].filter(Boolean);
    if (w.sweetness && rank(w.sweetness, 'sweetness') >= 3 && w.acidity) R.push('The sweetness is balanced by ' + term(w.acidity) + ' acidity.');
    else if (struct.length && fruitInt) R.push('The ' + andList(struct) + ' ' + (struct.length > 1 ? 'are' : 'is') + ' balanced by ' + term(fruitInt) + ' fruit intensity.');
    else R.push('The structure and fruit are in balance.');
    if (w.alcohol === 'High') R.push('The High alcohol is integrated rather than hot.');
  }
  if (bl.indexOf('intensity') >= 0 && fruitInt) R.push('The ' + term(fruitInt) + ' intensity gives concentrated, well-defined flavors.');
  if (bl.indexOf('length') >= 0 && w.finish) R.push('The ' + term(w.finish) + ' finish lifts the quality.');
  if (bl.indexOf('complexity') >= 0) {
    var types = ['p', 's', 't'].filter(function (o) { return a.words[o].length || f.words[o].length; });
    var eg = types.map(function (o) { return (a.words[o].concat(f.words[o]))[0]; });
    if (types.length > 1) R.push('Complexity comes from ' + andList(types.map(function (o) { return ORIGIN_WORD[o]; })) + ' characters (' + eg.join(', ') + ').');
    else { var pw = a.words.p.concat(f.words.p).filter(function (x, i, all) { return all.indexOf(x) === i; }).slice(0, 3); R.push('Complexity comes from a range of primary characters' + (pw.length ? ' (' + pw.join(', ') + ')' : '') + '.'); }
  }
  return R;
}
function agingReasons(w) {                                              // used only when the taster hasn't written their own
  var a = descParts(w.aromas, 'aromas'), R = [], ok = w.aging === 'Suitable';
  if (ok) {
    var st = [w.flavInt && term(w.flavInt) + ' flavor intensity', w.acidity && term(w.acidity) + ' acidity', w.tannin && term(w.tannin) + ' tannins'].filter(Boolean);
    if (st.length) R.push('It has the concentration and structure to improve, with ' + andList(st) + '.');
    if (a.words.t.length) R.push('Tertiary characters are starting to show and should develop further.');
    else if (st.length) R.push('Its primary fruit should develop tertiary complexity with time.');
  } else {
    if (/fully/i.test(w.development || '')) R.push('It is Fully Developed and will keep but not improve.');
    else if ((w.flavInt && rank(w.flavInt, 'intensity') <= 1) || a.simple || /^simple /.test(a.list)) R.push('It lacks the concentration to improve in bottle, and its primary fruit will fade.');
  }
  return R;
}
// v3.3 the style conclusions for sparkling, fortified and sweet wines, in one or two sentences
function styleNote(w) {
  var S2 = [];
  if (w.type === 'Sparkling') {
    var m = w.spMethod ? (w.spMethod === 'Carbonation' ? 'Made sparkling by carbonation' : w.spMethod + ' method') : '', d = w.dosage, a = w.autolysis;
    var t = [m, d].filter(Boolean).join(', ');
    if (t) S2.push(t + '.');
    if (a) S2.push(a === 'None' ? 'No autolytic character.' : 'The autolytic character is ' + term(a) + '.');
  }
  if (w.type === 'Fortified') {
    var s = w.fortStyle, f = w.fortFamily;
    if (s || f) S2.push((s ? (/^[AEIOU]/.test(s) ? 'An ' : 'A ') + s + (f && f !== 'Other' && s.indexOf(f.split(' ')[0]) < 0 ? ' ' + f : '') : (/^[AEIOU]/.test(f) ? 'An ' : 'A ') + f) + '.');
    if (w.fortWhen === 'During fermentation') S2.push('Fortified during fermentation, keeping natural grape sweetness.');
    else if (w.fortWhen === 'After fermentation') S2.push('Fortified after fermentation, so the wine was dry before any sweetening.');
    var age = { 'Biological (flor)': 'Aged biologically, under flor.', 'Oxidative': 'Aged oxidatively.', 'Biological, then oxidative': 'Aged first under flor, then oxidatively.', 'Reductive': 'Aged reductively, largely in bottle.' }[w.fortAge]; if (age) S2.push(age);
  } else if (w.sweetSrc) S2.push('Sweetness from ' + ({ 'Noble rot': 'noble rot (botrytis)', 'Late harvest': 'late-harvested grapes', 'Dried grapes': 'dried grapes', 'Ice wine': 'grapes frozen on the vine (ice wine)', 'Stopped fermentation': 'a stopped fermentation' }[w.sweetSrc] || w.sweetSrc.toLowerCase()) + '.');
  return S2.join(' ');
}
function prose(w) {
  var out = [], A = [];
  // Appearance: intensity and color (clarity only when it points to a fault), then other observations
  if (/hazy/i.test(w.clarity || '')) A.push('The wine is Hazy, which may indicate a fault.'); else if (w.clarity) A.push('The wine is ' + term(w.clarity) + '.');
  if (w.appInt && w.color) A.push('The color intensity is ' + term(w.appInt) + ' and the color is ' + term(w.color) + '.');
  else if (w.color) A.push('The color is ' + term(w.color) + '.');
  else if (w.appInt) A.push('The color intensity is ' + term(w.appInt) + '.');
  if (w.appNotes) A.push(sent(w.appNotes));
  if (A.length) out.push({ h: 'Appearance', m: A.join(' ') });
  // Nose: intensity, aroma characteristics, development (condition only when unclean)
  var N = [];
  if (/unclean/i.test(w.condition || '')) N.push('The nose is Unclean, which may indicate a fault.'); else if (w.condition) N.push('The nose is ' + term(w.condition) + '.');
  if (w.noseInt) N.push('The aroma intensity is ' + term(w.noseInt) + '.');
  var ar = descSentences(w.aromas, 'aromas'); if (ar) N.push(ar);
  if (w.development) N.push('The wine is ' + term(w.development) + '.');
  if (w.noseNotes) N.push(sent(w.noseNotes));
  if (N.length) out.push({ h: 'Nose', m: N.join(' ') });
  // Palate: sweetness, acidity, tannin, alcohol, body, flavor intensity, flavor characteristics, other observations, finish
  var P = [];
  if (w.sweetness) P.push('The wine is ' + term(w.sweetness) + '.');
  if (w.acidity) P.push('The acidity is ' + term(w.acidity) + '.');
  if (w.tannin) {
    var tn = String(w.tanNature || '').trim().replace(/\.$/, ''), short = tn && tn.split(/\s+/).length <= 4 && !/[.;!?]/.test(tn);
    P.push('The tannins are ' + term(w.tannin) + (short ? ' and ' + tn.charAt(0).toLowerCase() + tn.slice(1) : '') + '.');
    if (tn && !short) P.push(sent(tn));
  } else if (w.tanNature) P.push(sent(w.tanNature));
  if (w.alcohol) P.push('The alcohol is ' + term(w.alcohol) + '.');
  if (w.body) P.push('The body is ' + term(w.body) + '.');
  if (w.flavInt) P.push('The flavor intensity is ' + term(w.flavInt) + '.');
  var fl = [];                                                         // the Same-as-the-nose button, or "Same as (the) nose" typed at the start of the flavors
  String(w.flavors || '').split(/\s*,\s*/).filter(Boolean).forEach(function (x) { var m = x.match(/^same as (the )?nose\b[.;:!]*\s*(.*)$/i); if (m) { fl.push(SAME); if (m[2]) fl.push(m[2].replace(/[.]+$/, '')); } else fl.push(x); });
  var same = fl.some(isSame), more = fl.filter(function (x) { return !isSame(x); }).join(', ');
  // v3.28 "Same as the nose": The Palate confirms the Nose (flavors of …), and additional flavors of … (only the new ones)
  var word = descWord;
  var uniq = function (list) { var seen = {}; return list.filter(function (x) { var k = x.toLowerCase(); if (!x || seen[k]) return false; seen[k] = 1; return true; }); };
  var arL = uniq(String(w.aromas || '').split(/\s*,\s*/).filter(function (x) { return x && !isSame(x); }).map(word));
  if (same && arL.length) {
    var onNose = {}; arL.forEach(function (x) { onNose[x.toLowerCase()] = 1; });
    var extra = uniq(fl.filter(function (x) { return !isSame(x); }).map(word)).filter(function (x) { return !onNose[x.toLowerCase()]; });
    P.push('The Palate confirms the Nose (flavors of ' + andList(arL) + ')' + (extra.length ? ', and additional flavor' + (extra.length === 1 ? '' : 's') + ' of ' + andList(extra) : '') + '.');
  } else { var fs = descSentences(same ? [String(w.aromas || ''), more].filter(Boolean).join(', ') : more, 'flavors'); if (fs) P.push(fs); }
  if (w.palate) P.push(sent(w.palate));                                 // other observations (texture, pétillance…)
  if (w.finish) P.push('The finish is ' + term(w.finish) + '.');
  if (w.type === 'Sparkling' && w.mousse) P.push('The mousse is ' + term(w.mousse) + '.');
  if (P.length) out.push({ h: 'Palate', m: P.join(' ') });
  var ST = styleNote(w); if (ST) out.push({ h: 'Style', m: ST });
  // Quality: the level stands alone (bold, larger); then reasons specific to this wine
  var Q = qualityReasons(w); if (w.qReason) Q.push(sent(w.qReason));
  if (w.quality || Q.length) out.push({ h: 'Quality', q: w.quality ? term(w.quality) : '', m: Q.join(' ') });
  // Suitability for bottle aging, in the SAT's wording, with reasons
  if (w.aging) {
    var B = [w.aging === 'Suitable' ? 'The wine is suitable for bottle aging.' : 'The wine is not suitable for bottle aging.'];
    B = B.concat(w.aReason ? [sent(w.aReason)] : agingReasons(w));
    out.push({ h: 'Bottle aging', m: B.join(' ') });
  } else if (w.aReason) out.push({ h: 'Bottle aging', m: sent(w.aReason) });
  return out;
}
var PROF = [['Sweetness', 'sweetness', 'sweetness'], ['Acidity', 'acidity', 'five'], ['Tannin', 'tannin', 'five'], ['Alcohol', 'alcohol', 'alcohol'], ['Body', 'body', 'body'], ['Flavor int.', 'flavInt', 'intensity'], ['Finish', 'finish', 'finish']];
function profRows(w) {                                                 // white wines leave out Tannin unless the taster gave it a level
  return PROF.filter(function (p) { return !(p[1] === 'tannin' && (w.type === 'White' || w.type === 'Sparkling') && !w.tannin); });
}
function cardHTML(w) {
  var pr = prose(w), when = w.ymd ? new Date(w.ymd + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  var h = '<article class="card"><header class="tc-head">' + labHTML(w, 'big') + '<div><div class="k">' + esc([when, 'Wine ' + w.wineNo, w.event].filter(Boolean).join(' · ')) + '</div>' +
    '<h2' + (w.producer || w.aGrape ? '' : ' class="un"') + '>' + (w.fav ? STAR + ' ' : '') + esc(w.producer || w.aGrape || 'Not yet revealed') + '</h2>' + (w.producer && idLine(w) ? '<div class="id"><div class="idw">' + idParts(w) + '</div></div>' : '') + '</div>' +
    (w.id ? '<button type="button" class="favbtn' + (w.fav ? ' on' : '') + '" data-fav="' + esc(w.id) + '" aria-pressed="' + !!w.fav + '" aria-label="' + (w.fav ? 'Favorite, tap to remove' : 'Add to Favorites') + '">' + STAR_ICON + '<span>' + (w.fav ? 'Favorite' : 'Add to Favorites') + '</span></button>' : '') + '</header>';
  h += '<div class="tc-body"><div class="prose">' + (pr.length ? pr.map(function (p) {
    return '<p><b>' + p.h + '</b>' + (p.q ? '<strong class="q"><span class="b-q ' + (QCLS[p.q] || '') + '">' + esc(p.q) + '</span></strong>' : '') + esc(p.m) + '</p>';
  }).join('') : '<p class="hint">No tasting note yet.</p>') + '</div><div class="side">';
  h += '<div><h6>Structure</h6><div class="prof">' + profRows(w).map(function (p) {
    var list = S[p[2]] || [], i = list.indexOf(w[p[1]]);
    return '<div' + (i < 0 ? ' class="na"' : '') + '><span>' + p[0] + '</span><span class="line" style="--n:' + list.length + ';--p:' + (i < 0 ? 0 : i / (list.length - 1)).toFixed(3) + '">' + list.map(function (_, j) { return '<i style="--j:' + j + '"' + (j === i ? ' class="on"' : j < i ? ' class="fl"' : '') + '></i>'; }).join('') + '</span><em>' + esc(i < 0 ? '–' : SHORTR[w[p[1]]] || w[p[1]]) + '</em></div>';
  }).join('') + '</div></div>';
  var rows = [['Grape', 'gGrape', 'aGrape'], ['Country', 'gCountry', 'aCountry'], ['Region', 'gRegion', 'aRegion'], ['Vintage', 'gVintage', 'aVintage']];
  h += '<div><h6>' + (w.open ? 'The wine' : 'Guess and actual') + '</h6><div class="gx' + (w.open ? ' open' : '') + '"><span></span>' + (w.open ? '' : '<span class="h">My guess</span>') + '<span class="h">Actual</span>' +
    rows.map(function (r, i) { var hit = w.hits ? w.hits[i] : null, st = w.open || hit === null || !w[r[1]] ? '' : hit === 0.5 ? ' hf' : hit ? ' y' : ' n';
      return '<span class="l">' + r[0] + '</span>' + (w.open ? '' : '<span class="g' + st + '">' + esc(w[r[1]] || '–') + '</span>') + '<span class="a">' + (!w[r[2]] ? '–' : r[2] === 'aGrape' ? guideGrapes(w[r[2]]) : r[2] === 'aRegion' ? guideApp(w.aRegion, w.aCountry) : esc(w[r[2]])) + '</span>'; }).join('') +
    (String(w.producer || '').trim() ? '<span class="l">Approx. price</span>' + (w.open ? '' : '<span class="g"></span>') + '<span class="a" data-prc="' + esc(w.id) + '">' + priceCell(w) + '</span>' : '') + '</div></div>';
  // the blind-tasting result sits with the answers it comes from; the critics close the page
  h += window.deduceCardHTML ? deduceCardHTML(w) : '';
  h += window.calCardHTML ? calCardHTML(w) : '';   // v3.32: structure against the grape's typical profile   // where the real grape sat on the list the note made
  h += '<div class="tc-guess">' + (w.open ? '<span>Tasted open</span><b class="op">Not scored</b>' : '<span>Blind Tasting Guess</span><b class="' + scoreBand(w.score) + '">' + (w.score === '' ? '–' : fmtScore(w.score) + '<small>/4</small>') + '</b>') + '</div>';
  h += reviewsHTML(w);
  h += window.d3CardHTML ? d3CardHTML(w) : '';   // v3.17: the appellation, from the D3 grids
  h += window.atlasLinksHTML ? atlasLinksHTML(w) : '';   // v4.0: its appellation and grapes in the Atlas
  h += '</div></div>';
  h += '<footer class="tc-foot">' + (w.ymd ? '<button type="button" class="btn pri addto" data-addto="' + w.ymd + '" data-ev="' + esc(w.event || '') + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>Add a New Wine to this Date</button>' : '') + (w.ymd ? '<button type="button" class="btn" data-edit="' + w.ymd + '|' + w.wineNo + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5l3 3L6 13H3v-3z"/></svg>Edit</button>' : '') + '<button type="button" class="btn" data-pdf1="' + esc(w.id) + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10V2M5 4.8L8 2l3 2.8M4.5 7H3.5v7h9V7h-1"/></svg>Share PDF</button><button type="button" class="btn danger" data-del="' + esc(w.id) + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>Delete</button></footer></article>';
  return h;
}
function flightTitle(list) {
  var ev = list.map(function (w) { return w.event; }).filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; });
  var ds = list.map(function (w) { return w.dateLabel; }).filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; });
  return (ev.length === 1 ? ev[0] : 'Tasting notes') + (ds.length === 1 ? ' – ' + ds[0] : '');
}
function fileSafe(t) { return String(t || 'Tasting notes').replace(/[\\/:*?"<>|]+/g, '-').trim(); }

/* ---- share sheet: files are prepared first, then offered from a fresh tap (Safari's rule) */
var READY = null;
function readyToShare(blob, name, title, msg) { READY = { blob: blob, name: name, title: title }; $('readyMsg').textContent = msg; $('toast').classList.remove('show'); $('ready').classList.add('show'); }   // the "Making PDF…" toast goes when the PDF is ready
$('readyClose').onclick = function () { $('ready').classList.remove('show'); READY = null; };
$('readyGo').onclick = function () { var r = READY; if (!r) return; $('ready').classList.remove('show'); shareFile(r.blob, r.name, r.title).catch(function (err) { toast(err.message || 'Could not open the share sheet'); }); };

/* ====================================================================== PDF: the tasting card, drawn as text and lines */
var LIBS = {};
function loadLib(src) {
  if (LIBS[src]) return LIBS[src];
  return LIBS[src] = new Promise(function (res, rej) {
    var s = document.createElement('script'); s.src = src;
    s.onload = res; s.onerror = function () { delete LIBS[src]; s.remove(); rej(new Error('Could not load the PDF maker. Open the app once while online.')); };
    document.head.appendChild(s);
  });
}
var PDFF = null;
function b64(buf) { var u = new Uint8Array(buf), out = ''; for (var i = 0; i < u.length; i += 0x8000) out += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(out); }
function pdfFonts() {
  if (PDFF) return PDFF;
  var list = [['archivo-400', 'Archivo', 'normal'], ['archivo-600', 'Archivo', 'bold'], ['playfair-700', 'Playfair', 'bold']];
  PDFF = Promise.all(list.map(function (f) { return fetch('fonts/pdf/' + f[0] + '.ttf').then(function (r) { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); }).then(function (b) { return { file: f[0] + '.ttf', fam: f[1], st: f[2], data: b64(b) }; }); }));
  PDFF.catch(function () { PDFF = null; });
  return PDFF;
}
var PC = { sig: '#6D1A36', gold: '#9A7438', ink: '#1F1A1D', ink2: '#5A5055', muted: '#8A7F84', faint: '#CFC6BE', line: '#E7E0D6', ok: '#2F6B2A', no: '#9A2B38' };
function mix(hex, a) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; var m = function (c) { return Math.round(c * a + 255 * (1 - a)); }; return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')'; }
function pdfText(t) { return String(t == null ? '' : t).replace(/[→➜]/g, '>').replace(/[✓✔]/g, '').replace(/\s+/g, ' ').trim(); }
function pdfThumb(id) { return Photos.get(id).then(function (p) { return p && p.thumb ? blobToDataUrl(p.thumb) : null; }).catch(function () { return null; }); }
/* v7.3 the tasting note in the Wine List's style: a framed card with the label in a cream panel, the structure and the blind guess under it,
   and the written note beside them. With draw=false it only measures. H: the frame's height. Returns the height the card needs. */
function pdfCard(D, w, x, y, W, draw, K, img, H, many) {
  function font(f, st, size, color) { D.setFont(f, st); D.setFontSize(size * K); if (color) D.setTextColor(color); }
  function txt(t, tx, ty, o) { if (draw) D.text(t, tx, ty, o || {}); }
  function rule(x0, y0, x1, c) { if (draw) { D.setDrawColor(c || PC.line); D.setLineWidth(.6); D.line(x0, y0, x1, y0); } }
  function fitText(t, width, size, color) {                             // long answers step down in size before they are shortened
    for (var z = size; z >= 6.4; z -= 0.3) { font('Archivo', 'bold', z, color); if (D.getTextWidth(t) <= width) return t; }
    while (t.length > 3 && D.getTextWidth(t + '…') > width) t = t.slice(0, -1); return t.replace(/[\s,]+$/, '') + '…';
  }
  function head(t, hx, hy) { font('Archivo', 'bold', 6.6, PC.sig); txt(t.toUpperCase(), hx, hy, { charSpace: 1 * K }); }
  var P = 12 * K, RW = 160 * K, GAP = 18 * K, lx = x + P, rx = lx + RW + GAP, right = x + W - P, NW = right - rx;
  if (draw) { D.setDrawColor(PC.line); D.setLineWidth(.6); D.setFillColor('#FFFFFF'); D.roundedRect(x, y, W, H, 5, 5, 'FD'); }
  // right: the wine, as the Wine List names it
  var ny = y + P + 8 * K, D0 = wlData([w])[0];
  var eye = [many && w.ymd ? new Date(w.ymd + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '', many ? w.event : '', w.open ? 'Tasted open' : ''].filter(Boolean).join('  ·  ');
  if (eye) { font('Archivo', 'bold', 6.6, PC.gold); txt(D.splitTextToSize(pdfText(eye).toUpperCase(), NW * .8)[0], rx, ny - 1 * K, { charSpace: .9 * K }); ny += 11 * K; }
  font('Playfair', 'bold', 15.5, (w.producer || w.aGrape) ? PC.ink : PC.ink2); ny += 5 * K;
  D.splitTextToSize(pdfText(w.producer || w.aGrape || 'Not yet revealed'), NW).slice(0, 3).forEach(function (l) { txt(l, rx, ny); ny += 17 * K; }); ny -= 4 * K;
  var rest = [w.aRegion, w.aCountry, w.aVintage].filter(Boolean).join(' · ');
  if (w.aGrape || rest) {                                               // the grape in bold, then region, country, and vintage
    var g = pdfText(w.aGrape || ''); font('Archivo', 'bold', 8.8, PC.ink); var gw = D.getTextWidth(g + (g && rest ? ' · ' : ''));
    font('Archivo', 'normal', 8.8, PC.ink2);
    if (gw + D.getTextWidth(pdfText(rest)) <= NW) { txt(pdfText(rest), rx + gw, ny); font('Archivo', 'bold', 8.8, PC.ink); txt(g + (g && rest ? ' ·' : ''), rx, ny); ny += 12 * K; }
    else { font('Archivo', 'bold', 8.8, PC.ink); D.splitTextToSize(g, NW).slice(0, 2).forEach(function (l) { txt(l, rx, ny); ny += 11 * K; }); font('Archivo', 'normal', 8.8, PC.ink2); txt(D.splitTextToSize(pdfText(rest), NW)[0] || '', rx, ny); ny += 12 * K; }
  }
  var pr = D0.price !== null ? 'Avg. retail $' + Math.round(D0.price) : '', rvw = String(w.producer || '').trim() ? pdfText(D0.reviews) : '';
  if (pr || rvw) {
    font('Archivo', 'bold', 7.8, PC.sig); var pw = pr ? D.getTextWidth(pr + '  ·  ') : 0;
    if (pr) txt(pr, rx, ny);
    if (rvw) { font('Archivo', 'bold', 7.8, PC.gold); var rl = D.splitTextToSize((pr ? '·  ' : '') + rvw, NW - (pr ? pw : 0)); txt(rl[0], rx + (pr ? pw - D.getTextWidth('·  ') : 0), ny); }
    ny += 11 * K;
  }
  rule(rx, ny - 2 * K, right); ny += 11 * K;
  // right: the written note
  prose(w).forEach(function (p, i) {
    if (i) ny += 5.5 * K;
    head(p.h, rx, ny); ny += 11.5 * K;
    if (p.q) { font('Playfair', 'bold', 11.5, PC.ink); ny += 1.5 * K; D.splitTextToSize(pdfText(p.q), NW).forEach(function (l) { txt(l, rx, ny); ny += 13 * K; }); }
    if (p.m) { font('Archivo', 'normal', 8.4, PC.ink); D.splitTextToSize(pdfText(p.m), NW).forEach(function (l) { txt(l, rx, ny); ny += 11 * K; }); }
  });
  // left: the label, in the Wine List's cream panel, with the wine's number
  var under = (27.5 + profRows(w).length * 10.6 + (w.open ? 0 : 67.4)) * K, ph = Math.max(112 * K, Math.min(250 * K, ny - 6 * K - y - P - under)), ly = y + P;   // the label grows until both columns end level
  if (draw) {
    D.setFillColor('#F4EEE6'); D.roundedRect(lx, ly, RW, ph, 3, 3, 'F');
    if (img) { var ip = D.getImageProperties(img), s = Math.min(RW / ip.width, ph / ip.height), iw = ip.width * s, ih = ip.height * s; D.addImage(img, 'JPEG', lx + (RW - iw) / 2, ly + (ph - ih) / 2, iw, ih, undefined, 'MEDIUM'); }
    else { font('Archivo', 'normal', 7, PC.muted); D.text('No label photo', lx + RW / 2, ly + ph / 2 + 2 * K, { align: 'center' }); }
    if (w.wineNo) { D.setFillColor(PC.sig); D.circle(lx + 11 * K, ly + 11 * K, 7.8 * K, 'F'); font('Archivo', 'bold', 8, '#FFFFFF'); D.text(String(w.wineNo), lx + 11 * K, ly + 13.8 * K, { align: 'center' }); }
  }
  ly += ph + 15 * K;
  // left: structure on the SAT scale
  head('Structure', lx, ly); ly += 12.5 * K;
  profRows(w).forEach(function (p) {
    var list = S[p[2]] || [], i = list.indexOf(w[p[1]]);
    font('Archivo', 'normal', 7.2, i < 0 ? PC.muted : PC.ink2); txt(p[0], lx, ly);
    font('Archivo', 'bold', 7.2, i < 0 ? PC.muted : PC.ink); txt(i < 0 ? '–' : (SHORTR[w[p[1]]] || w[p[1]]), lx + RW, ly, { align: 'right' });
    var g0 = lx + 47 * K, g1 = lx + RW - 54 * K, gy = ly - 2.4 * K;
    if (draw) { D.setDrawColor(PC.line); D.setLineWidth(1 * K); D.line(g0, gy, g1, gy);
      var at = function (j) { return g0 + (g1 - g0) * (list.length > 1 ? j / (list.length - 1) : 0); };
      if (i > 0) { D.setDrawColor(PC.sig); D.setLineWidth(1.4 * K); D.line(g0, gy, at(i), gy); }
      list.forEach(function (_, j) { var on = i >= 0 && j <= i; D.setFillColor(on ? PC.sig : PC.faint); D.circle(at(j), gy, (j === i ? 2.7 : on ? 1.4 : 1.2) * K, 'F'); }); }
    ly += 10.6 * K;
  });
  // left: the blind guess, marked right or wrong; the answers are the wine's own line at the top
  if (!w.open) {
    ly += 4 * K; rule(lx, ly - 5 * K, lx + RW); ly += 8 * K;
    head('My blind guess', lx, ly);
    font('Playfair', 'bold', 15, PC.gold); txt(w.score === '' ? '–' : fmtScore(w.score) + '/4', lx + RW, ly + 2.5 * K, { align: 'right' }); ly += 13 * K;
    [['Grape', 'gGrape'], ['Country', 'gCountry'], ['Region', 'gRegion'], ['Vintage', 'gVintage']].forEach(function (r, i) {
      var hit = w.hits ? w.hits[i] : null, st = hit === null || !w[r[1]] ? '' : hit === 0.5 ? 'h' : hit ? 'y' : 'n', gx = lx + 40 * K;
      font('Archivo', 'normal', 7.2, PC.ink2); txt(r[0], lx, ly);
      txt(fitText(pdfText(w[r[1]] || '–'), RW - 52 * K, 7.4, st === 'n' ? PC.muted : PC.ink), gx, ly);
      if (st && draw) { var mx = lx + RW - 3.5 * K, my = ly - 2.6 * K; D.setLineWidth(1.1 * K); D.setDrawColor(st === 'y' ? PC.ok : PC.no);
        if (st === 'h') { font('Archivo', 'bold', 8, PC.gold); D.text('½', lx + RW, ly, { align: 'right' }); }
        else if (st === 'y') { D.line(mx - 2.4 * K, my, mx - .6 * K, my + 2 * K); D.line(mx - .6 * K, my + 2 * K, mx + 2.8 * K, my - 2.2 * K); }
        else { D.line(mx - 2 * K, my - 2 * K, mx + 2 * K, my + 2 * K); D.line(mx + 2 * K, my - 2 * K, mx - 2 * K, my + 2 * K); } }
      ly += 10.6 * K;
    });
  }
  var end = Math.max(ly, ny) - 4 * K;
  // foot: what the critics said, side by side on cream
  var pro = reviewsPdf(w).filter(function (r) { return r.text; });
  if (pro.length) {
    var n = pro.length, cg = 14 * K, cw = (W - 2 * P - 2 * 10 * K - (n - 1) * cg) / n, mx = n === 1 ? 3 : n === 2 ? 5 : 6;
    var cols = pro.map(function (r) { font('Archivo', 'normal', 7.4, PC.ink2); var q = D.splitTextToSize(pdfText('“' + r.text.replace(/[.\s]+$/, '') + '.”'), cw); if (q.length > mx) { q = q.slice(0, mx); q[mx - 1] = q[mx - 1].replace(/[\s,;:.”]*\S*$/, '') + '…”'; } return q; });
    var bh = 23 * K + Math.max.apply(null, cols.map(function (c) { return c.length; })) * 9.4 * K + 14 * K, by = draw ? y + H - P - bh : 0;
    if (draw) {
      D.setFillColor('#FAF6F0'); D.roundedRect(x + P, by, W - 2 * P, bh, 3, 3, 'F');
      pro.forEach(function (r, i) {
        var cx = x + P + 10 * K + i * (cw + cg), cy = by + 14 * K;
        font('Archivo', 'bold', 7.6, PC.ink); D.text(D.splitTextToSize(pdfText(r.critic), cw - 40 * K)[0], cx, cy);
        if (r.score) { font('Archivo', 'bold', 8.4, PC.gold); D.text(pdfText(r.score).replace('/100', ''), cx + cw, cy, { align: 'right' }); }
        font('Archivo', 'normal', 7.4, PC.ink2); cols[i].forEach(function (l, j) { D.text(l, cx, cy + 11 * K + j * 9.4 * K); });
        font('Archivo', 'normal', 6.4, r.other ? PC.no : PC.muted); D.text(pdfText((r.other ? r.vintage + ' vintage  ·  ' : '') + (rvSite(r.url) ? '' : 'via ') + rvHost(r.url)), cx, by + bh - 7 * K);
      });
    }
    end += 10 * K + bh;
  }
  return end - y + P;
}
function makePdf(list, title) {
  if (!list.length) return Promise.reject(new Error('No wines to share.'));
  var imgs = {};
  return Promise.all([loadLib('lib/jspdf.min.js'), pdfFonts()]).then(function (r) {
    return Promise.all(list.filter(function (w) { return PHOTO_IDS[w.id]; }).map(function (w) { return wlPhoto(w.id).then(function (u) { if (u) imgs[w.id] = u; }); })).then(function () { return r[1]; });
  }).then(function (fonts) {
    toast('Making PDF…');
    var D = new jspdf.jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter', compress: true });
    fonts.forEach(function (f) { D.addFileToVFS(f.file, f.data); D.addFont(f.file, f.fam, f.st); });
    var PW = 612, PH = 792, M = 36, W = PW - 2 * M, TOP = 92, AV = PH - TOP - 44, GAP = 12;
    var days = list.map(function (w) { return w.ymd || ''; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(), evs = list.map(function (w) { return w.event || ''; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var many = days.length > 1, dd = function (d, o) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', o); }, sh = { month: 'short', day: 'numeric', year: 'numeric' };
    var when = !days.length ? '' : !many ? dd(days[0], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : dd(days[0], sh) + ' – ' + dd(days[days.length - 1], sh);
    var name = !many && evs.length === 1 && evs[0] ? evs[0] : list.length === 1 ? 'Tasting Note' : many ? (title || 'Tasting Notes') : 'Tasting';
    var card = function (w, y, draw, K, H) { return pdfCard(D, w, M, y, W, draw, K, imgs[w.id], H, many); };
    var pages = [], h1 = list.map(function (w) { return card(w, 0, false, 1); });
    // two wines to a page: a long pair is set a little smaller, and a wine too long to share gets a page of its own
    for (var i = 0; i < list.length; i++) {
      var K = 1, two = i + 1 < list.length, sum = function (k) { return card(list[i], 0, false, k) + card(list[i + 1], 0, false, k) + GAP; };
      if (two) { while (K > 0.84 && sum(K) > AV) K -= 0.02; two = sum(K) <= AV; }
      if (two) { var a = card(list[i], 0, false, K), b = card(list[i + 1], 0, false, K), slack = AV - a - b - GAP, e = Math.min(slack / 2, 30);
        if (Math.max(a, b) * 2 + GAP <= AV) a = b = Math.min((AV - GAP) / 2, Math.max(a, b) + 30); else { a += e; b += e; }
        pages.push([[list[i], K, a], [list[i + 1], K, b]]); i++; }
      else { K = 1.24; while (K > 0.62 && card(list[i], 0, false, K) > AV) K -= 0.02; pages.push([[list[i], K, card(list[i], 0, false, K)]]); }
    }
    var blind = list.filter(function (w) { return !w.open && w.score !== '' && w.score != null; }), avg = blind.length ? blind.reduce(function (t, w) { return t + (+w.score || 0); }, 0) / blind.length : 0;
    pages.forEach(function (pg, pi) {
      if (pi) D.addPage('letter', 'portrait');
      D.setFillColor(PC.sig); D.rect(0, 0, PW, 74, 'F'); D.setFillColor(PC.gold); D.rect(0, 74, PW, 1.6, 'F');
      D.setFont('Archivo', 'bold'); D.setFontSize(7.4); D.setTextColor('#E9C98F'); D.text('TASTING NOTES', M, 26, { charSpace: 1.6 });
      D.setFont('Playfair', 'bold'); D.setFontSize(22); D.setTextColor('#FFFFFF'); D.text(D.splitTextToSize(pdfText(name), W - 180)[0], M, 52);
      D.setFont('Archivo', 'normal'); D.setFontSize(8.6); D.setTextColor('#F3E6EA'); D.text(pdfText(when), PW - M, 40, { align: 'right' });
      D.text(list.length === 1 ? (list[0].wineNo ? 'Wine ' + list[0].wineNo : '') : list.length + ' wines' + (pages.length > 1 ? '  ·  page ' + (pi + 1) + ' of ' + pages.length : ''), PW - M, 54, { align: 'right' });
      var y = TOP; pg.forEach(function (it) { card(it[0], y, true, it[1], it[2]); y += it[2] + GAP; });
      D.setDrawColor(PC.gold); D.setLineWidth(.6); D.line(M, PH - 32, PW - M, PH - 32);
      D.setFont('Archivo', 'normal'); D.setFontSize(7.2); D.setTextColor(PC.ink2);
      D.text(blind.length > 1 ? blind.length + ' tasted blind  ·  average guess ' + avg.toFixed(1) + ' of 4' : 'Structure on the WSET SAT scale', M, PH - 20);
      D.setFontSize(6.6); D.setTextColor(PC.muted); D.text('Retail prices and critic scores are approximate, from web searches.', PW - M, PH - 20, { align: 'right' });
    });
    return D.output('blob');
  });
}
function sharePdf(list, title) {
  makePdf(list, title).then(function (blob) {
    readyToShare(blob, fileSafe(title || 'Tasting Notes') + '.pdf', title || 'Tasting Notes',
      'Your PDF of ' + list.length + ' wine' + (list.length === 1 ? '' : 's') + ' is ready. Tap Share to print it, save it to Files, or send it by Messages or Mail.');
  }).catch(function (err) { toast(err.message || 'Could not make the PDF'); });
}

/* ====================================================================== sync status on the settings button */
Sync.on(function (s, detail) { $('gear').setAttribute('data-s', s); $('gear').title = { off: 'Settings', idle: 'Google Sheet connected', synced: 'Synced with Google', syncing: 'Syncing…', signin: 'Google sign-in needed', offline: 'Offline', error: 'Sync problem' }[s] || 'Settings';
  if (s === 'error' && detail && detail.message) console.warn(detail.message); if ($('settings').classList.contains('show')) paintGoogle(); });
var lastSeen = Date.now();
document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'visible') { lastSeen = Date.now(); return; } if (Date.now() - lastSeen > 5 * 60 * 1000 && Sync.connected()) Sync.soon(); lastSeen = Date.now(); });

/* ====================================================================== start */
function start(init) {
  S = init.scales; S.today = init.today;
  var saved = recall(NB_KEY); if (saved) { if (saved.dv !== 2) delete saved.desc; for (var k in saved) if (k in NB) NB[k] = saved[k]; }   // v2.6: newest first is the default
  if (!FILTERS.some(function (f) { return f[0] === NB.field; })) NB.field = '(no filter)';
  if (!SORTS.some(function (s) { return s[0] === NB.sort; })) NB.sort = 'Date & Wine #';
  if (saved && !saved.group) NB.group = NB.sort === 'Date & Wine #' ? 'Date, then Event' : NB.sort === 'Tasting / Event' ? 'Tasting / Event' : 'None';   // v3.47: grouping used to follow the sort
  if (!GROUPS.some(function (g) { return g[0] === NB.group; })) NB.group = 'Date, then Event';   // v3.48: "Date" became "Date, then Event"
  setData(init.all);
  var draft = recall(DRAFT_KEY) || recall('btn-entry-draft'), d = today();     // also picks up an unsaved draft from 1.x
  if (draft && draft.rec) { draft.rec.aromas = cleanDescs(draft.rec.aromas); draft.rec.flavors = cleanDescs(draft.rec.flavors); }
  if (draft) { show(draft.rec, draft.orig, true); toast('Your unsaved note for ' + label() + ' is waiting in Tasting'); } else show({ date: d, wineNo: nextNo(d) }, null, false);
  findOrphans().then(function (o) { if (o.length && !loadRows.repaired) setTimeout(function () { toast(o.length + ' label photo' + (o.length === 1 ? ' isn\u2019t' : 's aren\u2019t') + ' attached to a wine. Open the wine, then tap Use a photo on this device.'); }, 1800); });
  if (loadRows.repaired) { toast('Removed a stray web link from ' + (loadRows.repaired === 1 ? 'one wine’s' : loadRows.repaired + ' wines’') + ' aromas or flavors'); loadRows.repaired = 0; }
  var back = ''; try { back = sessionStorage.getItem('btn-view') || ''; sessionStorage.removeItem('btn-view'); } catch (e) {}
  var want = new URLSearchParams(location.search).get('view') || back || 'atlas';   // v4.25 opens on the Wine Guide home; an unsaved note waits in Tasting (back = the view kept across an update reload)
  if (want === 'atlas' && !back && window.AT) { if (window.atLoad && !AT.stack.length) atLoad(); var t0 = AT.stack[AT.stack.length - 1]; if (t0 && t0.t !== 'home') { AT.stack.push({ t: 'home' }); if (window.atSave) atSave(); } }
  setView(['taste', 'dash', 'notebook', 'atlas'].indexOf(want) >= 0 ? want : 'atlas');
  spy();
}

/* ---- sheets: tap outside or drag down to close (as on iPhone) */
function closeSheetEl(el) { if (el.id === 'lx') closeLx(); else sheet(el.id, false); }
document.addEventListener('click', function (e) { if (e.target.classList && e.target.classList.contains('sheet') && e.target.classList.contains('show')) closeSheetEl(e.target); });
(function () {
  var drag = null;
  document.addEventListener('touchstart', function (e) {
    if (e.target.closest('button, a, input')) return;
    var h = e.target.closest('.grab, .ph, .lx-hd'); if (!h) return;
    var panel = h.closest('.panel, .lxp'); if (!panel) return;
    drag = { panel: panel, y0: e.touches[0].clientY, dy: 0, moved: false };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) { if (!drag) return; drag.dy = Math.max(0, e.touches[0].clientY - drag.y0);
    if (drag.dy > 6) { if (!drag.moved) { drag.moved = true; drag.panel.classList.add('dragging'); } drag.panel.style.transform = 'translateY(' + drag.dy + 'px)'; } }, { passive: true });
  document.addEventListener('touchend', function () {
    if (!drag) return; var d = drag; drag = null; if (!d.moved) return; d.panel.classList.remove('dragging'); d.panel.style.transition = 'transform .2s'; d.panel.style.transform = '';
    setTimeout(function () { d.panel.style.transition = ''; }, 220);
    if (d.dy > 110) closeSheetEl(d.panel.parentNode);
  });
})();

/* ---- delete a wine (from this device and, on the next sync, from the Google Sheet) */
document.addEventListener('click', function (e) {
  var d = e.target.closest('[data-del]'); if (!d) return;
  var id = d.getAttribute('data-del'), w = ALL.filter(function (x) { return x.id === id; })[0]; if (!w) return;
  var name = (w.producer || w.aGrape || 'this wine') + ' (' + (w.dateLabel || '') + ', Wine ' + w.wineNo + ')';
  ask('Delete ' + name + '? ' + (Sync.connected() ? 'It will also be removed from your Google Sheet. ' : '') + 'This can’t be undone.', 'Delete', 'Cancel', true).then(function (go) {
    if (!go) { closeSwipe(); return; }
    api('appDelete', id).then(function (r) {
      var wasOpen = rec.id === id;
      sheet('cardSheet', false); closeSwipe();
      setData(r.all);
      if (wasOpen) { clearDraft(); var dd = today(); show({ date: dd, wineNo: nextNo(dd) }, null, false); }   // next free number, never one already saved
      else if (!orig) { rec.wineNo = rec.wineNo || nextNo(rec.date); paintId(); }
      toast('Deleted');
    }).catch(fail);
  });
});
/* ---- swipe a Notebook row left for Edit, PDF and Delete (as in Mail) */
var SWIPE = { open: null, justMoved: false };
function closeSwipe() { if (SWIPE.open) { SWIPE.open.style.transform = ''; SWIPE.open.parentNode.classList.remove('open'); SWIPE.open = null; } }
(function () {
  var d = null, W = 222;
  $('list').addEventListener('touchstart', function (e) {
    var r = e.target.closest('.rw2 .row'); if (!r || selecting || !r.parentNode.querySelector('.ract')) return;
    if (SWIPE.open && SWIPE.open !== r) closeSwipe();
    d = { r: r, x0: e.touches[0].clientX, y0: e.touches[0].clientY, base: SWIPE.open === r ? -W : 0, dx: 0, lock: '' };
  }, { passive: true });
  $('list').addEventListener('touchmove', function (e) {
    if (!d) return; var dx = e.touches[0].clientX - d.x0, dy = e.touches[0].clientY - d.y0;
    if (!d.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; d.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
    if (d.lock !== 'x') return;
    d.dx = dx; var x = Math.max(-W - 30, Math.min(0, d.base + dx));
    d.r.style.transition = 'none'; d.r.style.transform = 'translateX(' + x + 'px)'; d.r.parentNode.classList.add('open');
  }, { passive: true });
  $('list').addEventListener('touchend', function () {
    if (!d) return; var x = d, end = d.base + d.dx; d = null; if (x.lock !== 'x') return;
    SWIPE.justMoved = true; setTimeout(function () { SWIPE.justMoved = false; }, 350);
    x.r.style.transition = '';
    if (end < -W / 2) { x.r.style.transform = 'translateX(' + -W + 'px)'; SWIPE.open = x.r; x.r.parentNode.classList.add('open'); }
    else { x.r.style.transform = ''; x.r.parentNode.classList.remove('open'); if (SWIPE.open === x.r) SWIPE.open = null; }
  });
  document.addEventListener('touchstart', function (e) { if (SWIPE.open && !e.target.closest('.rw2.open')) closeSwipe(); }, { passive: true });
})();

/* ====================================================================== staying current (v2.9)
   A web app can't close itself on iPhone or iPad, but it can reload itself. The note in progress is
   kept on the device (the draft) and comes back exactly as it was, so a reload never loses work.
   - the app looks for an update whenever it comes back to the screen; one that arrives loads as soon as the person pauses (20 seconds idle) */
var LASTINPUT = Date.now();
['pointerdown', 'keydown', 'input', 'touchstart', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { LASTINPUT = Date.now(); }, true); });
function busy() { return document.visibilityState !== 'visible' || Date.now() - LASTINPUT < 20000 || (window.Sync && Sync.state() === 'syncing') || $('modal').classList.contains('show') || $('ready').classList.contains('show') || !!document.querySelector('.sheet.show, .lx.show, .welcome.show'); }
function safeReload(why) {
  clearInterval(safeReload.t);
  var go = function () { if (dirty) store(DRAFT_KEY, { rec: rec, orig: orig, t: Date.now() }); try { sessionStorage.setItem('btn-updated', why || 'update'); sessionStorage.setItem('btn-view', document.body.getAttribute('data-view') || 'taste'); } catch (e) {} location.reload(); };
  if (!busy()) return go();
  safeReload.t = setInterval(function () { if (!busy()) { clearInterval(safeReload.t); go(); } }, 4000);
}
/* v4.08: ask for an update every time the app is opened or comes back to the screen (and hourly while open).
   A check is one small file; a minute's gap keeps quick app-switching from asking twice. */
function dailyCheck(reg) {
  var last = 0; try { last = +localStorage.getItem('btn-upd-check') || 0; } catch (e) {}
  if (Date.now() - last < 60 * 1000) return;
  try { localStorage.setItem('btn-upd-check', String(Date.now())); } catch (e) {}
  reg.update().catch(function () {});
}
(function () { var w = ''; try { w = sessionStorage.getItem('btn-updated') || ''; sessionStorage.removeItem('btn-updated'); } catch (e) {}
  window.TN_UPDATED = !!w;   // v5.0 the tour waits for a fresh launch if an update reloads the app over an unsaved note
  if (w) setTimeout(function () { if (document.querySelector('#tour.show')) return; toast('Updated to Tasting Notes ' + VERSION_LABEL + (dirty ? '. Your note is right where you left it' : '')); }, 1500); })();
/* ====================================================================== v3.17 D3 appellation guide (Steve's D3 grids: 901 appellations) */
var D3I = null, D3LBL = {};
function d3On() { return !!window.D3G; }
function d3Study() { return recall('btn-d3study') !== false; }   // climate, soil and D3 facts: on unless turned off in Settings (v3.18)
function d3Index() {
  if (D3I) return D3I; D3I = {}; if (!d3On()) return D3I;
  D3G.rows.forEach(function (r, i) { [r[4]].concat(r[5] || []).forEach(function (n) { var k = regionKey(n); if (k) (D3I[k] = D3I[k] || []).push(i); }); });
  return D3I;
}
function d3Obj(r) { return { country: D3G.countries[r[0]], region: r[1], sub: r[2], area: r[3], name: r[4], alts: r[5] || [], level: r[6], climate: r[7], soil: r[8], grapes: r[9], styles: r[10], facts: r[11], producers: r[12] }; }
var D3ALIAS = { tokaj: 'tokaji', 'tokaj hegyalja': 'tokaji', tuscano: 'toscana', tuscany: 'toscana', dolomiti: 'vigneti delle dolomiti', napa: 'napa valley', sonoma: 'sonoma county' };
function d3Hits(region) {
  if (!d3On()) return [];
  var I = d3Index(), raw = String(region || '').trim(); if (!raw) return [];
  var one = function (txt) {                                   // one spelling, with the usual small differences
    var k = regionKey(txt); if (!k) return null; if (I[k]) return I[k]; if (D3ALIAS[k] && I[D3ALIAS[k]]) return I[D3ALIAS[k]];
    var alt = [k + ' valley', k.replace(/ valley$/, ''), k + ' county', k + ' district', k.replace(/ district$/, '')]; for (var a = 0; a < alt.length; a++) if (alt[a] !== k && I[alt[a]]) return I[alt[a]];
    var c = k.replace(/\b(premier|1er|grand) cru\b|\bvieilles vignes\b/g, ' ').replace(/\s+/g, ' ').trim(); if (c && c !== k && I[c]) return I[c];
    if (k.length >= 6) for (var x in I) if (Math.abs(x.length - k.length) <= 1 && levClose(x, k)) return I[x];   // one letter out ("Naossa")
    return null;
  };
  var tries = [raw, raw.replace(/\s*\([^)]*\)\s*/g, ' ')].concat(raw.split(/\s*,\s*/));   // "Burgundy (Region level)", "Cornas, Upper Rhône"
  for (var t = 0; t < tries.length; t++) { var h = one(tries[t]); if (h) return h; }
  if (typeof regionNode === 'function') { var n = regionNode(raw); if (n && n.name && I[regionKey(n.name)]) return I[regionKey(n.name)]; }
  return [];
}
// the appellation a wine comes from: its region, checked against its country when there is one
function d3Find(region, country) {
  var hits = d3Hits(region); if (!hits.length) return null;
  var ck = answerKey(country || '');
  if (ck) { var m = hits.filter(function (i) { return answerKey(D3G.countries[D3G.rows[i][0]]) === ck; }); return m.length ? d3Obj(D3G.rows[m[0]]) : null; }
  return d3Obj(D3G.rows[hits[0]]);
}
function d3Country(region) {                                 // a region's country, only when the grid is sure
  var hits = d3Hits(region); if (!hits.length) return '';
  var cs = hits.map(function (i) { return D3G.countries[D3G.rows[i][0]]; }).filter(function (c, j, a) { return a.indexOf(c) === j; });
  return cs.length === 1 ? cs[0] : '';
}
function d3Path(a) { return [a.country, a.region, a.sub, a.area].filter(function (x, j, arr) { return x && !/^Regional appellations$/i.test(x) && arr.indexOf(x) === j; }); }
function d3Fields(a) {
  var f = [['Main grapes', a.grapes], ['Styles', a.styles], ['Benchmark producers', a.producers]];
  if (d3Study()) f = [['Climate', a.climate], ['Soil & terroir', a.soil]].concat(f).concat([['D3 facts to know', a.facts]]);
  return f.filter(function (x) { return x[1]; });
}
/* v4.41 "On the label": the place's aging and style rules from the Wine Guide (Reserva, Riserva, lees time, Colheita, VORS…), with the wine's own term first */
function labelRules(ri) {
  var out = [], add = function (title, T) { (T || []).forEach(function (x) { if (/\d+\s+months?/.test(x[1])) out.push({ t: title || '', n: x[0], d: String(x[1]) }); }); };
  (D3G.age && D3G.age[ri] || []).forEach(function (m) { add(m.t, m.T); });
  var X = D3G.d4 && D3G.d4[ri]; if (X) { add(X.lt || 'Time on lees', X.lees); if (X.tiers && X.tiers.every(function (x) { return /\d+\s+months?/.test(x[1]); })) add(X.tt, X.tiers); }
  var Y = D3G.d5 && D3G.d5[ri]; if (Y && Y.b) Y.b.forEach(function (b) { if (b.k === 'time') add(b.t, b.T); });
  return out;
}
function labelRulesHTML(w, ri) {
  var L = labelRules(ri); if (!L.length) return '';
  var red = w.type === 'Red', txt = ' ' + [w.producer, w.cuvee, w.label, w.appNotes].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ';
  var nk = function (n) { return n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s*\/\s*|\s*\(/)[0].trim(); };
  var fits = L.filter(function (x) { if (/^white/i.test(x.t) && red) return false; if (/^red$/i.test(x.t) && w.type && !red) return false; var k = nk(x.n); return k.length > 2 && new RegExp('(^|[^a-z])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(txt); });
  fits.sort(function (a, b) { return nk(b.n).length - nk(a.n).length; });
  var line = function (x) { var m = x.d.match(/^(\d+)\s+months?\s*[;:,]?\s*(.*)$/), mo = m ? +m[1] : 0, rest = m ? m[2] : x.d;
    return '<li><b>' + esc(x.n) + '</b>' + (x.t && !/^(minimum|average)/i.test(x.t) && !/before/i.test(x.t) ? '<small>' + esc(x.t) + '</small>' : '') + '<span>' + (mo ? (mo >= 60 && mo % 12 === 0 ? mo / 12 + ' years' : mo + ' months') : '') + (rest ? ' · ' + esc(rest) : '') + '</span></li>'; };
  if (fits.length) return '<div class="lbl"><h6>On the label</h6><ul class="lbl-l lbl-hit">' + line(fits[0]) + '</ul></div>';
  var same = L.filter(function (x) { return !(/^white/i.test(x.t) && red) && !(/^red$/i.test(x.t) && w.type && !red); });
  return '<div class="lbl"><h6>Aging rules here</h6><ul class="lbl-l">' + same.slice(0, 5).map(line).join('') + '</ul></div>';
}
function d3CardHTML(w) {
  if (!String(w.aRegion || '').trim()) return '';
  var a = d3Find(w.aRegion, w.aCountry); if (!a) return '';
  var ri = guideRowOf(w.aRegion, w.aCountry), lab = ri >= 0 ? labelRulesHTML(w, ri) : '';
  var th = '';                                   // v4.54 the appellation's map, and its photo when it has one
  if (ri >= 0 && window.atPhotoOf) {
    var ph = atPhotoOf({ t: 'app', i: ri }), mp = window.GEO_CC && GEO_CC[atCountry(D3G.rows[ri])] ? '<span class="d3t d3m" data-gthumb=\'' + esc(JSON.stringify({ t: 'app', i: ri })) + '\'></span>' : '';
    if (ph || mp) { th = guideBtn({ t: 'app', i: ri }, mp + (ph ? '<span class="d3t"><img src="photos/' + esc(ph.f) + '" alt="' + esc(ph.loc) + '" loading="lazy" decoding="async"></span>' : ''), 'd3ths'); if (mp && window.geoThumbFill) setTimeout(geoThumbFill, 0); }
  }
  return '<div class="d3g"><h6>Appellation guide</h6><div class="d3h"><b>' + esc(a.name) + '</b>' + (a.level ? '<span class="lv">' + esc(a.level) + '</span>' : '') + '</div>' + th + lab +
    '<div class="d3p">' + d3Path(a).map(esc).join(' <i>›</i> ') + '</div><dl>' + d3Fields(a).map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>' +
    (ri >= 0 ? guideBtn({ t: 'app', i: ri }, 'Open ' + esc(a.name) + ' in the Wine Guide <i aria-hidden="true">›</i>', 'gl-open') : '') + '</div>';
}
// every appellation joins the Region suggestions, labeled with where it is
if (d3On()) {
  var d3names = [];
  D3G.rows.forEach(function (r) { var lbl = [r[1], D3G.countries[r[0]]].filter(Boolean).join(' · '); [r[4]].concat(r[5] || []).forEach(function (n) { var k = answerKey(n); if (!k || D3LBL[k]) return; D3LBL[k] = lbl; d3names.push(n); }); });
  WSET_LISTS.region = (WSET_LISTS.region || []).concat(d3names);
}
// picking a region fills in an empty country beside it
/* v4.41 a fortified wine's family follows from its place (Jerez → Sherry): your guessed region when blind, the actual one when tasted open */
function fortFamilyOf(region, country) {
  var ri = guideRowOf(region, country); if (ri < 0) return '';
  var r = D3G.rows[ri], n = r[4], t = [r[4], r[1], r[2], r[6]].join(' ');
  if (/Jerez|Manzanilla|Montilla/.test(n)) return 'Sherry'; if (n === 'Porto' || /^Douro|Baixo Corgo|Cima Corgo/.test(n)) return 'Port'; if (n === 'Madeira') return 'Madeira';
  if (n === 'Rutherglen') return 'Rutherglen Muscat'; if (/VDN/.test(r[6]) || /^(Rasteau|Maury|Banyuls|Rivesaltes)$/.test(n)) return 'Vin Doux Naturel';
  return D3G.d5 && D3G.d5[ri] ? 'Other' : '';
}
document.addEventListener('change', function (e) {
  var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (!k || !/^[ga]Region$/.test(k) || !d3On()) return;
  if (rec.type === 'Fortified' && !rec.fortFamily && (k === 'gRegion' || rec.open)) { var fam = fortFamilyOf(e.target.value, rec[k.charAt(0) + 'Country']); if (fam) { rec.fortFamily = fam; touch(); if (window.renderTaste) renderTaste(); toast('Fortified family set to ' + fam); } }
  var ck = k.charAt(0) + 'Country'; if (String(rec[ck] || '').trim()) return;
  var c = d3Country(e.target.value); if (!c) return;
  rec[ck] = c; var inp = document.querySelector('input[data-k="' + ck + '"]'); if (inp) inp.value = c;
  paintScore(); touch(true);
});
$('d3Study').checked = d3Study();
$('d3Study').addEventListener('change', function () { store('btn-d3study', this.checked); toast(this.checked ? 'D3 study notes on' : 'D3 study notes off'); });
// D3 coverage: the different appellations among these wines, by country and by region, against the grids' totals (v3.18)
/* v4.41 villages, subregions, Cava zones and counties are parts of an appellation: they roll up to it and don't add to the total */
var D3_ROLL = { 'Grand cru village': function (r) { return r[1]; }, 'Subregion': function (r) { return r[1]; }, 'Cava zone': function () { return 'Cava'; }, 'County': function () { return 'England'; }, 'Collective brand': function () { return 'Penedès'; }, 'DO category': function () { return 'Penedès'; } };
function d3Up(ri) { var r = D3G.rows[ri], f = r && D3_ROLL[r[6]]; if (!f) return ri; var n = f(r), j = -1; D3G.rows.forEach(function (x, k) { if (j < 0 && x[0] === r[0] && x[4] === n) j = k; }); return j < 0 ? ri : j; }
function d3Coverage(W) {
  var out = { n: 0, total: 0, byC: {}, totC: {}, byR: {}, totR: {}, names: {}, idx: {} }; if (!d3On()) return out;
  D3G.rows.forEach(function (r) { if (D3_ROLL[r[6]]) return; var c = D3G.countries[r[0]], rk = c + '|' + r[1]; out.total++; out.totC[c] = (out.totC[c] || 0) + 1; out.totR[rk] = (out.totR[rk] || 0) + 1; });
  var seen = {};
  W.forEach(function (w) {
    if (!String(w.aRegion || '').trim()) return; var ri = window.d3RowOf ? d3RowOf(w) : -1;
    if (ri < 0) { var a0 = d3Find(w.aRegion, w.aCountry); if (!a0) return; ri = guideRowOf(w.aRegion, w.aCountry); if (ri < 0) return; }
    ri = d3Up(ri); var r = D3G.rows[ri], c = D3G.countries[r[0]], key = c + '|' + r[4]; if (seen[key]) return; seen[key] = 1; out.n++;
    var rk = c + '|' + r[1]; out.byC[c] = (out.byC[c] || 0) + 1; out.byR[rk] = (out.byR[rk] || 0) + 1; (out.names[rk] = out.names[rk] || []).push(r[4]); (out.idx[rk] = out.idx[rk] || []).push(ri);
  });
  return out;
}

document.addEventListener('click', function (e) { if (e.target.closest('[data-go="taste"]')) { setView('taste'); window.scrollTo(0, 0); } });

/* ---- sync on open: Google's sign-in lasts about an hour and can only be renewed from a tap, so when it has
   lapsed the app asks once, in plain view, instead of leaving it to Settings */
var AUTOTAP = { tried: false };
Sync.on(function (st) { $('syncNote').hidden = st !== 'signin'; if (st !== 'signin') AUTOTAP.tried = false; });
/* Renew on the first tap: when Google's hour has run out, the first button, tab, row or rating tapped also renews
   it (Safari only lets Google's window open from a tap). Typing, the photo picker and the Sync now button itself are
   left alone; one try per lapse, and the Sync now bar stays as the fallback. */
document.addEventListener('click', function (e) {
  if (AUTOTAP.tried || !Sync.connected() || Sync.state() !== 'signin' || !navigator.onLine) return;
  var t = e.target;
  if (!t.closest || t.closest('input, textarea, select, label, #syncNow, #phInput, .lightbox, .modal')) return;
  if (!t.closest('button, a, [role="button"], [role="tab"], .row')) return;
  AUTOTAP.tried = true;
  Sync.sync(true).then(function (ok) { if (ok && window.afterSync) afterSync(); }).catch(function () { $('syncNote').hidden = false; });   // the bar stays as the fallback
}, true);
$('syncNow').onclick = function () {
  var b = this; b.disabled = true; b.textContent = 'Syncing…';
  Sync.sync(true).then(function () { if (window.afterSync) afterSync(); toast('Synced with your Google Sheet'); })
    .catch(function (err) { $('syncNote').hidden = false; toast(err && err.message === 'signin' ? 'Google sign-in was canceled' : (err && err.message) || 'Could not sync'); })
    .then(function () { b.disabled = false; b.textContent = 'Sync now'; });
};

/* ====================================================================== professional reviews
   Once a wine is revealed, the app runs the same keyless Tavily search used for prices ("<wine> <vintage> review")
   and reads critics' scores from the results: from the critics' own sites (with a short excerpt of the page's text,
   attributed and linked) and from retailer pages that quote a critic's score. Only pages naming this wine count.
   Kept with the wine as text (readable in the Sheet): "Searched <date> for: <query>", then
   "Critic | score | vintage | excerpt | link" per review. Two search links stay underneath. */
var RV_BUSY = {}, RV_TRIED = {};
var RV_SITES = { 'decanter.com': 'Decanter', 'jamessuckling.com': 'James Suckling', 'winespectator.com': 'Wine Spectator', 'wineenthusiast.com': 'Wine Enthusiast',
  'winemag.com': 'Wine Enthusiast', 'vinous.com': 'Vinous', 'jancisrobinson.com': 'Jancis Robinson', 'robertparker.com': 'Wine Advocate', 'jebdunnuck.com': 'Jeb Dunnuck',
  'timatkin.com': 'Tim Atkin', 'falstaff.com': 'Falstaff', 'falstaff.de': 'Falstaff', 'falstaff.at': 'Falstaff', 'gamberorosso.it': 'Gambero Rosso', 'winecompanion.com.au': 'Halliday',
  'thewinefront.com.au': 'The Wine Front', 'wineandspiritsmagazine.com': 'Wine & Spirits', 'thewineindependent.com': 'The Wine Independent', 'owenbargreen.com': 'Owen Bargreen',
  'winealign.com': 'WineAlign', 'therealreview.com': 'The Real Review', 'insideburgundy.com': 'Jasper Morris', 'burghound.com': 'Burghound', 'wineanorak.com': 'Jamie Goode',
  'matthewjukes.com': 'Matthew Jukes', 'gismondionwine.com': 'Gismondi on Wine', 'kerinokeefe.com': "Kerin O'Keefe", 'doctorwine.it': 'Doctor Wine', 'vinum.eu': 'Vinum',
  'guiapenin.wine': 'Guía Peñín', 'larvf.com': 'La Revue du Vin de France', 'bettanedesseauve.com': 'Bettane+Desseauve', 'gilbertgaillard.com': 'Gilbert & Gaillard',
  'winepages.com': 'Wine Pages', 'raymondchanwinereviews.co.nz': 'Raymond Chan', 'bobcampbell.nz': 'Bob Campbell', 'tysonstelzer.com': 'Tyson Stelzer', 'wine-pages.com': 'Wine Pages',
  'winereviewonline.com': 'Wine Review Online', 'tastingbook.com': 'Tastingbook', 'decanterchina.com': 'Decanter', 'decanterworldwinesawards.com': 'Decanter WWA' };
var RV_DOMAINS = Object.keys(RV_SITES).filter(function (d) { return !/decanterchina|tastingbook/.test(d); });
// shops, auction and score-aggregator pages that quote critics' scores next to the wine
var RV_SHOPS = ['wine.com', 'klwines.com', 'totalwine.com', 'winelibrary.com', 'wallywine.com', 'astorwines.com', 'flatiron-wines.com', 'saratogawine.com', 'woodlandhillswine.com',
  'zachys.com', 'bbr.com', 'thewinesociety.com', 'majestic.co.uk', 'wineaccess.com', 'vivino.com', 'wine-searcher.com', 'danmurphys.com.au', 'lcbo.com', 'saq.com', 'garagistewine.com',
  'kermitlynch.com', 'winc.com', 'grapesthewineco.com', 'bevmo.com', 'gotham-wines.com', 'sokolin.com', 'wineexchange.com', 'thewinecellarinsider.com', 'cellartracker.com'];
var RV_NAMES = ['James Suckling', 'Wine Spectator', 'Wine Advocate', 'Robert Parker', 'Vinous', 'Antonio Galloni', 'Neal Martin', 'Josh Raynolds', 'Stephen Tanzer', 'Eric Guido',
  'Decanter', 'Wine Enthusiast', 'Jeb Dunnuck', 'Jancis Robinson', 'Tim Atkin', 'Falstaff', 'Wine & Spirits', 'Burghound', 'Allen Meadows', 'Halliday', 'James Halliday', 'Wine Front',
  'Vinum', 'Gambero Rosso', 'Lisa Perrotti-Brown', 'Wine Independent', 'William Kelley', 'Owen Bargreen', 'Jasper Morris', 'WineAlign', 'Real Review', 'Bob Campbell',
  'Wine Review Online', 'Gismondi', 'Kerin O’Keefe', "Kerin O'Keefe", 'Monica Larner', 'Guia Penin', 'Guía Peñín', 'Bettane', 'Gilbert & Gaillard', 'Jamie Goode',
  'Tyson Stelzer', 'Raymond Chan', 'Andreas Larsson', 'Matthew Jukes', 'Wine & Spirits Magazine'];
var RV_ALIAS = { 'Robert Parker': 'Wine Advocate', 'William Kelley': 'Wine Advocate', 'Monica Larner': 'Wine Advocate', 'Antonio Galloni': 'Vinous', 'Neal Martin': 'Vinous',
  'Josh Raynolds': 'Vinous', 'Stephen Tanzer': 'Vinous', 'Eric Guido': 'Vinous', 'Wine Front': 'The Wine Front', 'Allen Meadows': 'Burghound', 'James Halliday': 'Halliday',
  'Lisa Perrotti-Brown': 'The Wine Independent', 'Wine Independent': 'The Wine Independent', 'Real Review': 'The Real Review', 'Gismondi': 'Gismondi on Wine',
  'Kerin O’Keefe': "Kerin O'Keefe", 'Guia Penin': 'Guía Peñín', 'Bettane': 'Bettane+Desseauve', 'Wine & Spirits Magazine': 'Wine & Spirits' };
// the shorthand shops print: "WS 93", "93 JS", "RP95", "W&S 92"
var RV_ABBR = { JS: 'James Suckling', WS: 'Wine Spectator', WA: 'Wine Advocate', RP: 'Wine Advocate', WE: 'Wine Enthusiast', JD: 'Jeb Dunnuck', VM: 'Vinous', AG: 'Vinous',
  'W&S': 'Wine & Spirits', BH: 'Burghound', DEC: 'Decanter', TA: 'Tim Atkin', JH: 'Halliday', LPB: 'The Wine Independent', OB: 'Owen Bargreen' };
// Steve's order of preference; everyone else after, quoted reviews first, then by score
var RV_ORDER = ['James Suckling', 'Jeb Dunnuck', 'Jancis Robinson', 'Wine Spectator', 'Wine Advocate', 'Tim Atkin', 'Burghound', 'Decanter', 'Vinous', 'Wine Enthusiast'];
function rvTop(list, n) {
  function rank(x) { var i = RV_ORDER.indexOf(x.critic); return i < 0 ? 99 : i; }
  return list.slice().sort(function (a, b) { return rank(a) - rank(b) || (b.text ? 1 : 0) - (a.text ? 1 : 0) || (parseFloat(b.score) || 0) - (parseFloat(a.score) || 0); }).slice(0, n || 3);
}
function rvQuery(w) { return [String(w.producer || '').trim(), String(w.aVintage || '').trim()].filter(Boolean).join(' '); }
function rvParse(text) {
  var out = { query: '', items: [] };
  String(text || '').split(/\n+/).forEach(function (l) {
    var m = l.match(/^Searched (.+?) for: (.*)$/); if (m) { out.when = m[1]; out.query = m[2].trim(); return; }
    var f = l.split(' | '); if (f.length >= 5) out.items.push({ critic: f[0], score: f[1], vintage: f[2], text: f.slice(3, -1).join(' | '), url: f[f.length - 1] });
  });
  return out;
}
function rvFormat(q, items, note) {
  var d = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return ['Searched ' + d + ' (v12) for: ' + q].concat(note ? ['Note: ' + note] : []).concat(items.map(function (r) { return [r.critic, r.score, r.vintage, r.text, r.url].map(function (x) { return String(x || '').replace(/\s*\|\s*/g, ' / ').replace(/\n/g, ' '); }).join(' | '); })).join('\n');
}
function rvHost(u) { return String(u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[\/?#]/)[0]; }
function rvSite(u) { var h = rvHost(u); for (var d in RV_SITES) if (h === d || h.slice(-d.length - 1) === '.' + d) return RV_SITES[d]; return ''; }
function rvExcerpt(text, w) {                                            // one or two sentences of the critic's page, about 30 words
  var t = String(text || '').replace(/\[\.\.\.\]|#+|\*+|\|/g, ' ').replace(/\s+/g, ' ').trim();
  var low = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), key = prKey(w), at = key ? low.indexOf(key) : -1;
  if (at > 0) { var dot = t.lastIndexOf('. ', at); t = t.slice(dot >= 0 ? dot + 2 : at); }
  var sents = t.split(/\s*\u00b6\s*/).reduce(function (a, part) { return a.concat(part.match(/[^.!?]+[.!?]+/g) || []); }, []), ex = '';
  for (var i = 0; i < sents.length && ex.split(' ').length < 22; i++) {
    var sn = sents[i].trim();
    if (/cookie|subscribe|sign in|log in|newsletter|javascript|all rights reserved|privacy|deemed unacceptable|not reviewed|rating below|pinnacle of quality|great achievement|\b(?:classic|superb|excellent|very good|good|acceptable)\s+[A-Z][a-z]+ (?:of|a|the)\b|\d{2}\s*-\s*\d{2,3}\.|our (?:scores|ratings|scale)|tasted blind|tasting policy|about the scores|\bpaywall|members? only/i.test(sn) || sn.length < 20) continue;
    if (!ex && sn.split(/\s+/).length <= 10 && /\b(19|20)\d\d\b/.test(sn) && !/\b(is|are|has|shows|offers|with|of)\b/i.test(sn)) continue;   // the wine's own heading
    var key0 = sn.toLowerCase().replace(/[^a-z]+/g, ' ').trim().slice(0, 36), exl = ex.toLowerCase().replace(/[^a-z]+/g, ' ');
    if (ex && exl.indexOf(key0) >= 0) continue;                         // the same sentence from two passages
    ex += (ex ? ' ' : '') + sn;
  }
  var words = ex.split(' '); if (words.length > 32) ex = words.slice(0, 30).join(' ').replace(/[,;:]$/, '') + '\u2026';
  return ex;
}
// is this text a tasting note, or a list, an index or a table row that merely names the wine?
function rvProse(t) { if (/shelf ?talkers|print wines|loading(\.{2,}|…)|add to (cart|basket)|importer details|cookie|sign in to/i.test(t || '')) return false;   // v7.3 a page's menu text, not a review
 
  t = String(t || '').trim(); var words = t.split(/\s+/); if (words.length < 8) return false;
  var nums = words.filter(function (x) { return /^[$£€]?\d/.test(x); }).length; if (nums / words.length > 0.12) return false;
  var caps = words.filter(function (x) { return /^[A-ZÀ-Þ]/.test(x); }).length; if ((t.match(/,/g) || []).length >= 3 && caps / words.length > 0.55) return false;
  return /\b(aromas?|nose|palate|flavou?rs?|notes?|finish(es)?|acid(ity)?|tannins?|fruit|texture|bodied|body|crisp|fresh|ripe|oak|mineral|juicy|savou?ry|elegant|structure|balanced?|drink|bright|lively|round|silky|creamy|zesty|citrus|cherry|berry|spice)\b/i.test(t);
}
// pages that list many wines (ratings tables, A–Z winery indexes, "best of" roundups, search and tag pages)
var RV_LISTPAGE = /\/(wineries|producers|search|tags?|categor(y|ies)|lists?|toplists|explore|a-z|index|page\/\d)(\/|$|\?)|wine-ratings\/[a-z-]+\/?$|[?&](page|s|q)=/i;
var RV_LISTTITLE = /\b(wineries|producers|a\s?[-–]\s?z|index|ratings:|best\b|top \d+|under \$|\d+ wines|buying guide|search results|archives?)\b/i;
var RV_AGG = { 'Vivino community': 1, 'Wine-Searcher critics': 1 };   // ratings that are not one critic's review
function rvGood(x) { return !!(x && !RV_AGG[x.critic] && (x.score || rvProse(x.text))); }
function rvAggs(items) { return (items || []).filter(function (x) { return RV_AGG[x.critic]; }); }
// every word of the wine's name, grape included (Tilia Chardonnay, not Tilia Malbec), must be in the page's title or address
function lev1(a, b) {                                                   // true when a and b differ by at most one letter added, dropped or changed
  if (a === b) return true; var la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  var i = 0, j = 0, d = 0; while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } }
  return d + (la - i) + (lb - j) <= 1;
}
function rvHasWord(hay, t) {                                               // the word is on the page, or a one-letter variant of it (spelling differences)
  if (hay.indexOf(t) >= 0) return true; if (t.length < 7) return false;
  return hay.split(' ').some(function (x) { return x.length >= 6 && lev1(x, t); });
}
function rvNameOk(w, r) {
  var head = prNorm((r.title || '') + ' ' + String(r.url || '').replace(/[\/+_?=&-]/g, ' '));
  var words = prNorm(w.producer).split(' ').filter(function (t) { return t.length > 1 && !PR_STOP[t]; });
  if (!words.length) return false;
  var plain = /^(red|white|rose|rouge|sec|brut|blanco|tinto|bianco|rosso)$/;
  var grapes = words.filter(function (t) { return PR_GRAPE[t] && !plain.test(t); }), rest = words.filter(function (t) { return !PR_GRAPE[t]; });
  var missing = rest.filter(function (t) { return !rvHasWord(head, t); }).length;
  if (!grapes.every(function (t) { return rvHasWord(head, t); }) || missing > (rest.length >= 3 ? 1 : 0)) return false;
  // a page about the same producer's other grape (Ridge Monte Bello Chardonnay for Ridge Monte Bello Cabernet): reject
  var mine = prNorm([w.producer, w.aGrape].join(' ')).split(' ');
  var theirs = head.split(' ').filter(function (t) { return PR_GRAPE[t] && !plain.test(t) && t.length > 3 && !/^(blanc|noir|gris|grigio|franc)$/.test(t); });
  if (theirs.length && !theirs.some(function (t) { return mine.indexOf(t) >= 0; })) return false;
  // a Vivino page's own name must not add words (tilia-estate-si-chardonnay is another winery's wine than Tilia Chardonnay)
  var vs = String(r.url || '').match(/vivino\.com\/(?:[a-z]{2}\/)?(?:[a-z]{2}\/)?([a-z0-9-]+)\/w\/\d+/i);
  if (vs) { var extra = prNorm(vs[1].replace(/-/g, ' ')).split(' ').filter(function (t) { return t.length > 1 && !PR_STOP[t] && !mine.some(function (m) { return m.length >= 4 && lev1(m, t); }) && mine.indexOf(t) < 0 && !/^(vineyards?|winery|wines?|bodegas?|cellars?|vinos?)$/.test(t); }); if (extra.length) return false; }
  return true;
}
function rvVivinoUrl(w, results) {                                      // this wine's own Vivino page among the results
  var hit = (results || []).filter(function (r) { return r && /(^|\.)vivino\.com$/.test(rvHost(r.url)) && /\/w\/\d+/.test(r.url) && rvNameOk(w, r); })[0];
  return hit ? hit.url : '';
}
// a Wine-Searcher page for a different wine than this one, read from its address ("…+herbarium+red+blend+walker+bay+…"):
// the other color or the other Pinot (appellations aren't compared: Wine-Searcher abbreviates them, "chianti cls", "happy cyn")
function wsWrongWine(w, url) {
  var s = ' ' + regionKey(decodeURIComponent(String(url || '').split('?')[0]).replace(/[\/+_-]/g, ' ')) + ' ', me = ' ' + prNorm([w.producer, w.aGrape].join(' ')) + ' ';
  if (w.type === 'White' && /\s(red|rouge|rosso|tinto|clairet|rosado)\s/.test(s) && !/\s(red|rouge|rosso|tinto)\s/.test(me)) return 'color';
  if (w.type === 'Red' && /\s(white|bianco|blanco|weiss)\s/.test(s) && !/\s(white|bianco|blanco|weiss)\s/.test(me)) return 'color';
  var pv = function (x) { var m = x.match(/\spinot (gris|grigio|blanc|bianco|noir|nero|meunier)\s/); return m ? { grigio: 'gris', bianco: 'blanc', nero: 'noir' }[m[1]] || m[1] : ''; };
  if (pv(s) && pv(me) && pv(s) !== pv(me)) return 'grape';
  return '';
}
// Wine-Searcher's critics' score for a wine. The score is always the number printed as "NN / 100"; the review count
// ("74 Critic Reviews", "Critics Scores & Reviews (74)") is read separately and is never taken as the score.
// The vintage's own row ("2023 (…) 91 / 100") wins when the wine's vintage is known; otherwise the all-vintages average.
function wsAgg(text, vin) {
  var t = String(text || ''), n = (t.match(/\b(\d[\d,]*)\s*critic reviews?\b/i) || t.match(/critics?'?\s*scores?\s*(?:&|and)\s*reviews\s*\(\s*(\d[\d,]*)\s*\)/i) || [])[1] || '';
  n = n.replace(/,/g, '');
  var ok = function (m) { return m && +m[1] >= 70 && +m[1] <= 100 ? m[1] : ''; };
  var v = '', sc = '';
  if (/^(19|20)\d\d$/.test(String(vin || ''))) {
    sc = ok(t.match(new RegExp('\\b' + vin + '\\s*(?:\\([^()]{0,200}\\))?\\s*(\\d{2})\\s*\\/\\s*100(?![\\d])')));
    if (sc) v = String(vin);
  }
  if (!sc) sc = ok(t.match(/\bAll\s*(?:\([^()]{0,200}\))?\s*(\d{2})\s*\/\s*100(?!\d)/)) || ok(t.match(/\ball vintages\s*(\d{2})\s*\/\s*100(?!\d)/i)) ||
    ok(t.match(/\b(\d{2})\s*\/\s*100\s*\d[\d,]*\s*(?:critic reviews?|scores)\b/i)) || ok(t.match(/avg\.?\s*(?:critic\s*)?score[^0-9]{0,12}(\d{2})\s*\/\s*100(?!\d)/i));
  if (!sc || n === '0') return null;                                  // "0 critic reviews": no critic has scored it
  return { score: sc, n: n, vintage: v };
}
// Vivino's community average and Wine-Searcher's average of critics' scores, for wines no critic has reviewed
function rvAggPick(w, results) {
  var key = prKey(w), vin = String(w.aVintage || '').trim(), got = {};
  (results || []).forEach(function (r) {
    if (!r || !r.url) return;
    var host = rvHost(r.url), text = (String(r.content || '') + ' ' + String(r.raw_content || '').slice(0, 20000)).replace(/[*_#>\[\]]+/g, ' ').replace(/\s+/g, ' '), head = prNorm((r.title || '') + ' ' + String(r.url).replace(/[\/+_?=&-]/g, ' '));
    if ((key && !rvHasWord(head, key)) || !rvNameOk(w, r)) return;
    if (RV_LISTPAGE.test(r.url) || (RV_LISTTITLE.test(r.title || '') && !/wine-searcher\.com/.test(host))) return;   // Wine-Searcher titles all start "Best local price for …"
    var yr = (String(r.url).match(/[?&]year=(\d{4})/) || [])[1] || (/wine-searcher/.test(host) && (String(r.url).match(/\/((?:19|20)\d\d)(?:[\/?#]|$)/) || [])[1]) || ((r.title || '').match(/\b(19[5-9]\d|20[0-4]\d)\b/) || [])[1] || '';
    if (/(^|\.)vivino\.com$/.test(host)) {
      // the wine's own line reads "3.5 4789 ratings"; the winery's footer ("3.5 42,494 total ratings") and vintage rows ("3.6 count ratings") don't match
      var m = text.match(/\b([1-5]\.\d)\s*(?:\/\s*5|out of 5|stars?|\u2605)?\s*\(?\s*([\d][\d,.]*\s*k?)\s+ratings\b/i) ||
        text.match(/average rating(?: of)?\s*([1-5]\.\d)[^0-9]{0,60}?([\d][\d,.]*\s*k?)\s+ratings\b/i) ||
        text.match(/\b([\d][\d,.]*)\s+ratings?[^0-9]{0,40}?average(?: rating)?(?: of)?\s*([1-5]\.\d)/i);
      if (m && /^\d[\d,.]*$/.test(m[1]) && !/\./.test(m[1].replace(/,/g, '')) && m[2] && /\./.test(m[2])) m = [m[0], m[2], m[1]];   // count first, rating second
      if (!m) { var av = text.match(/prices for an? ([1-5]\.\d) [A-Z]/); if (av) m = [av[0], av[1], '']; }   // "Available prices for a 4.1 Californian … Pinot Noir": the wine's average
      if (!m || +m[1] < 1 || +m[1] > 5) return;
      var it = { critic: 'Vivino community', score: m[1] + '/5', vintage: yr, text: !m[2] ? '' : (/^\d+$/.test(m[2].replace(/[,\s]/g, '')) ? Number(m[2].replace(/[,\s]/g, '')).toLocaleString('en-US') : m[2].replace(/\s+/g, '')) + ' ratings', url: r.url };
      if (!got.v || (vin && yr === vin && got.v.vintage !== vin)) got.v = it;
    } else if (/(^|\.)wine-searcher\.com$/.test(host)) {
      if (!/\/find\//.test(r.url)) return;                           // a producer or merchant page lists many wines' scores
      if (wsWrongWine(w, r.url)) return;                                // another wine of the same name: other color, other Pinot, other appellation
      var ws = wsAgg(text, vin || yr);
      if (!ws) return;
      var it2 = { critic: 'Wine-Searcher critics', score: ws.score + '/100', vintage: ws.vintage || yr, text: ws.n ? ws.n + ' critic review' + (ws.n === '1' ? '' : 's') + (ws.vintage ? ' (all vintages)' : '') : '', url: r.url };
      if (!got.s || (vin && yr === vin && got.s.vintage !== vin)) got.s = it2;
    }
  });
  return [got.s, got.v].filter(Boolean);
}
// the wine's own score on a critic's page. A labelled rating ("Rating 88", "Score: 93") comes first; a bare "NN points" counts
// only when it isn't the site's scale note ("a rating below 80 points"), a range ("80-100 points") or a list of other wines ("94Points Girlan…")
function rvScore(text, labelOnly) {
  var t = String(text || '').replace(/\s+/g, ' ');
  var lab = t.match(/\b(?:rating|score|rated)\s*[:\-]?\s*(\d{2})(?:\s*(?:pts|points|\/\s*100))?(?![\d.])(?!\s*(?:or|and|to|-|–)\s*\d)/i);
  if (lab && +lab[1] >= 80 && +lab[1] <= 100) return lab[1] + '/100';
  if (!labelOnly) {
    var re = /(\d{2})(\+)?(\s?)(pts|points|\/100|-point)\b/gi, m;
    while ((m = re.exec(t))) {
      var n = +m[1], before = t.slice(Math.max(0, m.index - 32), m.index), after = t.slice(m.index + m[0].length, m.index + m[0].length + 16);
      if (n < 80 || n > 100) continue;
      if (/(below|under|above|over|least|minimum|maximum|scale|range|between|from|of)\s*$/i.test(before)) continue;   // the scale note
      if (/\d\s*[-–]\s*$/.test(before) || /^\s*(?:[-–]|to)\s*\d/.test(after) || /^\s*(?:or (?:higher|more|above)|and (?:up|above))/i.test(after)) continue;   // ranges
      if (!m[3] && /^Points$/.test(m[4])) continue;                                 // "94Points Girlan 2023…": a list of other wines
      return n + '/100';
    }
  }
  var tw = t.match(/\b(1\d(?:\.5)?|20)\s?\/\s?20\b/); if (tw) return tw[1] + '/20';
  return '';
}
function rvPick(w, results, bare) {                                    // bare: also return critic pages about this wine whose score and note weren't in the passage
  var toks = prToks(w), need = toks.length >= 4 ? toks.length - 1 : toks.length, vin = String(w.aVintage || '').trim(), got = {};
  (results || []).forEach(function (r) {
    if (!r || PR_SKIP.test(r.url || '')) return;
    var text = String(r.content || ''), hay = prNorm((r.title || '') + ' ' + text + ' ' + String(r.url || '').replace(/[\/+_-]/g, ' '));
    if (!toks.length || toks.filter(function (t) { return rvHasWord(hay, t); }).length < need) return;    // a page about a different wine
    var hd = (r.title || '') + ' ' + String(r.url || ''), hm = hd.match(/\b(19[5-9]\d|20[0-4]\d)\b/), vm = hay.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
    var rv = hm ? (vin && hd.indexOf(vin) >= 0 ? vin : hm[1]) : vin && hay.indexOf(vin) >= 0 ? vin : (vm ? vm[1] : '');
    var site = rvSite(r.url);
    if (!rvNameOk(w, r)) return;                                         // every word of the wine's name, grape included, in the title or address
    if (site) {                                                         // the critic's own page
      // it must be a page about this wine: its name in the title or address, and not a list of many wines
      var head = prNorm((r.title || '') + ' ' + String(r.url || '').replace(/[\/+_-]/g, ' ')), key = prKey(w);
      if (RV_LISTPAGE.test(r.url || '') || RV_LISTTITLE.test(r.title || '') || (key && !rvHasWord(head, key))) return;
      // Wine Enthusiast pages show the wine's own score only as "Rating NN"; anything else there belongs to other wines
      var sc = rvScore((r.title || '') + ' ' + text + ' ' + String(r.raw_content || '').slice(0, 8000), /wineenthusiast|winemag/.test(rvHost(r.url))), ex = rvExcerpt(text, w);
      if (!rvProse(ex)) ex = '';
      if (!sc && !ex) { if (bare && !got[site]) got[site] = { critic: site, score: '', vintage: rv, text: '', url: r.url, bare: 1 }; return; }
      var item = { critic: site, score: sc, vintage: rv, text: ex, url: r.url };
      if (!got[site] || (vin && rv === vin && got[site].vintage !== vin)) got[site] = item;
      return;
    }
    if (RV_LISTPAGE.test(r.url || '') || RV_LISTTITLE.test(r.title || '')) return;
    // a retailer quoting critics: "94 James Suckling", "James Suckling 94 pts", "90 Antonio Galloni - Vinous"
    var yrClash = function (i, len) { var y = (text.slice(Math.max(0, i - 12), i) + ' ' + text.slice(i + len, i + len + 14)).match(/\b(19[5-9]\d|20[0-4]\d)\b/); return !!y && y[1] !== rv; };   // "95 Vinous 2021" on a 2022 wine's page: another wine
    RV_NAMES.forEach(function (n) {
      var e = n.replace(/&/g, '&'), re1 = new RegExp('\\b(\\d{2})\\s*(?:pts|points|\\+)?\\s*[-\u2013:]?\\s*' + e, 'gi'), re2 = new RegExp(e + '\\s*[-\u2013:]?\\s*(\\d{2})\\s*(?:pts|points|\\/100)?\\b', 'gi');
      var m = null, x; [re1, re2].forEach(function (rx) { while (!m && (x = rx.exec(text))) if (+x[1] >= 80 && +x[1] <= 100 && !yrClash(x.index, x[0].length)) m = x; }); if (!m) return;
      var c = RV_ALIAS[n] || n; if (got[c]) return;
      got[c] = { critic: c, score: m[1] + '/100', vintage: rv, text: '', url: r.url };
    });
    var re = /(?:^|[^A-Za-z&])(JS|WS|WA|RP|WE|JD|VM|AG|W&S|BH|DEC|TA|JH|LPB|OB)\s?[-:]?\s?(\d{2})(?:\+|-\d{2})?(?![\d%$.,])|\b(\d{2})\s?(?:pts?\s)?(JS|WS|WA|RP|WE|JD|VM|AG|W&S|BH|DEC|TA|JH|LPB|OB)(?![A-Za-z])/g, mm;
    while ((mm = re.exec(text))) {
      var ab = mm[1] || mm[4], num = +(mm[2] || mm[3]), cc = RV_ABBR[ab];
      if (!cc || num < 80 || num > 100 || got[cc] || yrClash(mm.index, mm[0].length)) continue;
      got[cc] = { critic: cc, score: num + '/100', vintage: rv, text: '', url: r.url };
    }
  });
  var list = Object.keys(got).map(function (k) { return got[k]; });
  if (vin && list.some(function (x) { return x.vintage === vin; })) list = list.filter(function (x) { return x.vintage === vin || !x.vintage; });
  return rvTop(list, 5);
}
/* ---- re-search every wine in the Notebook once (v11: Wine Advocate, Tim Atkin and Burghound moved up the order).
   One wine at a time in the background; progress is kept on this device, so a closed app or a used-up daily search
   allowance just picks up where it left off next time. */
var RV_SWEEP = { on: false, key: 'btn-rv-sweep-v12' };
function rvSweepStart() {
  if (RV_SWEEP.on || !navigator.onLine) return;
  var done; try { done = JSON.parse(localStorage.getItem(RV_SWEEP.key) || '{}'); } catch (x) { done = {}; }
  if (done._all) return;
  RV_SWEEP.on = true;
  function save() { try { localStorage.setItem(RV_SWEEP.key, JSON.stringify(done)); } catch (x) {} }
  function next() {
    if (!navigator.onLine || tvPaused()) { RV_SWEEP.on = false; return; }      // offline or out of searches: carry on next time
    var w = ALL.filter(function (x) { return x.id && String(x.producer || '').trim() && !done[x.id]; })[0];
    if (!w) { done._all = 1; save(); RV_SWEEP.on = false; return; }
    var t0 = Date.now();
    if (!RV_BUSY[w.id]) findReviews(w, true);
    (function wait() {
      if (RV_BUSY[w.id] && Date.now() - t0 < 120000) return setTimeout(wait, 600);
      if (!RV_TRIED[w.id + rvQuery(w)]) { RV_SWEEP.on = false; return; }   // the search failed (daily limit, network): this one is tried again next time
      done[w.id] = 1; save(); setTimeout(next, 1200);
    })();
  }
  setTimeout(next, 4000);                                                // let the app finish loading first
}
function findReviews(w, force) {
  if (!w || !w.id || !String(w.producer || '').trim() || RV_BUSY[w.id] || !navigator.onLine) return;
  var q = rvQuery(w), r = rvParse(w.reviews);
  // already searched for this wine (an empty result from the older, narrower search is tried again once)
  if (!force && r.query && r.query.toLowerCase() === q.toLowerCase() && (/v12\)/.test(r.when || '') || (/v11\)/.test(r.when || '') && !r.items.some(function (x) { return /^Wine-Searcher/.test(x.critic || ''); })) || (/v[3-9]\)/.test(r.when || '') && r.items.filter(rvGood).length >= 3 && !r.items.some(function (x) { return x.score && rvSite(x.url); })))) return;   // scores read from critics' pages are re-checked once (v8)     // searched with today's rules (older results are re-checked once)
  if (!force && RV_TRIED[w.id + q]) return; RV_TRIED[w.id + q] = 1;
  RV_BUSY[w.id] = 1; repaintReviews(w.id);
  var name = String(w.producer || '').trim().replace(/[‘’'`]/g, ''), vin = String(w.aVintage || '').trim(), qq = q.replace(/[‘’'`]/g, '');
  // the free search allows a limited number a day, so each search is made to count:
  // 1) critics' own sites and shops that print critics' scores, together; 2) the open web, only if that found little;
  // 3) other vintages, only if this vintage found nothing (shown flagged)
  var all = [], seen = {}, fails = 0, cap = false;
  function add(j) { (j && j.results || []).forEach(function (x) {
    if (!x || !x.url) return;
    if (!seen[x.url]) { seen[x.url] = x; all.push(x); return; }
    var o = seen[x.url], c = String(x.content || '').trim(); if (c && String(o.content || '').indexOf(c) < 0) o.content = String(o.content || '').trim().replace(/[^.!?]*$/, function (t) { return t.length < 40 ? '' : t; }) + ' \u00b6 ' + c;
    if (x.raw_content && !o.raw_content) o.raw_content = x.raw_content; }); }
  function one(query, o) { if (cap) return Promise.resolve(); return tavily(query, o).then(add, function (e) { fails++; if (e && e.cap) cap = true; }); }
  // critics' own sites by themselves (searched together with shops, store pages crowd the critics out), then shops quoting critics,
  // then the open web if that found little, then other vintages if this one found nothing
  var chain = one(qq + ' review', { include_domains: RV_DOMAINS, max_results: 20 })
    .then(function () { if (rvPick(w, all).length < 3) return one(qq + ' points rated', { include_domains: RV_SHOPS, max_results: 15 }); })
    .then(function () { if (rvPick(w, all).length < 3) return one(qq + ' wine review score points', { max_results: 15 }); })
    .then(function () { if (vin && !rvPick(w, all).length) return one(name + ' review', { include_domains: RV_DOMAINS, max_results: 20 }); });
  chain = chain.then(function () {                                       // a critic's page about this wine whose score wasn't in the passage the search returned:
    var miss = function () { return rvPick(w, all, true).filter(function (x) { return !x.score && rvSite(x.url) && (!vin || !x.vintage || x.vintage === vin); }); };  // ask again, worded the way review pages read
    if (!miss().length || cap) return;
    var hosts = miss().map(function (x) { return rvHost(x.url); }).filter(function (h, i, a) { return a.indexOf(h) === i; }).slice(0, 4);
    var titled = miss().map(function (x) { var r0 = all.filter(function (y) { return y.url === x.url; })[0]; return r0 && r0.title ? r0.title.replace(/\s*[|\u2013-]\s*[^|\u2013-]*$/, '').replace(/rating and review/i, '').trim() : ''; }).filter(Boolean)[0];
    var asks = [titled ? titled + ' Rating Price Winery' : '', qq + ' aromas palate rating price', qq + ' review rating'].filter(Boolean);
    return asks.reduce(function (p, qx) { return p.then(function () { if (miss().length && !cap) return one(qx, { include_domains: hosts, max_results: 10 }); }); }, Promise.resolve());
  });
  chain = chain.then(function () {                                       // fewer than three critics: Wine-Searcher's critics' average and Vivino's community rating
    if (rvPick(w, all).length >= 3 || rvAggPick(w, all).length >= 2) return;
    // Vivino's wine page covers every vintage, so search by name; ask for the page text, since the rating sits at the top of the page, not in the snippet
    return one(name + ' rating', { include_domains: ['vivino.com', 'wine-searcher.com'], max_results: 10, include_raw_content: true });
  }).then(function () {                                                  // still no Vivino rating: find the wine's Vivino page and read the page itself
    var viv = function (x) { return x.critic === 'Vivino community'; };
    if (rvPick(w, all).length >= 3 || rvAggPick(w, all).some(viv) || cap) return;
    return (rvVivinoUrl(w, all) ? Promise.resolve() : one(name + ' vivino', { include_domains: ['vivino.com'], max_results: 5, include_raw_content: true }))
      .then(function () {
        var u = rvVivinoUrl(w, all); if (!u || rvAggPick(w, all).some(viv)) return;
        return tavily('', { urls: [u] }).then(function (j) {
          var page = (j && j.results || [])[0]; if (!page || !page.raw_content) return;
          all.forEach(function (x) { if (x.url === u) x.raw_content = page.raw_content; });
        }, function (e) { if (e && e.cap) cap = true; });
      });
  });
  chain.then(function () {
    var pro = rvPick(w, all), agg = pro.length >= 3 ? [] : rvAggPick(w, all), vu = rvVivinoUrl(w, all);
    // a line for troubleshooting, kept in the Sheet's Professional Reviews cell (not shown in the app)
    var note = pro.length >= 3 ? '' : agg.some(function (x) { return x.critic === 'Vivino community'; }) ? '' : !vu ? 'no Vivino page for this wine was found' : 'Vivino page found (' + vu + ') but its rating could not be read';
    if ((cap || fails) && !pro.length && !agg.length) { var e = new Error('search busy'); e.cap = cap; throw e; }
    return api('appSetReviews', w.id, rvFormat(q, pro.concat(agg), note)).then(function (x) { if (x) setData(x.all); });
  })
    .catch(function (e) { delete RV_TRIED[w.id + q]; if (force && !RV_SWEEP.on && !(e && e.cap)) toast('Couldn\u2019t search for reviews right now'); })
    .then(function () { delete RV_BUSY[w.id]; repaintReviews(w.id); });
}
function arrive(el) { if (!el) return; el.classList.remove('arrive'); void el.offsetWidth; el.classList.add('arrive'); }   // new information fades in with a soft glow
function repaintReviews(id) {
  if (!$('cardSheet').classList.contains('show')) return;
  var w = ALL.filter(function (x) { return x.id === id; })[0], box = $('cardBody').querySelector('.revs');
  if (!w || !box || !$('cardBody').querySelector('[data-del="' + id + '"]')) return;
  var had = !!box.querySelector('.rvi'); box.outerHTML = reviewsHTML(w);
  if (!had) arrive($('cardBody').querySelector('.rv-found'));
}
function reviewsHTML(w) {
  var h = '<div class="revs"><h6>Professional reviews</h6>';
  if (!String(w.producer || '').trim()) return h + '<div class="rv-lock">Reviews appear once you fill in the producer and wine name, so they can\u2019t spoil a blind tasting.</div></div>';
  var q = rvQuery(w), s = q.replace(/[\u2018\u2019'`]/g, ''), r = rvParse(w.reviews), fresh = r.query && r.query.toLowerCase() === q.toLowerCase();
  var more = '<p class="rv-more">More reviews: <a href="https://www.wine-searcher.com/find/' + esc(encodeURIComponent(s).replace(/%20/g, '+')) + '" target="_blank" rel="noopener">Wine-Searcher</a> \u00b7 ' +
    '<a href="https://www.google.com/search?q=' + esc(encodeURIComponent(s + ' wine review')) + '" target="_blank" rel="noopener">Google</a>' +
    (RV_BUSY[w.id] || tvPaused() ? '' : ' \u00b7 <button type="button" class="lnk" data-rvagain="' + esc(w.id) + '">Search again</button>') + '</p>';
  if (fresh && r.items.filter(rvGood).length) {
    h += '<div class="rv-found">' + rvTop(r.items.filter(rvGood), 3).map(function (x) {
      var other = x.vintage && w.aVintage && x.vintage !== String(w.aVintage).trim();
      var foot = (other ? '<span class="rv-warn">' + esc(x.vintage) + ' vintage</span> \u00b7 ' : x.vintage ? esc(x.vintage) + ' \u00b7 ' : '') + (rvSite(x.url) ? '' : 'via ') + esc(rvHost(x.url)) + ' \u203a';
      if (!x.text) return '<a class="rvi slim" href="' + esc(x.url) + '" target="_blank" rel="noopener"><b>' + esc(x.critic) + '</b><small>' + foot + '</small>' + (x.score ? '<em>' + esc(x.score) + '</em>' : '') + '</a>';
      return '<a class="rvi" href="' + esc(x.url) + '" target="_blank" rel="noopener"><div class="rvi-h"><b>' + esc(x.critic) + '</b>' + (x.score ? '<em>' + esc(x.score) + '</em>' : '') + '</div>' +
        '<p>\u201c' + esc(x.text) + '\u201d</p><small>' + foot + '</small></a>';
    }).join('') + '</div>';
  } else if (RV_BUSY[w.id]) h += '<p class="rv-state"><i class="rv-spin"></i>Looking for professional reviews\u2026</p>';
  else if (tvPaused()) h += '<p class="rv-state">The free web search has reached today\u2019s limit for this network. Reviews will be looked up again after ' + tvResume() + '.</p>';
  else if (fresh) h += '<p class="rv-state">The critics haven\u2019t weighed in on this one yet.</p>';
  // fewer than three critics: Wine-Searcher's critics' average and Vivino's community rating fill in
  if (fresh && !RV_BUSY[w.id] && r.items.filter(rvGood).length < 3) {
    var ag = rvAggs(r.items);
    if (ag.length) h += '<div class="rv-agg">' + ag.map(function (x) {
      var other = x.vintage && w.aVintage && x.vintage !== String(w.aVintage).trim(), viv = x.critic === 'Vivino community';
      return '<a class="rva" href="' + esc(x.url) + '" target="_blank" rel="noopener"><b>' + (viv ? 'Vivino community' : 'Wine-Searcher critics\u2019 average') + '</b>' +
        '<em>' + esc(viv ? x.score.replace('/5', '') + ' \u2605' : x.score) + '</em>' +
        '<small>' + [esc(x.text), other ? '<span class="rv-warn">' + esc(x.vintage) + ' vintage</span>' : x.vintage ? esc(x.vintage) : 'all vintages'].filter(Boolean).join(' \u00b7 ') + ' \u203a</small></a>';
    }).join('') + '</div>';
  }
  return h + more + '</div>';
}
function reviewsPdf(w) {                                                // the PDF's review list, beside the structure and guess
  var r = rvParse(w.reviews); if (!r.items.length || !String(w.producer || '').trim() || r.query.toLowerCase() !== rvQuery(w).toLowerCase()) return [];
  var v = String(w.aVintage || '').trim();
  return rvTop(r.items.filter(rvGood), 3).map(function (x) { return { critic: x.critic, score: x.score, text: x.text, url: x.url, vintage: x.vintage, other: !!(x.vintage && v && x.vintage !== v) }; });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-rvagain]'); if (!b) return;
  var w = ALL.filter(function (x) { return x.id === b.getAttribute('data-rvagain'); })[0]; if (w) findReviews(w, true);
});

/* ====================================================================== approximate retail price
   Once a wine is revealed, the app asks Tavily's keyless web search (no account, no key) for "<wine> <vintage> price"
   and reads prices from the results itself: a Wine-Searcher average when one is shown, otherwise the middle of the
   prices on retailer pages that name this wine (and its vintage when known), standard 750 ml bottles only.
   The price and its source page are saved with the wine; a price the taster types is never replaced.
   priceSrc: "auto:<url>" found online · "none:<query>" searched, nothing found · "" typed by the taster */
var TV_Q = Promise.resolve();                                           // one keyless search at a time; a busy answer gets one retry
function tvKey() { try { return (localStorage.getItem('btn-tavily-key') || '').trim(); } catch (x) { return ''; } }
function tvPaint(msg) {
  var k = tvKey(), inp = $('tvKey'), st = $('tvState'); if (!inp) return;
  if (document.activeElement !== inp) inp.value = k ? k.slice(0, 9) + '\u2022\u2022\u2022\u2022\u2022\u2022' + k.slice(-4) : '';
  $('tvClear').hidden = !k;
  st.textContent = msg || (k ? 'Using your Tavily key on this device. No daily limit.' : 'No key on this device: using the shared free daily allowance.');
}
document.addEventListener('click', function (e) {
  if (e.target.closest('#gear')) setTimeout(function () { tvPaint(); }, 50);
  if (e.target.id === 'tvClear') { try { localStorage.removeItem('btn-tavily-key'); } catch (x) {} tvPaint(); return; }
  if (e.target.id !== 'tvSave') return;
  var k = ($('tvKey').value || '').trim();
  if (/\u2022/.test(k)) k = tvKey();
  if (!/^tvly-[A-Za-z0-9_-]{10,}$/.test(k)) { tvPaint('That doesn\u2019t look like a Tavily key. It starts with tvly- and is copied from your Tavily dashboard.'); return; }
  tvPaint('Testing your key\u2026');
  fetch('https://api.tavily.com/search', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + k }, body: JSON.stringify({ query: 'Ridge Monte Bello review', max_results: 1 }) })
    .then(function (r) {
      if (r.status === 401 || r.status === 403) { tvPaint('Tavily didn\u2019t accept that key. Copy it again from your Tavily dashboard and paste it here.'); return; }
      if (!r.ok && r.status !== 429 && r.status !== 432) { tvPaint('Couldn\u2019t reach Tavily just now (' + r.status + '). The key was not saved; try again.'); return; }
      try { localStorage.setItem('btn-tavily-key', k); localStorage.removeItem('btn-tv-pause'); } catch (x) {}
      RV_TRIED = {}; PR_TRIED = {}; $('tvKey').blur(); tvPaint(r.ok ? 'Key works. Saved on this device; prices and reviews now use it.' : 'Key saved, but your Tavily plan\u2019s allowance is used up for now.');
    })
    .catch(function () { tvPaint('Couldn\u2019t reach Tavily. Check your connection and try again.'); });
});
document.addEventListener('focusin', function (e) { if (e.target.id === 'tvKey' && /\u2022/.test(e.target.value)) e.target.value = ''; });
function tvPaused() { if (tvKey()) return 0; var t = 0; try { t = +localStorage.getItem('btn-tv-pause') || 0; } catch (x) {} return t > Date.now() ? t : 0; }
function tvResume() { var t = tvPaused(); return t ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''; }
function tavily(query, opts) {
  var ext = !!(opts && opts.urls);                                       // { urls: [...] } reads whole pages (Tavily Extract) instead of searching
  function go(o) { var body = ext ? { urls: o.urls, extract_depth: 'basic' } : { query: query, max_results: 10, search_depth: 'basic' }; if (!ext) for (var k in o) body[k] = o[k];
    var key = tvKey(), hd = { 'Content-Type': 'application/json' }; if (key) hd.Authorization = 'Bearer ' + key; else hd['X-Tavily-Access-Mode'] = 'keyless';
    return fetch('https://api.tavily.com/' + (ext ? 'extract' : 'search'), { method: 'POST', headers: hd, body: JSON.stringify(body) })
      .then(function (r) { if (r.ok) return r.json(); var e = new Error('search ' + r.status); e.status = r.status;
        if (r.status !== 429) throw e;
        return r.json().catch(function () { return {}; }).then(function (j) {                // the free search's daily allowance for this network is used up
          var err = j && j.error || {}; if (!tvKey() && (err.code === 'daily_cap_reached' || err.window === 'day')) {
            var until = Date.now() + Math.max(60, +err.retry_after_seconds || 3600) * 1000; try { localStorage.setItem('btn-tv-pause', String(until)); } catch (x) {}
            e.cap = true; } throw e; }); }); }
  var run = TV_Q.then(function () { if (tvPaused()) { var c = new Error('daily limit'); c.cap = true; throw c; } return go(opts || {}).catch(function (e) {
    if (e.cap) throw e;
    if (e.status === 400 || e.status === 422) { if (!opts || ext) throw e; var o = { max_results: Math.min((opts || {}).max_results || 10, 10) }; return go(o); }   // option not allowed without a key
    if (e.status && e.status !== 429 && e.status < 500) throw e;
    // too many searches in a minute (or a hiccup): wait and try again, twice, longer each time
    var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    return wait(e.status === 429 ? 6000 : 2500).then(function () { return go(opts || {}); }).catch(function (e2) {
      if (e2.cap || (e2.status && e2.status !== 429 && e2.status < 500)) throw e2;
      return wait(e2.status === 429 ? 20000 : 5000).then(function () { return go(opts || {}); }); }); }); });
  TV_Q = run.catch(function () {}).then(function () { return new Promise(function (ok) { setTimeout(ok, 750); }); });   // about 80 searches a minute at most
  return run;
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-pragain]'); if (!b) return;
  var w = ALL.filter(function (x) { return x.id === b.getAttribute('data-pragain'); })[0]; if (w) findPrice(w, true);
});
var PR_BUSY = {}, PR_TRIED = {}, PR_SKIP = /rocketreach|tracxn|mapquest|tavily\.com|cbinsights|linkedin|zoominfo|crunchbase|facebook|instagram|untappd|yelp|youtube|reddit|pinterest|tiktok|wikipedia/;
var PR_GRAPE = {}; WSET_LISTS.grape.concat(['blanc', 'noir', 'rouge', 'red', 'white', 'rose', 'sec', 'brut', 'grigio', 'gris']).forEach(function (g) { prNorm(g).split(' ').forEach(function (t) { if (t.length > 2) PR_GRAPE[t] = 1; }); });
var PR_STOP = { domaine: 1, dom: 1, chateau: 1, ch: 1, the: 1, and: 1, de: 1, la: 1, le: 1, les: 1, du: 1, des: 1, di: 1, del: 1, della: 1, wine: 1, wines: 1, winery: 1, estate: 1, vineyards: 1, vineyard: 1, cellars: 1, bodega: 1, bodegas: 1, weingut: 1, tenuta: 1, cantina: 1 };
function prNorm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function prQuery(w) { return [String(w.producer || '').trim(), String(w.aVintage || '').trim()].filter(Boolean).join(' '); }
function priceText(p) { p = String(p || '').trim(); return /^\d/.test(p) ? '$' + p : p; }
function priceCell(w) {                                                 // the Actual column's price: found, typed, searching, or not found
  if (w.price) { var src = /^auto:/.test(w.priceSrc || '') ? String(w.priceSrc).slice(5) : '';
    return esc(priceText(w.price)) + (src ? ' <a class="prc-src" href="' + esc(src) + '" target="_blank" rel="noopener">' + esc(rvHostP(src)) + ' \u203a</a>' : ' <span class="prc-s">your price</span>'); }
  if (PR_BUSY[w.id]) return '<span class="prc-s">Searching…</span>';
  if (tvPaused() && !/^none:/.test(w.priceSrc || '')) return '<span class="prc-s">Search limit reached; tries again after ' + tvResume() + '</span>';
  if (/^none:/.test(w.priceSrc || '')) return '<span class="prc-s">Not found</span> <button type="button" class="prc-again" data-pragain="' + esc(w.id) + '">Search again</button>';
  return '–';
}
function rvHostP(u) { return String(u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[\/?#]/)[0]; }
function prToks(w) { var all = prNorm(w.producer).split(' ').filter(function (t) { return t.length > 1 && !PR_STOP[t]; }); var t = all.filter(function (x) { return !PR_GRAPE[x]; }); return t.length ? t : all; }
function prKey(w) { return prToks(w).slice().sort(function (a, b) { return b.length - a.length; })[0] || ''; }
function prPick(w, results) {                                           // the price, read from the search results
  // the words that tell this wine apart (producer, cuvée, site); grape names alone would match the producer's other wines
  var all = prNorm(w.producer).split(' ').filter(function (t) { return t.length > 1 && !PR_STOP[t]; });
  var toks = all.filter(function (t) { return !PR_GRAPE[t]; }); if (!toks.length) toks = all;
  var vin = String(w.aVintage || '').trim(), need = toks.length >= 4 ? toks.length - 1 : toks.length;
  var cands = [];
  (results || []).forEach(function (r) {
    if (!r || PR_SKIP.test(r.url || '') || (/\/(collections|category|categories|search)\b/.test(r.url || '') && !/\/products?\//.test(r.url || ''))) return;   // list pages show other wines' prices
    // a shop or price page, not a blog post, news story or review that happens to mention a price
    var u0 = String(r.url || ''), shopish = RV_SHOPS.indexOf(rvHost(u0)) >= 0 || /\/(products?|p|shop|store|item|buy|wines?|catalog|detail)\b/i.test(u0) || /add to (cart|bag)|in stock|out of stock|buy now|sold out|ships? (to|from)|per bottle/i.test(r.content || '');
    if (!shopish || /\/(blog|news|articles?|stories|story|magazine|recipes?|events?)\b|tuesdays?|-review\b/i.test(u0)) return;
    var text = String(r.content || ''), hay = prNorm((r.title || '') + ' ' + text + ' ' + String(r.url || '').replace(/[\/+_-]/g, ' '));
    var hits = toks.filter(function (t) { return rvHasWord(hay, t); }).length;
    if (!toks.length || hits < need) return;                            // a page about a different wine
    var vinOk = !vin || hay.indexOf(vin) >= 0;
    if (/\b(1\.5\s?l|magnum|375\s?ml|half bottle|3\s?l|jeroboam|case of|6 pack|12 pack)\b/i.test(text) && !/750\s?ml/i.test(text)) return;
    var avg = text.match(/Avg(?:\.|erage)? Price[^$]{0,20}\$\s?([\d,]+(?:\.\d{2})?)/i);
    if (avg && /wine-searcher/.test(r.url)) { cands.push({ v: +avg[1].replace(/,/g, ''), url: r.url, ws: 1, vinOk: vinOk }); return; }
    // read prices from where this wine is named onward, so a shop page's other bottles aren't picked up
    var low = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), key = toks.slice().sort(function (a, b) { return b.length - a.length; })[0], at = low.indexOf(key);
    var seg = at >= 0 ? text.slice(at, at + 400) : text.slice(0, 400);
    var m, re = /\$\s?(\d{1,3}(?:,\d{3})*|\d+)(\.\d{2})?(?!\d)/g, found = [];
    while ((m = re.exec(seg))) {
      var whole = m[1].replace(/,/g, ''), v = +(whole + (m[2] || ''));
      if (!m[2] && /^\d{3,6}$/.test(whole) && /^\s*\$\s?\d+\.\d{2}/.test(seg.slice(re.lastIndex))) continue;   // "$8000 $80.00": shop pages print cents twice
      if (!m[2] && whole.length >= 4 && !/,/.test(m[1])) continue;     // "$22499" with no decimals is a mangled price
      if (v >= 5 && v <= 5000) found.push(v);
    }
    if (found.length) cands.push({ v: found[0], url: r.url, vinOk: vinOk });
  });
  if (vin && cands.some(function (c) { return c.vinOk; })) cands = cands.filter(function (c) { return c.vinOk; });
  var ws = cands.filter(function (c) { return c.ws; })[0];
  if (ws) return { price: Math.round(ws.v), url: ws.url };
  if (!cands.length) return null;
  var sorted = cands.slice().sort(function (a, b) { return a.v - b.v; }), n = sorted.length, wide = sorted[n - 1].v > 1.8 * sorted[0].v;
  var mid = sorted[Math.floor((n - 1) / (wide ? 3 : 2))];                // widely spread prices lean low: delivery apps and big formats run high
  return { price: Math.round(mid.v), url: mid.url };
}
function findPrice(w, force) {
  if (!w || !w.id || !String(w.producer || '').trim() || PR_BUSY[w.id] || !navigator.onLine) return;
  var q = prQuery(w), src = String(w.priceSrc || '');
  if (w.price && !/^(auto|none):/.test(src)) return;                     // the taster's own price
  if (!force && (/^auto:/.test(src) && w.price || src === 'none:' + q)) return;   // already found, or already searched for this wine
  if (!force && PR_TRIED[w.id + q]) return; PR_TRIED[w.id + q] = 1;
  PR_BUSY[w.id] = 1; repaintPrice(w.id);
  var qn = q.replace(/[‘’'`]/g, '');
  tavily(qn + ' price 750ml')
    .then(function (j) { var g = prPick(w, j.results); if (g) return { got: g };       // nothing? ask once more, worded the way shop pages read
      return tavily(qn + ' wine buy online 750 ml bottle').then(function (j2) { return { got: prPick(w, (j.results || []).concat(j2.results || [])) }; }, function () { return { got: null }; }); })
    .then(function (jj) {
      var got = jj.got;
      var price = got ? String(got.price) : '', src = got ? 'auto:' + got.url : 'none:' + q;
      return api('appSetPrice', w.id, price, src).then(function (x) {
        if (!x) return; setData(x.all);
        if (rec.id === w.id && !rec.price) { rec.price = price; rec.priceSrc = src; rerow('identity'); }   // the wine open in Tasting shows it too
      });
    })
    .catch(function (e) { delete PR_TRIED[w.id + q]; if (force && !(e && e.cap)) toast('Couldn\u2019t search for a price right now'); })                  // offline or the search was busy: try again another time
    .then(function () { delete PR_BUSY[w.id]; repaintPrice(w.id); });
}
function repaintPrice(id) {
  if (!$('cardSheet').classList.contains('show')) return;
  var w = ALL.filter(function (x) { return x.id === id; })[0], head = $('cardBody').querySelector('.tc-head > div');
  if (!w || !head || !$('cardBody').querySelector('[data-del="' + id + '"]')) return;
  var cell = $('cardBody').querySelector('[data-prc="' + id + '"]'); if (!cell) return;
  var was = cell.innerHTML; cell.innerHTML = priceCell(w);
  if (w.price && was.indexOf('prc-src') < 0 && was !== cell.innerHTML) arrive(cell);
}
Sync.on(function () {                                                    // keep "Synced … ago" current
  var sh = $('showing'); if (!sh || !ALL.length) return;
  var y = sh.querySelector('.sy'), t = syncAgo(); if (y) y.outerHTML = t.replace(/^ · /, '') || ''; else if (t) sh.insertAdjacentHTML('beforeend', t);
});

/* ====================================================================== the save moment and the flight summary
   Saving a revealed blind wine plays a short, calm reveal: the four answers fill in one at a time and the score settles
   in gold (a clean 4 of 4 gets a quiet glint). Once per wine. The flight summary closes a date or event. */
function celebrated(id, mark) {
  var m = {}; try { m = JSON.parse(localStorage.getItem('btn-moment') || '{}'); } catch (x) {}
  if (!mark) return !!m[id]; m[id] = Date.now(); var k = Object.keys(m); if (k.length > 400) k.sort(function (a, b) { return m[a] - m[b]; }).slice(0, 100).forEach(function (x) { delete m[x]; });
  try { localStorage.setItem('btn-moment', JSON.stringify(m)); } catch (x) {}
}
function flightOf(w) { return ALL.filter(function (x) { return x.ymd === w.ymd && (x.event || '') === (w.event || ''); }).sort(function (a, b) { return a.wineNo - b.wineNo; }); }
/* v3.49: name the event once for every wine on a date (the pencil beside the date in the Notebook) */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-evdate]'); if (!b) return; e.stopPropagation();
  var ymd = b.getAttribute('data-evdate'), day = ALL.filter(function (x) { return x.ymd === ymd; });
  var names = day.map(function (x) { return x.event || ''; }).filter(Boolean), cur = names.sort(function (a, c) { return names.filter(function (n) { return n === c; }).length - names.filter(function (n) { return n === a; }).length; })[0] || '';
  var all = ALL.map(function (x) { return x.event; }).filter(Boolean).filter(function (v, j, a) { return a.indexOf(v) === j; });
  var when = new Date(ymd + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  var o = overlay('full', '<div class="mo-card sp-card" role="dialog" aria-label="Event name"><div class="mo-k">' + esc(when) + '</div><h3>Event name</h3>' +
    '<p class="sp-sub">For all ' + day.length + ' wine' + (day.length === 1 ? '' : 's') + ' tasted on this date</p>' +
    '<input type="text" class="ev-in" id="evIn" list="evList" autocomplete="off" value="' + esc(cur) + '" placeholder="e.g. Weekly Tasting Group"><datalist id="evList">' + all.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>' +
    '<div class="mo-btns"><button type="button" class="btn" data-mo-x>Cancel</button><button type="button" class="btn pri" data-ev-save>Save</button></div></div>');
  setTimeout(function () { var i = $('evIn'); if (i) { i.focus(); i.select(); } }, 300);
  var save = function () {
    var name = $('evIn').value.trim(); o.close();
    api('appSetEvent', ymd, name).then(function (x) { if (x) setData(x.all); toast(name ? 'Event set to \u201c' + name + '\u201d for ' + day.length + ' wine' + (day.length === 1 ? '' : 's') : 'Event name removed'); });
  };
  o.addEventListener('click', function (ev) { if (ev.target.closest('[data-ev-save]')) save(); });
  o.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); save(); } });
}, true);
function overlay(cls, html) {
  var o = document.createElement('div'); o.className = 'mo ' + cls; o.innerHTML = html; document.body.appendChild(o);
  requestAnimationFrame(function () { o.classList.add('show'); });
  o.close = function () { o.classList.remove('show'); setTimeout(function () { o.remove(); }, 260); };
  o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-mo-x]')) o.close(); });
  return o;
}
function saveMoment(w, next, nextNo) {
  if (!w || w.open || w.score === '' || !w.hits || celebrated(w.id)) return false;
  celebrated(w.id, true);
  var n = +w.score, perfect = n === 4 && w.hits.every(function (h) { return h === true; }), fl = flightOf(w);
  var dots = w.hits.map(function (h, i) { return '<i class="' + (h === null ? 'x' : h === 0.5 ? 'h' : h ? 'y' : 'n') + '" style="--d:' + (i * 260 + 200) + 'ms"></i>'; }).join('');
  var labels = ['Grape', 'Country', 'Region', 'Vintage'].map(function (t) { return '<span>' + t + '</span>'; }).join('');
  var html = '<div class="mo-card' + (perfect ? ' perfect' : '') + '" role="status"><div class="mo-k">' + esc('Wine ' + w.wineNo + ' revealed') + '</div><h3>' + esc(w.producer || w.aGrape || 'Saved') + '</h3>' +
    '<div class="mo-dots">' + dots + '</div><div class="mo-lab">' + labels + '</div>' +
    '<div class="mo-score"><b>' + fmtScore(n) + '</b><small> of 4</small></div>' +
    (next ? '<p class="mo-next">Now Wine ' + esc(nextNo) + '</p>' :
      '<div class="mo-btns">' + (fl.length > 1 ? '<button type="button" class="btn" data-mo-sum="' + esc(w.id) + '">Flight summary</button>' : '') + '<button type="button" class="btn pri" data-mo-x>Done</button></div>') + '</div>';
  var o = overlay(next ? 'quick' : 'full', html);
  if (next) setTimeout(o.close, 2900);
  var b = o.querySelector('[data-mo-sum]'); if (b) b.onclick = function () { o.close(); flightSummary(fl); };
  return true;
}
function critic100(x) { var m = String(x.score || '').match(/^(\d+(?:\.5)?)\/(100|20)$/); return m ? (+m[2] === 20 ? +m[1] * 5 : +m[1]) : 0; }
function flightSummary(list) {
  if (!list || !list.length) return;
  var blind = list.filter(function (w) { return !w.open && w.score !== ''; }), hits = blind.reduce(function (t, w) { return t + (+w.score || 0); }, 0);
  var best = blind.slice().sort(function (a, b) { return (+b.score || 0) - (+a.score || 0) || a.wineNo - b.wineNo; })[0];
  var top = null; list.forEach(function (w) { rvTop(rvParse(w.reviews).items.filter(rvGood), 3).forEach(function (x) { var v = critic100(x); if (v && (!top || v > top.v)) top = { v: v, x: x, w: w }; }); });
  var when = list[0].ymd ? new Date(list[0].ymd + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '';
  var name = function (w) { return w.producer || w.aGrape || 'Wine ' + w.wineNo; };
  var html = '<div class="mo-card sum"><div class="mo-k">' + esc([when, list[0].event].filter(Boolean).join(' · ')) + '</div><h3>Flight summary</h3>' +
    '<div class="fs-stats"><div><b>' + list.length + '</b><span>Wines</span></div>' +
    (blind.length ? '<div><b>' + fmtScore(hits) + '<small>/' + (blind.length * 4) + '</small></b><span>Blind score</span></div>' : '') +
    (best ? '<div><b class="t">' + esc(name(best)) + '</b><span>Best call · ' + fmtScore(best.score) + ' of 4</span></div>' : '') +
    (top ? '<div><b class="t">' + esc(top.x.critic) + ' ' + esc(top.x.score) + '</b><span>Top critic score · ' + esc(name(top.w)) + '</span></div>' : '') + '</div>' +
    '<div class="fs-list">' + list.map(function (w) {
      return '<button type="button" class="fs-row" data-fs-open="' + esc(w.id) + '"><span class="n">' + w.wineNo + '</span><span class="w"><b>' + esc(name(w)) + '</b>' + (w.quality ? '<small>' + esc(w.quality) + '</small>' : '') + '</span>' +
        '<span class="sc">' + (w.open ? '<em>Open</em>' : w.score === '' ? '<b>–</b>' : '<b>' + fmtScore(w.score) + '<small>/4</small></b>') + dotsHTML(w) + '</span></button>'; }).join('') + '</div>' +
    '<div class="mo-btns fs-btns"><button type="button" class="btn" data-mo-x>Done</button><button type="button" class="btn" data-fs-pdf>Share PDF</button><button type="button" class="btn pri" data-fs-wl>Wine List</button></div></div>';
  var o = overlay('full', html);
  o.querySelector('[data-fs-pdf]').onclick = function () { o.close(); sharePdf(list, flightTitle(list)); };
  o.querySelector('[data-fs-wl]').onclick = function () { o.close(); wineListAsk(list); };
  o.querySelectorAll('[data-fs-open]').forEach(function (b) { b.onclick = function () { o.close();
    var w = ALL.filter(function (x) { return x.id === b.getAttribute('data-fs-open'); })[0]; if (!w) return; if (view !== 'notebook') setView('notebook'); openCard(w); }; });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-fsum]'); if (!b) return; e.stopPropagation();
  var k = b.getAttribute('data-fsum'), v = k.slice(2);
  flightSummary(ALL.filter(function (x) { return k[0] === 'd' ? x.ymd === v : k[0] === 'x' ? (x.ymd || '') + '|' + (x.event || '') === v : (x.event || '') === v; }).sort(function (a, b) { return (a.ymd || '').localeCompare(b.ymd || '') || a.wineNo - b.wineNo; }));
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var o = document.querySelector('.mo.show'); if (o) o.close(); } });
/* v3.32 backup reminder: every 10 new wines since the last backup, unless a Google Sheet already keeps them */
function bkNudge() {
  try { if (window.Sync && Sync.connected()) return; } catch (e) {}
  var n = (ALL || []).length, last = recall('btn-last-bk') || { n: 0 }, snooze = recall('btn-bk-snooze') || 0;
  if (n - (last.n || 0) < 10 || n < snooze) return;
  var since = n - (last.n || 0), when = last.t ? new Date(last.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  setTimeout(function () {
    if (document.querySelector('.mo.show')) return;                     // never on top of another message; it asks again after the next save
    var o = overlay('quick', '<div class="mo-card bk-nudge" role="status"><div class="mo-k">Backup</div><h3>Time to back up</h3><p class="mo-next">' + (when ? since + ' new wine' + (since === 1 ? '' : 's') + ' since your last backup on ' + when + '.' : 'There\u2019s no backup of your ' + n + ' wines on this device yet.') + ' Your notes and label photos live only on this device.</p>' +
      '<div class="mo-btns"><button type="button" class="btn" data-bk-later>Later</button><button type="button" class="btn pri" data-bk-now>Back Up Now</button></div></div>');
    o.querySelector('[data-bk-later]').onclick = function () { store('btn-bk-snooze', n + 5); o.close(); };
    o.querySelector('[data-bk-now]').onclick = function () { o.close(); $('bkMake').click(); };
  }, 3300);
}
/* ====================================================================== v3.53 Wine List: a one-page recap of an event's wines for the group
   Names and the revealed details, label photos, retail prices, the top two critic scores and a short appellation note from the D3
   grids. Never the taster's own notes, structure calls, guesses or scores. Nine bottles fit one letter page, in either layout. */
function wlPhoto(id) {                                                  // a mid-size copy: sharp in print, light in the file
  return Photos.get(id).then(function (p) {
    if (!p || !(p.full || p.thumb)) return null;
    return shrinkImage(p.full || p.thumb, [[640, 0.82]]).then(function (b) { return blobToDataUrl(b[0]); }, function () { return p.thumb ? blobToDataUrl(p.thumb) : null; });
  }).catch(function () { return null; });
}
function wlReviews(w) {
  var all = rvParse(w.reviews).items, vin = String(w.aVintage || '').trim();
  var crit = rvTop(all.filter(function (x) { return rvGood(x) && x.score; }), 2);
  var fmt = function (x) { var v = critic100(x), s = v ? String(v) : String(x.score).replace('/100', ''); return x.critic + ' ' + s + (x.vintage && vin && x.vintage !== vin ? ' (' + x.vintage + ')' : ''); };
  if (crit.length) return crit.map(fmt).join('  ·  ');
  var agg = all.filter(function (x) { return x.score && RV_AGG[x.critic]; }).map(function (x) {
    return x.critic === 'Vivino community' ? 'Vivino ' + String(x.score).replace('/5', '') + ' / 5' : 'Critics’ average ' + String(x.score).replace('/100', '') + (/(\d[\d,]*) critic/.test(x.text || '') ? ' (' + x.text.match(/(\d[\d,]*) critic/)[1] + (x.text.match(/(\d[\d,]*) critic/)[1] === '1' ? ' review)' : ' reviews)') : ''); });
  return agg.slice(0, 2).join('  ·  ');
}
function wlBlurb(w) {
  var a = window.D3G && w.aRegion ? d3Find(w.aRegion, w.aCountry) : null; if (!a) return '';
  var first = function (t, n) { return String(t || '').split(/;\s*/).slice(0, n).join('; ').replace(/\.$/, ''); };
  var cl = first(a.climate, 1), fact = first(a.facts, 2);
  return [a.name + (a.region && a.region !== a.name ? ' (' + a.region + ')' : '') + ': ' + cl, fact].filter(Boolean).join('. ') + '.';
}
/* the grape's classic home: the appellations or regions the wine world treats as the benchmark for it ("Burgundy, the home of Pinot Noir").
   Matched on the D3 grid's appellation, region or sub-region; [grapes, places, label]. */
var WL_HOME = [
  [['pinot noir'], ['Côte de Nuits', 'Côte de Beaune', 'Côte Chalonnaise', 'Bourgogne'], 'Burgundy'],
  [['chardonnay'], ['Burgundy'], 'Burgundy'],
  [['cabernet sauvignon'], ['Médoc', 'Haut-Médoc', 'Pauillac', 'Margaux', 'Saint-Julien', 'Saint-Estèphe', 'Pessac-Léognan', 'Graves', 'Listrac-Médoc', 'Moulis'], 'Bordeaux'],
  [['cabernet sauvignon'], ['Napa Valley'], 'Napa Valley'],
  [['merlot'], ['Right Bank'], 'Bordeaux'],
  [['cabernet franc'], ['Chinon', 'Bourgueil', 'Saint-Nicolas-de-Bourgueil', 'Saumur-Champigny'], 'the Loire'],
  [['syrah', 'shiraz'], ['Northern Rhône'], 'the Northern Rhône'],
  [['shiraz', 'syrah'], ['Barossa'], 'the Barossa'],
  [['grenache', 'garnacha'], ['Châteauneuf-du-Pape', 'Gigondas', 'Vacqueyras'], 'the Southern Rhône'],
  [['mourvedre', 'monastrell'], ['Bandol'], 'Bandol'], [['monastrell', 'mourvedre'], ['Jumilla'], 'Jumilla'],
  [['viognier'], ['Condrieu', 'Château-Grillet'], 'Condrieu'],
  [['sauvignon blanc'], ['Central Vineyards'], 'the Loire'], [['sauvignon blanc'], ['Marlborough'], 'Marlborough'],
  [['chenin blanc'], ['Vouvray', 'Montlouis-sur-Loire', 'Savennières', 'Coteaux du Layon', 'Quarts de Chaume', 'Bonnezeaux', 'Anjou'], 'the Loire'],
  [['melon'], ['Pays Nantais'], 'Muscadet'],
  [['riesling'], ['Mosel', 'Rheingau', 'Nahe'], 'Germany'], [['riesling'], ['Wachau'], 'the Wachau'], [['riesling'], ['Alsace'], 'Alsace'],
  [['riesling'], ['Clare Valley', 'Eden Valley'], 'South Australia'],
  [['gewurztraminer', 'pinot gris', 'pinot grigio'], ['Alsace'], 'Alsace'],
  [['gamay'], ['Beaujolais'], 'Beaujolais'],
  [['nebbiolo'], ['Barolo', 'Barbaresco'], 'Piedmont'],
  [['sangiovese'], ['Chianti Classico', 'Brunello di Montalcino', 'Vino Nobile di Montepulciano', 'Chianti'], 'Tuscany'],
  [['tempranillo'], ['Rioja', 'Ribera del Duero'], 'Spain'],
  [['albarino', 'alvarinho'], ['Rías Baixas'], 'Rías Baixas'], [['godello'], ['Valdeorras'], 'Valdeorras'], [['mencia'], ['Bierzo'], 'Bierzo'], [['verdejo'], ['Rueda'], 'Rueda'],
  [['assyrtiko'], ['Santorini'], 'Santorini'], [['xinomavro'], ['Naoussa'], 'Naoussa'], [['agiorgitiko'], ['Nemea'], 'Nemea'],
  [['gruner veltliner'], ['Danube regions'], 'Austria'], [['blaufrankisch'], ['Burgenland'], 'Burgenland'], [['furmint'], ['Tokaj', 'Tokaji'], 'Tokaj'],
  [['malbec'], ['Mendoza'], 'Mendoza'], [['malbec', 'cot'], ['Cahors'], 'Cahors'], [['torrontes'], ['Salta and Calchaquí Valleys'], 'Salta'],
  [['touriga nacional'], ['Douro', 'Dão'], 'Portugal'], [['zinfandel', 'primitivo'], ['Dry Creek Valley', 'Lodi'], 'California'],
  [['semillon'], ['Sauternes', 'Barsac'], 'Sauternes'], [['semillon'], ['Hunter Valley'], 'the Hunter Valley'],
  [['barbera'], ['Barbera d’Asti', 'Barbera d’Alba', "Barbera d'Asti", "Barbera d'Alba"], 'Piedmont'],
  [['corvina'], ['Valpolicella', 'Amarone della Valpolicella'], 'the Veneto'], [['garganega'], ['Soave'], 'Soave'], [['glera'], ['Prosecco'], 'Prosecco'],
  [['aglianico'], ['Taurasi', 'Aglianico del Vulture'], 'southern Italy'], [['tannat'], ['Madiran'], 'Madiran']
];
function wlHome(w) {
  var a = window.D3G && w.aRegion ? d3Find(w.aRegion, w.aCountry) : null;
  var here = (a ? [a.name, a.region, a.sub, a.area].concat(a.alts || []) : []).concat(String(w.aRegion || '').split(/\s*,\s*/)).map(regionKey).filter(Boolean);
  var gk = String(w.aGrape || '').split(/\s*[,+\/&]\s*|\s+and\s+/).map(function (g) { return answerKey(g); }).filter(Boolean);
  for (var i = 0; i < gk.length; i++) for (var j = 0; j < WL_HOME.length; j++) {
    var H = WL_HOME[j]; if (!H[0].some(function (g) { return gk[i] === g || gk[i].indexOf(g + ' ') === 0 || gk[i].indexOf(' ' + g) >= 0; })) continue;
    if (H[1].some(function (pl) { var k = regionKey(pl); return here.some(function (h) { return h === k || h.indexOf(k + ' ') === 0; }); }))
      return 'Classic home of ' + String(w.aGrape).split(/\s*[,+\/&]\s*|\s+and\s+/)[i].replace(/\s+blend$/i, '').trim();
  }
  var ri = guideRowOf(w.aRegion, w.aCountry), gh = ri >= 0 ? guideHomes(ri) : [];   // v4.41 then the Wine Guide's own word on where each grape is classic
  var mine = gh.filter(function (n) { return gk.some(function (k) { var g = window.atGrape && atGrape(k); return g && g.n === n; }); });
  return mine.length ? 'Classic home of ' + mine[0] : '';
}
/* a grape is classic here when it leads this appellation's grapes and its guide profile names this place (or its region) among its homes */
function guideHomes(ri) {
  if (!window.d3Grapes || !window.atGrape) return [];
  var G = d3Grapes(), keys = (G.row[ri] || []).slice(0, 1), r = D3G.rows[ri], nw = /USA|Australia|New Zealand|South Africa|Chile|Argentina|Canada|China/.test(D3G.countries[r[0]]), nk = function (t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var here = [r[4], nw ? '' : r[1], r[2], r[3]].concat(r[5] || []).map(nk).filter(function (x) { return x && x.length > 3; }), out = [];
  keys.forEach(function (k) { var g = atGrape(k); if (!g) return; var t = nk([g.where, g.site, g.origin].join(' ')); if (here.some(function (h) { return t.indexOf(h) >= 0; }) && out.indexOf(g.n) < 0) out.push(g.n); });
  return out;
}
/* v4.06 the only part of the taster's note on the Wine List: the aromas, as the note writes them */
function wlAromas(w) {
  var raw = String(w.aromas || '').replace(/\s*[.;]\s*/g, ', ').replace(/,\s*,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '');
  if (!raw) return '';
  try {                                                               // the note's descriptors in Lexicon order (primary, secondary, tertiary), then the taster's own words
    var d = descParts(raw, 'aromas'), all = [].concat(d.words.p, d.words.s, d.words.t, d.own).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    return all.length ? 'Aromas of ' + andList(all) + '.' : '';
  } catch (e) { return 'Aromas of ' + raw.toLowerCase() + '.'; }
}
function wlData(list) {
  return list.map(function (w) {
    var p = window.priceOf ? priceOf(w) : null;
    return { w: w, n: w.wineNo, name: String(w.producer || '').trim() || [w.aGrape, w.aRegion].filter(Boolean).join(', ') || 'Wine ' + w.wineNo,
      detail: [w.aGrape, w.aRegion, w.aCountry].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' · '),
      grape: String(w.aGrape || '').trim(), vintage: String(w.aVintage || '').trim(), price: p, reviews: wlReviews(w), blurb: wlBlurb(w), home: wlHome(w), aromas: wlAromas(w) };
  });
}
/* the Wine List button in a date's or event's Summary: straight to the PDF (v3.57: no "Shared by" step) */
function wineListAsk(list) {
  toast('Making the Wine List\u2026');
  wineListPdf(list, 'grid').then(function (blob) {
    var many = list.map(function (w) { return w.ymd; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length > 1;
    var t = 'Wine List \u2013 ' + (many ? 'Selected Wines' : flightTitle(list));
    readyToShare(blob, fileSafe(t) + '.pdf', t, 'Your Wine List of ' + list.length + ' wine' + (list.length === 1 ? '' : 's') + ' is ready. Tap Share to send it by Messages or Mail, print it, or save it to Files.');
  }).catch(function (err) { toast(err.message || 'Could not make the Wine List'); });
}
function wineListPdf(list, layout, from) {
  if (!list.length) return Promise.reject(new Error('No wines to list.'));
  list = list.slice().sort(function (a, b) { return (a.ymd || '').localeCompare(b.ymd || '') || a.wineNo - b.wineNo; });
  var imgs = {}, rows = wlData(list), days = list.map(function (w) { return w.ymd || ''; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
  if (days.length > 1) rows.forEach(function (r, i) { r.n = i + 1; });   // v3.58: wines from several dates are numbered in order on the list
  return Promise.all([loadLib('lib/jspdf.min.js'), pdfFonts()]).then(function (r) {
    return Promise.all(list.filter(function (w) { return PHOTO_IDS[w.id]; }).map(function (w) { return wlPhoto(w.id).then(function (u) { if (u) imgs[w.id] = u; }); })).then(function () { return r[1]; });
  }).then(function (fonts) {
    var D = new jspdf.jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter', compress: true });
    fonts.forEach(function (f) { D.addFileToVFS(f.file, f.data); D.addFont(f.file, f.fam, f.st); });
    var PW = 612, PH = 792, M = 36, CW = PW - 2 * M;
    var font = function (f, st, sz, c) { D.setFont(f, st); D.setFontSize(sz); D.setTextColor(c || PC.ink); };
    var T = pdfText;
    var lines = function (t, w, max) { var ls = D.splitTextToSize(T(t), w); if (ls.length > max) { ls = ls.slice(0, max); var l = ls[max - 1]; while (l.length > 3 && D.getTextWidth(l + '…') > w) l = l.slice(0, -1); ls[max - 1] = l.replace(/[\s,;:]+$/, '') + '…'; } return ls; };
    var fit = function (t, w) { t = T(t); if (D.getTextWidth(t) <= w) return t; while (t.length > 3 && D.getTextWidth(t + '…') > w) t = t.slice(0, -1); return t.replace(/[\s,]+$/, '') + '…'; };
    var rich = function (r, x, y, width, max, sz, lh) {                  // v3.55: the grape in bold, then region, country and vintage
      var lead = r.grape && r.detail.indexOf(r.grape) === 0, sep = ' \u00b7 ';
      var rest = [lead ? r.detail.slice(r.grape.length).replace(/^\s*\u00b7\s*/, '') : r.detail, r.vintage].filter(Boolean).join(sep);
      var words = []; if (lead) T(r.grape).split(' ').filter(Boolean).forEach(function (t) { words.push([t, 1]); });
      if (words.length && rest) words[words.length - 1][0] += ' \u00b7';
      T(rest).split(' ').filter(Boolean).forEach(function (t) { words.push([t, 0]); });
      var wd = function (t, b) { font('Archivo', b ? 'bold' : 'normal', sz, b ? PC.ink : PC.ink2); return D.getTextWidth(t); };
      var ln = [[]], cx = 0, sp = wd(' ', 0);
      words.forEach(function (wo) { var ww = wd(wo[0], wo[1]); if (cx && cx + sp + ww > width) { ln.push([]); cx = 0; } ln[ln.length - 1].push(wo); cx += (cx ? sp : 0) + ww; });
      if (ln.length > max) { ln = ln.slice(0, max); var last = ln[max - 1], lw = last[last.length - 1]; last[last.length - 1] = [lw[0].replace(/[\s\u00b7,]+$/, '') + '\u2026', lw[1]]; }
      ln.forEach(function (L, j) { var xx = x; L.forEach(function (wo, k) { var t = wo[0] + (k < L.length - 1 ? ' ' : ''); font('Archivo', wo[1] ? 'bold' : 'normal', sz, wo[1] ? PC.ink : PC.ink2); D.text(t, xx, y + j * lh); xx += D.getTextWidth(t); }); });
      return y + (ln.length - 1) * lh + lh;
    };
    var photo = function (w, x, y, bw, bh) {
      var u = imgs[w.id];
      D.setFillColor('#F4EEE6'); D.roundedRect(x, y, bw, bh, 3, 3, 'F');
      if (!u) { font('Archivo', 'normal', 6.4, PC.faint); D.text('No label photo', x + bw / 2, y + bh / 2 + 2, { align: 'center' }); return; }
      var pr = D.getImageProperties(u), s = Math.min(bw / pr.width, bh / pr.height), iw = pr.width * s, ih = pr.height * s;
      D.addImage(u, 'JPEG', x + (bw - iw) / 2, y + (bh - ih) / 2, iw, ih, undefined, 'MEDIUM');
    };
    var badge = function (n, x, y) { D.setFillColor(PC.sig); D.circle(x, y, 7.5, 'F'); font('Archivo', 'bold', 7.6, '#FFFFFF'); D.text(String(n), x, y + 2.6, { align: 'center' }); };
    var first = list[0], ev = list.map(function (w) { return w.event; }).filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var dd = function (d, o) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', o); }, ds = days.filter(Boolean);
    var when = ds.length === 1 ? dd(ds[0], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : ds.length ? (ds[0].slice(0, 4) === ds[ds.length - 1].slice(0, 4) ? dd(ds[0], { month: 'short', day: 'numeric' }) : dd(ds[0], { month: 'short', day: 'numeric', year: 'numeric' })) + ' \u2013 ' + dd(ds[ds.length - 1], { month: 'short', day: 'numeric', year: 'numeric' }) : '';
    var prices = rows.map(function (r) { return r.price; }).filter(function (p) { return p !== null; });
    var money = function (n) { return '$' + Math.round(n); };
    var perPage = 9, pages = Math.ceil(rows.length / perPage);
    for (var pg = 0; pg < pages; pg++) {
      if (pg) D.addPage('letter', 'portrait');
      // header band
      D.setFillColor(PC.sig); D.rect(0, 0, PW, 74, 'F'); D.setFillColor(PC.gold); D.rect(0, 74, PW, 1.6, 'F');
      font('Archivo', 'bold', 7.4, '#E9C98F'); D.text('THE WINE LIST', M, 26, { charSpace: 1.6 });
      font('Playfair', 'bold', 22, '#FFFFFF'); D.text(fit(ev.length === 1 && list.every(function (w) { return w.event === ev[0]; }) ? ev[0] : days.length > 1 ? 'Selected Wines' : 'Tasting', CW - 150), M, 52);
      font('Archivo', 'normal', 8.6, '#F3E6EA'); D.text(T(when), PW - M, 40, { align: 'right' });
      D.text(rows.length + ' wine' + (rows.length === 1 ? '' : 's') + (pages > 1 ? '  ·  page ' + (pg + 1) + ' of ' + pages : ''), PW - M, 54, { align: 'right' });
      var R = rows.slice(pg * perPage, pg * perPage + perPage), top = 92, bottom = PH - 44;
      if (layout === 'rows') {
        var rh = (bottom - top) / 9, pw = 46, ph = rh - 12, c2 = M + pw + 14, c3 = M + CW * 0.6, w2 = c3 - c2 - 14, w3 = PW - M - c3;
        R.forEach(function (r, i) {
          var y = top + i * rh;
          if (i) { D.setDrawColor(PC.line); D.setLineWidth(.5); D.line(M, y, PW - M, y); }
          photo(r.w, M, y + 6, pw, ph); badge(r.n, M + 2, y + 8);
          var yy = y + 17;
          font('Playfair', 'bold', 10.4); D.text(fit(r.name, w2 - 44), c2, yy);
          if (r.price !== null) { font('Archivo', 'bold', 9, PC.sig); D.text(money(r.price), c3 - 14, yy, { align: 'right' }); }
          yy += 11; rich(r, c2, yy, w2, 1, 7.6, 9);
          if (r.aromas) { yy += 10; font('Archivo', 'normal', 7, PC.ink); D.text(fit(r.aromas, w2), c2, yy); }
          if (r.reviews) { yy += 11; font('Archivo', 'bold', 7.2, PC.gold); D.text(fit(r.reviews, w2), c2, yy); }
          var hy = y + 13; if (r.home) { font('Archivo', 'bold', 6.8, PC.sig); D.text(fit(r.home, w3), c3, hy); hy += 8.6; }
          if (r.blurb) { font('Archivo', 'normal', 6.7, PC.ink2); var bl = lines(r.blurb, w3, r.home ? 4 : 5); bl.forEach(function (l, j) { D.text(l, c3, hy + j * 8.4); }); }
        });
        D.setDrawColor(PC.line); D.setLineWidth(.5); D.line(c3 - 7, top + 4, c3 - 7, top + R.length * rh - 4);
      } else {
        var gap = 10, cw = (CW - 2 * gap) / 3, ch = (bottom - top - 2 * gap) / 3, phh = 70;   // v4.06: a little shorter to make room for the aromas
        R.forEach(function (r, i) {
          var x = M + (i % 3) * (cw + gap), y = top + Math.floor(i / 3) * (ch + gap), ix = x + 9, iw = cw - 18;
          D.setDrawColor(PC.line); D.setLineWidth(.6); D.setFillColor('#FFFFFF'); D.roundedRect(x, y, cw, ch, 5, 5, 'FD');
          photo(r.w, x + 9, y + 9, iw, phh); badge(r.n, x + 17, y + 17);
          var yy = y + phh + 23;
          font('Playfair', 'bold', 10); var nl = lines(r.name, iw, 2); nl.forEach(function (l, j) { D.text(l, ix, yy + j * 11.4); }); yy += nl.length * 11.4 - 1;
          yy = rich(r, ix, yy, iw, 2, 7.6, 9.2) + 2;
          if (r.aromas) { font('Archivo', 'normal', 7.2, PC.ink); var al = lines(r.aromas, iw, 3); al.forEach(function (l, j) { D.text(l, ix, yy + j * 8.8); }); yy += al.length * 8.8 + 3; }
          var pl = r.price !== null ? 'Avg. retail ' + money(r.price) : '';
          if (pl || r.reviews) { font('Archivo', 'bold', 7.3, PC.gold); var rl = lines([pl, r.reviews].filter(Boolean).join('  \u00b7  '), iw, 3); rl.forEach(function (l, j) {
              if (j === 0 && pl) { font('Archivo', 'bold', 7.3, PC.sig); D.text(pl, ix, yy); if (l.length > pl.length) { var pw0 = D.getTextWidth(pl); font('Archivo', 'bold', 7.3, PC.gold); D.text(l.slice(pl.length), ix + pw0, yy); } }
              else { font('Archivo', 'bold', 7.3, PC.gold); D.text(l, ix, yy + j * 9); } }); yy += rl.length * 9 + 2; }
          if (r.blurb || r.home) { D.setDrawColor(PC.line); D.line(ix, yy - 4, ix + iw, yy - 4); var by = yy + 5, room = Math.max(1, Math.floor((y + ch - 8 - yy) / 8.6));
            if (r.home) { font('Archivo', 'bold', 7.2, PC.sig); D.text(fit(r.home, iw), ix, by); by += 8.8; room--; }   // the classic-home flag leads the appellation note
            if (r.blurb && room > 0) { font('Archivo', 'normal', 7, PC.ink2); lines(r.blurb, iw, Math.min(room, 6)).forEach(function (l, j) { D.text(l, ix, by + j * 8.6); }); } }
        });
      }
      // footer
      D.setDrawColor(PC.gold); D.setLineWidth(.6); D.line(M, PH - 32, PW - M, PH - 32);
      font('Archivo', 'normal', 7.2, PC.ink2);
      var fl = [prices.length ? 'Bottles ' + (prices.length > 1 ? money(Math.min.apply(null, prices)) + '–' + money(Math.max.apply(null, prices)) + '  ·  average ' + money(prices.reduce(function (a, b) { return a + b; }, 0) / prices.length) : money(prices[0])) : '', from ? 'Shared by ' + from : ''].filter(Boolean).join('   \u00b7   ');
      D.text(T(fl), M, PH - 20);
      font('Archivo', 'normal', 6.2, PC.muted); D.text('Retail prices and critic scores are approximate, from web searches. Appellation notes from the WSET Diploma D3 grids.', PW - M, PH - 20, { align: 'right' });
    }
    return D.output('blob');
  });
}
/*build*/(window.__V = window.__V || {})['app2'] = 'v7.2';
/* v4.41 Wine Guide links from Tasting, Notebook and Dashboard; the guide's Back button returns to where you came from */
function guideRowOf(region, country) { if (!window.D3G || !String(region || '').trim() || !window.d3Hits) return -1; var hits = d3Hits(region); if (!hits.length) return -1; var ck = answerKey(country || ''); if (!ck) return hits[0]; var m = hits.filter(function (i) { return answerKey(D3G.countries[D3G.rows[i][0]]) === ck; }); return m.length ? m[0] : hits[0]; }
function guideBtn(p, html, cls) { return '<button type="button" class="gl' + (cls ? ' ' + cls : '') + '" data-guide=\'' + esc(JSON.stringify(p)) + '\'>' + html + '</button>'; }
function guideApp(region, country, label) { var ri = guideRowOf(region, country); return ri < 0 ? esc(label || region) : guideBtn({ t: 'app', i: ri }, esc(label || region)); }
function guideGrapes(raw) {                                            // each grape in an answer, linked when the guide has a profile
  if (!window.atGrape) return esc(raw);
  return String(raw || '').split(/(\s*(?:,|\/|&|\+|;|\band\b)\s*)/i).map(function (part, i) {
    if (i % 2) return esc(part); var g = part.trim() && atGrape(part.trim()); return g ? guideBtn({ t: 'grape', k: g.k }, esc(part)) : esc(part); }).join('');
}
function guideOpen(p) {
  if (!window.AT || !window.atGo) return;
  var from = window.view || document.body.getAttribute('data-view') || 'notebook';
  if (window.atLoad && !AT.stack.length) atLoad();
  var cs = $('cardSheet'), card = null, cy = 0;
  if (cs && cs.classList.contains('show')) { var cid = cs.querySelector('[data-fav]'); card = cid ? cid.getAttribute('data-fav') : null; cy = cs.querySelector('.panel').scrollTop; sheet('cardSheet', false); }
  AT.stack.push({ t: 'home' });
  AT.ret = { view: from, card: card, cy: cy, y: window.scrollY, depth: AT.stack.length + 1, label: { taste: 'Tasting', notebook: 'Notebook', dash: 'Dashboard' }[from] || 'where you were' };
  AT.stack.push(p); if (window.atSave) atSave();
  setView('atlas');
}
function guideReturn() {
  var r = AT.ret; AT.ret = null; if (!r) return; AT.stack.pop(); if (window.atSave) atSave();
  setView(r.view); setTimeout(function () { window.scrollTo(0, r.y || 0); if (r.card) { var w = ALL.filter(function (x) { return x.id === r.card; })[0]; if (w) { openCard(w); setTimeout(function () { $('cardSheet').querySelector('.panel').scrollTop = r.cy || 0; }, 30); } } }, 60);
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-guide]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  try { guideOpen(JSON.parse(b.getAttribute('data-guide'))); } catch (x) {}
}, true);
