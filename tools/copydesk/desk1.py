"""Copy desk for Volume 1: The New Yorker pass. Applied to every text node of the stream and to photo captions."""
import re, os, html
D = os.path.dirname(os.path.abspath(__file__)) + '/'
NUM = dict(zip('1 2 3 4 5 6 7 8 9 10'.split(), 'one two three four five six seven eight nine ten'.split()))
def lines(f): return [l.rstrip('\n') for l in open(D + f, encoding='utf-8')] if os.path.exists(D + f) else []
FIX = []; SER = []; USED = set(); C0 = os.environ.get('COUNTRY', '')
def load():
    global FIX, SER
    FIX = [tuple(l.split(' => ', 1)) for l in lines('desk_fix.txt') if ' => ' in l]
    SER = [l for l in lines('desk_ser.txt') if l and len(re.findall(r'\b(?:and|or)\b', l)) < 2]
CAP = lambda m, s: s[0].upper() + s[1:] if m[0][0].isupper() else s
DIR = re.compile(r"\b(north|south)-(east|west)(ern|erly|erlies)?\b(?!-facing)", re.I)
def mech(t):
    t = t.replace('…', '…')
    t = re.sub(r"(?<=\w)'(?=\w)|(?<=s)'(?=[\s,.;)]|$)", '’', t); t = re.sub(r'"([^"]*)"', r'“\1”', t)
    t = re.sub(r'\s*\bch\. ?\d[\d.]*(?:(?:[–-]|, | and )\d[\d.]*)*', '', t)
    t = re.sub(r'\b(D\d)(?: · \1)+', r'\1', t)
    t = re.sub(r'≥\s?(?=[\d€$])', 'at least ', t); t = re.sub(r'≤\s?(?=[\d€$])', 'at most ', t)
    t = re.sub(r'\bc\. ?(?=\d)', 'about ', t); t = re.sub(r'~\s?(?=[\d$€N])', 'about ', t)
    t = re.sub(r'(?<![\w(])(\d[\d,.]*(?:–\d+)?(?: ?%)?)\+(?=[\s),;.–]|$)', r'more than \1', t); t = re.sub(r'\((\d[\d,.]*%?)\+', r'(more than \1', t)
    t = re.sub(r'\b([Mm])edium ?\(\+\)', r'\1edium-plus', t); t = re.sub(r'\bmedium ?\([–−-]\)', 'medium-minus', t)
    t = re.sub(r'\bincl\.', 'including', t); t = re.sub(r'\be\.g\.,? ', 'for example, ', t); t = re.sub(r'\bi\.e\.,? ', 'that is, ', t); t = re.sub(r'\bvs\.?(?= )', 'versus', t)
    t = re.sub(r'\b[Mm]in\.? (?=[\d€$])', lambda m: 'Minimum ' if m[0][0] == 'M' else 'minimum ', t); t = re.sub(r'\b[Mm]ax\.? (?=[\d€$])', lambda m: 'Maximum ' if m[0][0] == 'M' else 'maximum ', t)
    t = re.sub(r'\b([Mm])ax\.? (?=[a-z])', r'\1aximum ', t); t = re.sub(r'\b([Mm])in\.? (?=[a-z])', r'\1inimum ', t); t = re.sub(r'(\d(?: ?%| hL/ha)?) (min|max)\b\.?', lambda m: m[1] + (' minimum' if m[2] == 'min' else ' maximum'), t)
    t = re.sub(r'\bCinsaut\b', 'Cinsault', t).replace('Catalunya', 'Catalonia')
    t = re.sub(r'\b[Cc]o-op(erative)?(s)?\b', lambda m: CAP(m, 'coop' + (m[1] or '') + (m[2] or '')), t)
    t = re.sub(r'\b[Ss]ub-(regions?|regional|zones?|areas?|appellations?|districts?)\b', lambda m: CAP(m, 'sub' + m[1]), t)
    t = DIR.sub(lambda m: m[1] + m[2].lower() + (m[3] or '').lower(), t); t = re.sub(r'\b(north|south)-(east|west)-facing', r'\1\2-facing', t, flags=re.I)
    t = re.sub(r'\bSouth West France\b', 'Southwest France', t)
    t = re.sub(r'\b([Aa])geing\b', r'\1ging', t); t = re.sub(r'\bgrey(?=\b|wacke)', 'gray', t); t = re.sub(r'\bGrey(?=\b|wacke)', 'Gray', t)
    t = t.replace('over-ripe', 'overripe').replace('non-vintage', 'nonvintage').replace('Non-vintage', 'Nonvintage').replace('semi-arid', 'semiarid').replace('semi-sweet', 'semisweet').replace('age-worthy', 'ageworthy').replace('non-local', 'nonlocal').replace('non-contiguous', 'noncontiguous').replace('non-botrytized', 'nonbotrytized').replace('Programme', 'Program')
    t = re.sub(r'\b[Ff]ull-MLC\b', 'full malolactic conversion', t); t = re.sub(r'\bMLC\b', 'malolactic conversion', t); t = re.sub(r'\bNSW\b', 'New South Wales', t); t = re.sub(r'\bNZ\b(?!\$)', 'New Zealand', t)
    t = t.replace('and/or', 'or').replace('vines/ha', 'vines per hectare'); t = re.sub(r'(\d,\d{3})/ha\b', r'\1 per hectare', t)
    t = re.sub(r'(?<=\d)-(?=\d)', '–', t); t = re.sub(r'\b(a) (herbal|hour)', r'an \2', t)
    t = re.sub(r'(?<![\d–.,$€/-])\b([1-9]|10) (?=(?:years?|months?|weeks?|days?|in (?:wood|oak))\b)', lambda m: NUM[m[1]] + ' ', t)
    t = re.sub(r"\b([\w–]+) (years|months) aging\b", r'\1 \2’ aging', t); t = re.sub(r'(?<=\d) ?– ?(?=\d)', '–', t)
    t = re.sub(r'(?:about |up to )more than', lambda m: 'more than', t); t = re.sub(r'more than 100-year-old', 'century-old', t)
    t = re.sub(r"\bCh\. (?=[A-ZÀ-Ý]|d[’']|de |du |des |la |le )", 'Château ', t); t = re.sub(r'\bDom\. (?=[A-ZÀ-Ý])', 'Domaine ', t); t = re.sub(r'\bGewurz\.', 'Gewurztraminer', t)
    t = re.sub(r'\bavg\b\.?', 'average', t); t = re.sub(r'(?<=\d) per ?cent\b', '%', t).replace(' %', '%')
    t = re.sub(r'\bNV\b', 'nonvintage', t); t = re.sub(r'\bPloughing', 'Plowing', t); t = re.sub(r'\bploughing', 'plowing', t)
    t = re.sub(r'(?<=[\d.]) ?bn\b', ' billion', t); t = re.sub(r'(?<=[\d.]) ?m (?=hL|ha\b|bottles|t\b|L\b)', ' million ', t); t = re.sub(r'(?<=[$€]\d)(\d*\.?\d*) ?m\b', r'\1 million', t); t = re.sub(r'(?<=\d\.\d) m\b(?=[;,. ]|$)', ' million', t)
    t = re.sub(r'\b([Pp]remier|[Gg]rand)s crus\b(?! class)', r'\1 crus', t); t = re.sub(r'\b(Premier|Grand)s Crus\b(?! Class)', r'\1 Crus', t)
    t = re.sub(r'Xarel-lo', 'Xarel·lo', t); t = re.sub(r'‘([^’‘]{2,40})’', r'“\1”', t); t = re.sub(r'(”)([,.])', r'\2\1', t)
    t = re.sub(r'\bS\b/SE|\bS/SE\b', 'south- and southeast', t); t = re.sub(r'\bE/SE\b', 'east- and southeast', t); t = re.sub(r'\bS/SW\b', 'south- and southwest', t); t = re.sub(r'\bS/E\b', 'south- and east', t)
    t = re.sub(r'\b(NE|NW|SE|SW|N|S|E|W)-facing', lambda m: {'NE':'northeast','NW':'northwest','SE':'southeast','SW':'southwest','N':'north','S':'south','E':'east','W':'west'}[m[1]] + '-facing', t)
    t = re.sub(r'(?<=[a-zà-ÿ)]) \+ (?=[A-Za-zÀ-ý])', ' and ', t); t = re.sub(r'(\d(?:\.\d)?)–?(\d*)×(?= )', lambda m: m[1] + ('–' + m[2] if m[2] else '') + ' times', t)
    t = re.sub(r'(?<=[a-zà-ÿ]) ?→ ?(?=[A-Za-zÀ-ý])', ', then ', t); t = re.sub(r'> ?(?=\d)', 'more than ', t); t = re.sub(r'(?<![A-Za-z])< ?(?=\d)', 'under ', t)
    t = re.sub(r'\bAug–Sep\b', 'August–September', t); t = re.sub(r'\bAug–Oct\b', 'August–October', t); t = re.sub(r'\bApr–May\b', 'April–May', t); t = re.sub(r'\bSep–Oct\b', 'September–October', t)
    t = re.sub(r'\bU\.K\.', 'UK', t); t = re.sub(r'\bU\.S\.(?=–)', 'US', t)
    t = re.sub(r'(?<!Alto )\bPiemonte\b(?! (?:DOC|Moscato|Brachetto))', 'Piedmont', t); t = re.sub(r'\bCarmenere\b', 'Carmenère', t)
    t = t.replace('Sémillon', 'Semillon') if C0 == 'Australia' else re.sub(r'\bSemillon\b', 'Sémillon', t)
    if C0 not in ('Germany', 'Austria'): t = t.replace('Gewürztraminer', 'Gewurztraminer')
    t = re.sub(r'\btufa\b', 'tuff', t) if C0 == 'Italy' else t
    t = re.sub(r'\b(SE|SW|NE|NW) (?=slopes?\b|winds\b)', lambda m: {'NE':'northeast','NW':'northwest','SE':'southeast','SW':'southwest'}[m[1]] + ' ', t)
    t = re.sub(r'south/southeast', 'south- and southeast-facing', t); t = re.sub(r'PDO/PGI', 'PDO and PGI', t); t = re.sub(r'AOC / AOP', 'AOC (AOP)', t); t = re.sub(r'Syrah/Mourvèdre', 'Syrah and Mourvèdre', t); t = t.replace('Puligny / Chassagne', 'Puligny–Chassagne')
    t = re.sub(r'Organic & natural', 'Organic and natural', t); t = re.sub(r'\s+(?=[.,;:](?:\s|$))', '', t); t = re.sub(r'(?<=\S)\s{2,}(?=\S)', ' ', t); t = t.replace('INDIAN OCEAN', 'Indian Ocean').replace('(D5)', '').replace('  ', ' ')
    t = re.sub(r'(\d[\d,.]*)–(\d[\d,.]*) m ?\+', r'\1 to more than \2 m', t); t = re.sub(r'(?<![\d,.])(\d[\d,.]*) m ?\+', r'more than \1 m', t); t = t.replace('over more than', 'over').replace('to more than more than', 'to more than').replace('at more than', 'above'); t = re.sub(r'(?<=, )about about', 'about', t).replace('about about', 'about').replace('more than more than', 'more than')
    return t
