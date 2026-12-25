/* flat-launch.js — RETROCHUNG NFC launcher: a capsule-toy machine with the library drum behind glass on top.
   The machine is a CAD model (static/gacha-machine.bin, made by tools/export-gacha-machine.py); everything that moves,
   lights up or shows an album is driven from here.
   Same sequence as the original arcade cabinet:
   1. the album tag opens this page; the machine is powered off
   2. press and hold anywhere to power it on (this touch is also what lets the phone play sound)
   3. insert the token: tap the token NFC card (Android), hold two fingers (iPhone), or hold click / space (desktop)
   4. the drum finds the album, the crank turns, a capsule drops from the bin, rides the rail into the dish and opens
   5. the screen switches off like a CRT and the player takes over on this same page, so the music can start by itself */
const $=s=>document.querySelector(s);
const md=(a,n)=>((a%n)+n)%n;
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const rawId=location.pathname.split('/').filter(Boolean).pop()||'';
const ID=decodeURIComponent(rawId);
// the player (flat-player.js) is already loaded underneath, waiting; this uncovers it and starts it
function showPlayer(){$('#phone').classList.remove('rc-hidden');if(window.RC_startPlayer)window.RC_startPlayer();}
const DIRECT=()=>{$('#lp').classList.add('rc-hidden');showPlayer();};
const PAL=[
 {n:'BLUEPRINT',bg:'#0e1420',pn:'#172033',ln:'#27344f',tx:'#dbe6ff',dm:'#7283a8',ac:'#5b8cff',fg:'#06101f',lcd:'#8fe3ff',lb:'#050b14'},
 {n:'PHOSPHOR',bg:'#0d1411',pn:'#15201b',ln:'#254036',tx:'#d3f0dd',dm:'#6d927d',ac:'#4dffa0',fg:'#03160d',lcd:'#7dff9c',lb:'#040a06'},
 {n:'LILAC',bg:'#14101c',pn:'#1e1829',ln:'#352a4c',tx:'#e8defa',dm:'#8d7cb0',ac:'#b98cff',fg:'#14081f',lcd:'#e2c4ff',lb:'#0a0610'},
 {n:'LIME',bg:'#121410',pn:'#1c2018',ln:'#343c2b',tx:'#e6ecd8',dm:'#848e6e',ac:'#c9f23a',fg:'#141a02',lcd:'#dfff6a',lb:'#080a04'},
 {n:'ROSE',bg:'#1a1216',pn:'#261a21',ln:'#442b37',tx:'#f6dfe8',dm:'#a37888',ac:'#ff6fa8',fg:'#200612',lcd:'#ffb3d1',lb:'#0d0508'},
 {n:'ICE',bg:'#101214',pn:'#1a1d21',ln:'#2d3238',tx:'#e8ecef',dm:'#7f8891',ac:'#ffe066',fg:'#1a1500',lcd:'#e9f4ff',lb:'#07090b'}];
const FONT="'LCD Serif','Songti SC','STSong','Noto Serif CJK SC','Source Han Serif SC','SimSun',serif",MONO="'Space Mono',ui-monospace,Menlo,monospace";
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h;};
const st={pal:Math.min(PAL.length-1,Math.max(0,lsGet('rc_pal',0)|0)),phase:'idle',t0:0,rot:0,agit:0,u:0,tk:-1,L:12,pw:0,hold:0,token:''};
const HASNFC='NDEFReader' in window,TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0;
let MB=null,AL=[],TI=0,N=1,FROM='';// FROM: owner's first name when the album came from someone else's card
const elMsg=$('#msg');
const say=t=>{elMsg.style.display='flex';elMsg.textContent=t;};

(async function boot(){
 let THREE;
 const mbin=fetch(window.RC_MACHINE||'/gacha-machine.bin').then(r=>{if(!r.ok)throw new Error('machine '+r.status);return r.arrayBuffer();}).catch(()=>null);
 try{THREE=await import('three');}catch(e){DIRECT();return;}
 try{const r=await fetch('/api/albums');if(!r.ok)throw new Error('albums '+r.status);const raw=await r.json();
  AL=raw.map(a=>({id:a.id,title:a.title||a.id,artist:a.artist||'—',genre:(a.genre||'OTHER').toString().toUpperCase(),cover:a.cover||null,hue:hue(a.title||a.id),img:null,ready:false}));
 }catch(e){DIRECT();return;}
 TI=AL.findIndex(a=>a.id===ID);
 // not in your library: it may be someone's album card; it joins the drum for this run only
 if(TI<0){try{const from=new URLSearchParams(location.search).get('from');const r=await fetch(`/api/card/${encodeURIComponent(ID)}${from?`?from=${encodeURIComponent(from)}`:''}`);if(!r.ok)throw 0;const c=await r.json(),a=c.album;
   if(!c.from){TI=AL.findIndex(x=>x.id===a.id);}else{FROM=String(c.from.name||'').toUpperCase().slice(0,14);AL.push({id:a.id,title:a.title||a.id,artist:a.artist||'—',genre:(a.genre||'OTHER').toString().toUpperCase(),cover:a.cover||null,hue:hue(a.title||a.id),img:null,ready:false});TI=AL.length-1;}}catch(e){}}
 if(TI<0||!AL.length){DIRECT();return;}
 N=AL.length;st.L=Math.max(12,Math.min(30,N*2));
 MB=await mbin;if(!MB){DIRECT();return;}
 let renderer;try{renderer=new THREE.WebGLRenderer({canvas:$('#c'),antialias:true});}catch(e){DIRECT();return;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 start(THREE,renderer);
})();

function start(THREE,renderer){
const V3=THREE.Vector3;
const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(32,1,.1,80);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const ANI=Math.min(8,renderer.capabilities.getMaxAnisotropy());
const hemi=new THREE.HemisphereLight(0xffffff,0x445566,.5);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,2.0);sun.position.set(2.2,5.2,4.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
{const c=sun.shadow.camera;c.left=-2;c.right=2;c.top=2.6;c.bottom=-2.2;c.near=1;c.far=12;sun.shadow.bias=-.0004;sun.shadow.normalBias=.012;sun.shadow.radius=3;}
sun.target.position.set(0,1.6,0);scene.add(sun.target);scene.add(sun);
// small procedural studio (gradient dome + three soft boxes) so glossy parts have something to reflect
{const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();const dg=new THREE.SphereGeometry(20,32,16),pos=dg.attributes.position,col=[];
 for(let i=0;i<pos.count;i++){const t=(pos.getY(i)/20+1)/2,v=.04+.5*t*t;col.push(v*.85,v*.92,v);}
 dg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));es.add(new THREE.Mesh(dg,new THREE.MeshBasicMaterial({side:THREE.BackSide,vertexColors:true})));
 const soft=(w,h,x,y,z,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m);};
 soft(9,6,7,9,7,7);soft(5,7,-9,4,-1,3);soft(12,2.5,0,11,2,3.5);soft(10,2,0,3,12,2);soft(7,8,-6,3,11,.9);
 scene.environment=pm.fromScene(es,.03).texture;scene.environmentIntensity=.55;pm.dispose();}
