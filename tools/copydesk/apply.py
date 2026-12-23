"""The Volume 1 copy desk (The Wine Learner), applied to the app's place text: placecontent.js and the prose columns of d3data.js.
Run after regenerating either file. Names, keys and the grape column are left alone, because the app matches on them."""
import json,re,subprocess,sys,os
H=os.path.dirname(os.path.abspath(__file__));TN=os.path.abspath(H+'/../..')+'/';sys.path.insert(0,H)
import desk1 as DK
def js(f,v): return json.loads(subprocess.run(['node','-e',f'global.window=global;const s=require("fs").readFileSync({json.dumps(TN+f)},"utf8");console.log(JSON.stringify(eval(s+";{v}")))'],capture_output=True,text=True,check=True).stdout)
D=js('d3data.js','D3G');P=js('placecontent.js','PLACE');NAMES={x for r in D['rows'] for x in r[1:5] if x}|set(D['countries'])
n=[0,0];LOG=[]
def d(t,c,first=True):
    n[0]+=1
    if not t or t in NAMES: return t
    DK.C0=c;o=t;ld=re.match(r'^[a-z]',t);t=DK.desk(t,first and not ld);t=re.sub(r'\s*\((?:D\d )?ch\.[^)]*\)','',t).rstrip(' ');t=re.sub(r'  +',' ',t)
    if o[:1].isupper() and t[:1].islower(): t=t[0].upper()+t[1:]
    if t!=o: n[1]+=1;LOG.append((c,o,t))
    return t
def src(s): return re.sub(r'\s*\bch\. ?[\d.,\s–&and-]+','',s).strip(' ·')
WD=dict(one=1,two=2,three=3,four=4,five=5,six=6,seven=7,eight=8,nine=9,ten=10)
def bars(t): return re.sub(r'\b('+'|'.join(WD)+r')(?= months?\b)',lambda m:str(WD[m[1]]),t)   # the app draws bars from these numbers
def walk(x,c,k=''):
    if isinstance(x,dict): return {a:(src(v) if a in('src','law_src','tag') and isinstance(v,str) else walk(v,c,a)) for a,v in x.items()}
    if isinstance(x,list): return [walk(v,c,k) for v in x]
    return (bars(d(x,c)) if k in('tiers','lees') else d(x,c)) if isinstance(x,str) else x
for c in P: P[c]=walk(P[c],c)
for r in D['rows']:
    c=D['countries'][r[0]]
    for i in(7,8,10,11,12): r[i]=d(r[i],c)
for k in('d4','d5'):   # not the aging rules: the app draws bars from their numbers
    if D.get(k):
        for i,v in D[k].items():
            c=D['countries'][D['rows'][int(i)][0]] if i.isdigit() else ''
            D[k][i]=walk(v,c)
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
s=open(TN+'placecontent.js',encoding='utf-8').read();i=s.index('var PLACE = ');j=s.index('\n',i);s=s[:i]+'var PLACE = '+J(P)+';'+s[j:]
s2=open(TN+'d3data.js',encoding='utf-8').read();L=s2.split('\n')
for q,l in enumerate(L):
    if l.startswith('var D3G = '): L[q]='var D3G = '+J({'countries':D['countries'],'rows':D['rows']})+';'
    for k in('d4','d5'):
        if l.startswith(f'D3G.{k} = '): L[q]=f'D3G.{k} = '+J(D[k])+';'
if '--write' in sys.argv: open(TN+'placecontent.js','w',encoding='utf-8').write(s);open(TN+'d3data.js','w',encoding='utf-8').write('\n'.join(L))
print('strings',n[0],'edited',n[1]);json.dump(LOG,open('/tmp/desklog.json','w'),ensure_ascii=False)
