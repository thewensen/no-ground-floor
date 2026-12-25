# Puts together what people wear, sorts every surface into a colour slot, and packs the textures.
import numpy as np, json, glob, sys; sys.path.insert(0,'/tmp/mh'); from build1 import *; from PIL import Image
R=np.load('/tmp/mh/out/raw.npz'); M=json.load(open('/tmp/mh/out/raw.json')); at=M['at']; P0=R['P'].mean(0); WW=R['W']
SK,HA,CO,LE,AC,SH,EY,ME,PA,BR,LA,BE=0,1,2,3,4,5,8,10,12,15,16,17
OUT={'verts':[],'key':{}}; layers=[]; LN={}
def img(p,m='RGB',S=512): return np.asarray(Image.open(p).convert(m).resize((S,S),Image.LANCZOS)).astype(np.float32)/255
def islands(fu,n):
    p=np.arange(n)
    def root(a):
        while p[a]!=a: p[a]=p[p[a]]; a=p[a]
        return a
    for q in fu:
        r=root(q[0])
        for b in q[1:]: p[root(b)]=r
    return np.array([root(q[0]) for q in fu])
def layer(name,arr): LN[name]=len(layers); layers.append(arr); return LN[name]
def rec(path): 
    f=glob.glob(path); return f[0]
# which colour slot each island of a garment takes: decided from its colour in the original texture
def garment(k,rule):
    c=CL[k]; d=rec(MH+f'clothes/{k}/*_diffuse.png') if glob.glob(MH+f'clothes/{k}/*_diffuse.png') else rec(MH+f'clothes/{k}/*.png'); T=img(d); nm=glob.glob(MH+f'clothes/{k}/*_normal.png'); N=img(nm[0]) if nm else np.full((512,512,3),.5); ao=glob.glob(MH+f'clothes/{k}/*_ao.png')
    A=img(ao[0])[:,:,0] if ao else np.ones((512,512)); I=islands(c['fu'],len(c['uv'])); slot=np.zeros(len(I),int); G=T@np.array([.35,.5,.15]); out=np.full((512,512),.5,np.float32); info=[]
    yy,xx=np.mgrid[0:512,0:512]
    from PIL import ImageDraw
    for r in np.unique(I):
        fs=np.where(I==r)[0]; m=Image.new('L',(512,512)); dr=ImageDraw.Draw(m)
        for q in fs: dr.polygon([(u*512,(1-v)*512) for u,v in c['uv'][c['fu'][q]]],fill=255)
        m=np.asarray(m)>0; 
        if not m.any(): m[0,0]=True
        col=T[m].mean(0); y=P0[at[k][0]+c['f'][fs]].reshape(-1,3).mean(0); s=rule(col,y,len(fs),m.mean()); slot[fs]=s; info.append((int(r),len(fs),col.round(2).tolist(),y.round(2).tolist(),s))
        from PIL import ImageFilter
        big=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)))>0; g=G/max(G[m].mean(),.02)*.5; w=big&(out==.5); out[w]=np.clip(g[w],0,1)
    print(k,len(info),{s:sum(i[1] for i in info if i[4]==s) for s in set(i[4] for i in info)})
    out=np.clip(out*(.45+.55*A/ max(np.percentile(A,80),.1)),0,1); L=layer(k,np.dstack([N[:,:,0],N[:,:,1],out])); return slot,L
def add(k,fs,F,U,uv,slot,L,off):
    ids=[]; 
    for f in fs:
        q=[]
        for a,b in zip(F[f],U[f]):
            key=(k,int(a),int(b),int(slot[f]) if not np.isscalar(slot) else slot)
            if key not in OUT['key']: OUT['key'][key]=len(OUT['verts']); OUT['verts'].append((off+int(a),uv[b][0],1-uv[b][1],L,key[3]))
            q.append(OUT['key'][key])
        t=[(q[0],q[1],q[2]),(q[0],q[2],q[3])]
        ids+= [v for v in t if len(set(v))==3]
    return ids
GAR={}
def wear(k,rule):
    s,L=garment(k,rule); c=CL[k]; GAR[k]=(s,L); 
def piece(k,slots=None,fn=None,to=None):
    c=CL[k]; s,L=GAR[k]; cy=P0[at[k][0]+c['f']][:,:,1].mean(1); fs=[i for i in range(len(c['f'])) if (slots is None or s[i] in slots) and (fn is None or fn(cy[i]))]; ss=s if to is None else np.where(np.isin(s,list(to)),[to.get(v,v) for v in s],s); return add(k+str(to),fs,c['f'],c['fu'],c['uv'],ss,L,at[k][0])
