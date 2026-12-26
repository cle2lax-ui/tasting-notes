/* v7.0 Wine Guide: full grape profiles, the Great Blends and Food and Wine, from The Wine Learner, Volume 2 (data in guidedata.js) */
"use strict";
function gtx(t) { return esc(t).replace(/&lt;(\/?)b&gt;/g, '<$1b>'); }                       // the few profiles with bold lead-ins
function g2x(k) { return (window.GG && GG[k]) || {}; }
function g2Sec(t, h, cls) { return h ? '<section class="at-sec' + (cls ? ' ' + cls : '') + '"><h3>' + t + '</h3>' + h + '</section>' : ''; }
function g2P(v) { return v ? '<p>' + gtx(v) + '</p>' : ''; }
function g2Blend(k) { return (window.GBL || []).filter(function (b) { return b.k === k; })[0] || null; }
var G2_PH = null;
function g2Photo(f) {
  if (!f) return null;
  if (!G2_PH) { G2_PH = {}; [window.ATLAS_PHOTOS, window.ATLAS_PHOTOS2, window.GPHOTO].forEach(function (L) { (L || []).forEach(function (p) { if (!G2_PH[p.f]) G2_PH[p.f] = p; }); }); }
  return G2_PH[f] || null;
}
var G2_BC = { r: 'Red', w: 'White', p: 'Rosé' };

