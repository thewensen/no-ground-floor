import numpy as np,json
from extract import cyc
KEYS='ax ay az fp hy hx hyaw hroll hpitch cyaw croll cpitch nyaw npitch sf sa el fa'.split(); K=6; out=[]
for f in ['07_03','16_15','39_12','12_01']:
    M,T,sp=cyc(f); M['fa']=M['sa']-M['fs']
    for k in ('hpitch','cpitch','npitch'): M[k]=M[k]-M[k].mean()
    for k in ('hx','hyaw','hroll','cyaw','croll','nyaw'): # same on both sides
        M[k]=(M[k]-np.roll(M[k],32))/2
    for k in ('hy','hpitch','cpitch','npitch'): M[k]=(M[k]+np.roll(M[k],32))/2
    rows=[]
    for k in KEYS:
        c=np.fft.rfft(M[k])/64; r=[c[0].real]+[v for q in range(1,K+1) for v in (2*c[q].real,-2*c[q].imag)]; rows+= [round(v*1000) for v in r]
        rec=sum((2*c[q]*np.exp(2j*np.pi*q*np.arange(64)/64)).real for q in range(1,K+1))+c[0].real; e=abs(rec-M[k]).max()
        if e>.03: print(f,k,'err',round(e,3))
    out.append([round(T*sp,3),round(sp,3),rows])
open(__import__('sys').argv[1],'w').write("""// How four real people walk, one step cycle each, from recordings of volunteers at Carnegie Mellon (mocap.cs.cmu.edu, free for any use;
// the database was created with funding from NSF EIA-0196217). Made by tools/walks/export.py.
// Each: [length of a cycle in leg lengths, speed in leg lengths a second, waves]: for every channel its middle and six waves (cos, sin), in thousandths.
export const CHANNELS = '"""+' '.join(KEYS)+"""'.split(' '), WALKS = """+json.dumps(out,separators=(',',':'))+";\n")