hue=lambda c:(c[2]-c[0],c[0]-c[1])
wear('male_casualsuit05',lambda c,y,n,a:LE if hue(c)[0]>.1 and y[1]<1.05 else AC if hue(c)[1]>.05 else CO)
wear('male_elegantsuit01',lambda c,y,n,a:PA if c.mean()>.35 else (AC if y[2]>.09 and y[1]>1.2 and n<200 and abs(y[0])<.03 and c.mean()>.12 else LE if y[1]<.98 and n>300 and abs(y[0])<.2 else SH if y[1]<.12 else CO))
wear('male_worksuit01',lambda c,y,n,a:AC if c.mean()>.75 else ME if n<60 and c.std()<.05 and y[1]>.5 else CO if y[1]>.12 else SH)
wear('male_casualsuit03',lambda c,y,n,a:LE if y[1]<1.0 and hue(c)[0]>.05 else CO)
wear('male_casualsuit06',lambda c,y,n,a:LE if y[1]<1.0 and hue(c)[0]>.05 else CO)
wear('female_elegantsuit01',lambda c,y,n,a:AC if hue(c)[1]>.05 else LE)
wear('shoes01',lambda c,y,n,a:SH); wear('shoes03',lambda c,y,n,a:SH)
hairs=['afro01','bob01','bob02','braid01','long01','ponytail01','short01','short02','short03','short04']; HL={}
for k in hairs:
    T=img(rec(MH+f'hair/{k}/*_diffuse.png'),'RGBA'); g=T[:,:,:3]@np.array([.35,.5,.15]); a=T[:,:,3]; g=g/max((g*a).sum()/a.sum(),.01)*.5; from PIL import ImageFilter as IF; bl_=lambda q:np.asarray(Image.fromarray((np.clip(q,0,1)*255).astype(np.uint8)).filter(IF.GaussianBlur(14))).astype(np.float32)/255; lowp=bl_(np.clip(g,0,1)*a)/np.maximum(bl_(a),.02); g=np.clip(.5+(g-lowp)*1.1+(lowp-.5)*.18,0,1); HL[k]=layer(k,np.dstack([a,np.clip(g,0,1),a]))
B=np.zeros((512,512),np.float32); boxes={}
for i,(k,p) in enumerate((('brow','eyebrows/eyebrow001'),('brow2','eyebrows/eyebrow010'),('lash','eyelashes'))):
    f=[q for q in glob.glob(MH+p+'/**/*.png',recursive=True)]; print(k,f[:3]); f=[q for q in f if 'eyelashes01' in q or k!='lash'][0]; t=np.asarray(Image.open(f).convert('RGBA').resize((256,256),Image.LANCZOS)).astype(np.float32)/255; X,Y=i%2*256,i//2*256; B[Y:Y+256,X:X+256]=t[:,:,3]; boxes[k]=(X/512,Y/512)
HL['face']=layer('face',np.dstack([B,np.full_like(B,.5),B]))
def cards(k,slot):
    c=CL[k]; x,y=boxes[k]; uv=np.column_stack([x+c['uv'][:,0]*.5,1-(y+(1-c['uv'][:,1])*.5)]); return add(k,range(len(c['f'])),c['f'],c['fu'],uv,slot,HL['face'],at[k][0])
# ---- skin: head at the left of its picture, whole body and hands below
HX0,HX1,HY0,HY1=.633,1.0,.16,.865; HH=880/1024; SW=1.0
hands=lambda u,v:(u>.355)&(u<.72)&(v>.795)
def skinuv(uv,face_y):
    u=uv[:,0];v=1-uv[:,1]; o=np.zeros_like(uv); h=(u>=HX0)&(v>HY0)&(v<HY1); o[h]=np.column_stack([(u[h]-HX0)/(HX1-HX0),(v[h]-HY0)/(HY1-HY0)*HH]); q=hands(u,v)&~h; o[q]=np.column_stack([.5+(u[q]-.355)/.365*.5,HH+(v[q]-.795)/.205*(1-HH)]); r=~h&~q; o[r]=np.column_stack([u[r]*.5,HH+v[r]*(1-HH)]); return np.column_stack([o[:,0],1-o[:,1]])
