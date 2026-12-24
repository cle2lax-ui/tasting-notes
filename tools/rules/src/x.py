import re,sys
# condensed extract: grapes (art 2), yields (art 4), aging/release (art 5), alcohol (art 6)
def load(n): 
    t=open('/home/claude/rules/it/txt/'+n+'.txt',errors='ignore').read().replace('’',"'")
    return re.sub(r'[ \t]+',' ',t)
def arts(t):
    ps=[(int(m.group(1)),m.start()) for m in re.finditer(r'(?im)^\s*art(?:icolo|\.)?\s*\.?\s*(\d+)\b',t)]
    d={}
    for k,(n,p) in enumerate(ps):
        e=ps[k+1][1] if k+1<len(ps) else len(t)
        if n not in d and n<=9: d[n]=t[p:e]
        elif n<=9 and len(d[n])<120: d[n]=t[p:e]
    return d
def sent(s,rx,cap):
    s=re.sub(r'\s*\n\s*',' ',s); L=re.split(r'(?<=[.;])\s+(?=[A-Z«“"0-9])',s); o=[]
    for x in L:
        if re.search(rx,x,re.I): o.append(x.strip()[:330])
    return ' | '.join(o)[:cap]
def show(n,c2=900,c4=700,c5=700,c6=700):
    t=load(n); d=arts(t)
    mods=re.findall(r'(\d{1,2}[./]\d{1,2}[./]\d{4})',t[:3500])
    g=[m for m in re.findall(r'(?:Modificato|Approvato|Provvedimento|Decreto|DM|D\.M\.)[^\n]{0,80}',t[:4000])][-2:]
    print('###',n,'|',' / '.join(x.strip()[:75] for x in g))
    print('2:',re.sub(r'\s+',' ',re.sub(r'(?i)^.*?base ampelografica','',d.get(2,''),flags=re.S))[:c2])
    a4=d.get(4,''); i=re.search(r'(?i)(resa|rese|produzione) massim|produzione (di|delle) uv|t/ha|tonnellate',a4)
    print('4:',re.sub(r'\s+',' ',a4[i.start():] if i else '')[:c4])
    print('5:',sent(d.get(5,''),r'(?:mes[ei]|ann[oi]|gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|settembre|ottobre|novembre|dicembre)\\b.*(?:invecch|affin|consum|commercio|appass|lievit)|(?:invecch|affin|consum|commercio|appass|lievit).*(?:mes[ei]|ann[oi]|gennaio|febbraio|marzo|aprile|maggio|giugno|settembre|ottobre|novembre)\\b',c5))
    a6=re.sub(r'titolo alcolometrico( volumico)?( totale)?( minimo)?','TAV',re.sub(r'\s+',' ',d.get(6,'')))
    print('6:',' ; '.join(re.findall(r'(?:[«“"][^»”"]{3,50}[»”"][^:;«“"]{0,40})?(?:colore|TAV)[^;«“"]{0,40}?\d+[,.]\d+ ?%?',a6))[:c6]) if 1 else print('6:',' ; '.join(re.sub(r'\s+',' ',x) for x in re.findall(r'(?is)(?:[«“"][^»”"\n]{3,60}[»”"][^:;]{0,50}:|)[^;\n]{0,60}titolo alcolometrico[^;]{0,110}?\d+[,.]\d+ ?%',d.get(6,'')))[:c6])
if __name__=='__main__':
    for a in sys.argv[1:]: show(a)