LOW = re.compile(r'(?<=[a-zà-ÿ0-9)%”]\. )(about|at least|at most|more than|under|over|minimum|maximum)(?= [\d€$])')
def upfirst(t):
    return re.sub(r'^(\s*)(at least|at most|about|more than|minimum|maximum|one|two|three|four|five|six|seven|eight|nine|ten)\b', lambda m: m[1] + m[2][0].upper() + m[2][1:], t)
def desk(t, first=True):
    if not re.search(r'[A-Za-z~≥≤]', t): return t
    t = mech(t)
    for s in SER:
        if s in t: t = t.replace(s, re.sub(r'^(.*\S) (and|or|plus) ', r'\1, \2 ', s))
    for i, (a, b) in enumerate(FIX):
        if a in t: t = t.replace(a, b); USED.add(i)
    t = LOW.sub(lambda m: m[1][0].upper() + m[1][1:], t)
    return upfirst(t) if first else t
TN = re.compile(r'(<script.*?</script>|<style.*?</style>|<svg.*?</svg>|<[^>]+>)', re.S)
def desk_html(h):
    out = []; prev = ''; last = ''
    for p in TN.split(h):
        if p.startswith('<') or not p.strip(): out.append(p); prev = p if p.startswith('<') else prev; continue
        if html.unescape(p).strip() in ('Catalunya', 'Piemonte') and re.match(r'<(h2|span>|b class="cn")', prev): out.append(p); prev = ''; continue
        # a text node opening a cell, item or block may start with a capital
        block = bool(re.match(r'<(li|td|dd|p|div|h\d|b>|span class="cs")', prev))
        if last.endswith('.') and prev.startswith('</b'): block = True
        q = desk(html.unescape(p), block); last = q.rstrip(); out.append(html.escape(q, quote=False)); prev = ''
    return ''.join(out)
