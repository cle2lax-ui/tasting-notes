import json,subprocess,os,time
from concurrent.futures import ThreadPoolExecutor
E=json.load(open('/home/claude/rules/idx.json')); ids=[]
for e in sorted(E,reverse=True):
    if e[1] not in ids: ids.append(e[1])
def f(i):
    t=i.strip('-')+'.txt'; p=i.strip('-')+'.pdf'
    if os.path.exists(t): return
    for k in range(3):
        subprocess.run(['curl','-sL','-m','60','-o',p,f'https://info.agriculture.gouv.fr/boagri/document_administratif{i}/telechargement'])
        if os.path.exists(p) and open(p,'rb').read(4)==b'%PDF':
            subprocess.run(['pdftotext','-layout',p,t],stderr=subprocess.DEVNULL); os.remove(p); return
        time.sleep(1.5)
    if os.path.exists(p): os.rename(p,p+'.bad')
with ThreadPoolExecutor(6) as e:list(e.map(f,ids))
print('done')
