# Fits free human models (MakeHuman, CC0) into one shared set of points: every body has the same points in other places,
# so two bodies can be mixed into a new person. Writes out/raw.npz.
import numpy as np, json, gzip, glob, sys
CC='/tmp/mh/an/anny/data/mpfb2/'; MH='/tmp/mh/x/usr/share/makehuman/data/'
base=[]; 
for l in open(CC+'3dobjs/base.obj'):
    if l.startswith('v '): base.append([float(v) for v in l.split()[1:4]])
base=np.array(base)
z=np.load(MH+'3dobjs/base.npz',allow_pickle=True); FV=z['fvert']; FU=z['fuvs']; UV=z['texco']; GI=z['group']
G=b''.join(z['fgstr'].tolist()).decode(); ix=z['fgidx'].tolist(); GN=[G[a:b] for a,b in zip(ix,ix[1:]+[len(G)])]
assert np.abs(base-z['coord']).max()<.02, np.abs(base-z['coord']).max()
_t={}
def target(n):
    if n not in _t:
        I=[];D=[]
        for l in gzip.open(CC+'targets/'+n+'.target.gz','rt'):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); I.append(int(a[0])); D.append([float(v) for v in a[1:4]])
        _t[n]=(np.array(I,int),np.array(D).reshape(-1,3))
    return _t[n]
def human(sex,age,race,muscle,weight,height,face):
    V=base.copy()
    def add(n,w):
        if abs(w)<1e-4: return
        i,d=target(n); V[i]+=d*w
    A={'child':0,'young':0,'old':0}
    if age<25: t=max(0,(age-11)/14); A['child']=1-t; A['young']=t
    else: t=(age-25)/65; A['young']=1-t; A['old']=t
    tri=lambda v,lo,mid,hi:{lo:max(0,1-2*v),mid:1-abs(2*v-1),hi:max(0,2*v-1)}
    M=tri(muscle,'minmuscle','averagemuscle','maxmuscle'); W=tri(weight,'minweight','averageweight','maxweight')
    for a,wa in A.items():
        if not wa: continue
        for r,wr in race.items(): add(f'macrodetails/{r}-{sex}-{a}',wa*wr)
        for m,wm in M.items():
            for q,wq in W.items():
                add(f'macrodetails/universal-{sex}-{a}-{m}-{q}',wa*wm*wq)
                add(f'macrodetails/height/{sex}-{a}-{m}-{q}-'+('maxheight' if height>0 else 'minheight'),wa*wm*wq*abs(height))
    for n,w in face.items():
        for s in (('l-','r-') if n.split('/')[1].startswith('*') else ('',)): add(n.replace('*',s),w)
    return V
