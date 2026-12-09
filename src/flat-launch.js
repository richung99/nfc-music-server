/* flat-launch.js — RETROCHUNG NFC launcher: a gacha machine with the library drum on top.
   Same sequence as the original arcade cabinet:
   1. the album tag opens this page; the machine is powered off
   2. press and hold anywhere to power it on (this touch is also what lets the phone play sound)
   3. insert the token: tap the token NFC card (Android), hold two fingers (iPhone), or hold click / space (desktop)
   4. the drum finds the album, a capsule rolls out of the mouth and down the rail and opens to unlock it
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
let AL=[],TI=0,N=1,FROM='';// FROM: owner's first name when the album came from someone else's card
const elMsg=$('#msg');
const say=t=>{elMsg.style.display='flex';elMsg.textContent=t;};

(async function boot(){
 let THREE;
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
 let renderer;try{renderer=new THREE.WebGLRenderer({canvas:$('#c'),antialias:true});}catch(e){DIRECT();return;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 start(THREE,renderer);
})();

function start(THREE,renderer){
const V3=THREE.Vector3;
const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(32,1,.1,80);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const ANI=Math.min(8,renderer.capabilities.getMaxAnisotropy());
scene.add(new THREE.HemisphereLight(0xffffff,0x445566,.55));
const sun=new THREE.DirectionalLight(0xffffff,1.9);sun.position.set(2.5,5.5,4.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
{const c=sun.shadow.camera;c.left=-3.2;c.right=3.2;c.top=3.6;c.bottom=-2.2;c.near=1;c.far=14;sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;sun.shadow.radius=3;}
sun.target.position.set(.4,1.2,1.2);scene.add(sun.target);scene.add(sun);
// small procedural studio (gradient dome + three soft boxes) so glossy parts have something to reflect
{const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();const dg=new THREE.SphereGeometry(20,32,16),pos=dg.attributes.position,col=[];
 for(let i=0;i<pos.count;i++){const t=(pos.getY(i)/20+1)/2,v=.04+.5*t*t;col.push(v*.85,v*.92,v);}
 dg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));es.add(new THREE.Mesh(dg,new THREE.MeshBasicMaterial({side:THREE.BackSide,vertexColors:true})));
 const soft=(w,h,x,y,z,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m);};
 soft(9,6,7,9,7,7);soft(5,7,-9,4,-1,3);soft(12,2.5,0,11,2,3.5);soft(10,2,0,3,12,2);
 scene.environment=pm.fromScene(es,.03).texture;scene.environmentIntensity=.55;pm.dispose();}
const rim=new THREE.DirectionalLight(0xaabbff,.6);rim.position.set(-3,2,-3);scene.add(rim);
const glow=new THREE.PointLight(0x5b8cff,1.2,5);glow.position.set(0,1.4,1.5);scene.add(glow);
const M={body:new THREE.MeshStandardMaterial({roughness:.78}),trim:new THREE.MeshStandardMaterial({roughness:.62}),
 rod:new THREE.MeshStandardMaterial({color:0x5b8cff,emissive:0x5b8cff,emissiveIntensity:.45,roughness:.28,metalness:.55}),steel:new THREE.MeshStandardMaterial({color:0xaab2c0,roughness:.32,metalness:.85}),dark:new THREE.MeshStandardMaterial({color:0x07090c,roughness:1}),
 neon:new THREE.MeshBasicMaterial({color:0x5b8cff,toneMapped:false}),neonD:new THREE.MeshBasicMaterial({color:0x5b8cff,toneMapped:false}),neonT:new THREE.MeshBasicMaterial({color:0x5b8cff,toneMapped:false}),floor:new THREE.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false}),cream:new THREE.MeshPhysicalMaterial({color:0xe9e4d8,roughness:.22,clearcoat:1,clearcoatRoughness:.1}),
 disc:new THREE.MeshStandardMaterial({color:0x27344f,roughness:.9,transparent:true,opacity:.4,depthWrite:false})};
function rrp(p,w,h,r){const x=-w/2,y=-h/2;p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.quadraticCurveTo(x+w,y,x+w,y+r);p.lineTo(x+w,y+h-r);p.quadraticCurveTo(x+w,y+h,x+w-r,y+h);p.lineTo(x+r,y+h);p.quadraticCurveTo(x,y+h,x,y+h-r);p.lineTo(x,y+r);p.quadraticCurveTo(x,y,x+r,y);return p;}
const box=(w,h,d,m=M.body)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.userData.sd=sdBox(w,h,d);return o;};
// signed distance helpers (used by the clearance test; local space of the mesh)
function sdBox(w,h,d){const b=new V3(w/2,h/2,d/2);return p=>{const q=new V3(Math.abs(p.x)-b.x,Math.abs(p.y)-b.y,Math.abs(p.z)-b.z);return new V3(Math.max(q.x,0),Math.max(q.y,0),Math.max(q.z,0)).length()+Math.min(Math.max(q.x,q.y,q.z),0);};}
function sdCyl(r,h){return p=>{const dx=Math.hypot(p.x,p.z)-r,dy=Math.abs(p.y)-h/2;return Math.hypot(Math.max(dx,0),Math.max(dy,0))+Math.min(Math.max(dx,dy),0);};}
// box with bevelled edges so the light catches them
function rbox(w,h,d,r,m=M.body){const s=new THREE.Shape(),a=w/2-r,b=h/2-r;s.moveTo(-a,-b);s.lineTo(a,-b);s.lineTo(a,b);s.lineTo(-a,b);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:3,curveSegments:1});g.translate(0,0,-(d-2*r)/2);const o=new THREE.Mesh(g,m);o.userData.sd=sdBox(w,h,d);return o;}
const cyl=(r,h,m=M.steel,seg=24)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),m);o.userData.sd=sdCyl(r,h);return o;};
function put(m,x,y,z,par){m.position.set(x,y,z);par.add(m);return m;}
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
function drawStrip(o,i){const p=P(),a=AL[i],x=o.c.getContext('2d'),W=640,H=160;x.setTransform(1.6,0,0,1.6,0,0);x.fillStyle=p.pn;x.fillRect(0,0,W,H);paintCover(x,a,12,12,136);
 x.textBaseline='alphabetic';x.textAlign='left';x.fillStyle=p.dm;x.font=`700 22px ${MONO}`;x.fillText(String(i+1).padStart(2,'0')+'  '+a.genre,176,46);
 x.fillStyle=p.tx;x.font=`700 42px ${MONO}`;x.fillText(clip(x,a.title,440),176,96);x.fillStyle=p.dm;x.font=`26px ${MONO}`;x.fillText(clip(x,a.artist,440),176,134);
 x.strokeStyle=p.ln;x.lineWidth=3;x.strokeRect(1.5,1.5,W-3,H-3);o.t.needsUpdate=true;}
function drawBig(o,i){const p=P(),a=AL[i],x=o.c.getContext('2d'),W=256,H=336;x.setTransform(2,0,0,2,0,0);x.fillStyle=p.pn;x.fillRect(0,0,W,H);paintCover(x,a,14,14,228);
 x.textBaseline='alphabetic';x.fillStyle=p.dm;x.font=`700 17px ${MONO}`;x.textAlign='left';x.fillText(String(i+1).padStart(2,'0'),16,266);x.textAlign='right';x.fillText(a.genre,240,266);
 x.textAlign='left';x.fillStyle=p.tx;x.font=`700 25px ${MONO}`;x.fillText(clip(x,a.title,224),16,297);x.fillStyle=p.dm;x.font=`15px ${MONO}`;x.fillText(clip(x,a.artist,224),16,321);
 x.strokeStyle=p.ln;x.lineWidth=3;x.strokeRect(1.5,1.5,W-3,H-3);o.t.needsUpdate=true;}
function stripTex(i){let o=SC.get(i);if(!o){o=mkTex(1024,256);SC.set(i,o);loadCover(AL[i]);drawStrip(o,i);if(SC.size>40){const k=SC.keys().next().value;SC.get(k).t.dispose();SC.delete(k);}}return o.t;}
function bigTex(i){let o=BC.get(i);if(!o){o=mkTex(512,672);BC.set(i,o);loadCover(AL[i]);drawBig(o,i);}return o.t;}
function redrawAlbum(i){const s=SC.get(i);if(s)drawStrip(s,i);const b=BC.get(i);if(b)drawBig(b,i);}
function redrawAll(){SC.forEach((o,i)=>drawStrip(o,i));BC.forEach((o,i)=>drawBig(o,i));}
/* ---------- LCD ---------- */
const lc=document.createElement('canvas');lc.width=1024;lc.height=296;const lx=lc.getContext('2d'),ltex=new THREE.CanvasTexture(lc);ltex.colorSpace=THREE.SRGBColorSpace;ltex.anisotropy=ANI;
const tokenHow=()=>nfcLive?'TAP YOUR TOKEN CARD':TOUCH?'HOLD TWO FINGERS':'HOLD CLICK OR SPACE';
function lcdLevel(now){if(st.phase==='off'||st.phase==='idle')return 0;if(st.phase==='power')return st.pw<.82?0:(Math.random()<.45?.25:.8);
 if(st.phase==='boot'){const e=now-st.t0;return e<350?(Math.random()<.5?.2:1):1;}return 1;}
