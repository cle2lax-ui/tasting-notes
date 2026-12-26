/* Tasting Notes — Dashboard tab, and the grape-name standardizing behind it (also used by the quiet
   "Did you mean…?" hint on the Tasting screen).

   Grape names: every name the taster writes is read the same way, whatever the spelling:
   - synonyms count as one grape (Shiraz = Syrah, Garnacha = Grenache, Spätburgunder = Pinot Noir…);
   - a name one or two letters off a known grape is read as that grape ("Sryah" = Syrah);
   - qualifiers are dropped ("Muscat - unfortified" = Muscat);
   - a blend counts by its family when it is a recognized one (GSM, Bordeaux, Rioja, Champagne, Super Tuscan,
     Bordeaux white, Cape white), otherwise by its first-named (main) grape.
   Nothing saved is rewritten: the Dashboard reads every wine this way each time it draws, so a better rule
   improves every past wine too. */

/* ---- grape names */
var G_EXTRA = ['Airén', 'Bobal', 'Meunier', 'Muscadelle', 'Petite Sirah', 'Colombard', 'Macabeo', 'Xarel-lo', 'Parellada', 'Saperavi', 'Cinsault', 'Ugni Blanc',
  'Melon de Bourgogne', 'Spätburgunder', 'Garnacha Tinta', 'Tinta Roriz', 'Moscato', 'Steen', 'Mataro', 'Pinot Nero', 'Cot', 'Grauburgunder', 'Weissburgunder'];
var G_SYN2 = { 'viura': 'macabeo', 'macabeu': 'macabeo', 'cabernet': 'cabernet sauvignon', 'cab': 'cabernet sauvignon', 'cab sav': 'cabernet sauvignon', 'cab franc': 'cabernet franc', 'pinot meunier': 'meunier',
  'sauv blanc': 'sauvignon blanc', 'chard': 'chardonnay', 'gewurz': 'gewurztraminer', 'gruner': 'gruner veltliner', 'ull de llebre': 'tempranillo', 'mazuelo': 'carignan',
  'garnacha blanca': 'grenache blanc', 'petite syrah': 'petite sirah', 'durif': 'petite sirah', 'carmenere': 'carmenere', 'nerello': 'nerello mascalese', 'melon': 'melon blanc' };