const rim=new THREE.DirectionalLight(0xaabbff,.6);rim.position.set(-3,2,-3);scene.add(rim);
// lamps behind the glass: rail bay, capsule bin, album drum
const lampC=new THREE.PointLight(0xdfe9ff,0,1.7,1.6),lampN=new THREE.PointLight(0xfff4e2,0,1.7,1.6),lampB=new THREE.PointLight(0xdfe9ff,0,1.9,1.6);
lampC.position.set(0,1.08,.36);lampN.position.set(0,2.44,.34);lampB.position.set(0,2.72,.46);scene.add(lampC,lampN,lampB);
const std=o=>new THREE.MeshStandardMaterial(o),lit=()=>new THREE.MeshBasicMaterial({toneMapped:false});
const M={body:std({roughness:.36,metalness:.15}),cream:std({color:0xe9e0cc,roughness:.4}),foot:std({color:0x3a4350,roughness:.55,metalness:.3}),dark:std({color:0x14171c,roughness:.45}),steel:std({color:0xc4cad3,roughness:.24,metalness:.82}),
 crank:new THREE.MeshPhysicalMaterial({color:0xd8382c,roughness:.3,clearcoat:1,clearcoatRoughness:.12}),white:std({color:0xefebe0,roughness:.32}),drum:std({color:0x7c8798,roughness:.38,metalness:.7}),
 rail:std({roughness:.28,metalness:.55,emissiveIntensity:0}),litA:lit(),litB:lit(),litC:lit(),barB:lit(),barC:lit(),
 glass:new THREE.MeshPhysicalMaterial({color:0x9fb4c4,roughness:.03,metalness:0,transparent:true,opacity:.15,depthWrite:false,envMapIntensity:1.6,specularIntensity:1}),
 floor:new THREE.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false}),pit:std({color:0x07090c,roughness:1}),cap:new THREE.MeshPhysicalMaterial({color:0xf2ede0,roughness:.22,clearcoat:1,clearcoatRoughness:.1})};
const V=(x,y,z)=>new V3(x/500,y/500,z/500);// the model is in millimetres; 500 mm is one unit here
const STEP=Math.PI*2/12;
/* ---------- album textures (drum rows + reveal tile) ---------- */
const P=()=>PAL[st.pal];
function loadCover(a){if(a.img||!a.cover)return;a.img=new Image();a.img.onload=()=>{a.ready=true;redrawAlbum(AL.indexOf(a));};a.img.onerror=()=>{a.img=null;a.cover=null;};a.img.src=location.origin+a.cover;}
function paintCover(x,a,px,py,sz){if(a.ready&&a.img){x.drawImage(a.img,px,py,sz,sz);return;}
 const g=x.createLinearGradient(px,py,px+sz,py+sz);g.addColorStop(0,`hsl(${a.hue} 45% 28%)`);g.addColorStop(1,`hsl(${(a.hue+50)%360} 40% 14%)`);x.fillStyle=g;x.fillRect(px,py,sz,sz);
 x.strokeStyle='#f1ece0';x.globalAlpha=.8;x.lineWidth=sz/28;x.beginPath();x.arc(px+sz/2,py+sz*.46,sz*.22,0,7);x.stroke();x.globalAlpha=1;}
const clip=(x,s,w)=>{while(x.measureText(s).width>w&&s.length>3)s=s.slice(0,-1);return s;};
const SC=new Map(),BC=new Map();
function mkTex(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANI;return {c,t};}
function drawStrip(o,i){const p=P(),a=AL[i],x=o.c.getContext('2d'),W=640,H=140;x.setTransform(1.6,0,0,1.6,0,0);x.fillStyle=p.pn;x.fillRect(0,0,W,H);paintCover(x,a,11,11,118);
 x.textBaseline='alphabetic';x.textAlign='left';x.fillStyle=p.dm;x.font=`700 20px ${MONO}`;x.fillText(String(i+1).padStart(2,'0')+'  '+a.genre,152,38);
 x.fillStyle=p.tx;x.font=`700 42px ${MONO}`;x.fillText(clip(x,a.title,470),152,84);x.fillStyle=p.dm;x.font=`25px ${MONO}`;x.fillText(clip(x,a.artist,470),152,119);
 x.strokeStyle=p.ln;x.lineWidth=3;x.strokeRect(1.5,1.5,W-3,H-3);o.t.needsUpdate=true;}
