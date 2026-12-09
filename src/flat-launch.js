/* flat-launch.js — RETROCHUNG NFC launcher: a gacha machine with the library drum on top.
   Opening the tag URL = scanning the card: the drum finds the album, a capsule rolls down the
   rail, and opening it unlocks the album. The play button then hands off to the flat player. */
const $=s=>document.querySelector(s);
const md=(a,n)=>((a%n)+n)%n;
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const rawId=location.pathname.split('/').filter(Boolean).pop()||'';
const ID=decodeURIComponent(rawId);
const DIRECT=()=>{location.replace(`${location.origin}/play/${encodeURIComponent(ID)}?skip=1`);};
const PLAYURL=`${location.origin}/play/${encodeURIComponent(ID)}?skip=1`;
const PAL=[
 {n:'BLUEPRINT',bg:'#0e1420',pn:'#172033',ln:'#27344f',tx:'#dbe6ff',dm:'#7283a8',ac:'#5b8cff',fg:'#06101f',lcd:'#8fe3ff',lb:'#050b14'},
 {n:'PHOSPHOR',bg:'#0d1411',pn:'#15201b',ln:'#254036',tx:'#d3f0dd',dm:'#6d927d',ac:'#4dffa0',fg:'#03160d',lcd:'#7dff9c',lb:'#040a06'},
 {n:'LILAC',bg:'#14101c',pn:'#1e1829',ln:'#352a4c',tx:'#e8defa',dm:'#8d7cb0',ac:'#b98cff',fg:'#14081f',lcd:'#e2c4ff',lb:'#0a0610'},
 {n:'LIME',bg:'#121410',pn:'#1c2018',ln:'#343c2b',tx:'#e6ecd8',dm:'#848e6e',ac:'#c9f23a',fg:'#141a02',lcd:'#dfff6a',lb:'#080a04'},
 {n:'ROSE',bg:'#1a1216',pn:'#261a21',ln:'#442b37',tx:'#f6dfe8',dm:'#a37888',ac:'#ff6fa8',fg:'#200612',lcd:'#ffb3d1',lb:'#0d0508'},
 {n:'ICE',bg:'#101214',pn:'#1a1d21',ln:'#2d3238',tx:'#e8ecef',dm:'#7f8891',ac:'#ffe066',fg:'#1a1500',lcd:'#e9f4ff',lb:'#07090b'}];
const FONT="'LCD Serif','Songti SC','STSong','Noto Serif CJK SC','Source Han Serif SC','SimSun',serif",MONO="'Space Mono',ui-monospace,Menlo,monospace";
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h;};
const st={pal:Math.min(PAL.length-1,Math.max(0,lsGet('rc_pal',0)|0)),phase:'idle',t0:0,rot:0,agit:0,u:0,tk:-1,chase:lsGet('rc_chase',true)!==false,L:12};
let AL=[],TI=0,N=1;
const elMsg=$('#msg');
const say=t=>{elMsg.style.display='flex';elMsg.textContent=t;};

(async function boot(){
 let THREE;
 try{THREE=await import('three');}catch(e){DIRECT();return;}
 try{const r=await fetch('/api/albums');if(!r.ok)throw new Error('albums '+r.status);const raw=await r.json();
  AL=raw.map(a=>({id:a.id,title:a.title||a.id,artist:a.artist||'—',genre:(a.genre||'OTHER').toString().toUpperCase(),cover:a.cover||null,hue:hue(a.title||a.id),img:null,ready:false}));
 }catch(e){DIRECT();return;}
 TI=AL.findIndex(a=>a.id===ID);if(TI<0||!AL.length){DIRECT();return;}
 N=AL.length;st.L=Math.max(12,Math.min(30,N*2));
 let renderer;try{renderer=new THREE.WebGLRenderer({canvas:$('#c'),antialias:true});}catch(e){DIRECT();return;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 start(THREE,renderer);
})();

function start(THREE,renderer){
const V3=THREE.Vector3;
const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(32,1,.1,80);
scene.add(new THREE.HemisphereLight(0xffffff,0x445566,1.15));
const sun=new THREE.DirectionalLight(0xffffff,1.5);sun.position.set(2,5,4);scene.add(sun);
const rim=new THREE.DirectionalLight(0xaabbff,.6);rim.position.set(-3,2,-3);scene.add(rim);
const glow=new THREE.PointLight(0x5b8cff,1.2,5);glow.position.set(0,1.4,1.5);scene.add(glow);
const M={body:new THREE.MeshStandardMaterial({roughness:.95}),trim:new THREE.MeshStandardMaterial({roughness:.9}),dark:new THREE.MeshStandardMaterial({color:0x07090c,roughness:1}),
 neon:new THREE.MeshBasicMaterial({color:0x5b8cff}),floor:new THREE.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false}),cream:new THREE.MeshStandardMaterial({color:0xe9e4d8,roughness:.55}),
 disc:new THREE.MeshStandardMaterial({color:0x27344f,roughness:.9,transparent:true,opacity:.4,depthWrite:false})};
