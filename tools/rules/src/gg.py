exec(open('/home/claude/rules/mini.py').read().split("if __name__=='__main__'")[0])
def g(q,rom,rx,n=350,b=0):
    d=find(q)[-1]; NX={'III':'IV','V':'VI','VII':'VIII','VIII':'IX','IX':'X'}
    t=open('fr/'+d['id']+'.txt').read().replace('’',"'")[d['a']:d['b']]; t=re.sub(r'Publié au B[^\n]*','',t); s=sec(t,rom,NX[rom]) if rom!='*' else t
    x=ab(sq(s)); i=re.search(rx,x); print('>>',q,rom,x[max(0,i.start()-b):i.start()+n] if i else 'NO '+str(len(x))+x[:120])