C,Af,As='caucasian','african','asian'
F=lambda **k:{a.replace('__','/').replace('_','-').replace('xx','*'):v for a,v in k.items()}
f=lambda s:{a.split(':')[0]:float(a.split(':')[1]) for a in s.split()}
BODIES=[
 ('m',24,{C:.7,As:.3},.55,.42,.2,f('nose/nose-hump-incr:.3 chin/chin-width-incr:.3 head/head-oval:.4 eyes/*eye-scale-incr:.2')),
 ('m',38,{C:1},.6,.62,.35,f('nose/nose-scale-vert-incr:.4 nose/nose-hump-incr:.6 chin/chin-prominent-incr:.4 head/head-rectangular:.6 forehead/forehead-scale-vert-incr:.3')),
 ('m',52,{C:.6,As:.1,Af:.3},.4,.85,-.15,f('head/head-round:.6 neck/neck-double-incr:.6 nose/nose-width1-incr:.5 cheek/*cheek-volume-incr:.6 ears/*ear-scale-incr:.3')),
 ('m',74,{C:1},.3,.3,-.1,f('nose/nose-scale-vert-incr:.5 nose/nose-point-down:.4 cheek/*cheek-volume-decr:.5 ears/*ear-scale-incr:.7 ears/*ear-lobe-incr:.6 head/head-invertedtriangular:.4 eyes/*eye-bag-incr:.6')),
 ('m',31,{Af:1},.62,.5,.3,f('head/head-oval:.4 chin/chin-width-incr:.2 mouth/mouth-scale-horiz-incr:.2 cheek/*cheek-bones-incr:.4')),
 ('m',44,{As:1},.45,.52,-.05,f('head/head-square:.4 cheek/*cheek-bones-incr:.5 nose/nose-width2-incr:.2')),
 ('f',23,{C:.6,Af:.4},.45,.42,.05,f('head/head-oval:.5 eyes/*eye-scale-incr:.35 mouth/mouth-scale-vert-incr:.2')),
 ('f',36,{C:1},.45,.55,.15,f('nose/nose-hump-incr:.25 nose/nose-scale-vert-incr:.2 chin/chin-prominent-incr:.2 head/head-diamond:.4 cheek/*cheek-bones-incr:.4')),
 ('f',58,{C:.8,As:.2},.35,.8,-.25,f('head/head-round:.6 cheek/*cheek-volume-incr:.5 neck/neck-double-incr:.5 nose/nose-point-up:.3')),
 ('f',76,{C:.7,As:.3},.3,.35,-.5,f('cheek/*cheek-volume-decr:.4 eyes/*eye-bag-incr:.5 nose/nose-point-down:.3 ears/*ear-lobe-incr:.6 head/head-invertedtriangular:.3')),
 ('f',29,{Af:1},.5,.5,.2,f('head/head-oval:.5 cheek/*cheek-bones-incr:.5 eyes/*eye-scale-incr:.2')),
 ('f',40,{As:1},.4,.42,-.2,f('head/head-oval:.4 cheek/*cheek-bones-incr:.3 chin/chin-width-decr:.2')),
 ('m',11,{C:.6,Af:.4},.45,.45,0,f('eyes/*eye-scale-incr:.2')),
 ('f',11,{C:.3,As:.7},.45,.45,-.1,f('eyes/*eye-scale-incr:.2')),
]
TALL=[1.78,1.86,1.72,1.70,1.84,1.71,1.66,1.73,1.60,1.55,1.75,1.61,1.42,1.38]
# ---- skeleton weights
RW=json.load(open(CC+'rigs/standard/weights.game_engine.json'))['weights']; RIG=json.load(open(CC+'rigs/standard/rig.game_engine.json')); RIG=RIG.get('bones',RIG)
BN=list(RW); BI={n:i for i,n in enumerate(BN)}; W=np.zeros((len(base),len(BN)))
for n,L in RW.items():
    if L: a=np.array(L); W[a[:,0].astype(int),BI[n]]=a[:,1]
none=W.sum(1)<1e-6; bodyi=np.arange(13380); from_=np.where(none)[0]
for i in from_: # helpers without weights take those of the nearest skin
    W[i]=W[bodyi[np.argmin(((base[bodyi]-base[i])**2).sum(1))]]
