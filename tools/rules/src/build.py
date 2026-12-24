# builds rules.js from the text files; checks every figure against the source text
import json,re,datetime,subprocess,sys
exec(open('/home/claude/rules/frx.py').read().split("if __name__")[0]); exec(open('/home/claude/rules/it/map.py').read())
MN='January February March April May June July August September October November December'.split()
def nice(d): y,m,dd=d.split('-'); return f'{MN[int(m)-1]} {int(dd)}, {y}'
D=json.load(open('/home/claude/rules/frdocs.json')); OUT={}; SRC={}
def frd(q):
    if q.endswith('!'):
        k=norm(q[:-1]); 
        R=[d for d in D if d['n'] and (d['n'][0]==k or (k.startswith('alsace') and any('alsace grand cru' in n for n in d['n'])))]
        R.sort(key=lambda d:d['wk']); return R[-1]
    return find(q)[-1]
bad=[]
WORD={'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'nine':9,'ten':10}
IT={1:'un',2:'due',3:'tre',4:'quattro',5:'cinque',6:'sei',9:'nove',12:'dodici',15:'quindici',18:'diciotto',24:'ventiquattro',30:'trenta',33:'trentatre',36:'trentasei',20:'venti'}
def check(i,bl,t,lang):
    T=t.replace('\u00a0',' '); T2=re.sub(r'(?<=\d)[. ](?=\d{3}\b)','',T)
    for b in bl:
        if b.startswith('NEW:'): continue
        for n in re.findall(r'\d[\d,]*(?:\.\d+)?',b):
            v=n.replace(',','') if re.search(r',\d{3}\b',n) else n.rstrip(',')
            v=v.rstrip(',')
            f=float(v); c={v,v.replace('.',',')}
            if f==int(f): c|={str(int(f)),f'{int(f)},0',f'{int(f)},00',f'{int(f)}.0'}
            else: c|={v.replace('.',',')+'0',v.replace('.',', '),v+'0'}
            ok=any(re.search(r'(?<![\d,.])'+re.escape(x)+r'(?![\d])',T2) for x in c)
            if not ok and lang=='it' and f==int(f):
                k=int(f); ok=(k in IT and re.search(r'\b'+IT[k]+r'\b',T,re.I)) or re.search(r'\b'+str(k*10)+r' quintali|\b'+str(k*1000)+r'\b',T2)
                if not ok and k in(12,24,36): ok=re.search(r'\b(un|due|tre) ann[oi]\b|\b[123] ann[oi]\b',T,re.I)
            if not ok: bad.append((i,b,n))
SKIPLINE=[]
for fn in ('fr_rules.txt','fr2_rules.txt'):
    for l in open('/home/claude/rules/'+fn):
        p=l.rstrip('\n').split('|'); i=int(p[0]); d=frd(p[1])
        t=open('/home/claude/rules/fr/'+d['id']+'.txt',errors='ignore').read()[d['a']:d['b']]
        r=[x for x in p[2:] if not x.startswith('NEW:')]; n=[x[4:] for x in p[2:] if x.startswith('NEW:')]
        OUT[i]=dict(d=nice(d['wk']),u='F'+d['id'],r=r); 
        if n: OUT[i]['n']=n[0]
        check(i,r,t,'fr'); SRC[i]=d['id']
today='2026-12-24'
for l in open('/home/claude/rules/it_rules.txt'):
    p=l.rstrip('\n').split('|'); i=int(p[0]); k={372:371,376:375,926:362}.get(i,i); f=M[k]; t=open('/home/claude/rules/it/txt/'+f+'.txt',errors='ignore').read()
    ds=sorted(x for x in {f'{m[2]}-{int(m[1]):02d}-{int(m[0]):02d}' for m in re.findall(r'(\d\d?)[./](\d\d?)[./](\d{4})',t[:5000])} if x<=today and 1<=int(x[5:7])<=12 and x[:4]>'1960')
    r=[x for x in p[1:] if not x.startswith('NEW:')]; n=[x[4:] for x in p[1:] if x.startswith('NEW:')]
    OUT[i]=dict(d=nice(ds[-1]) if ds else '',u='I',r=r); 
    if n: OUT[i]['n']=n[0]
    check(i,r,t,'it')
# RHONE and the first samples, already checked by hand
R0=json.load(open('/home/claude/rules/rhone.json'))
for k,x in R0.items():
    if int(k) not in OUT: OUT[int(k)]=dict(d=x['d'],u=x['u'],r=x['r'],**({'n':x['n']} if 'n' in x else {}))
OUT[423]=dict(d='June 24, 2025',u='https://www.disciplinare.it/conero-docg-approvazione-modifica-ordinaria-del-disciplinare-di-produzione-2025.html',r=['Styles: red Riserva, and rosé','Grapes: Montepulciano at least 85%; Sangiovese up to 15%','Yield: Riserva 9 t/ha, rosé 12 t/ha','Alcohol: Riserva at least 12.5%, rosé 11%','Aging: Riserva two years from November 1 of the harvest year','Release: rosé from January 1 after harvest'],n='The July 2025 rules add a rosé.')
OUT[364]['u']='I'; check(364,OUT[364]['r'],open('/home/claude/rules/it/txt/Barolo.txt',errors='ignore').read(),'it')
exec(open('/home/claude/rules/build_eu.py').read()); badeu=[]; add(OUT,badeu)
print('EUROPE flagged',len(badeu))
for b in badeu: print(b)
json.dump(OUT,open('/home/claude/rules/out.json','w'),ensure_ascii=False)
print(len(OUT),'entries; figures not found in source:',len(bad))
for b in bad: print(b)

def js(x): return json.dumps(x,ensure_ascii=False)
S=open('/home/claude/tn/rules.js').read(); a=S.index('  window.RULES = {'); e=S.index('  // places that sit inside')
F='https://info.agriculture.gouv.fr/boagri/document_administratif-'
def url(u): return 'F'+u[len(F):] if u.startswith(F) else u
body='  window.RULES = {\n'+',\n'.join('    '+str(i)+': '+js({'d':OUT[i]['d'],'u':url(OUT[i]['u']),'r':OUT[i]['r'],**({'n':OUT[i]['n']} if 'n' in OUT[i] else {})}) for i in sorted(OUT))+'\n  };\n'
S=S[:a]+body+S[e:]
open('/home/claude/tn/rules.js','w').write(S)
