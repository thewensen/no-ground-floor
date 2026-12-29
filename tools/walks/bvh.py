import numpy as np
def load(f):
    L=open(f).read().split('\n'); J=[];st=[];i=0;ch=0
    while 'MOTION' not in L[i]:
        t=L[i].split()
        if t and t[0] in('ROOT','JOINT'): J.append(dict(n=t[1],p=st[-1] if st else -1)); st.append(len(J)-1)
        elif t and t[0]=='End': J.append(dict(n=J[st[-1]]['n']+'_end',p=st[-1],c=[],at=ch)); st.append(len(J)-1)
        elif t and t[0]=='OFFSET': J[st[-1]]['o']=np.array(t[1:4],float)
        elif t and t[0]=='CHANNELS': J[st[-1]]['c']=t[2:]; J[st[-1]]['at']=ch; ch+=int(t[1])
        elif t and t[0]=='}': st.pop()
        i+=1
    n=int(L[i+1].split()[1]); dt=float(L[i+2].split()[2]); D=np.array([l.split() for l in L[i+3:i+3+n]],float)
    P={};R={}
    def rot(a,x):
        a=np.radians(a);c,s=np.cos(a),np.sin(a);o=np.zeros_like(a);u=np.ones_like(a)
        m={'X':[[u,o,o],[o,c,-s],[o,s,c]],'Y':[[c,o,s],[o,u,o],[-s,o,c]],'Z':[[c,-s,o],[s,c,o],[o,o,u]]}[x]
        return np.moveaxis(np.array(m),-1,0)
    G=[];X=[]
    for k,j in enumerate(J):
        r=np.tile(np.eye(3),(n,1,1)); t=np.tile(j['o'],(n,1))
        for q,c in enumerate(j['c']):
            v=D[:,j['at']+q]
            if 'pos' in c: t[:,'XYZ'.index(c[0])]=v
            else: r=r@rot(v,c[0])
        if j['p']<0: G.append(r);X.append(t)
        else: G.append(G[j['p']]@r); X.append(X[j['p']]+np.einsum('nij,nj->ni',G[j['p']],t))
        P[j['n']]=X[-1];R[j['n']]=G[-1]
    return P,R,dt,n