function rrp(p,w,h,r){const x=-w/2,y=-h/2;p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.quadraticCurveTo(x+w,y,x+w,y+r);p.lineTo(x+w,y+h-r);p.quadraticCurveTo(x+w,y+h,x+w-r,y+h);p.lineTo(x+r,y+h);p.quadraticCurveTo(x,y+h,x,y+h-r);p.lineTo(x,y+r);p.quadraticCurveTo(x,y,x+r,y);return p;}
const box=(w,h,d,m=M.body)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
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
function mkTex(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return {c,t};}
function drawStrip(o,i){const p=P(),a=AL[i],x=o.c.getContext('2d'),W=640,H=160;x.fillStyle=p.pn;x.fillRect(0,0,W,H);paintCover(x,a,12,12,136);
 x.textBaseline='alphabetic';x.textAlign='left';x.fillStyle=p.dm;x.font=`700 22px ${MONO}`;x.fillText(String(i+1).padStart(2,'0')+'  '+a.genre,176,46);
 x.fillStyle=p.tx;x.font=`700 42px ${MONO}`;x.fillText(clip(x,a.title,440),176,96);x.fillStyle=p.dm;x.font=`26px ${MONO}`;x.fillText(clip(x,a.artist,440),176,134);
 x.strokeStyle=p.ln;x.lineWidth=3;x.strokeRect(1.5,1.5,W-3,H-3);o.t.needsUpdate=true;}
function drawBig(o,i){const p=P(),a=AL[i],x=o.c.getContext('2d'),W=256,H=336;x.fillStyle=p.pn;x.fillRect(0,0,W,H);paintCover(x,a,14,14,228);
 x.textBaseline='alphabetic';x.fillStyle=p.dm;x.font=`700 17px ${MONO}`;x.textAlign='left';x.fillText(String(i+1).padStart(2,'0'),16,266);x.textAlign='right';x.fillText(a.genre,240,266);
 x.textAlign='left';x.fillStyle=p.tx;x.font=`700 25px ${MONO}`;x.fillText(clip(x,a.title,224),16,297);x.fillStyle=p.dm;x.font=`15px ${MONO}`;x.fillText(clip(x,a.artist,224),16,321);
 x.strokeStyle=p.ln;x.lineWidth=3;x.strokeRect(1.5,1.5,W-3,H-3);o.t.needsUpdate=true;}