/* ---------------- maps: where a grape leads, or a blend's home ---------------- */
var G2_MI = {};                                                        // the country picked on each page
function g2Maps(kind, k) {
  var x = kind === 'b' ? g2Blend(k) || {} : g2x(k), L = (x.m || []).map(function (m) { return Object.assign({}, m); });
  var big = { USA: 1, Canada: 1, Australia: 1 }, rg = function (i) { return D3G.rows[i] ? D3G.rows[i][1] : ''; };
  if (kind === 'g') Object.keys(x.l || {}).sort(function (a, b) { return x.l[b].length - x.l[a].length; }).forEach(function (c) {
    if (!GEO_CC[c]) return;
    if (!big[c]) { if (!L.some(function (m) { return m.c === c; })) L.push({ c: c, a: x.l[c], m: 1.2 }); return; }
    var by = {}; x.l[c].forEach(function (i) { (by[rg(i)] = by[rg(i)] || []).push(i); });         // a map per state or province: a whole continent is too wide to read
    var old = L.filter(function (m) { return m.c === c; }); L = L.filter(function (m) { return m.c !== c; }); var at = old.length ? Math.min(1, L.length) : L.length;
    var add = Object.keys(by).sort(function (a, b) { return by[b].length - by[a].length; }).map(function (r) { return { c: c, a: by[r], m: 1.2, rn: r }; });
    L = L.slice(0, at).concat(add, L.slice(at));
  });
  L.forEach(function (m) {                                             // chips name the country, or the region when a country has two maps
    var same = L.filter(function (y) { return y.c === m.c; }).length > 1, R = m.a.map(function (i) { return D3G.rows[i]; }).filter(Boolean);
    var one = function (k) { return R.length && R.every(function (r) { return r[k] && r[k] === R[0][k]; }) && !/^Regional|^-$/.test(R[0][k]) ? R[0][k] : ''; };
    m.n = m.rn ? m.rn : same ? one(2) || one(1) || m.c : m.c;
  });
  L.forEach(function (m, i) { if (L.some(function (y, j) { return j !== i && y.n === m.n; })) { var r = D3G.rows[m.a[0]]; m.n = r ? r[4] : m.n; } });
  return L.slice(0, 14);
}
function g2MapHTML(kind, k, title) {
  var L = g2Maps(kind, k); if (!L.length || !window.geoCardHTML) return '';
  var i = Math.min(G2_MI[kind + k] || 0, L.length - 1), m = L[i];
  return '<div class="g2-map" data-g2map="' + kind + ':' + esc(k) + '"><p class="at-k">' + esc(title) + '</p>' +
    (L.length > 1 ? '<div class="g2-tabs" role="tablist">' + L.map(function (y, j) { return '<button type="button" role="tab" aria-selected="' + (j === i) + '" class="' + (j === i ? 'on' : '') + '" data-g2m="' + j + '">' + esc(y.n) + '</button>'; }).join('') + '</div>' : '') +
    geoCardHTML({ t: 'set', c: m.c, g: kind, k: k, n: i }).replace('<p class="at-k">Map</p>', '') + '</div>';
}
function g2SetPlan(d, p) {                                             // called by geoPlan for { t: 'set' }
  var m = g2Maps(p.g, p.k)[p.n]; if (!m) return null;
  var col = p.g === 'b' ? (g2Blend(p.k) || {}).c : (atGrape(p.k) || {}).c, polysOf = {}, frame = null, seen = [];
  var have = m.a.filter(function (i) { return d.apps[i]; }).map(function (i) { return { r: D3G.rows[i], i: i }; });
  have = have.filter(function (x) { if (seen.indexOf(d.apps[x.i]) >= 0 && !(d.mk && d.mk[x.i])) return false; seen.push(d.apps[x.i]); return true; });
  have.forEach(function (x) { polysOf[x.i] = geoPolys(d.apps[x.i]); frame = geoBox(polysOf[x.i], frame); });
  var pts = m.p || [], isPt = function (n) { return pts.some(function (q) { return q[0] === n; }); };   // places inside one outline (the Douro's three subregions) get a dot each
  pts.forEach(function (q) { frame = geoBox([[[q[1] - 0.05, q[2] - 0.05], [q[1] + 0.05, q[2] + 0.05]]], frame); });
  if (m.b) frame = m.b.slice(); if (!frame) return null;
  var kx = Math.cos((frame[1] + frame[3]) / 2 * Math.PI / 180), min = Math.min(m.m || 1.2, 2.4), fw = (frame[2] - frame[0]) * kx, fh = frame[3] - frame[1];
  if (fw < min) { var gx = (min - fw) / kx / 2; frame[0] -= gx; frame[2] += gx; fw = min; }
  if (fh < min * 0.62) { var gy = (min * 0.62 - fh) / 2; frame[1] -= gy; frame[3] += gy; fh = min * 0.62; }
  var umb = {}; have.forEach(function (x) { var n = 0; have.forEach(function (y) { if (y !== x && d.lp[y.i] && (d.ar[y.i] || 0) < (d.ar[x.i] || 0) && geoInside([d.lp[y.i][0] / 1e4, d.lp[y.i][1] / 1e4], polysOf[x.i])) n++; }); if (n >= 2) umb[x.i] = 1; });
  var L0 = m.a.filter(function (i) { return d.apps[i]; }).map(function (i) { return { r: D3G.rows[i], i: i }; }).filter(function (x) { return !isPt(x.r[4]); }).map(function (x) { var q = (d.mk && d.mk[x.i]) || d.lp[x.i]; return q ? { i: x.i, t: x.r[4], lon: q[0] / 1e4, lat: q[1] / 1e4 } : null; }).filter(Boolean).concat(pts.map(function (q) { return { i: D3G.rows.findIndex(function (r) { return r[4] === q[0]; }), t: q[0], lon: q[1], lat: q[2] }; }));
  L0 = L0.filter(function (q) { return q.lon >= frame[0] && q.lon <= frame[2] && q.lat >= frame[1] && q.lat <= frame[3]; });
  var nums = L0.length > 1 && L0.length <= 26 ? L0.map(function (q, i) { q.n = i + 1; return q; }) : null;
  var miss = m.a.length - m.a.filter(function (i) { return d.apps[i]; }).length;
  return { solo: L0.length === 1, isPt: isPt, nums: nums, all: L0, set: col === 'w' ? 'gset gw' : 'gset', pts: pts, kids: {}, nk: 0, c: m.c, mode: 'set', cur: null, have: have, polysOf: polysOf, wide: function () { return false; }, umb: umb, frame: frame, tones: {}, keyOf: function () { return ''; },
    note: miss && !pts.length ? 'The open boundary data has no outline for ' + m.a.filter(function (i) { return !d.apps[i]; }).map(function (i) { return D3G.rows[i][4]; }).slice(0, 4).join(', ') + (miss > 4 ? ' and ' + (miss - 4) + ' more.' : '.') : '', aspect: Math.max(0.62, Math.min(1.15, fh / fw * 1.12)) };
}
function g2MapKey(pl) {                                                // the numbers, in order; every place opens its page
  if (pl.nums) return '<div class="g2-key">' + pl.nums.map(function (q) { var h = '<i>' + q.n + '</i>' + esc(q.t); return q.i >= 0 ? atLink({ t: 'app', i: q.i }, h, '') : '<span>' + h + '</span>'; }).join('') + '</div>';
  return pl.all.length > 26 ? '<p class="at-qn">' + pl.all.length + ' appellations. Tap the map for their names.</p>' : '';
}
function g2SetTitle(p) { var m = g2Maps(p.g, p.k)[p.n] || {}; return (p.g === 'b' ? (g2Blend(p.k) || {}).n : (atGrape(p.k) || {}).n) + ' · ' + (m.n || p.c); }
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-g2m]'); if (!b) return; var h = b.closest('[data-g2map]'), q = h.getAttribute('data-g2map').split(':'), key = q[0] + q.slice(1).join(':');
  G2_MI[key] = +b.getAttribute('data-g2m');
  var t = document.createElement('div'), sc = b.parentNode.scrollLeft; t.innerHTML = g2MapHTML(q[0], q.slice(1).join(':'), h.querySelector('.at-k').textContent); h.replaceWith(t.firstChild);
  var tb = document.querySelector('[data-g2map] .g2-tabs'); if (tb) tb.scrollLeft = sc; geoFill();
});

