import re,glob,json,os,sys,unicodedata
IDX={e[1].strip('-'):e for e in json.load(open('/home/claude/rules/idx.json'))}
_S=json.load(open('/home/claude/rules/sr.json')); DT={k.strip('-'):v[0] for k,v in _S.items()}
for k,e in IDX.items():
    m=re.search(r'du (\d\d)-(\d\d)-(\d{4})',e[2])
    if k not in DT and m: DT[k]=f'{m.group(3)}-{m.group(2)}-{m.group(1)}'
def norm(s): 
    s=''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn')
    return re.sub(r'[^a-z0-9]+',' ',s).strip()
def split():
    D=[]
    for f in glob.glob('/home/claude/rules/fr/*.txt'):
        i=os.path.basename(f)[:-4]; t=open(f,errors='ignore').read().replace('’',"'")
        t0=t; ms=[m.start() for m in re.finditer(r"(?m)^\s*I\s*[.°]?\s*[-–—―.]*\s*Nom des? (?:l.)?(?:la )?appellations?",t)]
        if not ms and re.search(r"appellation d.origine",t[:3000],re.I) and re.search('VIII',t): ms=[0]
        for k,p in enumerate(ms):
            e=ms[k+1] if k+1<len(ms) else len(t); c=t[p:e]
            nm=re.findall(r'[«"“]\s*([^»"”“]{2,60}?)\s*[»"”“]',c[:900])
            hd=t[max(0,p-1200):p]
            D.append(dict(id=i,wk=DT.get(i,'0'),n=[norm(x) for x in nm[:6]],hd=re.sub(r'\s+',' ',hd)[-500:],a=p,b=e))
    json.dump(D,open('/home/claude/rules/frdocs.json','w'),ensure_ascii=False); return D
def sec(c,n,nx):
    m=re.search(r"(?m)^\s*"+n+r"\s*[.°]?\s*[-–—―.]+\s*\S",c)
    if not m: return ''
    e=re.search(r"(?m)^\s*"+nx+r"\s*[.°]?\s*[-–—―.]+\s*\S",c[m.end():])
    return c[m.start():m.end()+e.start() if e else m.start()+9000]
def sq(x): return re.sub(r'\s+',' ',x).strip()
AB=[(r"supérieure ou égale à","≥"),(r"inférieure ou égale à","≤"),(r"(de|dans) l'encépagement","enc"),(r"La proportion (de l'ensemble )?(des |du |de )?",""),(r"hectolitres par hectare","hl/ha"),(r"de l'exploitation",""),(r"appellation d'origine contrôlée","AOC"),(r"titre alcoométrique volumique","TAV"),(r"cépages","cép"),(r"cépage","cép"),(r"l'année qui suit celle de la récolte","N+1"),(r"L'encépagement",'Enc')]
def ab(x):
    for a,b in AB: x=re.sub(a,b,x,flags=re.I)
    return x
def ex(d,cV=1100):
    t=open('/home/claude/rules/fr/'+d['id']+'.txt',errors='ignore').read().replace('’',"'"); c=t[d['a']:d['b']]
    ap=re.findall(r"(?:arrêté|décret n°[ \d-]*)\s*du\s*(\d+e?r?\s+\w+\s+20\d\d)",d['hd'])
    o=['## '+d['id'][:8]+' '+d['wk']+' '+str(ap[-2:])]
    o.append('T '+ab(sq(sec(c,'III','IV')))[:200])
    v=sec(c,'V','VI'); v=ab(sq(v)); v=re.sub(r'Publié au B.{0,60}20\d\d( \d+/\d+)?','',v); v=re.sub(r"(La conformité enc|Enc[^.]{0,30} est appréciée|enc est appréciée)[^.]*\.",'',v); v=re.sub(r"[^.;]*(clones?|matériel végétal|adaptation|convention)[^.;]*[.;]",'',v); j=v.find('Règles de proportion'); o.append('V '+(v[24:24+330]+' >> '+v[j+34:j+34+470] if j>0 else v[24:900]))
    vii=sec(c,'VII','VIII'); o.append('M '+('HAND ' if re.search('récolt[^.]{0,80}manuel|manuel[^.]{0,60}(récolt|vendang)',vii,re.I) else '')+re.sub(r'.*?(MINIMUM|minimum:?)','',ab(sq(vii[max(0,vii.lower().find('titre alcoom')-150):])),count=1)[:330] if 'titre alcoom' in vii.lower() else 'M '+('HAND ' if re.search('manuel',vii,re.I) else '')+ab(sq(vii))[-300:])
    r=sec(c,'VIII','IX'); i=r.lower().find('rendement'); o.append('R '+ab(sq(r[i:]))[95:330])
    ix=sec(c,'IX','X'); s=re.split(r'(?<=[.;:])\s+',sq(ix)); 
    o.append('E '+ab(' | '.join(x[:200] for x in s if re.search(r'assembl|jusqu.au|à partir du|élev(é|age)|mois|sucres ferment.*(inférieure|supérieure)|tirage',x,re.I) and not re.search('entrepositaire|charbon|copeaux|morceaux|capacité|pressoir|enrichiss|température|contrôl',x,re.I)))[:480])
    return '\n'.join(o)
def find(q):
    D=json.load(open('/home/claude/rules/frdocs.json')); q=norm(q)
    R=[d for d in D if q in d['n'][:3]]
    
    if q=='coteaux champenois': R=[d for d in D if d['id'].startswith('d3f134d5')]
    R.sort(key=lambda d:d['wk']); return R
if __name__=='__main__':
    if sys.argv[1]=='split': D=split(); print(len(D))
    else:
        for q in sys.argv[1:]:
            R=find(q); print('#####',q,[d['wk'] for d in R][-4:]); 
            if R: print(ex(R[-1]))
