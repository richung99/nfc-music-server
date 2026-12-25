"""Turns the 3D Builds export (built.json) into one small binary the launcher loads: src/assets/gacha-machine.bin"""
import json,base64,struct,sys,numpy as np,fast_simplification as fs
b=json.load(open('/home/claude/cad-1363/built.json'))
STEEL='steel'
MAT={'foot':'foot','cabinet':'body','back_wall':'body','deck':'body','bin_tray':'body','drum_back':'body','lower_door':'cream','control_panel':'cream','right_cheek':'cream','left_cheek':'cream','display_bezel':'dark','card_pad':'dark',
 'coin_plate':STEEL,'dial_plate':STEEL,'window_trim':STEEL,'rail_frame':STEEL,'crank':'crank','crank_cap':STEEL,'wheel':'white','catch_dish':'white','drum':'drum','right_bearing':'drum','left_bearing':'drum','rail':'rail',
 'lit_card_mark':'litA','lit_sign':'litB','lit_hoop_right':'litB','lit_hoop_left':'litB','drum_light':'barB','lit_port':'litC','lit_window':'litC','lit_dish':'litC','bay_light':'barC','bin_light':'barC',
 'window_glass':'glass','bin_glass':'glass','drum_glass':'glass','chute':'glass'}
NODE={'crank':'crank','crank_cap':'crank','drum':'drum','wheel':'wheel'}
PIV={'crank':(0,-275,690),'drum':(0,0,1515),'wheel':(0,0,841)}
CUT={'rail':6500,'catch_dish':2200,'lit_port':700,'lit_dish':700,'crank_cap':300,'screw':170,'lit_hoop_right':1100,'lit_hoop_left':1100,'crank':2600,'lock':260,'hinge':200,'bearing':400,'rail_frame':2600}
dec=lambda s,t:np.frombuffer(base64.b64decode(s),t)
def crease(V,F,ang=38):
    tri=V[F];n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);A=np.linalg.norm(n,axis=1);k=A>1e-6;F,n,A=F[k],n[k],A[k];u=n/A[:,None]
    at=[[] for _ in V]
    for i,f in enumerate(F):
        for v in f: at[v].append(i)
    c=np.cos(np.radians(ang));P,N,I,key=[],[],[],{}
    for i,f in enumerate(F):
        for v in f:
            a=np.array(at[v]);m=a[u[a]@u[i]>c];q=n[m].sum(0);q/=np.linalg.norm(q)+1e-12
            kk=(v,*np.round(q*60).astype(int))
            if kk not in key: key[kk]=len(P);P.append(V[v]);N.append(q)
            I.append(key[kk])
    return np.array(P),np.array(N),np.array(I)
cache={};G={}
for x in b['bodies']:
    nm=x['id'].split('#')[1]
    if nm.startswith(('cap_','album_','hero_','display_face')): continue
    kind='screw' if nm.startswith('screw') else 'hinge' if nm.startswith('hinge') else 'lock' if nm.endswith('_lock') else 'bearing' if 'bearing' in nm else nm
    mat=MAT.get(nm,STEEL);cut=CUT.get(kind)
    s=b['shapes'][x['shape']]
    if (x['shape'],cut) not in cache:
        P=dec(s['positions'],'<f4').reshape(-1,3).astype(float);N=dec(s['normals'],'<f4').reshape(-1,3).astype(float);I=dec(s['indices'],'<u4').astype(int)
        if cut and len(I)//3>cut:
            w,inv=np.unique(np.round(P,3),axis=0,return_inverse=True);F=inv.reshape(-1)[I].reshape(-1,3);F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
            v2,f2=fs.simplify(w.astype('f4'),F.astype('i4'),target_reduction=1-cut/len(F));P,N,I=crease(v2.astype(float),f2)
        cache[(x['shape'],cut)]=(P,N,I)
    P,N,I=cache[(x['shape'],cut)]
    M=np.array(x['matrix']).reshape(4,4).T;P=P@M[:3,:3].T+M[:3,3];N=N@M[:3,:3].T
    parts=[(mat,I)]
    if nm=='dial_plate':  # the printed arrows are their own colour
        red=[f for f,g in zip(s['faces'],x['faces']) if any('arrow' in q for q in g['features'])]
        mask=np.zeros(len(I)//3,bool)
        for f in red: mask[f['first']:f['first']+f['count']]=True
        parts=[(mat,I.reshape(-1,3)[~mask].ravel()),('crank',I.reshape(-1,3)[mask].ravel())]
    node=NODE.get(nm,'')
    if nm=='window_glass' or nm=='bin_glass' or nm=='drum_glass' or nm=='chute': key=(node,mat,nm)
    else: key=(node,mat,'')
    for mt,ii in parts:
        kk=(node,mt,key[2]);g=G.setdefault(kk,[[],[],[],0]);use,ii2=np.unique(ii,return_inverse=True)
        pv=np.array(PIV.get(node,(0,0,0)));g[0].append(P[use]-pv);g[1].append(N[use]);g[2].append(ii2.reshape(-1)+g[3]);g[3]+=len(use)
head={'q':.05,'o':1000,'pivots':PIV,'meshes':[]};blob=b'';tot=0
for (node,mat,nm),g in G.items():
    P=np.vstack(g[0]);N=np.vstack(g[1]);I=np.concatenate(g[2]);assert len(P)<65536
    # Z up / front -Y  ->  Y up / front +Z
    P=np.c_[P[:,0],P[:,2],-P[:,1]];N=np.c_[N[:,0],N[:,2],-N[:,1]]
    q=np.round((P+1000)/.05);assert q.min()>=0 and q.max()<65536
    p=q.astype('<u2').tobytes();n=np.round(np.clip(N,-1,1)*127).astype('i1').tobytes();i=I.astype('<u2').tobytes()
    pad=lambda z:z+b'\0'*(-len(z)%4)
    m={'mat':mat,'node':node,'name':nm,'v':len(P),'i':len(I),'at':len(blob)};blob+=pad(p)+pad(n)+pad(i);head['meshes'].append(m);tot+=len(I)//3;print(node,mat,nm,len(P),len(I)//3)
C={'#f2c230':0,'#3fae6a':1}
caps=[x for x in b['bodies'] if '#cap_' in x['id']];caps.sort(key=lambda x:int(x['id'].split('_')[-1]));cols=sorted({x['color'] for x in caps})
head['capColors']=cols;head['caps']=[]
for x in caps:
    m=np.array(x['matrix']).reshape(4,4).T;z=m[:3,2];c=m[:3,3];head['caps'].append([round(float(v),4) for v in(c[0],c[2],-c[1],z[0],z[2],-z[1])]+[cols.index(x['color'])])
cp=json.load(open('/home/claude/capsule_path.json'));t=lambda p:[round(p[0],2),round(p[2],2),round(-p[1],2)]
head['path']={'drop':t(cp['drop']),'rail':[t(p) for p in cp['rail'][::3]+[cp['rail'][-1]]],'fall':[t(p) for p in cp['fall']],'rest':t(cp['rest'])}
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
out=struct.pack('<4sI',b'RCG1',len(h))+h+blob
open(sys.argv[1],'wb').write(out);print('tris',tot,'bytes',len(out));import gzip;print('gz',len(gzip.compress(out)))