/* ---------------- small parts ---------------- */
function g2Season(s) {                                                 // budburst to ripening
  if (!s) return '';
  var B = ['Early', 'Mid', 'Late'], R = ['Early', 'Mid', 'Late', 'Very late'], a = 5 + s[0] * 14, z = 48 + s[1] * 15;
  return '<div class="g2-sea" role="img" aria-label="Budburst ' + B[s[0]].toLowerCase() + ', ripening ' + R[s[1]].toLowerCase() + '"><div class="g2-str"><i style="left:' + a + '%;width:' + (z - a) + '%"></i><b style="left:' + a + '%"></b><b class="h" style="left:' + z + '%"></b></div>' +
    '<div class="g2-sl"><span style="left:' + a + '%"><small>Budburst</small>' + B[s[0]] + '</span><span class="z" style="left:' + z + '%"><small>Ripening</small>' + R[s[1]] + '</span></div></div>';
}
function g2Ripe(n) { var o = null; (window.GRIPE || []).forEach(function (c) { if (c[2].indexOf(n) >= 0) o = [c[0], c[1]]; }); return o; }   // its place in the ripening grid
function g2CW(x) {
  var ok = function (v) { v = String(v || '').replace(/[ .]/g, '').toLowerCase(); return v && v !== 'n/a'; };
  if (!ok(x.cool) && !ok(x.warm)) return '';
  return '<div class="g2-cw">' + (ok(x.cool) ? '<div class="c"><b>Cooler</b><p>' + gtx(x.cool) + '</p></div>' : '') + (ok(x.warm) ? '<div class="w"><b>Warmer</b><p>' + gtx(x.warm) + '</p></div>' : '') + '</div>';
}
function g2Facts(f) { return f && f.length ? '<section class="at-sec g2-fx"><h3>Diploma facts</h3><dl>' + f.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></section>' : ''; }
function g2Bench(L, title, all) {                                      // benchmark appellations, a card each
  if (!L || !L.length) return '';
  var card = function (b) {
    var r = typeof b[0] === 'number' ? D3G.rows[b[0]] : null, nm = r ? r[4] : b[0], ct = r ? [r[2] && !/^Regional|^-$|^Subregions$/.test(r[2]) ? r[2] : r[1], atCountry(r)].filter(function (v, i, a) { return v && v !== nm && a.indexOf(v) === i; }).join(', ') : '';
    var h = '<b>' + esc(nm) + (r ? '<i aria-hidden="true">›</i>' : '') + '</b>' + (ct ? '<small>' + esc(ct) + '</small>' : '') + (b[3] ? '<span class="n">' + esc(b[3]) + '</span>' : '') + (b[2] ? '<span><em>Site</em>' + esc(b[2]) + '</span>' : '') + (b[4] ? '<span><em>Producers</em>' + esc(b[4]) + '</span>' : '');
    return r ? atLink({ t: 'app', i: b[0] }, h, 'g2-bc') : '<div class="g2-bc">' + h + '</div>';
  };
  var N = all || L.length <= 6 ? L.length : 4;
  return '<section class="at-sec g2-bench"><h3>' + title + '</h3><div class="g2-bl">' + L.slice(0, N).map(card).join('') + '</div>' +
    (N < L.length ? '<details class="g2-more"><summary><span class="o">Show ' + (L.length - N) + ' more</span><span class="c">Show fewer</span></summary><div class="g2-bl">' + L.slice(N).map(card).join('') + '</div></details>' : '') + '</section>';
}
function g2Food(n, kind) { return (window.GFW || []).filter(function (f) { return f[0] === n && (f[4] === 'b') === (kind === 'b'); })[0] || null; }
function g2FoodHTML(n, kind) {
  var f = g2Food(n, kind); if (!f) return '';
  return '<section class="at-sec g2-food"><h3>At the table</h3><p class="d">' + esc(f[1]) + '</p><p>' + esc(f[2]) + '</p><p><b>Also try</b> ' + esc(f[3]) + '.</p>' + atLink({ t: 'food' }, 'How pairing works ›', 'g2-lk') + '</section>';
}
var G2_PW = { Sancerre: 'Sauvignon Blanc', Marlborough: 'Sauvignon Blanc', Chablis: 'Chardonnay', 'Oaked Chardonnay': 'Chardonnay' };   // two pairs are one grape in two styles
function g2Pairs(n) { return (window.GPAIR || []).filter(function (p) { return (G2_PW[p[0]] || p[0]) === n || (G2_PW[p[1]] || p[1]) === n; }); }
function g2PairsHTML(n) {
  var L = g2Pairs(n); if (!L.length) return '';
  return '<section class="at-sec g2-conf"><h3>Commonly confused</h3>' + L.map(function (p) {
    var same = (G2_PW[p[0]] || p[0]) === (G2_PW[p[1]] || p[1]), o = (G2_PW[p[0]] || p[0]) === n ? p[1] : p[0], g = atGrape(o);
    return '<div class="g2-cf"><b>' + (same ? esc(p[0]) + ' or ' + esc(p[1]) : esc(p[0] === n || G2_PW[p[0]] === n ? p[0] : p[1]) + ' or ' + (g ? atLink({ t: 'grape', k: g.k }, esc(o), 'g2-in') : esc(o))) + '</b><p>' + esc(p[2]) + '</p></div>';
  }).join('') + '</section>';
}
/* the family: parents, offspring and mutations, read from the trees */
function g2Family(n) {
  var P = [], K = [], M = [], S = [];
  (window.GTREE || []).forEach(function (T) {
    var nm = function (a) { return T.N[a] ? T.N[a][2] : a; }, me = Object.keys(T.N).filter(function (a) { return nm(a) === n || (n === 'Petite Sirah' && /^Durif/.test(nm(a))); })[0]; if (!me) return;
    T.E.forEach(function (x) {
      if (x[0] === 'x') { if (x[3].indexOf(me) >= 0) P.push(nm(x[1]), nm(x[2])); if (x[1] === me || x[2] === me) x[3].forEach(function (c) { K.push(nm(c)); }); }
      if (x[0] === 'sp') { if (x[1] === me) x[2].forEach(function (c) { M.push(nm(c)); }); if (x[2].indexOf(me) >= 0) P.push('=' + nm(x[1])); }
      if (x[0] === 'rel' && (x[1] === me || x[2] === me)) S.push(nm(x[1] === me ? x[2] : x[1]));
    });
  });
  return { P: P, K: K, M: M, S: S };
}
function g2Gchip(n) { var g = atGrape(n.replace(/ · .*/, '')); return g ? atLink({ t: 'grape', k: g.k }, esc(n), 'at-chip ' + g.c) : '<span class="at-chip t">' + esc(n) + '</span>'; }
function g2FamilyHTML(n) {
  var F = g2Family(n), row = function (t, L) { return L.length ? '<div class="g2-fr"><span>' + t + '</span><div class="at-chips">' + L.filter(function (v, i, a) { return a.indexOf(v) === i; }).map(g2Gchip).join('') + '</div></div>' : ''; };
  var mut = F.P.filter(function (x) { return x.charAt(0) === '='; }).map(function (x) { return x.slice(1); }), par = F.P.filter(function (x) { return x.charAt(0) !== '='; });
  var h = row('Parents', par) + row('Mutation of', mut) + row('Mutations', F.M) + row('Offspring', F.K) + row('Close kin', F.S);
  return h ? '<section class="at-sec g2-fam"><h3>Family</h3>' + h + '</section>' : '';
}
function g2InBlends(n) {
  var g = atGrape(n); return (window.GBL || []).filter(function (b) { return b.roles.some(function (r) { var x = atGrape(r[0]); return x && g && x.k === g.k; }); });
}

/* ---------------- a grape's page ---------------- */
function g2GrapeHTML(k) {
  var g = atGrape(k); if (!g) return '<p class="at-lede">Not found.</p>';
  var x = g2x(g.k), d = atD3(g), me = atMyWinesOf(g), wide = '';
  if (d) {
    var byC = {}, order = [], lead = {}; d.lead.forEach(function (i) { lead[i] = 1; });
    d.any.slice().sort(function (a, b) { return (lead[b] ? 1 : 0) - (lead[a] ? 1 : 0) || (window.homeScore ? homeScore(b, g.dk) - homeScore(a, g.dk) : 0); }).forEach(function (i) { var c = atCountry(D3G.rows[i]); if (!byC[c]) { byC[c] = []; order.push(c); } byC[c].push(i); });
    wide = '<details class="at-sec at-tbx g2-all"' + (d.n <= 14 ? ' open' : '') + '><summary><h3>Every appellation that names it</h3></summary><p class="at-mute">Named in ' + d.n + ' appellation' + (d.n === 1 ? '' : 's') + (d.lead.length ? ', the lead grape in ' + d.lead.length : '') + '.</p>' +
      order.map(function (c) { return '<p class="at-ck">' + esc(c) + '</p><div class="at-chips">' + byC[c].map(function (i) { return atLink({ t: 'app', i: i }, esc(D3G.rows[i][4]), 'at-chip' + (lead[i] ? ' lead' : ' n')); }).join('') + '</div>'; }).join('') + '</details>';
  }
  var you = me.wines.length ? '<p>' + me.wines.length + ' wine' + (me.wines.length === 1 ? '' : 's') + ' in your Notebook' + (me.blind ? '; named it ' + me.named + ' of ' + me.blind + ' time' + (me.blind === 1 ? '' : 's') + ' blind' + (me.miss && me.named < me.blind ? ', most often mistaken for ' + esc(me.miss) : '') : '') + '.</p><div class="at-list">' + me.wines.slice(0, 12).map(atWineRow).join('') + '</div>' : '<p class="at-mute">No wines from this grape in your Notebook yet.</p>';
  var bl = g2InBlends(g.n), T = { M: 'Major variety', I: 'Important variety', S: 'Specialist variety' }[x.t] || '';
  return '<div class="at-hd"><span class="at-col ' + g.c + '">' + AT_COLS[g.c] + ' grape</span>' + (T ? '<span class="at-lv g2-tier">' + T + '</span>' : '') + (d ? '<span class="at-alt">In ' + d.n + ' D3 appellation' + (d.n === 1 ? '' : 's') + '</span>' : '') + '</div>' +
    (g.syn ? '<p class="at-syn"><b>Also called</b> ' + esc(g.syn) + '</p>' : '') +
    (x.h ? '<p class="g2-hook">' + esc(x.h) + '</p>' : '') +
    '<div class="g2-top">' + atPhotoHTML(g2Photo(x.ph)) + '<div class="g2-side">' + g2Sec('Typical structure', atStruct(g)) + g2Sec('Aromas and flavors', g2P(g.nose)) + '</div></div>' +
    g2CW(g) + (g.tip ? '<section class="at-sec at-tip"><h3>Blind-tasting tip</h3><p>' + gtx(g.tip) + '</p></section>' : '') +
    g2MapHTML('g', g.k, Object.keys(x.l || {}).length ? 'Where it leads' : 'Where it features') +
    '<div class="g2-cols">' + g2Sec('Origin', g2P(g.origin)) + g2Sec('In the vineyard', g2Season(x.s || g2Ripe(g.n)) + g2P(g.vine)) + g2Sec('Climate and soil', g2P(g.site)) + g2Sec('In the winery', g2P(g.making)) + g2Sec('Styles', g2P(g.styles)) + g2Sec('Around the world', g2P(g.where)) + '</div>' +
    g2Bench(x.b, x.b && x.b.some(function (b) { return b[1]; }) ? 'Benchmark appellations' : 'Where it features') + g2Facts(x.f) +
    '<div class="g2-cols">' + g2PairsHTML(g.n) + g2FoodHTML(g.n, 'g') + g2FamilyHTML(g.n) +
    (bl.length ? '<section class="at-sec"><h3>Plays a part in</h3><div class="at-chips">' + bl.map(function (b) { return atLink({ t: 'blend', k: b.k }, esc(b.n), 'at-chip g2-b'); }).join('') + '</div></section>' : '') + '</div>' +
    wide + atMBack({ t: 'grape', k: k }) + '<section class="at-sec at-you"><h3>Your tastings</h3>' + you + '</section>';
}

/* ---------------- the Great Blends ---------------- */
var G2_FAM = { gsm: 'srhone', bdx: 'bordeaux', bdxw: 'bdxblanc', rioja: 'rioja', champ: 'champagne', stus: 'bolgheri' };
function g2RowBlends(i) {                                              // the blends an appellation makes
  var r = D3G.rows[i]; if (!r) return []; var c = atCountry(r), g = r[9] || '', s = r[10] || '', n = r[4], out = [], bx = c === 'France' && r[1] === 'Bordeaux', rh = c === 'France' && r[1] === 'Rhône';
  if (bx && /Merlot|Cabernet/.test(g) && /red/i.test(s)) out.push('bordeaux');
  if (bx && /dry white/i.test(s)) out.push('bdxblanc');
  if (bx && /sweet/i.test(s) && /Sémillon/.test(g) && !/dry red/i.test(s)) out.push('sauternes');
  if (c === 'France' && r[1] === 'Champagne') out.push('champagne');
  if (rh && r[2] === 'Southern Rhône' && /Grenache/.test(g) && /red/i.test(s)) out.push('srhone');
  if (rh && (/Marsanne|Roussanne/.test(g) && /white/i.test(s) || n === 'Châteauneuf-du-Pape')) out.push('rhwhite');
  if (c === 'France' && /Provence/.test(r[1]) && /rosé/i.test(s)) out.push('provrose');
  if (c === 'Italy' && /^(Bolgheri|Toscana)/.test(n)) out.push('bolgheri');
  if (c === 'Spain' && /^Rioja/.test(n)) out.push('rioja');
  (window.GBL || []).forEach(function (b) { if (out.indexOf(b.k) < 0 && (b.b || []).some(function (y) { return y[0] === i; })) out.push(b.k); });
  if (c === 'Portugal' && /^(Port|Porto)\b/.test(n) && out.indexOf('port') < 0) out.push('port');
  return out;
}
function g2WineBlends(w) {                                             // the blends a wine in the Notebook belongs to
  var out = [], F = w.aGrape && window.grapeGroup ? grapeGroup(w.aGrape) : null, f = F && /^fam:/.test(F.key) ? G2_FAM[F.key.slice(4)] : '';
  var ri = w.aRegion && window.d3RowOf ? d3RowOf(w) : -1, L = ri >= 0 ? g2RowBlends(ri) : [], ty = String(w.type || '');
  if (f && !(f === 'champagne' && L.indexOf('champagne') < 0)) out.push(f);                  // the same three grapes elsewhere aren't Champagne
  L.forEach(function (k) {
    var want = { bordeaux: /red/i, srhone: /red/i, rioja: /red/i, bolgheri: /red/i, cape: /red/i, bdxblanc: /white/i, rhwhite: /white/i, sauternes: /white|sweet|dessert/i, provrose: /ros/i }[k];
    if ((k === 'cape' || k === 'port') && !f && F && F.keys.length < 2 && !/port|fortified/i.test(ty + ' ' + (w.aGrape || ''))) return;   // a single-grape wine from Stellenbosch is not a Cape blend
    if (want && ty && !want.test(ty)) return; if (k === 'bdxblanc' && /sweet/i.test(w.sweetness || '') && !/off|medium/i.test(w.sweetness)) return;
    if (out.indexOf(k) < 0) out.push(k);
  });
  return out;
}
function g2BlendRow(b) {
  var gs = b.roles.map(function (r) { return r[0]; }).filter(function (n) { return atGrape(n); }).slice(0, 3).join(', ');
  return atLink({ t: 'blend', k: b.k }, '<span class="at-dot ' + b.c + '"></span><span class="at-rt"><b>' + esc(b.n) + '</b><small>' + esc(b.wine + ' · ' + gs) + '</small></span><i aria-hidden="true">›</i>', 'at-row');
}
function g2BlendsHTML(bare) {
  return (bare ? '' : '<p class="at-lede">Eleven wines that are more than the sum of their grapes: what goes in, what each grape brings, and where they are made.</p>') +
    '<div class="g2-bg">' + (window.GBL || []).map(function (b) {
      var ph = g2Photo(b.ph); return atLink({ t: 'blend', k: b.k }, (ph ? '<img src="photos/' + esc(ph.f) + '" alt="" loading="lazy" decoding="async">' : '') + '<span class="tx"><small>' + esc(b.wine) + '</small><b>' + esc(b.n) + '</b><span>' + esc(b.roles.map(function (r) { return r[0]; }).filter(function (n) { return n !== 'White grapes'; }).slice(0, 3).join(' · ')) + '</span></span>', 'g2-bt');
    }).join('') + '</div>';
}
function g2ShareHTML(b) {
  var T = ['s1', 's2', 's3', 's4'], h = '';
  if (b.bars) h = '<div class="g2-stk" aria-hidden="true">' + b.bars.map(function (x, i) { return '<i class="' + T[i] + '" style="flex:' + x[1] + '"></i>'; }).join('') + '</div><ul class="g2-sh">' + b.bars.map(function (x, i) { return '<li><i class="' + T[i] + '"></i><b>' + esc(x[0]) + '</b><em>' + x[1] + '%</em></li>'; }).join('') + '</ul>';
  else if (b.rules) h = '<div class="g2-ru">' + b.rules.map(function (x) { return '<div><b>' + esc(x[0]) + '</b><em>' + esc(x[3]) + '</em><span><i class="' + b.c + '" style="left:' + x[1] + '%;width:' + Math.max(2, x[2] - x[1]) + '%"></i></span></div>'; }).join('') + '</div>';
  else return '<p>No minimum shares are set. Many old vineyards are field blends, with all the varieties picked and fermented together.</p>';
  return h + (b.cap ? '<p class="at-qn">' + esc(b.cap) + (b.src ? ' <span class="at-src">' + esc(b.src) + '</span>' : '') + '</p>' : '');
}
function g2BlendHTML(k) {
  var b = g2Blend(k); if (!b) return '<p class="at-lede">Not found.</p>';
  var mine = (window.ALL || []).filter(function (w) { return g2WineBlends(w).indexOf(k) >= 0; });
  var st = b.c === 'r' ? b : Object.assign({}, b);
  return '<div class="at-hd"><span class="at-col ' + (b.c === 'w' ? 'w' : 'r') + '">' + esc(b.wine) + '</span><span class="at-lv g2-tier">Great blend</span></div>' +
    (b.syn ? '<p class="at-syn"><b>GSM</b> stands for ' + esc(b.syn.replace(/, ([^,]+)$/, ', and $1')) + '.</p>' : '') +
    '<p class="g2-hook">' + esc(b.hook) + '</p>' +
    '<div class="g2-top">' + atPhotoHTML(g2Photo(b.ph)) + '<div class="g2-side">' + g2Sec('Share of the blend', g2ShareHTML(b), 'g2-share') + '</div></div>' +
    '<section class="at-sec g2-roles"><h3>What each grape brings</h3><div class="g2-rl">' + b.roles.map(function (r) { var g = atGrape(r[0]); return '<div class="' + (g ? g.c : '') + '"><b>' + (g ? atLink({ t: 'grape', k: g.k }, esc(r[0]) + ' ›', 'g2-in') : esc(r[0])) + '</b><p>' + esc(r[1]) + '</p></div>'; }).join('') + '</div></section>' +
    '<div class="g2-cols">' + g2Sec('Typical structure', atStruct(st)) + g2Sec('Aromas and flavors', g2P(b.nose)) + '</div>' + g2CW(b) +
    '<section class="at-sec at-tip"><h3>Blind-tasting tip</h3><p>' + esc(b.tip) + '</p></section>' +
    g2MapHTML('b', k, b.where) +
    '<div class="g2-cols">' + g2Sec('Site and soils', g2P(b.site)) + g2Sec('Winemaking', g2P(b.making)) + g2Sec('Styles', g2P(b.styles)) + g2FoodHTML(b.n, 'b') + '</div>' +
    g2Bench(b.b, k === 'port' ? 'The three subregions' : 'Benchmark appellations', 1) + g2Facts(b.f) +
    '<section class="at-sec at-you"><h3>Your tastings</h3>' + (mine.length ? '<p>' + mine.length + ' wine' + (mine.length === 1 ? '' : 's') + ' in your Notebook.</p><div class="at-list">' + mine.slice(0, 12).map(atWineRow).join('') + '</div>' : '<p class="at-mute">No wines of this kind in your Notebook yet.</p>') + '</section>';
}
function g2AppBlendHTML(i) {                                           // on an appellation's page
  var L = g2RowBlends(i).map(g2Blend).filter(Boolean); if (!L.length) return '';
  return '<section class="at-sec"><h3>Great blend' + (L.length > 1 ? 's' : '') + '</h3><div class="at-chips">' + L.map(function (b) { return atLink({ t: 'blend', k: b.k }, esc(b.n), 'at-chip g2-b'); }).join('') + '</div></section>';
}

/* ---------------- Food and Wine ---------------- */
var G2_FD = 'all', G2_FQ = '';
var G2_PIC = [   // one small drawing per rule, in the order of the rules
  '<path d="M12 4v15M7 19h10M5 8h14"/><path d="M5 8l-2.5 5h5zM19 8l-2.5 5h5z"/>',
  '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15M5.5 8.2l13 7.6M18.5 8.2l-13 7.6"/>',
  '<path d="M5 14c0-5 4-9 9-9 3 0 5 2 5 4.5 0 3-3 3.5-4 5.500s-2 4-5 4-5-2-5-5z"/><circle cx="14.5" cy="9" r="1.8"/>',
  '<path d="M9 8h6l1.5 12h-9z"/><path d="M9.5 8c0-2.5 1-4 2.5-4s2.5 1.5 2.5 4"/><path d="M11 6h.01M13 6h.01M12 4.800h.01"/>',
  '<path d="M4 19h16M6 19v-6h12v6"/><path d="M6 15.500c2 1.5 4-1.5 6 0s4-1.5 6 0"/><path d="M12 13V9"/><path d="M12 5c1.2 1.4 1.2 2.6 0 3.2-1.2-.6-1.2-1.8 0-3.200z"/>',
  '<path d="M7 7c5 0 9 3 11 11-8 1-13-3-13-8 0-1.5.8-3 2-3z"/><path d="M7 7c0-2 1-3 3-3.5"/>'];
function g2FoodList() {
  var q = atNorm(G2_FQ), L = (window.GFW || []).filter(function (f) { return (G2_FD === 'all' || f[4] === G2_FD) && (!q || q.split(' ').every(function (t) { return (' ' + atNorm(f[0] + ' ' + f[1] + ' ' + f[2] + ' ' + f[3])).indexOf(' ' + t) >= 0; })); });
  if (!L.length) return '<p class="at-mute at-none">No pairing mentions “' + esc(G2_FQ) + '”.</p>';
  return '<div class="g2-fl">' + L.map(function (f) {
    var b = f[4] === 'b' ? (window.GBL || []).filter(function (x) { return x.n === f[0]; })[0] : null, g = b ? null : atGrape(f[0]), p = b ? { t: 'blend', k: b.k } : { t: 'grape', k: g ? g.k : '' }, c = b ? b.c : g ? g.c : '';
    return atLink(p, '<span class="w"><i class="at-dot ' + c + '"></i>' + esc(f[0]) + '</span><b>' + esc(f[1]) + '</b><span class="y">' + esc(f[2]) + '</span><span class="a"><em>Also try</em>' + esc(f[3]) + '</span>', 'g2-fc');
  }).join('') + '</div>';
}
function g2FoodPage() {
  var seg = function (v, l) { return '<button type="button" class="opt' + (G2_FD === v ? ' on' : '') + '" data-g2f="' + v + '">' + l + '</button>'; };
  return '<p class="at-lede">Pairing works on structure first and flavor second. Six rules explain most classic matches; the list applies them to the major grapes and the Great Blends.</p>' +
    '<div class="g2-pr">' + (window.GPR || []).map(function (r, i) { return '<div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (G2_PIC[i] || '') + '</svg><b>' + esc(r[0]) + '</b><p>' + esc(r[1]) + '</p></div>'; }).join('') + '</div>' +
    '<h3 class="at-h">Classic pairings</h3>' +
    '<div class="at-search g2-fs"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg><input type="search" id="g2Fq" placeholder="A dish or a wine: lamb, oysters, Riesling" value="' + esc(G2_FQ) + '" autocomplete="off" autocapitalize="off" spellcheck="false"></div>' +
    '<div class="at-tools"><div class="seg">' + seg('all', 'All') + seg('r', 'Red') + seg('w', 'White') + seg('b', 'Blends') + '</div></div><div id="g2Fl">' + g2FoodList() + '</div>';
}
document.addEventListener('click', function (e) { var b = e.target.closest('[data-g2f]'); if (!b) return; G2_FD = b.getAttribute('data-g2f'); b.parentNode.querySelectorAll('.opt').forEach(function (x) { x.classList.toggle('on', x === b); }); $('g2Fl').innerHTML = g2FoodList(); });
document.addEventListener('input', function (e) { if (e.target.id !== 'g2Fq') return; G2_FQ = e.target.value; $('g2Fl').innerHTML = g2FoodList(); });
/*build*/(window.__V = window.__V || {})['guide2'] = 'v7.3.1';