function drawLCD(now){const p=P(),a=AL[TI],w=640,h=185;lx.setTransform(1.6,0,0,1.6,0,0);lx.globalAlpha=1;lx.fillStyle=p.lb;lx.fillRect(0,0,w,h);
 const lv=lcdLevel(now);if(lv>0){lx.textBaseline='alphabetic';lx.fillStyle=p.lcd;lx.textAlign='left';
  const hdr=(l,r)=>{lx.globalAlpha=.6*lv;lx.font=`700 26px ${FONT}`;lx.textAlign='left';lx.fillText(l,24,40);lx.textAlign='right';lx.fillText(r,w-24,40);lx.textAlign='left';};
  const big=(s,sz)=>{lx.globalAlpha=lv;lx.font=`700 ${sz}px ${FONT}`;lx.fillText(s,24,108);};
  const fit=s=>s.length>16?44:s.length>11?56:70;
  const bar=f=>{lx.globalAlpha=.85*lv;lx.fillRect(24,142,(w-48)*f,14);lx.globalAlpha=.22*lv;lx.fillRect(24+(w-48)*f,142,(w-48)*(1-f),14);};
  const ph=st.phase,el=now-st.t0;
  if(ph==='power'){hdr('RC-01','POWER');big('POWER '+String(Math.round(st.pw*100)).padStart(3,' ')+'%',62);bar(st.pw);}
  else if(ph==='boot'){hdr('RC-01','BOOT');big('SYSTEM CHECK',56);bar(Math.min(1,el/T.boot));}
  else if(ph==='ready'){hdr('RC-01','READY');big('INSERT TOKEN',60);if(st.hold>0)bar(st.hold);else if(Math.floor(now/600)%2===0){lx.globalAlpha=.75*lv;lx.font=`700 26px ${FONT}`;lx.fillText(tokenHow(),24,158);}}
  else if(ph==='done'){hdr(FROM?('FROM '+FROM):'UNLOCKED',a.genre.slice(0,12));const t=a.title.toUpperCase().slice(0,22);big(t,fit(t));lx.globalAlpha=.72*lv;lx.font=`700 30px ${FONT}`;lx.fillText(a.artist.toUpperCase().slice(0,26),24,156);}
  else{const cur=md(Math.round(st.rot),N);const txt={card:'TOKEN READ',spin:'SEEKING '+String(cur+1).padStart(2,'0')+'/'+String(N).padStart(2,'0'),drop:'DISPENSING',roll:'IN TRANSIT',open:'OPENING'}[ph]||'';
   hdr(ph==='card'&&st.token?('HI '+st.token.toUpperCase()).slice(0,18):'RC-01','BUSY');big(txt,txt.length>10?54:68);bar(ph==='roll'?st.u:Math.min(1,el/2500));}}
 lx.globalAlpha=1;lx.fillStyle='rgba(0,0,0,.22)';for(let y=0;y<h;y+=3)lx.fillRect(0,y,w,1);ltex.needsUpdate=true;}
