import re,sys
exec(open('map.py').read()); exec(open('x.py').read().split('def show')[0])
Q=r'[«“"]([^»”"“«]{3,60})[»”"]([^:;.«“"\n]{0,45})'
def al(s):
    o=[]
    for m in re.finditer(r'(?is)titolo\s+alcolometrico[^;]{0,120}?(\d+[,.]\d+|\d+) ?%',s):
        q=[x for x in re.finditer(Q,s[max(0,m.start()-600):m.start()])]
        nm=re.sub(r'\s+',' ',(q[-1].group(1)+q[-1].group(2))).strip() if q else ''
        o.append(nm[:45]+'='+m.group(1))
    return '; '.join(dict.fromkeys(o))
MO=r'\b(?:mes[ei]|ann[oi]|gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|settembre|ottobre|novembre|dicembre)\b'
KW=r'invecch|affin|consumo|commercio|appass|lievit'
def ag(s,cap):
    s=re.sub(r'\s*\n\s*',' ',s); o=[]
    for x in re.split(r'(?<=[.;])\s+(?=[A-Z«“"0-9])',s):
        if re.search(MO,x,re.I) and re.search(KW,x,re.I) and not re.search('Ministero|autorizz|deroga|Regione',x): o.append(x.strip()[:300])
    return ' | '.join(o)[:cap]
def sq(x): 
    x=re.sub(r'\s+',' ',x)
    for a,b in((r'denominazione di origine controllata( e garantita)?','DO'),(r'idone[ie] alla coltivazione',''),('Possono concorrere','+'),('uve provenienti da(i|gli)? vigneti','uve'),("nell'ambito aziendale",''),('composizione ampelografica','comp'),('a bacca','')): x=re.sub(a,b,x,flags=re.I)
    return x
def show(k,c2=600,c4=380,c5=520,c6=260):
    n=M[k]; 
    if n[0]=='=': print('##',k,n); return
    t=load(n); d=arts(t); y=sorted({m[-4:]+'-'+m[3:5]+'-'+m[:2] for m in re.findall(r'\d\d[./]\d\d[./]\d{4}',t[:4500])}); 
    print('##',k,n,'| last',y[-2:])
    print('G',sq(re.sub(r'(?is)^.*?ampelografica','',d.get(2,''),count=1)).strip()[:c2])
    a4=d.get(4,''); i=re.search(r'(?i)(resa|rese|produzione) massim|t/ha|tonnellate|resa (di )?uva',a4)
    print('Y',sq(a4[i.start():] if i else '--'+a4[:200])[:c4])
    print('A',ag(d.get(5,'')+' '+d.get(7,'') if len(d.get(5,''))>50 else t,c5))
    print('L',al(d.get(6,''))[:c6])
if __name__=='__main__':
    for a in sys.argv[1:]: show(int(a))