function drawBig(o,i){const p=P(),a=AL[i],x=o.c.getContext('2d'),W=256,H=336;x.setTransform(2,0,0,2,0,0);x.fillStyle=p.pn;x.fillRect(0,0,W,H);paintCover(x,a,14,14,228);
 x.textBaseline='alphabetic';x.fillStyle=p.dm;x.font=`700 17px ${MONO}`;x.textAlign='left';x.fillText(String(i+1).padStart(2,'0'),16,266);x.textAlign='right';x.fillText(a.genre,240,266);
 x.textAlign='left';x.fillStyle=p.tx;x.font=`700 25px ${MONO}`;x.fillText(clip(x,a.title,224),16,297);x.fillStyle=p.dm;x.font=`15px ${MONO}`;x.fillText(clip(x,a.artist,224),16,321);
 x.strokeStyle=p.ln;x.lineWidth=3;x.strokeRect(1.5,1.5,W-3,H-3);o.t.needsUpdate=true;}
function stripTex(i){let o=SC.get(i);if(!o){o=mkTex(1024,224);SC.set(i,o);loadCover(AL[i]);drawStrip(o,i);if(SC.size>40){const k=SC.keys().next().value;SC.get(k).t.dispose();SC.delete(k);}}return o.t;}
function bigTex(i){let o=BC.get(i);if(!o){o=mkTex(512,672);BC.set(i,o);loadCover(AL[i]);drawBig(o,i);}return o.t;}
function redrawAlbum(i){const s=SC.get(i);if(s)drawStrip(s,i);const b=BC.get(i);if(b)drawBig(b,i);}
function redrawAll(){SC.forEach((o,i)=>drawStrip(o,i));BC.forEach((o,i)=>drawBig(o,i));}
/* ---------- LCD ---------- */
const lc=document.createElement('canvas');lc.width=1024;lc.height=224;const lx=lc.getContext('2d'),ltex=new THREE.CanvasTexture(lc);ltex.colorSpace=THREE.SRGBColorSpace;ltex.anisotropy=ANI;
const tokenHow=()=>nfcLive?'TAP YOUR TOKEN CARD':TOUCH?'HOLD TWO FINGERS':'HOLD CLICK OR SPACE';
function lcdLevel(now){if(st.phase==='off'||st.phase==='idle')return 0;if(st.phase==='power')return st.pw<.82?0:(Math.random()<.45?.25:.8);
 if(st.phase==='boot'){const e=now-st.t0;return e<350?(Math.random()<.5?.2:1):1;}return 1;}
function drawLCD(now){const p=P(),a=AL[TI],w=640,h=140;lx.setTransform(1.6,0,0,1.6,0,0);lx.globalAlpha=1;lx.fillStyle=p.lb;lx.fillRect(0,0,w,h);
 const lv=lcdLevel(now);if(lv>0){lx.textBaseline='alphabetic';lx.fillStyle=p.lcd;lx.textAlign='left';
  const hdr=(l,r)=>{lx.globalAlpha=.6*lv;lx.font=`700 21px ${FONT}`;lx.textAlign='left';lx.fillText(l,22,30);lx.textAlign='right';lx.fillText(r,w-22,30);lx.textAlign='left';};
  const big=(s,sz)=>{lx.globalAlpha=lv;lx.font=`700 ${sz}px ${FONT}`;lx.fillText(s,22,86);};
  const fit=s=>s.length>16?42:s.length>11?50:58;
  const bar=f=>{lx.globalAlpha=.85*lv;lx.fillRect(22,108,(w-44)*f,12);lx.globalAlpha=.22*lv;lx.fillRect(22+(w-44)*f,108,(w-44)*(1-f),12);};
  const ph=st.phase,el=now-st.t0;
  if(ph==='power'){hdr('RC-01','POWER');big('POWER '+String(Math.round(st.pw*100)).padStart(3,' ')+'%',54);bar(st.pw);}
  else if(ph==='boot'){hdr('RC-01','BOOT');big('SYSTEM CHECK',52);bar(Math.min(1,el/T.boot));}
  else if(ph==='ready'){hdr('RC-01','READY');big('INSERT TOKEN',54);if(st.hold>0)bar(st.hold);else if(Math.floor(now/600)%2===0){lx.globalAlpha=.75*lv;lx.font=`700 23px ${FONT}`;lx.fillText(tokenHow(),22,122);}}
  else if(ph==='done'){hdr(FROM?('FROM '+FROM):'UNLOCKED',a.genre.slice(0,12));const t=a.title.toUpperCase().slice(0,22);big(t,fit(t));lx.globalAlpha=.72*lv;lx.font=`700 24px ${FONT}`;lx.fillText(a.artist.toUpperCase().slice(0,30),22,122);}
  else{const cur=md(Math.round(st.rot),N);const txt={card:'TOKEN READ',spin:'SEEKING '+String(cur+1).padStart(2,'0')+'/'+String(N).padStart(2,'0'),crank:'DISPENSING',drop:'DISPENSING',roll:'IN TRANSIT',open:'OPENING'}[ph]||'';
   hdr(ph==='card'&&st.token?('HI '+st.token.toUpperCase()).slice(0,18):'RC-01','BUSY');big(txt,txt.length>10?52:58);bar(ph==='roll'?st.u:Math.min(1,el/2500));}}
 lx.globalAlpha=1;lx.fillStyle='rgba(0,0,0,.22)';for(let y=0;y<h;y+=3)lx.fillRect(0,y,w,1);ltex.needsUpdate=true;}
const lcdMat=new THREE.MeshBasicMaterial({map:ltex,toneMapped:false});
/* ---------- the machine model ---------- */
let cardM,wheel,pivots=[],hero,reveal;const root=new THREE.Group();scene.add(root);const NODE={};
const HD=(()=>{const n=new DataView(MB).getUint32(4,true);return JSON.parse(new TextDecoder().decode(new Uint8Array(MB,8,n)));})();
{const base=8+new DataView(MB).getUint32(4,true),up=n=>n+(-n&3);
 for(const k in HD.pivots){const p=HD.pivots[k],g=new THREE.Group();g.position.copy(V(p[0],p[2],-p[1]));root.add(g);NODE[k]=g;}
 for(const m of HD.meshes){let at=base+m.at;const q=new Uint16Array(MB,at,m.v*3);at+=up(m.v*6);const nr=new Int8Array(MB,at,m.v*3);at+=up(m.v*3);const ix=new Uint16Array(MB,at,m.i);
  const pos=new Float32Array(m.v*3);for(let i=0;i<pos.length;i++)pos[i]=(q[i]*HD.q-HD.o)/500;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nr,3,true));g.setIndex(new THREE.BufferAttribute(ix,1));
  const o=new THREE.Mesh(g,M[m.mat]);o.name=m.name||m.mat;const solid=!/^(glass|lit|bar)/.test(m.mat);o.castShadow=solid;o.receiveShadow=solid;if(m.mat==='glass')o.renderOrder=5;(m.node?NODE[m.node]:root).add(o);}}
