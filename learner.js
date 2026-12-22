/* v5.18 Wine Learner: Daily 5, Guess the Region and True or False, built from the Wine Guide's places and the Field Guide's Diploma facts.
   Progress stays on this device (localStorage 'btn-learn'). */
var LQ = null;   // the quiz in progress: {m, qs, k, score, pts, log}
var LN_SPAN = /(^| )Zone$|^South Eastern Australia$/;   // v6.2 zones and multi-state GIs overlap the states
function lnStore() { var s = recall('btn-learn') || {}; s.d = s.d || {}; s.tf = s.tf || [0, 0]; s.gr = s.gr || [0, 0, 0]; return s; }
function lnSave(s) { store('btn-learn', s); }
function lnRng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function lnPick(L, R) { return L[Math.floor(R() * L.length)]; }
function lnShuffle(L, R) { L = L.slice(); for (var i = L.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = L[i]; L[i] = L[j]; L[j] = t; } return L; }
function lnStreak(s) { var n = 0, d = atDayNo(); if (!(d in s.d)) d--; while (d in s.d) { n++; d--; } return n; }

/* ---------------- Guess the Region: three clues, then the map ---------------- */
var LN_COMMON = { cote: 1, cotes: 1, saint: 1, sainte: 1, grand: 1, premier: 1, valley: 1, valle: 1, coteaux: 1, chateau: 1, villages: 1, superieur: 1, region: 1, monte: 1, terra: 1, alta: 1, south: 1, north: 1, central: 1, upper: 1, lower: 1, middle: 1, river: 1, bassa: 1, colli: 1 };
function lnRedact(t, r) {
  var names = [r[4]].concat(r[5] || []), toks = [];
  names.forEach(function (n) { String(n).split(/[\s\-–’']+/).forEach(function (w) { var a = atNorm(w); if (w.length >= 4 && !LN_COMMON[a] && /^[A-ZÀ-Ý]/.test(w)) toks.push(w); }); });
  var q = function (n) { return String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }, sfx = '(er|ese|ais|aise|ois|oise|ian)?';
  names.sort(function (a, b) { return b.length - a.length; }).forEach(function (n) { t = t.replace(new RegExp(q(n) + sfx, 'gi'), '———'); });
  toks.sort(function (a, b) { return b.length - a.length; }).forEach(function (n) { t = t.replace(new RegExp('(?<![A-Za-zÀ-ÿ])' + q(n) + sfx, 'g'), '———'); });   // single words only when capitalized: "Long Island" leaves "long season" alone
  return t;
}
function lnClueRow(i) {
  var r = D3G.rows[i]; if (!r || !r[7] || !r[8] || !r[9]) return null;
  var a = window.atPLapp ? atPLapp(i) : null, fact = a && a.fx && a.fx.length ? a.fx[0] : (/^Not covered/i.test(r[11] || '') ? '' : String(r[11] || '').split(/;\s*/)[0]);
  var c = [['Climate and soil', r[7] + '. ' + r[8]], ['Grapes and styles', r[9] + (r[10] ? '. ' + r[10] : '')]];
  if (fact) c.push(['A Diploma fact', fact]);
  c = c.map(function (x) { return [x[0], lnRedact(x[1], r)]; });
  return c.length === 3 && c.every(function (x) { return x[1].replace(/———/g, '').length > 12; }) ? c : null;
}
function lnGuess(R, only) {
  var rows = atRows();
  for (var tries = 0; tries < 60; tries++) {
    var i = only ? lnPick(only, R) : Math.floor(R() * rows.length), r = rows[i], clues = lnClueRow(i); if (!clues || LN_SPAN.test(r[4])) continue;
    var c = atCountry(r), pool = []; rows.forEach(function (x, j) { if (j !== i && atCountry(x) === c && x[4] !== r[4] && atNorm(x[4]).indexOf(atNorm(r[4])) < 0 && atNorm(r[4]).indexOf(atNorm(x[4])) < 0 && !LN_SPAN.test(x[4])) pool.push(j); });
    if (pool.length < 3) continue;
    var same = pool.filter(function (j) { return rows[j][1] === r[1]; }), opts = lnShuffle(same, R).slice(0, 2);   // two from the same region make it a real choice
    lnShuffle(pool, R).forEach(function (j) { if (opts.length < 3 && opts.indexOf(j) < 0) opts.push(j); });
    return { k: 'gr', i: i, clues: clues, opts: lnShuffle(opts.concat([i]), R), shown: 1 };
  }
  return null;
}

/* ---------------- True or False: Diploma facts, one number changed when false ---------------- */
function lnFacts() {
  if (lnFacts.L) return lnFacts.L; var L = [];
  Object.keys(window.PLACE || {}).forEach(function (c) {
    var P = PLACE[c];
    Object.keys(P.apps || {}).forEach(function (i) { var a = P.apps[i], r = D3G.rows[+i]; if (r && a.fx) a.fx.forEach(function (f) { L.push({ s: r[4], t: f, p: { t: 'app', i: +i }, src: a.tag || 'D3' }); }); });
    Object.keys(P.regions || {}).forEach(function (rg) { (P.regions[rg].know || []).forEach(function (k) { L.push({ s: rg, t: (k[0] ? k[0] + '. ' : '') + k[1], p: { t: 'region', c: c, r: rg }, src: P.regions[rg].src || 'D3' }); }); });
    Object.keys(P.subs || {}).forEach(function (k) { var S = P.subs[k], q = k.split('|'); (S.know || []).forEach(function (x) { L.push({ s: S.title || q[1], t: x[1], p: { t: 'sub', c: c, r: q[0], s: q[1] }, src: S.src || 'D3' }); }); });
    var K = P.country; if (K) (K.law || []).forEach(function (x) { L.push({ s: c + ' · ' + x[0], t: x[1], p: { t: 'country', c: c }, src: K.law_src || 'D3' }); });
  });
  var whole = function (t) { return /^[A-ZÀ-Ý0-9“]/.test(t) && (t.match(/\(/g) || []).length === (t.match(/\)/g) || []).length && !/\(e\.g\.?$|[,;:(]$/.test(t.trim()); };
  return (lnFacts.L = L.filter(function (f) { return f.t && f.t.length > 25 && f.t.length < 260 && whole(f.t); }));
}
function lnNums(t) {   // numbers that can be changed safely: not in a range, a ratio or a chapter reference, and not repeated
  var out = [], rx = /\d[\d,]*(\.\d+)?/g, m;
  while ((m = rx.exec(t))) {
    var a = t.charAt(m.index - 1), b = t.charAt(m.index + m[0].length), raw = m[0].replace(/,$/, '');
    if (/[–\-\/.×xA-Za-z]/.test(a) || /[–\-\/×]/.test(b) || /^[–\-\/]\d/.test(t.slice(m.index + raw.length, m.index + raw.length + 2))) continue;
    if (/(ch\.|D\d|Zone|°C)\s*$/i.test(t.slice(Math.max(0, m.index - 5), m.index))) continue;
    if (t.split(raw).length > 2 || /^s\b/.test(t.slice(m.index + raw.length))) continue;   // no repeats, no decades ("1980s")
    out.push({ at: m.index, raw: raw, n: parseFloat(raw.replace(/,/g, '')) });
  }
  return out;
}
function lnChange(x, t, R) {
  var n = x.n, pct = t.charAt(x.at + x.raw.length) === '%', yr = !pct && n >= 1100 && n <= 2030 && x.raw.indexOf(',') < 0 && Math.round(n) === n, v;
  if (yr) v = n + (R() < 0.5 ? -1 : 1) * (20 + Math.floor(R() * 40)); if (yr && v > 2025) v = n - 30 - Math.floor(R() * 30);
  else if (!yr) {
    var cand = n <= 3 ? [n + 2, n + 3] : [Math.round(n * 1.5), Math.round(n * 0.6), Math.round(n * 2)];
    cand = cand.filter(function (c) { return c > 0 && c !== n && Math.abs(c - n) >= Math.max(2, n * 0.3) && (!pct || c <= 95); });
    if (!cand.length) return null; v = lnPick(cand, R);
    if (n >= 1000) v = Math.round(v / 100) * 100;
  }
  var s = x.raw.indexOf(',') >= 0 ? v.toLocaleString('en-US') : String(v);
  return t.slice(0, x.at) + s + t.slice(x.at + x.raw.length);
}
function lnMember(R) {   // works for every country: does this place belong to that region?
  var rows = atRows();
  for (var tries = 0; tries < 40; tries++) {
    var i = Math.floor(R() * rows.length), r = rows[i], c = atCountry(r); if (r[4] === r[1] || LN_SPAN.test(r[4]) || LN_SPAN.test(r[1])) continue;   // v6.2 zones and multi-state GIs overlap the states, so 'is it in X' has no clean answer
    var regs = []; rows.forEach(function (x) { if (atCountry(x) === c && regs.indexOf(x[1]) < 0 && !LN_SPAN.test(x[1])) regs.push(x[1]); });
    if (regs.length < 2 || rows.some(function (x, j) { return j !== i && x[4] === r[4]; })) continue;
    var tr = R() < 0.5, rg = tr ? r[1] : lnPick(regs.filter(function (g) { return g !== r[1]; }), R);
    var say = function (g) { return r[4] + ' is in ' + g + ' (' + c + ').'; };
    return { k: 'tf', s: 'Where it is', t: say(rg), ok: tr, fix: tr ? '' : say(r[1]), p: { t: 'app', i: i }, src: 'Wine Guide' };
  }
  return null;
}
function lnTF(R) {
  if (R() < 0.2) { var m = lnMember(R); if (m) return m; }
  var L = lnFacts(); if (!L.length) return lnMember(R);
  for (var tries = 0; tries < 50; tries++) {
    var f = lnPick(L, R), nums = lnNums(f.t), wantF = R() < 0.5;
    if (!nums.length) continue;   // only statements with a number to check, so a true one can't be spotted by having none
    if (!wantF) return { k: 'tf', s: f.s, t: f.t, ok: true, p: f.p, src: f.src };
    if (!nums.length) continue;
    var ch = lnChange(lnPick(nums, R), f.t, R); if (!ch || ch === f.t) continue;
    return { k: 'tf', s: f.s, t: ch, ok: false, fix: f.t, p: f.p, src: f.src };
  }
  return lnMember(R);
}

/* ---------------- the quiz ---------------- */
function lnStart(m) {
  var day = m === 'daily', R = day ? lnRng(atDayNo() * 2654435761) : Math.random, qs = [];
  var plan = day ? ['gr', 'tf', 'gr', 'tf', 'tf'] : m === 'gr' ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0].map(function () { return 'gr'; }) : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0].map(function () { return 'tf'; });
  plan.forEach(function (k) { var q = k === 'gr' ? lnGuess(R) : lnTF(R); if (q) qs.push(q); });
  LQ = { m: m, qs: qs, k: 0, score: 0, pts: 0, log: [] };
}
function lnTitle(m) { return { daily: 'Daily 5', gr: 'Guess the Region', tf: 'True or False' }[m] || 'Wine Learner'; }
function lnQuizHTML(p) {
  var s = lnStore(), today = s.d[atDayNo()];
  if (p.m === 'daily' && today && (!LQ || LQ.m !== 'daily')) return '<div class="ln-done"><p class="ln-big">' + today.s + ' of ' + today.n + '</p><p class="at-lede">Today’s Daily 5 is done. A new set arrives at 7 am.</p>' + lnStreakHTML(s) + atLink({ t: 'learn' }, 'Back to Wine Learner', 'ln-btn ln-btn2') + '</div>';
  if (!LQ || LQ.m !== p.m) lnStart(p.m);
  return '<div id="lnBox">' + lnQHTML() + '</div>';
}
function lnQHTML() {
  var Q = LQ; if (!Q.qs.length) return '<p class="at-lede">No questions could be built from the guide yet.</p>';
  if (Q.k >= Q.qs.length) return lnEndHTML();
  var q = Q.qs[Q.k], prog = '<div class="ln-prog"><span>' + lnTitle(Q.m) + ' · ' + (Q.k + 1) + ' of ' + Q.qs.length + '</span><i style="width:' + (Q.k / Q.qs.length * 100) + '%"></i></div>';
  if (q.k === 'gr') {
    var clues = q.clues.slice(0, q.shown).map(function (c, n) { return '<div class="ln-clue"><small>Clue ' + (n + 1) + ' · ' + esc(c[0]) + '</small><p>' + esc(c[1]).replace(/———/g, '<i class="ln-red">———</i>') + '</p></div>'; }).join('');
    var map = q.shown >= 3 || q.done ? '<div class="ln-map" data-lnmap="' + q.i + '"></div>' : '';
    var opts = q.opts.map(function (j) {
      var r = D3G.rows[j], cls = q.done ? (j === q.i ? ' ok' : j === q.pick ? ' no' : ' off') : '';
      return '<button type="button" class="ln-opt' + cls + '" data-lq="g:' + j + '"' + (q.done ? ' disabled' : '') + '><b>' + esc(r[4]) + '</b><small>' + esc(r[1]) + '</small></button>';
    }).join('');
    var more = !q.done && q.shown < 3 ? '<button type="button" class="ln-more" data-lq="more">Another clue <small>(' + (3 - q.shown) + ' left, fewer points)</small></button>' : '';
    var after = q.done ? '<div class="ln-fb ' + (q.pick === q.i ? 'ok' : 'no') + '"><b>' + (q.pick === q.i ? 'Right · ' + q.got + ' point' + (q.got === 1 ? '' : 's') : 'Not quite') + '</b><span>It’s ' + esc(D3G.rows[q.i][4]) + ', ' + esc(D3G.rows[q.i][1]) + ', ' + esc(atCountry(D3G.rows[q.i])) + '.</span>' + atLink({ t: 'app', i: q.i }, 'Open ' + esc(D3G.rows[q.i][4]) + ' ›', 'ln-go') + '</div>' + lnNextBtn() : '';
    return prog + '<h3 class="ln-q">Which place is this?</h3><p class="ln-c">In ' + esc(atCountry(D3G.rows[q.i])) + '</p>' + clues + map + more + '<div class="ln-opts">' + opts + '</div>' + after;
  }
  var ans = q.done ? '<div class="ln-fb ' + (q.pick === q.ok ? 'ok' : 'no') + '"><b>' + (q.pick === q.ok ? 'Right' : 'Not quite') + ' · it’s ' + (q.ok ? 'true' : 'false') + '</b>' + (q.ok ? '' : '<span>Actually: ' + esc(q.fix) + '</span>') + atLink(q.p, 'Open ' + esc(atTitle(q.p)) + ' ›', 'ln-go') + '</div>' + lnNextBtn() : '';
  return prog + '<h3 class="ln-q">True or false?</h3><div class="ln-stmt"><small>' + esc(q.s) + ' <span class="at-src">' + esc(q.src) + '</span></small><p>' + esc(q.t) + '</p></div>' +
    '<div class="ln-tf">' + [true, false].map(function (v) { var cls = q.done ? (v === q.ok ? ' ok' : v === q.pick ? ' no' : ' off') : ''; return '<button type="button" class="ln-opt' + cls + '" data-lq="t:' + (v ? 1 : 0) + '"' + (q.done ? ' disabled' : '') + '><b>' + (v ? 'True' : 'False') + '</b></button>'; }).join('') + '</div>' + ans;
}
function lnNextBtn() { return '<button type="button" class="ln-btn" data-lq="next">' + (LQ.k + 1 >= LQ.qs.length ? 'See your score' : 'Next question') + '</button>'; }
function lnEndHTML() {
  var Q = LQ, n = Q.qs.length, right = Q.log.filter(function (x) { return x.ok; }).length, s = lnStore();
  if (!Q.saved) {
    Q.saved = 1;
    Q.qs.forEach(function (q) { if (q.k === 'tf') { s.tf[1]++; if (q.pick === q.ok) s.tf[0]++; } else { s.gr[1]++; if (q.pick === q.i) { s.gr[0]++; s.gr[2] += q.got; } } });
    if (Q.m === 'daily' && !s.d[atDayNo()]) s.d[atDayNo()] = { s: right, n: n };
    var b = 'b' + Q.m; s[b] = Math.max(s[b] || 0, right); lnSave(s);
  }
  var miss = Q.qs.filter(function (q) { return q.k === 'tf' ? q.pick !== q.ok : q.pick !== q.i; });
  return '<div class="ln-done"><p class="ln-big">' + right + ' of ' + n + '</p><p class="at-lede">' + (right === n ? 'A perfect round.' : right >= n * 0.7 ? 'Strong work.' : 'Worth another look at the places below.') + '</p>' +
    (Q.m === 'daily' ? lnStreakHTML(s) : '') +
    (miss.length ? '<h3 class="at-h">Review</h3><div class="at-list">' + miss.map(function (q) { var p = q.k === 'tf' ? q.p : { t: 'app', i: q.i }; return atRowBtn(p, atTitle(p), q.k === 'tf' ? (q.ok ? 'This one was true' : q.fix) : 'Guess the Region'); }).join('') + '</div>' : '') +
    '<div class="ln-end">' + (Q.m !== 'daily' ? '<button type="button" class="ln-btn" data-lq="again">Play another round</button>' : '') + atLink({ t: 'learn' }, 'Back to Wine Learner', 'ln-btn ln-btn2') + '</div></div>';
}
function lnStreakHTML(s) { var k = lnStreak(s); return k ? '<p class="ln-streak"><b>' + k + '</b> day' + (k === 1 ? '' : 's') + ' in a row</p>' : ''; }
function lnMapFill() {   // the place highlighted within its whole region, so the shape of the region is part of the clue
  Array.prototype.forEach.call(document.querySelectorAll('[data-lnmap]'), function (el) {
    if (el.getAttribute('data-done')) return; el.setAttribute('data-done', '1');
    var i = +el.getAttribute('data-lnmap'), r = D3G.rows[i], c = atCountry(r); if (!window.geoLoad) { el.remove(); return; }
    geoLoad(c).then(function (d) {
      if (!el.isConnected) return; if (!d) { el.remove(); return; }
      var pl = geoPlan(d, { t: 'region', c: c, r: r[1] });
      if (pl && d.apps[i] && !(d.mk && d.mk[i])) { pl.cur = String(i); if (!pl.polysOf[i]) pl.polysOf[i] = geoPolys(d.apps[i]); var cb = geoBox(pl.polysOf[i]); pl.frame = geoBox([[[cb[0], cb[1]], [cb[2], cb[3]]]], pl.frame && pl.frame.length ? pl.frame : null); }
      else pl = geoPlan(d, { t: 'app', i: i });
      if (!pl || !pl.frame || !pl.frame.length) { el.remove(); return; }
      el.innerHTML = geoThumbSVG(d, pl, Math.round(el.clientWidth || 340), Math.round(el.clientHeight || 190));
    });
  });
}
function lnPaint() { var b = document.getElementById('lnBox'); if (b) { b.innerHTML = lnQHTML(); lnMapFill(); } }
document.addEventListener('click', function (e) {
  var a = e.target.closest('[data-lq]'); if (!a || !LQ) return;
  var v = a.getAttribute('data-lq'), q = LQ.qs[LQ.k];
  if (v === 'next') { LQ.k++; lnPaint(); window.scrollTo(0, 0); return; }
  if (v === 'again') { lnStart(LQ.m); lnPaint(); window.scrollTo(0, 0); return; }
  if (!q || q.done) return;
  if (v === 'more') { q.shown = Math.min(3, q.shown + 1); lnPaint(); return; }
  if (v.charAt(0) === 'g') { q.pick = +v.slice(2); q.done = 1; q.got = q.pick === q.i ? 4 - q.shown : 0; LQ.log.push({ ok: q.pick === q.i }); }
  if (v.charAt(0) === 't') { q.pick = v.slice(2) === '1'; q.done = 1; LQ.log.push({ ok: q.pick === q.ok }); }
  lnPaint();
});

/* ---------------- the Wine Learner home ---------------- */
function lnHomeHTML() {
  LQ = null;
  var s = lnStore(), t = s.d[atDayNo()], pc = function (a) { return a[1] ? Math.round(a[0] / a[1] * 100) + '% right over ' + a[1] : 'Not played yet'; };
  var card = function (m, h, sub, stat, ic) { return atLink({ t: 'quiz', m: m }, '<span class="ln-ic">' + ic + '</span><span class="ln-ct"><b>' + h + '</b><small>' + sub + '</small><em>' + stat + '</em></span>', 'ln-card lnk-' + m); };
  var IC = {
    daily: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/><path d="M9 14.5l2 2 4-4"/></svg>',
    gr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0113 0C18.5 14.8 12 21 12 21z"/><path d="M10 8.5a2 2 0 113 1.7c-.7.4-1 .9-1 1.6M12 14h.01"/></svg>',
    tf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l3.5 3.5L14 9"/><path d="M15 15l5 5M20 15l-5 5"/></svg>'
  };
  return '<p class="at-lede">Five-minute games from the guide. Questions come from every place in the Wine Guide and from the Field Guide’s Diploma facts for all 17 countries.</p>' +
    '<div class="ln-cards">' +
    card('daily', 'Daily 5', 'Two places to guess and three facts to judge. A new set every morning at 7.', t ? 'Done today · ' + t.s + ' of ' + t.n + (lnStreak(s) ? ' · ' + lnStreak(s) + '-day streak' : '') : (lnStreak(s) ? lnStreak(s) + '-day streak' : 'Ready'), IC.daily) +
    card('gr', 'Guess the Region', 'Climate, soil, grapes and a Diploma fact, one clue at a time, then the map. Ten places a round.', s.gr[1] ? Math.round(s.gr[0] / s.gr[1] * 100) + '% right over ' + s.gr[1] : 'Not played yet', IC.gr) +
    card('tf', 'True or False', 'Diploma facts, some with one number quietly changed. Ten statements a round.', pc(s.tf), IC.tf) +
    '</div><p class="at-qn">Progress is kept on this device.</p>';
}
window.lnHomeHTML = lnHomeHTML; window.lnMapFill = lnMapFill; window.lnQuizHTML = lnQuizHTML; window.lnTitle = lnTitle; window.lnStore = lnStore; window.lnStreak = lnStreak;
/*build*/(window.__V = window.__V || {})['learner'] = 'v6.2';
