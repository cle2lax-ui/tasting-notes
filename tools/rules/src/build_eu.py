# Spain, Portugal, Austria, Germany, Hungary, Greece, England and Wales; run by build.py
import json,re,subprocess
B='/home/claude/rules/eu/'
MON='January February March April May June July August September October November December'.split()
def rd(p): return '\n'.join(open(B+x,errors='ignore').read() for x in p.split()) if p else ''
W={'one':'un|uno|uma?|ein|egy','two':'dos|dois|duas|zwei|kett|δύο|δυο','three':'tres|três|drei|három|τρία|τρεις|three','six':'seis|sechs|hat|έξι|six','nine':'nueve|nove|neun|nine','eight':'ocho|oito|acht','four':'cuatro|quatro','five':'cinco'}
SP={2:'dos|duas|dois|δύο|zwei',3:'tres|três|drei|τρία',4:'cuatro|quatro',5:'cinco|πέντε',6:'seis',10:'diez|dez',12:'doce|doze|δώδεκα',15:'quince',18:'dieciocho|δεκαοκτώ',24:'veinticuatro|vinte e quatro|dos años',30:'treinta',36:'treinta y seis|trinta e seis',48:'cuarenta y ocho',60:'sesenta',75:'',7500:'siete mil quinientos',12000:'doce mil',6500:'seis mil quinientos'}
def chk(i,bl,t,bad):
    T=re.sub(r'(?<=\d)[. ](?=\d{3}\b)','',t.replace('\u00a0',' ')); T=re.sub(r'(?<=\d)[’‘]\s?(?=\d)','.',T); T=re.sub(r'(?<=\d), (?=\d)',',',T)
    for b in bl:
        for n in re.findall(r'\d[\d,]*(?:\.\d+)?',b):
            v=(n.replace(',','') if re.search(r',\d{3}\b',n) else n).rstrip(','); f=float(v)
            c={v,v.replace('.',',')}
            if f==int(f): k=str(int(f)); c|={k,k+',0',k+',00',k+'.0',k+'.00',k[:-3]+'.'+k[-3:],k[:-3]+' '+k[-3:]}
            else: c|={v+'0',v.replace('.',',')+'0',v.replace('.','. '),v.rstrip('0')}
            ok=any(re.search(r'(?<![\d.,])'+re.escape(x)+r'(?!\d)',T) for x in c)
            if not ok and f==int(f) and SP.get(int(f)): ok=re.search(SP[int(f)],T,re.I)
            if not ok: bad.append((i,b,n))
def split(p): return [x for x in p if not x.startswith('NEW:')],[x[4:] for x in p if x.startswith('NEW:')]
def add(OUT,bad):
    def put(i,d,u,p,t):
        r,n=split(p); OUT[i]=dict(d=d,u=u,r=r,**({'n':n[0]} if n else {})); chk(i,r,t,bad)
    # Austria
    U={}
    for l in open(B+'at/idx.txt'):
        k,u=l.rstrip('\n').split('|'); U[k]='https://www.bmluk.gv.at'+u
    U['EisenbergA']='https://www.bmluk.gv.at/dam/jcr:93568321-4323-437d-ae96-d206eec1339c/Produktspezifikation_Eisenberg.pdf'; U['Vulkanland']=U['Vulkanland Steiermark_Produktspezifikation']
    AD={'Thermenregion':'February 18, 2025','Wagram':'February 24, 2025','EisenbergA':'February 24, 2025'}
    for l in open(B+'eu_at.txt'):
        p=l.rstrip('\n').split('|'); k=p[1]; put(int(p[0]),AD.get(k,'November 2026' if 'rev26' in k.lower() else 'June 2022'),U[k],p[2:],open(B+'at/'+k+'.txt').read())
    # Portugal
    PD={'Vinho-Verde':'January 2024','Bairrada':'December 2022','Beira-Interior':'February 2023','Dao':'March 2017','Setubal':'February 2017','Palmela':'February 2017','Alentejo':'March 2017','Bucelas':'February 2013','Madeira':'April 2012'}
    for l in open(B+'eu_pt.txt'):
        p=l.rstrip('\n').split('|'); k=p[1]; u='https://ec.europa.eu/geographical-indications-register/eambrosia-public-api/api/v1/attachments/11114' if k=='Madeira' else 'https://www.ivv.gov.pt/wp-content/uploads/2026/02/DO_'+k+'.pdf'
        put(int(p[0]),PD.get(k,'March 2013'),u,p[2:],open(B+'pt/'+k+'.txt',errors='ignore').read())
    # Spain
    M=json.load(open(B+'es_map.json'))
    X={'CAVA':('January 9, 2026','https://www.mapa.gob.es/es/alimentacion/temas/calidad-diferenciada/pliegodecondicionesdopcava_tcm30-564756.pdf','x/cavaD.txt'),'JUM':('February 24, 2025','https://www.mapa.gob.es/es/alimentacion/temas/calidad-diferenciada/jumilla_2023_03_21_tcm30-656751.pdf','x/jumB.txt'),'PRI':('April 2026','https://incavi.gencat.cat/content/dam/incavi/home/normativa/plecs-de-condicions-de-les-do-catalanes/do-priorat/PRIORAT_DOQ_ETIQUETATGE_canvis_juny_2026.pdf','x/pri26.txt')}
    for l in open(B+'eu_es.txt'):
        p=l.rstrip('\n').split('|'); k=p[1]
        if k in X: d,u,f=X[k]
        else:
            u=M[k]; m=re.search(r'_(20\d\d)_(\d\d)_(\d\d)',u); y,a,b=m.groups(); a,b=int(a),int(b)
            if a>12: a,b=b,a
            d=y if (a,b)==(1,1) else f'{MON[a-1]} {b}, {y}'; f='es/'+k+'.txt'
        t=rd(f)+(rd('es/5171.txt') if k=='517' else ''); put(int(p[0]),d,u,p[2:],t)
    ns={}; exec(open(B+'mk_rest.py').read(),ns)
    for i,t,d,u,s in ns['R']: put(i,d,u,s,rd(t) if t else ' '.join(s))
