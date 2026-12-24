src=open('/home/claude/rules/build.py').read().split("for fn in ('fr_rules")[0]; exec(src)
R=json.load(open('/tmp/rhone.json')); d3=json.load(open('/tmp/d3.json'))
for i,x in R.items():
    k=x['u'][-36:]; 
    if d3[i][0]!='France': continue
    f='/home/claude/rules/fr/'+k+'.txt'; q={'945':'Muscat de Beaumes de Venise','171':'Beaumes de Venise'}.get(i,d3[i][1])
    F=find(q); t=open(f).read(); 
    if F: 
        d=F[-1]; t=open('/home/claude/rules/fr/'+d['id']+'.txt').read()[d['a']:d['b']]
        if d['id']!=k: print('NEWER?',i,q,d['id'][:8],d['wk'],'vs',k[:8])
    else: print('nofind',i,q)
    check(int(i),x['r'],t,'fr')
for b in bad: print(b)
# D3 yields vs rules
O=json.load(open('/home/claude/rules/out.json'))
for i,x in O.items():
    c,n,t,_=d3[i]; ys=set(re.findall(r'(\d\d(?:\.\d)?) ?hL/ha',t)); mine=set(re.findall(r'\b(\d\d(?:\.\d)?)\b(?: hL/ha|;| and| for|,|$)',' '.join(b for b in x['r'] if 'Yield' in b or 'hL/ha' in b)))
    tt=set(re.findall(r'\b(\d+(?:\.\d+)?) t/ha',' '.join(x['r']))); conv={str(round(float(a)*7,1)).rstrip('0').rstrip('.') for a in tt}|{str(round(float(a)*7)) for a in tt}
    m=ys-mine-conv
    if m: print('Y',i,n,'D3',sorted(ys),'| law',[b for b in x['r'] if 'ield' in b or 'hL' in b][:2])
