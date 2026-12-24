import glob,numpy as np,re,os
fs=sorted(glob.glob('/tmp/hf/al/*.rgba'));m=re.search(r'_(\d+)x(\d+)',fs[0]);w,h=int(m[1]),int(m[2])
A=[np.fromfile(f,np.uint8).reshape(h,w,4)[:,:,:3] for f in fs];s=np.array([a[80:200,560:720].mean() for a in A]);print(np.percentile(s,[0,25,50,75,100]))
c=np.array([a[::16,::16].reshape(-1,3).mean(0) for a in A]);wall=np.array([a[20:60,1180:1230].mean() for a in A]);print(np.sort(wall)[::15])
g=wall>(np.percentile(wall,5)+np.percentile(wall,95))/2;os.makedirs('/tmp/hf/ref',exist_ok=True)
for k,idx in(('a',np.where(~g)[0]),('b',np.where(g)[0])):
    I=idx[np.linspace(0,len(idx)-1,min(31,len(idx))).astype(int)];M=np.median(np.stack([A[i] for i in I]),axis=0).astype(np.uint8)
    np.dstack([M,np.full((h,w),255,np.uint8)]).tofile(f'/tmp/hf/ref/{k}_{w}x{h}.rgba');open(f'/tmp/hf/ref/{k}.txt','w').write('\n'.join(os.path.basename(fs[i])[:4] for i in idx));print(k,len(idx))