/* ---------- capsules: a coloured half and an ivory half, as toy machines have them ---------- */
const CR=37.5/500,halfG=(r,w,h,top)=>new THREE.SphereGeometry(r,w,h,0,Math.PI*2,top?0:Math.PI/2,Math.PI/2),HUES=[[.12,.82,.52],[.4,.5,.42],[.6,.75,.52],[.95,.72,.66],[.01,.72,.5]];
function makeCapsule(r){const g=new THREE.Group(),top=new THREE.Group(),bot=new THREE.Group();g.add(top,bot);
 const tm=new THREE.MeshPhysicalMaterial({roughness:.18,clearcoat:1,clearcoatRoughness:.08,side:THREE.DoubleSide});
 top.add(new THREE.Mesh(halfG(r,40,18,true),tm));bot.add(new THREE.Mesh(halfG(r,40,18,false),M.cap));
 const cap=new THREE.Mesh(new THREE.CircleGeometry(r*.97,32),M.pit);cap.rotation.x=-Math.PI/2;bot.add(cap);
 const band=new THREE.Mesh(new THREE.CylinderGeometry(r*1.012,r*1.012,r*.1,40,1,true),M.cap);bot.add(band);
 g.userData={tm,top,bot};return g;}
const NC=HD.caps.length,FIRST=NC-8;// the last eight sit in the pockets of the dispensing wheel; FIRST is the next one out
const capA=new THREE.InstancedMesh(halfG(CR,16,6,true),new THREE.MeshPhysicalMaterial({roughness:.2,clearcoat:1,clearcoatRoughness:.1}),NC),capB=new THREE.InstancedMesh(halfG(CR,16,6,false),M.cap,NC);
const capQ=[],capP=[];{const c=new THREE.Color(),up=new V3(0,1,0),n=new V3();HD.caps.forEach((k,i)=>{capP.push(V(k[0],k[1],k[2]));capQ.push(new THREE.Quaternion().setFromUnitVectors(up,n.set(k[3],k[4],k[5]).normalize()));c.setHSL(...HUES[k[6]%5],THREE.SRGBColorSpace);capA.setColorAt(i,c);});}
capA.castShadow=capB.castShadow=capA.receiveShadow=capB.receiveShadow=true;capA.frustumCulled=capB.frustumCulled=false;root.add(capA,capB);
const _m=new THREE.Matrix4(),_p=new V3(),_q=new THREE.Quaternion(),_s=new V3(1,1,1),_z=new V3(0,0,0),UP=new V3(0,1,0);let capKey='';
// while the crank turns the wheel stirs the bin: the capsules near it lift and settle a little; the pocket ones ride round with it
function placeCaps(stir,now,gone){const w=NODE.wheel.rotation.y,key=stir>0?'':w.toFixed(4)+gone;if(key&&key===capKey)return;capKey=key;
 for(let i=0;i<NC;i++){_p.copy(capP[i]);_q.copy(capQ[i]);if(i>=FIRST){_p.applyAxisAngle(UP,w);_q.premultiply(tmpq0.setFromAxisAngle(UP,w));}
  else if(stir>0){const h=(_p.y-1.9)/.5,near=Math.max(0,1-Math.hypot(_p.x,_p.z)/.62),a=stir*near;_p.y+=a*.016*(1+Math.sin(now/70+_p.x*9))*(.4+h);_p.x+=a*.006*Math.sin(now/90+_p.z*7);_q.premultiply(tmpq0.setFromAxisAngle(UP,a*.12*Math.sin(now/120+_p.x*6)));}
  _m.compose(_p,_q,gone&&i===FIRST?_z:_s);capA.setMatrixAt(i,_m);capB.setMatrixAt(i,_m);}
 capA.instanceMatrix.needsUpdate=capB.instanceMatrix.needsUpdate=true;}
const tmpq0=new THREE.Quaternion();
/* ---------- the capsule's way: measured from the model, so it touches the rods and never passes through them ---------- */
const PATH={drop:V(...HD.path.drop),rail:HD.path.rail.map(p=>V(...p)),fall:HD.path.fall.map(p=>V(...p)),rest:V(...HD.path.rest)};
const CUM=[0];for(let i=1;i<PATH.rail.length;i++)CUM.push(CUM[i-1]+PATH.rail[i].distanceTo(PATH.rail[i-1]));const CLEN=CUM[CUM.length-1];
function railAt(u,out){const d=Math.min(CLEN,Math.max(0,u*CLEN));let i=1;while(i<CUM.length-1&&CUM[i]<d)i++;return out.lerpVectors(PATH.rail[i-1],PATH.rail[i],(d-CUM[i-1])/(CUM[i]-CUM[i-1]));}
/* ---------- screen, card, album drum ---------- */
{const f=new THREE.Mesh(new THREE.PlaneGeometry(343/500,75/500),lcdMat);f.position.copy(V(0,836,278.6));root.add(f);}
cardM=new THREE.Mesh(new THREE.BoxGeometry(86/500,54/500,.004),std({color:0x5b8cff,roughness:.4}));cardM.visible=false;cardM.castShadow=true;root.add(cardM);
const padW=V(-200,690,284),cardFrom=V(-620,560,900);
wheel=NODE.drum;const AR=189/500;
for(let j=0;j<12;j++){const pv=new THREE.Group();wheel.add(pv);const tg=new THREE.Group();pv.add(tg);const fm=new THREE.MeshBasicMaterial({map:stripTex(md(TI-st.L+j-5,N))});
 const b=new THREE.Mesh(new THREE.BoxGeometry(440/500,96/500,4/500),[M.dark,M.dark,M.dark,M.dark,fm,M.dark]);tg.add(b);
 const fr=new THREE.Mesh(new THREE.BoxGeometry(450/500,104/500,2/500),new THREE.MeshBasicMaterial({color:0x5b8cff,transparent:true,opacity:0,toneMapped:false}));fr.position.z=-.003;tg.add(fr);pivots.push({pv,tg,fm,fr,jp:j-5,idx:-1});}
