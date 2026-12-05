import json,re,sys
rows=json.load(open('raw.json'))
C=[]; out=[]
# the workbook's Region column cuts some names off at 10 letters
FIX={'Northern A':'Northern Argentina','South Easte':'South Eastern Australia','Niederöste':'Niederösterreich','Northern C':'Northern Chile','Northern G':'Northern Greece','North Islan':'North Island','Northern P':'Northern Portugal','Western Ca':'Western Cape'}
def cl(s):
    s=(s or '').strip()
    return '' if s in ('—','-','–') else s
def area(s):
    s=re.sub(r'\s*\(continued\)$','',cl(s))
    if ' · ' in s: s=s.split(' · ')[-1]
    return s
for r in rows:
    c=r[0]
    if c not in C: C.append(c)
    reg,sub,ar=cl(r[1]),area(r[2]),area(r[3])
    reg=FIX.get(reg,reg); reg=re.sub(r'(?<= )(Of|And|The)(?= )',lambda m:m.group(1).lower(),reg)
    if sub==reg: sub=''
    if ar in (sub,reg): ar=''
    name=cl(r[4])
    m=re.match(r'^(.*?)\s*\(([^)]*)\)\s*$',name)
    base,alts=(m.group(1),[a.strip() for a in m.group(2).split(',')]) if m else (name,[])
    base=re.sub(r'\s+AOC$','',base); base=re.sub(r'^IGP\s+','',base)
    alts=[a for a in alts if a and a not in ('IGT',)]
    out.append([C.index(c),reg,sub,ar,base,alts,cl(r[5]),cl(r[6]),cl(r[7]),cl(r[8]),cl(r[9]),cl(r[10]),cl(r[11])])
src='/* D3 appellation guide: Steve\'s WSET Diploma D3 grids (901 appellations, 16 countries). Generated from Wine_Appellations_of_the_World_-_D3_Grids.xlsx; do not edit by hand.\n   Row: [country index, region, sub-region, sub-area, name, other names, level, climate, soil & terroir, main grapes, styles, D3 facts, benchmark producers] */\n'
src+='var D3G = {"countries":'+json.dumps(C,ensure_ascii=False)+',"rows":[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in out)+'\n]};\n'
open(sys.argv[1],'w').write(src)
print(len(out), len(src.encode()))