const lcdMat=new THREE.MeshBasicMaterial({map:ltex,toneMapped:false});
/* ---------- capsule ---------- */
function makeCapsule(r){const g=new THREE.Group();const top=new THREE.Group(),bot=new THREE.Group();g.add(top,bot);
 const tm=new THREE.MeshPhysicalMaterial({roughness:.2,color:0x5b8cff,clearcoat:1,clearcoatRoughness:.08});
 top.add(new THREE.Mesh(new THREE.SphereGeometry(r,48,24,0,Math.PI*2,0,Math.PI/2),tm));
 bot.add(new THREE.Mesh(new THREE.SphereGeometry(r,48,24,0,Math.PI*2,Math.PI/2,Math.PI/2),M.cream));
 const cap=new THREE.Mesh(new THREE.CircleGeometry(r,32),M.dark);cap.rotation.x=-Math.PI/2;bot.add(cap);
 const band=new THREE.Mesh(new THREE.TorusGeometry(r*1.003,r*.035,10,56),M.dark);band.rotation.x=Math.PI/2;g.add(band);
 g.userData={tm,top,bot};return g;}
/* ---------- rail ---------- */
// The ball (radius BR) rests on two rods (radius ROD, GAP either side of the centre line), so its centre sits LIFT above the
// centre line, along the rail's own "up". Supports live below the cross-ties or on a centre column, never in the ball's path.
const HELIX=new V3(1.05,0,1.85),BR=.12,ROD=.018,GAP=.056,LIFT=Math.sqrt((BR+ROD)*(BR+ROD)-GAP*GAP)+.0015,UPV=new V3(0,1,0);
const curve=(()=>{const pts=[new V3(0,.962,-.14),new V3(0,.957,.22),new V3(0,.95,.72),new V3(.5,.9,.98),new V3(1.05,.78,1.35)];const n=48,r=.5,turns=1.5;for(let i=1;i<=n;i++){const f=i/n,a=f*turns*Math.PI*2;pts.push(new V3(HELIX.x+r*Math.sin(a),.78-.52*f,HELIX.z-r*Math.cos(a)));}
 pts.push(new V3(.78,.24,2.38),new V3(.40,.198,2.38));return new THREE.CatmullRomCurve3(pts,false,'centripetal');})();
const CLEN=curve.getLength();
function frameAt(u){const p=curve.getPointAt(u),t=curve.getTangentAt(u),h=new V3().crossVectors(t,UPV).normalize(),n=new V3().crossVectors(h,t).normalize();return{p,t,h,n};}
const SOLIDS=[];let RODS=[];
// dish: pedestal radius r, height h; the dish is part of a sphere of radius R centred cy above the floor
const DISH={x:.13,z:2.38,r:.28,h:.18,R:.3,cy:.4};
function addSolid(m,par){par.add(m);SOLIDS.push(m);return m;}
function buildRail(root){const S=480,Lf=[],Rf=[];
 for(let i=0;i<=S;i++){const f=frameAt(i/S);Lf.push(f.p.clone().addScaledVector(f.h,GAP));Rf.push(f.p.clone().addScaledVector(f.h,-GAP));}
 RODS=[Lf,Rf];
 for(const arr of[Lf,Rf]){const t=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arr),S,ROD,12,false),M.rod);t.userData.rod=arr;put(t,0,0,0,root);for(const e of[arr[0],arr[S]]){const c=new THREE.Mesh(new THREE.SphereGeometry(ROD,12,8),M.rod);c.position.copy(e);root.add(c);}}
 // planks: rungs that span rod to rod, set in the lower half of the rods so the ball rides over them
 const bm=new THREE.Matrix4();
 for(let i=0;i<=S;i+=10){const f=frameAt(i/S),pl=rbox(2*GAP,.012,.022,.004,M.trim);bm.makeBasis(f.h.clone().negate(),f.n,f.t);pl.quaternion.setFromRotationMatrix(bm);pl.position.copy(f.p).addScaledVector(f.n,-.005);pl.name='plank';addSolid(pl,root);}
 // supports: a pair of poles at each station, one under each rod. Where another stretch of track runs underneath
 // (the stacked turns of the spiral) a pole is set out sideways and reaches its rod with a short bracket.
 const PR=.012,BP=[];for(let k=0;k<=1200;k++){const f=frameAt(k/1200);BP.push(f.p.clone().addScaledVector(f.n,LIFT));}
 const groundAt=(x,z)=>Math.hypot(x-DISH.x,z-DISH.z)<DISH.r?DISH.h:(Math.abs(x)<.575&&Math.abs(z)<.4)?.9:(Math.abs(x)<.75&&Math.abs(z)<.6)?.1:0;
 const clear=(x,z,y0,y1)=>{for(const c of BP){const dy=Math.min(y1,Math.max(y0,c.y));if(Math.hypot(c.x-x,c.y-dy,c.z-z)<BR+PR+.012)return false;}
  for(const arr of RODS)for(const q of arr){if(q.y>y1-.03)continue;if(Math.hypot(q.x-x,q.z-z)<ROD+PR+.01)return false;}return true;};
 const K=Math.round(CLEN/.42);let missed=0;const US=[];
 for(let k=1;k<=K;k++){for(const side of[1,-1]){let done=false;
  for(const du of[0,-.006,.006,-.012,.012,-.02,.02,-.03,.03]){const u=Math.min(1,Math.max(.03,k/K+du)),f=frameAt(u),Q=f.p.clone().addScaledVector(f.h,side*GAP);
   for(const o of[0,.04,.07,.1,.13,.16]){const x=Q.x+f.h.x*side*o,z=Q.z+f.h.z*side*o,g=groundAt(x,z),top=o?Q.y-ROD-.014:Q.y-ROD*.5;if(top-g<.02)continue;
    if(!clear(x,z,g,top+(o?.014:0)))continue;
    const pole=cyl(PR,top-g,M.steel,14);pole.position.set(x,g+(top-g)/2,z);pole.name='pole';addSolid(pole,root);
    if(o){const br=rbox(o+PR*2,.014,.022,.004,M.steel);br.position.set((x+Q.x)/2,top+.007,(z+Q.z)/2);br.rotation.y=-Math.atan2(f.h.z,f.h.x);br.name='bracket';addSolid(br,root);}
    if(g===0){const ft=cyl(.032,.01,M.trim,20);ft.position.set(x,.005,z);addSolid(ft,root);}
    US.push([u,side]);done=true;break;}
   if(done)break;}
  if(!done)missed++;}}
 RAILINFO.missed=missed;RAILINFO.us=US;RAILINFO.stations=K;
 // end: a round pedestal with a spherical dish sunk in its top; the rails stop on the rim and the capsule drops into the dish
 {const D=DISH,pr=[new THREE.Vector2(0,0),new THREE.Vector2(D.r-.012,0),new THREE.Vector2(D.r,.012),new THREE.Vector2(D.r,D.h-.012),new THREE.Vector2(D.r-.012,D.h)];
  const rimIn=Math.sqrt(D.R*D.R-Math.pow(D.cy-D.h,2));pr.push(new THREE.Vector2(rimIn+.008,D.h));
  for(let i=0;i<=24;i++){const x=rimIn*(1-i/24);pr.push(new THREE.Vector2(x,D.cy-Math.sqrt(D.R*D.R-x*x)));}
  const ped=new THREE.Mesh(new THREE.LatheGeometry(pr,72),M.trim);ped.name='dish';
  // solid = cylinder minus the dish sphere (local space), for the clearance audit
  const sc=sdCyl(D.r,D.h);ped.userData.sd=q=>Math.max(sc(new V3(q.x,q.y-D.h/2,q.z)),D.R-Math.hypot(q.x,q.y-D.cy,q.z));put(ped,D.x,0,D.z,root);
  const tr=new THREE.Mesh(new THREE.TorusGeometry((rimIn+D.r)/2,.008,10,72),M.neonT);tr.rotation.x=Math.PI/2;put(tr,D.x,D.h+.003,D.z,root);}
 // chute lip: the rail starts on it; it is fixed to the body front just under the slot
 }