function stripTex(i){let o=SC.get(i);if(!o){o=mkTex(640,160);SC.set(i,o);loadCover(AL[i]);drawStrip(o,i);if(SC.size>40){const k=SC.keys().next().value;SC.get(k).t.dispose();SC.delete(k);}}return o.t;}
function bigTex(i){let o=BC.get(i);if(!o){o=mkTex(256,336);BC.set(i,o);loadCover(AL[i]);drawBig(o,i);}return o.t;}
function redrawAlbum(i){const s=SC.get(i);if(s)drawStrip(s,i);const b=BC.get(i);if(b)drawBig(b,i);}
function redrawAll(){SC.forEach((o,i)=>drawStrip(o,i));BC.forEach((o,i)=>drawBig(o,i));}
/* ---------- LCD ---------- */
const lc=document.createElement('canvas');lc.width=640;lc.height=240;const lx=lc.getContext('2d'),ltex=new THREE.CanvasTexture(lc);ltex.colorSpace=THREE.SRGBColorSpace;
function drawLCD(t){const p=P(),a=AL[TI],w=640,h=240;lx.fillStyle=p.lb;lx.fillRect(0,0,w,h);lx.textBaseline='alphabetic';lx.fillStyle=p.lcd;lx.textAlign='left';
 const big=(s,y,sz)=>{lx.font=`700 ${sz}px ${FONT}`;lx.fillText(s,26,y);};lx.globalAlpha=.6;lx.font=`700 28px ${FONT}`;
 if(st.phase==='done'){lx.fillText('UNLOCKED',26,50);lx.textAlign='right';lx.fillText(a.genre.slice(0,12),w-26,50);lx.textAlign='left';lx.globalAlpha=1;big(a.title.toUpperCase().slice(0,22),134,a.title.length>11?(a.title.length>16?46:60):76);lx.globalAlpha=.72;lx.font=`700 36px ${FONT}`;lx.fillText(a.artist.toUpperCase().slice(0,26),26,188);}
 else{const cur=md(Math.round(st.rot),N);const txt={idle:'READING CARD',card:'READING CARD',spin:'SEEKING '+String(cur+1).padStart(2,'0')+'/'+String(N).padStart(2,'0'),drop:'DISPENSING',roll:'IN TRANSIT',open:'OPENING'}[st.phase]||'';
  lx.fillText('RC-01',26,50);lx.textAlign='right';lx.fillText('BUSY',w-26,50);lx.textAlign='left';lx.globalAlpha=1;big(txt,134,txt.length>10?56:76);
  const f=st.phase==='roll'?st.u:Math.min(1,(performance.now()-st.t0)/2500);lx.globalAlpha=.85;lx.fillRect(26,170,(w-52)*f,18);lx.globalAlpha=.25;lx.fillRect(26+(w-52)*f,170,(w-52)*(1-f),18);}
 lx.globalAlpha=1;lx.fillStyle='rgba(0,0,0,.22)';for(let y=0;y<h;y+=3)lx.fillRect(0,y,w,1);ltex.needsUpdate=true;}
const lcdMat=new THREE.MeshBasicMaterial({map:ltex});
/* ---------- capsule ---------- */
function makeCapsule(r){const g=new THREE.Group();const top=new THREE.Group(),bot=new THREE.Group();g.add(top,bot);
 const tm=new THREE.MeshStandardMaterial({roughness:.45,color:0x5b8cff});
 top.add(new THREE.Mesh(new THREE.SphereGeometry(r,32,16,0,Math.PI*2,0,Math.PI/2),tm));
 bot.add(new THREE.Mesh(new THREE.SphereGeometry(r,32,16,0,Math.PI*2,Math.PI/2,Math.PI/2),M.cream));
 const cap=new THREE.Mesh(new THREE.CircleGeometry(r,32),M.dark);cap.rotation.x=-Math.PI/2;bot.add(cap);
 const band=new THREE.Mesh(new THREE.TorusGeometry(r*1.003,r*.035,6,40),M.dark);band.rotation.x=Math.PI/2;g.add(band);
 g.userData={tm,top,bot};return g;}
/* ---------- rail ---------- */
const HELIX=new V3(1.05,0,1.85);
const curve=(()=>{const pts=[new V3(0,.95,.72),new V3(.5,.9,.98),new V3(1.0,.82,1.32)];const n=18,r=.5,turns=1.5;for(let i=1;i<=n;i++){const f=i/n,a=f*turns*Math.PI*2;pts.push(new V3(HELIX.x+r*Math.sin(a),.78-.52*f,HELIX.z-r*Math.cos(a)));}
 pts.push(new V3(.55,.24,2.38),new V3(.15,.22,2.38));return new THREE.CatmullRomCurve3(pts,false,'catmullrom',.5);})();