SUV=skinuv(UV,None); bf=np.where(GI==0)[0]; wn=lambda *n:WW[:19158][:,[BI[q] for q in n]].sum(1)
headw=wn('head','neck_01'); arm=sum(wn('lowerarm_'+s,'hand_'+s,*[f'{f_}_0{i}_{s}' for f_ in('thumb','index','middle','ring','pinky') for i in(1,2,3)]) for s in 'lr'); hand=arm-wn('lowerarm_l','lowerarm_r'); calf=wn('calf_l','calf_r'); foot=wn('foot_l','foot_r','ball_l','ball_r')
inner=(base[:,2]<1.25)&(base[:,1]>6.2)&(base[:,1]<7.0)&(np.abs(base[:,0])<.42) # inside of the mouth
u0=UV[FU[bf]].mean(1); mouth=(u0[:,0]>.74)&(u0[:,0]<.94)&(1-u0[:,1]>.855)|((u0[:,0]<.16)&(u0[:,1]>.53)&(u0[:,1]<.65))
def skin(keep): # keep: per point of the body
    fs=[i for i,m in zip(bf,mouth) if not m and keep[FV[i]].any()]; return add('skin',fs,FV,FU,SUV,SK,0,0)
def without(*ks): m=np.ones(19158,bool); [m.__setitem__(CL[k]['dl'],False) for k in ks if len(CL[k]['dl'])]; return m
TV=np.unique(FV[helper('helper-tights')]); inv={int(v):i for i,v in enumerate(TV)}; TF=FV[helper('helper-tights')]
ty=P0[TF].mean(1); legw=wn('thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'); jf=np.array([[inv[int(v)] for v in f] for f in TF]); hipy=.92*P0[:13380,1].max()/1.7
jp=P0[at['jumper'][0]:at['jumper'][1]]; hem=lambda n:[i for i in range(len(TF)) if np.ptp(jp[jf[i]][:,1])>1e-5 or jp[jf[i]][:,1].min()>jp[:,1].min()+1e-4 and 0]
JH=jp[~ARMW][:,1].min()
hem=lambda n:[i for i in range(len(TF)) if jp[jf[i]][:,1].max()>max(n,JH+1e-3) or ARMW[jf[i]].all()]
cyl=lambda P,o=0:np.column_stack([np.arctan2(P[:,0],P[:,2])/6.2832+.5,P[:,1]/2])
def jumper_(slot,low): 
    p=P0[at['jumper'][0]:at['jumper'][1]]; return add('jumper',[i for i in hem(low) if hand[TF[i]].mean()<.5],jf,jf,cyl(p),slot,-1,at['jumper'][0])
sf=helper('helper-skirt'); 
sinv={int(v):i for i,v in enumerate(SV)}; sj=np.array([[sinv[int(v)] for v in f] for f in FV[sf]]); sp=P0[at['skirt'][0]:at['skirt'][1]]
def skirt(slot,low,name): return add('skirt'+name,[i for i in range(len(sj)) if sp[sj[i]][:,1].mean()>low],sj,sj,cyl(sp),slot,-1,at['skirt'][0])
PI={}
def P_(name,ids): # a piece is thinned once and shared by every outfit that has it
    if name not in PI and ids: PI[name]=ids
    return [name] if name in PI else []
c=CL['eyes']; P_('eyes',add('eyes',range(len(c['f'])),c['f'],c['fu'],c['uv'],EY,-1,at['eyes'][0])); P_('brow',cards('brow',BR)); P_('brow2',cards('brow2',BR)); P_('lash',cards('lash',LA))
hf=(headw>.55); hf[13380:]=False; lowf=np.array([hf[FV[i]].all() for i in range(len(FV))])
handf=np.array([(hand[f]>.6).all() for f in FV]); P_('hands',add('skin',[i for i in bf if handf[i]],FV,FU,SUV,SK,0,0))
upa=wn('upperarm_l','upperarm_r'); chest=(P0[:19158,1]>1.17)&(upa+arm<.5); arms=(upa+arm>=.5); shin=(calf>.5)&(P0[:19158,1]<.47)
def skin(name,keep):
    show=chest|(hand>.02); show=show|arms if name in('wk','t6') else show; show=show|shin if name in('bl','bs','js','jk') else show; keep=keep&show&(foot<.6)
    fs=[i for i,m in zip(bf,mouth) if not m and keep[FV[i]].any() and not lowf[i] and not handf[i]]; return P_('hands',None)+P_('skin-'+name,add('skin',fs,FV,FU,SUV,SK,0,0))