W/=W.sum(1,keepdims=True)
joint={n:np.unique(FV[GI==i]) for i,n in enumerate(GN) if n.startswith('joint')}
cube=lambda V,n:V[joint[n]].mean(0)
def rot(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def axr(ax,t):
    ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def pose(V): # arms down by the sides, fingers a little bent. gives a (R, t) per bone
    P={n:(np.eye(3),np.zeros(3)) for n in BN}; J={}
    for s,k in (('l',1),('r',-1)):
        sh,el,wr=(cube(V,f'joint-{s}-{q}') for q in ('shoulder','elbow','hand')); fi=cube(V,f'joint-{s}-finger-3-1')
        R1=rot(el-sh,np.array([k*.13,-1,-.03])); el2=R1@(el-sh)+sh; R2=rot(R1@(wr-el),np.array([k*.05,-1,.13]))@R1; wr2=R2@(wr-el)+el2; R3=rot(R2@(fi-wr),np.array([k*-.02,-1,.10]))@R2
        th=R3@(cube(V,f'joint-{s}-finger-1-2')-wr); 
        want=np.array([-k*.35,0,1.]); h=th.copy(); h[1]=0; a=np.arctan2(np.cross(h,want)[1],h@want); R3=axr(np.array([0,1.,0]),np.clip(a,-1,1)*.8)@R3 # palms face in
        def put(b,R,o,o2): P[b]=(R,o2-R@o)
        put('upperarm_'+s,R1,sh,sh); put('lowerarm_'+s,R2,el,el2); put('hand_'+s,R3,wr,wr2)
        put('clavicle_'+s,np.eye(3),sh,sh)
        palm=R3@(cube(V,f'joint-{s}-finger-2-1')-cube(V,f'joint-{s}-finger-5-1'))
        for i,n in enumerate(('thumb','index','middle','ring','pinky')):
            R,o,o2=R3,wr,wr2
            for q in range(3):
                j=cube(V,f'joint-{s}-finger-{i+1}-{q+1}'); j2=R@(j-o)+o2
                R=axr(palm*k,(.12 if i==0 else .22+.05*i)*(1 if q else .8))@R; put(f'{n}_0{q+1}_{s}',R,j,j2); o,o2=j,j2
        J.update({'sh'+s:sh,'el'+s:el2,'wr'+s:wr2,'hi'+s:cube(V,f'joint-{s}-upper-leg'),'kn'+s:cube(V,f'joint-{s}-knee'),'an'+s:cube(V,f'joint-{s}-ankle')})
    J['neck']=cube(V,'joint-neck'); J['head']=cube(V,'joint-head'); return P,J
# ---- things to wear: each point hangs on three points of the body
def clo(path,name=None):
    f=glob.glob(MH+path+'/*.mhclo'); f=[q for q in f if name is None or name in q][0]; S={};R=[];on=False;D=[];dl=False
    for l in open(f):
        a=l.split()
        if not a or a[0][0]=='#': on=on and not(a and 0); continue
        if a[0]=='verts': on=True; dl=False; continue
        if a[0]=='delete_verts': dl=True; on=False; continue
        if dl:
            i=0
            while i<len(a):
                if i+2<len(a) and a[i+1]=='-': D+=range(int(a[i]),int(a[i+2])+1); i+=3
                elif a[i].isdigit(): D.append(int(a[i])); i+=1
                else: break
            continue
        if a[0] in('x_scale','y_scale','z_scale'): S[a[0][0]]=(int(a[1]),int(a[2]),float(a[3])); continue
        if on and a[0].isdigit(): R.append([float(v) for v in a] if len(a)>=9 else [int(a[0])]*3+[1,0,0,0,0,0])
    R=np.array(R); q=np.load(sorted(glob.glob(MH+path+'/*.npz'))[0] if name is None else MH+path+'/'+name+'.npz',allow_pickle=True); assert len(R)==len(q['coord']),(path,len(R),len(q['coord']))
    return dict(i=R[:,:3].astype(int),w=R[:,3:6],d=R[:,6:9],s=S,f=q['fvert'],fu=q['fuvs'],uv=q['texco'],dl=np.array(sorted(set(D)),int))
def fit(c,V):
    k=np.array([abs(V[c['s'][a][0]][n]-V[c['s'][a][1]][n])/c['s'][a][2] if a in c['s'] else 1 for n,a in enumerate('xyz')])
    return (V[c['i']]*c['w'][:,:,None]).sum(1)+c['d']*k
CL={n:clo('clothes/'+n) for n in ('male_casualsuit05','male_elegantsuit01','male_worksuit01','male_casualsuit03','male_casualsuit06','female_elegantsuit01','female_casualsuit01','shoes01','shoes03')}
CL.update({n:clo('hair/'+n) for n in ('afro01','bob01','bob02','braid01','long01','ponytail01','short01','short02','short03','short04')})
CL['eyes']=clo('eyes/low-poly'); CL['brow']=clo('eyebrows/eyebrow001'); CL['brow2']=clo('eyebrows/eyebrow010'); CL['lash']=clo('eyelashes/eyelashes01'); CL['fedora']=clo('clothes/fedora01','fedora_cocked' if 0 else 'fedora')
# self made layers over the body: a jumper, a long skirt, a beard
def helper(group,keep=lambda c:True):
    fs=np.where(GI==GN.index(group))[0]; return fs
def normals(P,F):
    N=np.zeros_like(P); n=np.cross(P[F[:,2]]-P[F[:,0]],P[F[:,3]]-P[F[:,1]]); [np.add.at(N,F[:,q],n) for q in range(4)]; return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
TF=FV[helper('helper-tights')]; TV=np.unique(TF); BF=FV[GI==0]
SF=FV[helper('helper-skirt')]; SV=np.unique(SF); HIP=joint['joint-l-upper-leg']
ARMW=sum(W[TV][:,[BI[k+s_] for k in('upperarm_','lowerarm_','hand_')]].sum(1) for s_ in 'lr')>.4
_ti={int(v):i for i,v in enumerate(TV)}; TJ=np.array([[_ti[int(v)] for v in f] for f in TF]); _e=np.unique(np.sort(np.concatenate([TJ[:,[a,(a+1)%4]] for a in range(4)]),1),axis=0); _d=np.bincount(_e.ravel(),minlength=len(TV)).clip(1)[:,None]
def loose(O): # cloth hangs over the body instead of following every curve
    q=O[TV]+normals(O[:19158],TF)[TV]*.13; keep=np.where(ARMW,.25,1.)[:,None]; q0=q.copy()
    for _ in range(26): s=np.zeros_like(q); np.add.at(s,_e[:,0],q[_e[:,1]]); np.add.at(s,_e[:,1],q[_e[:,0]]); q=q+(s/_d-q)*.6*keep
    n=normals(q,TJ); return q+n*np.clip(((q0-q)*n).sum(1).mean()+.09,.05,.2)
def jumper(O):
    q=loose(O); hem=O[HIP][:,1].mean()-.12; low=(q[:,1]<hem)&~ARMW; q[low,1]=hem-.0; return q
def tuck(O): # the same jumper, tucked into a skirt
    q=loose(O); s=O[SV]; top=s[:,1].max()-.12; m=s[s[:,1]>top]; c=m.mean(0); low=(q[:,1]<top)&~ARMW; q[low,1]=top; q[low]=c+(q[low]-c)*[.86,1,.86]; q[low,1]=top; return q
def skirtv(O): # a little wider than the body's own under-layer, so a tucked in top stays inside
    q=O[SV]+normals(O[:19158],SF)[SV]*.10; q[:,1]+=np.where(q[:,1]>q[:,1].max()-.05,.12,0); return q
bx,by,bz=base.T; BV=np.where((np.arange(19158)<13380)&(by>5.7)&(by<7.05)&(bz>.15))[0]
def beard(O): return O[BV]+normals(O[:19158],BF)[BV]*.06
if __name__=='__main__':
    H=[];Js=[]
    order=['body']+list(CL)
    at={};n=0; 
    for k in order: m=len(base) if k=='body' else len(CL[k]['i']); at[k]=(n,n+m); n+=m
    WW=np.concatenate([W]+[(W[CL[k]['i']]*np.clip(CL[k]['w'],0,1)[:,:,None]).sum(1) for k in order[1:]]); WW=np.concatenate([WW,W[TV],W[BV],W[SV],W[TV]]); WW/=WW.sum(1,keepdims=True); at['jumper']=(n,n+len(TV)); n+=len(TV); at['beard']=(n,n+len(BV)); n+=len(BV); at['skirt']=(n,n+len(SV)); n+=len(SV); at['tuck']=(n,n+len(TV))
    for b in BODIES:
        V=human('male' if b[1]<16 or b[0]=='m' else 'female',*b[1:6],{'mouth/mouth-angles-up':.35,'eyebrows/eyebrows-angle-up':.35,**b[6]}); P,J=pose(V); A=np.concatenate([V]+[fit(CL[k],V) for k in order[1:]])
        NW=len(A); Rs=np.stack([P[q][0] for q in BN]); ts=np.stack([P[q][1] for q in BN]); O=np.einsum('vb,bij,vj->vi',WW[:NW],Rs,A)+WW[:NW]@ts
        lo=min(O[slice(*at['shoes01'])][:,1].min(),O[slice(*at['shoes03'])][:,1].min()); O=np.concatenate([O,jumper(O),beard(O),skirtv(O),tuck(O)]); O[:,1]-=lo; sc=TALL[len(H)]/O[:13380,1].max(); O*=sc; H.append(O); Js.append({k:((v-[0,lo,0])*sc).round(4).tolist() for k,v in J.items()})
        print(b[:2],'tall',round(float(O[:13380,1].max()),3),'shoulder',Js[-1]['shl'],'hand',Js[-1]['wrl'])
    np.savez('/tmp/mh/out/raw.npz',P=np.stack(H).astype(np.float32),W=WW.astype(np.float32)); json.dump(dict(at=at,J=Js,BN=BN,bodies=[[b[0],b[1],b[2]] for b in BODIES]),open('/tmp/mh/out/raw.json','w'))