const CLEN=curve.getLength();
function buildRail(root){const S=320,P2=[],Lf=[],Rf=[];for(let i=0;i<=S;i++){const u=i/S,p=curve.getPointAt(u),tg=curve.getTangentAt(u),h=new V3().crossVectors(tg,new V3(0,1,0)).normalize();P2.push(p);Lf.push(p.clone().addScaledVector(h,.075));Rf.push(p.clone().addScaledVector(h,-.075));}
 for(const arr of[Lf,Rf]){const c=new THREE.CatmullRomCurve3(arr);put(new THREE.Mesh(new THREE.TubeGeometry(c,S,.02,6,false),M.neon),0,0,0,root);}
 for(let i=0;i<=S;i+=8){const a=Lf[i],b=Rf[i];const m=(a.clone().add(b)).multiplyScalar(.5);const bar=box(.17,.014,.03,M.trim);bar.position.copy(m);bar.position.y-=.012;const tg=curve.getTangentAt(i/S);bar.lookAt(m.clone().add(tg));root.add(bar);}
 for(let i=10;i<S;i+=36){const p=P2[i];if(p.y<.3)continue;const post=box(.03,p.y-.02,.03,M.trim);post.position.set(p.x,(p.y-.02)/2,p.z);root.add(post);}
 put(box(.52,.04,.46,M.trim),.17,.16,2.38,root);const tr=new THREE.Mesh(new THREE.TorusGeometry(.2,.012,8,48),M.neon);tr.rotation.x=Math.PI/2;put(tr,.12,.185,2.38,root);
 for(const s of[-1,1])put(box(.04,.07,.4,M.trim),.12+s*.24,.19,2.38,root);put(box(.5,.07,.04,M.trim),.12,.19,2.6,root);
 put(box(.48,.03,.32,M.trim),0,.925,.7,root);}
/* ---------- machine ---------- */
let cardM,knob,ring,wheel,pivots=[],hero,reveal;const root=new THREE.Group();scene.add(root);
function buildShell(r){put(box(1.5,.1,1.2,M.trim),0,.05,0,r);put(box(1.15,.8,.8,M.body),0,.5,0,r);
 const sh=rrp(new THREE.Shape(),1.5,1.1,.16);const body=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:1,bevelEnabled:false}),M.body);put(body,0,1.45,-.5,r);
 put(box(.5,.26,.06,M.dark),0,1.05,.52,r);put(box(.54,.02,.02,M.neon),0,1.2,.55,r);
 put(box(1.0,.36,.04,M.dark),0,1.8,.52,r);put(new THREE.Mesh(new THREE.PlaneGeometry(.92,.28),lcdMat),0,1.8,.545,r);
 knob=new THREE.Group();knob.position.set(-.42,1.3,.56);r.add(knob);const kb=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.08,32),M.trim);kb.rotation.x=Math.PI/2;knob.add(kb);const kn=box(.035,.24,.025,M.neon);kn.position.z=.05;knob.add(kn);
 put(new THREE.Mesh(new THREE.TorusGeometry(.2,.01,8,48),M.neon),-.42,1.3,.545,r);
 put(box(.38,.38,.04,M.trim),.42,1.3,.54,r);ring=new THREE.Mesh(new THREE.TorusGeometry(.1,.012,8,40),M.neon);put(ring,.42,1.3,.565,r);
 cardM=box(.22,.01,.14,new THREE.MeshStandardMaterial({color:0x5b8cff,roughness:.5}));cardM.visible=false;scene.add(cardM);}
function buildWheel(r){wheel=new THREE.Group();wheel.position.set(0,2.64,0);r.add(wheel);const th=.225,tw=.9,R=.235/(2*Math.sin(Math.PI/12));pivots=[];
 for(let j=0;j<12;j++){const pv=new THREE.Group();wheel.add(pv);const tg=new THREE.Group();tg.position.z=R;pv.add(tg);const fm=new THREE.MeshBasicMaterial({map:stripTex(md(TI-st.L+j-5,N))});
  const b=new THREE.Mesh(new THREE.BoxGeometry(tw,th,.014),[M.dark,M.dark,M.dark,M.dark,fm,M.dark]);tg.add(b);const fr=new THREE.Mesh(new THREE.BoxGeometry(tw+.03,th+.03,.01),new THREE.MeshBasicMaterial({color:0x5b8cff,transparent:true,opacity:0}));fr.position.z=-.008;tg.add(fr);
  pivots.push({pv,tg,fm,fr,jp:j-5,R,idx:-1});}
 for(const s of[-1,1]){const d=new THREE.Mesh(new THREE.CylinderGeometry(.64,.64,.05,64),M.disc);d.rotation.z=Math.PI/2;put(d,s*.5,0,0,wheel);const t=new THREE.Mesh(new THREE.TorusGeometry(.64,.013,8,96),M.neon);t.rotation.y=Math.PI/2;put(t,s*.525,0,0,wheel);put(box(.07,.3,.3,M.body),s*.58,-.52,0,wheel);}
 const ax=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,1.0,20),M.trim);ax.rotation.z=Math.PI/2;wheel.add(ax);put(box(1.0,.035,.035,M.neon),0,.72,0,wheel);}
