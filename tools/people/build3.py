# Thins the shapes for each distance, drops points nobody uses, and writes people.bin and the pictures.
import numpy as np, json, subprocess, io, sys, gzip; from PIL import Image
z=np.load('out/two.npz'); m=json.load(open('out/two.json')); P=z['P']; back=z['back']; n=len(back); K=len(P)
parts=m['pieces']+m['extras']; mean=P[[0,1,6,7,3,10]].mean(0)[back]; N=np.zeros_like(mean)
I={k:z['i_'+k].reshape(-1,3) for k in parts}
for k in parts:
    f=I[k]; c=np.cross(mean[f[:,1]]-mean[f[:,0]],mean[f[:,2]]-mean[f[:,0]]); [np.add.at(N,f[:,q],c) for q in range(3)]
N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
a=np.column_stack([z['uv'],N]).astype(np.float32); big=mean.copy(); hd=(z['slot']==0)&(z['limb'][back]==1); 
big.astype(np.float32).tofile('out/lod_p.bin'); a.tofile('out/lod_a.bin')
def w(k): return [3400,1200,260] if k=='head' else [172,60,0] if k=='eyes' else [96,40,0] if 'brow' in k else [184,0,0] if k=='lash' else [1500,420,80] if k=='hands' else [int(len(I[k])*.5),int(len(I[k])*.16),int(len(I[k])*.035)] if k.startswith('skin') else [560,170,56] if 'shoes' in k else [900,360,110] if k.endswith('3') and 'suit' in k else [700,300,100] if k in('skirt','coat') else [1500,650,190] if k.startswith('jumper') else [1500,620,190] if k in m['extras'] else [2300,850,220]
want={k:w(k) for k in parts}
json.dump(dict(parts={k:I[k].ravel().tolist() for k in parts},want=want),open('out/lod_in.json','w')); print(subprocess.run(['node','lod.mjs'],capture_output=True,text=True))
L=json.load(open('out/lod_out.json')); used=np.unique(np.concatenate([np.array(l) for v in L.values() for l in v]).astype(int)); re=np.full(n,-1); re[used]=np.arange(len(used)); pl=back[used]; upl,src=np.unique(pl,return_inverse=True)
# order places by their first use, so neighbours sit together
print('render points',len(used),'places',len(upl)); Q=P[:,upl]
idx=[];tab={}; o=0
for k in parts:
    tab[k]=[]
    for l in L[k]: v=re[np.array(l,int)]; idx.append(v); tab[k].append([o,len(v)]); o+=len(v)
idx=np.concatenate(idx)
lo=Q.reshape(-1,3).min(0); hi=Q.reshape(-1,3).max(0); q=np.round((Q-lo)/(hi-lo)*8191).astype(np.int32); mn=np.round(q.mean(0)).astype(np.int32); d=(q-mn); assert np.abs(d).max()<32768
blob=[]; head=dict(v=len(used),p=len(upl),k=K,top=8191,lo=lo.tolist(),size=(hi-lo).tolist(),parts=tab,outfits=m['outfits'],layers=m['layers'],J=[[j[x] for x in ('shr','elr','wrr','shl','ell','wrl','hir','knr','anr','hil','knl','anl','neck','head')] for j in m['J']],bodies=m['bodies'],tall=[float(P[i,:,1].max()) for i in range(K)],at={})
def put(name,arr): 
    b=arr.tobytes(); b+=b'\0'*(-len(b)%4); head['at'][name]=[sum(map(len,blob)),len(arr.ravel()),arr.dtype.name]; blob.append(b)
split=lambda x:np.stack([(x&255).astype(np.uint8),((x>>8)&255).astype(np.uint8)]) # bytes apart pack better
put('mean',split(mn.T)); zz=lambda x:(x<<1)^(x>>31)
# each body as its difference from the average one, and along the list of points
dd=d.transpose(0,2,1).copy(); dd[:,:,1:]-=d.transpose(0,2,1)[:,:,:-1]; put('body',split(zz(dd)))
put('index',split(zz(np.diff(idx,prepend=0)).astype(np.int64)))if 0 else put('index',idx.astype(np.uint32) if len(used)>65535 else idx.astype(np.uint16))
put('src',src.astype(np.uint16)); put('uv',np.round(np.clip(z['uv'][used]*np.array([1,1]),-1,2)*16000+16500).astype(np.uint16)); put('kind',np.column_stack([z['layer'][used]+1,z['slot'][used],z['limb'][back][used],np.round(z['extra'][back][used]*255)]).astype(np.uint8)); put('bend',np.column_stack([np.round(z['wt'][back][used]*255),np.zeros(len(used))]).astype(np.uint8))
H=json.dumps(head,separators=(',',':')).encode(); H+=b' '*(-len(H)%4); raw=np.array([len(H)],np.uint32).tobytes()+H+b''.join(blob); g=gzip.compress(raw,9); open('out/people.bin','wb').write(g); print('people.bin',len(raw),len(g))
SL=len(m['layers']); W=384; o=Image.new('RGB',(W*5,W*((SL+4)//5)))
for i in range(SL): o.paste(Image.open(f'out/layer{i:02d}.png').resize((W,W),Image.LANCZOS),(i%5*W,i//5*W))
o.save('out/wear.webp',quality=82,method=6); s=Image.new('RGB',(448*8,896))
for i in range(8): s.paste(Image.open(f'out/skin{i}.png').resize((448,896),Image.LANCZOS),(i*448,0))
s.save('out/skin.webp',quality=80,method=6); import os; print({f:os.path.getsize('out/'+f) for f in ('wear.webp','skin.webp')})
