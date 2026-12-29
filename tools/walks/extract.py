import numpy as np,sys,json
from bvh import load
K=7
def smooth(x,w): k=np.hanning(w);k/=k.sum(); return np.stack([np.convolve(np.pad(c,(w//2,w//2),mode='edge'),k,'valid') for c in x.T],1)
def cyc(f,quiet=False):
    P,R,dt,n=load(f+'.bvh'); P={k:v[1:] for k,v in P.items()};R={k:v[1:] for k,v in R.items()}
    LL=np.linalg.norm(P['LeftUpLeg'][5]-P['LeftLeg'][5])+np.linalg.norm(P['LeftLeg'][5]-P['LeftFoot'][5])
    H=(P['LeftUpLeg']+P['RightUpLeg'])/2; d=H[-1]-H[0]; d[1]=0; F=d/np.linalg.norm(d); U=np.array([0,1.,0]); Lf=np.cross(U,F)
    B=np.stack([Lf,U,F]); loc=lambda v:v@B.T
    sp=np.linalg.norm(d)/((len(H)-1)*dt)/LL
    rel={s:loc(P[s+'Foot']-H) for s in('Left','Right')}
    out=[]
    per=[]
    for s,sg in(('Right',-1),('Left',1)):
        z=rel[s][:,2]; o='Left' if s=='Right' else 'Right'; so=-sg
        pk=[i for i in range(8,len(z)-8) if z[i]==z[max(0,i-35):i+36].max() and z[i]>.3*z.max()]
        for a,b in zip(pk,pk[1:]):
            if not .7<(b-a)*dt<1.6: continue
            t=np.linspace(a,b,65)[:-1]; g=lambda v:np.stack([np.interp(t,np.arange(len(v)),v[:,q]) for q in range(v.shape[1])],1)
            foot=g(rel[s])/LL; toe=g(loc(P[s+'ToeBase']-P[s+'Foot'])); fy=g(loc(P[s+'Foot']))[:,1]/LL
            hc=g(loc(H))/LL; hc[:,0]-=np.linspace(hc[0,0],hc[-1,0]+(hc[-1,0]-hc[-2,0]),64); hl=g(loc(P['LeftUpLeg']-P['RightUpLeg'])); sh=g(loc(P['LeftArm']-P['RightArm'])); up=g(loc((P['LeftArm']+P['RightArm'])/2-H)); pf=g(loc(np.einsum('nij,j->ni',R['Hips'],[0,0,1.])))
            hd=g(loc(np.einsum('nij,j->ni',R['Head'],[0,0,1.])))
            ua=g(loc(P[s+'ForeArm']-P[s+'Arm'])); fa=g(loc(P[s+'Hand']-P[s+'ForeArm']))
            A=lambda y,x:np.unwrap(np.arctan2(y,x))
            tp=A(-toe[:,1],toe[:,2])
            uan=ua/np.linalg.norm(ua,axis=1)[:,None];fan=fa/np.linalg.norm(fa,axis=1)[:,None]
            C=dict(ax=foot[:,0]*sg,ay=fy,az=foot[:,2],fp=tp-np.median(tp[12:20]),
              hy=hc[:,1],hx=hc[:,0]*sg,hyaw=A(hl[:,2]*-1,hl[:,0])*sg,hroll=A(hl[:,1],hl[:,0])*sg,hpitch=A(-pf[:,1],pf[:,2]),
              cyaw=A(-sh[:,2],sh[:,0])*sg,croll=A(sh[:,1],sh[:,0])*sg,cpitch=A(up[:,2],up[:,1]),
              nyaw=A(hd[:,0],hd[:,2])*sg,npitch=A(-hd[:,1],hd[:,2]),
              sf=A(ua[:,2],-ua[:,1]),sa=np.arcsin(uan[:,0]*sg),el=np.arccos(np.clip((uan*fan).sum(1),-1,1)),ff=A(fa[:,2],-fa[:,1]),fs=np.arcsin(fan[:,0]*sg))
            g0=np.median(C['ay'][12:20]); C['ay']-=g0; C['hy']-=g0; out.append(C); per.append((b-a)*dt)
    if not out: print(f,'no cycle'); return
    M={k:np.mean([c[k] for c in out],0) for k in out[0]}; T=np.mean(per)
    st=M['az'].max()-M['az'].min(); leg=np.sqrt((M['az'])**2+(M['hy']-M['ay'])**2)
    if not quiet: print(f'{f}: {len(out)} cycles, T {T:.2f}s, speed/leg {sp:.2f}, stride/leg {sp*T:.2f}, az {M["az"].max():.2f}..{M["az"].min():.2f}, leg len {leg.min():.2f}..{leg.max():.3f} mid {leg[16]:.3f}, elbow {np.degrees(M["el"].min()):.0f}..{np.degrees(M["el"].max()):.0f} sh {np.degrees(M["sf"].min()):.0f}..{np.degrees(M["sf"].max()):.0f} abd {np.degrees(M["sa"].mean()):.0f} hyaw {np.degrees(np.ptp(M["hyaw"])):.0f} cyaw {np.degrees(np.ptp(M["cyaw"])):.0f} roll {np.degrees(np.ptp(M["hroll"])):.0f} pitchC {np.degrees(M["cpitch"].mean()):.0f} foot {np.degrees(M["fp"].min()):.0f}..{np.degrees(M["fp"].max()):.0f} sd {np.mean([np.std([c["az"] for c in out],0).mean()]):.3f}')
    return M,T,sp
if __name__=='__main__':
    for f in sys.argv[1:]:
        try: cyc(f)
        except Exception as e: print(f,'ERR',repr(e)[:90])
