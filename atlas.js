/* Tasting Notes 4.0 — the Wine Guide (code name: Atlas): a quick research resource for the places, grapes and winemaking of the WSET Diploma.
   Places come from Steve's D3 grids (901 appellations); grape profiles and winemaking topics from atlasdata.js.
   One page at a time with a back arrow, like Settings on iPhone; the page you were on is remembered. */
"use strict";
var AT = { stack: [], ix: null, gmap: null };
var AT_KEY = 'btn-atlas';
var AT_COLS = { r: 'Red', w: 'White' };

/* ---------------------------------------------------------------- data helpers */
function atRows() { return window.D3G ? D3G.rows : []; }
function atCountry(r) { return D3G.countries[r[0]]; }
function atNorm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function atGrapes() {                                                   // profile by every key and name it answers to
  if (AT.gmap) return AT.gmap; AT.gmap = {};
  (window.ATLAS_GRAPES || []).forEach(function (g) { [g.k, atNorm(g.n)].forEach(function (k) { if (k && !AT.gmap[k]) AT.gmap[k] = g; }); });   // v4.22 a grape's own name beats another's synonym (Auxerrois)
  (window.ATLAS_GRAPES || []).forEach(function (g) {
    var keys = [g.k, atNorm(g.n)];
    if (window.gKeyOf) keys.push(gKeyOf(g.n), gKeyOf(g.k));
    String(g.syn || '').split(/[,;()]/).forEach(function (s) { s = s.replace(/\b(Italy|Germany|Austria|Spain|Portugal|France|Hungary|USA|Australia|Chile|Argentina|Sardinia|Catalonia|Corsica|Croatia|Slovenia|Greece|Madeira|historic|formerly called|the main and best variety|and others|a family|family)\b/gi, '').trim(); if (s.length >= 3 && s.length < 30) keys.push(atNorm(s)); });
    keys.forEach(function (k) { if (k && !AT.gmap[k]) AT.gmap[k] = g; });
    AT.gname = AT.gname || {}; AT.gname[g.n] = g;
    g.dk = window.gKeyOf ? gKeyOf(g.n) : g.k;                         // the key the D3 grids use
  });
  Object.keys(window.ATLAS_GALIAS || {}).forEach(function (a) { var g = AT.gname[ATLAS_GALIAS[a]]; if (g) AT.gmap[a] = g; });   // v4.22 D3 spellings
  return AT.gmap;
}
/* v4.22 every name a profile answers to, for reading grape names in the D3 grids: spelling → the key the grids use */
function atD3Spell() {
  var m = atGrapes(), out = {}, stop = { toro: 1, gris: 1, gros: 1, franc: 1, blanc: 1, noir: 1, nero: 1, rosso: 1, bianco: 1, tinta: 1, tinto: 1, family: 1, white: 1, black: 1 };
  Object.keys(m).forEach(function (k) { var n = window.gNorm ? gNorm(k) : k; if (n.length < 3 || stop[n] || /\b(a family|not |genetically|formerly|historic|former name|probably)\b/.test(n)) return; if (!out[n]) out[n] = m[k].dk || m[k].k; });
  return out;
}
function atGrape(k) { var m = atGrapes(); return m[k] || m[atNorm(k)] || (window.gKeyOf ? m[gKeyOf(k)] : null) || null; }
function atD3(g) {
  var G = window.d3Grapes ? d3Grapes() : { by: {} }, hit = G.by[g.dk] || G.by[g.k];
  if (hit) return hit;
  if (g._d3 !== undefined) return g._d3;                               // grapes the D3 grape index doesn't know: find them in the grids' grape notes by name
  var names = [g.n].concat(String(g.syn || '').split(/[,;()]/).map(function (x) { return x.trim(); }).filter(function (x) { return /^[A-ZÀ-Ý]/.test(x) && x.length >= 4 && x.length < 26 && !/\b(Italy|Spain|France|Portugal|Germany|Austria|Greece|Hungary|USA|historic|family|formerly)\b/i.test(x); }));
  var pats = names.map(function (x) { return new RegExp('(^|[^a-z])' + atNorm(x).replace(/ /g, '[^a-z]+') + '($|[^a-z])'); });
  var o = { n: 0, lead: [], any: [] };
  atRows().forEach(function (r, i) { var t = atNorm(r[9]); var at = -1; pats.forEach(function (re) { var m = t.match(re); if (m && (at < 0 || m.index < at)) at = m.index; }); if (at < 0) return; o.n++; o.any.push(i); if (at <= 1) o.lead.push(i); });
  return (g._d3 = o.n ? o : null);
}
function atLevel(v) { return v === null || v === undefined ? null : v; }
function atRowGrapes(ri) {
  var G = window.d3Grapes ? d3Grapes() : { row: [] }, keys = (G.row[ri] || []).slice();
  (window.ATLAS_GRAPES || []).forEach(function (g) { if (G.by && (G.by[g.dk] || G.by[g.k])) return; var d = atD3(g); if (d && d.any.indexOf(ri) >= 0 && keys.indexOf(g.k) < 0) keys.push(g.k); });
  return keys;
}
function atHome(ri) {                                                    // "Classic home of Pinot Noir" for an appellation, from the Wine List's pairings, then the guide's own profiles (v4.41)
  var extra = window.guideHomes ? guideHomes(ri) : [], base = atHome0(ri);
  extra.forEach(function (n) { if (base.indexOf(n) < 0) base.push(n); }); return base;
}
function atHome0(ri) {
  if (!window.WL_HOME) return [];
  var r = D3G.rows[ri], here = [r[4], r[1], r[2], r[3]].concat(r[5] || []).map(regionKey).filter(Boolean), out = [];
  atRowGrapes(ri).forEach(function (k) {
    WL_HOME.forEach(function (H) {
      if (!H[0].some(function (g) { return k === g || (window.gKeyOf && gKeyOf(g) === k); })) return;
      if (H[1].some(function (pl) { var kk = regionKey(pl); return here.some(function (h) { return h === kk || h.indexOf(kk + ' ') === 0; }); })) { var g = atGrape(k); var nm = g ? g.n : (window.gName ? gName(k) : k); if (out.indexOf(nm) < 0) out.push(nm); }
    });
  });
  return out;
}
function atMyWinesAt(ri) { return (window.ALL || []).filter(function (w) { return w.aRegion && window.d3RowOf && d3RowOf(w) === ri; }); }
function atMyWinesOf(g) {
  var mine = [], blind = 0, named = 0, miss = {};
  (window.ALL || []).forEach(function (w) {
    if (!w.aGrape || !window.wGrapeKeys) return;
    if (wGrapeKeys(w.aGrape).indexOf(g.dk) < 0) return;
    mine.push(w);
    if (!w.open && String(w.gGrape || '').trim()) { blind++; var gk = wGrapeKeys(w.gGrape); if (gk.indexOf(g.dk) >= 0) named++; else gk.forEach(function (x) { miss[x] = (miss[x] || 0) + 1; }); }
  });
  var top = Object.keys(miss).sort(function (a, b) { return miss[b] - miss[a]; })[0];
  return { wines: mine, blind: blind, named: named, miss: top ? (window.gName ? gName(top) : top) : '' };
}

