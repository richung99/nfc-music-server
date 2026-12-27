"""Turns the handheld from the 3D Builds export (built.json) into static/phone.bin: positions, normals and triangles for each material.
   Usage: python3 export-phone.py built.json static/phone.bin      Units become the app's own pixels (0.17 mm each), y up, front to +z."""
import json,base64,struct,sys,numpy as np
b=json.load(open(sys.argv[1]));dec=lambda s,t:np.frombuffer(base64.b64decode(s),t)
MAT={'body':'body','front_glass':'glass','screen':'glass','cartridge':'cart','bumper_l':'bumper','bumper_r':'bumper','battery_door':'door'}
G={}
for x in b['bodies']:
    nm=x['id'].split('#')[1];s=b['shapes'][x['shape']];P=dec(s['positions'],'<f4').reshape(-1,3).astype(float);N=dec(s['normals'],'<f4').reshape(-1,3).astype(float);I=dec(s['indices'],'<u4').astype(int)
    M=np.array(x['matrix']).reshape(4,4).T;P=P@M[:3,:3].T+M[:3,3];N=N@M[:3,:3].T
    P=np.c_[P[:,0],P[:,2],-P[:,1]]/.17;N=np.c_[N[:,0],N[:,2],-N[:,1]]
    mt='well' if nm.startswith('recess_') else MAT.get(nm,'key');g=G.setdefault(mt,[[],[],[],0]);g[0].append(P);g[1].append(N);g[2].append(I+g[3]);g[3]+=len(P)
head,body=[],b''
for m,(P,N,I,n) in G.items():
    P,N,I=np.concatenate(P),np.concatenate(N),np.concatenate(I);assert n<65536,(m,n)
    head.append({'m':m,'v':n,'i':len(I),'at':len(body)})
    for a in ((P*50).round().astype('<i2'),(N*127).round().clip(-127,127).astype('i1'),I.astype('<u2')):
        body+=a.tobytes();body+=b'\0'*(-len(body)%4)
h=json.dumps(head).encode();h+=b' '*(-len(h)%4);open(sys.argv[2],'wb').write(struct.pack('<I',len(h))+h+body);print([(q['m'],q['v']) for q in head],len(body))
