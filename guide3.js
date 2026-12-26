/* v7.0 Wine Guide: compare the grapes (structure, ripening and climate, family), and the tells the Dashboard borrows */
"use strict";
var G3 = { col: 'r', x: 'tannin', set: 'M', sel: '', rsel: '' };
function g3Lv(a, b) { var m = (a + b) / 2; return m < 1.75 ? 0 : m < 2.75 ? 1 : 2; }                  // the middle of the typical range, as in the book
function g3Tiles() {
  var t = function (p, h, s, ic, c) { return atLink(p, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ic + '</svg><b>' + h + '</b><small>' + s + '</small>', 'g3-t' + (c || '')); };
  return '<div class="g3-tiles">' + t({ t: 'blends' }, 'The Great Blends', 'Eleven classics, and what each grape brings', '<circle cx="9" cy="9.5" r="5"/><circle cx="15" cy="9.5" r="5"/><circle cx="12" cy="15" r="5"/>', ' gb') +
    t({ t: 'cmp', m: 'str' }, 'Structure Grid', 'Acidity against tannin or body', '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M9.2 3.500v17M14.8 3.500v17M3.5 9.200h17M3.5 14.800h17"/>') +
    t({ t: 'cmp', m: 'rip' }, 'Budburst and Ripening', 'Season and climate range', '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.500h16M8.5 3v4M15.5 3v4"/><path d="M8 15h8M8 15a1 1 0 100-.01M16 15a1 1 0 100-.01"/>') +
    t({ t: 'cmp', m: 'tree' }, 'Family Trees', 'Parents, offspring, and mutations', '<rect x="3" y="3.5" width="6.5" height="4.5" rx="1.5"/><rect x="14.5" y="3.5" width="6.5" height="4.5" rx="1.5"/><rect x="8.7" y="16" width="6.5" height="4.5" rx="1.5"/><path d="M6.2 8v3.500h11.600V8M12 11.500V16"/>') + '</div>';
}
function g3PageHTML(m) { return m === 'rip' ? g3Rip() : m === 'tree' ? g3Trees() : g3Str(); }
function g3Paint() { var y = window.scrollY; atRender(); window.scrollTo(0, y); }
function g3Seg(k, L) { return '<div class="seg">' + L.map(function (x) { return '<button type="button" class="opt' + (G3[k] === x[0] ? ' on' : '') + '" data-g3="' + k + ':' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
var G3_T = { M: 0, I: 1, S: 2 };
function g3Sort(L) { return L.sort(function (a, b) { return G3_T[g2x(a.k).t] - G3_T[g2x(b.k).t] || ((atD3(b) || {}).n || 0) - ((atD3(a) || {}).n || 0) || a.n.localeCompare(b.n); }); }
function g3Pool() { return (window.ATLAS_GRAPES || []).filter(function (g) { return (G3.set === 'A' || g2x(g.k).t === 'M' || (G3.set === 'I' && g2x(g.k).t === 'I')); }); }
function g3Cell(key, L, sel, attr) {
  return '<button type="button" ' + (L.length ? 'data-' + attr + '="' + key + '"' : 'disabled') + ' class="' + (sel === key ? 'on' : '') + '" aria-pressed="' + (sel === key) + '"><em>' + (L.length || '–') + '</em>' + L.slice(0, 3).map(function (g) { return '<span>' + esc(g.n) + '</span>'; }).join('') + (L.length > 3 ? '<span class="g3m">and ' + (L.length - 3) + ' more</span>' : '') + '</button>';
}
function g3Str() {
  if (G3.col === 'w' && G3.x === 'tannin') G3.x = 'body';
  var ax = { tannin: [2, 'Tannin', ['Low', 'Medium', 'High']], body: [4, 'Body', ['Light', 'Medium', 'Full']] }[G3.x], C = {};
  g3Sort(g3Pool().filter(function (g) { return g.c === G3.col && g.st && g.st[0] !== null && g.st[ax[0]] !== null; })).forEach(function (g) { var k = g3Lv(g.st[0], g.st[1]) + '-' + g3Lv(g.st[ax[0]], g.st[ax[0] + 1]); (C[k] = C[k] || []).push(g); });
  if (!C[G3.sel]) G3.sel = Object.keys(C).sort(function (a, b) { return C[b].length - C[a].length; })[0] || '';
  var A = ['Low', 'Medium', 'High'], h = '';
  [2, 1, 0].forEach(function (a) { h += '<span class="hd hy">' + A[a] + '</span>' + [0, 1, 2].map(function (x) { return g3Cell(a + '-' + x, C[a + '-' + x] || [], G3.sel, 'g3c'); }).join(''); });
  h += '<span></span>' + ax[2].map(function (l) { return '<span class="hd">' + l + '</span>'; }).join('');
  var L = C[G3.sel] || [], q = G3.sel.split('-');
  return '<p class="at-lede">Match what’s in your glass: find its acidity and ' + ax[1].toLowerCase() + ', then tap the square for a short list. Confirm with the aromas.</p>' +
    '<div class="at-tools">' + g3Seg('col', [['r', 'Red'], ['w', 'White']]) + (G3.col === 'r' ? g3Seg('x', [['tannin', 'Tannin'], ['body', 'Body']]) : '') + g3Seg('set', [['M', 'Top 31'], ['I', 'Top 114'], ['A', 'All 219']]) + '</div>' +
    '<p class="g3-yt">Acidity ↑</p><div class="g3-gr"><span class="g3-y">Acidity</span><div class="g3-c" style="grid-template-columns:20px repeat(3,minmax(0,1fr))">' + h + '</div><span class="g3-x">' + ax[1] + '</span></div>' +
    (L.length ? '<div class="g3-sel"><h3>' + A[+q[0]] + ' acidity, ' + (ax[2][+q[1]]).toLowerCase() + ' ' + ax[1].toLowerCase() + '</h3><p>' + L.length + ' grape' + (L.length === 1 ? '' : 's') + '. Tap one for its profile.</p><div class="at-chips">' + L.map(function (g) { return atLink({ t: 'grape', k: g.k }, esc(g.n), 'at-chip ' + g.c); }).join('') + '</div></div>' : '') +
    '<p class="at-qn">Each grape sits at the middle of its typical range when grown in its classic regions. Site and winemaking move every grape: a warm-climate Chardonnay and a Chablis land in different squares.</p>';
}
function g3Rip() {
  var C = {}, B = ['Early', 'Mid', 'Late'], R = ['Early', 'Mid', 'Late', 'Very late'];
  g3Sort((window.ATLAS_GRAPES || []).slice()).forEach(function (g) { var s = g2Ripe(g.n) || g2x(g.k).s; if (s) (C[s.join('-')] = C[s.join('-')] || []).push(g); });
  if (!C[G3.rsel]) G3.rsel = '0-3';
  var h = ''; [0, 1, 2].forEach(function (b) { h += '<span class="hd hy">' + B[b] + '</span>' + [0, 1, 2, 3].map(function (r) { return g3Cell(b + '-' + r, C[b + '-' + r] || [], G3.rsel, 'g3r'); }).join(''); });
  h += '<span></span>' + R.map(function (l) { return '<span class="hd">' + l + '</span>'; }).join('');
  var L = C[G3.rsel] || [], q = G3.rsel.split('-');
  return '<p class="at-lede">A grape’s place in the calendar explains where it is planted. Early budburst risks spring frost; late ripening risks autumn rain. A grape with both needs the warmest, best-drained sites in its region.</p>' +
    '<p class="g3-yt">Budburst ↓</p><div class="g3-gr"><span class="g3-y">Budburst</span><div class="g3-c g3-c4" style="grid-template-columns:20px repeat(4,minmax(0,1fr))">' + h + '</div><span class="g3-x">Ripening</span></div>' +
    (L.length ? '<div class="g3-sel"><h3>' + B[+q[0]] + ' budburst, ' + R[+q[1]].toLowerCase() + ' ripening</h3><p>' + (G3.rsel === '0-3' || G3.rsel === '0-2' ? 'The longest seasons: exposed to frost in spring and rain in autumn.' : L.length + ' grape' + (L.length === 1 ? '' : 's') + '.') + '</p><div class="at-chips">' + L.map(function (g) { return atLink({ t: 'grape', k: g.k }, esc(g.n), 'at-chip ' + g.c); }).join('') + '</div></div>' : '') +
    '<p class="at-qn">Only grapes with a clear budburst and ripening note are placed.</p>' +
    '<section class="at-sec"><h3>Climate range</h3><div class="g3-ax"><b></b><span><i>Cool</i><i>Moderate</i><i>Warm</i><i>Hot</i></span></div><div class="g3-cl">' + (window.GCLIM || []).map(function (x) { var g = atGrape(x[0]); return atLink({ t: 'grape', k: g ? g.k : '' }, '<span>' + esc(x[0]) + '</span><span class="g3-tr"><i class="' + (g ? g.c : '') + '" style="left:' + (x[1] / 3 * 100).toFixed(1) + '%;width:' + ((x[2] - x[1]) / 3 * 100).toFixed(1) + '%"></i></span>', ''); }).join('') + '</div><p class="at-qn">Bars span the climates where each grape makes its classic styles. Assyrtiko is the rare white that keeps high acidity in hot climates.</p></section>';
}
/* family trees: drawn diagrams on a wide screen, a list of crossings on a phone */
function g3Svg(T) {
  var N = T.N, fs = 11.5, bx = {}, W = 0, H = 0, X0 = 1e9, l = '', tw = function (s) { return s.length * fs * 0.56 + 18; };
  Object.keys(N).forEach(function (k) { var n = N[k], w = tw(n[2]); bx[k] = [n[0] - w / 2, n[1] - 11, w]; W = Math.max(W, n[0] + w / 2); X0 = Math.min(X0, n[0] - w / 2); H = Math.max(H, n[1] + 14); });
  T.E.forEach(function (e) {
    if (e[0] === 'x') { var mx = e[4][0], my = e[4][1];
      [e[1], e[2]].forEach(function (p) { var x = N[p][0], y = N[p][1] + 11; l += '<path class="pl" d="M' + x + ' ' + y + 'V' + (y + my) / 2 + 'H' + mx + 'V' + (my - 8) + '"/>'; });
      e[3].forEach(function (c) { var cx = N[c][0], cy = N[c][1] - 11; l += '<path class="pl" d="M' + mx + ' ' + (my + 8) + 'V' + (my + cy) / 2 + 'H' + cx + 'V' + cy + '"/>'; });
      l += '<circle class="px" cx="' + mx + '" cy="' + my + '" r="8"/><text class="pxt" x="' + mx + '" y="' + (my + 4) + '">×</text>'; }
    if (e[0] === 'sp') { var ax = bx[e[1]][0], ay = N[e[1]][1], sx = e[3]; X0 = Math.min(X0, sx - 4); l += '<path class="pm" d="M' + ax + ' ' + ay + 'H' + sx + 'V' + N[e[2][e[2].length - 1]][1] + '"/>'; e[2].forEach(function (c) { l += '<path class="pm" d="M' + sx + ' ' + N[c][1] + 'H' + (bx[c][0] - 2) + '"/>'; }); }
    if (e[0] === 'rel') { var a = N[e[1]], b = N[e[2]]; l += '<path class="pr" d="M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1] + '"/><text class="prt" x="' + (a[0] + b[0]) / 2 + '" y="' + ((a[1] + b[1]) / 2 - 5) + '">' + esc(e[3]) + '</text>'; }
  });
  Object.keys(N).forEach(function (k) { var n = N[k], b = bx[k], g = n[3] === 'a' ? null : atGrape(n[2].replace(/^Durif · /, '')); l += '<g class="' + n[3] + '"' + (g ? ' data-at=\'' + esc(JSON.stringify({ t: 'grape', k: g.k })) + '\'' : '') + '><rect x="' + b[0].toFixed(1) + '" y="' + b[1] + '" width="' + b[2].toFixed(1) + '" height="22" rx="11"/><text x="' + n[0] + '" y="' + (n[1] + 4) + '" font-size="' + fs + '">' + esc(n[2]) + '</text></g>'; });
  X0 -= 6; W += 6;
  return '<svg class="ped" viewBox="' + X0.toFixed(0) + ' 8 ' + (W - X0).toFixed(0) + ' ' + (H - 4).toFixed(0) + '" style="max-width:' + Math.round((W - X0) * 1.25) + 'px" role="img" aria-label="' + esc(T.t) + '">' + l + '</svg>';
}
function g3Chip(T, k) { var n = T.N[k], g = n[3] === 'a' ? null : atGrape(n[2].replace(/^Durif · /, '')); return g ? atLink({ t: 'grape', k: g.k }, esc(n[2]), 'at-chip ' + g.c) : '<span class="at-chip t">' + esc(n[2]) + '</span>'; }
function g3Trees() {
  var one = function (T) {
    var ch = function (L) { return '<div class="at-chips">' + L.map(function (k) { return g3Chip(T, k); }).join('') + '</div>'; }, rel = T.E.filter(function (e) { return e[0] === 'rel'; });
    var list = T.E.map(function (e) {
      if (e[0] === 'x') return '<div class="g3-x1"><div class="g3-pp">' + g3Chip(T, e[1]) + '<i>×</i>' + g3Chip(T, e[2]) + '</div><div class="g3-kd">' + ch(e[3]) + '</div></div>';
      if (e[0] === 'sp') return '<div class="g3-x1"><div class="g3-pp">' + g3Chip(T, e[1]) + '</div><div class="g3-kd mu"><div><small>Mutations</small>' + ch(e[2]) + '</div></div></div>';
      return '';
    }).join('') + rel.map(function (e, i) { return '<div class="g3-x1"><div class="g3-pp">' + (i ? '' : '') + g3Chip(T, e[1]) + '<i>–</i>' + g3Chip(T, e[2]) + '</div><p class="at-qn">' + esc(e[3].charAt(0).toUpperCase() + e[3].slice(1)) + '</p></div>'; }).join('');
    return '<section class="g3-fam"><h3>' + esc(T.t) + '</h3><div class="g3-list">' + list + '</div><div class="g3-svg">' + g3Svg(T) + '</div>' + (G3_NOTE[T.k] ? '<p class="at-qn">' + G3_NOTE[T.k] + '</p>' : '') + '</section>';
  };
  var L = window.GTREE || [];
  return '<p class="at-lede">DNA profiling since the late 1990s has shown that many classic grapes are close relatives. One pairing, Pinot with Gouais Blanc, produced Chardonnay, Aligoté, Melon, and Gamay.</p>' + L.slice(0, 1).map(one).join('') + '<div class="g3-two">' + L.slice(1, 3).map(one).join('') + '</div>' + L.slice(3).map(one).join('') +
    '<section class="at-sec"><h3>How new grapes arise</h3><div class="g3-defs"><p><b>Crossing (×).</b> Both parents are Vitis vinifera. Pinotage (Pinot Noir × Cinsault) is the textbook example.</p><p><b>Hybrid.</b> The parents come from different species. Vidal Blanc is the best known.</p><p><b>Mutation (dashed line).</b> A bud sport of one variety. Pinot Gris and Pinot Blanc are color mutations of Pinot Noir.</p></div></section>' +
    '<p class="at-qn">Names in gray have no page in the guide.</p>';
}
var G3_NOTE = {
  cab: 'Cabernet Franc is a parent of both Bordeaux leaders. Its leafy side shows in both when they are grown too cool.',
  syr: 'Syrah’s parents are both from southeast France. Petite Sirah is Durif, a chance crossing in François Durif’s nursery.',
  bred: 'Müller-Thurgau was bred for Riesling’s quality and Madeleine Royale’s yield; it kept the yield.',
  neb: 'DNA links Nebbiolo to Freisa as parent and offspring; which came first is still debated.'
};
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-g3]'); if (b) { var q = b.getAttribute('data-g3').split(':'); G3[q[0]] = q[1]; if (q[0] === 'col' && q[1] === 'r') G3.x = 'tannin'; g3Paint(); return; }
  var c = e.target.closest('[data-g3c]'); if (c) { G3.sel = c.getAttribute('data-g3c'); g3Paint(); return; }
  var r = e.target.closest('[data-g3r]'); if (r) { G3.rsel = r.getAttribute('data-g3r'); g3Paint(); }
});

/* ---------------- the tell: how to separate two grapes (Dashboard mix-ups, games) ---------------- */
function g3PairOf(a, b) { return (window.GPAIR || []).filter(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); })[0] || null; }
function g3Diff(A, B) {                                                // no written tell: where their typical structures part
  var LV = { a: ['Low', 'Medium Minus', 'Medium', 'Medium Plus', 'High'], b: ['Light', 'Medium Minus', 'Medium', 'Medium Plus', 'Full'], c: ['Low', 'Low', 'Medium', 'Medium', 'High'] };
  var P = [['tannin', 2, 'a'], ['acidity', 0, 'a'], ['body', 4, 'b'], ['alcohol', 6, 'c']], out = [];
  P.forEach(function (p) {
    var x = A.st, y = B.st, i = p[1]; if (!x || !y || x[i] === null || y[i] === null || x[i] === undefined || y[i] === undefined) return;
    var d = (x[i] + x[i + 1] - y[i] - y[i + 1]) / 2, t = function (s) { var lo = LV[p[2]][s[i]], hi = LV[p[2]][s[i + 1]]; return lo === hi ? lo : lo + ' to ' + hi; };
    if (Math.abs(d) >= 0.75 && t(x) !== t(y)) out.push({ d: Math.abs(d), h: p[0].charAt(0).toUpperCase() + p[0].slice(1) + ' is usually ' + t(x) + ' in ' + A.n + ', ' + t(y) + ' in ' + B.n + '.' });
  });
  return out.sort(function (a, b) { return b.d - a.d; }).slice(0, 2).map(function (o) { return o.h; }).join(' ');
}
function lc1(t) { return /^[A-Z][a-z]+ [a-z]/.test(t) && !/^(Cassis|Bordeaux|Tokaji|Syrah|Merlot|Pinotage)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
function g3First(t) { var m = String(t || '').replace(/<[^>]+>/g, '').match(/^.+?[.!?](?=\s|$)/); return m ? m[0] : String(t || ''); }
function g3Tell(a, b) {                                                // a, b: Dashboard groups { key, label }
  var one = function (o) { if (/^fam:/.test(o.key)) { var k = G2_FAM[o.key.slice(4)], bl = k ? g2Blend(k) : null; return bl ? { p: { t: 'blend', k: k }, n: bl.n, b: bl } : null; } var g = atGrape(o.key); return g ? { p: { t: 'grape', k: g.k }, n: g.n, g: g } : null; };
  var A = one(a), B = one(b); if (!A && !B) return '';
  var p = A && B && A.g && B.g ? g3PairOf(A.n, B.n) : null, txt = p ? p[2] : '';
  if (!txt && A && B) txt = A.g && B.g ? g3Diff(A.g, B.g) : '';
  if (!txt) txt = [A, B].filter(Boolean).map(function (x) { return x.n + ': ' + lc1(g3First((x.g || x.b).tip)); }).join('\n');
  if (!txt) return '';
  var chip = function (x) { return x ? '<button type="button" class="at-chip ' + (x.g ? x.g.c : 'g2-b') + '" data-atopen=\'' + esc(JSON.stringify(x.p)) + '\'>' + esc(x.n) + '</button>' : ''; };
  return '<div class="g3-tell"><b>The tell</b>' + txt.split('\n').map(function (t) { return '<p>' + esc(t).replace(/^([^:.]{3,40}): /, '<strong>$1:</strong> ') + '</p>'; }).join('') + '<div class="at-chips">' + chip(A) + chip(B) + '</div></div>';
}
window.g3Tell = g3Tell;
/*build*/(window.__V = window.__V || {})['guide3'] = 'v7.3.1';