const RAILINFO={};
/* ---------- machine ---------- */
let cardM,knob,ring,wheel,pivots=[],hero,reveal;const root=new THREE.Group();scene.add(root);
// upper body outline with the capsule mouth cut up into its bottom edge (a real opening, not a painted slot)
function bodyShape(){const s=new THREE.Shape(),W=.75,H=.55,R=.16,NW=.22,NH=.38,NR=.07;
 s.moveTo(-W+R,-H);s.lineTo(-NW,-H);s.lineTo(-NW,-H+NH-NR);s.quadraticCurveTo(-NW,-H+NH,-NW+NR,-H+NH);s.lineTo(NW-NR,-H+NH);s.quadraticCurveTo(NW,-H+NH,NW,-H+NH-NR);s.lineTo(NW,-H);
 s.lineTo(W-R,-H);s.quadraticCurveTo(W,-H,W,-H+R);s.lineTo(W,H-R);s.quadraticCurveTo(W,H,W-R,H);s.lineTo(-W+R,H);s.quadraticCurveTo(-W,H,-W,H-R);s.lineTo(-W,-H+R);s.quadraticCurveTo(-W,-H,-W+R,-H);return s;}
const MOUTH={w:.4,top:1.26,back:-.3,portR:.145,portY:.962+LIFT};
function buildShell(r){put(rbox(1.5,.1,1.2,.02,M.trim),0,.05,0,r);put(rbox(1.15,.8,.8,.03,M.body),0,.5,0,r);
 const body=new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape(),{depth:.94,bevelEnabled:true,bevelThickness:.03,bevelSize:.02,bevelSegments:3,curveSegments:10}),M.body);{const ob=sdBox(1.54,1.14,1.0),nb=sdBox(.4,.4,3);body.userData.sd=q=>Math.max(ob(new V3(q.x,q.y,q.z-.47)),-nb(new V3(q.x,q.y-(1.06-1.45),q.z-.47)));}put(body,0,1.45,-.47,r);
 // front face is z=.5. Top to bottom: LCD (1.80) / dial + card pad (1.45) / mouth (0.90-1.26, lit outline)
 const Z=.5;
 // mouth: dark back wall inside, lit outline round the opening
 // tunnel: dark back wall with a round port (lit ring) at capsule height, a closed pocket behind it
 {const pw=new THREE.Shape();pw.moveTo(-.22,-.2);pw.lineTo(.22,-.2);pw.lineTo(.22,.2);pw.lineTo(-.22,.2);pw.closePath();const hole=new THREE.Path();hole.absarc(0,MOUTH.portY-1.08,MOUTH.portR,0,Math.PI*2,true);pw.holes.push(hole);
  const bw=new THREE.Mesh(new THREE.ExtrudeGeometry(pw,{depth:.03,bevelEnabled:false,curveSegments:40}),M.dark);{const sb=sdBox(.44,.4,.03);bw.userData.sd=q=>Math.max(sb(new V3(q.x,q.y,q.z-.015)),MOUTH.portR-Math.hypot(q.x,q.y-(MOUTH.portY-1.08)));}put(bw,0,1.08,MOUTH.back-.015,r);
  put(rbox(.44,.4,.03,.006,M.dark),0,1.08,-.485,r);
  const pr_=new THREE.Mesh(new THREE.TorusGeometry(MOUTH.portR+.008,.008,8,56),M.neon);pr_.userData.sd=q=>Math.hypot(Math.hypot(q.x,q.y)-(MOUTH.portR+.008),q.z)-.008;put(pr_,0,MOUTH.portY,MOUTH.back+.017,r);}
 {const X=.218,Y0=.905,Y1=1.278,q=.07,mp=new THREE.CurvePath();mp.add(new THREE.LineCurve3(new V3(-X,Y0,0),new V3(-X,Y1-q,0)));mp.add(new THREE.QuadraticBezierCurve3(new V3(-X,Y1-q,0),new V3(-X,Y1,0),new V3(-X+q,Y1,0)));
  mp.add(new THREE.LineCurve3(new V3(-X+q,Y1,0),new V3(X-q,Y1,0)));mp.add(new THREE.QuadraticBezierCurve3(new V3(X-q,Y1,0),new V3(X,Y1,0),new V3(X,Y1-q,0)));mp.add(new THREE.LineCurve3(new V3(X,Y1-q,0),new V3(X,Y0,0)));
  const mt=new THREE.Mesh(new THREE.TubeGeometry(mp,96,.008,8,false),M.neon);mt.name='panel:mouth';{const pts=mp.getSpacedPoints(200);mt.userData.sd=q=>{let d=9;for(const c of pts)d=Math.min(d,c.distanceTo(q));return d-.008;};}put(mt,0,0,Z+.004,r);}
 // LCD in a bezel, screws in the bezel corners, glass on top
 const bz=rbox(1.04,.32,.04,.012,M.dark);bz.name='panel:lcd';put(bz,0,1.8,Z+.02,r);put(new THREE.Mesh(new THREE.PlaneGeometry(.9,.26),lcdMat),0,1.8,Z+.0405,r);
 for(const sx of[-1,1])for(const sy of[-1,1]){const sc=cyl(.012,.008,M.steel,14);sc.rotation.x=Math.PI/2;sc.position.set(sx*.49,1.8+sy*.135,Z+.043);r.add(sc);}
 // dial: recessed plate, tick marks, lit ring, knurled knob with a lit pointer
 const DX=-.43,DY=1.45;const dp=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.012,48),M.trim);dp.name='panel:dial';dp.rotation.x=Math.PI/2;put(dp,DX,DY,Z+.006,r);
 const dr=new THREE.Mesh(new THREE.TorusGeometry(.137,.005,8,64),M.neon);put(dr,DX,DY,Z+.013,r);
 for(let k=0;k<12;k++){const a=k/12*Math.PI*2,t=box(.007,k%3?.016:.026,.004,M.neon);t.position.set(DX+Math.sin(a)*.116,DY+Math.cos(a)*.116,Z+.014);t.rotation.z=-a;r.add(t);}
 knob=new THREE.Group();knob.position.set(DX,DY,Z+.012);r.add(knob);
 const kb=new THREE.Mesh(new THREE.CylinderGeometry(.078,.085,.065,48),M.trim);kb.rotation.x=Math.PI/2;kb.position.z=.0325;knob.add(kb);
 for(let k=0;k<24;k++){const a=k/24*Math.PI*2,g=box(.01,.01,.058,M.dark);g.position.set(Math.sin(a)*.082,Math.cos(a)*.082,.0325);g.rotation.z=-a;knob.add(g);}
 const kc=new THREE.Mesh(new THREE.CylinderGeometry(.064,.064,.004,40),M.dark);kc.rotation.x=Math.PI/2;kc.position.z=.067;knob.add(kc);
 const kn=box(.012,.05,.004,M.neon);kn.position.set(0,.032,.07);knob.add(kn);
 // card pad: inset square plate, lit ring and an NFC wave mark
 const PX=.43;const pp=rbox(.27,.27,.03,.01,M.trim);pp.name='panel:pad';put(pp,PX,DY,Z+.015,r);put(box(.235,.235,.004,M.dark),PX,DY,Z+.031,r);
 ring=new THREE.Mesh(new THREE.TorusGeometry(.085,.005,8,56),M.neon);put(ring,PX,DY,Z+.035,r);
 for(let k=1;k<=3;k++){const w=new THREE.Mesh(new THREE.TorusGeometry(.014*k,.003,6,24,Math.PI*.6),M.neon);w.rotation.z=-Math.PI*.3;put(w,PX-.02,DY,Z+.035,r);}
 cardM=box(.22,.01,.14,new THREE.MeshStandardMaterial({color:0x5b8cff,roughness:.5}));cardM.visible=false;scene.add(cardM);}
