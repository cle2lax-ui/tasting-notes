/* Tasting Notes regression tests.
   Usage:  node tests/run-tests.js [path/to/Tasting_Notes_backup.json]
   Needs Node 18+ and Playwright (npm i -D playwright; npx playwright install chromium) unless they are already installed.
   With a backup file the tests run on real notes (never commit a backup: it holds personal data); without one they use
   a few built-in sample wines. Prints PASS/FAIL per check and exits 1 on any failure. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), PORT = 8799;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
const SAMPLE = [
  { date: '2026-11-17', wineNo: '1', type: 'Red', color: 'Purple', clarity: 'Clear', condition: 'Clean', appInt: 'Deep', noseInt: 'Medium Plus', development: 'Youthful', aromas: 'Blackberry, black cherry, smoke, Meyer lemon', sweetness: 'Dry', acidity: 'Medium', tannin: 'Medium Plus', alcohol: 'Medium', body: 'Medium Plus', flavInt: 'Medium Plus', finish: 'Medium Plus', flavors: 'Palate confirms the aromas listed above, soy sauce, burnt brown sugar', quality: 'Very Good', gGrape: 'Syrah', gCountry: 'France', gRegion: 'Crozes-Hermitage, Upper Rhône', gVintage: '2021', producer: 'TEST Cornas', aGrape: 'Syrah', aCountry: 'France', aRegion: 'Cornas, Upper Rhône', aVintage: '2022', id: 'test1' },
  { date: '2026-11-17', wineNo: '2', type: 'White', color: 'Lemon', aromas: 'Lemon, grass, wet stones', acidity: 'High', alcohol: 'Medium', body: 'Medium Minus', flavors: 'Same as nose. Slight phenolic bitterness.', gGrape: 'Sauvignon Blanc', gCountry: 'France', gRegion: 'Sancerre', producer: 'TEST Menetou', aGrape: 'Sauvignon Blanc', aCountry: 'France', aRegion: 'Menetou-Salon, FR', aVintage: '2023', id: 'test2' },
  { date: '2026-11-18', wineNo: '1', type: 'Red', color: 'Ruby', aromas: 'Red cherry, raspberry', acidity: 'Medium Plus', tannin: 'Medium Minus', alcohol: 'Medium', body: 'Medium', gGrape: 'Pinot Noir', gCountry: 'USA', gRegion: 'Napa Valley', producer: 'TEST Hemel', aGrape: 'Pinot Noir', aCountry: 'South Africa', aRegion: 'Hemel-en-Aarde Valley', aVintage: '2022', id: 'test3' }
];
let fails = 0; const ok = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !cond ? '  → ' + JSON.stringify(info) : '')); if (!cond) fails++; };
(async () => {
  await new Promise(r => server.listen(PORT, r));
  const wines = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2])).wines : SAMPLE;
  console.log('Testing with ' + wines.length + ' wines' + (process.argv[2] ? ' from ' + path.basename(process.argv[2]) : ' (built-in samples)'));
  const b = await chromium.launch();
  const VIEWS = [['iPhone SE', devices['iPhone SE']], ['iPhone 13', devices['iPhone 13']], ['iPad landscape', { viewport: { width: 1180, height: 820 } }]];
  for (const [vn, opt] of VIEWS) for (const theme of ['light', 'dark']) {
    const ctx = await b.newContext(opt); await ctx.addInitScript(t => { localStorage.setItem('btn-welcome', JSON.stringify('done')); localStorage.setItem('btn-theme2', JSON.stringify(t)); localStorage.setItem('btn-last-bk', JSON.stringify({ t: Date.now(), n: 9999 })); }, theme);
    await ctx.route(u => !/localhost/.test(new URL(u).hostname), r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));   // no live web searches in tests
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:' + PORT + '/'); await p.waitForTimeout(900);
    await p.evaluate(async ws => { for (const w of ws) await DB.put('wines', w); }, wines); await p.reload(); await p.waitForTimeout(1500);
    for (const v of ['taste', 'notebook', 'dash']) { await p.click('#tabs [data-view="' + v + '"]'); await p.waitForTimeout(700);
      ok(`${vn} ${theme}: ${v} has no sideways overflow`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))); }
    ok(`${vn} ${theme}: every script on the same version`, await p.evaluate(() => staleScripts().length === 0), await p.evaluate(() => staleScripts()));
    ok(`${vn} ${theme}: no script errors`, errs.length === 0, errs);
    if (vn !== 'iPhone 13' || theme !== 'light') { await ctx.close(); continue; }
    // ---- logic, once
    const L = await p.evaluate(() => ({
      close: answerPoints('Crozes-Hermitage, Upper Rhône', 'Cornas, Upper Rhône', 'region'), same: answerPoints('Cornas', 'Cornas, Upper Rhône', 'region'), far: answerPoints('Rioja', 'Saint-Estèphe', 'region'),
      blend: answerPoints('Syrah', 'Grenache, Syrah, Mourvèdre', 'grape'), vint: answerPoints('2021', '2022', 'vintage'),
      d3a: (d3Find('Menetou-Salon, FR', 'France') || {}).name, d3b: (d3Find('St Julien', 'France') || {}).name, d3c: d3Find('Mosel', 'France'),
      list3: andList(['a', 'b', 'c']), list2: andList(['a', 'b']), proper: descWord('Meyer lemon') + '|' + descWord('Black pepper'),
      sameS: prose(Object.assign({}, ALL[0], { aromas: 'Blackcurrant, blackberry, earth', flavors: SAME + ', soy sauce, burnt brown sugar' })).filter(x => x.h === 'Palate')[0].m,
      sameOne: prose(Object.assign({}, ALL[0], { aromas: 'Red cherry, raspberry', flavors: SAME + ', licorice' })).filter(x => x.h === 'Palate')[0].m,
      alc: ALL.map(w => calRows(w)).filter(Boolean).map(C => C.rows.filter(o => o.c === 'alcohol').map(o => rangeText('alcohol', o.r) + '|' + LV_NAME.alcohol[o.v]).join('')).filter(t => /Minus|Plus/.test(t)),
      cal: !!calCardHTML(Object.assign({}, ALL[0], { aGrape: 'Pinot Noir', aRegion: 'Hemel-en-Aarde Valley', aCountry: 'South Africa', acidity: 'Medium Plus' }))
    }));
    ok('region: same sub-region with extra words scores ½', L.close === 0.5, L.close); ok('region: same place, extra words scores 1', L.same === 1, L.same); ok('region: different region scores 0', L.far === 0, L.far);
    ok('grape: one grape of a blend scores ½', L.blend === 0.5, L.blend); ok('vintage: one year off scores ½', L.vint === 0.5, L.vint);
    ok('D3: "Menetou-Salon, FR" matches', L.d3a === 'Menetou-Salon', L.d3a); ok('D3: "St Julien" matches Saint-Julien', L.d3b === 'Saint-Julien', L.d3b); ok('D3: wrong country gives no match', L.d3c === null, L.d3c);
    ok('grammar: serial comma for three', L.list3 === 'a, b, and c', L.list3); ok('grammar: "and" for two', L.list2 === 'a and b', L.list2); ok('grammar: proper nouns keep capitals', L.proper === 'Meyer lemon|black pepper', L.proper);
    ok('Same as the nose sentence', /The Palate confirms the Nose \(flavors of blackcurrant, blackberry, and earth\), and additional flavors of soy sauce and burnt brown sugar\./.test(L.sameS), L.sameS);
    ok('Same as the nose, one new flavor is singular', /\), and additional flavor of licorice\./.test(L.sameOne), L.sameOne);
    ok('alcohol uses only Low, Medium and High', L.alc.length === 0, L.alc);
    ok('structure check renders', L.cal);
    // ---- Wine-Searcher: the critics' score is the "NN / 100" figure, never the review count (text as Tavily returns the page)
    const WS = '$ 45 / 750ml - 3.5 from 35 User Ratings - 74 Critic Reviews ( tab-reviews) - Style White Awards (1) Critics Scores & Reviews (74) Scores are made available User Ratings (35) Compare vintages All ( ) 90 / 100 $ 45 2025 (https://www.wine-searcher.com/find/x/2025 t5) 90 / 100 $ 44 2024 (https://www.wine-searcher.com/find/x/2024 t5) 90 / 100 $ 48 2023 (https://www.wine-searcher.com/find/x/2023 t5) 91 / 100 $ 48 2018 (https://www.wine-searcher.com/find/x/2018 t5) 89 / 100 –';
    const W = await p.evaluate(t => ({ all: wsAgg(t, ''), v23: wsAgg(t, '2023'), v10: wsAgg(t, '2010'), onlyCount: wsAgg('Critics Scores & Reviews (74) 74 Critic Reviews', ''),
      old: wsAgg('Avg. critic score 92 / 100 from 18 critic reviews', '') }), WS);
    ok('Wine-Searcher: all-vintages score 90, 74 reviews', W.all && W.all.score === '90' && W.all.n === '74', W.all);
    ok('Wine-Searcher: vintage row 2023 gives 91', W.v23 && W.v23.score === '91' && W.v23.vintage === '2023', W.v23);
    ok('Wine-Searcher: unknown vintage falls back to the average', W.v10 && W.v10.score === '90' && !W.v10.vintage, W.v10);
    ok('Wine-Searcher: a review count alone is never a score', W.onlyCount === null, W.onlyCount);
    ok('Wine-Searcher: "Avg. critic score NN / 100" still read', W.old && W.old.score === '92', W.old);
    const X = await p.evaluate(() => {
      const dog = { producer: 'Carpineto Dogajolo', aVintage: '2022', aGrape: 'Sangiovese, Cabernet Sauvignon', type: 'Red' }, u = 'https://www.mondovino.nl/product/1163078011/carpineto-dogajolo-5-liter-2022';
      return {
        bleed: rvPick(dog, [{ url: u, title: 'Carpineto - Dogajolo 5 Liter 2022', content: 'Carpineto Dogajolo 5 Liter 2022. Excellente Brunello * Scoort uitzonderlijk 94 Decanter 2021 Decanter: 94 punten --- Understated but patently pretty. 95 Vinous 2021 Vinous: 95 punten' }]).map(x => x.critic),
        own: rvPick(dog, [{ url: u, title: 'Carpineto - Dogajolo 5 Liter 2022', content: 'Carpineto Dogajolo 2022 James Suckling 90 points. Bright cherry.' }]).map(x => x.critic + ' ' + x.score),
        clairet: wsWrongWine({ producer: 'La Freynelle', type: 'White' }, 'https://www.wine-searcher.com/find/la+freynelle+clairet+bordeaux+france/2025'),
        redblend: wsWrongWine({ producer: 'Maanschijn Herbarium Cape White', type: 'White' }, 'https://www.wine-searcher.com/find/maanschijn+herbarium+red+blend+walker+bay+cape+south+coast+western+africa/2023'),
        pinot: wsWrongWine({ producer: 'Domaine Saint-Remy', aGrape: 'Pinot Blanc', type: 'White' }, 'https://www.wine-searcher.com/find/ehrhart+dom+st+remy+pinot+gris+alsace+france/2008'),
        right: wsWrongWine({ producer: 'Domaine Du Villargeau Coteaux De Giennois Rouge', type: 'Red' }, 'https://www.wine-searcher.com/find/dom+de+villargeau+rouge+coteaux+du+giennois+upper+loire+france'),
        zero: wsAgg('Terra Alpina 0 Critic Reviews All ( ) 88 / 100 $ 15', '')
      };
    });
    ok('shop page: scores beside another vintage are not taken', X.bleed.length === 0, X.bleed); ok('shop page: the wine\'s own quote is kept', X.own.join() === 'James Suckling 90/100', X.own);
    ok('Wine-Searcher: other color rejected (clairet, red blend)', X.clairet === 'color' && X.redblend === 'color', X); ok('Wine-Searcher: other Pinot rejected', X.pinot === 'grape', X.pinot);
    ok('Wine-Searcher: the right wine is kept', X.right === '', X.right); ok('Wine-Searcher: 0 critic reviews gives no score', X.zero === null, X.zero);
    const WL = await p.evaluate(async () => {
      const homes = [wlHome({ aGrape: 'Pinot Noir', aRegion: 'Aloxe-Corton, Burgundy', aCountry: 'France' }), wlHome({ aGrape: 'Pinot Noir', aRegion: 'Santa Barbara', aCountry: 'USA' }), wlHome({ aGrape: 'Grenache, Syrah, Mourvèdre', aRegion: 'Chateauneuf Du Pape', aCountry: 'France' })];
      await loadLib('lib/jspdf.min.js'); const bl = await wineListPdf(ALL.slice(0, 9), 'grid'); const t = await bl.text();
      const d = wlData(ALL.slice(0, 9)), keys = Object.keys(d[0] || {});
      return { homes, pages: (t.match(/\/Type \/Page\b/g) || []).length, keys };
    });
    ok('Wine List: classic homes flagged', WL.homes[0] === 'Classic home of Pinot Noir' && WL.homes[1] === '' && WL.homes[2] === 'Classic home of Grenache', WL.homes);
    ok('Wine List: nine wines on one page', WL.pages === 1, WL.pages);
    ok('Wine List: only the aromas from the tasting note, no other notes or structure', !WL.keys.some(k => k !== 'aromas' && /aroma|flavor|acid|tannin|body|quality|score|guess|note/i.test(k)), WL.keys);
    // ---- white wines: the Tannin rail starts folded and opens on tap
    await p.click('#tabs [data-view="taste"]'); await p.waitForTimeout(300);
    const T = await p.evaluate(() => { show({ id: 'tan-test', type: 'White', color: 'Lemon' }, null); const f = !!document.querySelector('#f-tannin [data-open="tannin"]') && !document.querySelector('#f-tannin .rail');
      const need = STAGES().filter(s => s.t === 'Palate')[0].need.indexOf('tannin') < 0; show({ id: 'tan-test2', type: 'Red' }, null); const red = !!document.querySelector('#f-tannin .rail');
      show({ id: 'tan-test3', type: 'White' }, null); return { f, need, red }; });
    ok('white wine: Tannin folded and not required', T.f && T.need, T); ok('red wine: Tannin rail shown', T.red, T);
    await p.click('#f-tannin [data-open="tannin"]'); await p.waitForTimeout(200);
    ok('white wine: tapping Tannin opens the rail', await p.evaluate(() => !!document.querySelector('#f-tannin .rail')));
    // ---- v7.0 guide: every grape, blend and compare page builds; blends link to wines; games have one right answer
    const V7 = await p.evaluate(() => { atGrapes(); const bad = [], chk = (n, h) => { if (!h || h.length < 200 || /undefined|NaN|\[object/.test(h.replace(/<svg[\s\S]*?<\/svg>/g, ''))) bad.push(n); };
      ATLAS_GRAPES.forEach(g => chk(g.n, g2GrapeHTML(g.k))); GBL.forEach(b => chk(b.n, g2BlendHTML(b.k))); ['str', 'rip', 'tree'].forEach(m => chk(m, g3PageHTML(m))); chk('food', g2FoodPage());
      const q = []; ['ng', 'wi', 'bb', 'pp'].forEach(m => { for (let i = 0; i < 10; i++) { lnStart(m); LQ.qs.forEach(x => { if (x.opts.filter(o => o.ok).length !== 1 || new Set(x.opts.map(o => o.l)).size !== x.opts.length) q.push(m + ':' + x.name); }); } }); LQ = null;
      return { n: ATLAS_GRAPES.length, bad, q, gsm: g2WineBlends({ aGrape: 'Grenache, Syrah, Mourvèdre', aRegion: 'Barossa Valley', aCountry: 'Australia', type: 'Red' }), neb: g2WineBlends({ aGrape: 'Nebbiolo', aRegion: 'Barolo', aCountry: 'Italy', type: 'Red' }), tell: g3Tell({ key: 'nebbiolo', label: 'Nebbiolo' }, { key: 'pinot noir', label: 'Pinot Noir' }) }; });
    ok('Guide 7.0: all grape, blend, compare and food pages build', V7.n === 219 && !V7.bad.length, V7.bad); ok('Games: exactly one right answer each', !V7.q.length, V7.q); ok('Notebook: a GSM links to its blend, a Nebbiolo to none', V7.gsm[0] === 'srhone' && !V7.neb.length, V7); ok('Dashboard: the tell for Nebbiolo and Pinot Noir', /far higher tannin/.test(V7.tell));
    // ---- PDFs
    const pdf = await p.evaluate(async () => { await loadLib('lib/jspdf.min.js'); const a = await makePdf(ALL.slice(0, 3), 'Test'), d = await dashPdf(); const pages = async x => { const t = await (x.blob || x).text(); return (t.match(/\/Type \/Page\b/g) || []).length; }; return [await pages(a), await pages(d)]; });
    ok('tasting-note PDF builds', pdf[0] >= 1, pdf); ok('Dashboard PDF is two pages', pdf[1] === 2, pdf);
    // ---- the wine page and the Dashboard show their cards
    await p.click('#tabs [data-view="notebook"]'); await p.waitForTimeout(400); await p.click('#list .row >> nth=0'); await p.waitForTimeout(700);
    ok('wine page opens', await p.evaluate(() => document.getElementById('cardSheet').classList.contains('show')));
    await p.click('#cardClose'); await p.click('#tabs [data-view="dash"]'); await p.waitForTimeout(900);
    const cards = await p.evaluate(() => [...document.querySelectorAll('.db-card .db-eb')].map(e => e.textContent));
    ['Blind accuracy', 'Diploma coverage', 'Grapes', 'SAT habits'].forEach(c => ok('Dashboard card: ' + c, cards.indexOf(c) >= 0, cards)); ok('Structure calibration card removed', cards.indexOf('Structure calibration') < 0, cards);
    if (wines.length >= 6) ok('Quality calibration shows agreement over time', await p.evaluate(() => /Agreement over time/.test(($('db-quality-calibration') || {}).textContent || '')));
    await ctx.close();
  }
  await b.close(); server.close();
  console.log(fails ? fails + ' check(s) failed' : 'All checks passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