let LD=0;
// twelve plates round the drum; a small library simply repeats, so the drum is always full
function updateWheel(){const n=N,f0=Math.floor(st.rot),fr=st.rot-f0;wheel.children[0].rotation.x=-st.rot*STEP;
 pivots.forEach(o=>{const d=o.jp-fr,ad=Math.abs(d);o.pv.rotation.x=d*STEP;const idx=md(f0+o.jp,n);if(idx!==o.idx){o.idx=idx;o.fm.map=stripTex(idx);o.fm.needsUpdate=true;}
  const br=(ad<.5?1:Math.max(.16,1-ad*.27))*(.1+.9*LD);o.fm.color.setScalar(br);const s=Math.max(0,1-ad*1.4);o.tg.position.z=AR+.022*s;o.fr.material.opacity=s*LD;o.fr.material.color.set(P().ac);});}
hero=makeCapsule(CR);hero.visible=false;root.add(hero);hero.traverse(m=>{if(m.isMesh)m.castShadow=true;});
reveal=new THREE.Mesh(new THREE.BoxGeometry(.42,.55,.012),[M.dark,M.dark,M.dark,M.dark,new THREE.MeshBasicMaterial({map:bigTex(TI),toneMapped:false}),M.dark]);reveal.visible=false;reveal.renderOrder=6;root.add(reveal);
const fc=document.createElement('canvas');fc.width=fc.height=128;{const x=fc.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(0,0,0,.9)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
M.floor.map=new THREE.CanvasTexture(fc);const floor=new THREE.Mesh(new THREE.PlaneGeometry(7,7),M.floor);floor.rotation.x=-Math.PI/2;floor.position.set(0,.002,0);scene.add(floor);
const sfloor=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.ShadowMaterial({opacity:.45}));sfloor.rotation.x=-Math.PI/2;sfloor.position.y=.004;sfloor.receiveShadow=true;scene.add(sfloor);
const grid=new THREE.GridHelper(14,56,0x000000,0x000000);grid.material.transparent=true;grid.material.opacity=.35;scene.add(grid);
/* ---------- palette ---------- */
function applyPal(){const p=P(),s=$('#lp').style;s.setProperty('--bg',p.bg);s.setProperty('--pn',p.pn);s.setProperty('--ln',p.ln);s.setProperty('--tx',p.tx);s.setProperty('--dm',p.dm);s.setProperty('--ac',p.ac);s.setProperty('--acfg',p.fg);
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=p.bg;
 scene.background=new THREE.Color(p.bg);scene.fog=new THREE.Fog(p.bg,12,26);{const h={};_c1.set(p.ac).getHSL(h,THREE.SRGBColorSpace);M.body.color.setHSL(h.h,Math.min(.5,h.s*.55),.3,THREE.SRGBColorSpace);}M.foot.color.set(p.ln);applyPower();grid.material.color.set(p.ln);cardM.material.color.set(p.ac);
 hero.userData.tm.color.setHSL(AL[TI].hue/360,.68,.5,THREE.SRGBColorSpace);redrawAll();document.querySelectorAll('#pals button').forEach((b,i)=>b.classList.toggle('on',i===st.pal));}
$('#pals').innerHTML=PAL.map((p,i)=>`<button data-i="${i}" style="background:${p.ac}" aria-label="${p.n}"></button>`).join('');
$('#pals').onclick=e=>{const b=e.target.closest('button');if(b){st.pal=+b.dataset.i;lsSet('rc_pal',st.pal);applyPal();}};
/* ---------- power: the lights come on in three groups (panel, drum, rail + tray) ---------- */
const _c1=new THREE.Color(),_c2=new THREE.Color(),_c3=new THREE.Color(0xf2f6ff);
const lvl=(a,b)=>Math.min(1,Math.max(0,(st.pw-a)/(b-a)));
const sparkAt=[0,0,0];
function applyPower(){const p=P();_c1.set(p.ln).multiplyScalar(.7);_c2.set(p.ac);const L3=[lvl(.08,.35),lvl(.32,.62),lvl(.58,.92)];
 // while powering, a group that is part-way on flickers like a tube catching
 if(st.phase==='power')for(let i=0;i<3;i++)if(L3[i]>0&&L3[i]<1&&Math.random()<.3)L3[i]*=.25;
 for(let i=0;i<3;i++){if(L3[i]>0&&!sparkAt[i]){sparkAt[i]=1;spark();}if(st.pw===0)sparkAt[i]=0;}
 const lp=(m,k,w=0)=>m.color.copy(_c1).lerp(w?_c3:_c2,k);lp(M.litA,L3[0]);lp(M.litB,L3[1]);lp(M.litC,L3[2]);lp(M.barB,L3[1],1);lp(M.barC,L3[2],1);
 M.rail.color.copy(_c2);M.rail.emissive.copy(_c2);M.rail.emissiveIntensity=.35*L3[2];
 lampC.color.copy(_c3).lerp(_c2,.25);lampC.intensity=.75*L3[2];lampN.intensity=.45*L3[2];lampB.intensity=.7*L3[1];
 const am=.42+.58*L3[1];sun.intensity=1.75*am;hemi.intensity=.35*am;scene.environmentIntensity=.55*am;LD=L3[1];}