function updateWheel(){const n=N,f0=Math.floor(st.rot),fr=st.rot-f0,lim=Math.min(3.1,(n-1)/2+.6);
 pivots.forEach(o=>{const d=o.jp-fr,ad=Math.abs(d);o.pv.visible=ad<=lim;if(!o.pv.visible)return;o.pv.rotation.x=d*STEP;const idx=md(f0+o.jp,n);if(idx!==o.idx){o.idx=idx;o.fm.map=stripTex(idx);o.fm.needsUpdate=true;}
  const br=ad<.5?1:Math.max(.16,1-ad*.28);o.fm.color.setScalar(br);const s=Math.max(0,1-ad*1.4);o.tg.position.z=o.R+.06*s;o.fr.material.opacity=s;o.fr.material.color.set(P().ac);});}
buildShell(root);buildRail(root);buildWheel(root);
hero=makeCapsule(.12);hero.visible=false;root.add(hero);
reveal=new THREE.Mesh(new THREE.BoxGeometry(.305*1.25,.40*1.25,.016),[M.dark,M.dark,M.dark,M.dark,new THREE.MeshBasicMaterial({map:bigTex(TI)}),M.dark]);reveal.visible=false;root.add(reveal);
const fc=document.createElement('canvas');fc.width=fc.height=128;{const x=fc.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(0,0,0,.9)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
M.floor.map=new THREE.CanvasTexture(fc);const floor=new THREE.Mesh(new THREE.PlaneGeometry(7,7),M.floor);floor.rotation.x=-Math.PI/2;floor.position.set(.3,.002,1.1);scene.add(floor);
const grid=new THREE.GridHelper(14,56,0x000000,0x000000);grid.material.transparent=true;grid.material.opacity=.5;scene.add(grid);
/* ---------- palette ---------- */
function applyPal(){const p=P(),s=$('#phone').style;s.setProperty('--bg',p.bg);s.setProperty('--pn',p.pn);s.setProperty('--ln',p.ln);s.setProperty('--tx',p.tx);s.setProperty('--dm',p.dm);s.setProperty('--ac',p.ac);s.setProperty('--acfg',p.fg);
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=p.bg;
 scene.background=new THREE.Color(p.bg);scene.fog=new THREE.Fog(p.bg,12,26);M.body.color.set(p.ln);M.disc.color.set(p.ln);M.trim.color.set(p.pn);M.neon.color.set(p.ac);glow.color.set(p.ac);grid.material.color.set(p.ln);cardM.material.color.set(p.ac);
 hero.userData.tm.color.setHSL(AL[TI].hue/360,.55,.5);redrawAll();document.querySelectorAll('#pals button').forEach((b,i)=>b.classList.toggle('on',i===st.pal));}
$('#pals').innerHTML=PAL.map((p,i)=>`<button data-i="${i}" style="background:${p.ac}" aria-label="${p.n}"></button>`).join('');
$('#pals').onclick=e=>{const b=e.target.closest('button');if(b){st.pal=+b.dataset.i;lsSet('rc_pal',st.pal);applyPal();}};
/* ---------- sound (unlocked by the first tap) ---------- */
let ac;function beep(f,d,v=.05,type='square'){try{if(!ac)return;if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.value=v;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d);}catch(e){}}
addEventListener('pointerdown',()=>{try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();}catch(e){}},{once:true});
/* ---------- run sequence ---------- */
const T={card:700,spin:1700,drop:600,roll:5000,open:1300};let spinFrom=0,spinTo=0,lastTick=-1,rollLast=0;
const ease=t=>1-Math.pow(1-t,3),eio=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const cardFrom=new V3(1.5,1.9,1.4),padW=new V3(.42,1.3,.62),chute=new V3(0,.98,.7),tmpq=new THREE.Quaternion(),ax=new V3();
function begin(){st.phase='card';st.t0=performance.now();st.u=0;st.agit=0;st.tk=-1;st.rot=TI-st.L;cardM.visible=true;hero.visible=false;reveal.visible=false;hero.quaternion.identity();
 hero.userData.top.position.y=0;hero.userData.top.rotation.z=0;manual=false;beep(880,.08);setTimeout(()=>beep(1320,.14),90);$('#play').innerHTML='<i></i>SKIP &#9654;';$('#sub').textContent='CARD READ';}