function buildWheel(r){wheel=new THREE.Group();wheel.position.set(0,2.69,0);r.add(wheel);const th=.225,tw=.95,R=.235/(2*Math.sin(Math.PI/12));pivots=[];
 for(let j=0;j<12;j++){const pv=new THREE.Group();wheel.add(pv);const tg=new THREE.Group();tg.position.z=R;pv.add(tg);const fm=new THREE.MeshBasicMaterial({map:stripTex(md(TI-st.L+j-5,N))});
  const b=new THREE.Mesh(new THREE.BoxGeometry(tw,th,.014),[M.dark,M.dark,M.dark,M.dark,fm,M.dark]);tg.add(b);const fr=new THREE.Mesh(new THREE.BoxGeometry(tw+.03,th+.03,.01),new THREE.MeshBasicMaterial({color:0x5b8cff,transparent:true,opacity:0}));fr.position.z=-.008;tg.add(fr);
  pivots.push({pv,tg,fm,fr,jp:j-5,R,idx:-1});}
 for(const s of[-1,1]){const d=new THREE.Mesh(new THREE.CylinderGeometry(.64,.64,.05,64),M.disc);d.rotation.z=Math.PI/2;put(d,s*.5,0,0,wheel);const t=new THREE.Mesh(new THREE.TorusGeometry(.64,.013,8,96),M.neonD);t.rotation.y=Math.PI/2;put(t,s*.527,0,0,wheel);
  // upright from the body top to the axle, with a bearing hub
  const up=rbox(.06,.7,.14,.01,M.body);put(up,s*.6,-.35,0,wheel);const hb=cyl(.07,.06,M.steel,28);hb.rotation.z=Math.PI/2;put(hb,s*.6,0,0,wheel);}
 const ax=cyl(.035,1.26,M.steel,24);ax.rotation.z=Math.PI/2;wheel.add(ax);}