/* ---------------------------------------------------------------- search index */
function atIndex() {
  if (AT.ix) return AT.ix; var ix = [];
  atRows().forEach(function (r, i) {
    ix.push({ t: 'app', id: i, label: r[4], sub: [r[2] || r[1], atCountry(r)].filter(Boolean).join(' · '), keys: atNorm([r[4]].concat(r[5] || []).join(' ')), extra: atNorm(r[12] || '') });
  });
  var regions = {}; atRows().forEach(function (r) { var k = atCountry(r) + '|' + r[1]; if (!regions[k]) { regions[k] = 1; ix.push({ t: 'region', id: k, label: r[1], sub: atCountry(r) + ' · region', keys: atNorm(r[1]), extra: '' }); } });
  D3G.countries.forEach(function (c) { ix.push({ t: 'country', id: c, label: c, sub: 'Country', keys: atNorm(c), extra: '' }); });
  (window.ATLAS_GRAPES || []).forEach(function (g) { ix.push({ t: 'grape', id: g.k, label: g.n, sub: AT_COLS[g.c] + ' grape' + (g.syn ? ' · ' + g.syn.split(/[,;]/)[0].replace(/\s*\(.*$/, '') : ''), keys: atNorm(g.n + ' ' + g.syn), extra: '' }); });
  (window.GBL || []).forEach(function (b) { ix.push({ t: 'blend', id: b.k, label: b.n, sub: 'Great blend · ' + b.wine, keys: atNorm(b.n + ' blend ' + b.syn + (b.k === 'srhone' ? ' gsm' : '')), extra: atNorm(b.roles.map(function (r) { return r[0]; }).join(' ')) }); });
  ix.push({ t: 'food', id: 'food', label: 'Food and Wine', sub: 'Classic pairings and how they work', keys: 'food and wine pairing pairings', extra: atNorm((window.GFW || []).map(function (f) { return f[1] + ' ' + f[3]; }).join(' ')) });
  (window.ATLAS_MAKING || []).forEach(function (m) { ix.push({ t: 'topic', id: m.id, label: m.t, sub: 'Winemaking · ' + m.g, keys: atNorm(m.t + ' ' + m.terms), extra: atNorm(m.sum) }); });
  return (AT.ix = ix);
}
function atSearch(q) {
  var toks = atNorm(q).split(' ').filter(Boolean); if (!toks.length) return [];
  var rank = { country: 0, region: 1, grape: 2, blend: 2, app: 3, topic: 4, food: 5 };
  return atIndex().map(function (e) {
    var words = (' ' + e.keys + ' '), all = words + e.extra + ' ', s = 0;
    for (var i = 0; i < toks.length; i++) { var t = toks[i];
      if (words.indexOf(' ' + t + ' ') >= 0) s += 3; else if (words.indexOf(' ' + t) >= 0) s += 2; else if (all.indexOf(' ' + t) >= 0) s += 1; else return null; }
    if (e.keys === toks.join(' ')) s += 5;
    return { e: e, s: s };
  }).filter(Boolean).sort(function (a, b) { return b.s - a.s || rank[a.e.t] - rank[b.e.t] || a.e.label.localeCompare(b.e.label); }).slice(0, 40).map(function (x) { return x.e; });
}

/* ---------------------------------------------------------------- navigation */
function atGo(p, replace) { if (replace) AT.stack[AT.stack.length - 1] = p; else AT.stack.push(p); atSave(); atRender(true); }
function atBack() { if (AT.stack.length > 1) { AT.stack.pop(); atSave(); atRender(false); } }
function atSave() { try { localStorage.setItem(AT_KEY, JSON.stringify(AT.stack.slice(-8))); } catch (e) {} }
function atLoad() { try { var s = JSON.parse(localStorage.getItem(AT_KEY) || 'null'); if (s && s.length) AT.stack = s; } catch (e) {} if (!AT.stack.length) AT.stack = [{ t: 'home' }]; }
function atTitle(p) {
  if (p.t === 'home') return 'Wines of the World: The Field Guide'; if (p.t === 'places') return 'Places'; if (p.t === 'grapes') return 'Wine Grapes'; if (p.t === 'making') return 'Winemaking'; if (p.t === 'blends') return 'The Great Blends'; if (p.t === 'food') return 'Food and Wine'; if (p.t === 'cmp') return { str: 'Structure Grid', rip: 'Budburst and Ripening', tree: 'Family Trees' }[p.m] || ''; if (p.t === 'blend') { var b = window.g2Blend ? g2Blend(p.k) : null; return b ? b.n : ''; }
  if (p.t === 'country') return p.c; if (p.t === 'region') return p.r; if (p.t === 'sub') { var S = atPLsub(p.c, p.r, p.s); return (S && S.title) || p.s; } if (p.t === 'app') { var r = D3G.rows[p.i]; return r ? r[4] : ''; }
  if (p.t === 'grape') { var g = atGrape(p.k); return g ? g.n : p.k; } if (p.t === 'topic') { var m = atTopic(p.id); return m ? m.t : ''; } if (p.t === 'flow') { var f = atFlow(p.id); return f ? f.t : ''; }
  if (p.t === 'search') return 'Search'; if (p.t === 'learn') return 'Wine Learner'; if (p.t === 'quiz') return window.lnTitle ? lnTitle(p.m) : ''; return '';
}
function atTopic(id) { return (window.ATLAS_MAKING || []).filter(function (m) { return m.id === id; })[0] || null; }
function atLink(p, html, cls) { return '<button type="button" class="at-a' + (cls ? ' ' + cls : '') + '" data-at=\'' + esc(JSON.stringify(p)) + '\'>' + html + '</button>'; }
/* v4.42 photographs: key appellations and regions carry one (ATLAS_PHOTOS); lists mark them with a small camera */
var AT_PH = null, AT_CAM = '<svg class="at-cam" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-label="Has a photo" role="img"><path d="M2.5 5.5h2.2l1.2-1.7h4.2l1.2 1.7h2.2v7h-11z"/><circle cx="8" cy="8.9" r="2.3"/></svg>';
function atPhotos() {
  if (AT_PH) return AT_PH; AT_PH = { app: {}, region: {} }; if (!window.D3G) return AT_PH;
  AT_PH.country = {}; Object.keys(window.ATLAS_CPHOTO || {}).forEach(function (c) { var f = ATLAS_CPHOTO[c]; AT_PH.country[c] = (window.ATLAS_PHOTOS || []).concat(window.ATLAS_PHOTOS2 || []).filter(function (x) { return x.f === f; })[0]; });
  (window.ATLAS_PHOTOS || []).concat(window.ATLAS_PHOTOS2 || []).forEach(function (ph) {
    (ph.rows || []).forEach(function (r) { var q = r.split('|'); D3G.rows.forEach(function (x, i) { if (x[4] === q[0] && D3G.countries[x[0]] === q[1] && !AT_PH.app[i]) AT_PH.app[i] = ph; }); });
    (ph.regions || []).forEach(function (k) { if (!AT_PH.region[k]) AT_PH.region[k] = ph; });
  });
  D3G.rows.forEach(function (x, i) { var k = D3G.countries[x[0]] + '|' + x[1]; if (!AT_PH.region[k] && AT_PH.app[i]) AT_PH.region[k] = AT_PH.app[i]; });   // v4.44 a region page shows a photo whenever one of its appellations has one
  D3G.countries.forEach(function (c) { var rs = {}; D3G.rows.forEach(function (x) { if (D3G.countries[x[0]] === c) rs[x[1]] = 1; }); var k = Object.keys(rs); if (k.length === 1 && !AT_PH.region[c + '|' + k[0]] && AT_PH.country[c]) AT_PH.region[c + '|' + k[0]] = AT_PH.country[c]; });   // a one-region country shares its photo
  D3G.countries.forEach(function (c) { if (AT_PH.country[c]) return; for (var k in AT_PH.region) if (k.indexOf(c + '|') === 0) { AT_PH.country[c] = AT_PH.region[k]; break; } });
  return AT_PH;
}
function atPhotoOf(p) { var P = atPhotos(); return !p ? null : p.t === 'app' ? P.app[p.i] || null : p.t === 'region' ? P.region[p.c + '|' + p.r] || null : p.t === 'country' ? P.country[p.c] || null : p.t === 'topic' ? atTopicPhotos(p.id)[0] || null : null; }
function atTopicPhotos(id) { var M = window.ATLAS_MPHOTO || {}; return M[id] || []; }   // v4.55 winemaking pages: one or more photos each
function atPhotoHTML(ph) {
  if (!ph) return '';
  var cred = ph.u ? '<em class="at-pcred"><a href="' + esc(ph.u) + '" target="_blank" rel="noopener">Photo: ' + esc(ph.by) + (ph.lic ? ', ' : ' on ') + esc(ph.src || 'Unsplash') + '</a>' + (ph.lic ? ' · <a href="' + esc(ph.licu || ph.u) + '" target="_blank" rel="noopener">' + esc(ph.lic) + '</a>' : '') + '</em>'
    : '<em class="at-pcred">Photo: ' + (ph.by ? esc(ph.by) + ', ' : '') + esc(ph.src || 'Wikimedia Commons') + '</em>';   // v4.47 photos supplied without a link: source only
  return '<figure class="at-photo"><img src="photos/' + esc(ph.f) + '" alt="' + esc(ph.loc) + '" loading="lazy" decoding="async"><figcaption><span>' + esc(ph.loc) + '</span>' + cred + '</figcaption></figure>';
}
function atRowBtn(p, title, sub, right) { return atLink(p, '<span class="at-rt"><b>' + esc(title) + (atPhotoOf(p) ? AT_CAM : '') + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + (right ? '<em>' + right + '</em>' : '') + '<i aria-hidden="true">›</i>', 'at-row'); }

/* v4.53 Today's appellation: its photo as a thumbnail, or a small map when there's no photo */
function atTodayThumb(i, r) {
  var ph = atPhotoOf({ t: 'app', i: i });
  if (ph) return '<span class="at-today-th"><img src="photos/' + esc(ph.f) + '" alt="" loading="lazy" decoding="async"></span>';
  return window.GEO_CC && GEO_CC[atCountry(r)] ? '<span class="at-today-th at-today-map" data-gthumb=\'' + esc(JSON.stringify({ t: 'app', i: i })) + '\'></span>' : '';
}
/* ---------------------------------------------------------------- pages */
function atHomeHTML() {
  var last = null; for (var i = AT.stack.length - 1; i >= 0; i--) if (AT.stack[i].t !== 'home') { last = AT.stack[i]; break; }
  var rows = atRows(), ti = rows.length ? (atDayNo() * 7919 + 101) % rows.length : -1;
  var gd = atGuideDay(), pin = AT_TODAY_PIN[gd.getFullYear() + '-' + ('0' + (gd.getMonth() + 1)).slice(-2) + '-' + ('0' + gd.getDate()).slice(-2)];
  if (pin) { var pi = rows.findIndex(function (r) { return r[4] === pin; }); if (pi >= 0) ti = pi; }
  var tr = rows[ti];
  var door = function (p, t, sub, ic) { return atLink(p, '<span class="at-ic">' + ic + '</span><b>' + t + '</b><small>' + sub + '</small>', 'at-door at-d-' + p.t); };
  var nG = (window.ATLAS_GRAPES || []).length, nM = (window.ATLAS_MAKING || []).length;
  return '<div class="at-search"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg><input type="search" id="atQ" placeholder="Appellation, grape, producer or technique" autocomplete="off" autocapitalize="off" spellcheck="false"></div>' +
    '<div class="at-doors">' +
    door({ t: 'places' }, 'Places and Maps', rows.length + ' appellations in ' + D3G.countries.length + ' countries', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0113 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/></svg>') +
    door({ t: 'grapes' }, 'Wine Grapes', nG + ' grapes, the Great Blends, and how they compare', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="10" r="2.4"/><circle cx="14" cy="10" r="2.4"/><circle cx="11.5" cy="14.2" r="2.4"/><circle cx="16.5" cy="14.2" r="2.4"/><circle cx="14" cy="18.4" r="2.4"/><path d="M12 7.6c0-2 1.2-3.6 3.4-4.2"/></svg>') +
    door({ t: 'making' }, 'Winemaking', 'Process maps for the major styles, and ' + nM + ' topics', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="6.5" ry="2.4"/><path d="M5.5 6v12c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4V6"/><path d="M5.6 10.5c1.4 1 3.8 1.6 6.4 1.6s5-.6 6.4-1.6M5.6 15c1.4 1 3.8 1.6 6.4 1.6s5-.6 6.4-1.6"/></svg>') +
    door({ t: 'food' }, 'Food and Wine', 'Classic pairings, and why they work', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3v5a2.500 2.500 0 005 0V3M7.500 3v18"/><path d="M14 3h5.500l-.5 6a2.300 2.300 0 01-4.500 0zM16.700 11.500V21M14.500 21h4.500"/></svg>') +
    (function () { var s = window.lnStore ? lnStore() : null, k = s ? lnStreak(s) : 0, t = s && s.d[atDayNo()];   // v5.18 Wine Learner
      return door({ t: 'learn' }, 'Wine Learner', (t ? 'Daily 5 done · ' + t.s + ' of ' + t.n : 'Today’s Daily 5 is ready') + (k ? ' · ' + k + '-day streak' : ''), '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-4.5L21 9l-9 4.5z"/><path d="M7 11v4.5c0 1.4 2.2 2.8 5 2.8s5-1.4 5-2.8V11"/><path d="M21 9v5"/></svg>'); })() +
    '</div>' +
    (last && last.t !== 'quiz' && last.t !== 'learn' ? '<p class="at-k">Continue where you left off</p>' + atRowBtn(last, atTitle(last), { places: 'Places', grapes: 'Grapes', making: 'Winemaking', country: 'Country', region: 'Region', app: 'Appellation', grape: 'Grape', topic: 'Winemaking', flow: 'Process map', search: 'Search', blend: 'Great blend', blends: 'Grapes', food: 'Pairings', cmp: 'Grapes' }[last.t] || '') : '') +
    (tr ? '<p class="at-k">Today’s appellation</p>' + atLink({ t: 'app', i: ti }, atTodayThumb(ti, tr) + '<span class="at-today-tx"><b>' + esc(tr[4]) + '</b><small>' + esc([tr[2] || tr[1], atCountry(tr)].filter(Boolean).join(' · ')) + '</small><span class="at-today-f">' + esc(String(tr[11] || tr[7] || '').split(/;\s*/)[0]) + '</span></span>', 'at-today') : '') +
    atWeekHTML() +
    '<p class="at-srcn">Places from your WSET D3 grids and the D4 sparkling guide. Grape profiles and winemaking notes written for this app and checked against the D1, D3, D4, and D5 study texts.</p>';
}
/* Today's appellation picked by hand for a given guide day (YYYY-MM-DD); every other day follows the daily rotation */
var AT_TODAY_PIN = { '2026-12-12': 'Rías Baixas' };
/* v4.39 the guide's day starts at 7 am local time: today's appellation changes every morning at 7, the grape on Monday at 7 */
function atGuideDay() { var d = new Date(Date.now() - 7 * 36e5); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); }   // local noon of the current guide day
function atDayNo() { var d = atGuideDay(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
function atWeekNo() { var d = atGuideDay(); return Math.floor((atDayNo() - ((d.getDay() + 6) % 7) + 3) / 7); }   // counts Mondays
var AT_DAYKEY = null;
function atDayTick() { var k = atDayNo(); if (AT_DAYKEY !== null && k !== AT_DAYKEY && window.AT && AT.stack.length && AT.stack[AT.stack.length - 1].t === 'home' && !document.hidden && window.atRender) atRender(); AT_DAYKEY = k; }
setInterval(atDayTick, 60000); document.addEventListener('visibilitychange', atDayTick);
/* v4.09 grape of the week: a new profile every Monday, the same one all week */
function atWeekGrape() {
  var G = window.ATLAS_GRAPES || []; if (!G.length) return null;
  var wk = atWeekNo();
  return G[(wk * 7919 + 13) % G.length];
}
function atWeekHTML() {
  var g = atWeekGrape(); if (!g) return '';
  var from = String(g.origin || '').split(/\.\s/)[0].replace(/\.$/, '');
  return '<p class="at-k">This week’s grape</p>' + atLink({ t: 'grape', k: g.k }, '<b><i class="at-wd ' + g.c + '" aria-hidden="true"></i>' + esc(g.n) + '</b><small>' + esc((g.c === 'r' ? 'Red grape' : 'White grape') + (from ? ' · ' + from : '')) + '</small><span class="at-today-f">' + esc((window.g2x && g2x(g.k).h) || g.nose || g.tip || '') + '</span>', 'at-today at-week');
}
var AT_WORLD = [['Old World', ['France', 'Germany', 'Austria', 'Hungary', 'Greece', 'Italy', 'Spain', 'Portugal', 'England and Wales']], ['Americas', ['USA', 'Canada', 'Chile', 'Argentina']], ['Africa', ['South Africa']], ['Oceania', ['Australia', 'New Zealand']], ['Asia', ['China']]];
function atPlacesHTML() {
  var by = {}; atRows().forEach(function (r) { var c = atCountry(r); by[c] = (by[c] || 0) + 1; });
  var cov = window.d3Coverage ? d3Coverage(window.ALL || []) : { byC: {} };
  var row = function (c) {
    var fl = window.flagSvg ? flagSvg(c, 18) : '';
    return atLink({ t: 'country', c: c }, '<span class="at-fl">' + fl + '</span><span class="at-rt"><b>' + esc(c) + (atPhotoOf({ t: 'country', c: c }) ? AT_CAM : '') + '</b><small>' + by[c] + ' appellation' + (by[c] === 1 ? '' : 's') + (cov.byC[c] ? ' · ' + cov.byC[c] + ' tasted' : '') + '</small></span><i aria-hidden="true">›</i>', 'at-row');
  };
  var used = {}, out = AT_WORLD.map(function (g) {                        // v4.45 grouped: Old World, Americas, Africa, Oceania, Asia
    var cs = g[1].filter(function (c) { return by[c]; }).sort(function (a, b) { return by[b] - by[a] || a.localeCompare(b); });
    cs.forEach(function (c) { used[c] = 1; });   // most appellations first
    return cs.length ? '<h3 class="at-k at-wg">' + esc(g[0]) + '</h3><div class="at-list">' + cs.map(row).join('') + '</div>' : '';
  }).join('');
  var rest = D3G.countries.filter(function (c) { return !used[c] && by[c]; }).sort(function (a, b) { return by[b] - by[a]; });
  return out + (rest.length ? '<h3 class="at-k at-wg">Other</h3><div class="at-list">' + rest.map(row).join('') + '</div>' : '');
}
/* v4.17 quality levels: a small pyramid for each country (PDO / PGI / no GI in local terms); nesting boxes where GIs sit inside each other */
var AT_PYR = {
  France: [['PDO', ['AOC / AOP']], ['PGI', ['IGP (Vin de Pays)']], ['No GI', ['Vin de France']]],
  Italy: [['PDO', ['DOCG', 'DOC']], ['PGI', ['IGT / IGP']], ['No GI', ['Vino']]],
  Spain: [['PDO', ['Vino de Pago', 'DOCa / DOQ', 'DO', 'Vino de Calidad (VC)']], ['PGI', ['Vino de la Tierra']], ['No GI', ['Vino']]],
  'England and Wales': [['PDO', ['Sussex PDO', 'English or Welsh Quality Sparkling Wine PDO']], ['PGI', ['English or Welsh Regional Wine PGI']], ['No GI', ['UK wine']]],
  Portugal: [['PDO', ['DOC / DOP']], ['PGI', ['Vinho Regional (IGP)']], ['No GI', ['Vinho']]],
  Germany: [['PDO', ['Prädikatswein', 'Qualitätswein']], ['PGI', ['Landwein']], ['No GI', ['Deutscher Wein']]],
  Austria: [['PDO', ['DAC', 'Prädikatswein', 'Qualitätswein']], ['PGI', ['Landwein']], ['No GI', ['Wein aus Österreich']]],
  Hungary: [['PDO', ['OEM (e.g. Tokaj)']], ['PGI', ['OFJ']], ['No GI', ['Bor']]],
  Greece: [['PDO', ['PDO (ΠΟΠ)']], ['PGI', ['PGI (ΠΓΕ)']], ['No GI', ['Wine']]],
  Canada: [['GI', ['VQA sub-appellation', 'VQA DVA', 'VQA Ontario / BC VQA']], ['No GI', ['Non-VQA blends']]],
  'New Zealand': [['GI', ['Sub-regional GI', 'Regional GI', 'New Zealand']], ['No GI', ['Wine']]],
  Chile: [['GI', ['DO zone and area', 'DO valley (subregion)', 'DO region']], ['No GI', ['Vino sin DO']]],
  Argentina: [['GI', ['DOC', 'IG', 'IP']], ['No GI', ['Vino']]],
  China: [['GI', ['Protected GI']], ['No GI', ['Wine']]]
};
var AT_PYR_NOTE = {
  Chile: 'Since 2011 a DO may add Costa, Entre Cordilleras or Andes.',
  Canada: 'VQA is provincial: Ontario and British Columbia each run their own.',
  Germany: 'Prädikatswein grades run Kabinett to Trockenbeerenauslese.',
  Austria: 'DACs are regionally typical styles; many sit on top of the Qualitätswein rules.',
  'New Zealand': 'GIs are registered under the Geographical Indications Act 2006.',
  China: 'GIs such as Helan Mountain East Foothill (Ningxia) are national GI products.'
};
var AT_NEST = {
  USA: { lv: [['State', 'California'], ['Multi-county AVA', 'North Coast'], ['AVA', 'Napa Valley'], ['AVA within an AVA', 'Oakville']], note: 'Name a state or county: 75% of the grapes from there (California asks 100%). Name an AVA: 85%. Wine with no GI is labeled American.' },
  Australia: { lv: [['State', 'South Australia'], ['Zone', 'Mount Lofty Ranges Zone'], ['Region', 'Adelaide Hills'], ['Subregion', 'Lenswood']], note: 'Name a GI: 85% of the grapes from it. South Eastern Australia is a zone spanning several states, for blends.' },
  'South Africa': { lv: [['Geographical unit', 'Western Cape'], ['Region', 'Coastal Region'], ['District', 'Stellenbosch'], ['Ward', 'Simonsberg-Stellenbosch']], note: 'Wine of Origin: 100% of the grapes from the unit named.' }
};
var AT_PYR2 = { Germany: { t: 'Prädikat levels', note: 'Graded by the grapes’ minimum must weight (°Oechsle) at harvest, not by sweetness: Kabinett, Spätlese and Auslese can be trocken. Exact minimums vary by region and grape.',
  b: [['Trockenbeerenauslese', 'Shriveled botrytized berries'], ['Beerenauslese · Eiswein', 'Botrytized berries · frozen grapes'], ['Auslese', 'Selected very ripe bunches'], ['Spätlese', 'Late harvest'], ['Kabinett', 'Lightest, fully ripe']] } };
function atLadderHTML(title, items, cap, note) {                   // v4.30 a thermometer ladder: top item first
  var ml = Math.max.apply(null, items.map(function (x) { return String(x[1] || '').length; })), bh = Math.min(76, 38 + 17 * Math.max(0, Math.ceil(ml / 38) - 1));   // room for two- and three-line notes
  var N = items.length, H = N * bh, W = 46, cx = 17, tw = 12, bulb = 13, top = bh / 2 - 6, uid = 'atTh' + (++AT_LUID);
  var svg = '<svg class="at-pyr at-thermo" viewBox="0 0 ' + W + ' ' + (H + bulb + 6) + '" width="' + W + '" height="' + (H + bulb + 6) + '" aria-hidden="true">' +
    '<defs><linearGradient id="' + uid + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#E7CFC9"/><stop offset=".45" stop-color="#B26A78"/><stop offset="1" stop-color="#5A1229"/></linearGradient></defs>' +
    '<rect class="th-glass" x="' + (cx - tw / 2 - 2) + '" y="' + (top - 2) + '" width="' + (tw + 4) + '" height="' + (H - top + 4) + '" rx="' + (tw / 2 + 2) + '"/>' +
    '<circle class="th-glass" cx="' + cx + '" cy="' + (H + 2) + '" r="' + (bulb + 2) + '"/>' +
    '<rect x="' + (cx - tw / 2) + '" y="' + top + '" width="' + tw + '" height="' + (H - top) + '" rx="' + tw / 2 + '" fill="url(#' + uid + ')"/>' +
    '<circle cx="' + cx + '" cy="' + (H + 2) + '" r="' + bulb + '" fill="#E7CFC9"/>';
  items.forEach(function (x, i) { var y = i * bh + bh / 2; svg += '<line class="th-tick" x1="' + (cx + tw / 2 + 3) + '" x2="' + (W - 2) + '" y1="' + y + '" y2="' + y + '"/>'; });
  svg += '</svg>';
  return '<section class="at-qual"><h3 class="at-h">' + esc(title) + '</h3>' + (cap ? '<p class="at-thcap">' + esc(cap) + '</p>' : '') + '<div class="at-pw">' + svg + '<div class="at-pls" style="--bh:' + bh + 'px">' +
    items.map(function (x) { return '<div class="at-pl at-pl2"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div></div>' + (note ? '<p class="at-qn">' + esc(note) + '</p>' : '') + '</section>';
}
var AT_LUID = 0;
function atPyr2HTML(c) { var Q = AT_PYR2[c]; return Q ? atLadderHTML(Q.t, Q.b, 'Riper grapes, higher must weight ↑', Q.note) : ''; }
/* v4.35 still-wine aging rules (Reserva, Gran Reserva, Riserva, vin jaune…) as time meters */
function atAgeHTML(i) {
  var A = window.D3G && D3G.age && D3G.age[i]; if (!A) return '';
  return '<section class="at-sec at-age"><h3>Aging rules <small class="at-agesub">minimum before release</small></h3>' + A.map(function (m) { return atTimeHTML(m.t, m.T); }).join('') + '</section>';
}
var AT_AGEC = {
  Spain: { n: 'National minimums for any DO; Rioja and Ribera del Duero ask for more oak (see their pages).', m: [
    { t: 'Red', T: [['Gran Reserva', '60 months; at least 18 in oak'], ['Reserva', '36 months; at least 12 in oak'], ['Crianza', '24 months; at least 6 in oak']] },
    { t: 'White and rosé', T: [['Gran Reserva', '48 months; at least 6 in oak'], ['Reserva', '24 months; at least 6 in oak'], ['Crianza', '18 months; at least 6 in oak']] }] },
  Portugal: { n: 'Garrafeira is a national term for wines with superior character; Reserva has no set aging.', m: [
    { t: 'Garrafeira', T: [['Red', '30 months; at least 12 in bottle'], ['White', '12 months; at least 6 in bottle']] }] }
};
function atAgeCountryHTML(c) {
  var A = AT_AGEC[c]; if (!A) return '';
  return '<section class="at-qual at-age"><h3 class="at-h">Aging terms <small class="at-agesub">minimum before release</small></h3>' + A.m.map(function (m) { return atTimeHTML(m.t, m.T); }).join('') + '<p class="at-qn">' + esc(A.n) + '</p></section>';
}
/* v4.30 D4 sparkling panel on an appellation page */
function atSparkHTML(i) {
  var X = window.D3G && D3G.d4 && D3G.d4[i]; if (!X) return '';
  var prod = X.prod && !(D3G.src && D3G.src[i]) ? '<p class="at-sprod"><b>' + esc(X.pl || 'Sparkling producers') + '</b> ' + esc(X.prod) + '</p>' : '';   // new D4 places carry them as Benchmark producers
  return '<section class="at-sec at-spark"><h3>Sparkling wine <span class="at-src">D4</span></h3><ul class="at-rules">' + X.rules.map(function (r) { var k = r.indexOf(': '); return '<li>' + (k > 0 && k < 28 ? '<b>' + esc(r.slice(0, k)) + '</b> ' + esc(r.slice(k + 2)) : esc(r)) + '</li>'; }).join('') + '</ul>' + prod +
    (X.lees ? atTimeHTML(X.lt || 'Minimum time on lees', X.lees) : '') +
    (X.tiers ? (X.shape === 'pyr' ? atTierPyrHTML(X.tt || 'Quality tiers', X.tiers, X.tn) : atTimeTiers(X.tiers) ? atTimeHTML(X.tt || 'Time on lees', X.tiers) : atLadderHTML(X.tt || 'Quality tiers', X.tiers, 'Higher tiers, stricter rules ↑')) : '') + '</section>';
}
/* v4.34 tiers that rank places (e.g. Champagne's échelle des crus): a pyramid, top tier first */
function atTierPyrHTML(title, T, note) {
  var N = T.length, bh = Math.max.apply(null, T.map(function (t) { return String(t[1]).length; })) > 30 ? 62 : 46, H = N * bh, W = 118, cl = ['pd', 'pg', 'pn'];
  var svg = '<svg class="at-pyr" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">';
  T.forEach(function (t, i) {
    var w0 = W * i / N, w1 = W * (i + 1) / N, y0 = i * bh + (i ? 1 : 0), y1 = (i + 1) * bh - 1;   // v5.16 a full triangle: pointed top, straight sides
    svg += '<path class="pq ' + cl[Math.min(i, 2)] + '" d="M' + ((W - w0) / 2).toFixed(1) + ' ' + y0 + 'H' + ((W + w0) / 2).toFixed(1) + 'L' + ((W + w1) / 2).toFixed(1) + ' ' + y1 + 'H' + ((W - w1) / 2).toFixed(1) + 'Z"/>';
  });
  svg += '</svg>';
  var labels = T.map(function (t) { return '<div class="at-pl at-tpl"><b>' + esc(t[0]) + '</b><span>' + esc(t[1]) + '</span></div>'; }).join('');
  return '<section class="at-qual at-tpyr"><h3 class="at-h">' + esc(title) + '</h3><div class="at-pw">' + svg + '<div class="at-pls" style="--bh:' + bh + 'px">' + labels + '</div></div>' + (note ? '<p class="at-qn">' + esc(note) + '</p>' : '') + '</section>';
}
/* v4.32 tiers set by time on lees: a time meter (months as bars on a year scale) instead of a thermometer */
function atTimeTiers(T) { return T.every(function (x) { return /\b\d+\s+months?\b/.test(x[1]); }); }
function atTimeHTML(title, T, cap) {
  var mo = T.map(function (x) { var m = String(x[1]).match(/(\d+)\s+months?/); return m ? +m[1] : 0; }), mx = Math.max.apply(null, mo), st = mx > 480 ? 120 : mx > 220 ? 60 : mx > 100 ? 24 : 12, top = Math.max(12, Math.ceil((mx + 1) / st) * st);   // v4.38 coarser steps for long ages
  var ticks = []; for (var y = 0; y <= top; y += st) ticks.push(y);
  var lm = ticks.length > 5 ? Math.ceil((ticks.length - 1) / 4) : 1; while ((ticks.length - 1) % lm) { top += st; ticks.push(top); }   // at most about five labels, the last on the end
  var rows = T.map(function (x, i) {
    var w = (mo[i] / top * 100).toFixed(1), other = String(x[1]).replace(/\s*(with\s+)?(min(imum)?\s+)?\d+\s+months?(\s+on (the )?lees)?/i, '').replace(/^[;:,\s]+|[;:,\s]+$/g, '').replace(/;\s*;/g, ';').replace(/^(NV|nonvintage|Nonvintage|Millesimato)$/, function (m) { return m !== 'Millesimato' ? 'Nonvintage' : 'Vintage (Millesimato)'; });; other = other.charAt(0).toUpperCase() + other.slice(1);   // the bar shows the months
    return '<div class="at-tm-r"><div class="at-tm-n"><b>' + esc(x[0]) + '</b>' + (other ? '<span>' + esc(other) + '</span>' : '') + '</div>' +
      '<div class="at-tm-t"><i style="width:' + w + '%;--tm:' + (0.35 + 0.65 * mo[i] / top).toFixed(2) + '"></i><em style="left:' + w + '%">' + (mo[i] >= 60 && mo[i] % 12 === 0 ? mo[i] / 12 + ' yrs' : mo[i] + ' mo') + '</em></div></div>';
  }).join('');
  var axis = '<div class="at-tm-ax">' + ticks.map(function (t, k) { return '<span style="left:' + (t / top * 100).toFixed(1) + '%">' + (!t ? '0' : k % lm ? '' : t / 12 + (t === 12 ? ' yr' : ' yrs')) + '</span>'; }).join('') + '</div>';
  return '<section class="at-qual at-tm">' + (title ? '<h3 class="at-h"><svg class="at-tm-ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M10 5.5V10l3 2"/></svg>' + esc(title) + '</h3>' : '') +
    (cap !== undefined ? (cap ? '<p class="at-thcap">' + esc(cap) + '</p>' : '') : !title || /lees|aging|release|^red$|^white|garrafeira/i.test(title) ? '' : '<p class="at-thcap">Minimum time on the lees</p>') + '<div class="at-tm-g" style="--tk:' + ticks.length + '">' + rows + '<div class="at-tm-r at-tm-axr"><div></div>' + axis + '</div></div></section>';
}
/* v4.38 D5 fortified: range meters (sugar g/L, average age), style lists and the fortified panel */
function atRangeHTML(title, R, unit, max, note) {
  var top = max || Math.max.apply(null, R.map(function (x) { return x[2] == null ? x[1] * 1.25 : x[2]; }));
  var st = [5, 10, 20, 25, 50, 100, 200, 250, 500].filter(function (v) { return top / v <= 6; })[0] || 1000; top = Math.ceil(top / st) * st;
  var ticks = []; for (var y = 0; y <= top; y += st) ticks.push(y);
  var lm = ticks.length > 5 ? Math.ceil((ticks.length - 1) / 4) : 1; while ((ticks.length - 1) % lm) { top += st; ticks.push(top); }   // at most about five labels, the last on the end
  var rows = R.map(function (x) {
    var lo = x[1], hi = x[2] == null ? top : x[2], l = (lo / top * 100), w = Math.max(1.6, (hi - lo) / top * 100), op = (0.35 + 0.65 * hi / top).toFixed(2);
    var lab = x[2] == null ? lo + '+ ' + unit : lo === hi ? lo + ' ' + unit : lo + '–' + hi + ' ' + unit;
    return '<div class="at-tm-r"><div class="at-tm-n"><b>' + esc(x[0]) + ' <small class="at-rgv">' + esc(lab) + '</small></b>' + (x[3] ? '<span>' + esc(x[3]) + '</span>' : '') + '</div>' +
      '<div class="at-tm-t at-rg"><i style="left:' + l.toFixed(1) + '%;width:' + w.toFixed(1) + '%;--tm:' + op + '"' + (x[2] == null ? ' class="open"' : '') + '></i></div></div>';
  }).join('');
  var axis = '<div class="at-tm-ax">' + ticks.map(function (t, k) { return '<span style="left:' + (t / top * 100).toFixed(1) + '%">' + (k % lm ? '' : t) + '</span>'; }).join('') + '</div>';
  return '<section class="at-qual at-tm"><h3 class="at-h">' + esc(title) + '</h3><div class="at-tm-g" style="--tk:' + ticks.length + '">' + rows + '<div class="at-tm-r at-tm-axr"><div></div>' + axis + '</div></div>' + (note ? '<p class="at-qn">' + esc(note) + '</p>' : '') + '</section>';
}
function atListHTML(title, L, note) {
  return '<section class="at-qual at-dl"><h3 class="at-h">' + esc(title) + '</h3><dl>' + L.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' + (note ? '<p class="at-qn">' + esc(note) + '</p>' : '') + '</section>';
}
function atBlocksHTML(B) {
  return (B || []).map(function (b) {
    if (b.k === 'time') return atTimeHTML(b.t, b.T, '') + (b.note ? '<p class="at-qn">' + esc(b.note) + '</p>' : '');
    if (b.k === 'range') return atRangeHTML(b.t, b.T, b.u || '', b.max, b.note);
    if (b.k === 'pyr') return atTierPyrHTML(b.t, b.T, b.note);
    if (b.k === 'ladder') return atLadderHTML(b.t, b.T, b.cap || '', b.note);
    return atListHTML(b.t, b.T, b.note);
  }).join('');
}
function atRulesHTML(R) { return '<ul class="at-rules">' + R.map(function (r) { var k = r.indexOf(': '); return '<li>' + (k > 0 && k < 30 ? '<b>' + esc(r.slice(0, k)) + '</b> ' + esc(r.slice(k + 2)) : esc(r)) + '</li>'; }).join('') + '</ul>'; }
function atFortHTML(i) {
  var X = window.D3G && D3G.d5 && D3G.d5[i]; if (!X) return '';
  var prod = X.prod && !(D3G.src && D3G.src[i]) ? '<p class="at-sprod"><b>' + esc(X.pl || 'Fortified producers') + '</b> ' + esc(X.prod) + '</p>' : '';
  return '<section class="at-sec at-spark at-fort"><h3>Fortified wine <span class="at-src' + (X.x ? ' at-srcx' : '') + '">' + (X.x ? 'Beyond D5' : 'D5') + '</span></h3>' + (X.rules ? atRulesHTML(X.rules) : '') + prod + atBlocksHTML(X.b) + '</section>';
}
/* v4.38 country-level fortified notes (D5) */
var AT_FORTC = {
  Spain: ['Sherry: DO Jerez-Xérès-Sherry and DO Manzanilla-Sanlúcar de Barrameda; Spain’s first Consejo Regulador (1933)', 'Since 2021: unfortified Sherry allowed where base wine naturally reaches 15% abv', 'Market: about 26 million L a year (150 million at the 1970s peak); Spain is the biggest market, the UK the biggest export market', 'Businesses: production bodegas, almacenistas (aging and storage) and shippers (aging and shipping)'],
  Portugal: ['Port: regulated by the IVDP (since 2003) with the beneficio limiting each year’s production', 'Madeira: regulated by IVBAM (since 2006); eight producers, over 1,600 growers', 'Port market: about 70 million L sold; about 82% exported, France first by volume', 'Port groups: Gran Cruz, Symington, Sogrape, Fladgate and Sogevinus make about 80% of sales'],
  France: ['VDN: sweet wines fortified during fermentation, in Roussillon, Languedoc and the southern Rhône', 'Roussillon: makes about 80% of all VDN; six VDN appellations', 'Market: almost all VDN is drunk in France; only about 2% is exported (UK, Japan, Germany lead)'],
  Australia: ['Fortified: once over 80% of Australia’s wine (mid-1900s); now about 2% of sales', 'Rutherglen Muscat: the country’s own world-famous style, from Brown Muscat in north-east Victoria']
};
function atFortCountryHTML(c) {
  var L = AT_FORTC[c]; if (!L) return '';
  return '<section class="at-qual at-spark at-fort"><h3 class="at-h">Fortified wine <span class="at-src">D5</span></h3>' + atRulesHTML(L) + '</section>';
}
/* v4.43 country quick facts (D3): climate, vineyards, wine law, classifications and the must-knows; the most-named grapes come from the guide's own appellation rows */
var AT_CFACTS = {
  France: ['Climate: cool continental in the north (Champagne, Alsace, Burgundy), maritime in the west (Bordeaux, Loire), warm Mediterranean in the south (Rhône, Languedoc-Roussillon, Provence)', 'Law: AOC/AOP run by INAO since 1935, then IGP (Vin de Pays) and Vin de France; AOC rules set grapes, yields, ripeness and methods', 'Classifications: 1855 Médoc and Sauternes; Saint-Émilion (revised about every 10 years); Burgundy grand and premier cru vineyards; 51 Alsace grands crus', 'Labels: most AOC wines are named by place, not grape (Alsace is the big exception)'],
  Germany: ['Climate: cool continental at the northern edge of viticulture; the best sites are steep, south-facing slopes above rivers (Mosel, Rhine, Nahe)', 'Vineyards: about 100,000 ha in 13 Anbaugebiete; Riesling is the most planted grape, then Spätburgunder and Müller-Thurgau', 'Law: Prädikatswein graded by must weight (Kabinett to Trockenbeerenauslese, plus Eiswein); the 2021 reform adds an origin pyramid (Gutswein, Ortswein, Lagenwein)', 'VDP: private association; Grosse Lage sites, dry wines sold as Grosses Gewächs'],
  Austria: ['Climate: continental; warm Pannonian influence in the east (Burgenland), cool air from the north-west and the Danube in the Wachau and Kamptal', 'Vineyards: about 44,000 ha, all in the east; Grüner Veltliner is about a third of plantings', 'Law: DAC appellations for region-typical wines (since 2003), often tiered Gebietswein, Ortswein, Riedenwein; Prädikat levels including Ausbruch (Rust)', 'Wachau: its own Vinea Wachau terms Steinfeder, Federspiel, Smaragd'],
  Hungary: ['Climate: continental; Lake Balaton and the Tokaj rivers (Bodrog, Tisza) moderate it and bring the mists that spread botrytis', 'Law: OEM (PDO) and OFJ (PGI); 22 wine regions', 'Tokaj: Aszú (at least 120 g/L sugar since 2013), Szamorodni, Eszencia; Furmint and Hárslevelű lead', 'Reds: Kékfrankos and Kadarka; Egri Bikavér and Villány are the key red names'],
  Greece: ['Climate: Mediterranean, moderated by altitude and the sea; the islands are hot, dry and windy', 'Law: PDO (ΠΟΠ) and PGI (ΠΓΕ); many PDOs fix a single native grape', 'Grapes: Assyrtiko, Xinomavro, Agiorgitiko, Moschofilero, Malagousia', 'Santorini: ungrafted vines trained low in baskets (kouloura) on phylloxera-free volcanic soil'],
  Italy: ['Climate: Alpine-influenced north to hot Mediterranean south and islands; the Apennines add altitude almost everywhere', 'Vineyards: about 700,000 ha; all 20 regions make wine; hundreds of native grapes', 'Law: DOCG and DOC (PDO), IGT (PGI), Vino; DOCG wines are tasted before release; Classico, Superiore and Riserva are regulated terms', 'Grapes: Sangiovese is the most planted red; Montepulciano, Nebbiolo, Barbera, Glera, Trebbiano and Pinot Grigio matter'],
  Spain: ['Vineyards: the world’s largest area under vine (about 950,000 ha), much of it low-density bush vines on the hot, dry central plateau', 'Climate: Atlantic and green in the north-west, continental on the Meseta, Mediterranean along the east coast', 'Law: Vino de Pago, DOCa/DOQ (Rioja, Priorat), DO, Vino de Calidad, Vino de la Tierra; Crianza, Reserva and Gran Reserva are aging terms', 'Grapes: Airén, Tempranillo, Bobal, Garnacha, Monastrell; Albariño, Verdejo, Viura'],
  Portugal: ['Climate: Atlantic in the north-west (Vinho Verde), hot and sheltered in the Douro, warm and dry in the south (Alentejo)', 'Grapes: about 250 native varieties and many old field blends; Touriga Nacional, Touriga Franca, Tinta Roriz (Aragonez), Baga, Castelão, Alvarinho, Arinto', 'Law: DOC/DOP, Vinho Regional (IGP), Vinho; Reserva and Garrafeira are label terms', 'Fortified: Port (Douro) and Madeira; Moscatel de Setúbal'],
  'England and Wales': ['Climate: cool and maritime, marginal for ripening; warming summers have driven rapid growth', 'Vineyards: about 4,000 ha and rising, mostly in the south-east on chalk and greensand', 'Styles: mostly traditional-method sparkling from Chardonnay, Pinot Noir and Meunier; still Bacchus and Pinot Noir', 'Law: English and Welsh Quality Sparkling Wine PDO, Sussex PDO, Regional Wine PGI'],
  USA: ['Scale: about 400,000 ha; California makes about 85% of the wine; Washington, Oregon and New York follow', 'Climate: Pacific fog and wind cool coastal California; Washington’s vineyards lie in the dry rain shadow of the Cascades', 'Law: AVAs are purely geographic (TTB): no rules on grapes, yields or methods', 'Labels: 85% of grapes from a named AVA, 75% of a named variety (Oregon 90% for most), 95% from a stated vintage'],
  Canada: ['Climate: cool continental; the Great Lakes (Niagara) and deep Okanagan lake temper the cold', 'Law: VQA in Ontario and British Columbia, with sub-appellations (DVAs)', 'Icewine: grapes must freeze naturally on the vine (−8 °C or colder at picking); Vidal and Riesling lead', 'Regions: Niagara Peninsula, Prince Edward County, Okanagan Valley'],
  Chile: ['Climate: long, narrow and Mediterranean; the Humboldt Current and Pacific fog cool the coast, the Andes send cold air down at night', 'Health: phylloxera has never arrived; most vines are ungrafted', 'Law: DO zones from north to south, plus Costa, Entre Cordilleras and Andes east-west terms (2011); 75% rule (85% for the EU)', 'Grapes: Cabernet Sauvignon, País, Merlot, Carmenère; Sauvignon Blanc and Chardonnay'],
  Argentina: ['Climate: dry, sunny and continental; vineyards rely on Andes meltwater for irrigation; the Zonda wind and hail are hazards', 'Altitude: high sites cool the vines, from about 800 m in Mendoza to over 3,000 m in Salta', 'Scale: Mendoza has about 70% of the vines; Malbec, Bonarda, Cabernet Sauvignon, Torrontés, Criolla', 'Law: IP, IG and DOC (Luján de Cuyo, San Rafael)'],
  'South Africa': ['Climate: Mediterranean, cooled by the Benguela Current and the southeasterly Cape Doctor wind', 'Soils: ancient granite, sandstone and shale', 'Law: Wine of Origin (1973): geographical unit, region, district, ward; 85% rules for origin, variety and vintage', 'Grapes: Chenin Blanc is the most planted; Cabernet Sauvignon, Colombard, Shiraz, Pinotage, Sauvignon Blanc'],
  Australia: ['Scale: about 145,000 ha; hot inland irrigated regions (Riverland, Riverina, Murray Darling) make most of the volume', 'Quality: cooler coastal and elevated regions (Yarra, Adelaide Hills, Tasmania, Margaret River) and old-vine South Australia', 'Law: Geographical Indications (zones, regions, subregions) are geographic only; 85% rule for origin, variety and vintage', 'Old vines: much of South Australia is phylloxera-free, with some of the oldest Shiraz and Grenache vines'],
  'New Zealand': ['Climate: cool and maritime with high sunshine hours; no vineyard is far from the sea', 'Scale: about 40,000 ha; Marlborough has about two-thirds of the vines', 'Grapes: Sauvignon Blanc is about three-quarters of production; Pinot Noir, Chardonnay, Pinot Gris', 'Law: registered GIs since 2017; 85% rule for origin, variety and vintage'],
  China: ['Climate: continental extremes; in the cold north and west (Ningxia, Xinjiang) vines are buried each winter; the monsoon brings summer rain to the east', 'Grapes: Cabernet Sauvignon, Merlot and Cabernet Gernischt (Carmenère); Marselan is rising', 'Key region: Ningxia’s Helan Mountain East Foothill has its own classification of estates']
};
function atFactsHTML(c) {
  var L = (AT_CFACTS[c] || []).slice(), rows = atRows(), n = 0, regs = {}, G = window.d3Grapes ? d3Grapes() : null, cnt = {};
  rows.forEach(function (r, i) { if (atCountry(r) !== c) return; n++; regs[r[1]] = 1; var k = G && G.row[i] && G.row[i][0]; if (k) cnt[k] = (cnt[k] || 0) + 1; });
  var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b); }).slice(0, 6).map(function (k) { var g = window.atGrape && atGrape(k); return g ? g.n : (window.gName ? gName(k) : k); });
  if (top.length) L.push('Leading grapes in the guide: ' + top.join(', '));
  L.push('In the guide: ' + n + ' appellations in ' + Object.keys(regs).length + ' regions');
  return '<section class="at-qual at-facts0"><h3 class="at-h">Quick facts <span class="at-src">' + (c === 'England and Wales' ? 'D4' : 'D3') + '</span></h3>' + atRulesHTML(L) + '</section>';
}
/* v4.30 country-level sparkling notes */
var AT_SPARKC = {
  Germany: ['Sekt: tank method from inexpensive EU base wine; about 90% of output', 'Deutscher Sekt: German grapes only; min 85% of a named variety', 'Deutscher Sekt b.A.: from one of the 13 regions (e.g. Rheingau)', 'Winzersekt: estate grapes, estate bottled, traditional method, min 9 months on lees; often Riesling', 'Perlwein (Secco): semi-sparkling, tank or carbonated; not taxed as sparkling wine'],
  'South Africa': ['Cap Classique: traditional method, whole-bunch pressing, min 3 bar after disgorgement, min 12 months on lees (producer association rules)', 'Cap Classique Extended Lees Ageing (2022): Chardonnay, Pinot Noir, Meunier only; min 36 months on lees', 'Main sources: Robertson, Stellenbosch, Paarl, Darling, Tulbagh; Simonsig made the first in 1971'],
  Australia: ['All methods used: traditional (Tasmania, Yarra Valley, Adelaide Hills, alpine Victoria and NSW), transfer, tank, ancestral and carbonation', 'Specialties: sparkling Shiraz (Great Western), sparkling Moscato (Asti method, about 5% abv), King Valley Glera/‘Prosecco’'],
  'New Zealand': ['Mostly traditional method from Marlborough Chardonnay and Pinot Noir; transfer and tank for larger brands; fruity sparkling Sauvignon Blanc; Gisborne for volume'],
  Chile: ['About 90% tank method, fruity; traditional method from Chardonnay and Pinot Noir; Casablanca, Leyda, Limarí and Bío Bío are key; Valdivieso is the largest producer'],
  Argentina: ['Mostly tank method; quality sparkling from high Luján de Cuyo and Uco Valley sites; Seco (up to 11 g/L) is the top style; Chandon has been here since 1959'],
  France: ['Champagne: the benchmark traditional method; NV at least 15 months in the cellar (12 on lees), vintage at least 36', 'Crémant: traditional method in eight French AOCs (Alsace, Bourgogne, Loire, Limoux, Jura, Bordeaux, Die, Savoie); at least 9 months on lees, whole-bunch pressing', 'Ancestral method: Blanquette de Limoux méthode ancestrale, Bugey-Cerdon, Clairette de Die Tradition'],
  Italy: ['Prosecco: tank method from Glera; Conegliano Valdobbiadene and Asolo are the DOCGs, Cartizze the top hill', 'Franciacorta and Trentodoc: traditional method, long lees aging (Franciacorta NV at least 18 months)', 'Asti: sweet, low-alcohol Moscato by the Asti method (one fermentation, stopped by chilling)', 'Lambrusco: red, frothy, usually tank method; Sorbara (lightest), Grasparossa (most tannic), Salamino'],
  Spain: ['Cava: traditional method, mostly Catalonia; Guarda at least 9 months, Reserva 18, Gran Reserva 30, Paraje Calificado 36', 'Grapes: Macabeo, Xarel-lo and Parellada, plus Chardonnay, Pinot Noir and Trepat for rosé', 'Breakaways: Corpinnat (organic, hand-picked, at least 18 months) and Clàssic Penedès DO'],
  'England and Wales': ['Traditional method from Chardonnay, Pinot Noir and Meunier on chalk and greensand; high acidity suits long lees aging', 'Quality Sparkling Wine PDO: at least 9 months on lees, hand-picked; Sussex PDO has stricter rules'],
  Austria: ['Sekt g.U. (2015): a three-tier pyramid: Klassik (at least 9 months on lees), Reserve (18 months, traditional method), Große Reserve (30 months, single municipality)'],
  USA: ['Traditional method from fog-cooled Anderson Valley, Russian River Valley, Carneros and Santa Barbara; Champagne and Cava houses founded Chandon, Roederer Estate, Domaine Carneros and Gloria Ferrer; Willamette Valley in Oregon']
};
var AT_SPARKT = { 'South Africa': [['Cap Classique Extended Lees Ageing', 'min 36 months on lees'], ['Cap Classique', 'min 12 months on lees']], Germany: [['Winzersekt', 'min 9 months on lees']] };
function atSparkCountryHTML(c) {
  var L = AT_SPARKC[c]; if (!L) return '';
  return (AT_SPARKT[c] ? '' : '') + '<section class="at-qual at-spark"><h3 class="at-h">Sparkling wine <span class="at-src">' + (c === 'Austria' ? 'Wine Guide' : 'D4') + '</span></h3><ul class="at-rules">' + L.map(function (r) { var k = r.indexOf(': '); return '<li>' + (k > 0 && k < 32 ? '<b>' + esc(r.slice(0, k)) + '</b> ' + esc(r.slice(k + 2)) : esc(r)) + '</li>'; }).join('') + '</ul>' + (AT_SPARKT[c] ? atTimeHTML('Minimum time on lees', AT_SPARKT[c]) : '') + '</section>';
}
function atPyramidHTML(c) {
  var nz = AT_NEST[c];
  if (nz) {
    var rowOf = function (n) { for (var i = 0; i < D3G.rows.length; i++) if (D3G.rows[i][4] === n && atCountry(D3G.rows[i]) === c) return i; return -1; };
    var box = function (k) {
      if (k >= nz.lv.length) return '';
      var L = nz.lv[k], ri = rowOf(L[1]), nm = ri >= 0 ? atLink({ t: 'app', i: ri }, esc(L[1]), 'at-nb-n') : '<b class="at-nb-n">' + esc(L[1]) + '</b>';
      return '<div class="at-nb at-nb' + k + '"><div class="at-nb-h"><small>' + esc(L[0]) + '</small>' + nm + '</div>' + box(k + 1) + '</div>';
    };
    return '<section class="at-qual"><h3 class="at-h">How the appellations nest</h3>' + box(0) + '<p class="at-qn">' + esc(nz.note) + '</p></section>';
  }
  var P = AT_PYR[c]; if (!P) return '';
  var bands = []; P.forEach(function (t) { t[1].forEach(function (n) { bands.push({ t: t[0], n: n }); }); });
  var N = bands.length, bh = 30, H = N * bh, W = 118, svg = '<svg class="at-pyr" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">';
  bands.forEach(function (b, i) {
    var w0 = W * i / N, w1 = W * (i + 1) / N, y0 = i * bh + (i ? 1 : 0), y1 = (i + 1) * bh - 1;   // v5.16 a full triangle: pointed top, straight sides
    svg += '<path class="pq ' + (b.t === 'No GI' ? 'pn' : b.t === 'PGI' ? 'pg' : 'pd') + '" d="M' + ((W - w0) / 2).toFixed(1) + ' ' + y0 + 'H' + ((W + w0) / 2).toFixed(1) + 'L' + ((W + w1) / 2).toFixed(1) + ' ' + y1 + 'H' + ((W - w1) / 2).toFixed(1) + 'Z"/>';
  });
  svg += '</svg>';
  var labels = bands.map(function (b, i) { var first = !i || bands[i - 1].t !== b.t; return '<div class="at-pl"><b>' + esc(b.n) + '</b>' + (first ? '<small class="' + (b.t === 'No GI' ? 'pn' : b.t === 'PGI' ? 'pg' : 'pd') + '">' + esc(b.t) + '</small>' : '') + '</div>'; }).join('');
  return '<section class="at-qual"><h3 class="at-h">Quality levels</h3><div class="at-pw">' + svg + '<div class="at-pls" style="--bh:' + bh + 'px">' + labels + '</div></div>' + (AT_PYR_NOTE[c] ? '<p class="at-qn">' + esc(AT_PYR_NOTE[c]) + '</p>' : '') + '</section>';
}
function atCountryHTML(c) {
  var regs = [], n = {}, rows = atRows();
  rows.forEach(function (r) { if (atCountry(r) !== c) return; if (!(r[1] in n)) { n[r[1]] = 0; regs.push(r[1]); } n[r[1]]++; });
  var cov = window.d3Coverage ? d3Coverage(window.ALL || []) : { byR: {} };
  return '<p class="at-lede">' + regs.length + ' region' + (regs.length === 1 ? '' : 's') + ' in your D3 grids.</p><div class="at-list">' +
    regs.map(function (rg) { var t = cov.byR[c + '|' + rg] || 0; var gl = atGlance(c, rg); return atRowBtn({ t: 'region', c: c, r: rg }, rg, (gl ? gl[1] + ' · ' + gl[2] + ' · ' : '') + n[rg] + ' appellation' + (n[rg] === 1 ? '' : 's') + (t ? ' · ' + t + ' tasted' : '')); }).join('') + '</div>';
}
/* v4.16 nesting: in the USA, Australia and South Africa each appellation knows the one it sits inside (D3G.nest) */
var AT_KIDS = null;
function atNested(c) { return !!(window.D3G && D3G.nest) && (c === 'USA' || c === 'Australia' || c === 'South Africa'); }
function atPar(i) { var p = window.D3G && D3G.nest ? D3G.nest[i] : undefined; return p === undefined ? -1 : p; }
function atKids(i) {
  if (!AT_KIDS) { AT_KIDS = {}; Object.keys((window.D3G && D3G.nest) || {}).forEach(function (k) { var p = D3G.nest[k]; (AT_KIDS[p] = AT_KIDS[p] || []).push(+k); }); }
  return (AT_KIDS[i] || []).slice().sort(function (a, b) { return D3G.rows[a][4].localeCompare(D3G.rows[b][4]); });
}
function atAllKids(i, n) { n = n || 0; if (n > 8) return 0; return atKids(i).reduce(function (t, j) { return t + 1 + atAllKids(j, n + 1); }, 0); }
function atAncestors(i) {                                       // up the nest, staying inside the D3 region; a root named like the region is the region page itself
  var r = D3G.rows[i], out = [], p = atPar(i), n = 0;
  while (p >= 0 && n++ < 8 && D3G.rows[p][1] === r[1]) { if (D3G.rows[p][4] !== r[1]) out.unshift(p); p = atPar(p); }
  return out;
}
function atRegionTops(c, rg) {                                  // what a region page lists: its outermost areas (the root's areas when one root covers it all)
  var tops = [];
  atRows().forEach(function (r, i) { if (atCountry(r) !== c || r[1] !== rg) return; var p = atPar(i); if (p < 0 || D3G.rows[p][1] !== rg) tops.push(i); });
  var root = tops.length === 1 && atKids(tops[0]).length ? tops[0] : -1;
  if (root < 0) tops.forEach(function (i) { if (D3G.rows[i][4] === rg && atKids(i).length) root = i; });
  var list = tops.filter(function (i) { return i !== root; });
  if (root >= 0) atKids(root).forEach(function (j) { if (D3G.rows[j][1] === rg && list.indexOf(j) < 0) list.push(j); });
  return { root: root, list: list };
}
function atNestRow(i, mine) {
  var r = D3G.rows[i], k = atAllKids(i);
  return atRowBtn({ t: 'app', i: i }, r[4], [r[6], k ? k + ' appellation' + (k === 1 ? '' : 's') + ' inside' : ''].filter(Boolean).join(' · '), mine && mine[i] ? '<span class="at-mine">' + mine[i] + ' tasted</span>' : '');
}
function atRegionHTML(c, rg) {
  var groups = {}, order = [], mine = {};
  (window.ALL || []).forEach(function (w) { if (w.aRegion && window.d3RowOf) { var i = d3RowOf(w); if (i >= 0) mine[i] = (mine[i] || 0) + 1; } });
  if (atNested(c)) {
    var T = atRegionTops(c, rg);
    return (T.root >= 0 ? '<h3 class="at-h">The whole region</h3><div class="at-list">' + atNestRow(T.root, mine) + '</div><h3 class="at-h">Inside ' + esc(D3G.rows[T.root][4]) + '</h3>' : '') +
      (function () {                             // areas whose parent lies in another D3 region (Australian zones) are grouped under it
        var by = {}, ord = [];
        T.list.forEach(function (i) { var q = T.root >= 0 ? -1 : atPar(i); if (!(q in by)) { by[q] = []; ord.push(q); } by[q].push(i); });
        return ord.map(function (q) {
          return (q >= 0 && ord.length > 1 ? '<h3 class="at-h">' + atLink({ t: 'app', i: q }, esc(D3G.rows[q][4]) + ' ›', 'at-hl') + '</h3>' : '') + '<div class="at-list">' + by[q].map(function (i) { return atNestRow(i, mine); }).join('') + '</div>';
        }).join('');
      })();
  }
  atRows().forEach(function (r, i) { if (atCountry(r) !== c || r[1] !== rg) return; var k = r[2] || ''; if (!(k in groups)) { groups[k] = []; order.push(k); } groups[k].push(i); });
  return order.map(function (k) {
    var S = k ? atPLsub(c, rg, k) : null, sp = k && atSubPage(c, rg, k);   // v5.16 a sub-region with its own page is a link; its lede sits under the heading
    var hd = k ? '<h3 class="at-h">' + (sp ? atLink({ t: 'sub', c: c, r: rg, s: k }, esc((S && S.title) || k) + ' ›', 'at-hl') : esc((S && S.title) || k)) + '</h3>' : (order.length > 1 ? '<h3 class="at-h">' + esc(rg) + '</h3>' : '');
    return hd + (S && S.lede ? '<p class="at-qn at-slede">' + esc(S.lede) + '</p>' : '') + '<div class="at-list">' + atAppRows(groups[k], mine) + '</div>';
  }).join('');
}
function atFxHTML(i, r) {                                       // v5.16 Diploma facts as bullets, source-tagged; falls back to the grid's D3 text
  var a = atPLapp(i);
  if (!a || !a.fx || !a.fx.length) return r[11] ? '<section class="at-sec"><h3>D3 facts</h3><p>' + esc(r[11]) + '</p></section>' : '';
  return (a.where ? '<section class="at-sec"><h3>Where</h3><p>' + esc(a.where) + '</p></section>' : '') +
    '<section class="at-sec at-fx' + (a.tag === 'D3' ? '' : ' wg') + '"><h3>Diploma facts <span class="at-src">' + esc(a.tag || 'D3') + '</span></h3><ul class="at-rules">' + a.fx.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>';
}
function atAppHTML(i) {
  var r = D3G.rows[i]; if (!r) return '<p class="at-lede">Not found.</p>';
  var c = atCountry(r), homes = atHome(i), mine = atMyWinesAt(i), gk = atRowGrapes(i);
  var nest = atNested(c), par = nest ? atPar(i) : -1, kids = nest ? atKids(i) : [];
  var path = nest ? (par >= 0 ? '<span>Inside ' + atLink({ t: 'app', i: par }, esc(D3G.rows[par][4]), 'at-in') + '</span>' : '') : [r[2], r[3]].filter(Boolean).map(function (x, n) { return '<span>' + (!n && atSubPage(c, r[1], x) ? atLink({ t: 'sub', c: c, r: r[1], s: x }, esc(x), 'at-in') : esc(x)) + '</span>'; }).join(' <i>›</i> ');
  var sec = function (t, v) { return v ? '<section class="at-sec"><h3>' + t + '</h3><p>' + esc(v) + '</p></section>' : ''; };
  var chips = gk.length ? '<div class="at-chips">' + gk.map(function (k) { var g = atGrape(k); var nm = g ? g.n : (window.gName ? gName(k) : k); return g ? atLink({ t: 'grape', k: g.k }, esc(nm), 'at-chip ' + g.c) : '<span class="at-chip">' + esc(nm) + '</span>'; }).join('') + '</div>' : '';
  var neighbors = []; atRows().forEach(function (x, j) { if (j !== i && atCountry(x) === c && x[1] === r[1] && (x[2] || '') === (r[2] || '')) neighbors.push(j); });
  if (nest) neighbors = par >= 0 ? atKids(par).filter(function (j) { return j !== i; }) : [];
  var mineAll = {}; (window.ALL || []).forEach(function (w) { if (w.aRegion && window.d3RowOf) { var x = d3RowOf(w); if (x >= 0) mineAll[x] = (mineAll[x] || 0) + 1; } });
  var inside = kids.length ? '<section class="at-sec at-kids"><h3>Inside ' + esc(r[4]) + '</h3><div class="at-list">' + kids.map(function (j) { return atNestRow(j, mineAll); }).join('') + '</div></section>' : '';
  return (path ? '<div class="at-path">' + path + '</div>' : '') +
    '<div class="at-hd">' + ((atPLapp(i) || {}).key ? '<span class="at-lv at-lvk">Key appellation</span>' : '') + (r[6] ? '<span class="at-lv">' + esc(r[6]) + '</span>' : '') + (D3G.d4 && D3G.d4[i] ? '<span class="at-lv at-lv4">D4 Sparkling</span>' : '') + (D3G.d5 && D3G.d5[i] ? '<span class="at-lv at-lv4 at-lv5">' + (D3G.d5[i].x ? 'Fortified' : 'D5 Fortified') + '</span>' : '') + (r[5] && r[5].length ? '<span class="at-alt">Also: ' + esc(r[5].join(', ')) + '</span>' : '') + '</div>' +
    homes.map(function (h) { return '<p class="at-home">Classic home of ' + esc(h) + '</p>'; }).join('') +
    sec('Climate', r[7]) + sec('Soil and terroir', r[8]) +
    (r[9] ? '<section class="at-sec"><h3>Main grapes</h3>' + (chips || '<p>' + esc(r[9]) + '</p>') + '</section>' : '') +   // v4.21 pills only (text when no grape is recognized)
    (window.g2AppBlendHTML ? g2AppBlendHTML(i) : '') +
    sec('Wine styles', r[10]) + atFxHTML(i, r) + sec('Benchmark producers', r[12]) + atAgeHTML(i) + atSparkHTML(i) + atFortHTML(i) + atMBack({ t: 'app', i: i }) + inside +   // v4.17 map and facts first, then the areas inside
    '<section class="at-sec at-you"><h3>Your wines from here</h3>' + atYouHTML(mine) + (mine.length ? '<div class="at-list">' + mine.map(atWineRow).join('') + '</div>' : '<p class="at-mute">None yet.</p>') + '</section>' +
    (neighbors.length ? '<section class="at-sec"><h3>' + (nest ? 'Also inside ' + esc(D3G.rows[par][4]) : 'Nearby in ' + esc(r[2] || r[1])) + '</h3><div class="at-chips">' + neighbors.slice(0, 24).map(function (j) { return atLink({ t: 'app', i: j }, esc(D3G.rows[j][4]), 'at-chip n'); }).join('') + '</div></section>' : '');
}
function atWineRow(w) {
  return '<button type="button" class="at-a at-row at-wine" data-atw="' + esc(w.id) + '"><span class="at-rt"><b>' + esc(w.producer || w.aGrape || 'Wine ' + w.wineNo) + '</b><small>' + esc([w.aGrape, w.aVintage, w.dateLabel || w.ymd].filter(Boolean).join(' · ')) + '</small></span>' + (w.quality ? '<em>' + esc(w.quality) + '</em>' : '') + '<i aria-hidden="true">›</i></button>';
}
var AT_GSORT = 'az', AT_GCOL = 'all';
function atGrapesHTML() {
  var G = (window.ATLAS_GRAPES || []).slice(), tasted = {};
  (window.ALL || []).forEach(function (w) { if (w.aGrape && window.wGrapeKeys) wGrapeKeys(w.aGrape).forEach(function (k) { tasted[k] = (tasted[k] || 0) + 1; }); });
  G = G.filter(function (g) { return AT_GCOL === 'all' || g.c === AT_GCOL; });
  var n = function (g) { var d = atD3(g); return d ? d.n : 0; };
  G.sort(AT_GSORT === 'd3' ? function (a, b) { return n(b) - n(a) || a.n.localeCompare(b.n); } : AT_GSORT === 'new' ? function (a, b) { return (tasted[a.dk] ? 1 : 0) - (tasted[b.dk] ? 1 : 0) || n(b) - n(a) || a.n.localeCompare(b.n); } : function (a, b) { return a.n.localeCompare(b.n); });
  var seg = function (id, v, cur, lab) { return '<button type="button" class="opt' + (v === cur ? ' on' : '') + '" data-atg="' + id + ':' + v + '">' + lab + '</button>'; };
  var letter = '';
  return (window.g3Tiles ? g3Tiles() + '<h3 class="at-h">All ' + (window.ATLAS_GRAPES || []).length + ' grapes</h3>' : '') + '<div class="at-tools"><div class="seg">' + seg('c', 'all', AT_GCOL, 'All') + seg('c', 'r', AT_GCOL, 'Red') + seg('c', 'w', AT_GCOL, 'White')+ '</div>' + (
    '<div class="seg">' + seg('s', 'az', AT_GSORT, 'A–Z') + seg('s', 'd3', AT_GSORT, 'D3 importance') + seg('s', 'new', AT_GSORT, 'Not yet tasted') + '</div></div>' +
    '<div class="at-list">' + G.map(function (g) {
      var head = '';
      if (AT_GSORT === 'az') { var L = g.n.charAt(0).toUpperCase(); if (L !== letter) { letter = L; head = '<div class="at-letter">' + L + '</div>'; } }
      var t = tasted[g.dk] || 0, d = n(g);
      return head + atLink({ t: 'grape', k: g.k }, '<span class="at-dot ' + g.c + '"></span><span class="at-rt"><b>' + esc(g.n) + '</b><small>' + esc([d ? 'In ' + d + ' D3 appellation' + (d === 1 ? '' : 's') : '', String(g.syn || '').split(/[,;]/)[0].replace(/\s*\(.*$/, '')].filter(Boolean).join(' · ')) + '</small></span>' + (t ? '<span class="at-mine">' + t + ' tasted</span>' : '') + '<i aria-hidden="true">›</i>', 'at-row');
    }).join('') + '</div>');
}
function atStruct(g) {
  var lv = { acidity: ['Low', 'Medium Minus', 'Medium', 'Medium Plus', 'High'], tannin: ['Low', 'Medium Minus', 'Medium', 'Medium Plus', 'High'], body: ['Light', 'Medium Minus', 'Medium', 'Medium Plus', 'Full'], alcohol: ['Low', 'Low', 'Medium', 'Medium', 'High'] };
  var st = g.st || [], rows = [['Acidity', 'acidity', 0], ['Tannin', 'tannin', 2], ['Body', 'body', 4], ['Alcohol', 'alcohol', 6]];
  return '<div class="at-st">' + rows.map(function (x) {
    var a = st[x[2]], b = st[x[2] + 1]; if (a === null || a === undefined) return '';
    if (x[1] === 'alcohol') { a = a <= 1 ? 0 : a <= 3 ? 2 : 4; b = b <= 1 ? 0 : b <= 3 ? 2 : 4; }
    var steps = x[1] === 'alcohol' ? [0, 2, 4] : [0, 1, 2, 3, 4];
    var txt = a === b ? lv[x[1]][a] : lv[x[1]][a] + ' to ' + lv[x[1]][b];
    return '<div class="at-sr"><span class="at-sl">' + x[0] + '</span><span class="at-sb" role="img" aria-label="' + esc(x[0] + ': ' + txt) + '">' + steps.map(function (s) { return '<i class="' + (s >= a && s <= b ? 'on' : '') + '"></i>'; }).join('') + '</span><span class="at-sv">' + esc(txt) + '</span></div>';
  }).join('') + '</div>';
}
function atGrapeHTML(k) {
  var g = atGrape(k); if (!g) return '<p class="at-lede">Not found.</p>';
  var d = atD3(g), me = atMyWinesOf(g), sec = function (t, v) { return v ? '<section class="at-sec"><h3>' + t + '</h3><p>' + esc(v) + '</p></section>' : ''; };
  var where = '';
  if (d) {
    var byC = {}, order = [], lead = {}; d.lead.forEach(function (i) { lead[i] = 1; });
    d.any.slice().sort(function (a, b) { return (lead[b] ? 1 : 0) - (lead[a] ? 1 : 0) || (window.homeScore ? homeScore(b, g.dk) - homeScore(a, g.dk) : 0); }).forEach(function (i) { var c = atCountry(D3G.rows[i]); if (!byC[c]) { byC[c] = []; order.push(c); } byC[c].push(i); });
    where = '<section class="at-sec"><h3>Where it grows in your D3 grids</h3><p class="at-mute">Named in ' + d.n + ' appellation' + (d.n === 1 ? '' : 's') + (d.lead.length ? ', the lead grape in ' + d.lead.length : '') + '.</p>' +
      order.map(function (c) { return '<p class="at-ck">' + esc(c) + '</p><div class="at-chips">' + byC[c].map(function (i) { return atLink({ t: 'app', i: i }, esc(D3G.rows[i][4]), 'at-chip' + (lead[i] ? ' lead' : ' n')); }).join('') + '</div>'; }).join('') + '</section>';
  }
  var you = me.wines.length ? '<p>' + me.wines.length + ' wine' + (me.wines.length === 1 ? '' : 's') + ' in your Notebook' + (me.blind ? '; named it ' + me.named + ' of ' + me.blind + ' time' + (me.blind === 1 ? '' : 's') + ' blind' + (me.miss && me.named < me.blind ? ', most often mistaken for ' + esc(me.miss) : '') : '') + '.</p><div class="at-list">' + me.wines.slice(0, 12).map(atWineRow).join('') + '</div>' : '<p class="at-mute">None yet.</p>';
  return '<div class="at-hd"><span class="at-col ' + g.c + '">' + AT_COLS[g.c] + ' grape</span>' + (d ? '<span class="at-alt">In ' + d.n + ' D3 appellation' + (d.n === 1 ? '' : 's') + '</span>' : '') + '</div>' +
    (g.syn ? '<p class="at-syn"><b>Also called</b> ' + esc(g.syn) + '</p>' : '') +
    '<section class="at-sec"><h3>Typical structure</h3>' + atStruct(g) + '</section>' +
    sec('Origin', g.origin) + sec('In the vineyard', g.vine) + sec('Climate and soil', g.site) +
    '<section class="at-sec"><h3>Aromas and flavors</h3><p>' + esc(g.nose) + '</p>' + (g.cool ? '<p><b>Cooler climates:</b> ' + esc(g.cool) + '</p>' : '') + (g.warm ? '<p><b>Warmer climates:</b> ' + esc(g.warm) + '</p>' : '') + '</section>' +
    sec('In the winery', g.making) + sec('Styles', g.styles) + sec('Key regions', g.where) +
    (g.tip ? '<section class="at-sec at-tip"><h3>Tasting tip</h3><p>' + esc(g.tip) + '</p></section>' : '') +
    where + atMBack({ t: 'grape', k: k }) + '<section class="at-sec at-you"><h3>Your tastings</h3>' + you + '</section>';
}
function atMakingHTML() {
  var groups = {}, order = []; (window.ATLAS_MAKING || []).forEach(function (m) { if (!groups[m.g]) { groups[m.g] = []; order.push(m.g); } groups[m.g].push(m); });
  var fl = Object.keys(window.ATLAS_FLOWS || {}).map(function (k) { var F = ATLAS_FLOWS[k]; return atLink({ t: 'flow', id: k }, atGlass(k) + '<span><b>' + esc(F.t.replace(/ wines$/, '')) + '</b><small>See process</small></span><i class="mk-go" aria-hidden="true">›</i>', 'mk-tile'); }).join('');
  return (fl ? '<section class="mk-craft"><p class="mk-k">How Wine is Made</p><h3 class="mk-h">The Winemaker’s Craft</h3><p class="mk-l"><svg class="mk-tap" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L4 14.6a1.6 1.6 0 0 1 2.6-1.8L9 15"/></svg><span>Choose a wine style to explore how it is made, step by step.</span></p><div class="mk-tiles">' + fl + '</div></section><h3 class="at-h">Topics</h3>' : '') + order.map(function (g) { return '<h3 class="at-h">' + esc(g) + '</h3><div class="at-list">' + groups[g].map(function (m) { return atRowBtn({ t: 'topic', id: m.id }, m.t, m.sum); }).join('') + '</div>'; }).join('');
}
function atTopicHTML(id) {
  var m = atTopic(id); if (!m) return '<p class="at-lede">Not found.</p>';
  var sib = (window.ATLAS_MAKING || []).filter(function (x) { return x.g === m.g && x.id !== m.id; });
  var sec = function (t, v) { return v ? '<section class="at-sec"><h3>' + t + '</h3><p>' + esc(v) + '</p></section>' : ''; };
  var phs = atTopicPhotos(id), ph = phs.length ? '<div class="at-tphotos' + (phs.length > 1 ? ' n2' : '') + '">' + phs.map(atPhotoHTML).join('') + '</div>' : '';
  return '<p class="at-k">' + esc(m.g) + (m.src ? ' <span class="at-src">' + esc(m.src) + '</span>' : '') + '</p><p class="at-lede">' + esc(m.sum) + '</p>' + ph + sec('How it works', m.how) + sec('Effect on the wine', m.effect) + sec('Where you’ll see it', m.where) +
    (m.terms ? '<section class="at-sec"><h3>Key terms</h3><div class="at-chips">' + m.terms.replace(/\.$/, '').split(/;\s*/).map(function (t) { return atTermDef(t) ? '<button type="button" class="at-chip t def" data-term="' + esc(t) + '" data-tid="' + esc(m.id) + '">' + esc(t) + '</button>' : '<span class="at-chip t">' + esc(t) + '</span>'; }).join('') + '</div></section>' : '') + atMLinksHTML(m.id) +
    (sib.length ? '<section class="at-sec"><h3>More on ' + esc(m.g.toLowerCase()) + '</h3><div class="at-list">' + sib.map(function (x) { return atRowBtn({ t: 'topic', id: x.id }, x.t, ''); }).join('') + '</div></section>' : '');
}
/* v5.2: key-term chips on winemaking pages open a short definition */
function atTermKey(t) { return String(t || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").trim(); }
function atTermDef(t) { var T = window.ATLAS_TERMS || {}; return T[atTermKey(t)] || null; }
function atTermOpen(t, from) {
  var d = atTermDef(t); if (!d || !window.sheet) return;
  var m = atTopic(from), see = d.s && d.s !== from ? atTopic(d.s) : null;
  $('tmK').textContent = 'Key term' + (m ? ' · ' + m.g : '');
  $('tmTitle').textContent = t.charAt(0).toUpperCase() + t.slice(1);
  $('tmD').textContent = d.d;
  $('tmSee').innerHTML = see ? '<button type="button" class="tm-see" data-termgo="' + esc(see.id) + '"><span>Read more</span><b>' + esc(see.t) + '</b></button>' : '';
  sheet('termSheet');
}
document.addEventListener('click', function (e) {
  var c = e.target.closest('[data-term]'); if (c) { atTermOpen(c.getAttribute('data-term'), c.getAttribute('data-tid')); return; }
  var g = e.target.closest('[data-termgo]'); if (g) { sheet('termSheet', false); if ($('stageSheet')) sheet('stageSheet', false); atGo({ t: 'topic', id: g.getAttribute('data-termgo') }); return; }
  if (e.target.closest('#tmClose')) sheet('termSheet', false);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('termSheet') && $('termSheet').classList.contains('show')) sheet('termSheet', false); });

/* v5.4 winemaking ⇄ places and grapes: a topic lists the places and grapes it names; those pages list the topics back */
function atMRef(x) {
  if (x[0] === 'c') return D3G.countries.indexOf(x[1]) >= 0 ? { p: { t: 'country', c: x[1] }, n: x[1], k: 'pl' } : null;
  if (x[0] === 'r') return atRows().some(function (r) { return atCountry(r) === x[1] && r[1] === x[2]; }) ? { p: { t: 'region', c: x[1], r: x[2] }, n: x[2], k: 'pl' } : null;
  if (x[0] === 'a') { var i = -1; atRows().some(function (r, j) { if (r[4] === x[1] && atCountry(r) === x[2]) { i = j; return true; } return false; }); return i >= 0 ? { p: { t: 'app', i: i }, n: x[1], k: 'pl' } : null; }
  if (x[0] === 'g') { var g = atGrape(x[1]); return g ? { p: { t: 'grape', k: g.k }, n: g.n, k: 'gr', c: g.c } : null; }
  return null;
}
function atMLinksHTML(id) {
  var L = ((window.ATLAS_MLINKS || {})[id] || []).map(atMRef).filter(Boolean); if (!L.length) return '';
  var pl = L.filter(function (x) { return x.k === 'pl'; }), gr = L.filter(function (x) { return x.k === 'gr'; });
  var row = function (h, xs, cls) { return xs.length ? '<p class="at-ck">' + h + '</p><div class="at-chips">' + xs.map(function (x) { return atLink(x.p, esc(x.n), 'at-chip ' + (cls || x.c)); }).join('') + '</div>' : ''; };
  return '<section class="at-sec at-ml"><h3>In the Guide</h3>' + row('Places', pl, 'n') + row('Grapes', gr) + '</section>';
}
var AT_MBACK = null;
function atMBack(p) {                                      // topics that name this page
  if (!AT_MBACK) { AT_MBACK = {}; Object.keys(window.ATLAS_MLINKS || {}).forEach(function (id) { ATLAS_MLINKS[id].forEach(function (x) { var r = atMRef(x); if (!r) return; var k = JSON.stringify(r.p); (AT_MBACK[k] = AT_MBACK[k] || []).indexOf(id) < 0 && AT_MBACK[k].push(id); }); }); }
  var q = p.t === 'app' ? { t: 'app', i: p.i } : p.t === 'region' ? { t: 'region', c: p.c, r: p.r } : p.t === 'country' ? { t: 'country', c: p.c } : p.t === 'grape' ? { t: 'grape', k: (atGrape(p.k) || {}).k } : null;
  var ids = q ? AT_MBACK[JSON.stringify(q)] || [] : [];
  var order = (window.ATLAS_MAKING || []).map(function (m) { return m.id; });
  ids = ids.slice().sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
  if (!ids.length) return '';
  return '<section class="at-sec at-mk"><h3>Winemaking</h3><div class="at-chips">' + ids.map(function (id) { var m = atTopic(id); return m ? atLink({ t: 'topic', id: id }, esc(m.t), 'at-chip n mk') : ''; }).join('') + '</div></section>';
}
/* v5.5 a wine glass per process map, filled with that wine's color */
function atGlass(k) {
  var c = { white: '#E6CF7E', red: '#7A1730', rose: '#EE9EA8', sparkling: '#E9D37A', fortified: '#9A4A1C' }[k] || '#ccc';
  if (k === 'sparkling') return '<svg class="mk-g sp" viewBox="0 0 48 64" aria-hidden="true"><path d="M17 4h14l-2 26a5 5 0 0 1-10 0z" class="g-o"/><path d="M17.9 14h12.2l-1.2 15.6a4.9 4.9 0 0 1-9.8 0z" fill="' + c + '"/><circle cx="22" cy="20" r="1.1" class="g-b"/><circle cx="25.5" cy="24" r=".9" class="g-b"/><circle cx="23.5" cy="27" r=".8" class="g-b"/><circle cx="26" cy="17.5" r=".8" class="g-b"/><path d="M24 35v20M16 58h16" class="g-o"/></svg>';
  if (k === 'fortified') return '<svg class="mk-g ft" viewBox="0 0 48 64" aria-hidden="true"><path d="M14 14h20c0 9-3 17-10 17s-10-8-10-17z" class="g-o"/><path d="M15 19h18c-.6 6-3.5 10.5-9 10.5S15.6 25 15 19z" fill="' + c + '"/><path d="M24 31v22M16 56h16" class="g-o"/></svg>';
  var bowl = 'M200 80 L312 80 C318 106 328 170 326 222 C325 256 304 276 276 282 C266 284 260 287 258 294 L254 294 C252 287 246 284 236 282 C208 276 187 256 186 222 C184 170 194 106 200 80 Z';   // the app icon's glass
  return '<svg class="mk-g" viewBox="160 70 192 370" aria-hidden="true"><defs><clipPath id="mkc-' + k + '"><path d="' + bowl + '"/></clipPath></defs><rect x="150" y="200" width="212" height="100" fill="' + c + '" clip-path="url(#mkc-' + k + ')"/><path d="' + bowl + '" class="g-o"/><path d="M256 292V418" class="g-o"/><ellipse cx="256" cy="421" rx="60" ry="7" class="g-f"/></svg>';
}
/* v5.5 process maps: graphical, consulting-style exhibits per wine type (process flow with decision points, route profiles, route map, decision tree) */
function atFlow(id) { return (window.ATLAS_FLOWS || {})[id] || null; }
var AT_FLR = '';                                              // the style route being traced ('' = all)
var AT_FLIC = {                                               // line icons, 24×24
  grapes: '<path d="M12 3.5v2.5M12 6c1.5-1.7 3.4-2.3 5-2"/><circle cx="9" cy="9" r="2.2"/><circle cx="13.4" cy="9" r="2.2"/><circle cx="7" cy="13" r="2.2"/><circle cx="11.2" cy="13" r="2.2"/><circle cx="15.4" cy="13" r="2.2"/><circle cx="9.2" cy="17" r="2.2"/><circle cx="13.4" cy="17" r="2.2"/><circle cx="11.3" cy="20.6" r="1.9"/>',
  crate: '<path d="M3 9h18v9H3z"/><path d="M3 13.5h18M7.5 9v9M12 9v9M16.5 9v9"/><circle cx="8" cy="6.5" r="1.6"/><circle cx="11.5" cy="5.5" r="1.6"/><circle cx="15" cy="6.5" r="1.6"/>',
  crush: '<circle cx="7.5" cy="12" r="4"/><circle cx="16.5" cy="12" r="4"/><path d="M7.5 10.2v3.6M5.7 12h3.6M16.5 10.2v3.6M14.7 12h3.6"/><circle cx="12" cy="4.5" r="1.6"/><path d="M10 20.5l2 1.5 2-1.5"/>',
  skins: '<circle cx="11" cy="11" r="6.5"/><path d="M11 7.5v3.7l2.4 1.6"/><path d="M18.5 15.5c0 1.6-1 2.8-2 4-1-1.2-2-2.4-2-4a2 2 0 0 1 4 0z"/>',
  press: '<path d="M6 8h12v11H6z"/><path d="M8 8v11M10 8v11M12 8v11M14 8v11M16 8v11"/><path d="M12 3v4M8 5.5h8"/><path d="M6 21h12"/>',
  oxygen: '<circle cx="9" cy="10" r="4.5"/><circle cx="16.5" cy="15.5" r="3"/><circle cx="17" cy="6.5" r="1.8"/><path d="M7.6 10a1.4 1.6 0 1 0 2.8 0 1.4 1.6 0 1 0-2.8 0"/>',
  settle: '<path d="M7 3h10M8 3v14a4 4 0 0 0 8 0V3"/><path d="M8 15.5h8"/><path d="M10 18h.01M12.5 18.6h.01M14 17.4h.01M11 9h.01M13.5 11h.01"/>',
  adjust: '<path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2" class="ic-f"/><circle cx="15" cy="12" r="2" class="ic-f"/><circle cx="8" cy="18" r="2" class="ic-f"/>',
  ferment: '<path d="M6 7h12v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 10.5h12"/><circle cx="10" cy="15" r="1.2"/><circle cx="13.5" cy="13.5" r=".9"/><circle cx="12.5" cy="17.5" r=".9"/><path d="M9 3.5c0 1 1 1 1 2M13.5 3c0 1 1 1 1 2"/>',
  sugar: '<path d="M12 3l7.5 4.2v9.6L12 21l-7.5-4.2V7.2z"/><path d="M4.5 7.2L12 11.4l7.5-4.2M12 11.4V21"/>',
  mlc: '<rect x="4" y="8.5" width="11" height="6" rx="3"/><rect x="11" y="13" width="9" height="5" rx="2.5"/><path d="M7 11.5h.01M10 11.5h.01M14 15.5h.01M17 15.5h.01"/>',
  barrel: '<ellipse cx="12" cy="12" rx="7" ry="8.5"/><path d="M5.5 8.5h13M5.5 15.5h13"/><ellipse cx="12" cy="12" rx="2" ry="8.5"/>',
  lees: '<path d="M6 4h12v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M15 2.5l-5 14"/><path d="M8 18.5h.01M10.5 19h.01M13 18.5h.01M15.5 19h.01M9 16.8h8"/>',
  blend: '<path d="M4 4h5v6.5a2.5 2.5 0 0 1-5 0zM15 4h5v6.5a2.5 2.5 0 0 1-5 0z"/><path d="M6.5 13.5l4 3M17.5 13.5l-4 3"/><path d="M9 16.5h6V20a3 3 0 0 1-6 0z"/>',
  filter: '<path d="M4 4h16l-6 7.5V19l-4 2v-9.5z"/><path d="M19 15.5l1.5 1.5M20.5 15.5L19 17M19.75 14.5v3.5M18 16.25h3.5"/>',
  bottle: '<path d="M10 2.5h4v4.2c0 .8 2.5 2 2.5 4.6V20a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 20v-8.7c0-2.6 2.5-3.8 2.5-4.6z"/><path d="M7.5 13h9v5h-9z"/>',
  cap: '<path d="M5 9h14v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M5 13h14"/><path d="M12 2v9M9.5 9.5L12 12l2.5-2.5"/><circle cx="8.5" cy="11" r=".8"/><circle cx="15.5" cy="11" r=".8"/>',
  sparkle: '<path d="M8 3h8l-1 8a3 3 0 0 1-6 0z"/><path d="M12 14v6M9 21h6"/><circle cx="11" cy="7.5" r=".9"/><circle cx="13" cy="9.5" r=".7"/><circle cx="18.5" cy="4" r="1"/><circle cx="20" cy="8" r=".8"/><circle cx="18" cy="11" r=".7"/>',
  riddle: '<path d="M4 20l14-12"/><path d="M14.5 5.5l3-2.6 3.2 3.7-3 2.6M9 15.5l-4 3.5"/><path d="M13 9.5c-1 2-3.5 4.6-6 6"/><path d="M3 21h8"/><circle cx="6.5" cy="17.8" r=".9" class="ic-f"/>',
  flask: '<path d="M9 3h6M10 3v5l-5 9a2.5 2.5 0 0 0 2.2 3.8h9.6A2.5 2.5 0 0 0 19 17l-5-9V3"/><path d="M7.2 14.5h9.6"/><path d="M12 11.5v.01"/>',
  flor: '<ellipse cx="12" cy="12" rx="7" ry="8.5"/><path d="M5.3 10h13.4"/><path d="M6.5 8.6c1.5-.8 3-.8 4.5 0s3 .8 4.5 0 2-.6 2.5-.4"/><path d="M8 14h.01M12 16h.01M15.5 13.5h.01"/>',
  raisin: '<path d="M7 8c-2 3-2 8 1 10s8 1 9-3-1-8-4-9-4 0-6 2z"/><path d="M9 11c1 1 2 1 3 0M10 15c1.5.8 3 .5 4-.5M12 4.5c.5-1 1.5-1.5 3-1.5"/>',
  pause: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5v7M14 8.5v7"/>',
  spoon: '<ellipse cx="8.5" cy="8" rx="3.5" ry="4.5" transform="rotate(-35 8.5 8)"/><path d="M11 11l8.5 8.5"/><path d="M15 4h4v4h-4z"/>'
};
function atFlIcon(k, cls) { return '<svg class="' + (cls || 'fl-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (AT_FLIC[k] || '') + '</svg>'; }
function atRailM(n, max) {                                    // a rail meter, like the tasting rails: filled dots up to the value
  max = max || 4; var w = '<span class="rm" style="--p:' + (n / max) + '" role="img" aria-label="' + n + ' of ' + max + '">';
  for (var i = 0; i <= max; i++) w += '<i class="' + (i < n ? 'rm-f' : i === n ? (n ? 'rm-on' : 'rm-z') : '') + '"></i>';
  return w + '</span>';
}
function atFlTerm(t) { return atTermDef(t) ? '<button type="button" class="at-chip t def" data-term="' + esc(t) + '" data-tid="">' + esc(t) + '</button>' : ''; }
function atFlSheet(k, title, body, see) {                     // the key-term sheet, reused for option details
  $('tmK').textContent = k; $('tmTitle').textContent = title; $('tmD').innerHTML = body; $('tmSee').innerHTML = see || ''; sheet('termSheet');
}
function atFlPick(F, s) {                                     // the picked style's choice(s) at a stage
  if (!AT_FLR) return null;
  return s.opts.filter(function (o) { return o.r.indexOf(AT_FLR) >= 0; }).map(function (o) { return o.o; });
}
function atFlowHTML(id) {
  var F = atFlow(id); if (!F) return '<p class="at-lede">Not found.</p>';
  if (AT.flid !== id) { AT_FLR = ''; AT.flid = id; }
  if (AT_FLR && !F.routes.some(function (r) { return r.k === AT_FLR; })) AT_FLR = '';
  var R = F.routes, cur = R.filter(function (r) { return r.k === AT_FLR; })[0] || null, nOpt = 0; F.stages.forEach(function (s) { nOpt += s.opts.length; });
  var pick = '<div class="fl-trace"><span class="fl-tl">Follow a style</span><div class="fl-seg">' +
    '<button type="button" data-flr="" class="' + (AT_FLR ? '' : 'on') + '">All options</button>' + R.map(function (r) { return '<button type="button" data-flr="' + r.k + '" class="' + (AT_FLR === r.k ? 'on' : '') + '">' + esc(r.sh || r.t) + '</button>'; }).join('') + '</div>' +
    '<p class="fl-tn">' + (cur ? '<b>' + esc(cur.t) + '</b> · e.g. ' + esc(cur.ex) : 'Tap any step to see its options. Pick a style to see the choice it makes at each step.') + '</p></div>';
  // Exhibit 1: the process flow, one tappable box per step
  var n = 0, flow = '<div class="fc-term">' + (cur ? '<b>' + esc(cur.t) + '</b><small>e.g. ' + esc(cur.ex) + '</small>' : '<b>' + esc(F.start || 'Grapes') + '</b>') + '</div>' +
    F.phases.map(function (ph) {
      var st = F.stages.filter(function (s) { return s.p === ph.k; }); if (!st.length) return '';
      return '<div class="fc-col"><div class="fc-ph"><span class="fl-phk">' + ph.k + '</span>' + esc(ph.t) + '</div>' + st.map(function (s) {
        var si = F.stages.indexOf(s); n++;
        var ch = atFlPick(F, s), rv = cur && s.rv && s.rv[cur.k], na = ch && !ch.length && !rv;
        var val = !cur ? '<em>' + esc(s.q) + '</em>' : na ? '<b class="na">Varies by producer</b>' : '<b>' + (ch.length ? ch.map(esc).join('<i class="fc-dot"> · </i>') : esc(rv)) + '</b>';
        var ex = s.opts.some(function (o) { return o.x; }) ? '<span class="fc-x" title="Leads to another map">↗</span>' : '';
        return '<i class="fc-ar" aria-hidden="true"></i><button type="button" class="fc-step' + (na ? ' na' : '') + '" data-fls2="' + si + '"><span class="fc-ico">' + atFlIcon(s.ic) + '<span class="fc-n">' + n + '</span></span><span class="fc-tx"><small>' + esc(s.t) + '</small>' + val + '</span><span class="fc-more">' + s.opts.length + ex + '<i>›</i></span></button>';
      }).join('') + '</div>';
    }).join('') + '<i class="fc-ar" aria-hidden="true"></i><div class="fc-term end">' + atFlIcon('bottle', 'fc-ic') + '<b>Finished wine</b></div>';
  var legend = '<div class="fl-leg"><span><i class="lg-box"></i>Step (tap for options)</span><span class="lg-n">16</span>' + '' + '</div>';
  var ex1 = '<div class="fl-ex" id="fl-ex1"><p class="fl-exk">Exhibit 1</p><h3 class="fl-ext">' + esc(F.ex1) + '</h3><p class="fl-exs">' + F.stages.length + ' steps · ' + nOpt + ' options. Tap a step for its options, photos and key terms.</p>' + pick +
    '<div class="fc-chart" style="--fc-n:' + F.phases.filter(function (ph) { return F.stages.some(function (s) { return s.p === ph.k; }); }).length + '">' + flow + '</div>' + (cur ? '<p class="fl-note"><b>Note:</b> A dashed box means this style has no single defining choice at that step.</p>' : '') + '</div>';
  // Exhibit 2: style profiles on rail meters
  var prof = '<div class="fl-prof">' + R.map(function (r, i) {
    return '<button type="button" class="fl-pc' + (AT_FLR === r.k ? ' lit' : '') + (AT_FLR && AT_FLR !== r.k ? ' dim' : '') + '" data-flr="' + r.k + '"><div class="fl-pch"><div><b>' + esc(r.t) + '</b><small>' + esc(r.ex) + '</small></div></div>' +
      F.levers.map(function (l) { return '<div class="fl-lvr"><span>' + esc(l.s) + '</span>' + atRailM(l.v[i]) + '</div>'; }).join('') + '</button>';
  }).join('') + '</div>';
  var ex2 = '<div class="fl-ex" id="fl-ex2"><p class="fl-exk">Exhibit 2</p><h3 class="fl-ext">What each style puts in the glass</h3><p class="fl-exs">Style profiles, from none to dominant (indicative). Tap one to follow it through the process.</p>' + prof + '</div>';
  // Exhibit 3: the decision tree
  var S = F.tree, ex3 = S ? '<div class="fl-ex" id="fl-ex4"><p class="fl-exk">Exhibit 3</p><h3 class="fl-ext">' + esc(S.t) + '</h3><p class="fl-exs">' + esc(S.sub || '') + '</p>' +
    '<div class="fl-tree"><div class="fl-root"><svg class="fl-dia" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2l12 12-12 12L2 14z"/><text x="14" y="18.5" text-anchor="middle">?</text></svg><b>' + esc(S.q) + '</b></div><div class="fl-br">' + S.b.map(function (b, i) {
      return '<div class="fl-bc"><div class="fl-bh"><span class="fl-bic">' + atFlIcon(S.ic[i]) + '</span><div><small>Route ' + (i + 1) + '</small><b>' + esc(b.t) + '</b></div></div><p class="fl-bd2">' + esc(b.d) + '</p><div class="fl-lvs">' + b.l.map(function (l, li) {
        return '<button type="button" class="fl-leaf" data-fls="' + i + ':' + li + '"><b>' + esc(l.o) + '</b><small>' + esc(l.ex) + '</small></button>';
      }).join('') + '</div></div>';
    }).join('') + '</div></div></div>' : '';
  return '<div class="fl" data-flid="' + esc(id) + '"><p class="at-k">' + esc(F.g) + '</p><p class="fl-head">' + esc(F.head) + '</p>' + ex1 + ex2 + ex3 +
    '<p class="fl-src"><b>Source:</b> ' + esc(F.src) + '</p></div>';
}
/* the step card: everything about one step, in a sheet over the flowchart */
function atFlStep(F, si) {
  var s = F.stages[si], ph = F.phases.filter(function (p) { return p.k === s.p; })[0] || {};
  var M = window.ATLAS_MPHOTO || {}, all = {}; Object.keys(M).forEach(function (t) { M[t].forEach(function (p) { all[p.f] = p; }); });
  var photos = (s.ph || []).map(function (f) { return all[f]; }).filter(Boolean);   // v5.11 each step names the photos that show it
  var opts = s.opts.map(function (o) {
    var on = AT_FLR && o.r.indexOf(AT_FLR) >= 0;
    var who = o.r ? '<p class="sc-who">' + o.r.split('').map(function (k) { var rr = F.routes.filter(function (x) { return x.k === k; })[0]; return rr ? '<button type="button" class="tm-st' + (k === AT_FLR ? ' on' : '') + '" data-flr="' + k + '">' + esc(rr.sh || rr.t) + '</button>' : ''; }).join('') + '</p>' : '';
    var ex = o.x ? (o.x.t === 'topic' ? '<button type="button" class="sc-exit" data-stgo="' + esc(o.x.id) + '">Continues: ' + esc((atTopic(o.x.id) || {}).t || '') + ' ›</button>' :
      o.x.t === 'flow' ? '<button type="button" class="sc-exit" data-flgo="' + esc(o.x.id) + '">Continues on the ' + esc(((atFlow(o.x.id) || {}).t || '').toLowerCase()) + ' map ›</button>' :
      '<button type="button" class="sc-exit" data-flx="' + esc(o.x.id) + '">Continues: ' + esc(F.tree ? F.tree.t : '') + ' ›</button>') : '';
    return '<div class="sc-opt' + (on ? ' lit' : '') + (o.x ? ' ox' : '') + '"><b>' + esc(o.o) + '</b><p><span>When</span>' + esc(o.u) + '</p><p><span>Effect</span>' + esc(o.fx) + '</p>' + who + ex + '</div>';
  }).join('');
  var see = s.tp.map(function (t) { var m = atTopic(t); return m ? '<button type="button" class="fl-tl2" data-stgo="' + esc(t) + '">' + esc(m.t) + ' ›</button>' : ''; }).join('<i>·</i>');
  var terms = s.tm.map(atFlTerm).join('');
  var nav = '<div class="sc-nav">' + (si > 0 ? '<button type="button" data-fls2="' + (si - 1) + '">‹ ' + esc(F.stages[si - 1].t) + '</button>' : '<span></span>') + (si < F.stages.length - 1 ? '<button type="button" data-fls2="' + (si + 1) + '">' + esc(F.stages[si + 1].t) + ' ›</button>' : '<span></span>') + '</div>';
  $('scK').textContent = 'Step ' + (si + 1) + ' of ' + F.stages.length + ' · ' + (ph.t || '');
  $('scTitle').textContent = s.t;
  $('scBody').innerHTML = '<div class="sc-top">' + '<span class="sc-ic">' + atFlIcon(s.ic) + '</span><p class="sc-d">' + esc(s.d) + '</p></div>' +
    (photos.length ? '<div class="sc-ph' + (photos.length > 1 ? ' n2' : '') + '">' + photos.map(atPhotoHTML).join('') + '</div>' : '') +
    '<div class="fl-dec"><svg class="fl-dia" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2l12 12-12 12L2 14z"/><text x="14" y="18.5" text-anchor="middle">?</text></svg><b>' + esc(s.q) + '</b></div>' +
    (AT_FLR && s.rv && s.rv[AT_FLR] ? '<p class="sc-this"><span>' + esc((F.routes.filter(function (x) { return x.k === AT_FLR; })[0] || {}).t || '') + '</span>' + esc(s.rv[AT_FLR]) + '</p>' : '') +
    '<div class="sc-opts">' + opts + '</div>' +
    ((see || terms) ? '<div class="fl-ft">' + (see ? '<p class="fl-see"><span>See</span>' + see + '</p>' : '') + (terms ? '<div class="fl-kt"><span>Terms</span>' + terms + '</div>' : '') + '</div>' : '') + nav;
  $('stageSheet').setAttribute('data-flid', F.id); $('stageSheet').setAttribute('data-si', si);
  if (!$('stageSheet').classList.contains('show')) sheet('stageSheet'); else $('stageSheet').querySelector('.panel').scrollTop = 0;
}
document.addEventListener('click', function (e) {
  var r = e.target.closest('[data-flr]');
  if (r) {
    AT_FLR = r.getAttribute('data-flr'); var inSheet = !!r.closest('#stageSheet'), y = window.scrollY; atRender(); window.scrollTo(0, y);
    if (inSheet) { var sh = $('stageSheet'); atFlStep(atFlow(sh.getAttribute('data-flid')), +sh.getAttribute('data-si')); }
    else if (r.classList.contains('fl-pc')) { var t1 = document.getElementById('fl-ex1'); if (t1) t1.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    return;
  }
  var st = e.target.closest('[data-fls2]');
  if (st) { var host = st.closest('.fl') || $('stageSheet'), F2 = atFlow(host.getAttribute('data-flid')); if (F2) atFlStep(F2, +st.getAttribute('data-fls2')); return; }
  var g = e.target.closest('[data-stgo]'); if (g) { sheet('termSheet', false); sheet('stageSheet', false); atGo({ t: 'topic', id: g.getAttribute('data-stgo') }); return; }
  var fl = e.target.closest('.fl'), F = fl ? atFlow(fl.getAttribute('data-flid')) : null; if (!F) return;
  var lf = e.target.closest('[data-fls]');
  if (lf) {
    var jx = lf.getAttribute('data-fls').split(':'), br = F.tree.b[+jx[0]], l = br.l[+jx[1]];
    atFlSheet(br.t, l.o, '<p class="tm-l"><span>How</span>' + esc(l.fx) + '</p><p class="tm-l"><span>e.g.</span>' + esc(l.ex) + '</p>', l.tp && atTopic(l.tp) ? '<button type="button" class="tm-see" data-termgo="' + esc(l.tp) + '"><span>Read more</span><b>' + esc(atTopic(l.tp).t) + '</b></button>' : ''); return;
  }
});
document.addEventListener('click', function (e) {
  var gf = e.target.closest('[data-flgo]'); if (gf) { sheet('termSheet', false); sheet('stageSheet', false); AT_FLR = ''; atGo({ t: 'flow', id: gf.getAttribute('data-flgo') }); window.scrollTo(0, 0); return; }
  var x = e.target.closest('[data-flx]'); if (!x) return; sheet('termSheet', false); sheet('stageSheet', false);
  setTimeout(function () { var t = document.getElementById('fl-ex4'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
});
document.addEventListener('click', function (e) { if (e.target.closest('#scClose')) sheet('stageSheet', false); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('stageSheet') && $('stageSheet').classList.contains('show') && !$('termSheet').classList.contains('show')) sheet('stageSheet', false); });

function atSearchHTML(q) {
  var res = atSearch(q), lab = { country: 'Country', region: 'Region', app: 'Appellation', grape: 'Grape', topic: 'Winemaking', blend: 'Blend', food: 'Pairing' };
  if (!q.trim()) return '';
  if (!res.length) return '<p class="at-mute at-none">Nothing matches “' + esc(q) + '”.</p>';
  return '<div class="at-list">' + res.map(function (e) {
    var p = e.t === 'app' ? { t: 'app', i: e.id } : e.t === 'grape' ? { t: 'grape', k: e.id } : e.t === 'blend' ? { t: 'blend', k: e.id } : e.t === 'food' ? { t: 'food' } : e.t === 'topic' ? { t: 'topic', id: e.id } : e.t === 'country' ? { t: 'country', c: e.id } : { t: 'region', c: e.id.split('|')[0], r: e.id.split('|')[1] };
    return atRowBtn(p, e.label, e.sub, '<span class="at-type">' + lab[e.t] + '</span>');
  }).join('') + '</div>';
}

/* ---------------------------------------------------------------- render */
function atBody(p) {
  if (!window.D3G) return '<p class="at-lede">The appellation data is still loading.</p>';
  switch (p.t) {
    case 'places': return atPlacesHTML(); case 'country': return atPhotoHTML(atPhotoOf(p)) + (((atPL(p.c) || {}).country || {}).lede ? '<p class="at-lede at-plede">' + esc(atPL(p.c).country.lede) + '</p>' : '') + '<div class="at-top2 at-ctop">' + atMapsHTML(p) + '<div class="at-quals">' + atPyramidHTML(p.c) + atPyr2HTML(p.c) + '</div></div>' + '<div class="at-cfull">' + atFactsHTML(p.c) + atCountryIntroHTML(p.c) + atSparkCountryHTML(p.c) + atAgeCountryHTML(p.c) + atFortCountryHTML(p.c) + '</div>' + atCountryHTML(p.c) + atMBack(p); case 'region': return atPhotoHTML(atPhotoOf(p)) + atRegionIntroHTML(p.c, p.r) + atMapsHTML(p) + atRegionHTML(p.c, p.r) + atMBack(p); case 'sub': return atSubHTML(p.c, p.r, p.s); case 'app': return atAppMapsHTML(p);   // v4.60 country: map and quality levels side by side on a wide screen; the facts run full width below
    case 'learn': return window.lnHomeHTML ? lnHomeHTML() : ''; case 'quiz': return window.lnQuizHTML ? lnQuizHTML(p) : ''; case 'grapes': return atGrapesHTML(); case 'grape': return window.g2GrapeHTML ? g2GrapeHTML(p.k) : atGrapeHTML(p.k); case 'blends': return g2BlendsHTML(); case 'blend': return g2BlendHTML(p.k); case 'food': return g2FoodPage(); case 'cmp': return g3PageHTML(p.m); case 'making': return atMakingHTML(); case 'topic': return atTopicHTML(p.id); case 'flow': return atFlowHTML(p.id);
    default: return atHomeHTML();
  }
}
/* the path from the Wine Guide home to this page; every level is one tap */
function atTrail(p) {
  var t = [{ t: 'home' }];
  if (p.t === 'places' || p.t === 'country' || p.t === 'region' || p.t === 'sub' || p.t === 'app') t.push({ t: 'places' });
  if (p.t === 'country' || p.t === 'region' || p.t === 'sub') t.push({ t: 'country', c: p.c });
  if (p.t === 'region' || p.t === 'sub') t.push({ t: 'region', c: p.c, r: p.r });
  if (p.t === 'sub') t.push(p);
  if (p.t === 'app') { var r = D3G.rows[p.i]; if (r) { var c = atCountry(r); t.push({ t: 'country', c: c }); t.push({ t: 'region', c: c, r: r[1] }); if (r[2] && atSubPage(c, r[1], r[2])) t.push({ t: 'sub', c: c, r: r[1], s: r[2] }); if (atNested(c)) atAncestors(p.i).forEach(function (j) { t.push({ t: 'app', i: j }); }); } }
  if (p.t === 'grapes' || p.t === 'grape' || p.t === 'blends' || p.t === 'blend' || p.t === 'cmp') t.push({ t: 'grapes' });
  if (p.t === 'making' || p.t === 'topic' || p.t === 'flow') t.push({ t: 'making' });
  if (p.t === 'blend') t.push({ t: 'blends' }); if (p.t === 'blends' || p.t === 'cmp') t.push(p); if (p.t === 'food') t.push(p);
  if (p.t === 'learn' || p.t === 'quiz') t.push({ t: 'learn' });
  if (p.t === 'app' || p.t === 'grape' || p.t === 'blend' || p.t === 'topic' || p.t === 'flow' || p.t === 'search' || p.t === 'quiz') t.push(p);
  return t;
}
function atTrailHTML(p) {
  var t = atTrail(p).slice(0, -1), last = -1;   // v4.12 the path ends one level up; the big title names this page
  return '<nav class="at-trail" aria-label="Wine Guide path">' + t.map(function (x, n) {
    var label = x.t === 'home' ? '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.2L10 3l7 6.2"/><path d="M5 8v8.5h3.6v-4.8h2.8v4.8H15V8"/></svg><span class="at-thn">The Field Guide</span>' : esc(atTitle(x));
    return (n ? '<i aria-hidden="true">›</i>' : '') + (n === last ? '<b aria-current="page">' + label + '</b>' : '<button type="button" class="at-a' + (x.t === 'home' ? ' at-th' : '') + '"' + (x.t === 'home' ? ' aria-label="Wine Guide home"' : '') + ' data-atj=\'' + esc(JSON.stringify(x)) + '\'>' + label + '</button>');
  }).join('') + '</nav>';
}
/* go up the path: reuse the history entry when there is one */
function atJump(p) {
  var key = JSON.stringify(p), at = -1;
  for (var n = AT.stack.length - 1; n >= 0; n--) if (JSON.stringify(AT.stack[n]) === key) { at = n; break; }
  if (at >= 0) AT.stack = AT.stack.slice(0, at + 1); else if (p.t === 'home') AT.stack = [{ t: 'home' }]; else AT.stack.push(p);
  atSave(); atRender(false);
}
function atDisp(h) { return h.replace(/>[^<]+/g, function (t) { return t.replace(/\b(North|South)-(West|East)\b/g, function (m, x, y) { return x + y.toLowerCase(); }).replace(/\bSouth West France\b/g, 'Southwest France'); }); }   // v7.0 "Northwest Italy", as in the books
function atRender(fwd) {
  var el = $('atlas'); if (!el) return; atGrapes();
  var p = AT.stack[AT.stack.length - 1] || { t: 'home' }, home = p.t === 'home', prev = AT.stack.length > 1 ? AT.stack[AT.stack.length - 2] : null;
  var sub = p.t === 'grape' ? '' : p.t === 'app' ? '' : '';
  if (AT.ret && AT.stack.length < AT.ret.depth) AT.ret = null;   // v4.41 left the page you came to: the way back is the guide's own
  var ret = AT.ret && AT.stack.length === AT.ret.depth ? '<button type="button" class="at-backb" id="atRetB"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg><span>Back to ' + esc(AT.ret.label) + '</span></button>' : '';
  var back = ret ? ret : !home && prev ? '<button type="button" class="at-backb" id="atBackB" aria-label="Back to ' + esc(atTitle(prev)) + '"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg><span>Back to ' + atDisp('>' + esc(prev.t === 'home' ? 'The Field Guide' : atTitle(prev))).slice(1) + '</span></button>' : '';   // v4.28 back one step, wherever you came from
  el.innerHTML = '<div class="at-head' + (home ? ' home' : '') + '">' + back + '<div class="at-bar">' + (home ? '' : atDisp(atTrailHTML(p)) + '<button type="button" class="at-homeb" id="atHome" aria-label="Search the Wine Guide"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg></button>') + '</div>' +
    '<h2 class="at-title' + (p.t === 'grape' ? ' g-' + ((atGrape(p.k) || {}).c || '') : '') + '">' + atDisp('>' + esc(atTitle(p))).slice(1) + '</h2></div>' + sub +
    '<div class="at-page' + (fwd === true ? ' fwd' : fwd === false ? ' bck' : '') + '">' + atDisp(atBody(p)) + '</div><div id="atRes"></div>';
  window.scrollTo(0, 0); atMastH(); atStuck(); if (window.geoFill) geoFill(); if (window.geoThumbFill) geoThumbFill(); if (window.lnMapFill) lnMapFill();
}
/* v4.07 the path and the page's name stay pinned under the top bar while the page scrolls */
function atMastH() { var m = document.querySelector('.mast'); if (m) document.documentElement.style.setProperty('--masth', m.offsetHeight + 'px'); }
function atStuck() {
  var h = document.querySelector('#atlas .at-head'); if (!h || h.classList.contains('home')) return;
  var top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--masth')) || 0;
  var was = h.classList.contains('stuck');   // v4.12 the title stays in the pinned header, so its height never changes
  var on = document.body.getAttribute('data-view') === 'atlas' && window.scrollY > 4;
  if (on !== was) h.classList.toggle('stuck', on);
}
window.addEventListener('scroll', function () { if (document.body.getAttribute('data-view') === 'atlas') atStuck(); }, { passive: true });
window.addEventListener('resize', function () { atMastH(); atStuck(); });
function renderAtlas() { if (!AT.stack.length) atLoad(); atRender(); }
window.renderAtlas = renderAtlas;

/* ---------------------------------------------------------------- taps */
document.addEventListener('click', function (e) {
  if (!e.target.closest('#atlas')) return;
  var a = e.target.closest('[data-at]'); if (a) { try { atGo(JSON.parse(a.getAttribute('data-at'))); } catch (x) {} return; }
  var j = e.target.closest('[data-atj]'); if (j) { try { atJump(JSON.parse(j.getAttribute('data-atj'))); } catch (x) {} return; }
  if (e.target.closest('#atBack')) { atBack(); return; }
  if (e.target.closest('#atRetB')) { guideReturn(); return; }
  if (e.target.closest('#atBackB')) { atBack(); return; }
  if (e.target.closest('#atHome')) { AT.stack = [{ t: 'home' }].concat(AT.stack.filter(function (p) { return p.t !== 'home'; }).slice(-1)); AT.stack = [{ t: 'home' }]; atSave(); atRender(false); setTimeout(function () { var q = $('atQ'); if (q) q.focus(); }, 60); return; }
  var g = e.target.closest('[data-atg]'); if (g) { var v = g.getAttribute('data-atg').split(':'); if (v[0] === 'c') AT_GCOL = v[1]; else AT_GSORT = v[1]; atRender(); return; }
  var w = e.target.closest('[data-atw]'); if (w) { var wine = (window.ALL || []).filter(function (x) { return x.id === w.getAttribute('data-atw'); })[0]; if (wine && window.openCard) { setView('notebook'); openCard(wine); } return; }
});
document.addEventListener('input', function (e) {
  if (e.target.id !== 'atQ') return;
  var q = e.target.value, res = $('atRes'), pg = document.querySelector('#atlas .at-doors');
  clearTimeout(AT.qt); AT.qt = setTimeout(function () {
    res.innerHTML = atSearchHTML(q);
    $$('#atlas .at-doors, #atlas .at-k, #atlas .at-today, #atlas .at-src, #atlas .at-page > .at-row').forEach(function (x) { x.style.display = q.trim() ? 'none' : ''; });
  }, 90);
});
/* v4.12 maps come only from open boundary data (geomap.js); the v4.10 private D3 maps are cleared from this device */
/* v5.16 place content from the Field Guide book: region and sub-region pages, Diploma facts, key appellations */
function atPL(c) { return window.PLACE && PLACE[c] ? PLACE[c] : null; }
function atPLsub(c, r, s) { var P = atPL(c); return P && P.subs ? P.subs[r + '|' + s] || null : null; }
function atPLapp(i) { var r = D3G.rows[i], P = r ? atPL(atCountry(r)) : null; return P && P.apps ? P.apps[i] || null : null; }
function atSubPage(c, r, s) { var S = atPLsub(c, r, s); return !!(S && ((S.know && S.know.length) || (S.tables && S.tables.length))); }
function atKnowHTML(L, title, src) {
  if (!L || !L.length) return '';
  return '<section class="at-sec at-know"><h3>' + esc(title || 'Know this') + (src ? ' <span class="at-src">' + esc(src) + '</span>' : '') + '</h3><ul>' +
    L.map(function (x) { return '<li>' + (x[0] ? '<b>' + esc(x[0]) + '.</b> ' : '') + esc(x[1]) + '</li>'; }).join('') + '</ul></section>';
}
function atLabelsHTML(L, src) {
  if (!L || !L.length) return '';
  return '<section class="at-sec at-qual at-dl at-pknow"><h3>Know this' + (src ? ' <span class="at-src">' + esc(src) + '</span>' : '') + '</h3><dl>' +
    L.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></section>';
}
function atTablesHTML(T, open) {
  return (T || []).map(function (t, n) {
    var tb = '<div class="at-tbw"><table class="at-tb">' + (t.head ? '<thead><tr>' + t.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead>' : '') + '<tbody>' +
      (t.rows || []).map(function (r) { return '<tr>' + r.map(function (c, k) { return '<td>' + (k ? esc(c) : '<b>' + esc(c) + '</b>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    return '<details class="at-sec at-tbx"' + (open ? ' open' : '') + '><summary><h3>' + esc(t.title || 'At a glance') + (t.src ? ' <span class="at-src">' + esc(t.src) + '</span>' : '') + '</h3></summary>' +
      (t.lede ? '<p class="at-qn">' + esc(t.lede) + '</p>' : '') + tb + (t.note ? '<p class="at-qn">' + esc(t.note) + '</p>' : '') + '</details>';
  }).join('');
}
function atCountryIntroHTML(c) {                                // v5.16 the book's country overview, below the map and quality levels
  var P = atPL(c), K = P && P.country; if (!K) return '';
  var dl = function (t, L, src) { return L && L.length ? '<section class="at-qual at-dl"><h3 class="at-h">' + esc(t) + (src ? ' <span class="at-src">' + esc(src) + '</span>' : '') + '</h3><dl>' + L.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></section>' : ''; };
  var ul = function (t, L, src) { return L && L.length ? '<section class="at-qual at-know"><h3 class="at-h">' + esc(t) + (src ? ' <span class="at-src">' + esc(src) + '</span>' : '') + '</h3><ul>' + L.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' : ''; };
  var tl = K.history && K.history.length ? '<section class="at-qual at-tl"><h3 class="at-h">Four moments <span class="at-src">' + esc(K.src) + '</span></h3><ol>' + K.history.map(function (x) { return '<li><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></li>'; }).join('') + '</ol></section>' : '';
  var ex = (K.extra || []).map(function (x) {
    if (x.table) return '<section class="at-qual"><h3 class="at-h">' + esc(x.t) + ' <span class="at-src">' + esc(x.src) + '</span></h3>' + atTablesHTML([{ head: x.table.head, rows: x.table.rows }], true).replace(/^<details class="at-sec at-tbx" open><summary><h3>At a glance<\/h3><\/summary>/, '').replace(/<\/details>$/, '') + (x.table.note ? '<p class="at-qn">' + esc(x.table.note) + '</p>' : '') + '</section>';
    return dl(x.t, x.dl, x.src);
  }).join('');
  return '<div class="at-cbook">' + ul('Climate and site', K.know, K.src) + dl('Wine law', K.law, K.law_src) +
    (K.tiers ? atTierPyrHTML(K.tiers.t, K.tiers.T, K.tiers.note) : '') + ex + tl +
    ul('Business', K.business, K.src) + ul('In the vineyard and winery', K.winery, K.src) + '</div>';
}
function atGlance(c, rg) { var K = (atPL(c) || {}).country; if (!K || !K.glance) return null; var n = atNorm(rg); return K.glance.filter(function (g) { var m = atNorm(g[0]); return n === m || n.indexOf(m) === 0; })[0] || null; }
function atRegionIntroHTML(c, rg) {
  var P = atPL(c), R = P && P.regions ? P.regions[rg] : null; if (!R) return '';
  return '<p class="at-lede at-plede">' + esc(R.lede) + '</p>' + atKnowHTML(R.know, 'Know this', R.src) + atTablesHTML(R.tables);
}
function atSubHTML(c, rg, s) {
  var S = atPLsub(c, rg, s) || {}, mine = {};
  (window.ALL || []).forEach(function (w) { if (w.aRegion && window.d3RowOf) { var i = d3RowOf(w); if (i >= 0) mine[i] = (mine[i] || 0) + 1; } });
  var ids = []; atRows().forEach(function (r, i) { if (atCountry(r) === c && r[1] === rg && (r[2] || '') === s) ids.push(i); });
  return (S.lede ? '<p class="at-lede at-plede">' + esc(S.lede) + '</p>' : '') + atMapsHTML({ t: 'sub', c: c, r: rg, s: s }) + atLabelsHTML(S.know, S.src) + atTablesHTML(S.tables, true) +
    '<h3 class="at-h">Appellations in ' + esc(S.title || s) + '</h3><div class="at-list">' + atAppRows(ids, mine) + '</div>';
}
function atAppRows(ids, mine) {
  var key = ids.filter(function (i) { var a = atPLapp(i); return a && a.key; }), rest = ids.filter(function (i) { return key.indexOf(i) < 0; });
  return key.concat(rest).map(function (i) {
    var r = D3G.rows[i], a = atPLapp(i), gr = atRowGrapes(i).slice(0, 3).map(function (x) { var g = atGrape(x); return g ? g.n : (window.gName ? gName(x) : x); });
    return atRowBtn({ t: 'app', i: i }, r[4], [r[6], r[3], gr.join(', ')].filter(Boolean).join(' · '), (a && a.key ? '<span class="at-key">Key</span>' : '') + (mine[i] ? '<span class="at-mine">' + mine[i] + ' tasted</span>' : ''));
  }).join('');
}
function atMapsHTML(p) { return window.geoCardHTML ? geoCardHTML(p) : ''; }
function atAppMapsHTML(p) {                                    // v4.19 map beside the facts on a wide screen; the areas inside and your wines below
  var h = atAppHTML(p.i), mp = atMapsHTML(p), ph = atPhotoHTML(atPhotoOf(p)), cut = h.indexOf('<section class="at-sec">');   // v4.42 the photo sits under the name and badges
  if (ph) { if (cut < 0) h = ph + h; else { h = h.slice(0, cut) + ph + h.slice(cut); cut += ph.length; } }
  if (!mp) return h;
  if (cut < 0) return mp + h;
  var end = h.search(/<section class="at-sec (at-kids|at-you)">/); if (end < 0) end = h.length;
  return h.slice(0, cut) + '<div class="at-top2 at-app2">' + mp + '<div class="at-facts">' + h.slice(cut, end) + '</div></div>' + h.slice(end);
}   // the map sits just above the climate notes
(function () {
  try { if (localStorage.getItem('btn-maps-ix') === null) return; localStorage.removeItem('btn-maps-ix'); } catch (e) { return; }
  if (window.DB && DB.clear) DB.clear('maps').catch(function () {});
})();

/* from a wine's page in the Notebook: its appellation and grapes in the Atlas */
function atlasLinksHTML(w) {
  if (!window.D3G) return ''; var out = [];
  var ri = w.aRegion && window.d3RowOf ? d3RowOf(w) : -1; if (ri >= 0) out.push(['app', ri, D3G.rows[ri][4]]);
  if (w.aGrape && window.wGrapeKeys) wGrapeKeys(w.aGrape).forEach(function (k) { var g = atGrape(k); if (g && !out.some(function (o) { return o[1] === g.k; })) out.push(['grape', g.k, g.n]); });
  if (window.g2WineBlends) g2WineBlends(w).forEach(function (k) { var b = g2Blend(k); if (b) out.push(['blend', k, b.n]); });   // v7.0
  if (!out.length) return '';
  return '<div class="at-wl"><span>In the Wine Guide</span>' + out.map(function (o) { return '<button type="button" class="at-chip' + (o[0] === 'app' ? ' n' : '') + '" data-atopen=\'' + esc(JSON.stringify(o[0] === 'app' ? { t: 'app', i: o[1] } : { t: o[0], k: o[1] })) + '\'>' + esc(o[2]) + '</button>'; }).join('') + '</div>';
}
window.atlasLinksHTML = atlasLinksHTML;
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-atopen]'); if (!b) return;
  var p; try { p = JSON.parse(b.getAttribute('data-atopen')); } catch (x) { return; }
  if (window.sheet) sheet('cardSheet', false);
  if (!AT.stack.length) atLoad(); AT.stack = [{ t: 'home' }, p]; atSave(); setView('atlas');
});
/* v6.0 your record at an appellation, with a way into the Dashboard */
function atYouHTML(mine) {
  if (!mine.length) return '';
  var bl = mine.filter(function (w) { return window.isBlind && isBlind(w); }), named = 0, tried = 0;
  bl.forEach(function (w) { var p = window.wPts ? wPts(w) : []; if (p[2] !== null && p[2] !== undefined) { tried++; if (p[2] >= 1) named++; } });
  var bits = [mine.length + ' tasted', bl.length ? bl.length + ' blind' : 'none blind'];
  if (tried) bits.push('region named ' + named + ' of ' + tried);
  return '<div class="at-rec"><p>' + esc(bits.join(' · ')) + '</p><div class="at-recb"><button type="button" class="at-recl" data-atdash="db-diploma-coverage">Diploma coverage</button>' +
    (bl.length ? '<button type="button" class="at-recl" data-atdash="db-blind-accuracy">Blind accuracy</button>' : '') + '</div></div>';
}
document.addEventListener('click', function (e) {
  var d = e.target.closest('[data-atdash]'); if (!d) return;
  var id = d.getAttribute('data-atdash'); if (window.setView) setView('dash');
  setTimeout(function () { var t = document.getElementById(id); if (!t) return; if (t.classList.contains('shut')) { var f = t.querySelector('[data-db-fold]'); if (f) f.click(); }
    var m = document.querySelector('.mast'); window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - ((m && m.offsetHeight) || 0) - 12, behavior: 'smooth' }); }, 120);
});
/*build*/(window.__V = window.__V || {})['atlas'] = 'v7.0';
