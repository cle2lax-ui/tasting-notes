/* Tasting Notes 4.11 — Wine Guide maps, drawn on the device from open data.
   Appellation boundaries: EuroWineMap (Candiago et al. 2022, Scientific Data), CC0 public domain.
   Coastlines, borders, rivers and lakes: Natural Earth, public domain.
   One small file per country (geo/FR.json …), fetched the first time it's needed and kept offline. */
"use strict";

var GEO_SRC = { 'England and Wales': 'Natural Earth counties', USA: 'UC Davis AVA Project', Australia: 'Wine Australia', 'New Zealand': 'IPONZ GI register', Chile: 'Decree 464 comunas (geoBoundaries)',
  Argentina: 'INV departments (geoBoundaries)', 'South Africa': 'municipalities (geoBoundaries)', Canada: 'census subdivisions (geoBoundaries)', China: 'Natural Earth provinces' };
// v4.15 zoomed-out views name only the big umbrella areas and a few famous ones (higher = first)
var GEO_TOP = { USA: { 'North Coast': 9, 'Central Coast': 9, 'South Coast': 9, 'Sierra Foothills': 9, 'Central Valley': 9, 'Napa Valley': 6, 'Sonoma County': 6, 'Lodi': 5, 'Paso Robles': 5,
  'Mendocino': 4, 'Santa Cruz Mountains': 4, 'Monterey': 4, 'Sta. Rita Hills': 3, 'Santa Ynez Valley': 3, 'Livermore Valley': 3, 'Willamette Valley': 8, 'Columbia Valley': 8, 'Walla Walla Valley': 5,
  'Yakima Valley': 5, 'Southern Oregon': 6, 'Finger Lakes': 8, 'Long Island': 6, 'Hudson River Region': 4 } };
var GEO_CC = { 'England and Wales': 'GB', 'New Zealand':'NZ', Australia: 'AU', Chile: 'CL', Argentina: 'AR', 'South Africa': 'ZA', Canada: 'CA', China: 'CN', France: 'FR', Italy: 'IT', Spain: 'ES', Portugal: 'PT', Germany: 'DE', Austria: 'AT', Greece: 'GR', Hungary: 'HU', USA: 'US' };
var GEO = {}, GEO_P = {};
function geoLoad(c) {
  var k = GEO_CC[c]; if (!k) return Promise.resolve(null);
  if (GEO[k]) return Promise.resolve(GEO[k]);
  if (!GEO_P[k]) GEO_P[k] = fetch('geo/' + k + '.json?v=' + (window.BUILD || '')).then(function (r) { if (!r.ok) throw new Error('map ' + r.status); return r.json(); })
    .then(function (d) { Object.keys(d.same || {}).forEach(function (i) { d.apps[i] = d.apps[d.same[i]]; }); GEO[k] = d; return d; }).catch(function () { delete GEO_P[k]; return null; });
  return GEO_P[k];
}
/* encoded rings: [x0, y0, dx, dy, …] in 1/10,000 degree → [[lon, lat], …] */
function geoRing(r) { var x = r[0], y = r[1], out = [[x / 1e4, y / 1e4]]; for (var i = 2; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; out.push([x / 1e4, y / 1e4]); } return out; }
function geoPolys(enc) { return (enc || []).map(function (p) { return p.map(geoRing); }); }
function geoLines(enc) { return (enc || []).map(geoRing); }
function geoBox(polys, b) {
  b = b || [180, 90, -180, -90];
  polys.forEach(function (p) { (p[0] || []).forEach(function (q) { if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; }); });
  return b;
}
/* a simple local projection: longitude shrinks with the cosine of the middle latitude */
function geoProj(b, W, H, padFrac) {
  var k = Math.cos(((b[1] + b[3]) / 2) * Math.PI / 180), w = (b[2] - b[0]) * k, h = b[3] - b[1];
  var pad = padFrac || 0.08, s = Math.min(W * (1 - 2 * pad) / w, H * (1 - 2 * pad) / h);
  var ox = (W - w * s) / 2, oy = (H - h * s) / 2;
  var f = function (q) { return [ox + (q[0] - b[0]) * k * s, oy + (b[3] - q[1]) * s]; };
  f.inv = function (x, y) { return [b[0] + (x - ox) / (k * s), b[3] - (y - oy) / s]; };
  return f;
}
function geoD(polys, P) {
  var d = '';
  polys.forEach(function (p) { p.forEach(function (r) { r.forEach(function (q, i) { var v = P(q); d += (i ? 'L' : 'M') + v[0].toFixed(1) + ' ' + v[1].toFixed(1); }); d += 'Z'; }); });
  return d;
}
function geoLD(lines, P) {
  var d = '';
  lines.forEach(function (r) { r.forEach(function (q, i) { var v = P(q); d += (i ? 'L' : 'M') + v[0].toFixed(1) + ' ' + v[1].toFixed(1); }); });
  return d;
}
function geoInside(q, polys) {               // ray casting over every ring (holes cancel out)
  var inside = false;
  polys.forEach(function (p) { p.forEach(function (r) { for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var a = r[i], b = r[j]; if (((a[1] > q[1]) !== (b[1] > q[1])) && (q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0])) inside = !inside; } }); });
  return inside;
}
var GEO_TONES = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
function geoRows(c) { return D3G.rows.map(function (r, i) { return { r: r, i: i }; }).filter(function (x) { return atCountry(x.r) === c; }); }

