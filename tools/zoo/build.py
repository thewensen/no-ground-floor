# Sculpts the animals: soft shapes blended together, turned into a mesh, with paint and joints worked out from the same shapes.
# python3 build.py ; needs numpy, scikit-image and lod.mjs (meshoptimizer). Writes out/zoo.bin
import numpy as np, json, subprocess, gzip, sys
from skimage.measure import marching_cubes
V3=lambda *a:np.array(a,np.float32)
class Sculpt:
    def __init__(s,cell,joints): s.cell=cell; s.p=[]; s.cut=[]; s.J=joints; s.bits=[]
    # one blob: a tapered limb from a to b, or an egg. bone: which joint moves it. belly, tip, bare: paint. sq: flatten (x,y,z)
    def limb(s,a,b,ra,rb,bone,k=None,belly=0,tip=0,bare=0,sq=(1,1,1),cut=False,sym=False,dir=None):
        for m in ((1,-1) if sym else (1,)):
            q=dict(a=V3(a[0]*m,a[1],a[2]),b=V3(b[0]*m,b[1],b[2]),ra=ra,rb=rb,bone=bone if m>0 or not isinstance(bone,tuple) else bone[1],k=k if k is not None else .5*min(ra,rb)+.3*max(ra,rb),paint=(belly,tip,bare),sq=V3(*sq))
            if isinstance(q['bone'],tuple): q['bone']=q['bone'][0]
            d=q['b']-q['a'] if dir is None else V3(dir[0]*m,dir[1],dir[2]); q['dir']=d/max(np.linalg.norm(d),1e-6); (s.cut if cut else s.p).append(q)
    def egg(s,c,r,bone,k=None,rot=0,**o): # an egg is a very short limb in a stretched space
        R=max(r); s.limb(c,(c[0],c[1],c[2]+1e-4),R,R,bone,k if k is not None else .45*min(r),sq=[R/v for v in r],dir=o.pop('dir',(0,0,-1)),**o); 
        if rot: 
            for q in s.p[-(2 if o.get('sym') else 1):]: q['rot']=rot
    def dist(s,P,q):
        c=(q['a']+q['b'])/2; W=P-c; A=q['a']-c; B=q['b']-c
        if q.get('rot'): t=q['rot']; W=np.stack([W[...,0],W[...,1]*np.cos(t)-W[...,2]*np.sin(t),W[...,1]*np.sin(t)+W[...,2]*np.cos(t)],-1)
        S=q['sq']; W=W*S; A=A*S; B=B*S; ab=B-A; L=max(float(ab@ab),1e-9); t=np.clip((W-A)@ab/L,0,1); return (np.linalg.norm(W-A-t[...,None]*ab,axis=-1)-(q['ra']+(q['rb']-q['ra'])*t))/S.max()**.5
    def field(s,P,each=False):
        D=[s.dist(P,q) for q in s.p]; d=D[0]
        for e,q in zip(D[1:],s.p[1:]): k=max(q['k'],1e-4); h=np.clip(.5+.5*(d-e)/k,0,1); d=d*(1-h)+e*h-k*h*(1-h)
        for q in s.cut: k=q['k']; e=-s.dist(P,q); h=np.clip(.5-.5*(d-e)/k,0,1); d=d*(1-h)+e*h+k*h*(1-h)
        return (d,D) if each else d
    def mesh(s,rough=None):
        E=np.array([[np.minimum(q['a'],q['b'])-max(q['ra'],q['rb'])*1.1,np.maximum(q['a'],q['b'])+max(q['ra'],q['rb'])*1.1] for q in s.p]); lo=E[:,0].min(0)-s.cell*3; hi=E[:,1].max(0)+s.cell*3; n=np.ceil((hi-lo)/s.cell).astype(int)+1
        ax=[lo[i]+np.arange(n[i])*s.cell for i in range(3)]; F=np.zeros(n,np.float32)
        for i in range(0,n[0],16): X=np.stack(np.meshgrid(ax[0][i:i+16],ax[1],ax[2],indexing='ij'),-1).astype(np.float32); F[i:i+16]=s.field(X)
        if rough: X=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(np.float32); F+=rough(X)
        v,f,_,_=marching_cubes(F,0); v=(v*s.cell+lo).astype(np.float32); e=s.cell*.5; N=np.stack([s.field(v+V3(*[e*(j==i) for j in range(3)]))-s.field(v-V3(*[e*(j==i) for j in range(3)])) for i in range(3)],-1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        if ((np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])*N[f[:,0]]).sum(1)).mean()<0: f=f[:,::-1]
        _,D=s.field(v,True); D=np.stack(D,1); T=np.array([max(q['k'],.3*min(q['ra'],q['rb'])+1e-3) for q in s.p])*.42; w=np.exp(-np.clip((D-D.min(1,keepdims=True))/T,0,40)); w/=w.sum(1,keepdims=True); B=np.zeros((len(v),len(s.J)))
        for i,q in enumerate(s.p): B[:,q['bone']]+=w[:,i]
        paint=w@np.array([q['paint'] for q in s.p]); d=w@np.array([q['dir'] for q in s.p]); d-=N*(d*N).sum(1,keepdims=True); d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-6
        return v,f,N,B,paint,d