var G_QUAL = /\b(unfortified|fortified|old vines?|vieilles vignes|off dry|dry|sweet|late harvest|reserve|reserva|blend|blends|rose|sparkling|still|dominant|led|based|cuvee|field)\b/g;
var G_IDX = null;
function gNorm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function gKeyOf(n) { var k = gNorm(n); k = G_SYN2[k] || k; return SYNMAP[k] || k; }          // one key per grape, synonyms folded
function gIndex() {
  if (G_IDX) return G_IDX;
  var names = {}, spell = {};                                            // key -> display name; spelling -> the name to suggest
  (window.WSET_LISTS ? WSET_LISTS.grape : []).concat(G_EXTRA).forEach(function (n) {
    var k = gKeyOf(n); if (!names[k]) names[k] = n; if (!spell[gNorm(n)]) spell[gNorm(n)] = n;
  });
  Object.keys(G_SYN2).forEach(function (s) { if (!spell[s] && s.length > 5) spell[s] = names[G_SYN2[s]] || s; });
  G_IDX = { names: names, spell: spell, spellings: Object.keys(spell) };
  return G_IDX;
}
function gDist(a, b, cap) {                                              // edit distance with swapped letters as one edit (Damerau, restricted)
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  var d = [], i, j;
  for (i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (j = 0; j <= b.length; j++) d[0][j] = j;
  for (i = 1; i <= a.length; i++) {
    var best = cap + 1;
    for (j = 1; j <= b.length; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      if (d[i][j] < best) best = d[i][j];
    }
    if (best > cap) return cap + 1;
  }
  return d[a.length][b.length];
}
// one written name -> { key, name, raw, fixed (a typo was corrected), known }
function gFix(raw) {
  var I = gIndex(), n = gNorm(raw).replace(G_QUAL, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  if (n === 'gsm' || n === 'sgm') return { key: 'fam:gsm', name: 'GSM', raw: raw, known: true, gsm: true };
  var k = gKeyOf(n);
  if (I.names[k]) return { key: k, name: I.names[k], raw: raw, known: true, spelled: I.spell[n] || I.names[k] };
  var cap = n.length >= 8 ? 2 : n.length >= 5 ? 1 : 0, best = null, bd = cap + 1, tie = false;
  if (cap) I.spellings.forEach(function (s) { var dd = gDist(n, s, cap); if (dd < bd) { bd = dd; best = s; tie = false; } else if (dd === bd && best && gKeyOf(s) !== gKeyOf(best)) tie = true; });
  if (best && bd <= cap && !tie) { var kk = gKeyOf(best); return { key: kk, name: I.names[kk] || I.spell[best], raw: raw, known: true, fixed: true, spelled: I.spell[best] }; }
  var t = String(raw).trim(); return { key: n, name: t.charAt(0).toUpperCase() + t.slice(1), raw: raw, known: false };
}
function gSplit(raw) { return String(raw || '').split(/\s*(?:,|\/|&|\+|;|\band\b|\s[-–]\s)\s*/i).map(function (p) { return p.trim(); }).filter(Boolean); }
function gTokens(raw) {
  var out = [], seen = {};
  gSplit(raw).forEach(function (p) {
    var f = gFix(p); if (!f) return;
    (f.gsm ? ['grenache', 'syrah', 'mourvedre'].map(function (k) { return { key: k, name: gIndex().names[k], raw: p, known: true }; }) : [f]).forEach(function (x) {
      if (!seen[x.key]) { seen[x.key] = 1; out.push(x); } });
  });
  return out;
}
var G_FAMS = [                                                            // recognized blends; profile = the grape whose structure stands in for the family
  { id: 'gsm', label: 'GSM blend', profile: 'grenache', test: function (h, n) { return (h.grenache && (h.syrah || h.mourvedre)) || (h.mourvedre && h.syrah); } },
  { id: 'bdx', label: 'Bordeaux blend', profile: 'cabernet sauvignon', test: function (h, n, all) { return n >= 2 && all(['cabernet sauvignon', 'merlot', 'cabernet franc', 'petit verdot', 'malbec', 'carmenere']); } },
  { id: 'bdxw', label: 'Bordeaux white blend', profile: 'sauvignon blanc', test: function (h, n, all) { return h['sauvignon blanc'] && h.semillon && all(['sauvignon blanc', 'semillon', 'muscadelle']); } },
  { id: 'rioja', label: 'Rioja blend', profile: 'tempranillo', test: function (h) { return h.tempranillo && (h.grenache || h.graciano || h.carignan); } },
  { id: 'champ', label: 'Champagne blend', profile: '', test: function (h, n, all) { return n >= 2 && all(['chardonnay', 'pinot noir', 'meunier']); } },
  { id: 'stus', label: 'Super Tuscan', profile: 'sangiovese', test: function (h) { return h.sangiovese && (h['cabernet sauvignon'] || h.merlot || h['cabernet franc']); } },
  { id: 'capew', label: 'Cape white blend', profile: 'chenin blanc', test: function (h, n) { return h['chenin blanc'] && n >= 2; } }
];
// the group a wine's grape answer counts in: { key, label, profile, keys }
function grapeGroup(raw) {
  var t = gTokens(raw); if (!t.length) return null;
  var keys = t.map(function (x) { return x.key; }), h = {}; keys.forEach(function (k) { h[k] = 1; });
  var all = function (set) { return keys.every(function (k) { return set.indexOf(k) >= 0; }); };
  if (keys.length > 1) for (var i = 0; i < G_FAMS.length; i++) if (G_FAMS[i].test(h, keys.length, all)) return { key: 'fam:' + G_FAMS[i].id, label: G_FAMS[i].label, profile: G_FAMS[i].profile, keys: keys };
  return { key: keys[0], label: t[0].name, profile: keys[0], keys: keys };
}
// the quiet hint: a corrected spelling, only when something was actually misspelled
function grapeHint(raw) {
  var parts = gSplit(raw); if (!parts.length) return '';
  var any = false, out = parts.map(function (p) { var f = gFix(p); if (f && f.fixed) { any = true; return f.spelled || f.name; } return p; });
  return any ? out.join(', ') : '';
}

/* ---- typical structure by grape (WSET D3 norms), on the SAT's five steps: 0 Low/Light, 1 Medium Minus, 2 Medium, 3 Medium Plus, 4 High/Full */
var G_PRO = {
  'pinot noir': { acidity: [3, 4], tannin: [1, 3], body: [1, 3], alcohol: [2, 3] }, 'nebbiolo': { acidity: [3, 4], tannin: [4, 4], body: [2, 4], alcohol: [3, 4] },
  'syrah': { acidity: [2, 3], tannin: [2, 4], body: [2, 4], alcohol: [2, 4] }, 'grenache': { acidity: [1, 2], tannin: [1, 3], body: [2, 4], alcohol: [3, 4] },
  'merlot': { acidity: [2, 3], tannin: [2, 3], body: [2, 4], alcohol: [2, 4] }, 'cabernet sauvignon': { acidity: [3, 4], tannin: [3, 4], body: [2, 4], alcohol: [2, 4] },
  'cabernet franc': { acidity: [3, 3], tannin: [2, 3], body: [2, 3], alcohol: [2, 3] }, 'malbec': { acidity: [2, 3], tannin: [2, 3], body: [3, 4], alcohol: [2, 4] },
  'tempranillo': { acidity: [2, 3], tannin: [2, 3], body: [2, 3], alcohol: [2, 3] }, 'sangiovese': { acidity: [3, 4], tannin: [3, 4], body: [2, 3], alcohol: [2, 3] },
  'barbera': { acidity: [4, 4], tannin: [1, 2], body: [2, 3], alcohol: [2, 3] }, 'gamay': { acidity: [3, 4], tannin: [0, 1], body: [0, 2], alcohol: [1, 2] },
  'zinfandel': { acidity: [2, 3], tannin: [2, 3], body: [3, 4], alcohol: [4, 4] }, 'mourvedre': { acidity: [2, 3], tannin: [3, 4], body: [3, 4], alcohol: [3, 4] },
  'xinomavro': { acidity: [4, 4], tannin: [4, 4], body: [2, 3], alcohol: [2, 3] }, 'pinotage': { acidity: [2, 3], tannin: [2, 3], body: [3, 4], alcohol: [3, 4] },
  'carmenere': { acidity: [2, 3], tannin: [2, 3], body: [2, 3], alcohol: [2, 3] }, 'touriga nacional': { acidity: [2, 3], tannin: [3, 4], body: [3, 4], alcohol: [3, 4] },
  'aglianico': { acidity: [4, 4], tannin: [4, 4], body: [3, 4], alcohol: [3, 4] }, 'cinsault': { acidity: [2, 3], tannin: [1, 2], body: [1, 2], alcohol: [2, 3] },
  'carignan': { acidity: [3, 4], tannin: [3, 4], body: [2, 3], alcohol: [2, 3] }, 'blaufrankisch': { acidity: [3, 4], tannin: [2, 3], body: [2, 3], alcohol: [2, 3] },
  'chardonnay': { acidity: [2, 4], body: [2, 4], alcohol: [2, 4] }, 'sauvignon blanc': { acidity: [3, 4], body: [1, 2], alcohol: [2, 3] },
  'riesling': { acidity: [4, 4], body: [0, 2], alcohol: [0, 2] }, 'chenin blanc': { acidity: [4, 4], body: [2, 3], alcohol: [2, 3] },
  'viognier': { acidity: [1, 2], body: [3, 4], alcohol: [3, 4] }, 'gewurztraminer': { acidity: [1, 2], body: [3, 4], alcohol: [3, 4] },
  'muscat': { acidity: [1, 3], body: [1, 3], alcohol: [1, 3] }, 'pinot gris': { acidity: [1, 3], body: [2, 4], alcohol: [2, 4] },
  'pinot blanc': { acidity: [2, 3], body: [2, 3], alcohol: [2, 3] }, 'semillon': { acidity: [2, 3], body: [2, 3], alcohol: [2, 3] },
  'gruner veltliner': { acidity: [3, 4], body: [1, 3], alcohol: [2, 3] }, 'albarino': { acidity: [3, 4], body: [1, 2], alcohol: [2, 2] },
  'assyrtiko': { acidity: [4, 4], body: [2, 3], alcohol: [3, 4] }, 'melon blanc': { acidity: [3, 4], body: [0, 1], alcohol: [1, 2] },
  'grenache blanc': { acidity: [1, 2], body: [3, 4], alcohol: [3, 4] }, 'marsanne': { acidity: [1, 2], body: [3, 4], alcohol: [3, 4] },
  'roussanne': { acidity: [2, 3], body: [3, 4], alcohol: [3, 4] }, 'torrontes': { acidity: [2, 3], body: [2, 3], alcohol: [3, 4] },
  'furmint': { acidity: [4, 4], body: [2, 4], alcohol: [2, 4] }, 'vermentino': { acidity: [2, 3], body: [1, 3], alcohol: [2, 3] }
};
// v3.34: alcohol is a three-point scale in the WSET Level 4 SAT (Low, Medium, High). Its typical ranges sit on 0 / 2 / 4 of the
// five-step scale: Low = 0-1 (under about 11%), Medium = 2-3 (about 11-13.9%), High = 4 (14% and over).
function alc3(v) { return v <= 1 ? 0 : v <= 3 ? 2 : 4; }
Object.keys(G_PRO).forEach(function (k) { var r = G_PRO[k].alcohol; if (r) G_PRO[k].alcohol = [alc3(r[0]), alc3(r[1])]; });
var LV = { 'low': 0, 'light': 0, 'short': 0, 'medium minus': 1, 'medium': 2, 'medium plus': 3, 'high': 4, 'full': 4, 'long': 4, 'pronounced': 4 };
function lvOf(v) { var k = low(v); return k in LV ? LV[k] : null; }
var LV_NAME = { acidity: ['Low', 'Medium Minus', 'Medium', 'Medium Plus', 'High'], tannin: ['Low', 'Medium Minus', 'Medium', 'Medium Plus', 'High'],
  alcohol: ['Low', 'Low', 'Medium', 'Medium', 'High'], body: ['Light', 'Medium Minus', 'Medium', 'Medium Plus', 'Full'] };
function rangeText(c, r) { var n = LV_NAME[c]; return r[0] === r[1] ? n[r[0]] : n[r[0]] + ' to ' + n[r[1]]; }

/* ---- what the dashboard reads from each wine */
var D3_COUNTRIES = ['France', 'Germany', 'Austria', 'Hungary', 'Greece', 'Italy', 'Spain', 'Portugal', 'USA', 'Canada', 'Chile', 'Argentina', 'South Africa', 'Australia', 'New Zealand', 'China'];
function wStyle(w) {
  if (w.type === 'Sparkling') return 'Sparkling';
  if (w.type === 'Fortified') return 'Fortified';
  var txt = [w.producer, w.aRegion, w.aGrape, w.appNotes, w.palate].join(' ');
  if (/\b(port|porto|sherry|jerez|fino|manzanilla|amontillado|oloroso|palo cortado|madeira|marsala|banyuls|maury|vin doux naturel|tawny|lbv|colheita|rutherglen muscat|topaque)\b/i.test(txt)) return 'Fortified';
  if (/\b(champagne|cava|cr[eé]mant|prosecco|franciacorta|sekt|cap classique|trentodoc|sparkling|spumante|brut|p[eé]t[- ]?nat|m[eé]thode)\b/i.test(txt)) return 'Sparkling';
  if (/^(medium sweet|sweet|luscious)$/i.test(String(w.sweetness || ''))) return 'Sweet';
  return w.type === 'Red' ? 'Red' : w.type === 'Rosé' ? 'Rosé' : 'White';
}
function isBlind(w) { return !w.open && !!(String(w.gGrape || '') + String(w.gCountry || '') + String(w.gRegion || '') + String(w.gVintage || '')).trim(); }
function wPts(w) {                                                        // [grape, country, region, vintage] points, null where no answer
  var kinds = ['grape', '', 'region', 'vintage'], P = [['gGrape', 'aGrape'], ['gCountry', 'aCountry'], ['gRegion', 'aRegion'], ['gVintage', 'aVintage']];
  return P.map(function (p, i) { return String(w[p[1]] || '').trim() ? answerPoints(w[p[0]], w[p[1]], kinds[i]) : null; });
}
function criticScore(w) {
  var r = rvParse(w.reviews), pro = [], agg = [];
  r.items.forEach(function (x) { var m = String(x.score || '').match(/(\d{2,3}(?:\.\d)?)\s*\/\s*100/); if (!m) return; (RV_AGG[x.critic] ? agg : pro).push(+m[1]); });
  var s = pro.length ? pro : agg; return s.length ? Math.round(s.reduce(function (a, b) { return a + b; }, 0) / s.length * 10) / 10 : null;
}
function priceOf(w) { var p = parseFloat(String(w.price || '').replace(/[^0-9.]/g, '')); return isNaN(p) || !p ? null : p; }
var QLEVELS = ['Poor', 'Acceptable', 'Good', 'Very Good', 'Outstanding'];
function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
function money(n) { return '$' + (n % 1 ? n.toFixed(2) : n); }
function shortDate(ymd) { var d = new Date(ymd + 'T12:00:00'); return isNaN(d) ? ymd : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
function half(n) { return fmtScore(n) || '0'; }

/* ---- the Dashboard */
var DASH = recall('btn-dash') || {}; DASH.scope = DASH.scope || 'all'; DASH.style = DASH.style || 'all';
function dashWines() {
  var cut = ''; if (DASH.scope === 'recent') { var d = new Date(); d.setDate(d.getDate() - 30); cut = d.toISOString().slice(0, 10); }
  return ALL.filter(function (w) {
    if (!w.ymd) return false;
    if (DASH.scope === 'blind' && !isBlind(w)) return false;
    if (cut && w.ymd < cut) return false;
    if (DASH.style !== 'all' && wStyle(w) !== DASH.style) return false;
    return true;
  }).sort(function (a, b) { return a.ymd.localeCompare(b.ymd) || a.wineNo - b.wineNo; });
}
function chipRow(name, opts, cur) {
  return '<div class="db-chips" role="group" aria-label="' + name + '">' + opts.map(function (o) {
    return '<button type="button" class="db-chip' + (o[0] === cur ? ' on' : '') + '" aria-pressed="' + (o[0] === cur) + '" data-db-' + name + '="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
}
var DB_SHUT = recall('btn-dash-shut') || {};                            // v3.32: cards you've folded stay folded
function dbSlug(t) { return 'db-' + String(t).toLowerCase().replace(/<[^>]*>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function card(cls, eyebrow, title, body) { var id = dbSlug(eyebrow), shut = !!DB_SHUT[id];
  return '<section class="db-card ' + (cls || '') + (shut ? ' shut' : '') + '" id="' + id + '"><div class="db-ebr"><p class="db-eb">' + eyebrow + '</p><button type="button" class="db-fold" data-db-fold="' + id + '" aria-expanded="' + !shut + '" aria-label="' + (shut ? 'Show ' : 'Hide ') + esc(String(eyebrow).replace(/<[^>]*>/g, '')) + '"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>' +
    (title ? '<h3 class="db-h">' + title + '</h3>' : '') + '<div class="db-cb">' + body + '</div></section>'; }
var DB_NAV = [['Blind accuracy', 'Accuracy'], ['Blind score per session', 'Sessions'], ['SAT habits', 'Habits'], ['Diploma coverage', 'Coverage'], ['Grapes', 'Grapes'], ['Grape mix-ups', 'Mix-ups'], ['Quality calibration', 'Critics'], ['Price by your rating', 'Price']];
function coach(t) { return t ? '<p class="db-coach">' + t + '</p>' : ''; }
function bar(label, frac, val, cls) { return '<div class="db-bar"><span class="db-bl">' + label + '</span><span class="db-track"><i class="' + (cls || '') + '" style="width:' + Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%"></i></span><span class="db-bv">' + val + '</span></div>'; }

var DW = 0;                                                               // the card width the charts are drawn for (1 chart unit = 1 screen pixel on phones)
function renderDash() {
  var el = $('dash'); if (!el) return;
  DW = el.clientWidth || 1000;
  var W = dashWines(), B = W.filter(isBlind);
  var h = '<div class="db-top"><div><p class="db-eb">' + (W.length ? shortDate(W[0].ymd) + ' – ' + shortDate(W[W.length - 1].ymd) + ', ' + W[W.length - 1].ymd.slice(0, 4) + ' · ' : '') + W.length + ' wine' + (W.length === 1 ? '' : 's') + '</p>' +
    '<h2 class="db-title">How your palate is tracking</h2>' + (W.length ? '<button type="button" class="btn db-pdf" data-db-pdf><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.5v7.5M5 7l3 3 3-3"/><path d="M3 11v2.5h10V11"/></svg>Share as PDF</button>' : '') + '</div><div class="db-filters">' +
    chipRow('scope', [['all', 'All wines'], ['blind', 'Blind only'], ['recent', 'Last 30 days']], DASH.scope) +
    chipRow('style', [['all', 'All styles'], ['Red', 'Red'], ['White', 'White'], ['Rosé', 'Rosé'], ['Sparkling', 'Sparkling'], ['Fortified', 'Fortified'], ['Sweet', 'Sweet']], DASH.style) + '</div></div>';
  if (!W.length) { el.innerHTML = h + '<div class="db-empty">' + (ALL.length ? 'No wines match these filters.' : 'Taste a few wines and your dashboard fills in here.') + '</div>'; return; }
  h += '<!--dbnav-->';
  h += kpis(W, B);
  h += '<div class="db-row">' + accuracy(B) + sessions(B) + '</div>';
  h += '<div class="db-row db-35">' + habits(W) + words(W) + '</div>';
  h += coverage(W);
  h += grapesCard(W);                                                   // v3.19: the D3 grapes you've tasted, where, and what's next
  h += mixups(B);                                                        // grape mix-ups and accuracy by grape
  h += '<div class="db-row db-35">' + calibration(W) + value(W) + '</div>';   // last: the two that compare with outside sources (critics, prices)
  h += priceByRating(W);
  var nav = DB_NAV.filter(function (x) { return h.indexOf('id="' + dbSlug(x[0]) + '"') >= 0; }).map(function (x) { return '<a href="#' + dbSlug(x[0]) + '" class="db-jump" data-db-jump="' + dbSlug(x[0]) + '">' + x[1] + '</a>'; }).join('');
  h = h.replace('<!--dbnav-->', '<nav class="db-nav" aria-label="Dashboard sections"><span class="db-navl">Jump to</span>' + nav + '</nav>');
  el.innerHTML = h;
}

var FLAG_ISO = { 'France': 'FR', 'Italy': 'IT', 'Spain': 'ES', 'Portugal': 'PT', 'Germany': 'DE', 'Austria': 'AT', 'Hungary': 'HU', 'Greece': 'GR', 'USA': 'US',
  'Canada': 'CA', 'Chile': 'CL', 'Argentina': 'AR', 'Uruguay': 'UY', 'Brazil': 'BR', 'Australia': 'AU', 'New Zealand': 'NZ', 'South Africa': 'ZA', 'China': 'CN', 'Japan': 'JP',
  'Lebanon': 'LB', 'Israel': 'IL', 'Georgia': 'GE', 'England': 'GB', 'Switzerland': 'CH', 'Slovenia': 'SI', 'Croatia': 'HR', 'Mexico': 'MX', 'Moldova': 'MD', 'Romania': 'RO', 'Bulgaria': 'BG', 'Turkey': 'TR' };
/* ---- country flags, drawn (not emoji) so they look the same in the app and in the PDF.
   Each is a list of shapes on a 30 x 20 box: r = rectangle, p = polygon, c = circle, s = five-point star. Simplified at small sizes (no coats of arms). */
function fstar(cx, cy, r) { var pts = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); } return pts; }
function hstripes(cols) { var h = 20 / cols.length; return cols.map(function (c, i) { return ['r', 0, i * h, 30, h + 0.05, c]; }); }
function vstripes(cols) { var w = 30 / cols.length; return cols.map(function (c, i) { return ['r', i * w, 0, w + 0.05, 20, c]; }); }
function ujack(w, h) {                                                   // a small Union Jack for a canton
  var t = w * 0.12, ts = h * 0.12;
  return [['r', 0, 0, w, h, '#012169'], ['p', [[0, 0], [t, 0], [w, h - ts], [w, h], [w - t, h], [0, ts]], '#FFFFFF'], ['p', [[w, 0], [w, ts], [t, h], [0, h], [0, h - ts], [w - t, 0]], '#FFFFFF'],
    ['r', w * 0.4, 0, w * 0.2, h, '#FFFFFF'], ['r', 0, h * 0.35, w, h * 0.3, '#FFFFFF'], ['r', w * 0.45, 0, w * 0.1, h, '#C8102E'], ['r', 0, h * 0.42, w, h * 0.16, '#C8102E']];
}
var FLAGS = {
  'France': vstripes(['#0055A4', '#FFFFFF', '#EF4135']), 'Italy': vstripes(['#009246', '#FFFFFF', '#CE2B37']), 'Germany': hstripes(['#000000', '#DD0000', '#FFCE00']),
  'Austria': hstripes(['#ED2939', '#FFFFFF', '#ED2939']), 'Hungary': hstripes(['#CD2A3E', '#FFFFFF', '#436F4D']),
  'Spain': [['r', 0, 0, 30, 20, '#AA151B'], ['r', 0, 5, 30, 10, '#F1BF00']],
  'Portugal': [['r', 0, 0, 30, 20, '#FF0000'], ['r', 0, 0, 12, 20, '#006600'], ['c', 12, 10, 3.6, '#FFCC00'], ['c', 12, 10, 2.2, '#FF0000']],
  'Greece': (function () { var a = []; for (var i = 0; i < 9; i++) a.push(['r', 0, i * 20 / 9, 30, 20 / 9 + 0.05, i % 2 ? '#FFFFFF' : '#0D5EAF']); return a.concat([['r', 0, 0, 11.1, 11.1, '#0D5EAF'], ['r', 4.45, 0, 2.2, 11.1, '#FFFFFF'], ['r', 0, 4.45, 11.1, 2.2, '#FFFFFF']]); })(),
  'USA': (function () { var a = []; for (var i = 0; i < 13; i++) a.push(['r', 0, i * 20 / 13, 30, 20 / 13 + 0.05, i % 2 ? '#FFFFFF' : '#B22234']); a.push(['r', 0, 0, 12, 20 * 7 / 13, '#3C3B6E']);
    for (var r = 0; r < 4; r++) for (var c = 0; c < 5; c++) a.push(['c', 1.4 + c * 2.3 + (r % 2) * 1.1, 1.4 + r * 2.5, 0.45, '#FFFFFF']); return a; })(),
  'Canada': [['r', 0, 0, 30, 20, '#FFFFFF'], ['r', 0, 0, 7.5, 20, '#D80621'], ['r', 22.5, 0, 7.5, 20, '#D80621'],
    ['p', [[15, 3.2], [16.3, 5.8], [18, 5.2], [17.4, 9], [19.6, 7.4], [20.2, 8.8], [21.8, 8.4], [21, 11], [22, 11.6], [18.2, 14.2], [18.6, 15.4], [15.4, 15], [15.4, 18], [14.6, 18], [14.6, 15], [11.4, 15.4], [11.8, 14.2], [8, 11.6], [9, 11], [8.2, 8.4], [9.8, 8.8], [10.4, 7.4], [12.6, 9], [12, 5.2], [13.7, 5.8]], '#D80621']],
  'Chile': [['r', 0, 0, 30, 10, '#FFFFFF'], ['r', 0, 10, 30, 10, '#D52B1E'], ['r', 0, 0, 10, 10, '#0039A6'], ['s', 5, 5, 3, '#FFFFFF']],
  'Argentina': hstripes(['#74ACDF', '#FFFFFF', '#74ACDF']).concat([['c', 15, 10, 2.4, '#F6B40E']]),
  'South Africa': [['r', 0, 0, 30, 10, '#E03C31'], ['r', 0, 10, 30, 10, '#001489'], ['p', [[0, 0], [5, 0], [13.5, 7.6], [30, 7.6], [30, 12.4], [13.5, 12.4], [5, 20], [0, 20]], '#FFFFFF'],
    ['p', [[0, 1.6], [2.6, 0], [3.8, 0], [12.8, 8.8], [30, 8.8], [30, 11.2], [12.8, 11.2], [3.8, 20], [2.6, 20], [0, 18.4]], '#007749'], ['p', [[0, 3.4], [8.6, 10], [0, 16.6]], '#FFB612'], ['p', [[0, 5], [6.6, 10], [0, 15]], '#000000']],
  'Australia': [['r', 0, 0, 30, 20, '#012169']].concat(ujack(15, 10), [['s', 7.5, 15, 2.2, '#FFFFFF'], ['s', 22.5, 4, 1.2, '#FFFFFF'], ['s', 19, 9, 1.2, '#FFFFFF'], ['s', 26, 8, 1.2, '#FFFFFF'], ['s', 22.5, 16, 1.3, '#FFFFFF'], ['s', 24.4, 11.2, 0.7, '#FFFFFF']]),
  'New Zealand': [['r', 0, 0, 30, 20, '#012169']].concat(ujack(15, 10), [['s', 22.5, 4, 1.6, '#FFFFFF'], ['s', 22.5, 4, 1.05, '#C8102E'], ['s', 19, 9.5, 1.6, '#FFFFFF'], ['s', 19, 9.5, 1.05, '#C8102E'],
    ['s', 25.6, 8.5, 1.4, '#FFFFFF'], ['s', 25.6, 8.5, 0.9, '#C8102E'], ['s', 22.5, 16, 1.8, '#FFFFFF'], ['s', 22.5, 16, 1.2, '#C8102E']]),
  'China': [['r', 0, 0, 30, 20, '#EE1C25'], ['s', 5, 5, 3, '#FFFF00'], ['s', 10, 2, 1, '#FFFF00'], ['s', 12, 4, 1, '#FFFF00'], ['s', 12, 7, 1, '#FFFF00'], ['s', 10, 9, 1, '#FFFF00']],
  'England and Wales': ujack(30, 20), 'United Kingdom': ujack(30, 20),   // v4.45 the UK flag for England and Wales
  'England': [['r', 0, 0, 30, 20, '#FFFFFF'], ['r', 13, 0, 4, 20, '#CE1124'], ['r', 0, 8, 30, 4, '#CE1124']],
  'Switzerland': [['r', 0, 0, 30, 20, '#DA291C'], ['r', 13, 4, 4, 12, '#FFFFFF'], ['r', 9, 8, 12, 4, '#FFFFFF']],
  'Japan': [['r', 0, 0, 30, 20, '#FFFFFF'], ['c', 15, 10, 6, '#BC002D']],
  'Uruguay': (function () { var a = []; for (var i = 0; i < 9; i++) a.push(['r', 0, i * 20 / 9, 30, 20 / 9 + 0.05, i % 2 ? '#0038A8' : '#FFFFFF']); return a.concat([['r', 0, 0, 11, 11.1, '#FFFFFF'], ['c', 5.5, 5.5, 3, '#FCD116']]); })(),
  'Brazil': [['r', 0, 0, 30, 20, '#009C3B'], ['p', [[15, 2], [28, 10], [15, 18], [2, 10]], '#FFDF00'], ['c', 15, 10, 4.6, '#002776']],
  'Lebanon': [['r', 0, 0, 30, 20, '#ED1C24'], ['r', 0, 5, 30, 10, '#FFFFFF'], ['p', [[15, 6], [19, 13.5], [11, 13.5]], '#00A651']],
  'Israel': [['r', 0, 0, 30, 20, '#FFFFFF'], ['r', 0, 2, 30, 2.8, '#0038B8'], ['r', 0, 15.2, 30, 2.8, '#0038B8'], ['p', [[15, 6.4], [18.2, 12], [11.8, 12]], '#0038B8'], ['p', [[15, 7.8], [17, 11.2], [13, 11.2]], '#FFFFFF'],
    ['p', [[15, 13.6], [11.8, 8], [18.2, 8]], '#0038B8'], ['p', [[15, 12.2], [13, 8.8], [17, 8.8]], '#FFFFFF']],
  'Georgia': [['r', 0, 0, 30, 20, '#FFFFFF'], ['r', 13, 0, 4, 20, '#FF0000'], ['r', 0, 8, 30, 4, '#FF0000'], ['r', 5, 2.6, 2.4, 2.4, '#FF0000'], ['r', 22.6, 2.6, 2.4, 2.4, '#FF0000'], ['r', 5, 15, 2.4, 2.4, '#FF0000'], ['r', 22.6, 15, 2.4, 2.4, '#FF0000']],
  'Slovenia': hstripes(['#FFFFFF', '#005DA4', '#ED1C24']).concat([['p', [[6, 3.4], [11, 3.4], [11, 9.6], [8.5, 11.6], [6, 9.6]], '#005DA4'], ['p', [[6.8, 9.2], [8.5, 7], [10.2, 9.2], [8.5, 10.6]], '#FFFFFF']]),
  'Croatia': hstripes(['#FF0000', '#FFFFFF', '#171796']).concat((function () { var a = [['r', 12.5, 4.5, 5, 6.5, '#FFFFFF']]; for (var r = 0; r < 4; r++) for (var c = 0; c < 3; c++) if ((r + c) % 2 === 0) a.push(['r', 12.5 + c * 5 / 3, 4.5 + r * 6.5 / 4, 5 / 3 + 0.02, 6.5 / 4 + 0.02, '#FF0000']); return a; })()), 'Bulgaria': hstripes(['#FFFFFF', '#00966E', '#D62612']),
  'Mexico': vstripes(['#006847', '#FFFFFF', '#CE1126']), 'Romania': vstripes(['#002B7F', '#FCD116', '#CE1126']), 'Moldova': vstripes(['#0046AE', '#FFD200', '#CC092F']),
  'Turkey': [['r', 0, 0, 30, 20, '#E30A17'], ['c', 11, 10, 5, '#FFFFFF'], ['c', 12.3, 10, 4, '#E30A17'], ['s', 17.4, 10, 2.2, '#FFFFFF']]
};
// the flag as inline SVG (h = height in px); empty for a country without one
function flagSvg(c, h) {
  var F = FLAGS[c]; if (!F) return '';
  var b = F.map(function (s) { if (s[0] === 'r') return '<rect x="' + s[1] + '" y="' + s[2] + '" width="' + s[3] + '" height="' + s[4] + '" fill="' + s[5] + '"/>';
    if (s[0] === 'c') return '<circle cx="' + s[1] + '" cy="' + s[2] + '" r="' + s[3] + '" fill="' + s[4] + '"/>';
    var pts = s[0] === 's' ? fstar(s[1], s[2], s[3]) : s[1]; return '<polygon points="' + pts.map(function (q) { return q[0].toFixed(2) + ',' + q[1].toFixed(2); }).join(' ') + '" fill="' + (s[0] === 's' ? s[4] : s[2]) + '"/>'; }).join('');
  return '<svg class="db-flagsvg" viewBox="0 0 30 20" width="' + (h * 1.5).toFixed(1) + '" height="' + h + '" role="img" aria-label="Flag of ' + esc(c) + '"><clipPath id="fc-' + c.replace(/\W/g, '') + h + '"><rect width="30" height="20" rx="2"/></clipPath><g clip-path="url(#fc-' + c.replace(/\W/g, '') + h + ')">' + b + '</g><rect width="30" height="20" rx="2" fill="none" stroke="rgba(0,0,0,.18)" stroke-width=".6"/></svg>';
}
// the same flag drawn into a jsPDF document at x, y, h points tall
function flagPdf(D, c, x, y, h) {
  var F = FLAGS[c]; if (!F) return false; var k = h / 20;
  F.forEach(function (s) {
    if (s[0] === 'r') { D.setFillColor(s[5]); D.rect(x + s[1] * k, y + s[2] * k, s[3] * k, s[4] * k, 'F'); return; }
    if (s[0] === 'c') { D.setFillColor(s[4]); D.circle(x + s[1] * k, y + s[2] * k, s[3] * k, 'F'); return; }
    var pts = s[0] === 's' ? fstar(s[1], s[2], s[3]) : s[1], col = s[0] === 's' ? s[4] : s[2], segs = [];
    for (var i = 1; i < pts.length; i++) segs.push([(pts[i][0] - pts[i - 1][0]) * k, (pts[i][1] - pts[i - 1][1]) * k]);
    D.setFillColor(col); D.lines(segs, x + pts[0][0] * k, y + pts[0][1] * k, [1, 1], 'F', true);
  });
  D.setDrawColor('#CFC6BE'); D.setLineWidth(.35); D.rect(x, y, 30 * k, h, 'S');
  return true;
}
function flagOf(c) { var iso = FLAG_ISO[c]; return iso ? iso.replace(/./g, function (ch) { return String.fromCodePoint(127397 + ch.charCodeAt(0)); }) : ''; }
function countryName(raw) {                                              // one spelling per country (USA = United States = US)
  var k = answerKey(raw); if (!k) return '';
  var hit = Object.keys(FLAG_ISO).filter(function (c) { return answerKey(c) === k; })[0];
  return hit || String(raw).trim();
}
function countryTile(W) {
  var cnt = {}; W.forEach(function (w) { var c = countryName(w.aCountry); if (c) cnt[c] = (cnt[c] || 0) + 1; });
  var cs = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
  if (!cs.length) return '<div class="db-card db-kpi"><p class="db-eb">Most tasted country</p><div class="db-big">–</div><p class="db-sub">Fill in a wine’s country to see this</p></div>';
  var top = cs.filter(function (c) { return cnt[c] === cnt[cs[0]]; }), next = cs.filter(function (c) { return cnt[c] < cnt[cs[0]]; }), n2 = next.length ? cnt[next[0]] : 0, nx = next.filter(function (c) { return cnt[c] === n2; });
  var sub = cnt[top[0]] + ' of ' + W.length + ' wines' + (top.length > 1 ? ' each' : '') + (nx.length ? ' · next ' + andList(nx.slice(0, 2)) + (nx.length > 2 ? ' and others' : '') + ', ' + n2 : '');
  return '<div class="db-card db-kpi"><p class="db-eb">Most tasted country</p><div class="db-ctry">' + top.slice(0, 2).map(function (c) { var f = flagOf(c);
    return '<span>' + (FLAGS[c] ? flagSvg(c, 26) : f ? '<span class="db-flag" role="img" aria-label="Flag of ' + esc(c) + '">' + f + '</span>' : '') + '<b>' + esc(c) + '</b></span>'; }).join('') + '</div><p class="db-sub">' + esc(sub) + '</p></div>';
}
function kpis(W, B) {
  var pts = 0, of = 0, vin = 0, vn = 0, miss = 0;
  B.forEach(function (w) { wPts(w).forEach(function (p, i) { if (p === null) return; pts += p; of++; }); var gy = parseInt(w.gVintage, 10), ay = parseInt(w.aVintage, 10); if (!isNaN(gy) && !isNaN(ay)) { vn++; if (Math.abs(gy - ay) <= 1) vin++; miss += Math.abs(gy - ay); } });
  var pr = W.map(priceOf).filter(function (p) { return p !== null; }), md = median(pr);
  var tile = function (eb, big, sub, cls) { return '<div class="db-card db-kpi"><p class="db-eb">' + eb + '</p><div class="db-big' + (cls ? ' ' + cls : '') + '">' + big + '</div><p class="db-sub">' + sub + '</p></div>'; };
  return '<div class="db-kpis">' +
    tile('Wines tasted', W.length, B.length + ' blind · ' + (W.length - B.length) + ' tasted open') +
    tile('Blind score', of ? pct(pts, of) + '%' : '–', of ? half(pts) + ' of ' + of + ' points · ' + (pts / B.length).toFixed(1) + ' per wine' : 'No blind wines yet', 'sig') +
    countryTile(W) +
    tile('Median bottle', md !== null ? money(Math.round(md)) : '–', pr.length ? money(Math.min.apply(null, pr)) + ' to ' + money(Math.max.apply(null, pr)) + ' · ' + pr.length + ' priced' : 'No prices yet') + '</div>';
}

/* ---- why region points slip. Each answer scores on its own, but the region guess tends to follow the grape guess:
   tasters name the grape's textbook home. This finds that pattern and says where the wines really came from. */
var G_HOME = {
  'syrah': ['barossa', 'northern rhone', 'hermitage', 'crozes', 'cornas', 'cote rotie', 'saint joseph', 'mclaren vale'], 'grenache': ['chateauneuf', 'southern rhone', 'priorat', 'barossa', 'gigondas', 'cotes du rhone'],
  'fam:gsm': ['chateauneuf', 'southern rhone', 'cotes du rhone', 'gigondas', 'barossa', 'mclaren vale'], 'nebbiolo': ['barolo', 'barbaresco', 'langhe', 'piedmont', 'roero'],
  'tempranillo': ['rioja', 'ribera', 'toro'], 'fam:rioja': ['rioja'], 'chenin blanc': ['vouvray', 'savennieres', 'loire', 'stellenbosch', 'swartland', 'anjou'],
  'melon blanc': ['muscadet'], 'chardonnay': ['burgundy', 'chablis', 'cote de beaune', 'meursault', 'puligny', 'montrachet', 'napa', 'sonoma', 'macon', 'pouilly fuisse', 'margaret river'],
  'sauvignon blanc': ['sancerre', 'pouilly fume', 'marlborough', 'loire', 'napa', 'touraine'], 'pinot noir': ['burgundy', 'cote de nuits', 'cote de beaune', 'willamette', 'central otago', 'russian river', 'sonoma', 'martinborough'],
  'merlot': ['right bank', 'pomerol', 'saint emilion', 'st emilion'], 'cabernet sauvignon': ['napa', 'medoc', 'pauillac', 'margaux', 'left bank', 'coonawarra', 'maipo'], 'fam:bdx': ['bordeaux', 'medoc', 'left bank', 'right bank', 'pauillac', 'margaux'],
  'malbec': ['mendoza', 'cahors', 'uco'], 'xinomavro': ['naoussa', 'naossa'], 'muscat': ['rutherglen', 'alsace', 'beaumes de venise'], 'riesling': ['mosel', 'rheingau', 'clare', 'eden', 'alsace', 'wachau'],
  'gewurztraminer': ['alsace'], 'viognier': ['condrieu'], 'sangiovese': ['chianti', 'montalcino', 'brunello', 'montepulciano', 'tuscany'], 'zinfandel': ['sonoma', 'lodi', 'dry creek', 'paso robles'],
  'pinotage': ['stellenbosch'], 'assyrtiko': ['santorini'], 'gruner veltliner': ['wachau', 'kamptal', 'kremstal'], 'albarino': ['rias baixas'], 'torrontes': ['salta', 'cafayate'],
  'carmenere': ['colchagua', 'rapel'], 'barbera': ['barbera d asti', 'barbera d alba', 'piedmont'], 'gamay': ['beaujolais', 'fleurie', 'morgon'], 'pinot gris': ['alsace', 'willamette'],
  'fam:bdxw': ['bordeaux', 'graves', 'pessac', 'sauternes'], 'fam:champ': ['champagne'], 'fam:stus': ['bolgheri', 'tuscany', 'toscana']
};
// each grape's true home (where the grape comes from); G_HOME above also counts the famous New World benchmarks (Napa, Barossa…)
var G_ORIGIN = {
  'syrah': ['northern rhone', 'hermitage', 'crozes', 'cornas', 'cote rotie', 'saint joseph'], 'grenache': ['chateauneuf', 'southern rhone', 'gigondas', 'cotes du rhone'],
  'fam:gsm': ['chateauneuf', 'southern rhone', 'cotes du rhone', 'gigondas'], 'nebbiolo': ['barolo', 'barbaresco', 'langhe', 'piedmont', 'roero'], 'tempranillo': ['rioja', 'ribera', 'toro'],
  'fam:rioja': ['rioja'], 'chenin blanc': ['vouvray', 'savennieres', 'loire', 'anjou'], 'melon blanc': ['muscadet'],
  'chardonnay': ['burgundy', 'chablis', 'cote de beaune', 'meursault', 'puligny', 'montrachet', 'macon', 'pouilly fuisse'], 'sauvignon blanc': ['sancerre', 'pouilly fume', 'loire', 'touraine'],
  'pinot noir': ['burgundy', 'cote de nuits', 'cote de beaune'], 'merlot': ['right bank', 'pomerol', 'saint emilion', 'st emilion'], 'cabernet sauvignon': ['medoc', 'pauillac', 'margaux', 'left bank'],
  'fam:bdx': ['bordeaux', 'medoc', 'left bank', 'right bank', 'pauillac', 'margaux'], 'malbec': ['cahors'], 'xinomavro': ['naoussa', 'naossa'], 'riesling': ['mosel', 'rheingau'],
  'gewurztraminer': ['alsace'], 'viognier': ['condrieu'], 'sangiovese': ['chianti', 'montalcino', 'brunello', 'montepulciano', 'tuscany'], 'assyrtiko': ['santorini'],
  'gruner veltliner': ['wachau', 'kamptal', 'kremstal'], 'albarino': ['rias baixas'], 'gamay': ['beaujolais', 'fleurie', 'morgon'], 'barbera': ['barbera d asti', 'barbera d alba', 'piedmont'],
  'fam:bdxw': ['bordeaux', 'graves', 'pessac', 'sauternes'], 'fam:champ': ['champagne'], 'pinotage': ['stellenbosch'], 'torrontes': ['salta', 'cafayate']
};
function textbookHome(grapeRaw, regionRaw, originOnly) {                  // is this region guess a classic region (or, with originOnly, the true home) of the grape guessed with it?
  var g = grapeGroup(grapeRaw); if (!g || !String(regionRaw || '').trim()) return null;
  var M = originOnly ? G_ORIGIN : G_HOME, homes = M[g.key] || M[g.profile]; if (!homes) return null;
  var r = ' ' + gNorm(regionRaw) + ' '; return homes.some(function (h) { return r.indexOf(' ' + h + ' ') >= 0 || r.indexOf(' ' + h) >= 0; });
}
function regionInsight(B) {
  var rows = B.map(function (w) { var p = wPts(w); return { w: w, g: p[0], r: p[2] }; }).filter(function (o) { return o.g !== null && o.r !== null && String(o.w.gRegion || '').trim(); });
  if (rows.length < 6) return '';
  var gr = rows.filter(function (o) { return o.g >= 1; }), gx = rows.filter(function (o) { return o.g < 1; });
  var sum = function (a) { return a.reduce(function (t, o) { return t + o.r; }, 0); };
  var tb = rows.filter(function (o) { return textbookHome(o.w.gGrape, o.w.gRegion) === true; });
  // the example: a guess at the grape's true home (Burgundy for Chardonnay, Rioja for Tempranillo), the most recent one
  var ex = []; tb.slice().reverse().some(function (o) { if (textbookHome(o.w.gGrape, o.w.gRegion, true) !== true) return false; var g = grapeGroup(o.w.gGrape); ex.push(String(o.w.gRegion).split(/[,(]/)[0].trim() + ' for ' + g.label); return true; });
  // with the grape right, where did the region still miss, and where were those wines from?
  var gMiss = gr.filter(function (o) { return o.r === 0; }), gMissTb = gMiss.filter(function (o) { return textbookHome(o.w.gGrape, o.w.gRegion) === true; });
  var out = [];
  if (tb.length >= Math.max(4, rows.length * 0.5))
    out.push('Your region follows your grape: on ' + (tb.length === rows.length ? 'all ' + rows.length : tb.length + ' of ' + rows.length) + ' wines you named a classic region for the grape you guessed' + (ex.length ? ' (' + ex[0] + ')' : '') + '.');
  out.push('Grape right: ' + half(sum(gr)) + ' region point' + (sum(gr) === 1 ? '' : 's') + ' from ' + gr.length + ' wine' + (gr.length === 1 ? '' : 's') + '; grape wrong: ' + half(sum(gx)) + ' from ' + gx.length + '.');
  if (gMissTb.length) { var o0 = gMissTb[gMissTb.length - 1];
    out.push((gMissTb.length === 1 ? 'One right-grape wine' : (['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][gMissTb.length] || gMissTb.length) + ' right-grape wines') + ' were from a different region than the one you named, e.g. ' + String(o0.w.aRegion || '').split(/[,(]/)[0].trim() + ' (you said ' + String(o0.w.gRegion).split(/[,(]/)[0].trim() + ').'); }
  return out.join(' ');
}
function accuracy(B) {
  var names = ['Grape', 'Country', 'Region', 'Vintage'], s = [0, 0, 0, 0], n = [0, 0, 0, 0];
  B.forEach(function (w) { wPts(w).forEach(function (p, i) { if (p !== null) { s[i] += p; n[i]++; } }); });
  if (!B.length) return card('', 'Blind accuracy', 'Where your points come from', '<p class="db-sub">Taste a wine blind to see your accuracy.</p>');
  var order = [0, 1, 2, 3].sort(function (a, b) { return (n[b] ? s[b] / n[b] : 0) - (n[a] ? s[a] / n[a] : 0); });
  var body = '<div class="db-bars">' + order.map(function (i) { return bar(names[i], n[i] ? s[i] / n[i] : 0, half(s[i]) + ' / ' + n[i] + ' · ' + pct(s[i], n[i]) + '%', i === order[3] ? 'gold' : ''); }).join('') + '</div>';
  var lo = order[3], note = '';
  if (n[lo] >= 5 && names[lo] === 'Region') note = regionInsight(B) || 'Region is the soft spot: ' + half(s[2]) + ' of ' + n[2] + ' points.';
  else if (n[lo] >= 5) note = names[lo] + ' is the soft spot: ' + half(s[lo]) + ' of ' + n[lo] + ' points.';
  return card('', 'Blind accuracy', 'Where your points come from', body + coach(note));   // v3.27: climate moved to Diploma coverage as a share of wines tasted
}

function sessions(B) {
  var by = {}; B.forEach(function (w) { var p = wPts(w).reduce(function (a, b) { return a + (b || 0); }, 0); (by[w.ymd] = by[w.ymd] || { n: 0, p: 0 }); by[w.ymd].n++; by[w.ymd].p += p; });
  var ds = Object.keys(by).sort().slice(-12);
  if (ds.length < 2) return card('', 'Blind score per session', 'Points per wine, out of 4', '<p class="db-sub">The line appears after your second blind session.</p>');
  var VW = DW < 600 ? Math.max(280, DW - 40) : 520;
  var vals = ds.map(function (d) { return by[d].p / by[d].n; }), top = Math.max(2, Math.ceil(Math.max.apply(null, vals))), W0 = 30, W1 = VW - 10, H0 = 30, H1 = 170;
  var x = function (i) { return W0 + 24 + (W1 - W0 - 48) * (ds.length === 1 ? 0.5 : i / (ds.length - 1)); }, y = function (v) { return H1 - (H1 - H0) * v / top; };
  var all = B.reduce(function (a, w) { return a + wPts(w).reduce(function (q, b) { return q + (b || 0); }, 0); }, 0) / B.length;
  var g = '<svg class="db-svg" viewBox="0 0 ' + VW + ' 226" role="img" aria-label="Average blind score per wine by session: ' + ds.map(function (d, i) { return shortDate(d) + ' ' + vals[i].toFixed(2); }).join('; ') + '">';
  for (var t = 0; t <= top; t++) g += '<line class="grid" x1="' + W0 + '" x2="' + W1 + '" y1="' + y(t) + '" y2="' + y(t) + '"></line><text class="ax" x="' + (W0 - 10) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + t + '</text>';
  g += '<line class="avg" x1="' + W0 + '" x2="' + W1 + '" y1="' + y(all) + '" y2="' + y(all) + '"></line><text class="avgt" x="' + W1 + '" y="' + (y(all) - 7) + '" text-anchor="end">average ' + all.toFixed(2) + '</text>';
  g += '<polyline class="ln" points="' + vals.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ') + '"></polyline>';
  var every = Math.max(1, Math.ceil(ds.length / Math.max(2, Math.floor((W1 - W0) / 62))));
  ds.forEach(function (d, i) { g += '<circle class="pt" cx="' + x(i).toFixed(1) + '" cy="' + y(vals[i]).toFixed(1) + '" r="5"></circle>';
    if (i % every === 0 || i === ds.length - 1) g += '<text class="ax2" x="' + x(i).toFixed(1) + '" y="192" text-anchor="middle">' + shortDate(d) + '</text><text class="ax" x="' + x(i).toFixed(1) + '" y="210" text-anchor="middle">' + by[d].n + (by[d].n === 1 ? ' wine' : ' wines') + '</text>'; });
  g += '</svg>';
  var note = ds.length < 10 ? 'With ' + ds.length + ' sessions this is a baseline; the line shows a trend once there are ten.' : (function () {
    var a = vals.slice(0, Math.floor(vals.length / 2)), b = vals.slice(Math.floor(vals.length / 2)), m = function (z) { return z.reduce(function (p, q) { return p + q; }, 0) / z.length; }, d = m(b) - m(a);
    return Math.abs(d) < 0.15 ? 'Holding steady across your last ' + ds.length + ' sessions.' : (d > 0 ? 'Climbing: ' : 'Slipping: ') + 'your recent sessions average ' + m(b).toFixed(2) + ' a wine against ' + m(a).toFixed(2) + ' before.'; })();
  return card('', 'Blind score per session', 'Points per wine, out of 4', g + '<p class="db-sub">' + note + '</p>');
}

/* ---- grape mix-ups, built to scale: ranked pairs, per-grape accuracy, the full grid, a coaching note and a trend for each */
function mixData(B) {
  var rows = [];
  B.forEach(function (w) {
    var a = grapeGroup(w.aGrape), g = grapeGroup(w.gGrape); if (!a || !g) return;
    rows.push({ w: w, a: a, g: g, p: a.key === g.key ? 1 : answerPoints(w.gGrape, w.aGrape, 'grape') });   // the same group is a correct call here
  });
  return rows;
}
function mixups(B) {
  var R = mixData(B);
  if (!R.length) return card('db-wide', 'Grape mix-ups', 'What the wine was, and what you called it', '<p class="db-sub">Your mix-ups appear here once you’ve guessed a grape blind and filled in the answer.</p>');
  var pairs = {}, lab = {};
  R.forEach(function (r) { lab[r.a.key] = r.a; lab[r.g.key] = r.g;
    if (r.a.key === r.g.key) return;
    var k = [r.a.key, r.g.key].sort().join('|'), P = pairs[k] = pairs[k] || { k: k, x: [r.a.key, r.g.key].sort(), n: 0, dir: {}, rows: [] };
    P.n++; P.dir[r.a.key] = (P.dir[r.a.key] || 0) + 1; P.rows.push(r); });
  var list = Object.keys(pairs).map(function (k) { return pairs[k]; }).sort(function (a, b) { return b.n - a.n || b.rows[b.rows.length - 1].w.ymd.localeCompare(a.rows[a.rows.length - 1].w.ymd); });
  // each mix-up reads as plain lines, the wine first and what you said second: "Pinot Noir → you said Nebbiolo ●● 2"
  var ARROW = '<svg class="db-arr" viewBox="0 0 20 12" aria-hidden="true"><path d="M1 6h16M12 1.5 17 6l-5 4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  function dirLine(was, said, n) {
    var d = ''; for (var i = 0; i < Math.min(n, 8); i++) d += '<i></i>';
    return '<span class="db-dir"><span class="db-was">' + esc(was) + '</span>' + ARROW + '<span class="db-said">you said ' + esc(said) + '</span>' +
      '<span class="db-dots" aria-label="' + n + (n === 1 ? ' time' : ' times') + '">' + d + (n > 8 ? '<small>+' + (n - 8) + '</small>' : '') + '<b>' + n + '×</b></span></span>';
  }
  function pairHTML(P, ix) {
    var A = P.x[0], Bk = P.x[1], ab = P.dir[A] || 0, ba = P.dir[Bk] || 0;
    if (ba > ab) { var t = A; A = Bk; Bk = t; t = ab; ab = ba; ba = t; }          // the more frequent direction first
    var enc = R.filter(function (r) { return r.a.key === A || r.a.key === Bk; }).slice(-4);
    var dots = enc.map(function (r) { return '<i class="' + (r.p >= 1 ? 'ok' : r.p > 0 ? 'hf' : 'no') + '" title="' + esc(shortDate(r.w.ymd) + ': ' + r.a.label) + '"></i>'; }).join('');
    var right = enc.filter(function (r) { return r.p >= 1; }).length;
    return '<details class="db-mx"' + (ix === 0 ? ' open' : '') + '><summary>' +
      '<span class="db-mxh"><span class="db-rank">' + (ix + 1) + '</span><span class="db-mxn"><b>' + esc(lab[A].label) + '</b> and <b>' + esc(lab[Bk].label) + '</b></span>' +
      '<span class="db-trend" aria-label="Your last ' + enc.length + ' ' + esc(lab[A].label) + ' or ' + esc(lab[Bk].label) + ' wines: ' + right + ' right">' + dots + '<small>' + right + ' of your last ' + enc.length + ' right</small></span></span>' +
      '<span class="db-dirs">' + dirLine(lab[A].label, lab[Bk].label, ab) + (ba ? dirLine(lab[Bk].label, lab[A].label, ba) : '<span class="db-one">Never the other way round</span>') + '</span>' +
      '</summary>' + coach(pairNote(P, A, Bk, lab)) +
      (window.g3Tell ? g3Tell(lab[A], lab[Bk]) : '') +
      '<ul class="db-mxw">' + P.rows.slice().reverse().map(function (r) { return '<li><button type="button" class="lnk" data-db-open="' + esc(r.w.id) + '">' + esc(shortDate(r.w.ymd) + ' · ' + (r.w.producer || 'Wine ' + r.w.wineNo)) + '</button><span>' + esc(r.a.label) + ', you said ' + esc(r.w.gGrape) + '</span></li>'; }).join('') + '</ul></details>';
  }
  var SHOWN = 3, MORE = 12, body = '<p class="db-sub">The grape on the left is what the wine was; on the right, what you called it. Tap a mix-up to see the wines and a tip.</p><div class="db-mix">';
  list.slice(0, SHOWN).forEach(function (P, ix) { body += pairHTML(P, ix); });
  body += '</div>';
  var rest = list.slice(SHOWN, SHOWN + MORE);
  if (rest.length) body += '<details class="db-more"><summary><span class="db-more-o">Show ' + rest.length + ' more mix-up' + (rest.length === 1 ? '' : 's') + '</span><span class="db-more-c">Show fewer</span></summary><div class="db-mix">' +
    rest.map(function (P, i) { return pairHTML(P, SHOWN + i); }).join('') + '</div>' +
    (list.length > SHOWN + MORE ? '<p class="db-sub">' + (list.length - SHOWN - MORE) + ' rarer mix-ups are in the full grid below.</p>' : '') + '</details>';
  // per-grape accuracy, worst first, once a grape has 3 blind tastings
  var by = {}; R.forEach(function (r) { var o = by[r.a.key] = by[r.a.key] || { k: r.a.key, n: 0, p: 0 }; o.n++; o.p += Math.min(1, r.p); });
  var ranked = Object.keys(by).map(function (k) { return by[k]; }).filter(function (o) { return o.n >= 3; }).sort(function (a, b) { return a.p / a.n - b.p / b.n || b.n - a.n; });
  var few = Object.keys(by).map(function (k) { return by[k]; }).filter(function (o) { return o.n < 3; }).sort(function (a, b) { return b.n - a.n; });
  var acc = '<h4 class="db-h4">Accuracy by grape</h4>' + (ranked.length ? '<div class="db-bars">' + ranked.slice(0, 10).map(function (o) { return bar(esc(lab[o.k].label), o.p / o.n, half(o.p) + ' of ' + o.n + ' · ' + pct(o.p, o.n) + '%', o.p / o.n < 0.5 ? 'gold' : ''); }).join('') + '</div>' : '<p class="db-sub">Each grape joins this chart after three blind tastings.</p>') +
    (few.length ? '<p class="db-sub">Not ranked yet (fewer than three blind tastings): ' + few.slice(0, 14).map(function (o) { return esc(lab[o.k].label) + ' ' + o.n; }).join(' · ') + (few.length > 14 ? ' · and ' + (few.length - 14) + ' more' : '') + '.</p>' : '');
  return card('db-wide', 'Grape mix-ups', 'Your most common mix-ups', body + acc + grid(R, lab));
}
function pairNote(P, A, Bk, lab) {
  if (P.n < 2) return '';                                              // a one-off isn't a pattern yet
  var votes = {};
  P.rows.forEach(function (r) {
    var pa = G_PRO[r.a.profile], pg = G_PRO[r.g.profile]; if (!pa || !pg) return;
    ['tannin', 'acidity', 'body', 'alcohol'].forEach(function (c) {
      var v = lvOf(r.w[c]); if (v === null || !pa[c] || !pg[c]) return;
      var inA = v >= pa[c][0] && v <= pa[c][1], inG = v >= pg[c][0] && v <= pg[c][1];
      if (inA === inG) return;
      var key = (inA ? 'tie|' : 'pull|') + c + '|' + r.a.key + '|' + r.g.key, o = votes[key] = votes[key] || { kind: inA ? 'tie' : 'pull', c: c, a: r.a, g: r.g, n: 0, vals: {} };
      o.n++; o.vals[v] = (o.vals[v] || 0) + 1;
    });
  });
  var PRI = { tannin: 0, acidity: 1, body: 2, alcohol: 3 };              // the more telling component wins a tie
  var vs = Object.keys(votes).map(function (k) { return votes[k]; }).sort(function (a, b) { return b.n - a.n || (a.kind === b.kind ? 0 : a.kind === 'tie' ? -1 : 1) || PRI[a.c] - PRI[b.c]; });
  var best = vs[0];
  var an = function (x) { return (/^[aeiou]/i.test(x) ? 'an ' : 'a ') + esc(x); };
  if (!best) return 'Taste ' + an(lab[A].label) + ' and ' + an(lab[Bk].label) + ' side by side to fix what separates them for you.';
  var mode = +Object.keys(best.vals).sort(function (x, y) { return best.vals[y] - best.vals[x]; })[0], cn = best.c, nm = LV_NAME[cn][mode];
  var times = best.n === 1 ? 'Once' : best.n === 2 ? 'Both times' : best.n + ' times';
  if (best.kind === 'tie') return times + ' you called the ' + cn + ' ' + nm + ', which fits ' + esc(best.a.label) + ' but not ' + esc(best.g.label) + ' (usually ' + rangeText(cn, G_PRO[best.g.profile][cn]) + '). Trust that call: the ' + cn + ' is your tiebreaker.';
  return times + ' you called the ' + cn + ' ' + nm + ', which reads as ' + esc(best.g.label) + '. ' + esc(best.a.label) + ' is usually ' + rangeText(cn, G_PRO[best.a.profile][cn]) + ', so re-check the ' + cn + ' before you commit.';
}
function grid(R, lab) {
  var cnt = {}; R.forEach(function (r) { cnt[r.a.key] = (cnt[r.a.key] || 0) + 1; cnt[r.g.key] = (cnt[r.g.key] || 0) + 1; });
  var keys = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }), show = keys.slice(0, 12), other = keys.length > 12;
  var col = function (k) { return show.indexOf(k) >= 0 ? k : '_other'; }, cols = show.concat(other ? ['_other'] : []), M = {}, mx = 1;
  R.forEach(function (r) { var k = col(r.a.key) + '|' + col(r.g.key); M[k] = (M[k] || 0) + 1; if (M[k] > mx) mx = M[k]; });
  var name = function (k) { return k === '_other' ? 'Other' : lab[k].label; };
  var t = '<details class="db-grid"><summary>Show the full grid</summary><p class="db-sub">Rows are what the wine was; columns are what you said. The diagonal is a correct call.</p><div class="db-gwrap"><table><thead><tr><th scope="col"><span class="vh">Wine was</span></th>' +
    cols.map(function (c) { return '<th scope="col"><span>' + esc(name(c)) + '</span></th>'; }).join('') + '</tr></thead><tbody>';
  cols.forEach(function (a) {
    t += '<tr><th scope="row">' + esc(name(a)) + '</th>' + cols.map(function (g) { var v = M[a + '|' + g] || 0, diag = a === g && a !== '_other';
      return '<td class="' + (diag ? 'dg' : '') + '" style="' + (v ? '--a:' + (0.18 + 0.82 * v / mx).toFixed(2) : '') + '">' + (v || '') + '</td>'; }).join('') + '</tr>';
  });
  return t + '</tbody></table></div></details>';
}

function calibration(W) {
  var pts = W.map(function (w) { return { w: w, c: criticScore(w), q: QLEVELS.indexOf(w.quality) }; }).filter(function (o) { return o.c !== null && o.q >= 0; });
  if (pts.length < 3) return card('db-s3', 'Quality calibration', 'Your quality call against the critics’ score', '<p class="db-sub">This chart fills in once three wines have both your quality call and a critic’s score.</p>');
  var lv = QLEVELS.filter(function (q, i) { return pts.some(function (o) { return o.q === i; }); }).reverse();
  var lo = Math.max(80, Math.floor(Math.min.apply(null, pts.map(function (o) { return o.c; }))) - 1), hi = Math.min(100, Math.ceil(Math.max.apply(null, pts.map(function (o) { return o.c; }))) + 1);
  var VW = DW < 600 ? Math.max(280, DW - 40) : 640, X0 = DW < 600 ? 92 : 120, X1 = VW - 24, rowH = 56, top = 36, Hh = top + rowH * (lv.length - 1) + 60;
  var x = function (s) { return X0 + (X1 - X0) * (s - lo) / (hi - lo); }, y = function (q) { return top + rowH * lv.indexOf(QLEVELS[q]); };
  var g = '<svg class="db-svg" viewBox="0 0 ' + VW + ' ' + (Hh + 30) + '" role="img" aria-label="Critics’ average score for the wines at each of your quality levels: ' + lv.map(function (l) { var s = pts.filter(function (o) { return QLEVELS[o.q] === l; }).map(function (o) { return o.c; }); return l + ' ' + (s.reduce(function (a, b) { return a + b; }, 0) / s.length).toFixed(1); }).join(', ') + '">';
  var step = (hi - lo) / ((X1 - X0) / 44) > 2 ? 4 : 2;
  for (var s = Math.ceil(lo / step) * step; s <= hi; s += step) g += '<text class="ax" x="' + x(s).toFixed(1) + '" y="' + (Hh + 2) + '" text-anchor="middle">' + s + '</text>';
  g += '<line class="grid2" x1="' + X0 + '" x2="' + X1 + '" y1="' + (Hh - 14) + '" y2="' + (Hh - 14) + '"></line><text class="ax" x="' + ((X0 + X1) / 2) + '" y="' + (Hh + 24) + '" text-anchor="middle">critics’ average score</text>';
  var means = {}, seen = {};
  lv.forEach(function (l) { var b = CRIT_BAND[QLEVELS.indexOf(l)], yy = top + rowH * lv.indexOf(l); if (!b) return; var x0 = x(Math.max(lo, b[0])), x1 = x(Math.min(hi, b[1]));   // shaded: the critics' range for this level
    if (x1 > x0) g += '<rect class="band" x="' + x0.toFixed(1) + '" y="' + (yy - 17) + '" width="' + (x1 - x0).toFixed(1) + '" height="34" rx="5"></rect>'; });
  lv.forEach(function (l) { var yy = top + rowH * lv.indexOf(l); g += '<line class="grid" x1="' + X0 + '" x2="' + X1 + '" y1="' + yy + '" y2="' + yy + '"></line><text class="ax2" x="' + (X0 - 14) + '" y="' + (yy + 4) + '" text-anchor="end">' + l + '</text>'; });
  pts.forEach(function (o) { var cx = x(o.c), cy = y(o.q), k = Math.round(cx / 8) + '|' + o.q, n = seen[k] = (seen[k] || 0) + 1, off = [0, -7, 7, -13, 13][(n - 1) % 5];
    g += '<circle class="dot" cx="' + cx.toFixed(1) + '" cy="' + (cy + off) + '" r="7"><title>' + esc((o.w.producer || 'Wine') + ': ' + o.w.quality + ', critics ' + o.c) + '</title></circle>';
    (means[o.q] = means[o.q] || []).push(o.c); });
  Object.keys(means).forEach(function (q) { var m = means[q].reduce(function (a, b) { return a + b; }, 0) / means[q].length, yy = y(+q); g += '<line class="mean" x1="' + x(m).toFixed(1) + '" x2="' + x(m).toFixed(1) + '" y1="' + (yy - 12) + '" y2="' + (yy + 12) + '"></line>'; means[q].m = m; });
  // outliers: furthest from their level's average, labeled
  var out = pts.map(function (o) { return { o: o, d: o.c - means[o.q].m }; }).filter(function (z) { return Math.abs(z.d) >= 3; }).sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); }).slice(0, 2);
  out.forEach(function (z) { var nm = String(z.o.w.aRegion || z.o.w.producer || '').split(',')[0].slice(0, 18); var tx = x(z.o.c), an = tx < X0 + 50 ? 'start' : tx > X1 - 50 ? 'end' : 'middle'; g += '<text class="ax2" x="' + (an === 'start' ? tx - 8 : an === 'end' ? tx + 8 : tx).toFixed(1) + '" y="' + (y(z.o.q) - 14) + '" text-anchor="' + an + '">' + esc(nm + ', ' + z.o.c) + '</text>'; });
  g += '</svg>';
  var ms = lv.slice().reverse().filter(function (l) { return means[QLEVELS.indexOf(l)]; }).map(function (l) { return l + ' ' + means[QLEVELS.indexOf(l)].m.toFixed(1); });
  var note = calibInsight(pts) + (out[0] ? ' Biggest gap: the ' + esc(String(out[0].o.w.aRegion || out[0].o.w.producer).split(',')[0]) + ' you rated ' + out[0].o.w.quality + ' (critics ' + out[0].o.c + ').' : '') + ' Shaded zones show the critics\u2019 range for each level, so a dot inside its zone is a match. Gold ticks mark each level\u2019s average.';
  return card('db-s3', 'Quality calibration', 'Your quality call against the critics’ score', g + '<p class="db-sub">' + note + '</p>' + agreeTrend(pts));
}
// v3.35: agreement with the critics over time: a rolling share of wines where your quality level matches the critics' range
function agreeData(pts) {                                              // weekly agreement with the critics, a weighted trend line, and the note
  var L = pts.slice().sort(function (a, b) { return a.w.ymd.localeCompare(b.w.ymd) || a.w.wineNo - b.w.wineNo; }); if (L.length < 6) return null;
  var wk = function (ymd) { var d = new Date(ymd + 'T12:00:00'), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return d.toISOString().slice(0, 10); };
  var by = {}, ds = []; L.forEach(function (o) { var d = wk(o.w.ymd); if (!by[d]) { by[d] = { n: 0, ag: 0 }; ds.push(d); } by[d].n++; if (o.q === critLevel(o.c)) by[d].ag++; });
  if (ds.length < 2) return null;
  var ser = ds.map(function (d) { return { d: d, n: by[d].n, ag: by[d].ag, v: by[d].ag / by[d].n, t: (new Date(d + 'T12:00:00') - new Date(ds[0] + 'T12:00:00')) / 6048e5 }; });
  var sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; ser.forEach(function (p) { sw += p.n; sx += p.n * p.t; sy += p.n * p.v; sxx += p.n * p.t * p.t; sxy += p.n * p.t * p.v; });
  var den = sw * sxx - sx * sx, slope = den ? (sw * sxy - sx * sy) / den : 0, icpt = (sy - slope * sx) / sw, T1 = ser[ser.length - 1].t, perWk = Math.round(slope * 100);
  var h = Math.floor(L.length / 2), m = function (A) { return A.filter(function (z) { return z.q === critLevel(z.c); }).length / A.length; }, a1 = m(L.slice(0, h)), a2 = m(L.slice(L.length - h));
  var late = L.slice(L.length - h), hiR = late.filter(function (z) { return z.q > critLevel(z.c); }).length, loR = late.filter(function (z) { return z.q < critLevel(z.c); }).length;
  var note = (Math.abs(perWk) < 2 ? 'Holding steady' : perWk > 0 ? 'Getting closer to the critics' : 'Drifting from the critics') + (Math.abs(perWk) >= 2 ? ' (the trend is ' + (perWk > 0 ? 'up' : 'down') + ' about ' + Math.abs(perWk) + ' points a week)' : '') +
    ': your last ' + h + ' rated wines agreed ' + Math.round(a2 * 100) + '% of the time, against ' + Math.round(a1 * 100) + '% for your first ' + h + '.' +
    (hiR + loR ? ' When you differ lately, you’re ' + (hiR > loR ? 'more generous (' + hiR + ' higher, ' + loR + ' lower).' : hiR < loR ? 'tougher (' + loR + ' lower, ' + hiR + ' higher).' : 'split evenly (' + hiR + ' higher, ' + loR + ' lower).') : '');
  return { ser: ser, slope: slope, icpt: icpt, T1: T1, note: note };
}
function agreeTrend(pts) {
  var A = agreeData(pts);
  if (!A) return '<h4 class="db-h4">Agreement over time</h4><p class="db-sub">The trend line appears once two weeks have six or more wines with both your quality call and a critic’s score.</p>';
  var ser = A.ser, T1 = A.T1, ty0 = A.icpt, ty1 = A.icpt + A.slope * T1;
  var VW = DW < 600 ? Math.max(280, DW - 40) : 640, X0 = 40, X1 = VW - 18, Y0 = 18, Y1 = 170;
  var x = function (t) { return X0 + 14 + (X1 - X0 - 28) * (T1 ? t / T1 : 0.5); }, y = function (v) { return Y1 - (Y1 - Y0) * Math.max(0, Math.min(1, v)); };
  var g = '<svg class="db-svg" viewBox="0 0 ' + VW + ' 214" role="img" aria-label="Agreement with the critics by week: ' + ser.map(function (p) { return 'week of ' + shortDate(p.d) + ' ' + p.ag + ' of ' + p.n; }).join('; ') + '">';
  [0, 0.5, 1].forEach(function (t) { g += '<line class="grid" x1="' + X0 + '" x2="' + X1 + '" y1="' + y(t) + '" y2="' + y(t) + '"></line><text class="ax" x="' + (X0 - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + Math.round(t * 100) + '%</text>'; });
  g += '<line class="trend" x1="' + x(0).toFixed(1) + '" x2="' + x(T1).toFixed(1) + '" y1="' + y(ty0).toFixed(1) + '" y2="' + y(ty1).toFixed(1) + '"></line><text class="avgt" x="' + (x(0) + 4).toFixed(1) + '" y="' + (y(ty0) + (ty0 > 0.85 ? 16 : -9)).toFixed(1) + '" text-anchor="start">trend</text>';
  g += '<polyline class="ln ag" points="' + ser.map(function (p) { return x(p.t).toFixed(1) + ',' + y(p.v).toFixed(1); }).join(' ') + '"></polyline>';
  ser.forEach(function (p) { g += '<circle class="pt ag" cx="' + x(p.t).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="' + Math.min(10, 3.5 + p.n * 0.9).toFixed(1) + '"><title>' + esc('Week of ' + shortDate(p.d) + ': ' + p.ag + ' of ' + p.n + ' wine' + (p.n === 1 ? '' : 's') + ' agreed') + '</title></circle>'; });
  var lastX = -1e9; ser.forEach(function (p) { var px = x(p.t); if (px - lastX < 52) return; lastX = px;
    g += '<text class="ax2" x="' + px.toFixed(1) + '" y="' + (Y1 + 22) + '" text-anchor="middle">' + shortDate(p.d) + '</text><text class="ax" x="' + px.toFixed(1) + '" y="' + (Y1 + 38) + '" text-anchor="middle">' + p.ag + '/' + p.n + '</text>'; });
  g += '</svg>';
  return '<h4 class="db-h4">Agreement over time</h4><p class="db-sub">For each week (Monday to Sunday, labeled by its Monday), the share of wines where your quality level matches the critics’ range (85–89 Good, 90–94 Very Good, 95+ Outstanding). Bigger dots mean more wines that week; the dashed line is the trend.</p>' + g + coach(A.note);
}

function value(W) {
  var c = W.filter(function (w) { return priceOf(w) !== null && QLEVELS.indexOf(w.quality) >= 3; })
    .sort(function (a, b) { return priceOf(a) / (QLEVELS.indexOf(a.quality) - 1) - priceOf(b) / (QLEVELS.indexOf(b.quality) - 1); }).slice(0, 4);   // dollars per step above Acceptable
  var byQ = {}; W.forEach(function (w) { var p = priceOf(w); if (p !== null && w.quality) (byQ[w.quality] = byQ[w.quality] || []).push(p); });
  var meds = ['Good', 'Very Good', 'Outstanding'].filter(function (q) { return byQ[q] && byQ[q].length >= 2; }).map(function (q) { return q + ' ' + money(median(byQ[q])); });
  var body = c.length ? '<ul class="db-val">' + c.map(function (w) { var cs = criticScore(w); return '<li><button type="button" data-db-open="' + esc(w.id) + '"><b>' + esc(String(w.producer || w.aGrape || 'Wine').split(/\s+[-–]\s+/)[0]) + '</b><span>' + esc([w.aRegion, w.aGrape].filter(Boolean)[0] || '') + '</span><small>' + esc(w.quality) + (cs !== null ? ' · critics ' + cs : '') + '</small><em>' + money(priceOf(w)) + '</em></button></li>'; }).join('') + '</ul>' : '<p class="db-sub">Wines you rate Very Good or better, with a price, show here.</p>';
  return card('db-s2', 'Value finds', 'Most quality per dollar', body);
}

/* ---- price by your rating: a grouped column chart. One group per rating (low to high), a Blind column and a Tasted open column,
   and a line across the group for all wines. The same numbers draw the app chart and the PDF chart. */
/* ---- commentary for the two outside-source charts */
function ranks(a) { var idx = a.map(function (v, i) { return [v, i]; }).sort(function (x, y) { return x[0] - y[0]; }), r = []; for (var i = 0; i < idx.length;) { var j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (var k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; }
function spearman(xs, ys) {                                               // rank correlation, -1 to 1; null with too few wines or no spread
  if (xs.length < 5) return null; var rx = ranks(xs), ry = ranks(ys), n = xs.length, mx = (n + 1) / 2, sxy = 0, sxx = 0, syy = 0;
  for (var i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - mx); sxx += (rx[i] - mx) * (rx[i] - mx); syy += (ry[i] - mx) * (ry[i] - mx); }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
function linkWord(r) { var a = Math.abs(r); return a < 0.2 ? 'no real link' : a < 0.4 ? 'a weak link' : a < 0.6 ? 'a moderate link' : 'a strong link'; }
var CRIT_BAND = { 1: [0, 85], 2: [85, 90], 3: [90, 95], 4: [95, 101] };   // the critics' points that match each quality level
function critLevel(c) { return c >= 95 ? 4 : c >= 90 ? 3 : c >= 85 ? 2 : 1; }   // critics' 100 points read on the SAT quality scale
function calibInsight(pts) {
  var tally = function (a) { var t = { n: a.length, eq: 0, up: 0, dn: 0 }; a.forEach(function (o) { var d = o.q - critLevel(o.c); if (!d) t.eq++; else if (d > 0) t.up++; else t.dn++; }); return t; };
  var all = tally(pts), out = [];
  var lean = all.dn - all.up >= Math.max(2, all.n * 0.15) ? ': you’re tougher than the critics' : all.up - all.dn >= Math.max(2, all.n * 0.15) ? ': you’re more generous than the critics' : '';
  out.push('Reading critics’ points as 85–89 Good, 90–94 Very Good, 95+ Outstanding, you agreed on ' + all.eq + ' of ' + all.n + ', rated higher on ' + all.up + ' and lower on ' + all.dn + lean + '.');
  var b = tally(pts.filter(function (o) { return isBlind(o.w); })), o = tally(pts.filter(function (o) { return !isBlind(o.w); }));
  if (b.n >= 4 && o.n >= 4 && Math.abs(b.eq / b.n - o.eq / o.n) >= 0.15) out.push('You agree with them more ' + (b.eq / b.n > o.eq / o.n ? 'blind' : 'when you know the label') + ' (' + pct(b.eq, b.n) + '% blind, ' + pct(o.eq, o.n) + '% open).');
  return out.join(' ');
}
function priceInsight(P) {
  var q = function (a) { return a.map(function (w) { return QLEVELS.indexOf(w.quality); }); }, p = function (a) { return a.map(priceOf); };
  var r = spearman(p(P.priced), q(P.priced)); if (r === null) return '';
  var bl = P.priced.filter(isBlind), op = P.priced.filter(function (w) { return !isBlind(w); }), rb = bl.length >= 6 ? spearman(p(bl), q(bl)) : null, ro = op.length >= 6 ? spearman(p(op), q(op)) : null;
  var t = Math.abs(r) < 0.2 ? 'Price hasn’t predicted your rating: there’s no real link between what a wine cost and how you rated it.' : (r > 0 ? 'Pricier wines have tended to earn higher ratings from you (' + linkWord(r) + ').' : 'Your ratings have run slightly against price: cheaper wines have often rated higher.');
  if (rb !== null && ro !== null && ro - rb >= 0.3) t += ' The link is stronger when you can see the label than blind, so the label may be nudging your rating.';
  else if (rb !== null && ro !== null && rb - ro >= 0.3) t += ' The link is stronger blind than open, a good sign your palate, not the label, is doing the rating.';
  return t;
}
function priceData(W) {
  var priced = W.filter(function (w) { return priceOf(w) !== null && QLEVELS.indexOf(w.quality) >= 0; });
  var levels = QLEVELS.filter(function (q) { return priced.some(function (w) { return w.quality === q; }); });
  var one = function (ws) { var ps = ws.map(priceOf); return { m: median(ps), n: ps.length }; };
  var rows = levels.map(function (q) { var at = priced.filter(function (w) { return w.quality === q; });
    return { q: q, all: one(at), blind: one(at.filter(isBlind)), open: one(at.filter(function (w) { return !isBlind(w); })) }; });
  var mx = 1; rows.forEach(function (r) { [r.all, r.blind, r.open].forEach(function (x) { if (x.m !== null && x.m > mx) mx = x.m; }); });
  var step = mx > 200 ? 50 : mx > 80 ? 25 : mx > 40 ? 10 : 5, top = Math.ceil(mx * 1.12 / step) * step;
  var notes = rows.map(function (r) { return r.blind.n >= 3 && r.open.n >= 3 && Math.abs(r.blind.m - r.open.m) >= 5 ? 'Your ' + r.q + ' wines cost a median ' + money(r.blind.m) + ' tasted blind and ' + money(r.open.m) + ' tasted open.' : ''; }).filter(Boolean);
  var nb = priced.filter(isBlind).length;
  return { priced: priced, rows: rows, top: top, step: step, notes: notes, nBlind: nb, nOpen: priced.length - nb };
}
function priceByRating(W) {
  var P = priceData(W);
  if (P.priced.length < 3) return card('db-wide', 'Price by your rating', 'What the wines you rated cost', '<p class="db-sub">This fills in once three rated wines have a price.</p>');
  var VW = DW < 600 ? Math.max(280, DW - 36) : Math.min(860, DW - 60), VH = 250, L = 40, R = VW - 6, T = 22, Bm = 196;
  var Y = function (v) { return Bm - (Bm - T) * v / P.top; }, gw = (R - L) / P.rows.length, cw = Math.min(46, gw * 0.24), gap = Math.min(6, gw * 0.03), narrow = gw < 120;
  var g = '<svg class="db-svg db-cols" viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="Median price by your quality rating. ' +
    esc(P.rows.map(function (r) { return r.q + ': all wines ' + (r.all.m === null ? 'none' : money(r.all.m)) + ', blind ' + (r.blind.m === null ? 'none' : money(r.blind.m)) + ', tasted open ' + (r.open.m === null ? 'none' : money(r.open.m)); }).join('; ')) + '">';
  for (var t = 0; t <= P.top; t += P.step) g += '<line class="grid" x1="' + L + '" x2="' + R + '" y1="' + Y(t).toFixed(1) + '" y2="' + Y(t).toFixed(1) + '"></line><text class="ax" x="' + (L - 6) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">$' + t + '</text>';
  P.rows.forEach(function (r, i) {
    var cx = L + gw * (i + 0.5), xs = [cx - cw * 1.5 - gap, cx - cw / 2, cx + cw / 2 + gap];
    [[r.all, 'a', 'all wines'], [r.blind, 'b', 'blind'], [r.open, 'o', 'tasted open']].forEach(function (c, k) { var x = xs[k], v = c[0];
      if (v.m === null) { g += '<text class="ax" x="' + (x + cw / 2).toFixed(1) + '" y="' + (Bm - 6) + '" text-anchor="middle">–</text>'; return; }
      g += '<rect class="col ' + c[1] + (v.n === 1 ? ' one' : '') + '" x="' + x.toFixed(1) + '" y="' + Y(v.m).toFixed(1) + '" width="' + cw.toFixed(1) + '" height="' + (Bm - Y(v.m)).toFixed(1) + '" rx="3"><title>' + esc(r.q + ', ' + c[2] + ': ' + money(v.m) + ' (' + v.n + (v.n === 1 ? ' wine' : ' wines') + ')') + '</title></rect>' +
        '<text class="cv' + (narrow ? ' sm' : '') + '" x="' + (x + cw / 2).toFixed(1) + '" y="' + (Y(v.m) - 5).toFixed(1) + '" text-anchor="middle">' + (narrow ? '$' + Math.round(v.m) : money(v.m)) + '</text>'; });   // whole dollars when the columns are narrow
    g += '<text class="ax2" x="' + cx.toFixed(1) + '" y="' + (Bm + 17) + '" text-anchor="middle">' + r.q + '</text>' + (narrow ?
      '<text class="ax" x="' + cx.toFixed(1) + '" y="' + (Bm + 31) + '" text-anchor="middle">' + r.blind.n + ' blind</text><text class="ax" x="' + cx.toFixed(1) + '" y="' + (Bm + 44) + '" text-anchor="middle">' + r.open.n + ' open</text>' :
      '<text class="ax" x="' + cx.toFixed(1) + '" y="' + (Bm + 32) + '" text-anchor="middle">' + r.blind.n + ' blind · ' + r.open.n + ' open</text>');
  });
  g += '<line class="grid2" x1="' + L + '" x2="' + R + '" y1="' + Bm + '" y2="' + Bm + '"></line></svg>';
  var leg = '<div class="db-legend"><span><i class="db-sw allc"></i>All wines (' + P.priced.length + ')</span><span><i class="db-sw sig"></i>Blind (' + P.nBlind + ')</span><span><i class="db-sw gold"></i>Tasted open (' + P.nOpen + ')</span><span><i class="db-sw pale"></i>Only one wine</span></div>';
  var foot = [priceInsight(P)].concat(P.notes).filter(Boolean).join(' ') + ' Each column is the median price at that rating.' + (P.priced.length < 20 ? ' With so few wines, the medians will move as you taste more.' : '');
  return card('db-wide', 'Price by your rating', 'What the wines you rated cost', leg + g + '<p class="db-sub">' + foot + '</p>');
}

/* v3.50: SAT habits, grounded in the wines themselves. For each structural scale, your calls are set beside what those same
   wines typically show (the grape's usual range, narrowed by the appellation's climate, as in the wine card's Structure Check); a range
   counts evenly across its steps. Alcohol uses the three-point scale. Finish has no typical range, so it shows your spread only. */
var HAB_C = [['acidity', 'Acidity'], ['tannin', 'Tannin'], ['alcohol', 'Alcohol'], ['body', 'Body'], ['finish', 'Finish']];
function habLv(c, v) { return c === 'alcohol' ? alc3(v) : v; }
function habLevelName(c, i) { return c === 'finish' ? ['Short', 'Medium Minus', 'Medium', 'Medium Plus', 'Long'][i] : LV_NAME[c][i]; }
function habitsData(W) {
  return HAB_C.map(function (cc) {
    var c = cc[0], you = [0, 0, 0, 0, 0], typ = [0, 0, 0, 0, 0], yAll = [0, 0, 0, 0, 0], n = 0, nAll = 0;
    W.forEach(function (w) {
      var v = lvOf(w[c]); if (v === null || (c === 'tannin' && !w.tannin)) return; v = habLv(c, v);
      yAll[v]++; nAll++;
      if (c === 'finish') return;
      var E = String(w.aGrape || '').trim() ? calExpect(w) : null, r = E && E.r[c]; if (!r) return;
      var steps = []; for (var k = r[0]; k <= r[1]; k++) if (c !== 'alcohol' || k % 2 === 0) steps.push(k);
      if (!steps.length) return;
      you[v]++; n++; steps.forEach(function (k) { typ[k] += 1 / steps.length; });
    });
    if (!nAll) return null;
    var mode = function (a) { var m = 0; a.forEach(function (x, i) { if (x > a[m]) m = i; }); return m; };
    var o = { c: c, name: cc[1], n: n, nAll: nAll, you: n >= 3 ? you : yAll, typ: n >= 3 ? typ : null, tot: n >= 3 ? n : nAll };
    o.ym = mode(o.you); o.ys = o.you[o.ym] / o.tot;
    if (o.typ) {                                                         // the step where your calls and the wines differ most
      var gap = null; for (var k = 0; k < 5; k++) { var d = o.you[k] / n - o.typ[k] / n; if (!gap || Math.abs(d) > Math.abs(gap.d)) gap = { k: k, d: d }; }
      o.gap = gap; o.tm = mode(o.typ); o.ts = o.typ[o.tm] / n;
    }
    return o;
  }).filter(Boolean);
}
function habitsNote(H, short) {
  var P = function (x) { return Math.round(x * 100) + '%'; };
  H.forEach(function (o) { if (!o.typ) return; var over = null, under = null;
    for (var k = 0; k < 5; k++) { var d = (o.you[k] - o.typ[k]) / o.n; if (!over || d > over.d) over = { k: k, d: d }; if (!under || d < under.d) under = { k: k, d: d }; }
    o.over = over; o.under = under; o.size = Math.min(over.d, -under.d); });
  var g = H.filter(function (o) { return o.typ && o.n >= 6 && o.size >= 0.15; }).sort(function (a, b) { return b.size - a.size; });
  if (!g.length) {
    var ok = H.filter(function (o) { return o.typ && o.n >= 6; });
    return ok.length ? 'Your spread on ' + andList(ok.map(function (o) { return o.name.toLowerCase(); })) + ' follows what these wines typically show. No scale is leaning on a default.' : '';
  }
  var o = g[0], nm = function (k) { return habLevelName(o.c, k); }, a = o.over.k, b = o.under.k, cn = o.name.toLowerCase();
  var t = 'You call ' + cn + ' ' + nm(a) + ' on ' + P(o.you[a] / o.n) + ' of the wines you’ve rated, but these wines would typically be ' + nm(a) + ' only about ' + P(o.typ[a] / o.n) + ' of the time, and ' + nm(b) + ' about ' + P(o.typ[b] / o.n) + ' (you call it ' + P(o.you[b] / o.n) + '). ';
  t += 'You’re likely ' + (b > a ? 'under' : 'over') + '-calling ' + cn + ': when it feels ' + nm(a) + ', check whether it is really ' + nm(b) + ' before you settle.';
  if (g[1] && !short) { var q = g[1], x = q.over.k, y = q.under.k; t += ' ' + q.name + ' leans too: ' + habLevelName(q.c, x) + ' on ' + P(q.you[x] / q.n) + ' of your calls against about ' + P(q.typ[x] / q.n) + ' typically, with ' + habLevelName(q.c, y) + ' more likely than you allow (' + P(q.typ[y] / q.n) + ' against ' + P(q.you[y] / q.n) + ').'; }
  return t;
}
function habits(W) {
  var cls = ['l0', 'l1', 'l2', 'l3', 'l4'], names = ['Low / Light / Short', 'Medium Minus', 'Medium', 'Medium Plus', 'High / Full / Long'], H = habitsData(W);
  var bar = function (a, tot, c, typ) { return '<span class="db-stk' + (typ ? ' typ' : '') + '">' + a.map(function (v, i) { return v > 0.001 ? '<i class="' + cls[i] + '" style="flex:' + v.toFixed(3) + ' 1 0" title="' + esc(habLevelName(c, i)) + ' ' + pct(v, tot) + '%"></i>' : ''; }).join('') + '</span>'; };
  var rows = H.map(function (o) {
    var lab = function (a, tot) { return a.map(function (v, i) { return v > 0.001 ? pct(v, tot) + '% ' + habLevelName(o.c, i) : ''; }).filter(Boolean).join(', '); };
    var aria = o.name + ': you ' + lab(o.you, o.tot) + (o.typ ? '; typically ' + lab(o.typ, o.n) : '');
    return '<div class="db-st"><span class="db-bl">' + o.name + '</span><span class="db-pair" role="img" aria-label="' + esc(aria) + '">' + bar(o.you, o.tot, o.c) + (o.typ ? bar(o.typ, o.n, o.c, true) : '') + '</span>' +
      '<span class="db-bv db-bv2">' + pct(o.you[o.ym], o.tot) + '% ' + habLevelName(o.c, o.ym) + (o.typ ? '<small>typ. ' + pct(o.typ[o.tm], o.n) + '% ' + habLevelName(o.c, o.tm) + '</small>' : '') + '</span></div>';
  }).join('');
  var leg = '<div class="db-legend">' + names.map(function (nm, i) { return '<span><i class="db-sw ' + cls[i] + '"></i>' + nm + '</span>'; }).join('') + '</div>' +
    '<p class="db-sub db-habkey"><b>Top bar:</b> your calls. <b>Bottom bar:</b> what the same wines typically show for their grape and climate. Finish has no typical range.</p>';
  return card('db-s3', 'SAT habits', 'Your calls against the wines’ typical structure', leg + '<div class="db-bars">' + rows + '</div>' + coach(habitsNote(H)));
}

/* ---- descriptor color: the Lexicon family, with fruit split into red-wine fruit (red, black, dried) and white-wine fruit (citrus, green, stone, tropical) */
var WHITE_FRUIT = { 'Citrus fruit': 1, 'Green fruit': 1, 'Stone fruit': 1, 'Tropical fruit': 1 };
var FAM_NAME = { fruitr: 'Red-wine fruit', fruitw: 'White-wine fruit', floral: 'Floral', green: 'Green & herbal', spice: 'Spice', oak: 'Oak', yeast: 'Yeast & dairy', earth: 'Earth & age', nut: 'Mineral & other' };
function famKey(word) { var h = WORDHOME[String(word || '').toLowerCase()]; if (!h) return ''; if (h.f === 'fruit') return WHITE_FRUIT[h.c] ? 'fruitw' : 'fruitr'; return { age: 'earth', other: 'nut' }[h.f] || h.f; }
function words(W) {
  var cnt = {}, home = {}, reds = W.filter(function (w) { return w.type === 'Red'; }).length;
  W.forEach(function (w) { var seen = {}; String(w.aromas || '').split(/\s*,\s*/).forEach(function (t) { var k = t.trim().replace(/[.;:]+$/, '').toLowerCase(); if (!k || seen[k] || !WORDHOME[k] || WORDHOME[k].c === 'Fruit character') return; seen[k] = 1; cnt[k] = (cnt[k] || 0) + 1; home[k] = famKey(k); }); });
  var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 8);
  if (!top.length) return card('db-s2', 'Go-to descriptors', 'Words you reach for', '<p class="db-sub">Your most-used aromas show here.</p>');
  var mx = cnt[top[0]], FAM = { fruit: 'fruit', floral: 'floral', green: 'green', spice: 'spice', oak: 'oak', yeast: 'yeast', age: 'earth', other: 'nut' };
  var body = '<div class="db-bars">' + top.map(function (k) { return '<div class="db-bar"><span class="db-bl">' + esc(wordLabel(k).toLowerCase()) + '</span><span class="db-track bare"><i class="fam-' + (home[k] || 'nut') + '" style="width:' + (cnt[k] / mx * 100).toFixed(1) + '%"></i></span><span class="db-bv">' + cnt[k] + '</span></div>'; }).join('') + '</div>';
  var k0 = top[0], inR = W.filter(function (w) { return w.type === 'Red' && new RegExp('(^|,)\\s*' + k0.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*(,|$)', 'i').test(w.aromas || ''); }).length;
  var note = cnt[k0] >= Math.max(5, W.length * 0.35) ? '“' + esc(wordLabel(k0).toLowerCase()) + '” is in ' + cnt[k0] + ' of your ' + W.length + ' notes' + (reds >= 5 && inR >= reds * 0.6 ? ' (' + inR + ' of ' + reds + ' reds)' : '') + ': either a real style in what you drink, or a word worth questioning each time.' : '';
  return card('db-s2', 'Go-to descriptors', 'Words you reach for', '<div class="db-legend">' + top.map(function (k) { return home[k]; }).filter(function (f, i, a) { return f && a.indexOf(f) === i; }).map(function (f) { return '<span><i class="db-sw fam-' + f + '"></i>' + FAM_NAME[f] + '</span>'; }).join('') + '</div>' + body + (note ? '<p class="db-sub">' + note + '</p>' : ''));
}

function coverage(W) {
  var cn = {}; W.forEach(function (w) { var c = String(w.aCountry || '').trim(); if (!c) return; var k = answerKey(c), hit = D3_COUNTRIES.filter(function (d) { return answerKey(d) === k; })[0]; if (hit) cn[hit] = (cn[hit] || 0) + 1; });
  var mx = Math.max.apply(null, [1].concat(Object.keys(cn).map(function (k) { return cn[k]; }))), got = Object.keys(cn).length;
  var AC = window.d3Coverage ? d3Coverage(W) : { total: 0 };
  var tiles = D3_COUNTRIES.slice().sort(function (a, b) { return (cn[b] || 0) - (cn[a] || 0); }).map(function (c) { var n = cn[c] || 0, lvl = n ? Math.min(4, Math.ceil(n / mx * 4)) : 0;
    return '<div class="db-ct c' + lvl + '"><span>' + flagSvg(c, 12) + guideBtn({ t: 'country', c: c }, esc(c)) + '</span><b>' + n + '</b>' + (AC.total ? '<small>' + (AC.byC[c] || 0) + ' of ' + (AC.totC[c] || 0) + '</small>' : '') + '</div>'; }).join('');
  var st = {}; W.forEach(function (w) { var s = wStyle(w); st[s] = (st[s] || 0) + 1; });
  var order = [['Red', 'Still red', 'sr'], ['White', 'Still white', 'sw2'], ['Rosé', 'Rosé', 'sro'], ['Sparkling', 'Sparkling', 'ssp'], ['Fortified', 'Fortified', 'sfo'], ['Sweet', 'Sweet', 'ssw']];
  var seg = '<div class="db-styles">' + order.filter(function (o) { return st[o[0]]; }).map(function (o) { return '<i class="' + o[2] + '" style="flex:' + st[o[0]] + ' 1 0"><span>' + o[1] + ' ' + st[o[0]] + '</span></i>'; }).join('') + '</div>';
  var none = order.filter(function (o) { return !st[o[0]] && o[0] !== 'Rosé'; }).map(function (o) { return o[1]; });
  var gaps = []; if (!st.Sparkling) gaps.push('D4'); if (!st.Fortified) gaps.push('D5');
  var note = order.filter(function (o) { return st[o[0]]; }).map(function (o) { return o[1] + ' ' + st[o[0]]; }).join(' · ') + (none.length ? ' · ' + none.map(function (x) { return x + ' 0'; }).join(' · ') : '') + '.' + (gaps.length ? ' ' + gaps.join(' and ') + (gaps.length > 1 ? ' have' : ' has') + ' no tastings logged yet.' : '');
  var apr = '';
  if (AC.total) {                                              // regions: the appellations you've tasted out of each region's total in the grids
    var rows = Object.keys(AC.byR).sort(function (a, b) { return AC.byR[b] - AC.byR[a] || AC.byR[b] / AC.totR[b] - AC.byR[a] / AC.totR[a] || a.localeCompare(b); });
    var rowH = function (rk) { var p = rk.split('|'), n = AC.byR[rk], t = AC.totR[rk];
      return '<div class="db-ar"><span>' + flagSvg(p[0], 12) + guideBtn({ t: 'region', c: p[0], r: p[1] }, esc(p[1])) + '<em>' + AC.names[rk].map(function (nm, j) { return AC.idx && AC.idx[rk] ? guideBtn({ t: 'app', i: AC.idx[rk][j] }, esc(nm)) : esc(nm); }).join(', ') + '</em></span><span class="t"><i style="width:' + (100 * n / t).toFixed(1) + '%"></i></span><b>' + n + ' of ' + t + '</b></div>'; };
    apr = '<div class="db-apr"><h5>Appellations by region</h5>' + (rows.length ? rows.slice(0, 6).map(rowH).join('') + (rows.length > 6 ? '<details><summary>Show all ' + rows.length + ' regions</summary><div>' + rows.slice(6).map(rowH).join('') + '</div></details>' : '') :
      '<p class="db-sub">Appellations appear here once a wine’s actual region is filled in.</p>') + '</div>';
  }
  return card('db-wide', 'Diploma coverage', 'D3 countries, appellations and styles you’ve tasted<span class="db-hn">' + got + ' of 16 countries' + (AC.total ? ' · ' + AC.n + ' of ' + AC.total + ' appellations' : '') + '</span>',
    '<div class="db-cts">' + tiles + '</div>' + (AC.total ? '<p class="db-sub">Big number: wines tasted. Small: appellations tasted of the D3 total.</p>' : '') + seg + '<p class="db-sub">' + note + '</p>' + apr);
}

/* ---- Dashboard events */
window.addEventListener('resize', function () { clearTimeout(renderDash.t); renderDash.t = setTimeout(function () { if (view === 'dash' && $('dash') && Math.abs($('dash').clientWidth - DW) > 20) renderDash(); }, 250); });
document.addEventListener('click', function (e) {
  var f = e.target.closest('[data-db-fold]'); if (f) { var id = f.getAttribute('data-db-fold'), sec = $(id); if (!sec) return; var shut = !sec.classList.contains('shut'); sec.classList.toggle('shut', shut); f.setAttribute('aria-expanded', String(!shut));
    if (shut) DB_SHUT[id] = 1; else delete DB_SHUT[id]; store('btn-dash-shut', DB_SHUT); return; }
  var j = e.target.closest('[data-db-jump]'); if (j) { e.preventDefault(); var t = $(j.getAttribute('data-db-jump')); if (t) { if (t.classList.contains('shut')) t.querySelector('[data-db-fold]').click(); var top = t.getBoundingClientRect().top + window.scrollY - (document.querySelector('.mast').offsetHeight + 12); window.scrollTo({ top: top, behavior: 'smooth' }); } return; }
  var b = e.target.closest('[data-db-scope], [data-db-style], [data-db-open]'); if (!b) return;
  if (b.hasAttribute('data-db-open')) { var w = ALL.filter(function (x) { return x.id === b.getAttribute('data-db-open'); })[0]; if (w) openCard(w); return; }
  if (b.hasAttribute('data-db-scope')) DASH.scope = b.getAttribute('data-db-scope'); else DASH.style = b.getAttribute('data-db-style');
  store('btn-dash', { scope: DASH.scope, style: DASH.style }); renderDash();
});

/* ---- the quiet hint on the Tasting screen: "Did you mean Syrah?" under the grape row, tap to accept or ×; it never blocks saving */
var GH_SKIP = {};
function paintGrapeHint(k) {
  var box = $('ghint'); if (!box) return;
  var inp = document.querySelector('input[data-k="' + k + '"]'), v = inp ? inp.value : '', fix = v && !GH_SKIP[k + '|' + v] ? grapeHint(v) : '';
  if (!fix || low(fix) === low(v)) { if (box.getAttribute('data-for') === k || !fix) { box.hidden = true; box.innerHTML = ''; box.removeAttribute('data-for'); } return; }
  if (!box.hidden && box.getAttribute('data-for') === k && box.getAttribute('data-fix') === fix) return;   // already showing (a blur must not redraw it under the tap)
  box.setAttribute('data-for', k); box.setAttribute('data-fix', fix); box.hidden = false;
  box.innerHTML = '<span>' + (k === 'gGrape' ? 'Your guess: did' : 'Did') + ' you mean <button type="button" class="ghfix" data-ghfix="' + esc(fix) + '">' + esc(fix) + '</button>?</span><button type="button" class="ghx" aria-label="Keep what I wrote">×</button>';
}
document.addEventListener('change', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (k === 'gGrape' || k === 'aGrape') paintGrapeHint(k); });
document.addEventListener('click', function (e) {
  var box = $('ghint'); if (!box || !box.contains(e.target)) return;
  var k = box.getAttribute('data-for'), inp = document.querySelector('input[data-k="' + k + '"]');
  if (e.target.closest('.ghfix') && inp) {
    inp.value = e.target.closest('.ghfix').getAttribute('data-ghfix'); rec[k] = inp.value;
    paintScore(); paintStages(); touch(true);
  } else if (e.target.closest('.ghx') && inp) GH_SKIP[k + '|' + inp.value] = 1;
  box.hidden = true; box.innerHTML = ''; box.removeAttribute('data-for');
});
/* ====================================================================== v3.19 grapes from the D3 grids */
// each appellation's main grapes, read from the grids' "Main grapes" text in the order written (first named = the lead grape)
var D3GRAPES = null;
function d3Grapes() {
  if (D3GRAPES) return D3GRAPES; D3GRAPES = { by: {}, row: [] }; if (!window.D3G) return D3GRAPES;
  var I = gIndex(), X = window.atD3Spell ? atD3Spell() : {}, all = I.spellings.slice();   // v4.22 also every name the Wine Guide's grape profiles answer to
  Object.keys(X).forEach(function (x) { if (!(x in I.spell)) all.push(x); });
  var sp = all.filter(function (x) { return x.length >= 3; }).sort(function (a, b) { return b.length - a.length; });
  var keyOf = function (x) { return x in I.spell ? gKeyOf(x) : X[x]; };
  D3G.rows.forEach(function (r, ri) {
    var t = ' ' + gNorm(r[9]).replace(/\b(\w+) (dominant|led|based)\b/g, '$1') + ' ', found = [];
    sp.forEach(function (x) { var pat = ' ' + x + ' ', at = t.indexOf(pat);
      while (at >= 0) { found.push({ at: at, key: keyOf(x) }); t = t.slice(0, at + 1) + new Array(x.length + 1).join('#') + t.slice(at + 1 + x.length); at = t.indexOf(pat); } });
    var keys = []; found.sort(function (a, b) { return a.at - b.at; }).forEach(function (f) { if (keys.indexOf(f.key) < 0) keys.push(f.key); });
    D3GRAPES.row[ri] = keys;
    keys.forEach(function (k, j) { var o = D3GRAPES.by[k] = D3GRAPES.by[k] || { key: k, n: 0, lead: [], any: [] }; o.n++; o.any.push(ri); if (j === 0) o.lead.push(ri); });
  });
  return D3GRAPES;
}
function gName(k) { var I = gIndex(); return I.names[k] || (k.charAt(0).toUpperCase() + k.slice(1)); }
var G_FAMX = { 'fam:gsm': ['grenache', 'syrah', 'mourvedre'], gsm: ['grenache', 'syrah', 'mourvedre'], rhone: ['grenache', 'syrah', 'mourvedre'], 'southern rhone': ['grenache', 'syrah', 'mourvedre'],
  bordeaux: ['cabernet sauvignon', 'merlot', 'cabernet franc'], meritage: ['cabernet sauvignon', 'merlot', 'cabernet franc'], 'left bank': ['cabernet sauvignon', 'merlot'], 'right bank': ['merlot', 'cabernet franc'],
  'bordeaux white': ['sauvignon blanc', 'semillon'], rioja: ['tempranillo', 'grenache'], champagne: ['chardonnay', 'pinot noir', 'meunier'], 'super tuscan': ['sangiovese', 'cabernet sauvignon', 'merlot'], 'cape white': ['chenin blanc'] };
function wGrapeKeys(raw) {                                            // the grapes in an answer; a named blend ("Bordeaux blend", "GSM") stands for its grapes
  var out = []; gTokens(raw).forEach(function (x) { (G_FAMX[x.key] || [x.key]).forEach(function (k) { k = gKeyOf(k); if (out.indexOf(k) < 0) out.push(k); }); }); return out;
}
// how strongly an appellation stands for a grape: the grape alone or nearly alone, a "benchmark" or "classic" note, producers named
function homeScore(ri, k) { var G = d3Grapes(), keys = G.row[ri] || [], r = D3G.rows[ri];
  return (keys[0] === k ? 2 : 0) + (keys.length === 1 ? 3 : keys.length === 2 ? 1 : 0) + (/\b(benchmark|classic|leading|finest|best|famous|iconic|reference|heartland|spiritual home)\b/i.test(r[11] + ' ' + r[10]) ? 3 : 0) + (r[12] ? 1 : 0) + (/^(AOC|AVA|DOCG|DOC|DO|DOCa|GI|PDO|WO)\b/.test(r[6]) ? 0.5 : 0); }
function d3RowOf(w, guess) { var r = guess ? w.gRegion : w.aRegion, c = guess ? w.gCountry : w.aCountry; if (!String(r || '').trim() || !window.d3Hits) return -1;
  var hits = d3Hits(r); if (!hits.length) return -1; var ck = answerKey(c || ''); if (!ck) return hits[0];
  var m = hits.filter(function (i) { return answerKey(D3G.countries[D3G.rows[i][0]]) === ck; }); return m.length ? m[0] : -1; }
// the grids' climate notes, read as cool / moderate / warm (the first telling word wins)
function climateClass(txt) {
  var t = String(txt || '').toLowerCase().split(';')[0], best = null, at = 1e9;
  [['Cool', /\b(cool|cold|alpine|high altitude)/], ['Warm', /\b(hot|warm|mediterranean|arid|semi-arid)/], ['Moderate', /\b(moderate|temperate|maritime|continental|transitional|oceanic)/]].forEach(function (c) { var m = t.match(c[1]); if (m && m.index < at) { at = m.index; best = c[0]; } });
  return best;
}
// world vineyard area by grape, 2010 (ha): WSET "Wine production: a global overview" (Sally Easton MW), from OIV and Anderson (2013). Grapes outside this top 20 follow, by how many D3 appellations name them.
var WORLD_HA = { 'cabernet sauvignon': 290091, merlot: 267169, airen: 252364, tempranillo: 232561, chardonnay: 198793, syrah: 185568, grenache: 184735, 'sauvignon blanc': 110138, trebbiano: 109772,
  'pinot noir': 86662, carignan: 80178, bobal: 80120, sangiovese: 77709, mourvedre: 69850, grasevina: 61200, rkatsiteli: 58641, 'cabernet franc': 53599, riesling: 50060, 'pinot gris': 43563, macabeo: 41046 };
var G_REDN = ['Cabernet Sauvignon', 'Merlot', 'Cabernet Franc', 'Malbec', 'Petit Verdot', 'Carmenère', 'Pinot Noir', 'Gamay', 'Syrah', 'Grenache', 'Mourvèdre', 'Carignan', 'Cinsault', 'Tempranillo',
  'Mencía', 'Graciano', 'Sangiovese', 'Nebbiolo', 'Barbera', 'Dolcetto', 'Montepulciano', 'Aglianico', "Nero d'Avola", 'Primitivo', 'Negroamaro', 'Corvina', 'Nerello Mascalese', 'Sagrantino', 'Lambrusco',
  'Touriga Nacional', 'Touriga Franca', 'Baga', 'Pinotage', 'Tannat', 'Blaufränkisch', 'Zweigelt', 'Xinomavro', 'Agiorgitiko', 'Meunier', 'Petite Sirah', 'Saperavi', 'Bobal', 'Rondinella', 'Molinara',
  'Teroldego', 'Lagrein', 'Schiava', 'Frappato', 'Nerello Cappuccio', 'Mandilaria', 'Castelão', 'Trincadeira', 'Alicante Bouschet', 'Bonarda', 'País', 'Marselan', 'Tinta Barroca', 'Tinto Cão', 'Jaen', 'Vranec', 'Kadarka', 'Kékfrankos', 'Poulsard', 'Trousseau', 'Négrette', 'Fer Servadou', 'Duras', 'Mavrodaphne', 'Limnio'];
var G_RED = null;
function isRedGrape(k) { if (!G_RED) { G_RED = {}; G_REDN.forEach(function (n) { G_RED[gKeyOf(n)] = 1; }); } return !!G_RED[k]; }
// everything the Grapes card and its PDF page show, worked out once
function grapesData(W) {
  var G = d3Grapes(); if (!window.D3G || !Object.keys(G.by).length) return null;
  var tasted = {};                                                    // grape -> the wines that had it (actual grape)
  W.forEach(function (w) { wGrapeKeys(w.aGrape).forEach(function (k) { (tasted[k] = tasted[k] || []).push(w); }); });
  var rank = function (a, b) { return b.n - a.n || (WORLD_HA[b.key] || 0) - (WORLD_HA[a.key] || 0) || a.key.localeCompare(b.key); };   // v3.22: D3 importance (appellations naming the grape)
  var all = Object.keys(G.by).map(function (k) { var o = G.by[k]; return { key: k, name: gName(k), n: o.n, ha: WORLD_HA[k] || 0, red: isRedGrape(k), wines: (tasted[k] || []).length, o: o }; }).sort(rank);
  var reds = all.filter(function (x) { return x.red; }).slice(0, 20), whites = all.filter(function (x) { return !x.red; }).slice(0, 20), top = reds.concat(whites);
  var mine = Object.keys(tasted).filter(function (k) { return G.by[k]; }).sort(function (a, b) { return tasted[b].length - tasted[a].length || G.by[b].n - G.by[a].n; }).slice(0, 6);
  var homes = mine.map(function (k) {
    var ws = tasted[k], seenR = {}, at = [];
    ws.forEach(function (w) { var ri = d3RowOf(w), lab = ri >= 0 ? D3G.rows[ri][4] : String(w.aRegion || '').split(',')[0].trim(); if (lab && !seenR[lab]) { seenR[lab] = 1; at.push(lab); } });
    var pick = [], pc = {};                                           // its strongest homes not yet tasted, one per country
    G.by[k].lead.slice().sort(function (a, b) { return homeScore(b, k) - homeScore(a, k) || a - b; }).forEach(function (ri) { var r = D3G.rows[ri], c = D3G.countries[r[0]]; if (pick.length >= 3 || seenR[r[4]] || pc[c]) return; pc[c] = 1; pick.push(r[4] + ' (' + c + ')'); });
    return { key: k, name: gName(k), red: isRedGrape(k), wines: ws.length, at: at, pick: pick };
  });
  var next = all.filter(function (x) { return !x.wines; }).slice(0, 5).map(function (x) {
    var o = x.o, ri = (o.lead.length ? o.lead : o.any).slice().sort(function (a, b) { return homeScore(b, o.key) - homeScore(a, o.key) || a - b; })[0], r = D3G.rows[ri];
    return { name: x.name, red: x.red, n: x.n, ha: x.ha, place: r[4] + ', ' + D3G.countries[r[0]], prod: String(r[12] || '').split(/\s*,\s*/).filter(function (p) { return p && !/^(various|many|several|—)/i.test(p); })[0] || '' };
  });
  return { reds: reds, whites: whites, got: top.filter(function (x) { return x.wines; }).length, total: top.length, homes: homes, next: next };
}
function dGrape(n) { var g = window.atGrape && atGrape(n); return g ? guideBtn({ t: 'grape', k: g.k }, esc(n)) : esc(n); }   // v4.41 grape names open their guide profile
function grapesCard(W) {
  var D = grapesData(W); if (!D) return '';
  var TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var li = function (x) { return '<li class="' + (x.wines ? 'on' : '') + '" title="' + esc(x.name + ': named in ' + x.n + ' D3 appellation' + (x.n === 1 ? '' : 's')) + '"><span class="tk">' + (x.wines ? TICK : '') + '</span><span class="nm">' + dGrape(x.name) + '</span><b>' + (x.wines ? x.wines + '<i> tasted</i>' : '–') + '</b></li>'; };
  var col = function (cls, label, list) { return '<div class="db-gcol ' + cls + '"><h5><i></i>' + label + '</h5><ol class="db-gl">' + list.map(li).join('') + '</ol></div>'; };
  var homes = D.homes.map(function (h) { return '<div class="db-gh ' + (h.red ? 'r' : 'w') + '"><p class="db-ghn"><b>' + dGrape(h.name) + '</b><span>' + h.wines + ' wine' + (h.wines === 1 ? '' : 's') + '</span></p>' +
    '<p><span class="k">Tasted from</span>' + esc(h.at.join(', ') || '–') + '</p>' + (h.pick.length ? '<p><span class="k">Classic homes to try</span>' + esc(h.pick.join(', ')) + '</p>' : '') + '</div>'; }).join('');
  var next = D.next.map(function (x) { return '<li class="' + (x.red ? 'r' : 'w') + '"><p><b>' + dGrape(x.name) + '</b><span>' + 'in ' + x.n + ' D3 appellation' + (x.n === 1 ? '' : 's') + '</span></p><em>Try: ' + esc(x.place) + (x.prod ? ' · ' + esc(x.prod) : '') + '</em></li>'; }).join('');
  var body = '<p class="db-sub">Ranked by D3 importance: how many appellations in your D3 grids name each grape. A tick marks the ones you’ve tasted, with how many of your wines were made from each.</p>' +
    '<div class="db-gcols">' + col('r', 'Red grapes', D.reds) + col('w', 'White grapes', D.whites) + '</div>' +
    (homes ? '<h4 class="db-h4">Where you’ve tasted them</h4><div class="db-ghs">' + homes + '</div>' : '') +
    (next ? '<h4 class="db-h4">Grapes to taste next</h4><ol class="db-gnx">' + next + '</ol>' : '') +
    '';
  return card('db-wide', 'Grapes', 'The D3 grapes you’ve tasted<span class="db-hn">' + D.got + ' of ' + D.total + '</span>', body);
}

/* ====================================================================== the Dashboard as a one-page infographic PDF (US Letter), drawn as vector shapes and text */
function dhex(hex, a) { var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.round(v * a + 255 * (1 - a)); }); return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
var DP = { sig: '#6D1A36', bar: '#5A1229', gold: '#9A7438', goldInk: '#7E5C26', ink: '#1F1A1D', ink2: '#4A4146', muted: '#716669', seg: '#EFE8DE', line: '#E7E0D6', card: '#FFFFFF', paper: '#F8F5EF',
  tint: '#F5EAED', ok: '#2F5A22', no: '#8A2430', lv: ['#EFE8DE', '#E7C9D3', '#C28A9C', '#86274A', '#3A0A1A'],
  fam: { fruit: '#C23B57', floral: '#B85CA0', green: '#5F9445', spice: '#C47324', oak: '#8A5530', yeast: '#C9A24F', age: '#5E4334', other: '#A9823A' } };
var CH = { lvLight: ['#F8F2EB', '#FBDAE2', '#F2B2C5', '#DC8EA5', '#AD8591'], red: '#C8264F', gold: '#E3A21A', plum: '#7B3FA0', band: '#D6F0C8', lv: ['#F2E6D8', '#F7B5C6', '#E5658B', '#B81E4B', '#5C0A24'],   // the brighter chart colors (match the app)
  fam: { fruitr: '#E3365F', fruitw: '#EDD21F', floral: '#C24FB5', green: '#3FA34D', spice: '#EE7D1E', oak: '#A0602E', yeast: '#E7B43A', earth: '#6E4B37', nut: '#9A9496' } };
function dashPdf() {
  var W = dashWines(), B = W.filter(isBlind);
  if (!W.length) return Promise.reject(new Error('No wines to put in the PDF.'));
  return Promise.all([loadLib('lib/jspdf.min.js'), pdfFonts()]).then(function (r) {
    var D = new jspdf.jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter', compress: true });
    r[1].forEach(function (f) { D.addFileToVFS(f.file, f.data); D.addFont(f.file, f.fam, f.st); });
    var PW = 612, PH = 792, M = 30, CW = PW - 2 * M;
    function T(t) { return pdfText(t).replace(/ /g, ' '); }
    function font(st, sz, col) { D.setFont(st === 'serif' ? 'Playfair' : 'Archivo', st === 'n' ? 'normal' : 'bold'); D.setFontSize(sz); D.setTextColor(col || DP.ink); }
    function txt(t, x, y, o) { D.text(T(t), x, y, o || {}); }
    function fit(t, w) { t = T(t); if (D.getTextWidth(t) <= w) return t; while (t.length > 1 && D.getTextWidth(t + '…') > w) t = t.slice(0, -1); return t + '…'; }
    function fill(c) { D.setFillColor(c); } function stroke(c, w) { D.setDrawColor(c); D.setLineWidth(w || .6); }
    function rect(x, y, w, h, c, r) { fill(c); if (r) D.roundedRect(x, y, w, h, r, r, 'F'); else D.rect(x, y, w, h, 'F'); }
    function panel(x, y, w, h, eb, title) {
      fill(DP.card); stroke(DP.line, .6); D.roundedRect(x, y, w, h, 7, 7, 'FD');
      font('b', 6.2, DP.muted); D.setCharSpace(.9); txt(eb.toUpperCase(), x + 11, y + 14); D.setCharSpace(0);
      if (title) { var tz = 10.5; font('serif', tz, DP.ink); while (tz > 8 && D.getTextWidth(T(title)) > w - 22) { tz -= 0.25; font('serif', tz, DP.ink); } txt(fit(title, w - 22), x + 11, y + 28); }   // titles never run past the box
      return { x: x + 11, y: y + (title ? 38 : 24), w: w - 22, b: y + h - 9 };
    }
    function bars(P, rows, labW, valW, rowH) {                          // rows: [label, fraction, value text, color]
      var tx = P.x + labW, tw = P.w - labW - valW, y = P.y;
      rows.forEach(function (rw) { font('n', 7.2, DP.ink2); txt(fit(rw[0], labW - 6), P.x, y + 6);
        rect(tx, y, tw, 7, DP.seg, 3.5); if (rw[1] > 0) rect(tx, y, Math.max(7, tw * Math.min(1, rw[1])), 7, rw[3] || CH.red, 3.5);
        font('b', 7, DP.ink); txt(rw[2], P.x + P.w, y + 6, { align: 'right' }); y += rowH; });
      return y;
    }
    function note(P, t, y, sz) { font('n', sz || 6.8, DP.ink2); var ls = D.splitTextToSize(T(t), P.w); ls.forEach(function (l) { txt(l, P.x, y); y += (sz || 6.8) * 1.35; }); return y; }

    // ---- header band
    rect(0, 0, PW, 62, DP.bar);
    font('serif', 21, '#FFFFFF'); txt('How your palate is tracking', M, 33);
    var range = shortDate(W[0].ymd) + ' – ' + shortDate(W[W.length - 1].ymd) + ', ' + W[W.length - 1].ymd.slice(0, 4);
    var view = { all: 'All wines', blind: 'Blind only', recent: 'Last 30 days' }[DASH.scope] + (DASH.style !== 'all' ? ' · ' + DASH.style : '');
    font('n', 8, '#EAD7DD'); txt('Tasting Notes dashboard  ·  ' + range + '  ·  ' + W.length + ' wines  ·  ' + view, M, 49);
    font('n', 7.2, '#EAD7DD'); txt('Printed ' + new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), PW - M, 49, { align: 'right' });
    rect(0, 62, PW, 2.2, DP.gold);
    rect(0, 64.2, PW, PH - 64.2, DP.paper);

    // ---- headline numbers
    var pts = 0, of = 0; B.forEach(function (w) { wPts(w).forEach(function (p) { if (p !== null) { pts += p; of++; } }); });
    var cnt = {}; W.forEach(function (w) { var c = countryName(w.aCountry); if (c) cnt[c] = (cnt[c] || 0) + 1; }); var cs = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
    var pr = W.map(priceOf).filter(function (p) { return p !== null; }), md = median(pr);
    var K = [['Wines tasted', String(W.length), B.length + ' blind · ' + (W.length - B.length) + ' tasted open', DP.ink],
      ['Blind score', of ? pct(pts, of) + '%' : '–', of ? half(pts) + ' of ' + of + ' points · ' + (pts / B.length).toFixed(1) + ' per wine' : 'No blind wines yet', DP.sig],
      ['Most tasted country', cs[0] || '–', cs[0] ? cnt[cs[0]] + ' of ' + W.length + ' wines' : '', DP.ink],
      ['Median bottle', md !== null ? money(Math.round(md)) : '–', pr.length ? money(Math.min.apply(null, pr)) + ' to ' + money(Math.max.apply(null, pr)) + ' · ' + pr.length + ' priced' : '', DP.ink]];
    var kw = (CW - 3 * 8) / 4, ky = 76;
    K.forEach(function (k, i) { var x = M + i * (kw + 8); fill(DP.card); stroke(DP.line, .6); D.roundedRect(x, ky, kw, 54, 7, 7, 'FD');
      font('b', 6.2, DP.muted); D.setCharSpace(.9); txt(k[0].toUpperCase(), x + 11, ky + 14); D.setCharSpace(0);
      var fx = x + 11; if (i === 2 && cs[0] && flagPdf(D, cs[0], fx, ky + 21, 15)) fx += 30;     // the most tasted country's flag
      font('b', k[1].length > 9 ? 15 : 21, k[3]); txt(fit(k[1], x + kw - 11 - fx), fx, ky + 36); font('n', 6.6, DP.ink2); txt(fit(k[2], kw - 22), x + 11, ky + 47); });

    // ---- blind accuracy | score per session
    var y2 = 140, h2 = 108, half2 = (CW - 8) / 2;
    var P = panel(M, y2, half2, h2, 'Blind accuracy', 'Where your points come from');
    var names = ['Grape', 'Country', 'Region', 'Vintage'], s = [0, 0, 0, 0], n = [0, 0, 0, 0];
    B.forEach(function (w) { wPts(w).forEach(function (p, i) { if (p !== null) { s[i] += p; n[i]++; } }); });
    if (B.length) {
      var order = [0, 1, 2, 3].sort(function (a, b) { return (n[b] ? s[b] / n[b] : 0) - (n[a] ? s[a] / n[a] : 0); });
      var ya = bars(P, order.map(function (i) { return [names[i], n[i] ? s[i] / n[i] : 0, half(s[i]) + ' / ' + n[i] + ' · ' + pct(s[i], n[i]) + '%', i === order[3] ? CH.gold : CH.red]; }), 46, 62, 13);
      var lo = order[3]; if (n[lo] >= 5) note(P, names[lo] + ' is the soft spot: ' + half(s[lo]) + ' of ' + n[lo] + ' points.', ya + 6);
    } else note(P, 'No blind wines in this view.', P.y + 8);
    P = panel(M + half2 + 8, y2, half2, h2, 'Blind score per session', 'Points per wine, out of 4');
    var by = {}; B.forEach(function (w) { var p = wPts(w).reduce(function (a, b) { return a + (b || 0); }, 0); (by[w.ymd] = by[w.ymd] || { n: 0, p: 0 }); by[w.ymd].n++; by[w.ymd].p += p; });
    var ds = Object.keys(by).sort().slice(-12);
    if (ds.length >= 2) {
      var vals = ds.map(function (d) { return by[d].p / by[d].n; }), top = Math.max(2, Math.ceil(Math.max.apply(null, vals)));
      var gx0 = P.x + 12, gx1 = P.x + P.w - 4, gy0 = P.y + 2, gy1 = P.b - 18, X = function (i) { return gx0 + 8 + (gx1 - gx0 - 16) * i / (ds.length - 1); }, Y = function (v) { return gy1 - (gy1 - gy0) * v / top; };
      for (var t = 0; t <= top; t++) { stroke(DP.line, .5); D.line(gx0, Y(t), gx1, Y(t)); font('n', 6, DP.muted); txt(String(t), gx0 - 4, Y(t) + 2, { align: 'right' }); }
      var all = B.reduce(function (a, w) { return a + wPts(w).reduce(function (q, b) { return q + (b || 0); }, 0); }, 0) / B.length;
      stroke(CH.gold, .9); D.setLineDashPattern([2, 2], 0); D.line(gx0, Y(all), gx1, Y(all)); D.setLineDashPattern([], 0); font('n', 6, DP.goldInk); txt('average ' + all.toFixed(2), gx1, Y(all) - 3, { align: 'right' });
      stroke(CH.red, 1.8); for (var i = 1; i < ds.length; i++) D.line(X(i - 1), Y(vals[i - 1]), X(i), Y(vals[i]));
      var every = Math.max(1, Math.ceil(ds.length / 6));
      ds.forEach(function (d, i) { fill(CH.red); D.circle(X(i), Y(vals[i]), 2.4, 'F'); if (i % every === 0 || i === ds.length - 1) { font('n', 6, DP.ink2); txt(shortDate(d), X(i), gy1 + 9, { align: 'center' }); font('n', 5.4, DP.muted); txt(by[d].n + (by[d].n === 1 ? ' wine' : ' wines'), X(i), gy1 + 16, { align: 'center' }); } });
    } else note(P, 'The line appears after a second blind session.', P.y + 8);

    // ---- SAT habits | go-to descriptors | value finds
    var y3 = y2 + h2 + 8, h3 = 140, w3a = CW * 0.6, w3b = CW - w3a - 8;
    P = panel(M, y3, w3a, h3, 'SAT habits', 'Your calls (top) against the wines’ typical structure (bottom)');
    var HD = habitsData(W), sy = P.y;
    HD.forEach(function (o) {
      var bx = P.x + 40, bw = P.w - 40 - 74;
      font('n', 7.2, DP.ink2); txt(o.name, P.x, sy + 6);
      var draw = function (a, tot, y, h, light) { var cx = bx; a.forEach(function (v, i) { if (v <= 0.001) return; var ww = bw * v / tot; rect(cx, y, Math.max(.5, ww - .8), h, light ? CH.lvLight[i] : CH.lv[i]); cx += ww; }); };
      draw(o.you, o.tot, sy, o.typ ? 5.4 : 8, false); if (o.typ) draw(o.typ, o.n, sy + 6.4, 4.2, true);
      font('b', 6.4, DP.ink); txt(pct(o.you[o.ym], o.tot) + '% ' + habLevelName(o.c, o.ym), P.x + P.w, sy + 4.6, { align: 'right' });
      if (o.typ) { font('n', 5.6, DP.muted); txt('typ. ' + pct(o.typ[o.tm], o.n) + '% ' + habLevelName(o.c, o.tm), P.x + P.w, sy + 10.4, { align: 'right' }); }
      sy += 14; });
    var lx = P.x; ['Low', 'M−', 'Medium', 'M+', 'High'].forEach(function (l, i) { rect(lx, sy + 1, 6, 6, CH.lv[i], 1); font('n', 5.8, DP.ink2); txt(l, lx + 8, sy + 6); lx += D.getTextWidth(T(l)) + 16; });
    var hn = habitsNote(HD, true); if (hn) note(P, hn, sy + 15, 6.0);
    P = panel(M + w3a + 8, y3, w3b, h3, 'Go-to descriptors', 'Words you reach for');
    var wc = {}, home = {}; W.forEach(function (w) { var seen = {}; String(w.aromas || '').split(/\s*,\s*/).forEach(function (t) { var k = t.trim().replace(/[.;:]+$/, '').toLowerCase(); if (!k || seen[k] || !WORDHOME[k] || WORDHOME[k].c === 'Fruit character') return; seen[k] = 1; wc[k] = (wc[k] || 0) + 1; home[k] = famKey(k); }); });
    var tw = Object.keys(wc).sort(function (a, b) { return wc[b] - wc[a]; }).slice(0, 7), wmx = tw.length ? wc[tw[0]] : 1;
    bars(P, tw.map(function (k) { return [wordLabel(k).toLowerCase(), wc[k] / wmx, String(wc[k]), CH.fam[home[k]] || CH.fam.nut]; }), 52, 14, 10.6);

    // ---- grape mix-ups | accuracy by grape
    var y5 = y3 + h3 + 8, h5 = 132, w5a = CW * 0.58, w5b = CW - w5a - 8;
    P = panel(M, y5, w5a, h5, 'Grape mix-ups', 'Your most common mix-ups');
    var R = mixData(B), pairs = {}, lab = {};
    R.forEach(function (rr) { lab[rr.a.key] = rr.a; lab[rr.g.key] = rr.g; if (rr.a.key === rr.g.key) return; var k = [rr.a.key, rr.g.key].sort().join('|'), Q = pairs[k] = pairs[k] || { x: [rr.a.key, rr.g.key].sort(), n: 0, dir: {}, rows: [] }; Q.n++; Q.dir[rr.a.key] = (Q.dir[rr.a.key] || 0) + 1; Q.rows.push(rr); });
    var pl = Object.keys(pairs).map(function (k) { return pairs[k]; }).sort(function (a, b) { return b.n - a.n || b.rows[b.rows.length - 1].w.ymd.localeCompare(a.rows[a.rows.length - 1].w.ymd); }).slice(0, 3);
    var my = P.y; if (!pl.length) note(P, 'Mix-ups appear once you’ve guessed a grape blind and filled in the answer.', my + 6);
    function dir(was, said, nn, yy) { font('b', 7, DP.ink); var ww = D.getTextWidth(T(was)) + 10; rect(P.x + 14, yy - 6.5, ww, 9.5, DP.seg, 4.5); txt(was, P.x + 19, yy); var ax = P.x + 14 + ww + 4; stroke(DP.muted, .7); D.line(ax, yy - 2, ax + 10, yy - 2); D.line(ax + 7, yy - 4.5, ax + 10, yy - 2); D.line(ax + 7, yy + .5, ax + 10, yy - 2);
      font('n', 7, DP.ink2); txt('you said ' + said, ax + 14, yy); var dx = ax + 18 + D.getTextWidth(T('you said ' + said)); for (var i = 0; i < Math.min(nn, 8); i++) { fill(CH.red); D.circle(dx + i * 6, yy - 2.2, 2, 'F'); } font('b', 7, DP.ink); txt(nn + '×', dx + Math.min(nn, 8) * 6 + 2, yy); }
    pl.forEach(function (Q, ix) { var A = Q.x[0], Bk = Q.x[1], ab = Q.dir[A] || 0, ba = Q.dir[Bk] || 0; if (ba > ab) { var t2 = A; A = Bk; Bk = t2; t2 = ab; ab = ba; ba = t2; }
      fill(DP.tint); D.circle(P.x + 5, my + 3, 5, 'F'); font('b', 6.4, DP.sig); txt(String(ix + 1), P.x + 5, my + 5.2, { align: 'center' });
      font('b', 8, DP.ink); txt(lab[A].label + ' and ' + lab[Bk].label, P.x + 14, my + 6);
      var enc = R.filter(function (rr) { return rr.a.key === A || rr.a.key === Bk; }).slice(-4), right = enc.filter(function (rr) { return rr.p >= 1; }).length;
      font('n', 6.2, DP.muted); txt(right + ' of your last ' + enc.length + ' right', P.x + P.w, my + 6, { align: 'right' });
      my += 14; dir(lab[A].label, lab[Bk].label, ab, my); my += 10.5;
      if (ba) { dir(lab[Bk].label, lab[A].label, ba, my); my += 10.5; } else { font('n', 6, DP.muted); txt('Never the other way round', P.x + 14, my); my += 9; }
      my += 3; });
    P = panel(M + w5a + 8, y5, w5b, h5, 'Accuracy by grape', 'Worst first, after 3 blind tastings');
    var bg = {}; R.forEach(function (rr) { var o = bg[rr.a.key] = bg[rr.a.key] || { k: rr.a.key, n: 0, p: 0 }; o.n++; o.p += Math.min(1, rr.p); });
    var rk = Object.keys(bg).map(function (k) { return bg[k]; }).filter(function (o) { return o.n >= 3; }).sort(function (a, b) { return a.p / a.n - b.p / b.n || b.n - a.n; }).slice(0, 5);
    var ay = rk.length ? bars(P, rk.map(function (o) { return [lab[o.k].label, o.p / o.n, half(o.p) + ' of ' + o.n + ' · ' + pct(o.p, o.n) + '%', o.p / o.n < .5 ? CH.gold : CH.red]; }), 58, 58, 12) : note(P, 'Each grape joins this chart after three blind tastings.', P.y + 6);
    var fewN = Object.keys(bg).filter(function (k) { return bg[k].n < 3; }).length; if (fewN) note(P, fewN + ' more grape' + (fewN === 1 ? '' : 's') + ' with fewer than three blind tastings.', ay + 6, 6.2);

    // ---- grapes to taste next (v3.51: Structure calibration left the Dashboard; SAT habits covers it)
    var y7 = y5 + h5 + 8, h7 = 104;
    var GD1 = window.grapesData ? grapesData(W) : null;
    P = panel(M, y7, CW, h7, 'Grapes to taste next', 'Top D3 grapes not yet logged');
    if (GD1 && GD1.next.length) { var yn = P.y + 1; GD1.next.slice(0, 4).forEach(function (x, i) { fill(x.red ? CH.red : '#EDD21F'); D.circle(P.x + 4.5, yn - 2.4, 4.5, 'F'); font('b', 6, x.red ? '#FFFFFF' : DP.ink); txt(String(i + 1), P.x + 4.5, yn - .4, { align: 'center' });
        font('b', 7.4, DP.ink); txt(x.name, P.x + 13, yn); font('n', 6, DP.muted); txt('in ' + x.n + ' D3 appellation' + (x.n === 1 ? '' : 's'), P.x + P.w, yn, { align: 'right' });
        font('n', 6.3, DP.ink2); txt(fit('Try: ' + x.place + (x.prod ? ' · ' + x.prod : ''), P.w - 13), P.x + 13, yn + 8); yn += 16.5; }); }
    else note(P, 'Every top D3 grape is in your Notebook.', P.y + 8);
    // ---- D3 coverage
    var y4 = y7 + h7 + 8, h4 = 90;
    var cov = {}; W.forEach(function (w) { var k = answerKey(String(w.aCountry || '')), hit = D3_COUNTRIES.filter(function (d) { return answerKey(d) === k; })[0]; if (hit) cov[hit] = (cov[hit] || 0) + 1; });
    var got = Object.keys(cov).length, cmx = Math.max.apply(null, [1].concat(Object.keys(cov).map(function (k) { return cov[k]; })));
    P = panel(M, y4, CW, h4, 'Diploma coverage', 'D3 countries and styles you’ve tasted');
    var ACp = window.d3Coverage ? d3Coverage(W) : { total: 0 };
    font('b', 7.4, DP.ink2); txt(got + ' of 16 countries' + (ACp.total ? '  ·  ' + ACp.n + ' of ' + ACp.total + ' appellations' : ''), P.x + P.w, P.y - 10, { align: 'right' });
    var tw8 = (P.w - 7 * 4) / 8, CL = ['#FFFFFF', '#FDE2EA', '#F7A6BD', '#DB4772', '#A8143F'];
    D3_COUNTRIES.slice().sort(function (a, b) { return (cov[b] || 0) - (cov[a] || 0); }).forEach(function (c, i) { var x = P.x + (i % 8) * (tw8 + 4), yy = P.y - 4 + Math.floor(i / 8) * 19, v = cov[c] || 0, lvl = v ? Math.min(4, Math.ceil(v / cmx * 4)) : 0;
      if (lvl) rect(x, yy, tw8, 16, CL[lvl], 3); else { stroke('#DDD3C5', .6); D.setLineDashPattern([1.5, 1.5], 0); D.roundedRect(x, yy, tw8, 16, 3, 3, 'S'); D.setLineDashPattern([], 0); }
      var tc = lvl >= 4 ? '#FFFFFF' : lvl ? DP.ink : DP.muted; var nx = x + 3.5; if (flagPdf(D, c, nx, yy + 5, 6)) nx += 11.5; font('n', 6.1, tc); txt(fit(c, x + tw8 - 10.5 - nx), nx, yy + 10.5); font('b', 7.4, tc); txt(String(v), x + tw8 - 4, yy + 10.8, { align: 'right' }); });
    var st = {}; W.forEach(function (w) { var k = wStyle(w); st[k] = (st[k] || 0) + 1; });
    var SO = [['Red', 'Still red', '#B81E4B', '#FFFFFF'], ['White', 'Still white', '#ECBB36', DP.ink], ['Rosé', 'Rosé', '#F590AA', DP.ink], ['Sparkling', 'Sparkling', '#8A47C4', '#FFFFFF'], ['Fortified', 'Fortified', '#94501F', '#FFFFFF'], ['Sweet', 'Sweet', '#F2C14E', DP.ink]];
    var sx = P.x, syy = P.y + 36; SO.forEach(function (o) { var v = st[o[0]]; if (!v) return; var ww = P.w * v / W.length; rect(sx, syy, Math.max(1, ww - 1.5), 11, o[2]); font('n', 6.2, o[3]); if (ww > 30) txt(fit(o[1] + ' ' + v, ww - 8), sx + 4, syy + 7.8); sx += ww; });

    // ---- footer, page 1
    font('n', 6.2, DP.muted); txt('Tasting Notes ' + VERSION_LABEL + '  ·  critic scores and prices come from web searches and are approximate', M, PH - 12); txt('Page 1 of 2', PW - M, PH - 12, { align: 'right' });

    // ====================================================== page 2 (v3.21): D3 appellations, grapes, and the deduction checks
    D.addPage('letter', 'portrait');
    rect(0, 0, PW, 44, DP.bar); font('serif', 16, '#FFFFFF'); txt('Appellations, grapes, quality and price', M, 27);
    font('n', 7.2, '#EAD7DD'); txt('From your D3 grids (901 appellations)  ·  ' + range + '  ·  ' + view, PW - M, 27, { align: 'right' });
    rect(0, 44, PW, 2, DP.gold); rect(0, 46, PW, PH - 46, DP.paper);
    var REDC = CH.red, WHC = '#EDD21F', yy2 = 56;
    // appellations by region, two columns
    var AC2 = window.d3Coverage ? d3Coverage(W) : { total: 0, byR: {} };
    var regs = Object.keys(AC2.byR || {}).sort(function (a, b) { return AC2.byR[b] - AC2.byR[a] || AC2.byR[b] / AC2.totR[b] - AC2.byR[a] / AC2.totR[a] || a.localeCompare(b); });
    var shownR = regs.slice(0, 6), perC = Math.max(1, Math.ceil(shownR.length / 2)), hA = 44 + perC * 19 + (regs.length > shownR.length ? 14 : 0);
    P = panel(M, yy2, CW, hA, 'Appellations by region', 'The appellations you’ve tasted, out of each region’s total in the grids');
    font('b', 7.4, DP.ink2); txt((AC2.n || 0) + ' of ' + (AC2.total || 0) + ' appellations', P.x + P.w, P.y - 10, { align: 'right' });
    var colW = (P.w - 18) / 2;
    if (!shownR.length) note(P, 'Appellations appear once a wine’s actual region is filled in.', P.y + 8);
    shownR.forEach(function (rk, i) { var c = i < perC ? 0 : 1, x = P.x + c * (colW + 18), y = P.y + 4 + (i % perC) * 19, pr2 = rk.split('|'), nn = AC2.byR[rk], tt = AC2.totR[rk];
      var nx = x; if (flagPdf(D, pr2[0], nx, y - 5, 6)) nx += 11.5; font('b', 7.4, DP.ink); txt(fit(pr2[1], colW * 0.42 - (nx - x)), nx, y + 1);
      var bx = x + colW * 0.44, bw = colW * 0.38; rect(bx, y - 4, bw, 6, DP.seg, 3); rect(bx, y - 4, Math.max(5, bw * nn / tt), 6, CH.plum, 3);
      font('b', 7, DP.ink); txt(nn + ' of ' + tt, x + colW, y + 1, { align: 'right' });
      font('n', 5.9, DP.muted); txt(fit(AC2.names[rk].join(', '), colW), x, y + 9.5); });
    if (regs.length > shownR.length) { font('n', 6.2, DP.muted); txt('and ' + (regs.length - shownR.length) + ' more region' + (regs.length - shownR.length === 1 ? '' : 's') + ' in the app', P.x, P.b - 2); }
    yy2 += hA + 8;
    // grapes: red and white columns, ranked by world vineyard area
    var GD = window.grapesData ? grapesData(W) : null;
    if (GD) {
      var GDr = GD.reds.slice(0, 15), GDw = GD.whites.slice(0, 15), nR = Math.max(GDr.length, GDw.length), hB = 46 + nR * 8.6 + 8;
      P = panel(M, yy2, CW, hB, 'Grapes', 'The top 15 red and white D3 grapes, ranked by D3 importance');
      font('b', 7.4, DP.ink2); txt(GDr.concat(GDw).filter(function (g) { return g.wines; }).length + ' of ' + (GDr.length + GDw.length) + ' tasted', P.x + P.w, P.y - 10, { align: 'right' });
      [[GDr, 'RED GRAPES', REDC], [GDw, 'WHITE GRAPES', WHC]].forEach(function (cc, ci) { var x = P.x + ci * (colW + 18), y = P.y + 2;
        fill(cc[2]); D.circle(x + 3, y - 2.4, 3, 'F'); font('b', 6.4, DP.ink2); D.setCharSpace(.8); txt(cc[1], x + 10, y); D.setCharSpace(0); y += 11;
        cc[0].forEach(function (g) { rect(x, y - 7, 2.2, 9, cc[2]);
          if (g.wines) { fill(CH.ok || '#2E9B47'); D.circle(x + 9, y - 2.5, 3.4, 'F'); stroke('#FFFFFF', 1); D.line(x + 7.3, y - 2.6, x + 8.6, y - 1.2); D.line(x + 8.6, y - 1.2, x + 10.9, y - 4.1); }
          else { stroke(DP.line, .7); D.circle(x + 9, y - 2.5, 3.4, 'S'); }
          font(g.wines ? 'b' : 'n', 7.2, g.wines ? DP.ink : DP.muted); txt(fit(g.name, colW * 0.6), x + 17, y);
          font('n', 6.2, DP.muted); txt(g.n + ' appellation' + (g.n === 1 ? '' : 's'), x + colW * 0.74, y, { align: 'right' });
          font(g.wines ? 'b' : 'n', 7, g.wines ? DP.ink : DP.muted); txt(g.wines ? g.wines + ' tasted' : '–', x + colW, y, { align: 'right' });
          stroke(DP.line, .4); D.line(x + 17, y + 2.6, x + colW, y + 2.6); y += 8.6; }); });
      yy2 += hB + 8;
      // where you've tasted them: two columns
      var hw2 = (CW - 22 - 18) / 2, wl2 = function (h) { font('n', 6.4); return 9 + (D.splitTextToSize(T('Tasted from: ' + (h.at.join(', ') || '–')), hw2 - 8).length + (h.pick.length ? D.splitTextToSize(T('Classic homes to try: ' + h.pick.join(', ')), hw2 - 8).length : 0)) * 7.8 + 5; };
      var H4 = GD.homes.slice(0, 2), colH = [0, 0]; H4.forEach(function (h, i) { colH[i % 2] += wl2(h); });
      var hC2 = 40 + Math.max(colH[0], colH[1]);
      P = panel(M, yy2, CW, hC2, 'Where you’ve tasted them', 'And the classic homes you haven’t');
      var yc2 = [P.y + 2, P.y + 2]; H4.forEach(function (h, i) { var c = i % 2, x = P.x + c * (hw2 + 18), y = yc2[c], hh = wl2(h);
        rect(x, y - 6.5, 2.2, hh - 6, h.red ? REDC : WHC); font('b', 7.6, DP.ink); txt(h.name, x + 7, y); font('n', 6.2, DP.muted); txt(h.wines + ' wine' + (h.wines === 1 ? '' : 's'), x + hw2, y, { align: 'right' }); y += 9;
        font('n', 6.4, DP.ink2); D.splitTextToSize(T('Tasted from: ' + (h.at.join(', ') || '–')), hw2 - 8).forEach(function (l) { txt(l, x + 7, y); y += 7.8; });
        if (h.pick.length) { font('n', 6.4, DP.sig); D.splitTextToSize(T('Classic homes to try: ' + h.pick.join(', ')), hw2 - 8).forEach(function (l) { txt(l, x + 7, y); y += 7.8; }); }
        yc2[c] += hh; });
      yy2 += hC2 + 8;
    }

    // the deduction checks: guesses that fit | accuracy by climate
    // ---- the very end: quality and price (v3.39)
    var restH = PH - 26 - yy2, hQ = Math.max(118, Math.round((restH - 8) * 0.52)), y6 = yy2, h6 = hQ, w6a = CW * 0.5, w6b = CW - w6a - 8;
    P = panel(M, y6, w6a, h6, 'Quality calibration', 'Your quality call against the critics');
    var cp = W.map(function (w) { return { w: w, c: criticScore(w), q: QLEVELS.indexOf(w.quality) }; }).filter(function (o) { return o.c !== null && o.q >= 0; });
    if (cp.length >= 3) {
      var lv = QLEVELS.filter(function (q, i) { return cp.some(function (o) { return o.q === i; }); }).reverse();
      var clo = Math.max(80, Math.floor(Math.min.apply(null, cp.map(function (o) { return o.c; }))) - 1), chi = Math.min(100, Math.ceil(Math.max.apply(null, cp.map(function (o) { return o.c; }))) + 1);
      var cx0 = P.x + 50, cx1 = P.x + P.w - 4, rh = Math.min(22, (P.b - P.y - 30) / Math.max(1, lv.length)), cy0 = P.y + 6, CX = function (v) { return cx0 + (cx1 - cx0) * (v - clo) / (chi - clo); }, CY = function (q) { return cy0 + rh * lv.indexOf(QLEVELS[q]); };
      lv.forEach(function (l, i) { var bd = CRIT_BAND[QLEVELS.indexOf(l)], yy = cy0 + rh * i; if (!bd) return; var bx0 = CX(Math.max(clo, bd[0])), bx1 = CX(Math.min(chi, bd[1])); if (bx1 > bx0) rect(bx0, yy - rh * 0.42, bx1 - bx0, rh * 0.84, CH.band, 2.5); });
      lv.forEach(function (l, i) { var yy = cy0 + rh * i; stroke(DP.line, .5); D.line(cx0, yy, cx1, yy); font('n', 6.6, DP.ink2); txt(l, cx0 - 6, yy + 2.3, { align: 'right' }); });
      var mn = {}, seen = {}; cp.forEach(function (o) { var k = Math.round(CX(o.c) / 4) + '|' + o.q, nn = seen[k] = (seen[k] || 0) + 1, off = [0, -3, 3, -6, 6][(nn - 1) % 5]; fill(dhex(CH.red, .85)); D.circle(CX(o.c), CY(o.q) + off, 2.8, 'F'); (mn[o.q] = mn[o.q] || []).push(o.c); });
      Object.keys(mn).forEach(function (q) { var m = mn[q].reduce(function (a, b) { return a + b; }, 0) / mn[q].length; stroke(CH.gold, 2); D.line(CX(m), CY(+q) - 6, CX(m), CY(+q) + 6); });
      var ay2 = cy0 + rh * (lv.length - 1) + 12, stp = chi - clo > 12 ? 4 : 2; stroke(DP.line, .5); D.line(cx0, ay2 - 5, cx1, ay2 - 5);
      for (var sc = Math.ceil(clo / stp) * stp; sc <= chi; sc += stp) { font('n', 6, DP.muted); txt(String(sc), CX(sc), ay2 + 2, { align: 'center' }); }
      font('n', 6, DP.muted); txt('critics’ score  ·  green = their range for the level  ·  gold = level average', (cx0 + cx1) / 2, ay2 + 10, { align: 'center' });
      var ms = lv.slice().reverse().filter(function (l) { return mn[QLEVELS.indexOf(l)]; }).map(function (l) { var a = mn[QLEVELS.indexOf(l)]; return l + ' ' + (a.reduce(function (x, y) { return x + y; }, 0) / a.length).toFixed(1); });
      var ci = cp.reduce(function (t, o) { var d = o.q - critLevel(o.c); if (!d) t[0]++; else if (d > 0) t[1]++; else t[2]++; return t; }, [0, 0, 0]);
      note(P, 'Averages: ' + ms.join(', ') + '. Against critics\u2019 points (85\u201389 Good, 90\u201394 Very Good, 95+ Outstanding) you agreed on ' + ci[0] + ' of ' + cp.length + ', rated higher on ' + ci[1] + ', lower on ' + ci[2] + '.', ay2 + 20, 6.2);
    } else note(P, 'Fills in once three wines have both your quality call and a critic’s score.', P.y + 8);
    P = panel(M + w6a + 8, y6, w6b, h6, 'Agreement over time', 'Your quality level vs the critics’ range, by week');
    var AGp = agreeData(W.map(function (w) { return { w: w, c: criticScore(w), q: QLEVELS.indexOf(w.quality) }; }).filter(function (o) { return o.c !== null && o.q >= 0; }));
    if (AGp) { var gx0 = P.x + 22, gx1 = P.x + P.w - 6, gy0 = P.y + 6, gy1 = P.b - 22, GX = function (t) { return gx0 + (gx1 - gx0) * (AGp.T1 ? t / AGp.T1 : .5); }, GY = function (v) { return gy1 - (gy1 - gy0) * Math.max(0, Math.min(1, v)); };
      [0, .5, 1].forEach(function (t) { stroke(DP.line, .5); D.line(gx0, GY(t), gx1, GY(t)); font('n', 5.6, DP.muted); txt(Math.round(t * 100) + '%', gx0 - 3, GY(t) + 2, { align: 'right' }); });
      stroke(CH.gold, 1.2); D.setLineDashPattern([3, 2.5], 0); D.line(GX(0), GY(AGp.icpt), GX(AGp.T1), GY(AGp.icpt + AGp.slope * AGp.T1)); D.setLineDashPattern([], 0);
      stroke(CH.red, 1.6); for (var q = 1; q < AGp.ser.length; q++) D.line(GX(AGp.ser[q - 1].t), GY(AGp.ser[q - 1].v), GX(AGp.ser[q].t), GY(AGp.ser[q].v));
      var lastL = -1e9; AGp.ser.forEach(function (p2) { fill(CH.red); D.circle(GX(p2.t), GY(p2.v), Math.min(4, 1.6 + p2.n * 0.35), 'F'); var px = GX(p2.t); if (px - lastL >= 30) { lastL = px; font('n', 5.4, DP.ink2); txt(shortDate(p2.d), px, gy1 + 8, { align: 'center' }); font('n', 5, DP.muted); txt(p2.ag + '/' + p2.n, px, gy1 + 14, { align: 'center' }); } });
      font('n', 5.6, DP.muted); txt('dashed: trend', gx1, gy0 - 3, { align: 'right' });
    } else note(P, 'The trend appears once two weeks have six or more critic-scored wines.', P.y + 8);
    var yP = y6 + h6 + 8, hP = PH - 26 - yP, wPa = CW * 0.34, wPb = CW - wPa - 8;
    P = panel(M, yP, wPa, hP, 'Value finds', 'Most quality per dollar');
    var vf = W.filter(function (w) { return priceOf(w) !== null && QLEVELS.indexOf(w.quality) >= 3; }).sort(function (a, b) { return priceOf(a) / (QLEVELS.indexOf(a.quality) - 1) - priceOf(b) / (QLEVELS.indexOf(b.quality) - 1); }).slice(0, 4);
    var vy = P.y + 2; vf.forEach(function (w) { var cs2 = criticScore(w); font('b', 7.4, DP.ink); txt(fit(String(w.producer || w.aGrape || 'Wine').split(/\s+[-–]\s+/)[0], P.w - 30), P.x, vy + 6); txt(money(priceOf(w)), P.x + P.w, vy + 6, { align: 'right' });
      font('n', 6.2, DP.muted); txt(fit(w.quality + (cs2 !== null ? ' · critics ' + cs2 : '') + (w.aRegion ? ' · ' + w.aRegion : ''), P.w), P.x, vy + 14); vy += 19; });
    if (!vf.length) note(P, 'Wines you rate Very Good or better, with a price, show here.', P.y + 8);

    P = panel(M + wPa + 8, yP, wPb, hP, 'Price by your rating', 'What the wines you rated cost');
    var PD = priceData(W);
    if (PD.priced.length >= 3) {
      var lx2 = P.x + P.w; [[CH.gold, 'Open (' + PD.nOpen + ')'], [CH.red, 'Blind (' + PD.nBlind + ')'], [CH.plum, 'All (' + PD.priced.length + ')']].forEach(function (l) {   // legend on the eyebrow line, right-aligned
        font('n', 6, DP.ink2); var tw2 = D.getTextWidth(T(l[1])); lx2 -= tw2; txt(l[1], lx2, P.y - 24); rect(lx2 - 8, P.y - 29, 6, 6, l[0], 1); lx2 -= 16; });
      var pstep = PD.step * ((PD.top / PD.step) > 4 ? 2 : 1);
      var cL = P.x + 20, cR = P.x + P.w, cT = P.y + 4, cB = P.b - 17, CY2 = function (v) { return cB - (cB - cT) * v / PD.top; }, gw2 = (cR - cL) / PD.rows.length, cw2 = Math.min(17, gw2 * 0.25), gp2 = 2;
      for (var t3 = 0; t3 <= PD.top; t3 += pstep) { stroke(DP.line, .5); D.line(cL, CY2(t3), cR, CY2(t3)); font('n', 5.6, DP.muted); txt('$' + t3, cL - 3, CY2(t3) + 2, { align: 'right' }); }
      PD.rows.forEach(function (r, i) { var cx = cL + gw2 * (i + .5), xs = [cx - cw2 * 1.5 - gp2, cx - cw2 / 2, cx + cw2 / 2 + gp2];
        [[r.all, CH.plum], [r.blind, CH.red], [r.open, CH.gold]].forEach(function (c, k) { var x = xs[k], v = c[0];
          if (v.m === null) { font('n', 6, DP.muted); txt('–', x + cw2 / 2, cB - 3, { align: 'center' }); return; }
          rect(x, CY2(v.m), cw2, cB - CY2(v.m), v.n === 1 ? dhex(c[1], .4) : c[1], 1.5); font('b', 6, DP.ink); txt(money(v.m), x + cw2 / 2, CY2(v.m) - 2.5, { align: 'center' }); });
        font('n', 6.4, DP.ink2); txt(r.q, cx, cB + 8, { align: 'center' }); font('n', 5.2, DP.muted); txt(r.blind.n + ' blind · ' + r.open.n + ' open', cx, cB + 14.5, { align: 'center' }); });
      stroke(DP.faint || '#CFC6BE', .6); D.line(cL, cB, cR, cB);
    } else note(P, 'Fills in once three rated wines have a price.', P.y + 8);

    font('n', 6.2, DP.muted); txt('Tasting Notes ' + VERSION_LABEL + '  ·  appellations and grapes from your D3 grids; critic scores and prices from web searches, approximate', M, PH - 12); txt('Page 2 of 2', PW - M, PH - 12, { align: 'right' });
    return D.output('blob');
  });
}
document.addEventListener('click', function (e) {
  if (!e.target.closest('[data-db-pdf]')) return;
  toast('Making PDF…');
  dashPdf().then(function (blob) {
    var d = new Date(), stamp = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    readyToShare(blob, 'Tasting Notes dashboard ' + stamp + '.pdf', 'Tasting Notes dashboard', 'Your one-page dashboard PDF is ready. Tap Share to print it, save it to Files, or send it by Messages or Mail.');
  }).catch(function (err) { toast(err.message || 'Could not make the PDF'); });
});

/* ====================================================================== the deduction trainer
   From the note alone (color, structure, aromas) it ranks the grapes the wine most likely is, the way a
   Diploma candidate reasons to a conclusion. Before the reveal it's an opt-in helper on the Tasting screen;
   after the reveal the card shows where the real grape sat on that list and what in the note pointed to it. */
var DED = {   // c: color intensity range for reds (0 Pale, 1 Medium, 2 Deep); a: signature aromas; k: fruit clusters that fit; r: classic regions [cooler, warmer]
  'pinot noir': { t: 'R', c: [0, 1], a: ['red cherry', 'raspberry', 'strawberry', 'cranberry', 'mushroom', 'forest floor', 'wet leaves'], k: ['Red fruit'], r: [['Burgundy', 'Central Otago', 'Willamette Valley'], ['Sonoma Coast', 'Russian River Valley', 'Mornington Peninsula']] },
  'nebbiolo': { t: 'R', c: [0, 1], a: ['tar', 'red cherry', 'rose', 'violet', 'tobacco', 'licorice', 'leather', 'dried fruit', 'cooked cherry'], k: ['Red fruit', 'Dried and cooked fruit'], r: [['Barolo', 'Barbaresco', 'Langhe'], ['Barolo', 'Valtellina']] },
  'syrah': { t: 'R', c: [1, 2], a: ['black/white pepper', 'violet', 'meat', 'smoke', 'licorice', 'black plum', 'blueberry'], k: ['Black fruit'], r: [['Côte-Rôtie', 'Hermitage', 'Crozes-Hermitage', 'Cornas'], ['Barossa Valley', 'McLaren Vale', 'Swartland']] },
  'grenache': { t: 'R', c: [0, 1], a: ['strawberry', 'raspberry', 'red plum', 'cooked plum', 'cinnamon', 'licorice', 'dried fruit', 'black/white pepper'], k: ['Red fruit', 'Dried and cooked fruit'], r: [['Châteauneuf-du-Pape', 'Gigondas', 'Priorat'], ['McLaren Vale', 'Barossa Valley', 'Priorat']] },
  'merlot': { t: 'R', c: [1, 2], a: ['red plum', 'black plum', 'chocolate', 'fig', 'cooked plum'], k: ['Black fruit', 'Red fruit'], r: [['Pomerol', 'Saint-Émilion'], ['Napa Valley', 'Washington State', 'Hawke’s Bay']] },
  'cabernet sauvignon': { t: 'R', c: [1, 2], a: ['blackcurrant', 'green bell pepper', 'mint', 'eucalyptus', 'cedar'], k: ['Black fruit'], r: [['Pauillac', 'Margaux', 'Médoc'], ['Napa Valley', 'Coonawarra', 'Maipo', 'Margaret River']] },
  'cabernet franc': { t: 'R', c: [1, 1], a: ['raspberry', 'redcurrant', 'green bell pepper', 'violet', 'red cherry', 'grass'], k: ['Red fruit', 'Herbaceous'], r: [['Chinon', 'Bourgueil', 'Saumur-Champigny'], ['Saint-Émilion', 'Napa Valley']] },
  'malbec': { t: 'R', c: [2, 2], a: ['violet', 'blueberry', 'black plum', 'chocolate'], k: ['Black fruit'], r: [['Cahors'], ['Mendoza', 'Uco Valley', 'Salta']] },
  'tempranillo': { t: 'R', c: [1, 1], a: ['leather', 'tobacco', 'vanilla', 'coconut', 'dill', 'red cherry', 'red plum'], k: ['Red fruit'], r: [['Rioja', 'Ribera del Duero'], ['Toro', 'Ribera del Duero']] },
  'sangiovese': { t: 'R', c: [0, 1], a: ['red cherry', 'red plum', 'tomato leaf', 'oregano', 'thyme', 'leather', 'earth'], k: ['Red fruit', 'Herbal'], r: [['Chianti Classico', 'Brunello di Montalcino'], ['Brunello di Montalcino', 'Vino Nobile di Montepulciano']] },
  'barbera': { t: 'R', c: [1, 2], a: ['red cherry', 'black cherry', 'red plum'], k: ['Red fruit', 'Black fruit'], r: [['Barbera d’Asti', 'Barbera d’Alba'], ['Barbera d’Alba']] },
  'gamay': { t: 'R', c: [0, 1], a: ['raspberry', 'red cherry', 'strawberry', 'banana', 'candy', 'cranberry'], k: ['Red fruit'], r: [['Beaujolais crus: Morgon, Fleurie'], ['Beaujolais']] },
  'zinfandel': { t: 'R', c: [1, 2], a: ['blackberry', 'raisin', 'prune', 'cooked plum', 'black/white pepper', 'black cherry'], k: ['Black fruit', 'Dried and cooked fruit'], r: [['Puglia (Primitivo)'], ['Sonoma (Dry Creek)', 'Lodi', 'Paso Robles']] },
  'mourvedre': { t: 'R', c: [1, 2], a: ['blackberry', 'meat', 'leather', 'earth', 'black/white pepper', 'black plum'], k: ['Black fruit'], r: [['Bandol'], ['Jumilla', 'Southern Rhône blends']] },
  'xinomavro': { t: 'R', c: [0, 1], a: ['red cherry', 'tomato leaf', 'dried fruit', 'leather', 'earth', 'red plum'], k: ['Red fruit'], r: [['Naoussa'], ['Naoussa']] },
  'pinotage': { t: 'R', c: [1, 2], a: ['black plum', 'blackberry', 'smoke', 'coffee', 'banana', 'meat'], k: ['Black fruit'], r: [['Stellenbosch'], ['Stellenbosch', 'Swartland']] },
  'carmenere': { t: 'R', c: [1, 2], a: ['blackberry', 'green bell pepper', 'black/white pepper', 'black plum', 'tobacco'], k: ['Black fruit', 'Herbaceous'], r: [['Colchagua'], ['Colchagua', 'Maipo']] },
  'touriga nacional': { t: 'R', c: [2, 2], a: ['violet', 'blueberry', 'black plum'], k: ['Black fruit', 'Flowers'], r: [['Douro', 'Dão'], ['Douro']] },
  'aglianico': { t: 'R', c: [1, 2], a: ['black cherry', 'black plum', 'leather', 'earth', 'smoke'], k: ['Black fruit'], r: [['Taurasi', 'Aglianico del Vulture'], ['Taurasi']] },
  'carignan': { t: 'R', c: [1, 2], a: ['blackberry', 'licorice', 'black plum', 'earth'], k: ['Black fruit'], r: [['Languedoc', 'Priorat'], ['Maule (old vines)']] },
  'cinsault': { t: 'R', c: [0, 0], a: ['strawberry', 'raspberry', 'red cherry', 'candy'], k: ['Red fruit'], r: [['Languedoc', 'Provence'], ['Swartland', 'Itata']] },
  'blaufrankisch': { t: 'R', c: [1, 2], a: ['black cherry', 'blackberry', 'black/white pepper', 'red cherry'], k: ['Black fruit'], r: [['Burgenland', 'Mittelburgenland'], ['Burgenland']] },
  'chardonnay': { t: 'W', a: ['lemon', 'apple', 'peach', 'pineapple', 'melon', 'butter', 'cream', 'vanilla', 'toasted bread', 'hazelnut', 'wet stones'], k: ['Citrus fruit', 'Green fruit', 'Stone fruit', 'Tropical fruit', 'Malolactic', 'Oak'], r: [['Chablis', 'Côte de Beaune', 'Mâconnais'], ['Napa Valley', 'Sonoma', 'Margaret River', 'Adelaide Hills']] },
  'sauvignon blanc': { t: 'W', a: ['grass', 'gooseberry', 'green bell pepper', 'asparagus', 'grapefruit', 'passion fruit', 'lime', 'elderflower', 'wet stones'], k: ['Herbaceous', 'Citrus fruit', 'Tropical fruit'], r: [['Sancerre', 'Pouilly-Fumé', 'Touraine'], ['Marlborough', 'Casablanca', 'Napa Valley']] },
  'riesling': { t: 'W', a: ['lime', 'lemon', 'apple', 'peach', 'blossom', 'petrol', 'honey', 'wet stones', 'grapefruit'], k: ['Citrus fruit', 'Green fruit', 'Stone fruit'], r: [['Mosel', 'Rheingau', 'Alsace'], ['Clare Valley', 'Eden Valley', 'Wachau']] },
  'chenin blanc': { t: 'W', a: ['apple', 'pear', 'lemon', 'honey', 'wet stones', 'blossom', 'peach'], k: ['Green fruit', 'Citrus fruit'], r: [['Vouvray', 'Savennières', 'Anjou'], ['Stellenbosch', 'Swartland']] },
  'viognier': { t: 'W', a: ['apricot', 'peach', 'honeysuckle', 'blossom', 'violet', 'nectarine'], k: ['Stone fruit', 'Flowers'], r: [['Condrieu'], ['Eden Valley', 'Languedoc', 'California']] },
  'gewurztraminer': { t: 'W', a: ['lychee', 'rose', 'ginger', 'orange', 'blossom', 'peach', 'honey'], k: ['Tropical fruit', 'Flowers'], r: [['Alsace', 'Alto Adige'], ['Alsace', 'Pfalz']] },
  'muscat': { t: 'W', a: ['grape', 'blossom', 'rose', 'orange', 'peach', 'elderflower'], k: ['Green fruit', 'Flowers'], r: [['Alsace', 'Asti'], ['Rutherglen', 'Muscat de Beaumes-de-Venise']] },
  'pinot gris': { t: 'W', a: ['pear', 'peach', 'apple', 'honey', 'ginger', 'lemon'], k: ['Green fruit', 'Stone fruit'], r: [['Alto Adige', 'Friuli'], ['Alsace', 'Willamette Valley']] },
  'pinot blanc': { t: 'W', a: ['apple', 'pear', 'blossom', 'cream', 'almond'], k: ['Green fruit'], r: [['Alsace', 'Alto Adige'], ['Pfalz (Weissburgunder)']] },
  'semillon': { t: 'W', a: ['lemon', 'apple', 'honey', 'toasted bread', 'grass', 'lime'], k: ['Citrus fruit', 'Green fruit'], r: [['Hunter Valley', 'Graves'], ['Pessac-Léognan', 'Sauternes']] },
  'gruner veltliner': { t: 'W', a: ['black/white pepper', 'apple', 'grapefruit', 'lime', 'pear', 'green bell pepper'], k: ['Green fruit', 'Citrus fruit'], r: [['Kamptal', 'Kremstal', 'Weinviertel'], ['Wachau']] },
  'albarino': { t: 'W', a: ['peach', 'lemon', 'grapefruit', 'blossom', 'apricot', 'wet stones'], k: ['Stone fruit', 'Citrus fruit'], r: [['Rías Baixas', 'Vinho Verde'], ['Rías Baixas']] },
  'assyrtiko': { t: 'W', a: ['lemon', 'lime', 'wet stones', 'grapefruit', 'apple'], k: ['Citrus fruit'], r: [['Santorini'], ['Santorini', 'Crete']] },
  'melon blanc': { t: 'W', a: ['apple', 'lemon', 'bread dough', 'yogurt', 'wet stones', 'pear'], k: ['Green fruit', 'Citrus fruit'], r: [['Muscadet Sèvre et Maine'], ['Muscadet']] },
  'grenache blanc': { t: 'W', a: ['pear', 'peach', 'almond', 'apple', 'honey'], k: ['Green fruit', 'Stone fruit'], r: [['Southern Rhône', 'Roussillon'], ['Swartland', 'Priorat']] },
  'marsanne': { t: 'W', a: ['peach', 'almond', 'honey', 'apricot', 'pear'], k: ['Stone fruit'], r: [['Hermitage blanc', 'Saint-Joseph'], ['Victoria']] },
  'torrontes': { t: 'W', a: ['rose', 'peach', 'grape', 'lychee', 'blossom'], k: ['Flowers', 'Stone fruit'], r: [['Salta (Cafayate)'], ['Salta']] },
  'furmint': { t: 'W', a: ['apple', 'lime', 'honey', 'pear', 'wet stones'], k: ['Green fruit', 'Citrus fruit'], r: [['Tokaj'], ['Tokaj']] },
  'vermentino': { t: 'W', a: ['lemon', 'fennel', 'almond', 'pear', 'grapefruit'], k: ['Citrus fruit', 'Herbal'], r: [['Sardinia', 'Liguria'], ['Provence (Rolle)']] }
};
var DED_AROM = { 'gewurztraminer': 'A', 'muscat': 'A', 'sauvignon blanc': 'A', 'viognier': 'A', 'torrontes': 'A', 'riesling': 'A', 'albarino': 'A', 'pinot blanc': 'N', 'melon blanc': 'N', 'pinot gris': 'N', 'chardonnay': 'N', 'grenache blanc': 'N', 'semillon': 'N', 'vermentino': 'N' };   // aromatic vs neutral whites
var DED_ROSE = ['grenache', 'pinot noir', 'syrah', 'cinsault', 'mourvedre', 'tempranillo', 'sangiovese', 'cabernet franc', 'merlot'];
var DED_SPK = ['chardonnay', 'pinot noir', 'chenin blanc', 'riesling', 'sauvignon blanc'];
var DED_COMP = [['acidity', 'acidity', 1.2], ['tannin', 'tannin', 1.2], ['body', 'body', 0.8], ['alcohol', 'alcohol', 0.8]];
function dedLv(c, v) { var x = lvOf(v); if (x === null) return null; if (c === 'alcohol' && /^(low|medium|high)$/i.test(String(v))) return { low: 0, medium: 2, high: 4 }[String(v).toLowerCase()]; return x; }   // alcohol is a three-step scale
function dedName(k) { return ({ zinfandel: 'Zinfandel (Primitivo)', mourvedre: 'Mourvèdre (Monastrell)', grenache: 'Grenache (Garnacha)' })[k] || (gIndex().names[k] || k).replace(/^./, function (c) { return c.toUpperCase(); }); }
// a typed descriptor read as its Lexicon word: "yellow apple" = apple, "cut grass" = grass, "black pepper" = black/white pepper
var DED_ALIAS = { 'cherry': 'red cherry', 'cut grass': 'grass', 'green pepper': 'green bell pepper', 'bell pepper': 'green bell pepper', 'black pepper': 'black/white pepper', 'white pepper': 'black/white pepper', 'pepper': 'black/white pepper',
  'lime zest': 'lime', 'lemon zest': 'lemon', 'lemon peel': 'lemon', 'gummy bear': 'candy', 'white gummy bear': 'candy', 'bubblegum': 'candy', 'cassis': 'blackcurrant', 'tar': 'tar', 'olive': 'olive', 'kerosene': 'petrol', 'toast': 'toasted bread', 'flint': 'wet stones', 'chalk': 'wet stones', 'stone': 'wet stones', 'orange blossom': 'blossom', 'violets': 'violet', 'roses': 'rose' };
function dedWord(t) {
  t = String(t || '').trim().replace(/[.;:]+$/, '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\?/g, '').toLowerCase().trim(); if (!t) return '';
  if (WORDHOME[t]) return t; if (DED_ALIAS[t]) return DED_ALIAS[t];
  var p = t.split(/\s+/), last = p.slice(1).join(' '), end = p[p.length - 1];
  return WORDHOME[last] ? last : DED_ALIAS[last] || (WORDHOME[end] ? end : DED_ALIAS[end] || '');
}
/* v4.41 the Wine Guide's 219 grape profiles fill in every grape the hand-made tables don't cover:
   structure from the profile's ranges, signature aromas read from its nose notes, classic places from the D3 grids */
var G_AUG = false;
function gProFromGuide(g) {
  var st = g.st || [], P = {}, pr = function (i) { var a = st[i], b = st[i + 1]; return a === null || a === undefined ? null : [a, b === null || b === undefined ? a : b]; };
  var ac = pr(0), tn = pr(2), bd = pr(4), al = pr(6);
  if (ac) P.acidity = ac; if (tn && g.c === 'r') P.tannin = tn; if (bd) P.body = bd; if (al) P.alcohol = [alc3(al[0]), alc3(al[1])];
  return Object.keys(P).length ? P : null;
}
function gAugment() {
  if (G_AUG || !window.ATLAS_GRAPES || !window.atGrapes) return; G_AUG = true; atGrapes();
  ATLAS_GRAPES.forEach(function (g) {
    var k = g.dk || gKeyOf(g.n); if (!k) return;
    if (!G_PRO[k]) { var P = gProFromGuide(g); if (P) G_PRO[k] = P; }
    if (DED[k] || !G_PRO[k]) return;
    var words = String([g.nose, g.cool, g.warm].join('; ')).replace(/[()]/g, ',').split(/\s*(?:[,;.:]|\band\b|\bwith\b|\bor\b)\s*/i).map(dedWord).filter(Boolean).filter(function (w, i, A) { return A.indexOf(w) === i; }).slice(0, 8);
    var kl = words.map(function (w) { return WORDHOME[w] && WORDHOME[w].f === 'fruit' ? WORDHOME[w].c : null; }).filter(function (c, i, A) { return c && c !== 'Fruit character' && A.indexOf(c) === i; });
    var places = [];
    try { var G = d3Grapes(), o = G.by[k]; if (o) (o.lead.length ? o.lead : o.any).slice().sort(function (a, b) { return homeScore(b, k) - homeScore(a, k) || a - b; }).forEach(function (ri) { var n = D3G.rows[ri][4]; if (places.length < 3 && places.indexOf(n) < 0) places.push(n); }); } catch (e) {}
    var nD3 = 0; try { nD3 = (d3Grapes().by[k] || { lead: [] }).lead.length; } catch (e) {}
    DED[k] = { t: g.c === 'r' ? 'R' : 'W', c: null, a: words, k: kl, r: [places, []], guide: 1, n: nD3 };
    if (!gIndex().names[k]) gIndex().names[k] = g.n;
  });
}
function deduce(r, also) {   // also: a grape key to rank even if it is a rarity (the revealed grape on the card)
  gAugment();
  var type = r.type || '', words = String(r.aromas || '').split(/\s*,\s*/).map(dedWord).filter(Boolean).filter(function (w, i, A) { return A.indexOf(w) === i; });
  if (type === 'Fortified') return null;                                        // fortified wines are read by style, not grape
  var spk = type === 'Sparkling', rose = type === 'Rosé', red = type === 'Red';
  var pool = Object.keys(DED).filter(function (k) { return !DED[k].guide || DED[k].n >= 3 || k === also; }).filter(function (k) { return rose ? DED_ROSE.indexOf(k) >= 0 : spk ? DED_SPK.indexOf(k) >= 0 : red ? DED[k].t === 'R' : type === 'White' ? DED[k].t === 'W' : true; });
  var ci = { pale: 0, medium: 1, deep: 2 }[low(r.appInt)], sweet = /off-dry|medium/i.test(r.sweetness || '');
  var have = DED_COMP.filter(function (c) { return dedLv(c[0], r[c[0]]) !== null && !(c[0] === 'tannin' && !red); });
  if (have.length < 2 && words.length < 2) return null;                        // not enough in the note yet
  var fruitW = words.filter(function (w) { return WORDHOME[w] && WORDHOME[w].f === 'fruit' && WORDHOME[w].c !== 'Fruit character'; });
  var out = pool.map(function (k) {
    var P = G_PRO[k] || {}, D = DED[k], earn = 0, poss = 0, fit = [], miss = [];
    // structure: inside the grape's range scores, and a narrow, specific range scores more than a broad one (High tannin says more for Nebbiolo than Medium does for Merlot)
    have.forEach(function (c) { var rg = P[c[0]], v = dedLv(c[0], r[c[0]]); if (!rg) return; poss += c[2];
      if (v >= rg[0] && v <= rg[1]) { earn += c[2] * (1 - 0.15 * (rg[1] - rg[0])); fit.push(c[0]); }
      else { var off = v < rg[0] ? rg[0] - v : v - rg[1]; earn -= c[2] * (off === 1 ? 0.25 : 0.7); miss.push({ c: c[0], v: v, rg: rg, off: off }); } });
    if (red && ci !== undefined && D.c) { poss += 1; if (ci >= D.c[0] && ci <= D.c[1]) { earn += 1 - 0.2 * (D.c[1] - D.c[0]); fit.push('color'); } else { earn -= 0.5; miss.push({ c: 'color', v: ci, rg: D.c, off: 1 }); } }
    // aromas: the grape's signature words count most; fruit from the wrong side (black fruit on a red-fruited grape) counts against
    var hits = words.filter(function (w) { return D.a.indexOf(w) >= 0; }), kl = words.filter(function (w) { return D.a.indexOf(w) < 0 && WORDHOME[w] && D.k.indexOf(WORDHOME[w].c) >= 0; });
    var wrong = fruitW.filter(function (w) { return D.k.indexOf(WORDHOME[w].c) < 0 && D.a.indexOf(w) < 0; });
    if (words.length) { poss += 3; earn += Math.min(3, hits.length * 0.8 + kl.length * 0.3) - Math.min(1.5, wrong.length * 0.4); }
    var ni = lvOf(r.noseInt); if (!red && ni !== null && DED_AROM[k]) { poss += 0.8; var ar = DED_AROM[k] === 'A'; if (ar ? ni >= 3 : ni <= 2) { earn += 0.8; fit.push('nose'); } else if (ar ? ni <= 1 : ni >= 4) { earn -= 0.4; miss.push({ c: 'nose', v: ni, rg: ar ? [3, 4] : [0, 2], off: 1 }); } }
    if (sweet && /riesling|chenin|gewurz|muscat|furmint/.test(k)) earn += 0.3;
    miss.sort(function (a, b) { return b.off - a.off; });
    return { k: k, name: dedName(k), pct: (poss ? Math.max(0, Math.min(1, earn / poss)) : 0) * (D.guide ? 0.88 : 1), fit: fit, miss: miss, hits: hits, regions: D.r };
  }).sort(function (a, b) { return b.pct - a.pct; });
  return out;
}
var COMPNAME = { acidity: 'acidity', tannin: 'tannin', body: 'body', alcohol: 'alcohol', color: 'color', nose: 'aroma intensity' };
function dedLevel(c, v) { return c === 'color' ? ['Pale', 'Medium', 'Deep'][v] : c === 'nose' ? ['Light', 'Medium Minus', 'Medium', 'Medium Plus', 'Pronounced'][v] : LV_NAME[c][v]; }
function dedRange(c, rg) { if (c === 'nose') return rg[0] >= 3 ? 'Medium Plus to Pronounced' : 'Light to Medium'; return c === 'color' ? (rg[0] === rg[1] ? ['Pale', 'Medium', 'Deep'][rg[0]] : ['Pale', 'Medium', 'Deep'][rg[0]] + ' to ' + ['Pale', 'Medium', 'Deep'][rg[1]]) : rangeText(c, rg); }
function dedVal(c, r) { return c === 'color' ? { pale: 0, medium: 1, deep: 2 }[low(r.appInt)] : c === 'nose' ? lvOf(r.noseInt) : dedLv(c, r[c]); }
function dedWhy(d, r) {                                                    // one line: what fits, and the strongest thing against
  var f = d.fit.filter(function (c) { return c !== 'color'; }).slice(0, 2).map(function (c) { return dedLevel(c, dedVal(c, r)) + ' ' + COMPNAME[c]; });
  var a = d.hits.slice(0, 3).map(function (w) { return wordLabel(w).toLowerCase(); });
  var pro = f.concat(a), m = d.miss[0];
  return (pro.length ? andList(pro) + ' fit' + (pro.length === 1 ? 's' : '') : 'Little in the note points here') + (m ? '; ' + 'the ' + COMPNAME[m.c] + ' is usually ' + dedRange(m.c, m.rg) : '') + '.';
}
function dedRegions(d, r) { var warm = /high/i.test(r.alcohol || '') || /full/i.test(r.body || ''); var L = d.regions ? (warm ? d.regions[1].concat(d.regions[0]) : d.regions[0].concat(d.regions[1])) : []; return L.filter(function (x, i) { return L.indexOf(x) === i; }).slice(0, 3); }
function dedListHTML(list, r, n, mark) {
  return '<ol class="ded-list">' + list.slice(0, n).map(function (d, i) {
    return '<li class="' + (mark === d.k ? 'is' : '') + '"><span class="ded-n">' + (i + 1) + '</span><span class="ded-g"><b>' + esc(d.name) + (mark === d.k ? ' <em>the wine</em>' : '') + '</b><small>' + esc(dedWhy(d, r)) + (i === 0 && dedRegions(d, r).length ? ' Think ' + esc(andList(dedRegions(d, r))) + '.' : '') + '</small></span>' +
      '<span class="ded-bar" aria-hidden="true"><i style="width:' + Math.round(d.pct * 100) + '%"></i></span><span class="ded-p">' + Math.round(d.pct * 100) + '%</span></li>'; }).join('') + '</ol>';
}
/* before the reveal: an opt-in panel on the Tasting screen, updating as the note fills in */
var DED_OPEN = false;
function paintDeduce() { var el = $('ded'); if (el) el.innerHTML = dedInner(); }
function dedInner() {
  if (rec.open) return '';
  var head = '<button type="button" class="ded-tog" id="dedTog" aria-expanded="' + DED_OPEN + '"><span><b>What your note points to</b><small>' + (DED_OPEN ? 'Ranked from your color, structure and aromas' : 'Try your own call first, then check your reasoning') + '</small></span><i aria-hidden="true"></i></button>';
  if (!DED_OPEN) return head;
  if (rec.type === 'Fortified') return head + '<p class="ded-empty">The trainer ranks grapes for still and sparkling wines. For a fortified wine, reason from style: use the Fortified style block in Conclusions.</p>';
  var list = deduce(rec);
  return head + (list ? dedListHTML(list, rec, 5) : '<p class="ded-empty">Fill in the wine type, structure and a few aromas, and the likely grapes appear here.</p>');
}
document.addEventListener('click', function (e) { if (e.target.closest('#dedTog')) { DED_OPEN = !DED_OPEN; paintDeduce(); } });
if (typeof touch === 'function') { var _dedTouch = touch; touch = function (q) { _dedTouch(q); if (DED_OPEN) paintDeduce(); }; }
/* after the reveal: on the card, where the real grape sat on the list your note made */
function deduceCardHTML(w) {
  if (w.open || !String(w.aGrape || '').trim()) return '';
  var g0 = grapeGroup(w.aGrape), list = deduce(w, g0 && g0.key); if (!list) return '';
  var g = g0, key = g && (DED[g.key] ? g.key : DED[g.profile] ? g.profile : null);
  var idx = key ? list.map(function (d) { return d.k; }).indexOf(key) : -1, top = list[0];
  var line;
  if (idx === 0) line = 'Your note pointed straight to it: ' + esc(top.name) + ' was the best fit for what you described.';
  else if (idx > 0) {
    var A = list[idx], tie = A.fit.filter(function (c) { return top.fit.indexOf(c) < 0; }), lure = top.fit.filter(function (c) { return A.fit.indexOf(c) < 0; });
    line = 'Your note ranked ' + esc(A.name) + ' #' + (idx + 1) + ' (' + Math.round(A.pct * 100) + '%), behind ' + esc(top.name) + '.' +
      (tie.length ? ' Your ' + andList(tie.map(function (c) { return COMPNAME[c] + ' (' + dedLevel(c, dedVal(c, w)) + ')'; })) + ' fit ' + esc(A.name) + ' and not ' + esc(top.name) + '; that was the tiebreaker.' : '') +
      (!tie.length && lure.length ? ' Your ' + andList(lure.map(function (c) { return COMPNAME[c]; })) + ' read as ' + esc(top.name) + '.' : '') +
      (A.miss.length ? ' For ' + esc(A.name) + ' expect ' + andList(A.miss.slice(0, 2).map(function (m) { return dedRange(m.c, m.rg) + ' ' + COMPNAME[m.c]; })) + '; you noted ' + andList(A.miss.slice(0, 2).map(function (m) { return dedLevel(m.c, m.v); })) + '.' : '') +
      (A.hits.length || !DED[key].a.length ? '' : ' None of your aromas were classic ' + esc(A.name) + ' markers (' + esc(andList(DED[key].a.slice(0, 3))) + ').');
  } else line = 'The wine' + (g ? ' (' + esc(g.label) + ')' : '') + ' isn’t among the grapes this trainer knows yet.';
  return '<div class="ded-card"><h6>What your note pointed to</h6>' + dedListHTML(list, w, 3, idx >= 0 && idx < 3 ? key : null) + '<p class="ded-sum">' + line + '</p></div>';
}
/* ====================================================================== v3.32 structure calibration
   After the reveal: each structural call against what the grape usually shows, narrowed by the climate of the wine's appellation
   (cool: the higher part of the acidity range and the lower part of alcohol and body; warm: the reverse). */
var CAL_C = ['acidity', 'tannin', 'alcohol', 'body'];
function calExpect(w) {
  gAugment();
  var g = grapeGroup(w.aGrape); if (!g) return null; var key = G_PRO[g.profile] ? g.profile : G_PRO[g.key] ? g.key : null; if (!key) return null;
  var ri = window.D3G ? d3RowOf(w) : -1, cl = ri >= 0 ? climateClass(D3G.rows[ri][7]) : null, P = G_PRO[key], out = {};
  CAL_C.forEach(function (c) { var r = P[c]; if (!r) return; var lo = r[0], hi = r[1], mid = (lo + hi) / 2;
    if (c === 'alcohol') { var a0 = lo / 2, a1 = hi / 2, am = (a0 + a1) / 2; if (cl === 'Cool') a1 = Math.floor(am); if (cl === 'Warm') a0 = Math.ceil(am); out[c] = [a0 * 2, a1 * 2]; return; }   // Low / Medium / High only
    if (cl === 'Cool') { if (c === 'acidity') lo = Math.ceil(mid); else if (c === 'body') hi = Math.floor(mid); }
    if (cl === 'Warm') { if (c === 'acidity') hi = Math.floor(mid); else if (c === 'body') lo = Math.ceil(mid); }
    out[c] = [lo, hi]; });
  return { label: g.label, climate: cl, r: out };
}
function calRows(w) {                                                   // [component, your level, expected range, -1 below / 0 in / 1 above]
  var E = calExpect(w); if (!E) return null; var rows = [];
  CAL_C.forEach(function (c) { var v = lvOf(w[c]), r = E.r[c]; if (v === null || !r) return; rows.push({ c: c, v: v, r: r, d: v < r[0] ? v - r[0] : v > r[1] ? v - r[1] : 0 }); });
  return rows.length ? { E: E, rows: rows } : null;
}
function calCardHTML(w) {
  if (!String(w.aGrape || '').trim()) return ''; var C = calRows(w); if (!C) return '';
  var who = (C.E.climate ? C.E.climate.toLowerCase() + '-climate ' : '') + C.E.label;
  var steps = function (n) { n = Math.abs(n); return n === 1 ? 'one step' : n + ' steps'; };
  var rows = C.rows.map(function (o) { var st = o.d === 0 ? 'ok' : o.d < 0 ? 'lo' : 'hi';
    return '<li class="' + st + '"><span class="c">' + COMPNAME_C(o.c) + '</span><span class="y">' + esc(LV_NAME[o.c][o.v]) + '</span><span class="e">' + esc(rangeText(o.c, o.r)) + '</span><b>' + (o.d === 0 ? '✓' : (o.d < 0 ? '↓ ' : '↑ ') + Math.abs(o.d) + '<i>' + (o.d < 0 ? ' low' : ' high') + '</i>') + '</b></li>'; }).join('');
  var off = C.rows.filter(function (o) { return o.d; });
  var sum = off.length ? 'Typical ' + esc(who) + ' shows ' + andList(off.map(function (o) { return rangeText(o.c, o.r) + ' ' + COMPNAME_C(o.c).toLowerCase(); })) + '; you noted ' + andList(off.map(function (o) { return LV_NAME[o.c][o.v] + ' ' + COMPNAME_C(o.c).toLowerCase(); })) + '.' : 'Every structural call sits within the usual range for ' + esc(who) + '.';
  return '<div class="cal-card"><h6>Structure check</h6><p class="cal-k">Your call against typical ' + esc(who) + '</p><ul class="cal-l"><li class="h"><span class="c"></span><span class="y">You</span><span class="e">Typical</span><b></b></li>' + rows + '</ul><p class="cal-sum">' + sum + '</p></div>';
}
function COMPNAME_C(c) { return { acidity: 'Acidity', tannin: 'Tannin', alcohol: 'Alcohol', body: 'Body' }[c]; }
// across the Notebook: which scales you misread, and which way
function calData(W) {
  var t = {}; CAL_C.forEach(function (c) { t[c] = { n: 0, ok: 0, lo: 0, hi: 0, ex: [] }; });
  var n = 0; W.forEach(function (w) { var C = calRows(w); if (!C) return; n++; C.rows.forEach(function (o) { var T = t[o.c]; T.n++; if (!o.d) T.ok++; else { if (o.d < 0) T.lo++; else T.hi++; T.ex.push({ w: w, o: o, who: (C.E.climate ? C.E.climate.toLowerCase() + '-climate ' : '') + C.E.label }); } }); });
  return { t: t, n: n };
}
function calibration2(W) {
  var CD = calData(W), t = CD.t, n = CD.n;
  if (n < 3) return card('db-wide', 'Structure calibration', 'Your structure calls against typical profiles', '<p class="db-sub">This fills in once three revealed wines have a grape the app has a profile for.</p>');
  var bars = '<div class="db-bars">' + CAL_C.filter(function (c) { return t[c].n; }).map(function (c) { var T = t[c];
    return bar(COMPNAME_C(c), T.ok / T.n, T.ok + ' of ' + T.n + ' in range' + (T.lo || T.hi ? ' · ' + (T.lo ? T.lo + ' low' : '') + (T.lo && T.hi ? ', ' : '') + (T.hi ? T.hi + ' high' : '') : ''), T.ok / T.n < 0.6 ? 'gold' : ''); }).join('') + '</div>';
  var worst = CAL_C.filter(function (c) { return t[c].n >= 3 && t[c].n - t[c].ok > 0; }).sort(function (a, b) { return t[a].ok / t[a].n - t[b].ok / t[b].n; })[0], note = '';
  if (worst) { var T = t[worst], dir = T.lo >= T.hi ? 'low' : 'high', e = T.ex.filter(function (x) { return (x.o.d < 0) === (dir === 'low'); }).slice(-1)[0];
    note = COMPNAME_C(worst) + ' is the scale to recalibrate: you read it ' + dir + ' on ' + (dir === 'low' ? T.lo : T.hi) + ' of ' + T.n + ' wines' + (e ? ', e.g. ' + LV_NAME[worst][e.o.v] + ' for ' + e.who + ' (typically ' + rangeText(worst, e.o.r) + ')' : '') + '. Taste a benchmark side by side and anchor what ' + rangeText(worst, e ? e.o.r : [2, 2]) + ' ' + COMPNAME_C(worst).toLowerCase() + ' feels like.'; }
  return card('db-wide', 'Structure calibration', 'Your structure calls against typical profiles<span class="db-hn">' + n + ' wines</span>', '<p class="db-sub">Each revealed wine’s acidity, tannin, alcohol and body against what its grape usually shows, adjusted for the climate of its appellation.</p>' + bars + coach(note));
}
/*build*/(window.__V = window.__V || {})['dash'] = 'v7.3.1';