P_('head',add('skin',[i for i,m in zip(bf,mouth) if not m and lowf[i]],FV,FU,SUV,SK,0,0))
face=lambda b='brow':['head','eyes',b,'lash']
def pc(k,slots=None,to=None): return P_(k+(''.join(map(str,sorted(slots))) if slots else ''),piece(k,slots,None,to))
nk=(headw>.12)|(hand>.3); nk[13380:]=False; up=np.zeros(19158,bool); up[:13380]=True; low=(calf>.5)&(P0[:19158,1]<.45)&up&without('shoes01'); bl=without('female_elegantsuit01','shoes03')&~(wn('thigh_l','thigh_r')>.5); bl2=bl&~((calf>.5)&(P0[:19158,1]>.45))
ES='male_elegantsuit01'; hs=(GAR[ES][0]==SH).any(); J5='male_casualsuit05'
O={}
O['jacket']=skin('j5',without(J5,'shoes01'))+pc(J5,{CO,AC})+pc(J5,{LE})+pc('shoes01')+face()
O['suit']=skin('es',without(ES))+pc(ES,{CO,AC,PA})+pc(ES,{LE})+pc('shoes03')+face('brow2')
O['overalls']=skin('t6',without('male_casualsuit06','shoes01'))+pc('male_worksuit01',{CO,ME})+P_('teeunder',piece('male_casualsuit06',{CO},None,{CO:11}))+pc('shoes01')+face()
O['shirt']=skin('s3',without('male_casualsuit03','shoes01'))+pc('male_casualsuit03',{CO})+pc(J5,{LE})+pc('shoes01')+face('brow2')
O['tee']=skin('t6',without('male_casualsuit06','shoes01'))+pc('male_casualsuit06',{CO})+pc(J5,{LE})+pc('shoes01')+face()
O['blouse']=skin('bl',without('female_elegantsuit01','shoes03'))+pc('female_elegantsuit01')+pc('shoes03')+face('brow2')
waist=sp[:,1].max()-.05
O['skirt']=skin('bs',bl2)+P_('blousetuck',piece('female_elegantsuit01',{AC},lambda y:y>waist))+P_('skirt',skirt(LE,.2,'l'))+pc('shoes03')+face('brow2')
O['jacketskirt']=skin('js',without(J5,'shoes01')|low)+pc(J5,{CO,AC})+P_('skirt',None)+pc('shoes01')+face('brow2')
O['jumper']=skin('ju',nk)+P_('jumper',jumper_(CO,0))+pc(J5,{LE})+pc('shoes01')+face()
waist=sp[:,1].max()-.05
O['jumperskirt']=skin('jk',nk|low)+P_('jumpertuck',add('tuck',[i for i in range(len(TF)) if hand[TF[i]].mean()<.5 and (ARMW[jf[i]].all() or P0[at['tuck'][0]+jf[i]][:,1].max()>P0[at['tuck'][0]:at['tuck'][1]][~ARMW][:,1].min()+1e-3)],jf,jf,cyl(P0[at['jumper'][0]:at['jumper'][1]]),CO,-1,at['tuck'][0]))+P_('skirt',None)+pc('shoes01')+face('brow2')
O['coat']=skin('es',without(ES))+pc(ES,{CO,AC,PA})+pc(ES,{LE})+P_('coat',skirt(CO,.5,'c'))+pc('shoes03')+face()
X={}
for k in hairs:
    c=CL[k]; X[k]=add(k,range(len(c['f'])),c['f'],c['fu'],c['uv'],HA,HL[k],at[k][0])
c=CL['fedora']; X['fedora']=add('fedora',range(len(c['f'])),c['f'],c['fu'],c['uv'],AC,-1,at['fedora'][0])
bv={int(v):i for i,v in enumerate(BV)}; bfs=[f for f in bf if all(int(v) in bv for v in FV[f])]; bj=np.array([[bv[int(v)] for v in FV[f]] for f in bfs]); by_=base[BV]
def beardface(q): 
    p=by_[q].mean(0); lip=((p[0]/.27)**2+((p[1]-6.72)/.10)**2)<1; low=p[1]<6.62-.0*abs(p[0]) or p[1]<6.45+ (abs(p[0])-.25)*.95; mou=6.80<p[1]<6.93 and abs(p[0])<.30; return (low or mou) and not lip and p[1]>6.02 and p[2]>.35
X['beard']=add('beard',[i for i in range(len(bj)) if beardface(bj[i])],bj,bj,by_[:,:2]*.1,BE,-1,at['beard'][0])
edge=np.zeros(len(P0)); fb=np.array([[at['beard'][0]+v for v in f] for i,f in enumerate(bj) if beardface(f)]); vb=np.unique(fb); cnt={}
for f in fb:
    for a,b in zip(f,np.roll(f,-1)): cnt[(min(a,b),max(a,b))]=cnt.get((min(a,b),max(a,b)),0)+1