let LD=0;
function updateWheel(){const n=N,f0=Math.floor(st.rot),fr=st.rot-f0,lim=Math.min(3.1,(n-1)/2+.6);
 pivots.forEach(o=>{const d=o.jp-fr,ad=Math.abs(d);o.pv.visible=ad<=lim;if(!o.pv.visible)return;o.pv.rotation.x=d*STEP;const idx=md(f0+o.jp,n);if(idx!==o.idx){o.idx=idx;o.fm.map=stripTex(idx);o.fm.needsUpdate=true;}
  const br=(ad<.5?1:Math.max(.16,1-ad*.28))*(.12+.88*LD);o.fm.color.setScalar(br);const s=Math.max(0,1-ad*1.4);o.tg.position.z=o.R+.06*s;o.fr.material.opacity=s*LD;o.fr.material.color.set(P().ac);});}
buildShell(root);buildRail(root);buildWheel(root);
hero=makeCapsule(.12);hero.visible=false;root.add(hero);
reveal=new THREE.Mesh(new THREE.BoxGeometry(.305*1.25,.40*1.25,.016),[M.dark,M.dark,M.dark,M.dark,new THREE.MeshBasicMaterial({map:bigTex(TI)}),M.dark]);reveal.visible=false;root.add(reveal);
const fc=document.createElement('canvas');fc.width=fc.height=128;{const x=fc.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(0,0,0,.9)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
M.floor.map=new THREE.CanvasTexture(fc);const floor=new THREE.Mesh(new THREE.PlaneGeometry(7,7),M.floor);floor.rotation.x=-Math.PI/2;floor.position.set(.3,.002,1.1);scene.add(floor);
const sfloor=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.ShadowMaterial({opacity:.45}));sfloor.rotation.x=-Math.PI/2;sfloor.position.y=.004;sfloor.receiveShadow=true;scene.add(sfloor);
root.traverse(m=>{if(m.isMesh&&m.material!==M.neon&&m.material!==M.disc&&m.material!==lcdMat&&!(m.material.isMeshBasicMaterial)){m.castShadow=true;m.receiveShadow=true;}});hero.traverse(m=>{if(m.isMesh)m.castShadow=true;});
const grid=new THREE.GridHelper(14,56,0x000000,0x000000);grid.material.transparent=true;grid.material.opacity=.5;scene.add(grid);
/* ---------- palette ---------- */
function applyPal(){const p=P(),s=$('#lp').style;s.setProperty('--bg',p.bg);s.setProperty('--pn',p.pn);s.setProperty('--ln',p.ln);s.setProperty('--tx',p.tx);s.setProperty('--dm',p.dm);s.setProperty('--ac',p.ac);s.setProperty('--acfg',p.fg);
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=p.bg;
 scene.background=new THREE.Color(p.bg);scene.fog=new THREE.Fog(p.bg,12,26);M.body.color.set(p.ln);M.disc.color.set(p.ln);M.trim.color.set(p.pn);applyPower();glow.color.set(p.ac);grid.material.color.set(p.ln);cardM.material.color.set(p.ac);
 hero.userData.tm.color.setHSL(AL[TI].hue/360,.55,.5);redrawAll();document.querySelectorAll('#pals button').forEach((b,i)=>b.classList.toggle('on',i===st.pal));}
$('#pals').innerHTML=PAL.map((p,i)=>`<button data-i="${i}" style="background:${p.ac}" aria-label="${p.n}"></button>`).join('');
$('#pals').onclick=e=>{const b=e.target.closest('button');if(b){st.pal=+b.dataset.i;lsSet('rc_pal',st.pal);applyPal();}};
/* ---------- power: the lights come on in three groups (panel, drum, rail + tray) ---------- */
const _c1=new THREE.Color(),_c2=new THREE.Color();
const lvl=(a,b)=>Math.min(1,Math.max(0,(st.pw-a)/(b-a)));
const sparkAt=[0,0,0];
function applyPower(){const p=P();_c1.set(p.ln).multiplyScalar(.7);_c2.set(p.ac);const L3=[lvl(.08,.35),lvl(.32,.62),lvl(.58,.92)];
 // while powering, a group that is part-way on flickers like a tube catching
 if(st.phase==='power')for(let i=0;i<3;i++)if(L3[i]>0&&L3[i]<1&&Math.random()<.3)L3[i]*=.25;
 for(let i=0;i<3;i++){if(L3[i]>0&&!sparkAt[i]){sparkAt[i]=1;spark();}if(st.pw===0)sparkAt[i]=0;}
 M.neon.color.copy(_c1).lerp(_c2,L3[0]);M.neonD.color.copy(_c1).lerp(_c2,L3[1]);M.neonT.color.copy(_c1).lerp(_c2,L3[2]);
 M.rod.color.copy(_c1).lerp(_c2,L3[2]);M.rod.emissive.copy(_c2);M.rod.emissiveIntensity=.45*L3[2];
 glow.intensity=(st.phase==='roll'?1.6:1)*L3[0];LD=L3[1];}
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
function setHint(a,b){hintEl.innerHTML=a?`${a}${b?`<small>${b}</small>`:''}`:'';hintEl.classList.toggle('on',!!a);}
function hintFor(){const ph=st.phase;
 if(ph==='off'||ph==='idle')setHint('HOLD TO POWER ON','PRESS AND HOLD ANYWHERE ON THE MACHINE');
 else if(ph==='power')setHint('POWERING UP','KEEP HOLDING');
 else if(ph==='ready')setHint('INSERT TOKEN',nfcLive?'TAP YOUR TOKEN CARD'+(TOUCH?' · OR HOLD TWO FINGERS':''):TOUCH?'HOLD TWO FINGERS ON THE SCREEN':'HOLD CLICK OR SPACE');
 else setHint('','');}