/* ---------- sound: beeps, sparks and the power hum (all made after the first touch) ---------- */
let ac,hum=null;
function beep(f,d,v=.05,type='square'){try{if(!ac)return;if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.value=v;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d);}catch(e){}}
function spark(){try{if(!ac)return;const t=ac.currentTime,o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();o.type='square';o.frequency.value=120;f.type='bandpass';f.frequency.value=800;f.Q.value=2;
 g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);o.connect(f);f.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.13);}catch(e){}}
function humInit(){if(!ac||hum)return;try{const g=ac.createGain();g.gain.value=0;g.connect(ac.destination);const o1=ac.createOscillator(),o2=ac.createOscillator(),g1=ac.createGain(),g2=ac.createGain();
 o1.frequency.value=120;o2.frequency.value=240;g1.gain.value=.6;g2.gain.value=.2;o1.connect(g1);g1.connect(g);o2.connect(g2);g2.connect(g);o1.start();o2.start();hum={g,o1,o2};}catch(e){}}
function humTo(v,r=.08,f){if(!hum)return;const t=ac.currentTime;hum.g.gain.cancelScheduledValues(t);hum.g.gain.setValueAtTime(hum.g.gain.value,t);hum.g.gain.linearRampToValueAtTime(v,t+r);
 if(f){hum.o1.frequency.cancelScheduledValues(t);hum.o2.frequency.cancelScheduledValues(t);hum.o1.frequency.linearRampToValueAtTime(f,t+r);hum.o2.frequency.linearRampToValueAtTime(f*2,t+r);}}
/* ---------- input: holds, the token, and the touch that unlocks sound ---------- */
let nfcTried=false,nfcLive=false;
// Android Chrome: listen for the token card (an NFC text record "rc:user:<name>", same as the original arcade).
// scan() has to start inside a touch, so it starts on the first one.
function startNFC(){if(!HASNFC||nfcTried)return;nfcTried=true;
 try{const rd=new NDEFReader();rd.onreading=({message})=>{for(const rec of message.records){if(rec.recordType!=='text')continue;const tx=new TextDecoder(rec.encoding||'utf-8').decode(rec.data);if(tx.startsWith('rc:user:'))token(tx.slice(8));}};
  rd.scan().then(()=>{nfcLive=true;hintFor();}).catch(()=>{});}catch(e){}}
function gesture(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();}catch(e){}humInit();if(window.RC_primeAudio)window.RC_primeAudio();startNFC();}
const held=new Map(),used=new Set();let hold=null;// a finger that completed one step has to lift before it counts again
const useHeld=()=>held.forEach((t,id)=>used.add(id));const HOLD={power:3200,token:1500};
function wantHold(){let fresh=0;held.forEach((t,id)=>{if(!used.has(id))fresh++;});if(st.phase==='off'||st.phase==='power')return fresh?'power':null;
 if(st.phase==='ready'){if(held.has('key')&&!used.has('key'))return'token';let touches=0,mouse=false;held.forEach((t,id)=>{if(used.has(id))return;if(t==='mouse'||t==='pen')mouse=true;else touches++;});return(mouse||touches>=2)?'token':null;}return null;}
function evalHold(){const k=wantHold();if(k&&(!hold||hold.kind!==k)){hold={kind:k,t0:performance.now()};if(k==='power')st.phase='power';}
 else if(!k&&hold){if(hold.kind==='power'&&st.phase==='power'){st.phase='off';humTo(0,.4,120);hintFor();}hold=null;st.hold=0;}}
const stage=$('#stage');
stage.addEventListener('pointerdown',e=>{held.set(e.pointerId,e.pointerType);gesture();evalHold();});
const lift=e=>{used.delete(e.pointerId);if(held.delete(e.pointerId))evalHold();};
addEventListener('pointerup',e=>{gesture();lift(e);});addEventListener('pointercancel',lift);
addEventListener('keydown',e=>{if(e.code!=='Space'||e.repeat)return;e.preventDefault();held.set('key','key');gesture();evalHold();});
addEventListener('keyup',e=>{if(e.code!=='Space')return;used.delete('key');held.delete('key');evalHold();});
stage.addEventListener('contextmenu',e=>e.preventDefault());
const rc=$('#ring'),rx=rc.getContext('2d');let ringShown=-1;
function drawRing(f){const q=Math.round(f*200);if(q===ringShown)return;ringShown=q;rx.clearRect(0,0,240,240);if(f<=0)return;const ac_=P().ac;
 rx.lineWidth=8;rx.strokeStyle=ac_;rx.globalAlpha=.22;rx.beginPath();rx.arc(120,120,96,0,7);rx.stroke();rx.globalAlpha=1;rx.shadowColor=ac_;rx.shadowBlur=18;
 rx.beginPath();rx.arc(120,120,96,-Math.PI/2,-Math.PI/2+Math.PI*2*f);rx.stroke();rx.shadowBlur=0;rx.fillStyle=ac_;rx.globalAlpha=f;rx.beginPath();rx.arc(120,120,10,0,7);rx.fill();rx.globalAlpha=1;}
const hintEl=$('#hint');
function setHint(a,b){hintEl.innerHTML=a?`<span>${a}${b?`<small>${b}</small>`:''}</span>`:'';hintEl.classList.toggle('on',!!a);}
function hintFor(){const ph=st.phase;
 if(ph==='off'||ph==='idle')setHint('HOLD TO POWER ON','PRESS AND HOLD ANYWHERE ON THE MACHINE');
 else if(ph==='power')setHint('POWERING UP','KEEP HOLDING');
 else if(ph==='ready')setHint('INSERT TOKEN',nfcLive?'TAP YOUR TOKEN CARD'+(TOUCH?' · OR HOLD TWO FINGERS':''):TOUCH?'HOLD TWO FINGERS ON THE SCREEN':'HOLD CLICK OR SPACE');
 else setHint('','');}
