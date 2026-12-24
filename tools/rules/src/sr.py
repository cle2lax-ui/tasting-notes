import json,subprocess,re,html,os
from concurrent.futures import ThreadPoolExecutor
N=[r[1] for r in json.load(open('names.json'))]+['Laudun','Côtes de Bordeaux','Rosé des Riceys','Saint-Julien','Moulis','Bourgogne']
def f(n):
    o='sr/'+n.replace('/','_')+'.html'
    if not os.path.exists(o) or os.path.getsize(o)<9000: subprocess.run(['curl','-sL','-m','60','-G','--data-urlencode','titre='+n,'-o',o,'https://info.agriculture.gouv.fr/boagri/recherche/resultat_recherche_rapide'])
with ThreadPoolExecutor(4) as e: list(e.map(f,N))
A={}
for n in N:
    h=open('sr/'+n+'.html',errors='ignore').read(); h=h[h.find('liste-resultat'):]
    for li in re.split(r'<li>',h)[1:]:
        m=re.search(r'document_administratif(-[0-9a-f-]{36})"[^>]*>([^<]*)</a></span>\s*du\s*(\d\d)-(\d\d)-(\d{4})',li)
        if not m or 'ahier' not in m.group(2): continue
        t=html.unescape(re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',li)))[:400]
        A[m.group(1)]=(f'{m.group(5)}-{m.group(4)}-{m.group(3)}',t)
json.dump(A,open('sr.json','w'),ensure_ascii=False)
have={x[:-4] for x in os.listdir('fr')}
new=[i for i in A if i.strip('-') not in have]; print(len(A),'new',len(new))
def g(i):
    p='/tmp/n'+i+'.pdf'; subprocess.run(['curl','-sL','-m','60','-o',p,f'https://info.agriculture.gouv.fr/boagri/document_administratif{i}/telechargement'])
    if os.path.exists(p) and open(p,'rb').read(4)==b'%PDF': subprocess.run(['pdftotext','-layout',p,'fr/'+i.strip('-')+'.txt'],stderr=subprocess.DEVNULL)
    else: print('bad',i,A[i][1][:120])
with ThreadPoolExecutor(4) as e: list(e.map(g,new))
for i in new: print(A[i][0],i[1:9],A[i][1][30:170])