/* ---------- run sequence ---------- */
const T={boot:1200,card:700,spin:1700,drop:1100,fall:900,roll:5000,open:1300,done:2000};let spinFrom=0,spinTo=0,lastTick=-1,rollLast=0;
const ease=t=>1-Math.pow(1-t,3),eio=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const cardFrom=new V3(1.5,1.9,1.4),padW=new V3(.43,1.45,.58),chute=(()=>{const f=frameAt(0);return f.p.clone().addScaledVector(f.n,LIFT);})(),
 mouthIn=new V3(0,.962+LIFT,-.33),trayPos=new V3(DISH.x,DISH.cy-(DISH.R-BR),DISH.z),rollEnd=new V3(),tmpq=new THREE.Quaternion(),ax=new V3();
function powerOn(){useHeld();st.phase='boot';st.t0=performance.now();st.pw=1;hold=null;st.hold=0;humTo(.05,.25,55);setTimeout(()=>humTo(.012,1.5),400);beep(220,.18,.06,'sawtooth');$('#sub').textContent='BOOTING';hintFor();}
function toReady(){st.phase='ready';st.t0=performance.now();hero.visible=false;reveal.visible=false;cardM.visible=false;$('#sub').textContent='INSERT TOKEN';hintFor();evalHold();}
function token(name){if(st.phase!=='ready')return;useHeld();st.token=name&&name!=='hold'?String(name).slice(0,12):'';window.RC_TOKEN=st.token||undefined;hold=null;st.hold=0;begin();}
function begin(){hintFor();st.phase='card';st.t0=performance.now();st.u=0;st.agit=0;st.tk=-1;st.rot=TI-st.L;cardM.visible=true;hero.visible=false;reveal.visible=false;hero.quaternion.identity();
 hero.userData.top.position.y=0;hero.userData.top.rotation.z=0;beep(880,.08);setTimeout(()=>beep(1320,.14),90);$('#sub').textContent='TOKEN READ';hintFor();}
function step(now){const ph=st.phase,el=now-st.t0;
 if(ph==='boot'){if(el>=T.boot)toReady();}
 else if(ph==='card'){const f=Math.min(1,el/T.card),e=ease(f);cardM.position.lerpVectors(cardFrom,padW,e);cardM.position.y+=Math.sin(f*Math.PI)*.25;cardM.rotation.set(Math.PI/2,0,(1-e)*.6);
  if(f>=1){st.phase='spin';st.t0=now;beep(520,.05);spinFrom=st.rot;spinTo=TI;lastTick=Math.round(spinFrom);}}
 else if(ph==='spin'){const f=Math.min(1,el/T.spin);knob.rotation.z=-ease(f)*Math.PI*2;st.rot=spinFrom+(spinTo-spinFrom)*ease(f);const ri=Math.round(st.rot);if(ri!==lastTick){lastTick=ri;beep(1100+(md(ri,12))*40,.025,.03);}
  if(f>=1){st.rot=TI;st.phase='drop';st.t0=now;hero.visible=true;hero.scale.setScalar(1);hero.quaternion.identity();hero.position.copy(mouthIn);rollLast=0;beep(180,.12,.07,'triangle');cardM.visible=false;}}
 else if(ph==='drop'){// the capsule rolls out of the port at the back of the mouth onto the start of the rails
  const f=Math.min(1,el/T.drop),e=f*f;const prev=hero.position.z;hero.position.lerpVectors(mouthIn,chute,e);const dz=hero.position.z-prev;if(dz>0){tmpq.setFromAxisAngle(new V3(1,0,0),dz/BR);hero.quaternion.premultiply(tmpq);}
  if(f>=1){st.phase='roll';st.t0=now;rollLast=0;}}
 else if(ph==='roll'){const f=Math.min(1,el/T.roll),u=eio(f);st.u=u;const fr=frameAt(u),tg=fr.t;hero.position.copy(fr.p).addScaledVector(fr.n,LIFT);
  const du=u-rollLast;rollLast=u;if(du>0){ax.crossVectors(new V3(0,1,0),tg).normalize();tmpq.setFromAxisAngle(ax,du*CLEN/BR);hero.quaternion.premultiply(tmpq);}
  const tk=Math.floor(u*36);if(tk!==st.tk){st.tk=tk;beep(300+((tk*37)%5)*18,.02,.03);}
  if(f>=1){st.phase='fall';st.t0=now;rollEnd.copy(hero.position);}}
 else if(ph==='fall'){// rolls off the end of the rails over the rim and drops into the dish, rocking to rest
  const f=Math.min(1,el/T.fall),h=Math.min(1,f/.45),e=h*h;const prev=hero.position.clone();hero.position.x=rollEnd.x+(trayPos.x-rollEnd.x)*(1-Math.pow(1-h,2));hero.position.z=rollEnd.z+(trayPos.z-rollEnd.z)*h;
  hero.position.y=rollEnd.y+(trayPos.y-rollEnd.y)*e;if(f>.45){const g=(f-.45)/.55,w=Math.sin(g*Math.PI*3)*Math.exp(-g*4)*.05;hero.position.x=trayPos.x+w;hero.position.y=trayPos.y+Math.abs(w)*.15;}
  const dx=hero.position.x-prev.x;tmpq.setFromAxisAngle(new V3(0,0,1),-dx/BR);hero.quaternion.premultiply(tmpq);
  if(f>.45&&!st.clunk){st.clunk=1;beep(120,.12,.08,'triangle');}
  if(f>=1){st.clunk=0;st.phase='open';st.t0=now;hero.quaternion.identity();hero.position.copy(trayPos);rollEnd.copy(trayPos);beep(660,.08);}}
 else if(ph==='open'){const f=Math.min(1,el/T.open);hero.position.lerpVectors(rollEnd,trayPos,ease(Math.min(1,f*3)));const a=ease(Math.min(1,f*1.6)),b=Math.max(0,(f-.3)/.7),e2=ease(b);
  hero.userData.top.position.y=a*.22;hero.userData.top.rotation.z=a*1.1;reveal.visible=b>0;if(b>0){reveal.scale.setScalar(Math.max(.02,e2));reveal.position.set(DISH.x,trayPos.y+e2*.84,DISH.z);reveal.rotation.y=(1-e2)*3.2;}
  if(f>=1){st.phase='done';st.t0=now;$('#sub').textContent=FROM?'FROM '+FROM:'UNLOCKED';beep(990,.1);setTimeout(()=>beep(1480,.18),110);}}
 else if(ph==='done'){reveal.position.y=1.06+Math.sin(now/600)*.03;reveal.rotation.y=Math.sin(now/1100)*.18;if(el>=T.done){st.phase='handoff';HANDOFF();}}}