def name(n): return mech(n)
HEAD = re.compile(r'data-head="([^"]*)"')
CH = {'+112m': '€112M', '+87m': '€87M', '+61m': '€61M', 'CdR Villages': 'Villages', '+ named village': 'Named village', 'Supermkts': 'Supermarkets', 'Co-ops': 'Coops', 'CONTINENTAL · ~400 KM INLAND': 'CONTINENTAL · 400 KM INLAND',
      '← spring arrives ≥2 weeks earlier here than in Sancerre': '← spring arrives at least two weeks earlier here than in Sancerre', 'Chenin · Cab Franc · Sauvignon': 'Chenin · Cabernet Franc · Sauvignon',
      '1000': '1,000', '80%+': '80%', 'Rest of US': 'Rest of USA', '25.8 m L': '25.8 million L', '150 m L': '150 million L'}
def chart(m):
    def one(t):
        x = html.unescape(t[2]); x = CH.get(x.strip(), x)
        k = re.fullmatch(r'([\d.]+)k (ha|hL)', x)
        if k: x = f'{int(float(k[1]) * 1000):,} {k[2]}'
        return t[1] + html.escape(x, quote=False)
    return re.sub(r'(<text[^>]*>)([^<]*)', one, m[0])
def stream(h):
    h = HEAD.sub(lambda m: 'data-head="' + html.escape(desk_html(html.unescape(m[1]))) + '"', h)
    h = re.sub(r'<span class="src">(D\d)[^<]*?(?:· (D\d)[^<]*)?</span>', lambda m: f'<span class="src">{m[1]}</span>' + (f'<span class="src">{m[2]}</span>' if m[2] and m[2] != m[1] else ''), h)
    h = desk_html(h)
    h = re.sub(r'<svg class="(?!gmap).*?</svg>', chart, h, flags=re.S)
    # punctuation inside quotation marks even where the mark sits in its own tag
    return h
load()