/* ---------- run sequence ---------- */
const T={boot:1200,card:700,spin:1900,crank:1700,drop:620,roll:4600,fall:800,open:1300,done:2000};let spinFrom=0,spinTo=0,lastTick=-1,rollLast=0;
const ease=t=>1-Math.pow(1-t,3),eio=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const trayPos=PATH.rest,tmpq=new THREE.Quaternion(),ax=new V3(),prevP=new V3();let clicks=0;
// turn the capsule by as much as it moved, so it rolls instead of sliding
function rollBy(){ax.subVectors(hero.position,prevP);const d=ax.length();if(d>1e-6){ax.set(ax.z,0,-ax.x);if(ax.lengthSq()>1e-12){ax.normalize();tmpq.setFromAxisAngle(ax,d/CR);hero.quaternion.premultiply(tmpq);}}prevP.copy(hero.position);}
function powerOn(){useHeld();st.phase='boot';st.t0=performance.now();st.pw=1;hold=null;st.hold=0;humTo(.05,.25,55);setTimeout(()=>humTo(.012,1.5),400);beep(220,.18,.06,'sawtooth');$('#sub').textContent='BOOTING';hintFor();}
function toReady(){st.phase='ready';st.t0=performance.now();hero.visible=false;reveal.visible=false;cardM.visible=false;NODE.crank.rotation.z=0;NODE.wheel.rotation.y=0;placeCaps(0,0,false);$('#sub').textContent='INSERT TOKEN';hintFor();evalHold();}
function token(name){if(st.phase!=='ready')return;useHeld();st.token=name&&name!=='hold'?String(name).slice(0,12):'';window.RC_TOKEN=st.token||undefined;hold=null;st.hold=0;begin();}
function begin(){hintFor();st.phase='card';st.t0=performance.now();st.u=0;st.agit=0;st.tk=-1;st.rot=TI-st.L;cardM.visible=true;hero.visible=false;reveal.visible=false;hero.quaternion.identity();capA.setColorAt(FIRST,hero.userData.tm.color);capA.instanceColor.needsUpdate=true;
 hero.userData.top.position.y=0;hero.userData.top.rotation.z=0;beep(880,.08);setTimeout(()=>beep(1320,.14),90);$('#sub').textContent='TOKEN READ';hintFor();}
function step(now){const ph=st.phase,el=now-st.t0;
 if(ph==='boot'){if(el>=T.boot)toReady();}
 else if(ph==='card'){const f=Math.min(1,el/T.card),e=ease(f);cardM.position.lerpVectors(cardFrom,padW,e);cardM.position.y+=Math.sin(f*Math.PI)*.12;cardM.rotation.set(-(1-e)*.5,(1-e)*.9,(1-e)*.3);
  if(f>=1){st.phase='spin';st.t0=now;beep(520,.05);spinFrom=st.rot;spinTo=TI;lastTick=Math.round(spinFrom);}}
 else if(ph==='spin'){const f=Math.min(1,el/T.spin);st.rot=spinFrom+(spinTo-spinFrom)*ease(f);const ri=Math.round(st.rot);if(ri!==lastTick){lastTick=ri;beep(1100+(md(ri,12))*40,.025,.03);}
  if(f>=1){st.rot=TI;st.phase='crank';st.t0=now;clicks=0;cardM.visible=false;}}
 else if(ph==='crank'){// one full turn of the crank, through its ratchet, brings the next pocket of the wheel over the outlet
  const f=Math.min(1,Math.max(0,(el-150)/(T.crank-300))),n=9,k=f*n,i=Math.floor(k),q=Math.min(1,(k-i)*1.7),g=Math.min(1,(i+q*q*(3-2*q))/n);
  NODE.crank.rotation.z=-g*Math.PI*2;NODE.wheel.rotation.y=-g*Math.PI*2/9;placeCaps(Math.sin(f*Math.PI),now,false);
  if(i!==clicks&&i<=n){clicks=i;beep(150+(i%2)*30,.05,.07,'square');beep(900,.012,.03);}
  if(f>=1){placeCaps(0,now,true);st.phase='drop';st.t0=now;hero.visible=true;hero.position.copy(PATH.drop);prevP.copy(hero.position);hero.quaternion.copy(capQ[FIRST]).premultiply(tmpq.setFromAxisAngle(UP,-Math.PI*2/9));beep(220,.1,.07,'triangle');}}
 else if(ph==='drop'){// down the clear pipe and onto the start of the rail
  const f=Math.min(1,el/T.drop);hero.position.lerpVectors(PATH.drop,PATH.rail[0],f*f);prevP.copy(hero.position);tmpq.setFromAxisAngle(UP,.03);hero.quaternion.premultiply(tmpq);
  if(f>=1){st.phase='roll';st.t0=now;beep(130,.1,.08,'triangle');}}
 else if(ph==='roll'){const f=Math.min(1,el/T.roll),u=.55*f*f+.45*f;st.u=u;railAt(u,hero.position);rollBy();
  const tk=Math.floor(u*40);if(tk!==st.tk){st.tk=tk;beep(300+((tk*37)%5)*18,.02,.03);}
  if(f>=1){st.phase='fall';st.t0=now;st.clunk=0;}}
 else if(ph==='fall'){// tips off the end of the rods into the dish and rocks to rest
  const f=Math.min(1,el/T.fall),h=Math.min(1,f/.42),F=PATH.fall,k=h*(F.length-1),i=Math.min(F.length-2,Math.floor(k));hero.position.lerpVectors(F[i],F[i+1],k-i);
  if(h>=1){const g=(f-.42)/.58,w=Math.sin(g*Math.PI*3)*Math.exp(-g*3.5)*.014;hero.position.set(PATH.rest.x+w,PATH.rest.y+w*w*3,PATH.rest.z);if(!st.clunk){st.clunk=1;beep(120,.12,.08,'triangle');}}
  rollBy();if(f>=1){st.phase='open';st.t0=now;beep(660,.08);qFrom.copy(hero.quaternion);}}
 else if(ph==='open'){const f=Math.min(1,el/T.open),t=ease(Math.min(1,f*3.2)),a=ease(Math.min(1,Math.max(0,f-.22)*2)),b=Math.max(0,(f-.38)/.62),e2=ease(b);
  hero.position.copy(PATH.rest);hero.quaternion.slerpQuaternions(qFrom,qId,t);hero.userData.top.position.y=a*.105;hero.userData.top.rotation.z=a*.35;
  // the album rises out of the open capsule, comes forward through the hand opening and grows once it is clear of the machine
  reveal.visible=b>0;if(b>0){const s=.12+.88*Math.pow(e2,3);reveal.scale.setScalar(s);reveal.position.set(0,PATH.rest.y+.03+e2*e2*.5,PATH.rest.z+Math.min(1,e2*1.5)*.5);reveal.rotation.y=(1-e2)*3.2;}
  if(f>=1){st.phase='done';st.t0=now;$('#sub').textContent=FROM?'FROM '+FROM:'UNLOCKED';beep(990,.1);setTimeout(()=>beep(1480,.18),110);}}
 else if(ph==='done'){const t=el/600;reveal.position.y=PATH.rest.y+.53+Math.sin(t)*.012;reveal.rotation.y=Math.sin(el/1100)*.18;if(el>=T.done){st.phase='handoff';HANDOFF();}}}