// the launcher switches off like a CRT and uncovers the player, which starts the album on this same page
let running=true;
function HANDOFF(){humTo(0,.35);beep(140,.3,.05,'sawtooth');showPlayer();$('#lp').classList.add('off');setTimeout(()=>{$('#lp').classList.add('rc-hidden');running=false;try{renderer.dispose();}catch(e){}},540);}
/* ---------- camera: wide while it is off, close once powered, chase the capsule, frame the tray ---------- */
const orb={tgt:new V3(.25,1.5,.6),r:8.8,th:.62,ph:1.36};const cv=$('#c');
const CLOSE={tx:0,ty:2.0,tz:.4,r:6.6,th:.2,ph:1.42},OFFV={tx:.25,ty:1.5,tz:.6,r:8.8,th:.62,ph:1.36};
function resize(){const s=$('#stage');renderer.setSize(s.clientWidth,s.clientHeight,false);cam.aspect=s.clientWidth/Math.max(1,s.clientHeight);cam.updateProjectionMatrix();}
addEventListener('resize',resize);
let pn=0;
function frame(now){if(!running)return;const dt=Math.min(.1,(now-pn)/1000||.016);pn=now;if(document.hidden){requestAnimationFrame(frame);return;}
 if(hold){const f=Math.max(0,Math.min(1,(now-hold.t0)/HOLD[hold.kind]));if(hold.kind==='power'){st.pw=f;humTo(Math.pow(f,2.5)*.03,.08,120+f*8);if(f>=1)powerOn();}else{st.hold=f;if(f>=1)token('hold');}drawRing(hold?f:0);}
 else{drawRing(0);if(st.phase==='off'&&st.pw>0)st.pw=Math.max(0,st.pw-dt*2.5);}
 // the machine trembles as it powers up
 if(st.phase==='power'&&st.pw>.2){const j=(st.pw-.2)*.012;root.position.set((Math.random()-.5)*j,0,(Math.random()-.5)*j*.6);}else root.position.set(0,0,0);
 step(now);const ph=st.phase;
 const tray=ph==='fall'||ph==='open'||ph==='done'||ph==='handoff',chasing=ph==='drop'||ph==='roll',dark=ph==='off'||ph==='power'||ph==='idle';const k=1-Math.exp(-dt*(dark||ph==='boot'?1.7:5));
 if(tray||chasing){let tp,off;if(tray){tp=new V3(DISH.x,.68,DISH.z);off=new V3(.3,.62,2.75);}else{tp=hero.position.clone();const ch=new V3(0,1.2,3.0).applyAxisAngle(new V3(0,1,0),.7-st.u*1.4),fr0=new V3(.15,.32,2.4),b=ph==='drop'?0:Math.min(1,st.u/.09);off=fr0.lerp(ch,b*b*(3-2*b));}
  orb.tgt.lerp(tp,k);const rr=off.length(),pp=Math.acos(off.y/rr),tt=Math.atan2(off.x,off.z);let d=tt-orb.th;d=Math.atan2(Math.sin(d),Math.cos(d));orb.th+=d*k;orb.r+=(rr-orb.r)*k;orb.ph+=(pp-orb.ph)*k;}
 else{const g=dark?OFFV:CLOSE;orb.tgt.x+=(g.tx-orb.tgt.x)*k;orb.tgt.y+=(g.ty-orb.tgt.y)*k;orb.tgt.z+=(g.tz-orb.tgt.z)*k;orb.r+=(g.r-orb.r)*k;let d=g.th-orb.th;d=Math.atan2(Math.sin(d),Math.cos(d));orb.th+=d*k;orb.ph+=(g.ph-orb.ph)*k;}
 cam.position.set(orb.tgt.x+orb.r*Math.sin(orb.ph)*Math.sin(orb.th),orb.tgt.y+orb.r*Math.cos(orb.ph),orb.tgt.z+orb.r*Math.sin(orb.ph)*Math.cos(orb.th));cam.lookAt(orb.tgt);
 applyPower();updateWheel();ring.scale.setScalar(ph==='ready'?1+Math.sin(now/250)*.12:1);
 drawLCD(now);renderer.render(scene,cam);requestAnimationFrame(frame);}
applyPal();resize();
(document.fonts&&document.fonts.ready?Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,900))]):Promise.resolve()).then(()=>{redrawAll();st.rot=TI-st.L;st.phase='off';hintFor();evalHold();});
requestAnimationFrame(frame);
window.__launch={st,T,trayPos,begin,token,powerOn,toReady,mouthIn,chute,MOUTH,get N(){return N;},RAILINFO,reveal,cardM,GAP,THREE,scene,root,frameAt,curve,SOLIDS,RODS:()=>RODS,LIFT,BR,ROD,hero};
}
