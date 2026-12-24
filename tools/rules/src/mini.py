import sys,re
exec(open('/home/claude/rules/frx.py').read().split("if __name__")[0])
def mini(q,vv=260,vp=330):
    R=find(q)
    if not R: print('#',q,'NONE'); return
    d=R[-1]; t=open('/home/claude/rules/fr/'+d['id']+'.txt',errors='ignore').read().replace('’',"'"); c=t[d['a']:d['b']]
    c=re.sub(r'Publié au B[^\n]*','',c); c=re.sub(r'\n\s*\d+(\s*/\s*\d+)?\s*\n','\n',c)
    P=[]
    T=ab(sq(sec(c,'III','IV'))); T=re.sub(r'^.*?(L.AOC|Les AOC|réservée)','',T,count=1); P.append('T'+T[:170])
    v=ab(sq(sec(c,'V','VI'))).replace('Les cép accessoires sont autorisés uniquement en mélange de plants dans les vignes. Leur proportion totale est limitée à 15 % au sein de chaque parcelle.','ACC15%').replace('- cép accessoires : chardonnay B, pinot blanc B, pinot gris G.','ACC=chard/pb/pg'); v=re.sub(r"[^.;]*(clones?|matériel végétal|adaptation|convention|conformité)[^.;]*[.;]",'',v)
    v=re.sub(r"(sont issus des cép suivants ?:?|Les vins|cép principaux ?:?|Encépagement)",lambda m:{'Les vins':'','Encépagement':''}.get(m.group(0),'PR' if 'principaux' in m.group(0) else ':'),v)
    j=v.find('Règles de proportion'); P.append('V'+(re.sub(r'^.*?ment ','',v,count=1)[:vv]+(' >>'+v[j+33:j+33+vp] if j>0 else '')))
    vii=sec(c,'VII','VIII'); m7=ab(sq(vii)); i=m7.find('TAV'); 
    P.append('M '+('HAND ' if re.search('récolt[^.]{0,80}manuel|manuel[^.]{0,60}(récolt|vendang)',m7,re.I) else '')+' '.join(re.findall(r"[^.;:]{0,60}?1?\d(?:, ?\d+)? ?%",m7))[-260:])
    r=ab(sq(sec(c,'VIII','IX'))); r=re.sub(r"visé à l'article D\. 645-7 du code rural et de la pêche maritime",'',r); i=r.find('endement est fixé'); 
    if i<0: i=r.lower().find('rendement')
    if 'RENDEMENT BU' in r[:700].upper() and 'fixé à' not in r[:120]:
        k=r.upper().find('RENDEMENT BUTOIR',r.find('sont fixés')if 'sont fixés' in r else 0); k=k if k>0 else i; r2=r[k+16:k+16+230]
    else: r2=r[i+17:i+17+190]
    r2=re.sub(r"\d°\s*-?\s*(Entrée|Rendement butoir).*",'',re.sub(r'\(hl/ha\)|COULEUR DES VINS|\(hectolitres par hectare\)','',r2)); P.append('R'+re.sub(r'\s+',' ',r2))
    ix=sq(sec(c,'IX','X')); s=re.split(r'(?<=[.;])\s+',ix); o=[]
    for x in s:
        if re.search(r"élev(é|age).{0,60}(jusqu|mois|durée)|(marché|consommateur).{0,120}à partir du|à partir du.{0,90}(marché|consomm)|assembl.*%|%.*assembl|majoritair|sur lies|tirage.{0,60}mois|sucres ferment.{0,60}supérieure|passerill|surmatur",x,re.I) and not re.search('adaptation|copeaux|analyse|article D. 645-18',x): 
            m=re.search(r"(marché|consommateur).{0,160}?(à partir du .{0,60})",x)
            if m: o.append('MKT '+ab(m.group(2))[:62]+(' ['+ab(x)[:60]+']' if 'vins blancs' in x or 'rouges' in x else ''))
            else: o.append(re.sub(r"^.*?(Elevage|élevage -|cép) ?-? ?",'',ab(x),count=1)[:150] if len(x)>170 else ab(x))
    P.append('E '+' | '.join(o)[:400])
    print('#',q,d['id'][:8],d['wk'],'\n'.join([''] + P))
if __name__=='__main__':
    for q in sys.argv[1:]: mini(q)