/* what a map shows: the shapes, the frame and the notes, independent of drawing size */
function geoPlan(d, p) {
  if (p.t === 'set') return g2SetPlan(d, p);                 // v7.0 where a grape leads, or a blend's home
  var c, rows, cur = null, frame = [], note = '', mode;
  if (p.t === 'app') {
    var row = D3G.rows[p.i]; c = atCountry(row); mode = 'app'; cur = String(p.i);
    var k0 = function (r) { var k = r[2] && !/^-$/.test(r[2]) ? r[2] : (r[3] || ''); return /^Regional/i.test(k) ? 'Regional appellations' : k; };
    rows = geoRows(c).filter(function (x) { return x.r[1] === row[1] && k0(x.r) === k0(row); });
    var nest = window.atNested && atNested(c), nkids = nest ? atKids(p.i) : [];
    if (nest) { var np = atPar(p.i), keep = [p.i].concat(nkids, np >= 0 ? atKids(np) : []); rows = geoRows(c).filter(function (x) { return keep.indexOf(x.i) >= 0; }); }   // v4.16 this area, the areas inside it, its sister areas
    if (d.via[cur]) note = d.via[cur].charAt(0) === '=' ? d.via[cur].slice(1) : 'Shown within ' + d.via[cur] + ', the appellation it belongs to.';
    if (d.mk && d.mk[cur]) note = 'The boundary data has no outline for ' + row[4] + '; the dot marks ' + d.mk[cur][2] + (d.via[cur] && d.via[cur].charAt(0) !== '=' ? ', within ' + d.via[cur] + '.' : '.');
  } else if (p.t === 'sub') {                   // v5.16 a sub-region page: just its own appellations
    c = p.c; mode = 'region'; rows = geoRows(c).filter(function (x) { return x.r[1] === p.r && (x.r[2] || '') === p.s; });
  } else if (p.t === 'region') {
    c = p.c; mode = 'region'; rows = geoRows(c).filter(function (x) { return x.r[1] === p.r; });
    if (window.atNested && atNested(c)) { var T = atRegionTops(c, p.r), kp = T.list.concat(T.root >= 0 ? [T.root] : []); rows = rows.filter(function (x) { return kp.indexOf(x.i) >= 0; }); }   // v4.16 the outermost areas only
  }
  else { c = p.c; mode = 'country'; rows = []; }
  var have = rows.filter(function (x) { return d.apps[x.i]; }), polysOf = {};
  if (mode === 'region') have = have.filter(function (x) { return x.r[6] !== 'Grand cru village'; });   // the 17 grand crus show on the Champagne and subregion pages
  if (mode === 'region') { var seenA = []; have = have.filter(function (x) { if (seenA.indexOf(d.apps[x.i]) >= 0 && !(d.mk && d.mk[x.i])) return false; seenA.push(d.apps[x.i]); return true; }); }   // v4.30 one shape drawn once (Coteaux Champenois = Champagne)
  have.forEach(function (x) { polysOf[x.i] = geoPolys(d.apps[x.i]); });
  // catch-all appellations (Bordeaux, Bourgogne …) sit underneath, dashed, and don't set the frame
  var stand = function (v) { return !!v && (v.charAt(0) !== '=' || /^=Shown as the appellations within/.test(v)); };   // drawn with another area's outline, not its own
  var isKid = function (x) { return mode === 'app' && nest && nkids.indexOf(x.i) >= 0; };
  var wide = function (x) { return (/^Regional/i.test(x.r[2] || '') || stand(d.via[x.i])) && String(x.i) !== cur && !isKid(x) && !(mode === 'region' && window.atNested && atNested(c) && x.r[4] !== p.r && atPar(x.i) >= 0); };
  // the European data draws grand crus with their village's outline: on a village's page, leave out shapes identical to it
  // dotted places only on their own area's page, or beside their sister places
  if (cur && d.mk) have = have.filter(function (x) { return !d.mk[x.i] || String(x.i) === cur || d.via[x.i] === row[4] || (d.mk[cur] && d.via[x.i] === d.via[cur]); });
  if (cur) have = have.filter(function (x) { return String(x.i) === cur || (d.mk && d.mk[x.i]) || !(Math.abs((d.ar[x.i] || 0) - (d.ar[cur] || 0)) <= (d.ar[cur] || 0) * 0.03 && d.lp[x.i] && d.lp[cur] && Math.abs(d.lp[x.i][0] - d.lp[cur][0]) < 30 && Math.abs(d.lp[x.i][1] - d.lp[cur][1]) < 30); });
  var inner = [];
  if (mode === 'country' && Object.keys(d.regions).length === 1) {   // v7.0 one unit covers everything (Western Cape): draw the regions inside it
    inner = geoRows(c).filter(function (x) { return /\bRegion$/.test(x.r[6] || '') && d.apps[x.i]; }); if (inner.length < 3) inner = [];
    inner.forEach(function (x) { polysOf[x.i] = geoPolys(d.apps[x.i]); });
  }
  if (mode === 'country') {                      // frame the wine regions, keeping at least half the country around them
    var cf = d.frame ? d.frame.slice() : geoBox(geoPolys(d.home)), rb = null;
    Object.keys(d.regions).forEach(function (n) { rb = geoBox(geoPolys(d.regions[n]), rb); });
    Object.keys(d.extra || {}).forEach(function (n) { rb = geoBox(geoPolys(d.extra[n]), rb); });
    if (rb) rb = [Math.max(rb[0], cf[0]), Math.max(rb[1], cf[1]), Math.min(rb[2], cf[2]), Math.min(rb[3], cf[3])];   // islands outside the frame don't pull the view
    if (!rb || rb[0] >= rb[2] || rb[1] >= rb[3]) frame = cf;
    else {
      var rx = (rb[0] + rb[2]) / 2, ry = (rb[1] + rb[3]) / 2, rw = Math.max((rb[2] - rb[0]) * 0.53, (cf[2] - cf[0]) * 0.27), rh = Math.max((rb[3] - rb[1]) * 0.53, (cf[3] - cf[1]) * 0.27);
      rx = Math.max(cf[0] + rw, Math.min(cf[2] - rw, rx)); ry = Math.max(cf[1] + rh, Math.min(cf[3] - rh, ry));   // stay over the country
      frame = [rx - rw, ry - rh, rx + rw, ry + rh];
    }
  }
  else {
    have.filter(function (x) { return !wide(x); }).forEach(function (x) { frame = geoBox(polysOf[x.i], frame.length ? frame : null); });
    if (!frame.length && cur && polysOf[cur]) frame = geoBox(polysOf[cur]);
    if (!frame.length) return null;
    if (cur && polysOf[cur]) {                    // this page's appellation sits in the middle; neighbors fill in around it
      var cb0 = geoBox(polysOf[cur]), mk0 = d.mk && d.mk[cur];
      var ccx = mk0 ? mk0[0] / 1e4 : (cb0[0] + cb0[2]) / 2, ccy = mk0 ? mk0[1] / 1e4 : (cb0[1] + cb0[3]) / 2;
      var chw = (cb0[2] - cb0[0]) / 2, chh = (cb0[3] - cb0[1]) / 2;
      if (mk0) { chw = Math.min(chw, 0.12); chh = Math.min(chh, 0.09); }
      var small = d.country === 'France' && (d.ar[cur] || 0) > 0 && (d.ar[cur] || 0) < 2000;   // v5.15 parcel-exact appellations (INAO) are small: zoom in closer
      var kids = (nest && nkids.length) || (d.mk && have.some(function (x) { return d.mk[x.i] && d.via[x.i] === row[4]; })), reach = kids ? 1.15 : 2.2;   // its own dotted places need room to read
      var hw = Math.max(chw * 1.25, Math.min(Math.max(ccx - frame[0], frame[2] - ccx), Math.max(chw * reach, small ? 0.06 : 0.2)));
      var hh = Math.max(chh * 1.25, Math.min(Math.max(ccy - frame[1], frame[3] - ccy), Math.max(chh * reach, small ? 0.045 : 0.15)));
      if (!mk0 && !kids) {                       // v4.15 reach out until a few neighbors from the region are in view (Clare Valley, remote GIs)
        var kc = Math.cos(ccy * Math.PI / 180), ds = [];
        geoRows(c).forEach(function (x) {
          if (String(x.i) === cur || x.r[1] !== row[1] || !d.apps[x.i] || (d.mk && d.mk[x.i]) || stand(d.via[x.i]) || /^Regional/i.test(x.r[2] || '')) return;
          var b = geoBox(geoPolys(d.apps[x.i])); if (b[0] <= ccx && b[2] >= ccx && b[1] <= ccy && b[3] >= ccy) return;   // umbrellas around it don't count
          var dx = Math.max(b[0] - ccx, ccx - b[2], 0) * kc, dy = Math.max(b[1] - ccy, ccy - b[3], 0); ds.push(Math.hypot(dx, dy));
        });
        ds.sort(function (a, b) { return a - b; });
        var need = ds.length ? ds[Math.min(2, ds.length - 1)] * 1.45 + (small ? 0.03 : 0.08) : 0, cap = Math.min(2, Math.max(chw, chh) * 8);
        if (need && need <= cap) { hh = Math.max(hh, need); hw = Math.max(hw, need / kc); }
      }
      frame = [ccx - hw, ccy - hh, ccx + hw, ccy + hh];
    }
  }
  if (inner.length) { frame = null; inner.forEach(function (x) { frame = geoBox(polysOf[x.i], frame); }); var iw = (frame[2] - frame[0]) * 0.13, ih = (frame[3] - frame[1]) * 0.12; frame = [frame[0] - iw, frame[1] - ih, frame[2] + iw, frame[3] + ih * 1.6]; }
  // never closer than ~25 km across, so a tiny appellation still sits in its landscape
  var kx = Math.cos(((frame[1] + frame[3]) / 2) * Math.PI / 180), minDeg = (mode === 'app' && cur && d.country === 'France' && (d.ar[cur] || 0) > 0 && (d.ar[cur] || 0) < 2000) ? 0.1 : 0.23, fw = (frame[2] - frame[0]) * kx, fh = frame[3] - frame[1];
  if (fw < minDeg) { var gx = (minDeg - fw) / kx / 2; frame[0] -= gx; frame[2] += gx; fw = minDeg; }
  if (fh < minDeg * 0.7) { var gy = (minDeg * 0.7 - fh) / 2; frame[1] -= gy; frame[3] += gy; fh = minDeg * 0.7; }
  if (mode === 'app' && !nest) {                  // neighbors from the rest of the region, for context (never move the frame)
    var inF = function (b) { return b[0] < frame[2] && b[2] > frame[0] && b[1] < frame[3] && b[3] > frame[1]; };
    var covers = function (b) { return b[0] <= frame[0] && b[2] >= frame[2] && b[1] <= frame[1] && b[3] >= frame[3]; };
    var seen = have.map(function (x) { return d.apps[x.i]; });
    geoRows(c).forEach(function (x) {
      if (nest && (function (j) { for (var n = 0; n < 9 && j >= 0; n++) { j = atPar(j); if (j === p.i) return true; } return false; })(x.i)) return;
      if (x.r[1] !== row[1] || polysOf[x.i] || !d.apps[x.i] || (d.mk && d.mk[x.i]) || stand(d.via[x.i]) || /^Regional/i.test(x.r[2] || '') || seen.indexOf(d.apps[x.i]) >= 0) return;
      var pp = geoPolys(d.apps[x.i]), b = geoBox(pp); if (!inF(b) || covers(b)) return;
      seen.push(d.apps[x.i]); polysOf[x.i] = pp; x.nb = 1; have.push(x);
    });
  }
  var keyOf = function (x) { var k = x.r[2] && !/^-$/.test(x.r[2]) ? x.r[2] : (x.r[3] || ''); return /^Regional/i.test(k) ? 'Regional appellations' : k; };
  var tones = {}, ti = 0;
  if (mode === 'region') have.forEach(function (x) { var k = keyOf(x); if (!(k in tones)) tones[k] = GEO_TONES[ti++ % GEO_TONES.length]; });
  // umbrellas: appellations that contain two or more others on this map (Médoc, Haut-Médoc, Graves); a backdrop, labeled last
  var umb = {};
  have.forEach(function (x) {
    if (wide(x)) return; var n = 0;
    have.forEach(function (y) { if (y !== x && d.lp[y.i] && (d.ar[y.i] || 0) < (d.ar[x.i] || 0) && geoInside([d.lp[y.i][0] / 1e4, d.lp[y.i][1] / 1e4], polysOf[x.i])) n++; });
    if (n >= 2) umb[x.i] = 1;
  });
  var kidsOf = {}; if (cur) have.forEach(function (x) { if (String(x.i) !== cur && ((d.mk && d.mk[x.i] && d.via[x.i] === D3G.rows[+cur][4]) || isKid(x))) kidsOf[x.i] = 1; });
  return { inner: inner, kids: kidsOf, nk: Object.keys(kidsOf).length, c: c, mode: mode, cur: cur, have: have, polysOf: polysOf, wide: wide, umb: umb, frame: frame, note: note, tones: tones, keyOf: keyOf,
    aspect: Math.max(0.62, Math.min(1.25, fh / fw * 1.12)) };
}
/* v6.1 soft mountain shading: a shadow tint per country (Natural Earth shaded relief), laid over the wine areas, under every name */
function geoRelief(d, pl, P, H) {
  var b = d.relief; if (!b || !GEO_CC[pl.c]) return '';
  var fr = pl.frame, op = Math.min(1, Math.max(0.3, ((fr[2] - fr[0]) * 60 - 30) / 110));   // close-up maps: the 1.8 km source turns soft, so it fades back
  var a = P([b[0], b[3]]), z = P([b[2], b[1]]);
  return '<image class="gm-relief" href="geo/relief/' + GEO_CC[pl.c] + '.png?v=' + (window.BUILD || '') + '" x="' + a[0].toFixed(1) + '" y="' + a[1].toFixed(1) + '" width="' + (z[0] - a[0]).toFixed(1) + '" height="' + (z[1] - a[1]).toFixed(1) + '" preserveAspectRatio="none" opacity="' + op.toFixed(2) + '"/>';
}
/* draw a plan at W × H screen pixels; text sizes are real pixels, so they read the same on every screen */
function geoSVG(d, pl, W, H, zoom, card) {
  var mode = pl.mode, cur = pl.cur, have = pl.have, polysOf = pl.polysOf, frame = pl.frame, z = zoom || 1;
  var P = geoProj(frame, W, H, mode === 'country' ? 0.05 : 0.08);
  var sw = function (v) { return (v * Math.min(2, Math.sqrt(z))).toFixed(2); };
  var s = '<svg class="gmap" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg">';
  s += '<rect class="gm-sea" width="' + W + '" height="' + H + '"/>';
  s += '<path class="gm-land" d="' + geoD(geoPolys(d.land), P) + '"/>';
  s += '<path class="gm-home" d="' + geoD(geoPolys(d.home), P) + '"/>';
  s += '<path class="gm-border" d="' + geoLD(geoLines(d.borders), P) + '"/>';
  var dpx = (frame[3] - frame[1]) / H, rMax = dpx > 0.03 ? 5 : dpx > 0.012 ? 6 : dpx > 0.004 ? 8 : 9;
  // v6.0 water sits above the wine areas, so a river through its own appellations (the Mosel) is never hidden
  var water = (d.lakes && d.lakes.length ? '<path class="gm-sea gm-lake" d="' + geoD(geoPolys(d.lakes), P) + '"/>' : '') +
    '<path class="gm-riv" stroke-width="' + sw(1.3) + '" d="' + (d.rivers || []).filter(function (rv) { return (rv.r || 0) <= rMax || GEO_WRIV[rv.n]; }).map(function (rv) { return geoLD(geoLines(rv.l), P); }).join('') + '"/>';
  var fx = card ? 1 : 1.22, dots = [], labels = [], fsA = 12.5 * fx, fsC = 15 * fx, fsR = 13.5 * fx;   // v4.28 full screen: bigger names
  if (mode === 'country') {
    Object.keys(d.regions).forEach(function (n, j) {
      s += '<path class="gm-reg ' + GEO_TONES[j % GEO_TONES.length] + '" data-geor="' + esc(n) + '" d="' + geoD(geoPolys(d.regions[n]), P) + '"/>';
      if (d.rl[n] && n !== pl.c && !/^Other /.test(n) && !(pl.inner || []).length) { var rb2 = geoBox(geoPolys(d.regions[n])), ra = P([rb2[0], rb2[3]]), rz = P([rb2[2], rb2[1]]); labels.push({ x: P([d.rl[n][0] / 1e4, d.rl[n][1] / 1e4]), t: n, cls: 'gm-lr', f: fsR, must: 1, nudge: 1, poly: geoPolys(d.regions[n]), pri: 2e6 + (rz[0] - ra[0]) * (rz[1] - ra[1]) }); }
    });
    (pl.inner || []).slice().sort(function (a, b) { return (d.ar[b.i] || 0) - (d.ar[a.i] || 0); }).forEach(function (x, j) {
      s += '<path class="gm-app ' + GEO_TONES[j % GEO_TONES.length] + '" stroke-width="' + sw(0.9) + '" data-geo="' + x.i + '" d="' + geoD(polysOf[x.i], P) + '"/>';
      var q = GEO_LAB[pl.c + '|' + x.r[4]] || d.lp[x.i]; if (q) labels.push({ x: P([q[0] / 1e4, q[1] / 1e4]), t: x.r[4], cls: 'gm-lr', f: fsR, must: 1, nudge: 1, poly: polysOf[x.i], pri: 3e6 + j });
    });
    Object.keys(d.extra || {}).forEach(function (n) {
      s += '<path class="gm-reg gm-x" d="' + geoD(geoPolys(d.extra[n]), P) + '"/>';
      if (d.xl[n]) labels.push({ x: P([d.xl[n][0] / 1e4, d.xl[n][1] / 1e4]), t: n, cls: 'gm-lr gm-lx', f: fsR, must: 1 });
    });
    s += water + geoRelief(d, pl, P, H);
  } else {
    have.slice().sort(function (a, b) { return (String(a.i) === cur) - (String(b.i) === cur) || (pl.wide(b) - pl.wide(a)) || ((pl.umb[b.i] ? 1 : 0) - (pl.umb[a.i] ? 1 : 0)) || (d.ar[b.i] || 0) - (d.ar[a.i] || 0); }).forEach(function (x) {
      var isCur = String(x.i) === cur, tone = mode === 'region' ? ' ' + pl.tones[pl.keyOf(x)] : pl.set ? ' ' + pl.set : '';
      var curCls = isCur ? ((d.mk && d.mk[x.i]) || pl.nk ? ' curarea' : ' cur') : '';
      s += '<path class="gm-app' + tone + curCls + (pl.wide(x) ? ' wide' : '') + (pl.umb[x.i] && !isCur ? ' umb' : '') + '" stroke-width="' + sw(isCur ? 1.3 : 0.9) + '" data-geo="' + x.i + '" d="' + geoD(polysOf[x.i], P) + '"/>';
    });
    s += water + geoRelief(d, pl, P, H);
    (pl.pts || []).forEach(function (q) { var v = P([q[1], q[2]]); dots.push([v[0] - 6, v[1] - 6, 12, 12]); s += '<circle class="gm-dot" cx="' + v[0].toFixed(1) + '" cy="' + v[1].toFixed(1) + '" r="4.5"/>'; labels.push({ x: v, t: q[0], cls: 'gm-l', f: fsA, pri: 9e5, must: 1, dot: true }); });
    have.forEach(function (x) {                   // marked places: a dot on their town
      var m = d.mk && d.mk[x.i]; if (!m) return; var v = P([m[0] / 1e4, m[1] / 1e4]), isCur = String(x.i) === cur; dots.push([v[0] - 7, v[1] - 7, 14, 14]);
      s += '<circle class="gm-dot' + (isCur ? ' cur' : '') + '" cx="' + v[0].toFixed(1) + '" cy="' + v[1].toFixed(1) + '" r="' + (isCur ? 6.5 : 4.5) + '" data-geo="' + x.i + '"/>';
    });
    have.forEach(function (x) {
      var m = d.mk && d.mk[x.i], pt = m ? [m[0], m[1] - 0] : d.lp[x.i]; if (!pt || (pl.isPt && pl.isPt(x.r[4]))) return; var v = P([pt[0] / 1e4, pt[1] / 1e4]), isCur = String(x.i) === cur;
      if (!isCur && !m && !pl.wide(x) && (pt[0] / 1e4 < frame[0] || pt[0] / 1e4 > frame[2] || pt[1] / 1e4 < frame[1] || pt[1] / 1e4 > frame[3])) {   // a neighbor mostly off the map: name the part that shows
        var nb0 = geoBox(polysOf[x.i]), q = [(Math.max(nb0[0], frame[0]) + Math.min(nb0[2], frame[2])) / 2, (Math.max(nb0[1], frame[1]) + Math.min(nb0[3], frame[3])) / 2];
        if (!geoInside(q, polysOf[x.i])) return; v = P(q);
      }
      if (isCur && pl.nk && !m) { var tb = geoBox(polysOf[x.i]); v = [P([(tb[0] + tb[2]) / 2, tb[3]])[0], Math.max(18, P([0, tb[3]])[1] - 12)]; }   // above the shape, clear of its dotted places
      var tops0 = pl.set ? null : GEO_TOP[pl.c], far = tops0 && (frame[2] - frame[0]) > 3.2, tp = tops0 ? tops0[x.r[4]] || 0 : 0;
      if (far && !isCur && !tp) return;                                       // state-wide view: only the umbrellas and the famous
      if (v[0] < 0 || v[1] < 0 || v[0] > W || v[1] > H || (pl.wide(x) && !isCur && !m && !(far && tp))) return;
      var bb = geoBox(polysOf[x.i]), a = P([bb[0], bb[3]]), b2 = P([bb[2], bb[1]]);
      var kdot = pl.kids[x.i] && !m && Math.max(b2[0] - a[0], b2[1] - a[1]) < 70;   // v4.16 a small area inside this one: a dot on it, its name beside
      if (kdot) { var lpk = d.lp[x.i] ? P([d.lp[x.i][0] / 1e4, d.lp[x.i][1] / 1e4]) : v; v = lpk; s += '<circle class="gm-dot kid" cx="' + v[0].toFixed(1) + '" cy="' + v[1].toFixed(1) + '" r="3.6" data-geo="' + x.i + '"/>'; dots.push([v[0] - 5, v[1] - 5, 10, 10]); }
      labels.push({ x: v, t: x.r[4], cls: isCur ? 'gm-lc' : 'gm-l' + (pl.umb[x.i] ? ' gm-lu' : ''), f: isCur ? fsC : fsA, pri: isCur ? 1e9 : far && tp ? 5e6 + tp * 1e5 : (pl.kids[x.i] ? 3e6 + tp * 1e5 : pl.umb[x.i] ? 0 : 1e6) + (x.r[6] === 'Subregion' ? 2e5 : 0) + Math.max(b2[0] - a[0], b2[1] - a[1]), must: isCur || pl.solo, nudge: !pl.umb[x.i] || (far && tp), dot: !!m || kdot, poly: !isCur && !m && !kdot ? polysOf[x.i] : null });
    });
  }
  // place labels, most important first; nudge ones that must show, drop others that would collide
  var ib = Math.max(50, Math.min(120, Math.min(W, H) * 0.24)), insW = Math.round(Math.max(ib, (pl.c || '').length * 6.8 + 12)), insH = Math.round(ib) + 17;
  var insX = 8, insY = H - insH - 8;
  if (pl.set) {                                  // v7.0 the locator goes in the corner that hides the fewest of the grape's places
    var best = 1e9; [[8, H - insH - 8], [8, 8], [W - insW - 8, 8]].forEach(function (q) { var n = 0; have.forEach(function (x) { var hit = (d.mk && d.mk[x.i]) || d.lp[x.i], b = geoBox(polysOf[x.i]), a0 = P([b[0], b[3]]), z0 = P([b[2], b[1]]), v = hit ? P([hit[0] / 1e4, hit[1] / 1e4]) : a0; var ov = function (x1, y1, x2, y2) { return x1 < q[0] + insW + 12 && x2 > q[0] - 4 && y1 < q[1] + insH + 12 && y2 > q[1] - 12; }; if (ov(v[0], v[1], v[0], v[1])) n += 3; else if (ov(a0[0], a0[1], z0[0], z0[1])) n += 1; }); (pl.pts || []).forEach(function (p2) { var v = P([p2[1], p2[2]]); if (v[0] > q[0] - 60 && v[0] < q[0] + insW + 12 && v[1] > q[1] - 12 && v[1] < q[1] + insH + 12) n += 3; }); if (n < best) { best = n; insX = q[0]; insY = q[1]; } });
  }
  var placed = [], tops = mode === 'country' ? [] : [pl.set ? [insX - 8, insY - 8, insW + 16, insH + 16] : [0, H - insH - 12, insW + 12, insH + 12]];
  if (card) tops.push([W - 120, H - 40, 120, 40]);   // the Tap to expand badge
  tops = tops.concat(dots);                          // labels never cover a dot
  if (pl.nums && card) {                         // v7.0 a grape's appellations, numbered as in the book; the key sits under the map
    var N = pl.nums.map(function (q) { var v = P([q.lon, q.lat]); return { x: v[0], y: v[1], ox: v[0], oy: v[1], n: q.n, i: q.i }; }), R0 = 9.5, keep = [[insX - 6, insY - 6, insW + 12, insH + 12], [W - 124, H - 44, 124, 44]];
    for (var it = 0; it < 60; it++) {
      N.forEach(function (a, ai) { N.forEach(function (b, bi) { if (bi <= ai) return; var dx = b.x - a.x, dy = b.y - a.y, ds = Math.hypot(dx, dy), need = R0 * 2 + 1.5; if (ds >= need) return; if (ds < 0.01) { dx = 0.6 + ai * 0.1; dy = 0.8; ds = 1; } var m = (need - ds) / 2; a.x -= dx / ds * m; a.y -= dy / ds * m; b.x += dx / ds * m; b.y += dy / ds * m; }); });
      N.forEach(function (a) { a.x += (a.ox - a.x) * 0.04; a.y += (a.oy - a.y) * 0.04; keep.forEach(function (q) { var l = a.x - (q[0] - R0), r = q[0] + q[2] + R0 - a.x, t = a.y - (q[1] - R0), b = q[1] + q[3] + R0 - a.y; if (l <= 0 || r <= 0 || t <= 0 || b <= 0) return; if (q[0] - R0 * 2 < 0) l = 1e9; if (q[0] + q[2] + R0 * 2 > W) r = 1e9; if (q[1] - R0 * 2 < 0) t = 1e9; if (q[1] + q[3] + R0 * 2 > H) b = 1e9; var m = Math.min(l, r, t, b); if (m === l) a.x -= l; else if (m === r) a.x += r; else if (m === t) a.y -= t; else a.y += b; }); a.x = Math.max(R0 + 2, Math.min(W - R0 - 2, a.x)); a.y = Math.max(R0 + 2, Math.min(H - R0 - 2, a.y)); });
    }
    N.forEach(function (a) { if (Math.hypot(a.x - a.ox, a.y - a.oy) > 12) s += '<path class="gm-nl" d="M' + a.ox.toFixed(1) + ' ' + a.oy.toFixed(1) + 'L' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + '"/><circle class="gm-nd" cx="' + a.ox.toFixed(1) + '" cy="' + a.oy.toFixed(1) + '" r="2"/>'; });
    N.forEach(function (a) { s += '<g class="gm-num' + (/gw/.test(pl.set) ? ' gw' : '') + '"><circle cx="' + a.x.toFixed(1) + '" cy="' + a.y.toFixed(1) + '" r="' + R0 + '"/><text x="' + a.x.toFixed(1) + '" y="' + (a.y + 3.9).toFixed(1) + '" font-size="11">' + a.n + '</text></g>'; tops.push([a.x - R0, a.y - R0, 2 * R0, 2 * R0]); });
    labels = [];
  }
  var hits = function (r) { return placed.concat(tops).some(function (q) { return r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]; }); };
  // v4.15 the capital and major cities: under the wine names, over the sea and mountain names; dropped where there's no room
  var cityMax = pl.set ? Math.round(5 * Math.sqrt(W * H / (354 * 230))) : Math.round((mode === 'country' ? 11 : 16) * Math.sqrt(W * H / (354 * 230))), nCity = 0, mg = 0.002, cityDone = {};
  var placeCities = function (upto) { (d.cities || []).forEach(function (ct, ci) {
    if (nCity >= upto || cityDone[ci]) return;
    var lon = ct[0] / 1e4, lat = ct[1] / 1e4; if (lon < frame[0] - mg || lon > frame[2] + mg || lat < frame[1] - mg || lat > frame[3] + mg) return;
    var v = P([lon, lat]); if (v[0] < 6 || v[1] < 6 || v[0] > W - 6 || v[1] > H - 6) return;
    var all = placed.concat(tops), clear = function (q) { return !all.some(function (o) { return q[0] < o[0] + o[2] && q[0] + q[2] > o[0] && q[1] < o[1] + o[3] && q[1] + q[3] > o[1]; }); };
    var dr = [v[0] - 4, v[1] - 4, 8, 8]; if (!clear(dr)) return;
    var f = (ct[3] ? 12.5 : 11.5) * fx, w = ct[2].length * f * 0.56 + 4, h = f * 1.25, r = null;
    [[7, -h / 2], [-w - 7, -h / 2], [-w / 2, -h - 5], [-w / 2, 5]].some(function (o) { var q = [v[0] + o[0], v[1] + o[1], w, h]; if (q[0] >= 2 && q[1] >= 2 && q[0] + w <= W - 2 && q[1] + h <= H - 2 && clear(q)) { r = q; return true; } });
    if (!r) return;
    placed.push(r, dr); nCity++; cityDone[ci] = 1;
    s += (ct[3] ? '<rect class="gm-city cap" x="' + (v[0] - 3.6).toFixed(1) + '" y="' + (v[1] - 3.6).toFixed(1) + '" width="7.2" height="7.2"/>' : '<circle class="gm-city" cx="' + v[0].toFixed(1) + '" cy="' + v[1].toFixed(1) + '" r="2.8"/>') +
      '<text class="gm-ct' + (ct[3] ? ' cap' : '') + '" x="' + (r[0] + w / 2).toFixed(1) + '" y="' + (r[1] + h * 0.76).toFixed(1) + '" font-size="' + f + '">' + esc(ct[2]) + '</text>';
  }); };
  placeCities(Math.min(cityMax, pl.nk || (pl.inner || []).length ? 0 : mode === 'country' ? 1 : 3));   // the biggest cities first, so the wine names make room for them
  labels = labels.filter(function (L) { return L.x[0] >= 0 && L.x[1] >= 0 && L.x[0] <= W && L.x[1] <= H; });   // nothing for places off the map
  labels.sort(function (a, b) { return (b.must ? 1 : 0) - (a.must ? 1 : 0) || (b.pri || 0) - (a.pri || 0); }).forEach(function (L) {
    var w = L.t.length * L.f * 0.58 + 4, h = L.f * 1.3, cx = L.x[0], cy = L.x[1], tries = L.dot ? [[w / 2 + 9, 0], [-w / 2 - 9, 0], [0, -h * 0.9], [0, h * 0.9]] : L.must ? [[0, 0], [0, -h], [0, h], [w * 0.35, 0], [-w * 0.35, 0], [0, -2 * h], [0, 2 * h]] : L.nudge ? [[0, 0], [-w * 0.3, 0], [w * 0.3, 0], [0, -h * 0.8], [0, h * 0.8], [-w * 0.5, 0], [w * 0.5, 0]] : [[0, 0]], r = null;
    var nIn = tries.length; if (L.must && !L.dot) tries = tries.concat(tries.slice(1), [[w * 0.62, 0], [-w * 0.62, 0], [0, -1.7 * h], [0, 1.7 * h], [w * 0.5, -h], [-w * 0.5, -h], [w * 0.5, h], [-w * 0.5, h], [0, -2.6 * h], [0, 2.6 * h]]);
    for (var t = 0; t < tries.length; t++) {
      var x0 = Math.max(4, Math.min(W - 4 - w, cx - w / 2 + tries[t][0])), y0 = Math.max(4, Math.min(H - 4 - h, cy - h / 2 + tries[t][1])), q = [x0, y0, w, h];
      if (L.poly && t && t < nIn && !geoInside(P.inv(x0 + w / 2, y0 + h / 2), L.poly)) continue;   // a nudged name stays on its own area (must-show names may then step outside)
      if (!hits(q)) { r = q; break; }
    }
    if (!r && L.must) r = L.dot ? [Math.max(4, Math.min(W - 4 - w, cx + 9)), Math.max(4, Math.min(H - 4 - h, cy - h / 2)), w, h] : [Math.max(4, Math.min(W - 4 - w, cx - w / 2)), Math.max(4, Math.min(H - 4 - h, cy - h / 2)), w, h];
    if (!r) return;
    placed.push(r);
    s += '<text class="' + L.cls + '" x="' + (r[0] + w / 2).toFixed(1) + '" y="' + (r[1] + h * 0.74).toFixed(1) + '" font-size="' + L.f + '">' + atDisp('>' + esc(L.t)).slice(1) + '</text>';
  });
  var flagAt = null;
  if (mode === 'country') {                       // the flag box goes in the first corner clear of labels
    var fw2 = pl.c.length * 9.6 + 54, fh2 = 34, corners = [[10, 10], [W - fw2 - 10, 10], [10, H - fh2 - 10], [W - fw2 - 10, H - fh2 - 10]];
    flagAt = corners.filter(function (q) { return !placed.some(function (r) { return q[0] < r[0] + r[2] && q[0] + fw2 > r[0] && q[1] < r[1] + r[3] && q[1] + fh2 > r[1]; }); })[0] || corners[0];
    tops.push([flagAt[0] - 4, flagAt[1] - 4, fw2 + 8, fh2 + 8]);
  }
  var acc = placed.concat(tops), fb = null; if (mode !== 'country') { have.forEach(function (x) { if (polysOf[x.i] && !pl.wide(x) && !pl.umb[x.i]) fb = geoBox(polysOf[x.i], fb); }); if (!fb) have.forEach(function (x) { if (polysOf[x.i]) fb = geoBox(polysOf[x.i], fb); }); }
  GEO_FOCUS = fb; s += geoGeoLabels(d, P, W, H, acc, mode, frame, fx, 'water'); GEO_FOCUS = null; placed = acc;   // v6.0 rivers, lakes and seas are named before the smaller cities
  placeCities(cityMax);
  s += geoGeoLabels(d, P, W, H, placed.concat(tops), mode, frame, fx, 'land');
  if (mode === 'country') {                       // the flag and the country's name
    var fl = window.flagSvg ? flagSvg(pl.c, 20) : '';
    s += '<g transform="translate(' + flagAt[0].toFixed(1) + ' ' + flagAt[1].toFixed(1) + ')"><rect class="gm-inset" width="' + (pl.c.length * 9.6 + (fl ? 54 : 24)) + '" height="34" rx="8"/>' + (fl ? '<g transform="translate(10 7)">' + fl + '</g>' : '') +
      '<text class="gm-title" x="' + (fl ? 46 : 12) + '" y="23" font-size="16">' + esc(pl.c) + '</text></g>';
  } else {                                        // locator inset: the country with this map's frame
    var hp2 = geoPolys(d.home), hb = d.frame ? d.frame.slice() : geoBox(hp2), iw = insW, ih = Math.round(ib), th = 17, ix = pl.set ? insX : 8, iy = pl.set ? insY : H - ih - th - 8;
    var IP = geoProj(hb, iw, ih, 0.08), r1 = IP([frame[0], frame[3]]), r2 = IP([frame[2], frame[1]]);
    s += '<g transform="translate(' + ix + ' ' + iy + ')"><rect class="gm-inset" width="' + iw + '" height="' + (ih + th) + '" rx="6"/><path class="gm-home i" d="' + geoD(hp2, IP) + '"/>' +
      '<text class="gm-iname" x="' + (iw / 2) + '" y="' + (ih + th - 5) + '" font-size="' + (ib < 70 ? 11 : 12) + '">' + esc(pl.c) + '</text>' +
      '<rect class="gm-frame" x="' + Math.min(r1[0], r2[0]).toFixed(1) + '" y="' + Math.min(r1[1], r2[1]).toFixed(1) + '" width="' + Math.max(3, Math.abs(r2[0] - r1[0])).toFixed(1) + '" height="' + Math.max(3, Math.abs(r2[1] - r1[1])).toFixed(1) + '"/></g>';
  }
  return geoNames(s) + '</svg>';
}
/* v6.0 rivers that shape wine regions: always drawn and named on maps where they appear, whatever their size class */
var GEO_LAB = { 'South Africa|Coastal Region': [172500, -331000], 'South Africa|Breede River Valley': [199500, -337300], 'South Africa|Klein Karoo': [222500, -335200], 'South Africa|Cape South Coast': [201500, -344300] };   // hand-placed names: narrow neighbors, one of them labeled from the sea
var GEO_REN = { 'INDIAN OCEAN': 'Indian Ocean', INDIAN: 'Indian', OCEAN: 'Ocean', 'Clutha / Mata-Au': 'Clutha', 'Waiau Toa / Clarence': 'Clarence', Grande: 'Rio Grande', 'Lago di Garda': 'Lake Garda', 'Lago di Como': 'Lake Como', Cadiz: 'Cádiz', 'COLUMBIA KOOTENAY MOUNTAIN': 'COLUMBIA MOUNTAINS', 'SOUTHERN ALPS/KĀ TIRITIRI O TE MOANA': 'SOUTHERN ALPS', 'Hāwea': 'Hawea' };
function geoNames(s) { return s.replace(/>([^<>]+)<\/t/g, function (m, t) { return GEO_REN[t] ? '>' + GEO_REN[t] + '</t' : m; }); }   // v7.0 water and city names spelled as in the books
var GEO_WRIV = {};
['Mosel', 'Moselle', 'Saar', 'Ruwer', 'Rhine', 'Main', 'Nahe', 'Neckar', 'Ahr', 'Danube', 'Kamp', 'Krems', 'Traisen', 'Loire', 'Cher', 'Indre', 'Vienne', 'Layon', 'Garonne', 'Dordogne', 'Gironde', 'Lot', 'Tarn', 'Rhône', 'Saône', 'Durance', 'Ardèche', 'Marne', 'Seine', 'Yonne', 'Serein', 'Douro', 'Duero', 'Ebro', 'Tagus', 'Tejo', 'Guadalquivir', 'Guadiana', 'Miño', 'Minho', 'Sil', 'Po', 'Tanaro', 'Adige', 'Piave', 'Tiber', 'Arno', 'Tisza', 'Bodrog', 'Columbia', 'Snake', 'Yakima', 'Willamette', 'Napa River', 'Russian River', 'Sacramento', 'San Joaquin', 'Niagara', 'Okanagan', 'Maipo', 'Maule', 'Rapel', 'Aconcagua', 'Itata', 'Biobío', 'Bío Bío', 'Cachapoal', 'Tinguiririca', 'Teno', 'Lontué', 'Claro', 'San Juan', 'Neuquén', 'Limay', 'Tunuyán', 'South Esk', 'North Esk', 'Margaret', 'Avon', 'Torrens', 'Onkaparinga', 'Barossa', 'Mendoza', 'Colorado', 'Negro', 'Breede', 'Berg', 'Olifants', 'Murray', 'Hunter', 'Swan', 'Tamar', 'Derwent', 'Wairau', 'Clutha', 'Clutha / Mata-Au', 'Kawarau', 'Waitaki', 'Tukituki', 'Ngaruroro', 'Yellow River', 'Huang He', 'Huang', 'Yellow', 'Thames', 'Yarra', 'Murrumbidgee', 'Mondego', 'Sado', 'Wye', 'Fraser'].forEach(function (n) { GEO_WRIV[n] = 1; });
/* mountain names whose Natural Earth area reaches beyond the range itself: only named inside the true range */
var GEO_FOCUS = null;
function geoNear(bb, F, k) { var mx = (F[2] - F[0]) * k, my = (F[3] - F[1]) * k; return !(bb[2] < F[0] - mx || bb[0] > F[2] + mx || bb[3] < F[1] - my || bb[1] > F[3] + my); }   // the wine areas' box: lakes named beside themselves only near the wine
var GEO_MTBOX = { Vosges: [6.4, 47.6, 7.9, 49.15] };
function geoMtOk(n, frame) { var b = GEO_MTBOX[n]; if (!b) return true; var cx = (Math.max(frame[0], b[0]) + Math.min(frame[2], b[2])) / 2, cy = (Math.max(frame[1], b[1]) + Math.min(frame[3], b[3])) / 2; return frame[0] < b[2] && frame[2] > b[0] && frame[1] < b[3] && frame[3] > b[1] && cx >= b[0] && cy >= b[1]; }
/* rivers, seas, lakes and mountain ranges: named where there's room once the wine places are labeled */
var GEO_UID = 0;
function geoGeoLabels(d, P, W, H, placed, mode, frame, fx, part) {
  fx = fx || 1; var WAT = part !== 'land', LAND = part !== 'water';
  var out = '', clip = null, degPx = (frame[3] - frame[1]) / H, homeP = geoPolys(d.home);           // degrees of latitude per pixel: how zoomed in we are
  var free = function (r) { return r[0] >= 2 && r[1] >= 2 && r[0] + r[2] <= W - 2 && r[1] + r[3] <= H - 2 && !placed.some(function (q) { return r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]; }); };
  // an area name (sea, lake, range): try a grid of spots inside the area, nearest its visible middle first
  var area = function (name, polys, cls, f, spacing, wholeBox, noWrap) {
    if (!noWrap && area(name, polys, cls, f, spacing, wholeBox, true)) return true;
    var lines = [name];
    if (!noWrap) { var ws = name.split(' '); if (ws.length < 2) return false; var cut = Math.ceil(ws.length / 2); if (ws[cut - 1] === 'of' || ws[cut - 1] === 'du') cut++; lines = [ws.slice(0, cut).join(' '), ws.slice(cut).join(' ')]; if (!lines[1]) return false; }
    var longest = Math.max.apply(null, lines.map(function (l) { return l.length; }));
    var w = longest * f * (spacing ? (cls === 'gm-gm' || cls === 'gm-gn' ? 0.82 : 0.66) : 0.56) + 6, h = f * 1.3 * lines.length, cand = [], nx = 14, ny = 11;
    for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++) {
      var x = (i + 0.5) * W / nx, y = (j + 0.5) * H / ny;
      var gq = P.inv(x, y); if (clip && (gq[0] < clip[0] || gq[0] > clip[2] || gq[1] < clip[1] || gq[1] > clip[3])) continue;
      if (geoInside(gq, polys)) cand.push([x, y]);
    }
    if (!cand.length) return false;
    var mx = cand.reduce(function (a, c) { return a + c[0]; }, 0) / cand.length, my = cand.reduce(function (a, c) { return a + c[1]; }, 0) / cand.length;
    cand.sort(function (a, b) { return Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my); });
    for (var c = 0; c < cand.length; c++) {
      var r = [cand[c][0] - w / 2, cand[c][1] - h / 2, w, h];
      if (!free(r) || r[0] < 2 || r[0] + w > W - 2) continue;
      if (wholeBox && ![[r[0] + w * 0.15, r[1] + h / 2], [r[0] + w * 0.85, r[1] + h / 2], [r[0] + w / 2, r[1] + h * 0.2], [r[0] + w / 2, r[1] + h * 0.8]].every(function (q) { return geoInside(P.inv(q[0], q[1]), polys); })) continue;
      placed.push(r);
      lines.forEach(function (ln, j) { out += '<text class="' + cls + '" x="' + cand[c][0].toFixed(1) + '" y="' + (cand[c][1] + f * 0.35 + (j - (lines.length - 1) / 2) * f * 1.25).toFixed(1) + '" font-size="' + f + '">' + esc(ln) + '</text>'; });
      return true;
    }
    return false;
  };
  // v6.0 a water name that won't fit inside or along its feature: set beside it, level, in the first free spot
  var beside = function (name, polys, cls, f) {
    var bb = geoBox(polys), F = GEO_FOCUS; if (!F) return false;
    var mx = (F[2] - F[0]) * 0.03, my = (F[3] - F[1]) * 0.03; if (bb[2] < F[0] - mx || bb[0] > F[2] + mx || bb[3] < F[1] - my || bb[1] > F[3] + my) return false;
    var a = P([Math.max(bb[0], frame[0]), Math.min(bb[3], frame[3])]), z = P([Math.min(bb[2], frame[2]), Math.max(bb[1], frame[1])]);
    if (z[0] < 0 || a[0] > W || z[1] < 0 || a[1] > H) return false;
    var w = name.length * f * 0.56 + 6, h = f * 1.3, cx = (a[0] + z[0]) / 2, cy = (a[1] + z[1]) / 2;
    var spots = [[z[0] + 4, cy - h / 2], [a[0] - w - 4, cy - h / 2], [cx - w / 2, a[1] - h - 3], [cx - w / 2, z[1] + 3], [z[0] + 4, a[1] - h], [a[0] - w - 4, z[1]]];
    for (var k = 0; k < spots.length; k++) { var r = [spots[k][0], spots[k][1], w, h]; if (!free(r)) continue; placed.push(r);
      out += '<text class="' + cls + '" x="' + (r[0] + w / 2).toFixed(1) + '" y="' + (r[1] + h * 0.74).toFixed(1) + '" font-size="' + f.toFixed(1) + '">' + esc(name) + '</text>'; return true; }
    return false;
  };
  var riverLevel = function (x, fs) {              // a river with no room to run its name along it: a level name at a free spot on or beside its course
    var f = (fs || 11) * fx, w = x.n.length * f * 0.56 + 6, h = f * 1.3, pts = [];
    geoLines(x.l).forEach(function (line) { line.forEach(function (q) { var v = P(q); if (v[0] > 8 && v[1] > 8 && v[0] < W - 8 && v[1] < H - 8) pts.push(v); }); });
    if (pts.length < 3) return false;
    var order = []; for (var t = 0; t < pts.length; t += Math.max(1, Math.floor(pts.length / 12))) order.push(pts[t]);
    order.sort(function (A, B) { return Math.hypot(A[0] - W / 2, A[1] - H / 2) - Math.hypot(B[0] - W / 2, B[1] - H / 2); });
    for (var k = 0; k < order.length; k++) { var v = order[k];
      var opts = [[v[0] - w / 2, v[1] - h / 2], [v[0] + 6, v[1] - h / 2], [v[0] - w - 6, v[1] - h / 2], [v[0] - w / 2, v[1] - h - 4], [v[0] - w / 2, v[1] + 4]];
      for (var o = 0; o < opts.length; o++) { var r = [opts[o][0], opts[o][1], w, h]; if (!free(r)) continue; placed.push(r);
        out += '<text class="gm-gr" x="' + (r[0] + w / 2).toFixed(1) + '" y="' + (r[1] + h * 0.74).toFixed(1) + '" font-size="' + f.toFixed(1) + '">' + esc(x.n) + '</text>'; return true; } }
    return false;
  };
  if (LAND) (d.nb || []).forEach(function (x) { area(x.n.toUpperCase(), geoPolys(x.p), 'gm-gn', 11.5 * fx, true, true, true); });   // v4.15 neighboring countries
  if (WAT) (d.seas || []).filter(function (x) { return x.r <= (degPx > 0.004 ? 3 : 5); }).sort(function (a, b) { return a.r - b.r; }).forEach(function (x) { var pp = geoPolys(x.p); if (!area(x.n, pp, 'gm-gs', 13 * fx, true, true) && !area(x.n, pp, 'gm-gs', 11 * fx, true, false)) area(x.n, pp, 'gm-gs', 9.5 * fx, false, false); });
  if (LAND) (d.mts || []).filter(function (x) { return x.r <= (degPx > 0.004 ? 5 : 9) && (mode !== 'country' || x.h) && geoMtOk(x.n, frame); }).sort(function (a, b) { return a.r - b.r; }).forEach(function (x) { clip = GEO_MTBOX[x.n] || null; area(x.n.toUpperCase(), geoPolys(x.p), 'gm-gm', 11.5 * fx, true, false); clip = null; });
  if (WAT) (d.lakesN || []).forEach(function (x) { var pp = geoPolys(x.p); if (mode !== 'country' && GEO_FOCUS && !geoNear(geoBox(pp), GEO_FOCUS, 0.03)) return; if (!area(x.n, pp, 'gm-gs', 12 * fx, false, true) && !beside(x.n, pp, 'gm-gs', 11.5 * fx)) beside(x.n, pp, 'gm-gs', 10 * fx); });
  if (WAT) (d.pts || []).forEach(function (x) {                      // single named points: the Gironde estuary
    var v = P([x.x, x.y]), f = 12.5 * fx, w = x.n.length * f * 0.56 + 6, h = f * 1.3, r = [v[0] - w / 2, v[1] - h / 2, w, h];
    if (free(r)) { placed.push(r); out += '<text class="gm-gr" x="' + v[0].toFixed(1) + '" y="' + (v[1] + f * 0.35).toFixed(1) + '" font-size="' + f + '">' + esc(x.n) + '</text>'; }
  });
  // rivers: the name runs along the river's longest stretch on the map
  var maxR = degPx > 0.03 ? 5 : degPx > 0.012 ? 6 : degPx > 0.004 ? 8 : 9, done = {};
  if (WAT) [1, 0.85].forEach(function (shrink) { (d.rivers || []).filter(function (x) { return x.n && (x.r <= maxR || GEO_WRIV[x.n]); }).sort(function (a, b) { return (GEO_WRIV[b.n] ? 1 : 0) - (GEO_WRIV[a.n] ? 1 : 0) || a.r - b.r; }).forEach(function (x) {
    if (done[x.n]) return;
    var f = 12 * fx * shrink, tw = x.n.length * f * 0.56 + 8, best = null;
    geoLines(x.l).forEach(function (line) {
      var pts = line.map(P), run = [], runs = [];
      pts.forEach(function (q) { if (q[0] > 4 && q[1] > 4 && q[0] < W - 4 && q[1] < H - 4) run.push(q); else { if (run.length > 1) runs.push(run); run = []; } });
      if (run.length > 1) runs.push(run);
      runs.forEach(function (r) { var L = 0; for (var i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); if (!best || L > best.L) best = { r: r, L: L }; });
    });
    if (!best || best.L < tw * 1.3) return;
    var r = best.r, need = tw * 1.1, cum = [0];
    for (var i = 1; i < r.length; i++) cum.push(cum[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]));
    var at = function (L) { for (var i = 1; i < r.length; i++) if (cum[i] >= L) { var t = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [r[i - 1][0] + (r[i][0] - r[i - 1][0]) * t, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * t]; } return r[r.length - 1]; };
    (shrink < 1 ? [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72, 0.22, 0.78, 0.15, 0.85, 0.08, 0.92] : [0.5, 0.35, 0.65, 0.22, 0.78, 0.12, 0.88]).some(function (pos) {
      var L0 = best.L * pos - need / 2, L1 = L0 + need; if (L0 < 0 || L1 > best.L) return false;
      var seg = []; for (var k = 0; k <= 12; k++) seg.push(at(L0 + (L1 - L0) * k / 12));
      var chord = Math.hypot(seg[12][0] - seg[0][0], seg[12][1] - seg[0][1]); if (chord < need * (shrink < 1 ? 0.62 : 0.72)) return false;   // too twisty to read
      if (seg[12][0] < seg[0][0]) seg.reverse();
      var A = seg[0], B = seg[12], dev = 0;          // how far the river strays from a straight line here
      seg.forEach(function (q) { var t = Math.abs((B[0] - A[0]) * (A[1] - q[1]) - (A[0] - q[0]) * (B[1] - A[1])) / chord; if (t > dev) dev = t; });
      if (dev > f * (shrink < 1 ? 1.3 : 0.9)) return false;
      var ang = Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI; if (Math.abs(ang) > (shrink < 1 ? 75 : 60)) return false;
      if (mode === 'country' && !geoInside(P.inv((A[0] + B[0]) / 2, (A[1] + B[1]) / 2), homeP)) return false;   // country maps: only the country's own rivers
      var boxes = seg.map(function (q) { return [q[0] - f * 0.55, q[1] - f * 1.2, f * 1.1, f * 1.35]; });
      if (!boxes.every(free)) return false;
      boxes.forEach(function (bx) { placed.push(bx); }); done[x.n] = 1;
      var mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
      out += '<text class="gm-gr" font-size="' + f.toFixed(1) + '" x="' + mx.toFixed(1) + '" y="' + (my - 3).toFixed(1) + '" transform="rotate(' + ang.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1) + ')">' + esc(x.n) + '</text>';
      return true;
    });
  }); });
  if (WAT) (d.rivers || []).filter(function (x) { return x.n && !done[x.n] && (x.r <= Math.min(maxR, 6) || GEO_WRIV[x.n]); }).sort(function (a, b) { return (GEO_WRIV[b.n] ? 1 : 0) - (GEO_WRIV[a.n] ? 1 : 0) || a.r - b.r; }).forEach(function (x) { if (!done[x.n] && (riverLevel(x) || riverLevel(x, 9.5))) done[x.n] = 1; });
  return out;
}
function geoKeyHTML(pl) {
  var ks = Object.keys(pl.tones).filter(Boolean); if (pl.mode !== 'region' || ks.length < 2) return '';
  return '<div class="gm-key">' + ks.map(function (k) { return '<span><i class="gm-sw ' + pl.tones[k] + '"></i>' + esc(k) + '</span>'; }).join('') + '</div>';
}

