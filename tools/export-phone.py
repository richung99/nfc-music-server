"""Turns the phone from the 3D Builds export (built.json) into static/phone.bin: positions, normals and triangles for each material.
   Usage: python3 export-phone.py built.json static/phone.bin      Units become the app's own pixels (0.17 mm each), y up, front to +z."""
import json,base64,struct,sys,numpy as np
b=json.load(open(sys.argv[1]));dec=lambda s,t:np.frombuffer(base64.b64decode(s),t)
MAT={'metal_band':'band','breaks':'gap','front_glass':'glass','screen':'glass','earpiece':'mesh','back_glass':'back','camera_ring':'key','camera_plate':'band','dial':'key','slide_switch':'key','square_key':'key','lamp':'lamp','screw_1':'key','screw_2':'key','screw_3':'key','screw_4':'key','camera_lens':'glass','orange_key':'key','volume_up':'key','volume_down':'key'}
G={}
for x in b['bodies']:
    s=b['shapes'][x['shape']];P=dec(s['positions'],'<f4').reshape(-1,3).astype(float);N=dec(s['normals'],'<f4').reshape(-1,3).astype(float);I=dec(s['indices'],'<u4').astype(int)
    M=np.array(x['matrix']).reshape(4,4).T;P=P@M[:3,:3].T+M[:3,3];N=N@M[:3,:3].T
    P=np.c_[P[:,0],P[:,2],-P[:,1]]/.17;N=np.c_[N[:,0],N[:,2],-N[:,1]]
    nm=x['id'].split('#')[1];parts=[(MAT[nm],I)]
    if nm=='back_glass': # everything cut into the back (seams, speaker holes, wells) gets a material of its own, so it stays dark head-on
        T=I.reshape(-1,3);C=P[T].mean(1)*.17;low=(C[:,2]>-4.41)&(C[:,2]<-2.95)&(abs(C[:,0])<33.3)&(abs(C[:,1])<71.8);parts=[('back',T[~low].ravel()),('well',T[low].ravel())]
    for mt,ii in parts:
        use,k=np.unique(ii,return_inverse=True);g=G.setdefault(mt,[[],[],[],0]);g[0].append(P[use]);g[1].append(N[use]);g[2].append(k.reshape(-1)+g[3]);g[3]+=len(use)
head,body=[],b''
for m,(P,N,I,n) in G.items():
    P,N,I=np.concatenate(P),np.concatenate(N),np.concatenate(I);assert n<65536
    head.append({'m':m,'v':n,'i':len(I),'at':len(body)})
    for a in ((P*50).round().astype('<i2'),(N*127).round().clip(-127,127).astype('i1'),I.astype('<u2')):
        body+=a.tobytes();body+=b'\0'*(-len(body)%4)
h=json.dumps(head).encode();h+=b' '*(-len(h)%4);open(sys.argv[2],'wb').write(struct.pack('<I',len(h))+h+body);print(head,len(body))