function step(now){const ph=st.phase,el=now-st.t0;
 if(ph==='card'){const f=Math.min(1,el/T.card),e=ease(f);cardM.position.lerpVectors(cardFrom,padW,e);cardM.position.y+=Math.sin(f*Math.PI)*.25;cardM.rotation.set(Math.PI/2,0,(1-e)*.6);
  if(f>=1){st.phase='spin';st.t0=now;beep(520,.05);spinFrom=st.rot;spinTo=TI;lastTick=Math.round(spinFrom);}}
 else if(ph==='spin'){const f=Math.min(1,el/T.spin);knob.rotation.z=-ease(f)*Math.PI*2;st.rot=spinFrom+(spinTo-spinFrom)*ease(f);const ri=Math.round(st.rot);if(ri!==lastTick){lastTick=ri;beep(1100+(md(ri,12))*40,.025,.03);}
  if(f>=1){st.rot=TI;st.phase='drop';st.t0=now;hero.visible=true;hero.position.copy(chute);hero.scale.setScalar(.01);beep(180,.12,.07,'triangle');cardM.visible=false;}}
 else if(ph==='drop'){const f=Math.min(1,el/T.drop);hero.scale.setScalar(Math.max(.01,ease(f)));hero.position.set(chute.x,chute.y+.08+(1-ease(f))*.05,chute.z+.06*(1-f));if(f>=1){st.phase='roll';st.t0=now;rollLast=0;}}
 else if(ph==='roll'){const f=Math.min(1,el/T.roll),u=eio(f);st.u=u;const p=curve.getPointAt(u),tg=curve.getTangentAt(u);hero.position.set(p.x,p.y+.08,p.z);
  const du=u-rollLast;rollLast=u;if(du>0){ax.crossVectors(new V3(0,1,0),tg).normalize();tmpq.setFromAxisAngle(ax,du*CLEN/.12);hero.quaternion.premultiply(tmpq);}
  const tk=Math.floor(u*36);if(tk!==st.tk){st.tk=tk;beep(300+((tk*37)%5)*18,.02,.03);}
  if(f>=1){st.phase='open';st.t0=now;hero.quaternion.identity();hero.position.set(.15,.31,2.38);beep(660,.08);}}
 else if(ph==='open'){const f=Math.min(1,el/T.open),a=ease(Math.min(1,f*1.6)),b=Math.max(0,(f-.3)/.7),e2=ease(b);
  hero.userData.top.position.y=a*.22;hero.userData.top.rotation.z=a*1.1;reveal.visible=b>0;if(b>0){reveal.scale.setScalar(Math.max(.02,e2));reveal.position.set(.15,.31+e2*.75,2.38);reveal.rotation.y=(1-e2)*3.2;}
  if(f>=1){st.phase='done';st.t0=now;$('#play').innerHTML='<i></i>PLAY &#9654;';$('#sub').textContent='UNLOCKED';beep(990,.1);setTimeout(()=>beep(1480,.18),110);}}
 else if(ph==='done'){reveal.position.y=1.06+Math.sin(now/600)*.03;reveal.rotation.y=Math.sin(now/1100)*.18;}}