rim=np.array(sorted({v for e,c_ in cnt.items() if c_==1 for v in e})); edge[vb]=np.clip(np.sqrt(((P0[vb][:,None]-P0[rim][None])**2).sum(2)).min(1)/.016,0,1)
V=OUT['verts']; print('points',len(V),{k:len(v) for k,v in {**PI,**X}.items()})
src=np.array([v[0] for v in V]); used,back=np.unique(src,return_inverse=True); print('places',len(used))
g=lambda *n:WW[:,[BI[q] for q in n]].sum(1); fing=lambda s:[f'{f_}_0{i}_{s}' for f_ in('thumb','index','middle','ring','pinky') for i in(1,2,3)]
hw=[g('hand_'+s,*fing(s)) for s in 'lr']; ew=[h+g('lowerarm_'+s) for h,s in zip(hw,'lr')]; aw=[e+g('upperarm_'+s) for e,s in zip(ew,'lr')]; fw=[g('foot_'+s,'ball_'+s) for s in 'lr']; kw=[a+g('calf_'+s) for a,s in zip(fw,'lr')]; tw=[a+g('thigh_'+s) for a,s in zip(kw,'lr')]; head=g('head'); neck=head+g('neck_01')
C3=np.stack([aw[0],aw[1],tw[0],tw[1],neck]); L=np.argmax(C3,0); T3=[np.stack([a,b,c_],1) for a,b,c_ in ((aw[0],ew[0],hw[0]),(aw[1],ew[1],hw[1]),(tw[0],kw[0],fw[0]),(tw[1],kw[1],fw[1]),(neck,head,head))]; wt=np.zeros((len(WW),3)); 
for i in range(5): wt[L==i]=T3[i][L==i]
limb=np.array([2,3,4,5,1])[L]; limb[wt[:,0]<.004]=0; isk=np.zeros(len(WW),bool); isk[at['skirt'][0]:at['skirt'][1]]=True; y=P0[:,1]; top_=y[isk].max(); limb[isk]=6; wt[isk,0]=np.clip((top_-y[isk])/(top_-y[isk].min()),0,1); wt[isk,1:]=0
# left is +x in the models; the game's left arm is limb 2 at -x
sw={2:3,3:2,4:5,5:4}; limb=np.array([sw.get(int(v),int(v)) for v in limb])
fc=sum(g(f'{f_}_0{i}_{s_}')*q for f_ in('index','middle','ring','pinky') for i,q in((1,.7),(2,1),(3,1)) for s_ in 'lr'); extra=np.clip(fc+edge,0,1)
np.savez('/tmp/mh/out/two.npz',extra=extra[used],P=R['P'][:,used],back=back,uv=np.array([[v[1],v[2]] for v in V],np.float32),layer=np.array([v[3] for v in V]),slot=np.array([v[4] for v in V]),limb=limb[used],wt=wt[used].astype(np.float32),**{'i_'+k:np.array(v).ravel() for k,v in {**PI,**X}.items()})
for i,a in enumerate(layers): Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'/tmp/mh/out/layer{i:02d}.png')
S=['young_lightskinned_male_diffuse2','middleage_lightskinned_male_diffuse','old_lightskinned_male_diffuse','middleage_darkskinned_male_diffuse','young_lightskinned_female_diffuse2','middleage_lightskinned_female_diffuse','old_lightskinned_female_diffuse','young_darkskinned_female_diffuse']
for i,n in enumerate(S):
    t=Image.open(MH+f'skins/textures/{n}.png').convert('RGB'); w=t.size[0]; o=Image.new('RGB',(512,1024)); hb=lambda a,b,c_,d,s:t.crop((int(a*w),int(b*w),int(c_*w),int(d*w))).resize(s,Image.LANCZOS); o.paste(hb(HX0,HY0,HX1,HY1,(512,880)),(0,0)); o.paste(hb(0,0,1,1,(256,144)),(0,880)); o.paste(hb(.355,.795,.72,1,(256,144)),(256,880)); o.save(f'/tmp/mh/out/skin{i}.png')
json.dump(dict(J=M['J'],bodies=M['bodies'],outfits=O,pieces=list(PI),extras=list(X),layers=LN),open('/tmp/mh/out/two.json','w'))
