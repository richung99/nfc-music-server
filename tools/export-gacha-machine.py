"""Turns the 3D Builds export (built.json) into one small binary the launcher loads: src/assets/gacha-machine.bin"""
import json,base64,struct,sys,numpy as np,fast_simplification as fs
b=json.load(open('/home/claude/cad-1363/built.json'))
STEEL='steel'
MAT={'foot':'foot','cabinet':'body','back_wall':'body','deck':'body','bin_tray':'body','drum_back':'body','lower_door':'cream','control_panel':'cream','right_cheek':'cream','left_cheek':'cream','display_bezel':'dark','card_pad':'dark','scene_bezel':'dark','pocket':'white',
 'coin_plate':'brushed','dial_plate':'brushed','crank':'crank','crank_cap':STEEL,'wheel':'white','catch_tray':'white','drum':'drum','right_bearing':'iron','left_bearing':'iron',
 'lit_card_mark':'litA','lit_sign':'litB','lit_hoop_right':'litB','lit_hoop_left':'litB','drum_light':'barB','bin_light':'barC','exit_light':'barC','bin_glass':'glass','drum_glass':'glass'}
NODE={'crank':'crank','crank_cap':'crank','drum':'drum','wheel':'wheel'}
PIV={'crank':(0,-275,690),'drum':(0,0,1515),'wheel':(0,0,841)}
CUT={'crank_cap':300,'screw':420,'lit_hoop_right':1100,'lit_hoop_left':1100,'lock':260,'hinge':200,'bearing':400,'x':1}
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
    if nm.startswith(('cap_','album_','hero_','display_face','scene_face')): continue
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
    # painted features (dial arrows, crank shine, side stars) are their own colour
    paint={'dial_plate':[(('arrow',),'arrow')]}.get(nm)
    if paint:
        if cut: # keep the painted faces exact: use the full mesh
            P=dec(s['positions'],'<f4').reshape(-1,3).astype(float);N=dec(s['normals'],'<f4').reshape(-1,3).astype(float);I=dec(s['indices'],'<u4').astype(int);P=P@M[:3,:3].T+M[:3,3];N=N@M[:3,:3].T
        left=np.ones(len(I)//3,bool);T=I.reshape(-1,3);parts=[]
        for names,m2 in paint:
            mask=np.zeros(len(T),bool)
            for f,g in zip(s['faces'],x['faces']):
                if any(q==n or (n=='arrow' and n in q) for q in g['features'] for n in names): mask[f['first']:f['first']+f['count']]=True
            assert mask.any(),(nm,names);parts.append((m2,T[mask].ravel()));left&=~mask
        parts.append((mat,T[left].ravel()))
    node=NODE.get(nm,'')
    if nm=='window_glass' or nm=='bin_glass' or nm=='drum_glass' or nm=='chute': key=(node,mat,nm)
    else: key=(node,mat,'')
    for mt,ii in parts:
        kk=(node,mt,key[2]);g=G.setdefault(kk,[[],[],[],0]);use,ii2=np.unique(ii,return_inverse=True)
        pv=np.array(PIV.get(node,(0,0,0)));g[0].append(P[use]-pv);g[1].append(N[use]);g[2].append(ii2.reshape(-1)+g[3]);g[3]+=len(use)
import xatlas,trimesh,time
from trimesh.ray.ray_pyembree import RayMeshIntersector
toY=lambda P:np.c_[P[:,0],P[:,2],-P[:,1]]
SKIP=('glass','litA','litB','barB','barC')
g2={};atlas=xatlas.Atlas();order=[]
for k,g in G.items():
    P=np.vstack(g[0]);N=np.vstack(g[1]);I=np.concatenate(g[2]);P,N=toY(P),toY(N)
    g2[k]=[P,N,I,None]
    if k[1] not in SKIP: atlas.add_mesh((P/1000).astype('f4'),I.reshape(-1,3).astype('u4'),N.astype('f4'));order.append(k)
RES=2048
co=xatlas.ChartOptions();co.max_iterations=2;co.normal_seam_weight=4;po=xatlas.PackOptions();po.resolution=RES;po.padding=3;po.bilinear=True;po.create_image=False
atlas.generate(co,po);print('atlas',atlas.width,atlas.height,atlas.chart_count,atlas.utilization)
AW,AH=atlas.width,atlas.height
for n,k in enumerate(order):
    vm,I,uv=atlas[n];P,N,_,_=g2[k];g2[k]=[P[vm],N[vm],I.reshape(-1).astype(int),uv]
# everything that can shade something else (glass and lamps let light through)
piv=lambda k:toY(np.array([PIV.get(k[0],(0,0,0))],float))[0]
V=[];F=[];o=0
def add(p,f):
    global o
    V.append(p);F.append(f+o);o+=len(p)
for k in order: add(g2[k][0]+piv(k),g2[k][2].reshape(-1,3))
caps=[x for x in b['bodies'] if '#cap_' in x['id']];caps.sort(key=lambda x:int(x['id'].split('_')[-1]))
CC=np.array([[x['matrix'][12],x['matrix'][14],-x['matrix'][13]] for x in caps],float)
ball=trimesh.creation.icosphere(2,37.5)
for c in CC: add(ball.vertices+c,ball.faces)
for x in b['bodies']:
    if '#album_' in x['id'] or x['id'].endswith(('scene_face','display_face')):
        s_=b['shapes'][x['shape']];p=dec(s_['positions'],'<f4').reshape(-1,3).astype(float);M=np.array(x['matrix']).reshape(4,4).T;add(toY(p@M[:3,:3].T+M[:3,3]),dec(s_['indices'],'<u4').astype(int).reshape(-1,3))
add(np.array([[-3000,0,-3000],[3000,0,-3000],[3000,0,3000],[-3000,0,3000.]]),np.array([[0,2,1],[0,3,2]]))
RT=RayMeshIntersector(trimesh.Trimesh(np.vstack(V),np.vstack(F),process=False))
rng=np.random.default_rng(1)
def ao(P,N,n=64,far=700.):
    out=np.zeros(len(P));h=np.abs(N[:,0])>.9;a=np.where(h[:,None],[0,1,0],[1,0,0]);T=np.cross(N,a);T/=np.linalg.norm(T,axis=1)[:,None];Bn=np.cross(N,T);Or=P+N*.6
    for s_ in range(n):
        u=(s_+rng.random(len(P)))/n;ph=rng.random(len(P))*2*np.pi;r=np.sqrt(u);D=T*(r*np.cos(ph))[:,None]+Bn*(r*np.sin(ph))[:,None]+N*np.sqrt(1-u)[:,None]
        loc,ri,_=RT.intersects_location(Or,D,multiple_hits=False);d=np.full(len(P),np.inf);d[ri]=np.linalg.norm(loc-Or[ri],axis=1);out+=np.where(d<far,1-(d/far)**.5,0)
    return 1-out/n
# rasterise the atlas: which point of the model each texel is
import cv2
BK=RES//2;bw=int(np.ceil(AW/2));bh=int(np.ceil(AH/2));pos=np.zeros((bh,bw,3),'f4');nor=np.zeros((bh,bw,3),'f4');hit=np.zeros((bh,bw),bool)
for k in order:
    P,N,I,uv=g2[k];P=P+piv(k);q=uv*[bw,bh]
    for t in I.reshape(-1,3):
        a,b_,c=q[t];x0,y0=np.floor(np.min(q[t],0)-1).astype(int);x1,y1=np.ceil(np.max(q[t],0)+1).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,bw-1);y1=min(y1,bh-1)
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(b_[1]-c[1])*(a[0]-c[0])+(c[0]-b_[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        w0=((b_[1]-c[1])*(X-c[0])+(c[0]-b_[0])*(Y-c[1]))/d;w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;w2=1-w0-w1
        e=.5*max(np.abs([b_-a,c-b_,a-c]).max()/abs(d),0);m=(w0>=-e)&(w1>=-e)&(w2>=-e)
        full=(w0>=0)&(w1>=0)&(w2>=0);m&=full|~hit[y0:y1+1,x0:x1+1]
        if not m.any(): continue
        W=np.clip(np.dstack([w0,w1,w2])[m],0,1);W/=W.sum(1)[:,None];pos[y0:y1+1,x0:x1+1][m]=W@P[t];nor[y0:y1+1,x0:x1+1][m]=W@N[t];hit[y0:y1+1,x0:x1+1][m]=True
t0=time.time();nn=nor[hit];nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9;A=np.zeros((bh,bw),'f4');A[hit]=ao(pos[hit].astype(float),nn.astype(float));print('bake',hit.sum(),round(time.time()-t0),'s',A[hit].mean())
img=(A*255).astype('u1');msk=hit.astype('u1');D8=np.ones((3,3),'u1')
bl=cv2.bilateralFilter(img,5,22,2);img=np.where(hit,bl,0).astype('u1')
for _ in range(4):
    nb=cv2.dilate(img,D8);g_=cv2.dilate(msk,D8);img=np.where(msk>0,img,nb).astype('u1');msk=g_
img[msk==0]=200
cv2.imwrite('/home/claude/ao.webp',img,[cv2.IMWRITE_WEBP_QUALITY,82]);cv2.imwrite('/home/claude/ao.png',img)
# floor contact shade and one value per capsule
FG=128;gx,gz=np.meshgrid((np.arange(FG)+.5)/FG*3000-1500,(np.arange(FG)+.5)/FG*3000-1500);fp=np.c_[gx.ravel(),np.full(FG*FG,.2),gz.ravel()];fa=ao(fp,np.tile([0,1.,0],(len(fp),1)),96,1800.).reshape(FG,FG)
cv2.imwrite('/home/claude/ao-floor.webp',(fa*255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,88])
sp=trimesh.creation.icosphere(1,1).vertices;cao=np.array([ao(c+sp*37.6,sp,24,300.).mean() for c in CC]);print('caps',cao.min(),cao.max())
head={'q':.05,'o':1000,'pivots':PIV,'meshes':[],'roll':json.load(open('/home/claude/rollout.json'))};blob=b'';tot=0
for (node,mat,nm),(P,N,I,uv) in g2.items():
    assert len(P)<65536
    q=np.round((P+1000)/.05);assert q.min()>=0 and q.max()<65536
    pad=lambda z:z+b'\0'*(-len(z)%4)
    p=q.astype('<u2').tobytes();n=np.round(np.clip(N,-1,1)*127).astype('i1').tobytes();i=I.astype('<u2').tobytes();u=b'' if uv is None else np.round(uv*65535).astype('<u2').tobytes()
    m={'mat':mat,'node':node,'name':nm,'v':len(P),'i':len(I),'at':len(blob),'uv':int(uv is not None)};blob+=pad(p)+pad(n)+pad(i)+u;head['meshes'].append(m);tot+=len(I)//3;print(node,mat,nm,len(P),len(I)//3)
C={'#f2c230':0,'#3fae6a':1}
caps=[x for x in b['bodies'] if '#cap_' in x['id']];caps.sort(key=lambda x:int(x['id'].split('_')[-1]));cols=sorted({x['color'] for x in caps})
head['capColors']=cols;head['caps']=[]
for x in caps:
    m=np.array(x['matrix']).reshape(4,4).T;z=m[:3,2];c=m[:3,3];head['caps'].append([round(float(v),4) for v in(c[0],c[2],-c[1],z[0],z[2],-z[1])]+[cols.index(x['color']),round(float(cao[len(head['caps'])]),2)])
head['files']={}
for nm_,fn in (('ao','ao.webp'),('floor','ao-floor.webp'),('env','env.jpg')):
    d_=open('/home/claude/'+fn,'rb').read();head['files'][nm_]=[len(blob),len(d_)];blob+=d_+b'\0'*(-len(d_)%4)
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
out=struct.pack('<4sI',b'RCG1',len(h))+h+blob
open(sys.argv[1],'wb').write(out);print('tris',tot,'bytes',len(out));import gzip;print('gz',len(gzip.compress(out)))
