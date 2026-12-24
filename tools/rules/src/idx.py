import re,glob,html,json
E=[]
for f in sorted(glob.glob('/home/claude/rules/bo/*.html')):
    h=open(f,errors='ignore').read()
    for li in re.split(r'<li data-etat',h)[1:]:
        m=re.search(r'href="[^"]*(document_administratif-[0-9a-f-]+)"[^>]*>([^<]*)',li)
        if not m: continue
        t=html.unescape(re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',li))).split('>',1)[-1].strip()
        if re.search(r'cahiers? des charges',t,re.I): E.append((f[-12:-5],m.group(1)[22:],t[:260]))
json.dump(E,open('/home/claude/rules/idx.json','w'),ensure_ascii=False)
print(len(E))