/* ---------- camera: close on the machine, chase the capsule, frame the tray ---------- */
const orb={tgt:new V3(0,2.0,.4),r:6.6,th:.2,ph:1.42};let manual=false,drag=null;const cv=$('#c');
const CLOSE={tx:0,ty:2.0,tz:.4,r:6.6,th:.2,ph:1.42},WIDE={tx:.2,ty:1.6,tz:1.0,r:9.8,th:.38,ph:1.28};
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,m:0};manual=true;cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{if(!drag)return;drag.m+=Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y);orb.th-=(e.clientX-drag.x)*.008;orb.ph=Math.max(.7,Math.min(1.75,orb.ph-(e.clientY-drag.y)*.006));drag.x=e.clientX;drag.y=e.clientY;});
cv.addEventListener('pointerup',e=>{const d=drag;drag=null;if(d&&d.m<6&&st.phase==='done'){const rc=cv.getBoundingClientRect(),mp=new THREE.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(mp,cam);if(ray.intersectObject(reveal,false).length)location.href=PLAYURL;}});
function resize(){const s=$('#stage');renderer.setSize(s.clientWidth,s.clientHeight,false);cam.aspect=s.clientWidth/Math.max(1,s.clientHeight);cam.updateProjectionMatrix();}
addEventListener('resize',resize);
function setChase(on){st.chase=on;lsSet('rc_chase',on);$('#chase').classList.toggle('on',on);$('#chase').innerHTML='<i></i>CHASE CAM: '+(on?'ON':'OFF');}
$('#chase').onclick=()=>setChase(!st.chase);
$('#replay').onclick=()=>{if(st.phase==='card')return;begin();};
$('#play').onclick=()=>{location.href=PLAYURL;};
let pn=0;
function frame(now){const dt=Math.min(.1,(now-pn)/1000||.016);pn=now;if(document.hidden){requestAnimationFrame(frame);return;}step(now);const ph=st.phase,k=1-Math.exp(-dt*5);
 const tray=ph==='open'||ph==='done',chasing=st.chase&&(ph==='drop'||ph==='roll');
 if(tray||chasing){let tp,off;if(tray){tp=new V3(.15,.85,2.38);off=new V3(.25,.35,2.7);}else{tp=hero.position.clone();off=new V3(0,1.2,3.0).applyAxisAngle(new V3(0,1,0),.7-st.u*1.4);}
  orb.tgt.lerp(tp,k);const rr=off.length(),pp=Math.acos(off.y/rr),tt=Math.atan2(off.x,off.z);let d=tt-orb.th;d=Math.atan2(Math.sin(d),Math.cos(d));orb.th+=d*k;orb.r+=(rr-orb.r)*k;orb.ph+=(pp-orb.ph)*k;manual=false;}
 else if(!manual){const g=(ph==='drop'||ph==='roll')?WIDE:CLOSE;orb.tgt.x+=(g.tx-orb.tgt.x)*k;orb.tgt.y+=(g.ty-orb.tgt.y)*k;orb.tgt.z+=(g.tz-orb.tgt.z)*k;orb.r+=(g.r-orb.r)*k;let d=g.th-orb.th;d=Math.atan2(Math.sin(d),Math.cos(d));orb.th+=d*k;orb.ph+=(g.ph-orb.ph)*k;}
 cam.position.set(orb.tgt.x+orb.r*Math.sin(orb.ph)*Math.sin(orb.th),orb.tgt.y+orb.r*Math.cos(orb.ph),orb.tgt.z+orb.r*Math.sin(orb.ph)*Math.cos(orb.th));cam.lookAt(orb.tgt);
 updateWheel();ring.scale.setScalar(ph==='card'?1+Math.sin(now/250)*.1:1);glow.intensity=ph==='roll'?1.6:1;
 drawLCD(now/1000);renderer.render(scene,cam);requestAnimationFrame(frame);}
setChase(st.chase);applyPal();resize();
(document.fonts&&document.fonts.ready?Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,900))]):Promise.resolve()).then(()=>{redrawAll();setTimeout(begin,500);});
requestAnimationFrame(frame);
window.__launch={st,begin,get N(){return N;}};
}