const qFrom=new THREE.Quaternion(),qId=new THREE.Quaternion();
// the launcher switches off like a CRT and uncovers the player, which starts the album on this same page
let running=true;
function HANDOFF(){humTo(0,.35);beep(140,.3,.05,'sawtooth');showPlayer();$('#lp').classList.add('off');setTimeout(()=>{$('#lp').classList.add('rc-hidden');running=false;try{renderer.dispose();}catch(e){}},540);}
/* ---------- camera: wide while it is off, close once powered, chase the capsule, frame the tray ---------- */
const cv=$('#c');
// where the camera looks in each part of the run: target, distance, turn and tilt; it always stays in front of the machine
const VIEW={off:[0,1.72,0,7.3,.52,1.44],top:[0,2.2,.1,4.75,.13,1.43],crank:[0,1.78,.3,3.5,-.22,1.36],bay:[0,.74,.1,3.05,.1,1.38],tray:[0,.74,.62,2.5,.1,1.32]};
const orb={tgt:new V3(0,1.72,0),r:7.3,th:.52,ph:1.44};
function resize(){const s=$('#stage');renderer.setSize(s.clientWidth,s.clientHeight,false);cam.aspect=s.clientWidth/Math.max(1,s.clientHeight);cam.updateProjectionMatrix();}
addEventListener('resize',resize);
let pn=0;
function frame(now){if(!running)return;const dt=Math.min(.1,(now-pn)/1000||.016);pn=now;if(document.hidden){requestAnimationFrame(frame);return;}
 if(hold){const f=Math.max(0,Math.min(1,(now-hold.t0)/HOLD[hold.kind]));if(hold.kind==='power'){st.pw=f;humTo(Math.pow(f,2.5)*.03,.08,120+f*8);if(f>=1)powerOn();}else{st.hold=f;if(f>=1)token('hold');}drawRing(hold?f:0);}
 else{drawRing(0);if(st.phase==='off'&&st.pw>0)st.pw=Math.max(0,st.pw-dt*2.5);}
 // the machine trembles as it powers up
 if(st.phase==='power'&&st.pw>.2){const j=(st.pw-.2)*.008;root.position.set((Math.random()-.5)*j,0,(Math.random()-.5)*j*.6);}else root.position.set(0,0,0);
 step(now);const ph=st.phase,dark=ph==='off'||ph==='power'||ph==='idle';
 let g=dark?VIEW.off:ph==='crank'?VIEW.crank:ph==='drop'||ph==='roll'?VIEW.bay:ph==='fall'||ph==='open'||ph==='done'||ph==='handoff'?VIEW.tray:VIEW.top;
 if(ph==='roll')g=[hero.position.x*.35,.5+hero.position.y*.42,.1,2.75,.42-st.u*.7,1.33];
 // narrow or short screens step back until the machine fits
 const fitR=Math.max(1,.62/cam.aspect),k=1-Math.exp(-dt*(dark||ph==='boot'?1.9:ph==='drop'?6:4.2));
 orb.tgt.x+=(g[0]-orb.tgt.x)*k;orb.tgt.y+=(g[1]-orb.tgt.y)*k;orb.tgt.z+=(g[2]-orb.tgt.z)*k;orb.r+=(g[3]*fitR-orb.r)*k;orb.th+=(g[4]-orb.th)*k;orb.ph+=(g[5]-orb.ph)*k;
 cam.position.set(orb.tgt.x+orb.r*Math.sin(orb.ph)*Math.sin(orb.th),orb.tgt.y+orb.r*Math.cos(orb.ph),orb.tgt.z+orb.r*Math.sin(orb.ph)*Math.cos(orb.th));cam.lookAt(orb.tgt);
 applyPower();updateWheel();if(ph==='ready'){_c1.set(0xffffff);M.litA.color.lerp(_c1,.35+.35*Math.sin(now/250));}
 drawLCD(now);renderer.render(scene,cam);requestAnimationFrame(frame);}
placeCaps(0,0,false);applyPal();resize();
(document.fonts&&document.fonts.ready?Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,900))]):Promise.resolve()).then(()=>{redrawAll();st.rot=TI-st.L;st.phase='off';hintFor();evalHold();});
requestAnimationFrame(frame);
window.__launch={st,T,trayPos,begin,token,powerOn,toReady,get N(){return N;},reveal,cardM,THREE,scene,root,cam,orb,VIEW,PATH,CR,railAt,hero,NODE,renderer,draw:frame,stop(){running=false;}};
}