/* the map card on a page; filled in once the country's file is ready */
function geoCardHTML(p) {
  var c = p.t === 'app' ? (D3G.rows[p.i] ? atCountry(D3G.rows[p.i]) : '') : p.c; if (!GEO_CC[c]) return '';
  return '<section class="at-gm" data-gmap=\'' + esc(JSON.stringify(p)) + '\'><p class="at-k">Map</p><div class="gm-box"><div class="gm-wait">Drawing the map…</div></div><div class="gm-under"></div><p class="gm-note" hidden></p></section>';
}
/* v4.53 a small map for Today's appellation on the home screen, when it has no photo: the area highlighted in its landscape, no labels */
function geoThumbSVG(d, pl, W, H) {
  var f = pl.frame.slice(), cx = (f[0] + f[2]) / 2, cy = (f[1] + f[3]) / 2, kx = Math.cos(cy * Math.PI / 180);
  var hw = (f[2] - f[0]) / 2 * 1.35, hh = (f[3] - f[1]) / 2 * 1.35, want = H / W;   // a little more landscape, then match the box's shape
  if (hh / (hw * kx) < want) hh = hw * kx * want; else hw = hh / want / kx;
  var P = geoProj([cx - hw, cy - hh, cx + hw, cy + hh], W, H, 0), cur = pl.cur;
  var s = '<svg class="gmap gm-th" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' +
    '<rect class="gm-sea" width="' + W + '" height="' + H + '"/><path class="gm-land" d="' + geoD(geoPolys(d.land), P) + '"/><path class="gm-home" d="' + geoD(geoPolys(d.home), P) + '"/>' +
    (d.lakes && d.lakes.length ? '<path class="gm-sea" d="' + geoD(geoPolys(d.lakes), P) + '"/>' : '') + '<path class="gm-border" d="' + geoLD(geoLines(d.borders), P) + '"/>';
  pl.have.forEach(function (x) { if (String(x.i) !== cur && !pl.wide(x) && !(d.mk && d.mk[x.i])) s += '<path class="gm-app" stroke-width="0.6" d="' + geoD(pl.polysOf[x.i], P) + '"/>'; });
  var m = d.mk && d.mk[cur];
  if (m) { var v = P([m[0] / 1e4, m[1] / 1e4]); s += '<circle class="gm-dot cur" cx="' + v[0].toFixed(1) + '" cy="' + v[1].toFixed(1) + '" r="5"/>'; }
  else if (pl.polysOf[cur]) s += '<path class="gm-app cur" stroke-width="1.1" d="' + geoD(pl.polysOf[cur], P) + '"/>';
  return s + '</svg>';
}
function geoThumbFill() {
  $$('[data-gthumb]').forEach(function (el) {
    if (el.getAttribute('data-gdone')) return; el.setAttribute('data-gdone', '1');
    var p; try { p = JSON.parse(el.getAttribute('data-gthumb')); } catch (e) { return; }
    var row = D3G.rows[p.i]; if (!row) return; var c = atCountry(row);
    geoLoad(c).then(function (d) {
      if (!el.isConnected) return;
      var q = d && d.apps[p.i] ? p : { t: 'region', c: c, r: row[1] }, pl = d && geoPlan(d, q);
      if (!pl || !pl.frame || !pl.frame.length) { el.remove(); return; }
      if (q.t === 'region') pl.cur = null;
      el.innerHTML = geoThumbSVG(d, pl, Math.round(el.clientWidth || 84), Math.round(el.clientHeight || 84));
    });
  });
}
var GEO_CARD = {};
function geoFill() {
  $$('#atlas [data-gmap]').forEach(function (el) {
    var p; try { p = JSON.parse(el.getAttribute('data-gmap')); } catch (e) { return; }
    var c = p.t === 'app' ? atCountry(D3G.rows[p.i]) : p.c;
    geoLoad(c).then(function (d) {
      if (!d || !el.isConnected) { if (!d) el.remove(); return; }
      if (p.t === 'app' && !d.apps[p.i]) {          // an IGP or a name the open data doesn't carry: show its region instead
        var row = D3G.rows[p.i]; p = { t: 'region', c: c, r: row[1] }; var n0 = el.querySelector('.gm-note'); n0.hidden = false;
        n0.textContent = 'No boundary in the open appellation data for ' + row[4] + '; showing ' + row[1] + '.';
      }
      var pl = geoPlan(d, p); if (!pl) { (el.closest('.g2-map') || el).remove(); return; }
      var box = el.querySelector('.gm-box'), W = Math.round(box.clientWidth || 340), wide = !!el.closest('.at-top2') && window.innerWidth >= 760, H = Math.round(wide ? Math.min(W * pl.aspect, W * 0.85, window.innerHeight * 0.55, 560) : pl.mode === 'country' ? Math.min(W * pl.aspect, W * 0.82, window.innerHeight * 0.45, 420) : pl.set ? Math.min(W * pl.aspect, W * 0.86, 460) : Math.min(W * pl.aspect, W * 0.62, window.innerHeight * 0.34, 340));   // beside the quality graphic on a wide screen it can be taller   // a preview: tap for full screen
      box.innerHTML = geoSVG(d, pl, W, H, 1, true); GEO_CARD.p = p; box.setAttribute('data-gp', JSON.stringify(p));
      el.querySelector('.gm-under').innerHTML = pl.set ? g2MapKey(pl) : geoKeyHTML(pl);
      if (pl.note) { var n = el.querySelector('.gm-note'); n.hidden = false; n.textContent = pl.note; }
    });
  });
}
var geoRT; window.addEventListener('resize', function () { clearTimeout(geoRT); geoRT = setTimeout(function () { if (document.body.getAttribute('data-view') === 'atlas' && !document.querySelector('.gmv')) geoFill(); }, 250); });
/* tap the card: open it full screen; inside, tap a shape to go to that page */
document.addEventListener('click', function (e) {
  var box = e.target.closest('#atlas .gm-box'); if (!box || !box.querySelector('svg') || document.querySelector('.gmv')) return;
  var p = JSON.parse(box.getAttribute('data-gp') || '{}'), c = p.t === 'app' ? atCountry(D3G.rows[p.i]) : p.c;
  geoLoad(c).then(function (d) { if (d) geoOpen(d, p, p.t === 'set' ? g2SetTitle(p) : p.t === 'app' ? D3G.rows[p.i][4] : p.t === 'region' ? p.r : p.t === 'sub' ? p.s : p.c); });
});
var GEO_V = null;
/* v4.28 pinch the map card on the page: the map opens full screen and the same pinch zooms it */
(function () {
  var g = null, dist = function (t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1; };
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 2 || document.querySelector('.gmv')) return; var box = e.target.closest && e.target.closest('#atlas .gm-box'); if (!box || !box.querySelector('svg')) return;
    e.preventDefault();
    var p = JSON.parse(box.getAttribute('data-gp') || '{}'), c = p.t === 'app' ? atCountry(D3G.rows[p.i]) : p.c;
    g = { d0: dist(e.touches), k0: 1, ready: false, mx: (e.touches[0].clientX + e.touches[1].clientX) / 2, my: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
    geoLoad(c).then(function (d) { if (!d || !g) return; geoOpen(d, p, p.t === 'set' ? g2SetTitle(p) : p.t === 'app' ? D3G.rows[p.i][4] : p.t === 'region' ? p.r : p.t === 'sub' ? p.s : p.c); if (GEO_V) { var s0 = GEO_V.s(), b0 = GEO_V.st.getBoundingClientRect(); g.o = { k: s0.k, x: s0.x, y: s0.y, mx: g.mx - b0.left, my: g.my - b0.top }; g.k0 = s0.k; g.ready = true; } });
  }, { passive: false, capture: true });
  document.addEventListener('touchmove', function (e) {
    if (!g) return; e.preventDefault(); if (!g.ready || e.touches.length < 2 || !GEO_V || !GEO_V.alive()) return;
    var b = GEO_V.st.getBoundingClientRect(), mx = (e.touches[0].clientX + e.touches[1].clientX) / 2, my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    GEO_V.pinchTo(g.o, Math.max(1, g.k0 * dist(e.touches) / g.d0), mx - b.left, my - b.top);
  }, { passive: false, capture: true });
  var end = function (e) { if (g && (!e.touches || e.touches.length < 2)) g = null; };
  document.addEventListener('touchend', end, true); document.addEventListener('touchcancel', end, true);
  document.addEventListener('gesturestart', function (e) { if (e.target.closest && e.target.closest('#atlas .gm-box')) e.preventDefault(); }, { passive: false });
})();
function geoOpen(d, p, title) {
  var pl = geoPlan(d, p); if (!pl) return;
  var v = document.createElement('div'); v.className = 'mapv gmv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', title);
  v.innerHTML = '<div class="mapv-top"><b>' + esc(title) + '<small>Boundaries: ' + esc(GEO_SRC[pl.c] || 'EuroWineMap') + ' · Natural Earth</small></b><button type="button" data-mx>Done</button></div><div class="mapv-st"><div class="gmv-in"></div></div>' + (geoKeyHTML(pl) ? '<div class="gmv-key">' + geoKeyHTML(pl) + '</div>' : '') + '<div class="mapv-hint">Pinch or double-tap to zoom · tap a place to open it</div>';
  document.body.appendChild(v);
  var st = v.querySelector('.mapv-st'), inner = v.querySelector('.gmv-in'), w, h, R = 1, S = { k: 1, x: 0, y: 0, min: 1 }, P = {}, last = 0, pinch = null, moved = 0, rt, dbl = 0;
  var draw = function () { inner.innerHTML = geoSVG(d, pl, Math.round(w * R), Math.round(h * R), R); inner.style.width = Math.round(w * R) + 'px'; inner.style.height = Math.round(h * R) + 'px'; };
  var apply = function () { inner.style.transform = 'translate(' + S.x + 'px,' + S.y + 'px) scale(' + (S.k / R) + ')'; };
  var clamp = function () { var W = st.clientWidth, H = st.clientHeight, ww = w * S.k, hh = h * S.k; S.x = ww <= W ? (W - ww) / 2 : Math.min(0, Math.max(W - ww, S.x)); S.y = hh <= H ? (H - hh) / 2 : Math.min(0, Math.max(H - hh, S.y)); };
  var lastDraw = 0, live = function () { var k = Math.min(6, Math.max(1, S.k)), now = Date.now(); if ((k / R > 1.3 || k / R < 0.8) && now - lastDraw > 110) { lastDraw = now; R = k; draw(); apply(); } };   // v4.15 mid-pinch: names ride with the map; a redraw keeps them readable
  var settle = function () { live(); clearTimeout(rt); rt = setTimeout(function () { var k = Math.min(6, Math.max(1, S.k)); if (Math.abs(k / R - 1) > 0.06) { R = k; draw(); apply(); } }, 120); };   // redraw sharp, with more names, once a zoom settles
  var fit = function () { var W = st.clientWidth, H = st.clientHeight; w = W; h = Math.round(W * pl.aspect); if (h > H) { h = H; w = Math.round(H / pl.aspect); } S.min = 1; S.k = 1; R = 1; draw(); clamp(); apply(); };
  var zoomAt = function (k, cx, cy) { k = Math.max(S.min, Math.min(8, k)); S.x = cx - (cx - S.x) * k / S.k; S.y = cy - (cy - S.y) * k / S.k; S.k = k; clamp(); apply(); settle(); };
  var pinchTo = function (o, k, mx, my) {               // v4.40 Photos-style: the spot under the fingers stays under them, so two fingers zoom and pan together
    k = Math.max(S.min, Math.min(8, k)); S.x = mx - (o.mx - o.x) / o.k * k; S.y = my - (o.my - o.y) / o.k * k; S.k = k; clamp(); apply(); settle(); };
  var key = function (e) { if (e.key === 'Escape') close(); };
  var close = function () { window.removeEventListener('resize', fit); document.removeEventListener('keydown', key); v.remove(); };
  document.addEventListener('keydown', key); window.addEventListener('resize', fit); fit();
  GEO_V = { zoomAt: function (k, x, y) { zoomAt(k, x, y); }, pinchTo: function (o, k, x, y) { pinchTo(o, k, x, y); }, s: function () { return { k: S.k, x: S.x, y: S.y }; }, k: function () { return S.k; }, st: st, alive: function () { return v.isConnected; } };   // v4.28 a pinch that began on the page's map card carries on here
  v.querySelector('[data-mx]').onclick = close;
  var rel = function (e) { var b = st.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  st.addEventListener('pointerdown', function (e) {
    try { st.setPointerCapture(e.pointerId); } catch (x) {} P[e.pointerId] = rel(e); moved = 0;
    var ids = Object.keys(P);
    if (ids.length === 2) { var a = P[ids[0]], b = P[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: S.k, x: S.x, y: S.y, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; }
    else if (ids.length === 1) { var now = Date.now(); if (now - last < 300) { var q = rel(e); zoomAt(S.k > 1.2 ? 1 : 3, q.x, q.y); last = 0; dbl = now; moved = 99; } else last = now; }
  });
  st.addEventListener('pointermove', function (e) {
    if (!P[e.pointerId]) return; var q = rel(e), ids = Object.keys(P);
    if (ids.length === 1) { var dx = q.x - P[e.pointerId].x, dy = q.y - P[e.pointerId].y; moved += Math.abs(dx) + Math.abs(dy); S.x += dx; S.y += dy; P[e.pointerId] = q; clamp(); apply(); return; }
    moved = 99; P[e.pointerId] = q; var a = P[ids[0]], b = P[ids[1]]; if (!pinch) return;
    pinchTo(pinch, pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
  });
  var up = function (e) {
    var single = Object.keys(P).length === 1; delete P[e.pointerId]; if (Object.keys(P).length < 2) pinch = null;
    if (!single || moved > 8 || e.type === 'pointercancel') return;
    var hit = document.elementsFromPoint(e.clientX, e.clientY).filter(function (n) { return n.getAttribute && (n.getAttribute('data-geo') || n.getAttribute('data-geor')); })[0];
    if (!hit) return;
    var t0 = Date.now();
    setTimeout(function () {                         // wait: a second tap may be a double-tap zoom
      if (dbl >= t0 - 20) return;
      close();
      if (hit.getAttribute('data-geo')) atGo({ t: 'app', i: +hit.getAttribute('data-geo') });
      else atGo({ t: 'region', c: pl.c, r: hit.getAttribute('data-geor') });
    }, 300);
  };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('wheel', function (e) {          // v4.40 trackpad like Photos on a Mac: two-finger swipe pans, pinch (sent as ctrl + wheel) zooms
    e.preventDefault(); var q = rel(e);
    if (e.ctrlKey) { zoomAt(S.k * Math.exp(-e.deltaY * 0.01), q.x, q.y); return; }
    if (S.k <= S.min + 0.01 && !e.deltaX) { zoomAt(S.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15), q.x, q.y); return; }   // a plain mouse wheel on the whole map still zooms
    S.x -= e.deltaX; S.y -= e.deltaY; clamp(); apply();
  }, { passive: false });
  var gk = 0;                                            // Safari on a Mac reports trackpad pinches as gesture events
  st.addEventListener('gesturestart', function (e) { if (Object.keys(P).length) return; e.preventDefault(); gk = S.k; });
  st.addEventListener('gesturechange', function (e) { if (Object.keys(P).length || !gk) return; e.preventDefault(); var q = rel(e); zoomAt(gk * e.scale, q.x, q.y); });
  st.addEventListener('gestureend', function () { gk = 0; });
}
/*build*/(window.__V = window.__V || {})['geomap'] = 'v7.3.1';