def ball(c,r,bone,slot,nb,seg=14,squash=(1,1,1)):
    v=[];n=[];f=[]; R=seg//2
    for i in range(R+1):
        for j in range(seg+1): t=np.pi*i/R; a=2*np.pi*j/seg; d=V3(np.sin(t)*np.cos(a),np.sin(t)*np.sin(a),np.cos(t)); v.append(np.array(c)+d*r*np.array(squash)); n.append(d)
    for i in range(R):
        for j in range(seg): a=i*(seg+1)+j; b=a+seg+1; f+= [(a,b,a+1),(a+1,b,b+1)]
    return simple(v,f,n,bone,slot,nb)
def simple(v,f,n,bone,slot,nb,paint=(0,0,0),d=None):
    v=np.array(v,np.float32); n=np.array(n,np.float32); f=np.array(f); B=np.zeros((len(v),nb)); 
    if np.ndim(bone)==0: B[:,bone]=1
    else: B[:]=bone
    P=np.tile(np.array(paint,float),(len(v),1)) if np.ndim(paint)==1 else np.array(paint); return dict(v=v,f=f,N=n,B=B,paint=P,d=np.tile(V3(0,0,1),(len(v),1)) if d is None else d,slot=slot)
def grid(F,nu,nv,slot,bone,nb,paint=None,flip=False): # a sheet from F(u,v)
    U,W=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1),indexing='ij'); P=F(U,W); e=1e-3; Q=np.clip(U,.012,.988); du=F(Q+e,W)-F(Q-e,W); dv=F(Q,np.clip(W+e,0,1))-F(Q,np.clip(W-e,0,1)); N=np.cross(du,dv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-12; f=[]
    if flip: N=-N
    for i in range(nu):
        for j in range(nv): a=i*(nv+1)+j; b=a+nv+1; f+= [(a,b,a+1),(a+1,b,b+1)] if not flip else [(a,a+1,b),(a+1,b+1,b)]
    P=P.reshape(-1,3); return simple(P,f,N.reshape(-1,3),bone(P,U.ravel(),W.ravel()) if callable(bone) else bone,slot,nb,(0,0,0) if paint is None else paint(P,U.ravel(),W.ravel()))
def body(s,slot=0,rough=None): v,f,N,B,p,d=s.mesh(rough); return dict(v=v,f=f,N=N,B=B,paint=p,d=d,slot=slot)
ZOO={}
# joints: 0 hips 1 chest 2 neck 3 head, 4 5 left front, 6 7 right front, 8 9 10 left back, 11 12 13 right back, 14 15 16 tail
def quad(hip,chest,neck,head,sh,el,hp,kn,hk,tail): m=lambda p:(-p[0],p[1],p[2]); return [(-1,*hip),(0,*chest),(1,*neck),(2,*head),(1,*sh),(4,*el),(1,*m(sh)),(6,*m(el)),(0,*hp),(8,*kn),(9,*hk),(0,*m(hp)),(11,*m(kn)),(12,*m(hk)),(0,*tail[0]),(14,*tail[1]),(15,*tail[2])]
def cat():
    J=quad((0,.225,-.12),(0,.225,.05),(0,.255,.155),(0,.305,.215),(.036,.205,.105),(.04,.115,.10),(.036,.20,-.13),(.045,.125,-.085),(.042,.075,-.185),[(0,.25,-.195),(0,.275,-.27),(0,.345,-.315)]); s=Sculpt(.0052,J)
    s.egg((0,.213,.095),(.053,.07,.092),1); s.limb((0,.212,.07),(0,.214,-.10),.055,.051,1,k=.05); s.egg((0,.216,-.125),(.05,.064,.08),0,k=.05); s.limb((0,.178,.09),(0,.186,-.08),.03,.028,1,k=.04,belly=1); s.limb((0,.225,.0),(0,.227,-.10),.04,.045,0,k=.04)
    s.limb((0,.245,.14),(0,.303,.21),.044,.036,2,k=.045); s.limb((0,.205,.165),(0,.28,.225),.026,.024,2,k=.03,belly=1)
    s.egg((0,.328,.238),(.043,.039,.045),3,k=.02); s.limb((0,.338,.258),(0,.322,.279),.017,.0085,3,k=.012); s.egg((.0098,.3105,.274),(.0125,.0095,.0125),3,k=.007,belly=1,sym=True); s.egg((0,.301,.268),(.0115,.0085,.0125),3,k=.007,belly=1); s.egg((.0245,.316,.246),(.019,.021,.024),3,k=.016,sym=True,belly=.3); s.egg((0,.3175,.2855),(.0052,.0036,.0035),3,k=.002,bare=1)
    s.limb((.025,.350,.232),(.0345,.386,.226),.0215,.003,3,k=.008,sq=(1,1,2.6),sym=True,tip=.6); s.limb((.0255,.352,.243),(.034,.379,.234),.0145,.0015,3,k=.004,sq=(1,1,1.7),sym=True,cut=True)
    s.egg((.0185,.3335,.2745),(.0098,.0085,.012),3,k=.004,sym=True,cut=True)
    s.egg((.034,.20,.105),(.022,.05,.034),(4,6),k=.025,sym=True,dir=(0,-1,0)); s.limb((.038,.17,.105),(.039,.108,.10),.021,.0155,(4,6),k=.02,sym=True); s.limb((.039,.108,.10),(.038,.03,.108),.0155,.0115,(5,7),k=.008,sym=True,tip=.3); s.egg((.038,.0135,.122),(.0165,.0135,.0235),(5,7),k=.01,sym=True,tip=1,dir=(0,-.3,1)); 
    for dx in(-.009,0,.009): s.egg((.038+dx,.0105,.140-abs(dx)*.4),(.0055,.0085,.009),(5,7),k=.003,sym=True,tip=1)
    s.egg((.037,.18,-.125),(.025,.058,.048),(8,11),k=.03,sym=True,dir=(0,-1,.3)); s.limb((.04,.155,-.115),(.043,.122,-.088),.032,.021,(8,11),k=.02,sym=True); s.limb((.043,.125,-.09),(.041,.075,-.18),.019,.0105,(9,12),k=.012,sym=True); s.limb((.041,.075,-.18),(.041,.026,-.158),.0115,.0105,(10,13),k=.008,sym=True,tip=.4); s.egg((.041,.0125,-.142),(.0155,.0125,.027),(10,13),k=.01,sym=True,tip=1,dir=(0,-.3,1))
    T=[(0,.247,-.19),(0,.262,-.24),(0,.288,-.285),(0,.33,-.312),(0,.38,-.318),(0,.43,-.302),(0,.462,-.275)]
    for i in range(6): s.limb(T[i],T[i+1],.0175-.0008*i,.0167-.0008*i,14+min(2,i//2),k=.012,tip=0 if i<4 else (i-3)/2)
    b=[body(s)]+[ball((x*.0192,.3328,.2665),.0118,3,1,17) for x in(-1,1)]; return dict(J=J,parts=b,want=(5200,1500,420),fur=.011,scale=1.12)
def dog():
    J=quad((0,.47,-.24),(0,.47,.09),(0,.55,.27),(0,.66,.375),(.075,.44,.2),(.082,.26,.17),(.07,.42,-.25),(.085,.28,-.18),(.078,.165,-.36),[(0,.51,-.36),(0,.56,-.46),(0,.64,-.53)]); s=Sculpt(.0105,J)
    s.egg((0,.43,.17),(.108,.15,.18),1); s.limb((0,.44,.1),(0,.455,-.2),.115,.092,1,k=.09); s.egg((0,.455,-.24),(.092,.115,.14),0,k=.09); s.limb((0,.345,.17),(0,.40,-.12),.055,.045,1,k=.07,belly=1); s.egg((0,.40,.31),(.07,.11,.06),1,k=.05,belly=1)
    s.limb((0,.51,.25),(0,.655,.375),.095,.068,2,k=.08); s.limb((0,.44,.31),(0,.60,.41),.055,.045,2,k=.05,belly=1); s.egg((0,.705,.42),(.075,.07,.085),3,k=.035); s.limb((0,.70,.48),(0,.668,.585),.044,.027,3,k=.03); s.limb((0,.655,.47),(0,.640,.568),.032,.019,3,k=.012,belly=1); s.egg((.018,.662,.575),(.018,.02,.028),3,k=.012,sym=True,belly=1); s.egg((0,.682,.604),(.0165,.0125,.012),3,k=.004,bare=1); s.egg((.045,.675,.43),(.035,.04,.05),3,k=.03,sym=True)
    s.egg((.028,.735,.478),(.022,.014,.02),3,k=.012,sym=True)
    s.limb((.062,.745,.395),(.098,.70,.41),.036,.034,3,k=.012,sq=(1.8,1,1),sym=True,tip=1); s.limb((.098,.71,.41),(.103,.625,.425),.036,.012,3,k=.015,sq=(2.4,1,1),sym=True,tip=1); s.egg((.034,.712,.490),(.0165,.0145,.02),3,k=.006,sym=True,cut=True)
    s.egg((.07,.42,.2),(.045,.11,.07),(4,6),k=.05,sym=True,dir=(0,-1,0)); s.limb((.078,.38,.19),(.082,.25,.17),.046,.036,(4,6),k=.04,sym=True); s.limb((.082,.25,.17),(.08,.06,.185),.036,.026,(5,7),k=.018,sym=True,tip=.3); s.egg((.08,.03,.21),(.037,.03,.052),(5,7),k=.02,sym=True,tip=1,dir=(0,-.3,1))
    for dx in(-.02,0,.02): s.egg((.08+dx,.023,.25-abs(dx)*.4),(.0125,.019,.02),(5,7),k=.006,sym=True,tip=1)
    s.egg((.07,.39,-.24),(.05,.115,.095),(8,11),k=.055,sym=True,dir=(0,-1,.3)); s.limb((.078,.34,-.22),(.085,.27,-.18),.062,.043,(8,11),k=.04,sym=True); s.limb((.085,.275,-.185),(.078,.165,-.35),.038,.024,(9,12),k=.025,sym=True); s.limb((.078,.165,-.35),(.078,.05,-.31),.026,.023,(10,13),k=.018,sym=True,tip=.4); s.egg((.078,.028,-.28),(.034,.028,.055),(10,13),k=.02,sym=True,tip=1,dir=(0,-.3,1))
    T=[(0,.50,-.34),(0,.53,-.42),(0,.57,-.49),(0,.63,-.545),(0,.70,-.565),(0,.765,-.545)]; R=[.034,.042,.05,.05,.04,.02]
    for i in range(5): s.limb(T[i],T[i+1],R[i],R[i+1],14+min(2,i//2),k=.03,tip=0 if i<3 else .5,belly=0 if i<3 else .5)
    b=[body(s)]+[ball((x*.0345,.7125,.474),.0195,3,1,17) for x in(-1,1)]; return dict(J=J,parts=b,want=(5600,1600,420),fur=.034,scale=1.)
def deer():
    J=quad((0,.98,-.42),(0,1.0,.12),(0,1.1,.42),(0,1.46,.66),(.11,.88,.33),(.115,.56,.29),(.11,.92,-.42),(.13,.62,-.34),(.115,.44,-.58),[(0,1.03,-.62),(0,1.0,-.69),(0,.95,-.72)]); s=Sculpt(.016,J)
    s.egg((0,.92,.27),(.145,.21,.27),1); s.limb((0,.93,.2),(0,.95,-.35),.165,.135,1,k=.13); s.egg((0,.96,-.42),(.135,.165,.2),0,k=.12); s.limb((0,.79,.22),(0,.87,-.25),.075,.06,1,k=.1,belly=1); s.egg((0,.93,.5),(.085,.15,.08),1,k=.08)
    s.limb((0,1.05,.42),(0,1.24,.55),.13,.09,2,k=.12); s.limb((0,1.24,.55),(0,1.47,.655),.092,.066,2,k=.06); s.limb((0,1.0,.52),(0,1.36,.67),.05,.035,2,k=.06,belly=.7)
    s.egg((0,1.525,.71),(.068,.072,.10),3,k=.05,rot=-.35); s.limb((0,1.515,.77),(0,1.435,.935),.054,.031,3,k=.04); s.limb((0,1.465,.76),(0,1.405,.90),.032,.022,3,k=.02,belly=1); s.egg((0,1.424,.945),(.030,.028,.03),3,k=.02,belly=.6); s.egg((0,1.438,.966),(.022,.017,.014),3,k=.006,bare=1); s.egg((.036,1.553,.762),(.024,.016,.034),3,k=.015,sym=True)
    s.limb((.06,1.565,.655),(.175,1.625,.60),.030,.034,3,k=.02,sq=(1,1,1.9),sym=True,tip=.3); s.limb((.175,1.625,.60),(.225,1.645,.58),.033,.006,3,k=.02,sq=(1,1,1.9),sym=True,tip=.8); s.limb((.09,1.583,.675),(.205,1.638,.615),.018,.012,3,k=.01,sq=(1,1,1.2),sym=True,cut=True); s.egg((.053,1.53,.765),(.02,.0215,.027),3,k=.008,sym=True,cut=True)
    s.egg((.10,.90,.33),(.06,.17,.11),(4,6),k=.08,sym=True,dir=(0,-1,0)); s.limb((.11,.80,.31),(.115,.56,.29),.07,.042,(4,6),k=.05,sym=True); s.limb((.115,.56,.29),(.112,.32,.30),.038,.025,(5,7),k=.02,sym=True); s.limb((.112,.32,.30),(.112,.10,.30),.023,.021,(5,7),k=.012,sym=True,tip=.4); s.limb((.112,.10,.30),(.112,.045,.335),.025,.026,(5,7),k=.01,sym=True,tip=1); s.limb((.112,.045,.33),(.112,.018,.36),.032,.022,(5,7),k=.006,sym=True,tip=1,bare=1)
    s.egg((.095,.89,-.42),(.075,.19,.15),(8,11),k=.09,sym=True,dir=(0,-1,.2)); s.limb((.115,.78,-.40),(.13,.62,-.34),.095,.058,(8,11),k=.06,sym=True); s.limb((.13,.63,-.35),(.115,.44,-.57),.052,.03,(9,12),k=.03,sym=True); s.limb((.115,.44,-.57),(.115,.10,-.52),.029,.022,(10,13),k=.018,sym=True,tip=.4); s.limb((.115,.10,-.52),(.115,.045,-.485),.025,.026,(10,13),k=.01,sym=True,tip=1); s.limb((.115,.045,-.49),(.115,.018,-.46),.032,.022,(10,13),k=.006,sym=True,tip=1,bare=1)
    s.limb((0,1.04,-.60),(0,.98,-.70),.045,.04,14,k=.04,belly=.5); s.limb((0,.98,-.70),(0,.90,-.72),.04,.015,15,k=.03,belly=1)
    b=[body(s)]+[ball((x*.050,1.533,.757),.0245,3,1,17) for x in(-1,1)]
    a=Sculpt(.0115,J); rng=np.random.default_rng(4); tips=[]
    def beam(P,r0,r1):
        for i in range(len(P)-1): t0=i/(len(P)-1); t1=(i+1)/(len(P)-1); a.limb(P[i],P[i+1],r0+(r1-r0)*t0,r0+(r1-r0)*t1,3,k=.012,sym=True)
        tips.append(P[-1])
    M=[(.035,1.59,.68),(.075,1.67,.645),(.15,1.76,.57),(.235,1.86,.52),(.285,1.98,.51),(.28,2.10,.55),(.235,2.20,.60)]; beam(M,.021,.0095); beam([M[1],(.085,1.71,.72),(.085,1.77,.78)],.014,.0075); beam([M[3],(.31,1.93,.58),(.33,2.01,.63)],.013,.007); beam([M[4],(.36,2.05,.50),(.40,2.14,.51)],.012,.007); beam([M[5],(.33,2.19,.56),(.35,2.27,.60)],.011,.007); beam([M[2],(.19,1.79,.47),(.22,1.86,.42)],.012,.007)
    b.append(body(a,2)); 
    for t in tips:
        for m in(-1,1): b.append(ball((t[0]*m,t[1]+.028,t[2]),.026,3,3,17,8,(1,1,1.35)))
    return dict(J=J,parts=b,want=(6400,1900,520),fur=.017,scale=1.)
def snail(): # 0 body 1 front 2 neck 3 head 4 5 eye stalks 6 back
    J=[(-1,0,0,0),(0,0,.25,.9),(1,0,.35,1.35),(2,0,.75,1.75),(3,.12,1.0,1.95),(3,-.12,1.0,1.95),(0,0,.2,-.9)]; s=Sculpt(.045,J)
    s.egg((0,.12,.2),(.52,.2,1.5),0,dir=(0,0,1)); s.egg((0,.22,.5),(.40,.3,.9),1,k=.2); s.limb((0,.12,-.8),(0,.05,-2.0),.32,.05,6,k=.25,sq=(1,1.7,1)); s.limb((0,.3,1.0),(0,.55,1.55),.36,.28,2,k=.25); s.limb((0,.55,1.5),(0,.80,1.85),.27,.22,3,k=.2); s.egg((0,.70,1.98),(.21,.17,.16),3,k=.12); s.limb((.09,.62,2.05),(.16,.55,2.24),.05,.03,3,k=.05,sym=True)
    s.limb((.11,.92,1.9),(.20,1.28,2.06),.065,.035,(4,5),k=.07,sym=True); s.limb((.20,1.28,2.06),(.235,1.45,2.12),.035,.03,(4,5),k=.02,sym=True)
    b=[body(s,4)]+[ball((x*.24,1.49,2.14),.062,4 if x>0 else 5,1,7,12) for x in(-1,1)]
    # the shell: a tube that winds outwards, wider each turn
    c=(0,1.22,-.35); turns=2.6; N=150
    def coil(u,w): # u along, w around
        t=(u-1)*turns*2*np.pi; g=np.exp(t*.155); R=.80*g; r=.62*g*np.minimum(1,1); a=t-1.35; ce=np.stack([(1-g)*.62,c[1]+np.sin(-a)*R*1.0,c[2]-np.cos(a)*R],-1); q=w*2*np.pi; rad=np.stack([0*a,np.sin(-a),-np.cos(a)],-1); rid=1+.035*np.sin(t*14)+.02*np.sin(t*37); return ce+(rad*np.cos(q)[...,None]+V3(1,0,0)*np.sin(q)[...,None])*(r*rid)[...,None]
    b.append(grid(coil,N,20,5,0,7,lambda P,u,w:np.stack([.5+.5*np.sin((u-1)*turns*2*np.pi*3.5),u,(w*2)%1],1)))
    return dict(J=J,parts=b,want=(9000,2600,700),fur=0,scale=1.)
def ray(): # 0 body, 1 2 3 left wing, 4 5 6 right wing, 7 8 9 tail
    J=[(-1,0,0,0),(0,.75,0,0),(1,2.1,0,-.1),(2,3.5,0,-.5),(0,-.75,0,0),(4,-2.1,0,-.1),(5,-3.5,0,-.5),(0,0,0,-1.7),(7,0,0,-3),(8,0,0,-4.6)]
    SP=4.7
    def edge(x): x=np.abs(x)/SP; f=1.55-.5*x**.9-2.35*x**2.6+.12*np.exp(-((x-.12)/.05)**2); b=-1.75+1.15*np.minimum(1,x*2.1)**.8-1.0*x**2+.0*x; return f,np.minimum(b,f-.02)
    def bones(P,u,w): x=np.abs(P[:,0]); B=np.zeros((len(P),10)); ramp=lambda a,b:np.clip((x-a)/(b-a),0,1); w1=ramp(.35,1.25); w2=ramp(1.5,2.7); w3=ramp(3.,4.1); L=P[:,0]>=0; o=[1-w1,w1*(1-w2),w1*w2*(1-w3),w1*w2*w3]; B[:,0]=o[0]; [B.__setitem__((L,i),o[i][L]) for i in(1,2,3)]; [B.__setitem__((~L,i+3),o[i][~L]) for i in(1,2,3)]; return B
    def sheet(sg):
        def F(u,w): x=(u*2-1); x=np.sign(x)*np.abs(x)**1.15*SP; f,b=edge(x); z=b+(f-b)*(.5-.5*np.cos(w*np.pi)); a=np.abs(x)/SP; th=(.40*np.exp(-(a/.17)**2)+.13*(1-a)**1.2+.012)*np.sin(np.clip(w,0,1)*np.pi)**.62*(.72+.28*w); y=sg*th*(1 if sg>0 else .6)+.05*np.exp(-(a/.2)**2); return np.stack([x,y,z],-1)
        return F
    P=lambda sg:lambda P_,u,w:np.stack([np.full(len(u),float(sg<0)),np.clip(np.abs(P_[:,0])/SP,0,1),w],1)
    b=[grid(sheet(1),72,30,6,bones,10,P(1),flip=True),grid(sheet(-1),72,30,6,bones,10,P(-1))]
    J_=J; s=Sculpt(.05,J)
    s.limb((.62,.02,1.35),(.55,-.06,1.95),.16,.13,0,sq=(2.2,1,1),sym=True,k=.05); s.limb((.55,-.06,1.95),(.40,-.14,2.35),.13,.07,0,sq=(2.2,1,1),sym=True,k=.05); s.limb((0,.07,-1.3),(0,.06,-1.9),.17,.09,0,k=.05); s.limb((0,.06,-1.9),(0,.05,-3.0),.085,.05,7,k=.03); s.limb((0,.05,-3.0),(0,.05,-4.6),.05,.03,8,k=.02); s.limb((0,.05,-4.6),(0,.05,-6.2),.03,.012,9,k=.02); s.limb((0,.12,-1.5),(0,.42,-1.85),.12,.03,0,sq=(3,1,1),k=.06)
    b.append(body(s,6)); b+=[ball((x*.74,.06,1.28),.085,0,1,10,12) for x in(-1,1)]; return dict(J=J,parts=b,want=(7600,2600,800),fur=0,scale=1.)
def jelly(): # 0 bell, 1 rim (squeezes), 2 3 4 arms going down
    J=[(-1,0,0,0),(0,0,-.2,0),(0,0,-.5,0),(2,0,-1.6,0),(3,0,-2.8,0)]
    def bell(u,w): t=u*1.75; a=w*2*np.pi; r=1.35*np.sin(np.minimum(t,1.62))**.85*(1-.12*np.clip(t-1.45,0,1)*2)*(1+.035*np.cos(a*12)*u**4); y=.95*np.cos(t)-.02*np.cos(a*12)*u**4; return np.stack([np.sin(a)*r,y,np.cos(a)*r],-1)
    def rim(P,u,w): B=np.zeros((len(P),5)); k=np.clip((u-.35)/.65,0,1)**1.3; B[:,1]=k; B[:,0]=1-k; return B
    b=[grid(bell,22,48,7,rim,5,lambda P,u,w:np.stack([u,w,0*u],1),flip=True)]
    def drop(P,u,w): y=-P[:,1]; B=np.zeros((len(P),5)); a=np.clip((y-.2)/.8,0,1); c=np.clip((y-1.2)/.9,0,1); d=np.clip((y-2.4)/.9,0,1); B[:,0]=(1-a); B[:,2]=a*(1-c); B[:,3]=a*c*(1-d); B[:,4]=a*c*d; return B
    for i in range(6):
        g=i/6*2*np.pi+.3
        def arm(u,w,g=g,i=i): y=.25-u*(2.7+.5*np.sin(i*2.1)); wd=.24*np.sin(np.clip(u*1.1+.06,0,1)*np.pi)**.6*(1-u*.35); q=(w-.5)*2; ruf=np.sin(u*34+i+q*1.5)*.085*np.abs(q)**1.5; R=.26*(1-u*.4)+ruf; th=g+u*1.6+q*wd*1.6; return np.stack([np.sin(th)*R+np.cos(g)*q*wd*.7,y+.03*np.cos(u*34+i),np.cos(th)*R-np.sin(g)*q*wd*.7],-1)
        b.append(grid(arm,46,5,8,drop,5,lambda P,u,w:np.stack([u,np.abs(w-.5)*2,0*u+.5],1)))
    for i in range(24):
        g=i/24*2*np.pi; L=1.9+1.5*((i*7)%5)/4
        def th(u,w,g=g,L=L,i=i): R=1.27*(1-.25*u)+.05*np.sin(u*7+i); q=(w-.5)*.028*(1.2-u); return np.stack([np.sin(g)*R+np.cos(g)*q,-.16-u*L,np.cos(g)*R-np.sin(g)*q],-1)
        def dr(P,u,w): B=drop(P,u,w); k=np.clip(1-u*3,0,1); B*=(1-k)[:,None]; B[:,1]+=k; return B
        b.append(grid(th,14,1,9,dr,5,lambda P,u,w:np.stack([u,0*u,0*u+1],1)))
    return dict(J=J,parts=b,want=(0,0,0),fur=0,scale=1.)
def furl(k,B,v): # how long the coat is here: short on faces and legs, long on chest and tail
    if k not in('cat','dog','deer'): return np.zeros(len(B))
    f={'cat':[1,1,1.1,.5,.8,.45,.8,.45,.9,.6,.4,.9,.6,.4,1.2,1.3,1.3],'dog':[1,1.05,1.2,.36,.85,.55,.85,.55,.95,.7,.45,.95,.7,.45,1.4,1.5,1.4],'deer':[1,1,1.15,.4,.7,.3,.7,.3,.8,.4,.3,.8,.4,.3,1.3,1.4,1.4]}[k]; return B@np.array(f)
which=sys.argv[1:] or ['cat','dog','deer','snail','ray','jelly']; head={'zoo':{}}; VV=[];II=[]; nv=0; ni=0
for k in ['cat','dog','deer','snail','ray','jelly']:
    try: 
        if k not in which: raise KeyError
        z=globals()[k](); import pickle; pickle.dump(z,open(f'out/{k}.pkl','wb'))
    except KeyError: import pickle; z=pickle.load(open(f'out/{k}.pkl','rb'))
    off=0; A=dict(v=[],N=[],B=[],paint=[],d=[],slot=[]); F=[]
    for p in z['parts']: F.append(p['f']+off); off+=len(p['v']); [A[q].append(p[q]) for q in('v','N','B','paint','d')]; A['slot'].append(np.full(len(p['v']),p['slot']))
    A={q:np.concatenate(v) for q,v in A.items()}; F=np.concatenate(F).astype(np.uint32); A['v'].astype(np.float32).tofile('out/p.bin'); np.hstack([A['N'],A['paint']]).astype(np.float32).tofile('out/a.bin'); np.hstack([np.argmax(A['B'],1)[:,None],A['slot'][:,None]]).astype(np.uint32).tofile('out/g.bin'); F.tofile('out/i.bin'); lods=json.loads(subprocess.check_output(['node','lod.mjs',json.dumps(z['want'])])) 
    used=np.unique(np.concatenate([np.array(l) for l in lods])); mp=np.zeros(off,int); mp[used]=np.arange(len(used)); v=A['v'][used]; lo=v.min(0); size=(v.max(0)-lo).max(); B=A['B'][used]; o=np.argsort(-B,1); b0,b1=o[:,0],o[:,1]; r=np.arange(len(used)); w0=B[r,b0]; w1=B[r,b1]; w=w1/(w0+w1)
    s8=lambda a:np.clip(np.round(a*127),-127,127).astype(np.int8); D=np.zeros(len(used),np.dtype([('p','<u2',3),('pad','<u2'),('n','i1',4),('d','i1',4),('b','u1',4),('c','u1',4)])); D['p']=np.round((v-lo)/size*65535); D['n'][:,:3]=s8(A['N'][used]); D['d'][:,:3]=s8(A['d'][used]); D['b'][:,0]=b0; D['b'][:,1]=b1; D['b'][:,2]=np.round(w*255); D['b'][:,3]=A['slot'][used]; D['c'][:,3]=np.clip(furl(k,B,A['v'][used])*170,0,255); D['c'][:,:3]=np.clip(np.round(A['paint'][used]*255),0,255)
    L=[]; 
    for l in lods: L.append([ni,len(l)]); II.append(mp[np.array(l,int)].astype(np.uint16)); ni+=len(l)
    head['zoo'][k]=dict(v=[nv,len(used)],lods=L,lo=[round(float(x),5) for x in lo],size=round(float(size),5),J=[[int(j[0])]+[round(float(x),4) for x in j[1:]] for j in z['J']],fur=z['fur'],scale=z['scale']); VV.append(D); nv+=len(used); print(k,off,len(F),'->',len(used),[l[1]//3 for l in L])
V=np.concatenate(VV); raw=b''.join(V[f].tobytes() for f in V.dtype.names if f!='pad') if 0 else V.tobytes(); I=np.concatenate(II).tobytes(); I+=b'\0'*(-len(I)%4); head['nv']=nv; head['ni']=ni; h=json.dumps(head).encode(); h+=b' '*(-len(h)%4); out=len(h).to_bytes(4,'little')+h+raw+I; open('out/zoo.bin','wb').write(gzip.compress(out,9)); print(len(out),len(gzip.compress(out,9)))
