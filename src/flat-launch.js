/* flat-launch.js — RETROCHUNG NFC launcher: a capsule-toy machine with the library drum behind glass on top.
   The machine is a CAD model (static/gacha-machine.bin, made by tools/export-gacha-machine.py); everything that moves,
   lights up or shows an album is driven from here. The look is photographic: light and reflections come from a photographed
   shopping arcade (Poly Haven, CC0), the soft shade in the corners is baked into the model file, and a little bloom is added last.
   Same sequence as the original arcade cabinet:
   1. the album tag opens this page; the machine is powered off
   2. press and hold anywhere to power it on (this touch is also what lets the phone play sound)
   3. insert the token: tap the token NFC card (Android), hold two fingers (iPhone), or hold click / space (desktop)
   4. the drum finds the album, the crank turns, the pixel screen shows
      the capsule on its way down (another little film each time, see flat-launch-show.js), and it rolls out of the flap and opens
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
 // a card for your own album while no Drive is connected: ask once, then come back to this card
 if(TI<0){try{const m=await(await fetch('/api/me')).json();if(m.multiTenant&&m.email&&!m.driveLinked&&!sessionStorage.getItem('rc_drive_ask')){sessionStorage.setItem('rc_drive_ask','1');location.replace('/auth/google?back='+encodeURIComponent(location.pathname+location.search));return;}}catch(e){}}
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
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
const ANI=Math.min(8,renderer.capabilities.getMaxAnisotropy());
const HD=(()=>{const n=new DataView(MB).getUint32(4,true);return JSON.parse(new TextDecoder().decode(new Uint8Array(MB,8,n)));})(),BASE=8+new DataView(MB).getUint32(4,true);
const picture=(k,type,done)=>{const f=HD.files[k],u=URL.createObjectURL(new Blob([new Uint8Array(MB,BASE+f[0],f[1])],{type})),i=new Image();i.onload=()=>{done(i);URL.revokeObjectURL(u);};i.src=u;};
const baked=(k)=>{const t=new THREE.Texture();t.flipY=false;t.anisotropy=4;picture(k,'image/webp',i=>{t.image=i;t.needsUpdate=true;});return t;};
// the photographed room: 8-bit log values back to real light levels
let envT=null;picture('env','image/jpeg',im=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height).data,o=new Uint16Array(c.width*c.height*4),lin=new Float32Array(256),K=Math.log2(1+60/.004);
 for(let i=0;i<256;i++)lin[i]=(Math.pow(2,i/255*K)-1)*.004;const one=THREE.DataUtils.toHalfFloat(1),W=c.width,H=c.height;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=(y*W+x)*4,b=((H-1-y)*W+x)*4;const R_=lin[d[a]],G_=lin[d[a+1]],B_=lin[d[a+2]],L_=(R_*.3+G_*.59+B_*.11)*.42,q=v=>THREE.DataUtils.toHalfFloat(v*.58+L_);o[b]=q(R_);o[b+1]=q(G_);o[b+2]=q(B_*.92);o[b+3]=one;}
 envT=new THREE.DataTexture(o,W,H,THREE.RGBAFormat,THREE.HalfFloatType);envT.mapping=THREE.EquirectangularReflectionMapping;envT.magFilter=envT.minFilter=THREE.LinearFilter;envT.colorSpace=THREE.LinearSRGBColorSpace;envT.needsUpdate=true;scene.environment=envT;scene.background=envT;scene.backgroundBlurriness=.09;scene.environmentRotation.y=.9;scene.backgroundRotation.y=4.6;});
// key light from the arcade ceiling, plus the lamps inside the machine and the glow of its screen
const sun=new THREE.DirectionalLight(0xfff1df,1.5);sun.position.set(1.9,5.4,4.2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
{const c=sun.shadow.camera;c.left=-1.7;c.right=1.7;c.top=2.6;c.bottom=-2.1;c.near=2;c.far=11;sun.shadow.bias=-.0005;sun.shadow.normalBias=.012;sun.shadow.radius=5;}
sun.target.position.set(0,1.6,0);scene.add(sun.target);scene.add(sun);
const lampN=new THREE.PointLight(0xfff0dc,0,1.9,1.7),lampB=new THREE.PointLight(0xfff4e8,0,2,1.7),lampS=new THREE.PointLight(0xffffff,0,2,1.6);
lampN.position.set(0,2.43,.36);lampB.position.set(0,2.72,.47);lampS.position.set(0,.8,1.25);scene.add(lampN,lampB,lampS);
/* ---------- surfaces: fine grain, smudges and dust, so nothing looks like clean computer plastic ---------- */
const micro=(()=>{const n=256,h=new Float32Array(n*n),R=(a,b,p)=>{const v=Math.sin(((a%p+p)%p)*127.1+((b%p+p)%p)*311.7+p*7.3)*43758.5453;return v-Math.floor(v);},sm=t=>t*t*(3-2*t);
 const oct=(x,y,p)=>{const X=x/n*p,Y=y/n*p,i=Math.floor(X),j=Math.floor(Y),u=sm(X-i),v=sm(Y-j);return(R(i,j,p)*(1-u)+R(i+1,j,p)*u)*(1-v)+(R(i,j+1,p)*(1-u)+R(i+1,j+1,p)*u)*v;};
 const g=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){h[y*n+x]=oct(x,y,32)*.5+oct(x,y,64)*.35+oct(x,y,128)*.15;g[y*n+x]=oct(x,y,4)*.5+oct(x,y,9)*.28+oct(x,y,23)*.22;}
 const o=new Uint8Array(n*n*4),at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=(y*n+x)*4;o[k]=128+cl((at(x-1,y)-at(x+1,y))*300);o[k+1]=128+cl((at(x,y-1)-at(x,y+1))*300);o[k+2]=h[y*n+x]*255;o[k+3]=g[y*n+x]*255;}
 function cl(v){return Math.max(-127,Math.min(127,v));}const t=new THREE.DataTexture(o,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=ANI;t.needsUpdate=true;return t;})();
const aoT=baked('ao');
// grain: size (repeats per unit), bump, how much smudges change the gloss; brush: stretch the grain into fine lines; dust: dull film in the corners
function surf(m,{grain=6,bump=.05,smudge=.3,brush=0,dust=0,ao=true}={}){if(ao)m.aoMap=aoT;const f=v=>Number(v).toFixed(4);
 m.onBeforeCompile=sh=>{sh.uniforms.uMicro={value:micro};sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;varying vec3 vON;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;vON=normal;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uMicro;varying vec3 vOP;varying vec3 vON;')
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec3 mA=abs(vON);vec3 m1,m2;vec2 mq;if(mA.z>=mA.x&&mA.z>=mA.y){mq=vOP.xy;m1=vec3(1,0,0);m2=vec3(0,1,0);}else if(mA.x>=mA.y){mq=vOP.zy;m1=vec3(0,0,1);m2=vec3(0,1,0);}else{mq=vOP.xz;m1=vec3(1,0,0);m2=vec3(0,0,1);}
    vec4 mt=texture2D(uMicro,mq*${brush?`vec2(${f(grain)},${f(grain*.02)})`:f(grain)});float sm=texture2D(uMicro,mq*.55+.13).a;
    roughnessFactor=clamp(roughnessFactor*(1.+${f(smudge)}*(sm*2.-.95))${brush?'+(mt.z-.5)*.07':''},.03,1.);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {vec2 md=(mt.xy*2.-1.)*${f(bump)};normal=normalize(normal+(viewMatrix*vec4(m1*md.x+m2*md.y${brush?'*.1':''},0.)).xyz);}`);
  if(dust&&ao)sh.fragmentShader=sh.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    {float da=texture2D(aoMap,vAoMapUv).r;float dd=${f(dust)}*(1.-smoothstep(.05,.55,da))*(.5+sm);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.55,.47),clamp(dd,0.,1.));}`);};
 m.customProgramCacheKey=()=>['s',grain,bump,smudge,brush,dust,ao].join();return m;}
const std=o=>new THREE.MeshStandardMaterial(o),phy=o=>new THREE.MeshPhysicalMaterial(o),lit=()=>new THREE.MeshBasicMaterial({});
// clear sheet: only its reflections are drawn, plus a trace of tint and haze
// screens: their own glow plus the reflected room, without hot spots from the machine's lamps
const NOSPOT='outgoingLight=totalEmissiveRadiance*(1.-.04)+reflectedLight.indirectSpecular+clearcoatSpecularIndirect*material.clearcoat;\n#include <opaque_fragment>';
const glassM=(()=>{const m=phy({color:0x000000,roughness:.045,metalness:0,ior:1.5,transparent:true,depthWrite:false,side:THREE.FrontSide,envMapIntensity:1.15,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
 m.onBeforeCompile=sh=>{sh.uniforms.uMicro={value:micro};sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uMicro;varying vec3 vOP;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat sm=texture2D(uMicro,(vOP.xy+vOP.z*.7)*.8).a;roughnessFactor=mix(.03,.2,smoothstep(.52,.8,sm));')
   .replace('#include <opaque_fragment>','vec3 gs=reflectedLight.indirectSpecular;float gf=pow(1.-saturate(dot(normal,normalize(vViewPosition))),5.);gl_FragColor=vec4(gs+vec3(.0045,.005,.0052)*(.6+sm),.03+.35*gf+.03*smoothstep(.5,.8,sm));');};return m;})();
const M={body:surf(phy({roughness:.46,clearcoat:.55,clearcoatRoughness:.2}),{grain:9,bump:.07,smudge:.35,dust:.8}),cream:surf(phy({color:0xd9cfb8,roughness:.5,clearcoat:.4,clearcoatRoughness:.24}),{grain:9,bump:.07,smudge:.35,dust:.9}),
 foot:surf(std({color:0x23272d,roughness:.6,metalness:.35}),{grain:14,bump:.16,dust:.8}),dark:surf(std({color:0x101215,roughness:.55}),{grain:26,bump:.14,smudge:.4,dust:.3}),steel:surf(std({color:0xc9cbcd,roughness:.24,metalness:1}),{grain:8,bump:.02,smudge:.6,dust:.6}),
 brushed:surf(std({color:0xc6c7c8,roughness:.3,metalness:1}),{grain:42,bump:.028,smudge:.3,brush:1,dust:.15}),iron:surf(std({color:0x54585c,roughness:.6,metalness:.8}),{grain:16,bump:.2}),
 crank:surf(phy({color:0xa3130e,roughness:.36,clearcoat:.5,clearcoatRoughness:.12}),{grain:14,bump:.035,smudge:.7,dust:.7}),arrow:std({color:0xa3130e,roughness:.5}),white:surf(phy({color:0xd8d3c6,roughness:.4,clearcoat:.2}),{grain:12,bump:.04,smudge:.5,dust:.9}),drum:surf(std({color:0x8a9099,roughness:.42,metalness:.85}),{grain:14,bump:.06}),
 litA:lit(),litB:lit(),litC:lit(),barB:lit(),barC:lit(),glass:glassM,pit:std({color:0x050506,roughness:1})};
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
function drawLCD(now){const p=P(),a=AL[TI],w=640,h=140;lx.setTransform(1.6,0,0,1.6,0,0);lx.globalAlpha=1;lx.fillStyle='#000';lx.fillRect(0,0,w,h);if(lcdLevel(now)>0){lx.fillStyle=p.lb;lx.fillRect(0,0,w,h);}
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
  else{const cur=md(Math.round(st.rot),N);const txt={card:'TOKEN READ',spin:'SEEKING '+String(cur+1).padStart(2,'0')+'/'+String(N).padStart(2,'0'),crank:'DISPENSING',show:'IN TRANSIT',out:'COLLECT BELOW',open:'OPENING'}[ph]||'';
   hdr(ph==='card'&&st.token?('HI '+st.token.toUpperCase()).slice(0,18):'RC-01','BUSY');big(txt,txt.length>10?52:58);bar(ph==='show'?st.u:Math.min(1,el/2500));}}
 lx.globalAlpha=1;lx.fillStyle='rgba(0,0,0,.22)';for(let y=0;y<h;y+=3)lx.fillRect(0,y,w,1);ltex.needsUpdate=true;}
const lcdMat=phy({color:0x020304,roughness:.09,clearcoat:1,clearcoatRoughness:.03,emissive:0xffffff,emissiveMap:ltex,emissiveIntensity:1.5});lcdMat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',NOSPOT);};
/* ---------- the machine model ---------- */
let cardM,wheel,pivots=[],hero,reveal;const root=new THREE.Group();scene.add(root);const NODE={};
{const base=BASE,up=n=>n+(-n&3);
 for(const k in HD.pivots){const p=HD.pivots[k],g=new THREE.Group();g.position.copy(V(p[0],p[2],-p[1]));root.add(g);NODE[k]=g;}
 for(const m of HD.meshes){let at=base+m.at;const q=new Uint16Array(MB,at,m.v*3);at+=up(m.v*6);const nr=new Int8Array(MB,at,m.v*3);at+=up(m.v*3);const ix=new Uint16Array(MB,at,m.i);at+=up(m.i*2);
  const pos=new Float32Array(m.v*3);for(let i=0;i<pos.length;i++)pos[i]=(q[i]*HD.q-HD.o)/500;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nr,3,true));g.setIndex(new THREE.BufferAttribute(ix,1));if(m.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(MB,at,m.v*2),2,true));
  const o=new THREE.Mesh(g,M[m.mat]);o.name=m.name||m.mat;const solid=!/^(glass|lit|bar)/.test(m.mat);o.castShadow=solid;o.receiveShadow=solid;if(m.mat==='glass')o.renderOrder=5;(m.node?NODE[m.node]:root).add(o);}}
/* ---------- capsules: a coloured half and an ivory half; those deep in the pile are baked darker ---------- */
const CR=37.5/500,halfG=(r,w,h,top)=>new THREE.SphereGeometry(r,w,h,0,Math.PI*2,top?0:Math.PI/2,Math.PI/2),HUES=[[.115,.86,.47],[.4,.6,.33],[.595,.78,.42],[.94,.62,.6],[.005,.78,.4]];
const capM=surf(phy({color:0xe4dfd2,roughness:.26,clearcoat:.8,clearcoatRoughness:.06}),{grain:10,bump:.012,smudge:.35,ao:false}),capB_=surf(phy({roughness:.26,clearcoat:.8,clearcoatRoughness:.06}),{grain:10,bump:.012,smudge:.35,ao:false});
function makeCapsule(r){const g=new THREE.Group(),top=new THREE.Group(),bot=new THREE.Group();g.add(top,bot);
 const tm=surf(phy({roughness:.24,clearcoat:.8,clearcoatRoughness:.06,side:THREE.DoubleSide}),{grain:10,bump:.012,smudge:.35,ao:false});
 top.add(new THREE.Mesh(halfG(r,40,18,true),tm));bot.add(new THREE.Mesh(halfG(r,40,18,false),capM));
 const cap=new THREE.Mesh(new THREE.CircleGeometry(r*.97,32),M.pit);cap.rotation.x=-Math.PI/2;bot.add(cap);
 const band=new THREE.Mesh(new THREE.CylinderGeometry(r*1.012,r*1.012,r*.1,40,1,true),capM);bot.add(band);
 g.userData={tm,top,bot};return g;}
const NC=HD.caps.length,FIRST=NC-8;// the last eight sit in the pockets of the dispensing wheel; FIRST is the next one out
const capA=new THREE.InstancedMesh(halfG(CR,24,9,true),capB_,NC),capB=new THREE.InstancedMesh(halfG(CR,24,9,false),capB_,NC),capS=new THREE.InstancedMesh(new THREE.CylinderGeometry(CR*1.014,CR*1.014,CR*.09,24,1,true),capB_,NC);
const capQ=[],capP=[];{const c=new THREE.Color(),up=new V3(0,1,0),n=new V3();HD.caps.forEach((k,i)=>{capP.push(V(k[0],k[1],k[2]));capQ.push(new THREE.Quaternion().setFromUnitVectors(up,n.set(k[3],k[4],k[5]).normalize()));c.setHSL(...HUES[k[6]%5],THREE.SRGBColorSpace);const o=Math.pow(k[7],1.1)*1.3;c.multiplyScalar(o);capA.setColorAt(i,c);c.set(0xe4dfd2).multiplyScalar(o);capB.setColorAt(i,c);capS.setColorAt(i,c.multiplyScalar(.8));});}
capA.castShadow=capB.castShadow=capA.receiveShadow=capB.receiveShadow=true;capA.frustumCulled=capB.frustumCulled=false;capS.frustumCulled=false;capS.receiveShadow=true;root.add(capA,capB,capS);
const _m=new THREE.Matrix4(),_p=new V3(),_q=new THREE.Quaternion(),_s=new V3(1,1,1),_z=new V3(0,0,0),UP=new V3(0,1,0);let capKey='';
// while the crank turns the wheel stirs the bin: the capsules near it lift and settle a little; the pocket ones ride round with it
function placeCaps(stir,now,gone){const w=NODE.wheel.rotation.y,key=stir>0?'':w.toFixed(4)+gone;if(key&&key===capKey)return;capKey=key;
 for(let i=0;i<NC;i++){_p.copy(capP[i]);_q.copy(capQ[i]);if(i>=FIRST){_p.applyAxisAngle(UP,w);_q.premultiply(tmpq0.setFromAxisAngle(UP,w));}
  else if(stir>0){const h=(_p.y-1.9)/.5,near=Math.max(0,1-Math.hypot(_p.x,_p.z)/.62),a=stir*near;_p.y+=a*.016*(1+Math.sin(now/70+_p.x*9))*(.4+h);_p.x+=a*.006*Math.sin(now/90+_p.z*7);_q.premultiply(tmpq0.setFromAxisAngle(UP,a*.12*Math.sin(now/120+_p.x*6)));}
  _m.compose(_p,_q,gone&&i===FIRST?_z:_s);capA.setMatrixAt(i,_m);capB.setMatrixAt(i,_m);capS.setMatrixAt(i,_m);}
 capS.instanceMatrix.needsUpdate=capA.instanceMatrix.needsUpdate=capB.instanceMatrix.needsUpdate=true;}
const tmpq0=new THREE.Quaternion();
/* ---------- the way out: down the sloping floor behind the flap, over the sill and into the tray ---------- */
const OUTP=[V(0,151,170),V(0,139.5,250),V(0,137.6,274),V(0,137.6,328)],REST=OUTP[3],HINGE=V(0,213,268),FL=108/500;
const outAt=(d,o)=>{const L=[0,.52,.67,1];let i=0;while(i<2&&d>L[i+1])i++;return o.lerpVectors(OUTP[i],OUTP[i+1],(d-L[i])/(L[i+1]-L[i]));};
// the flap hangs free: the capsule pushes it open, it rests on the capsule, and falls shut once the capsule is lifted away
let flapA=0,flapV=0;function flapStep(dt){let c=0;if(hero.visible){const y=hero.position.z-HINGE.z,d=HINGE.y-hero.position.y,D=Math.hypot(y,d);if(D-CR<FL&&d>-.02)c=Math.max(0,Math.atan2(y,d)+Math.asin(Math.min(1,(CR+.004)/D)));}
 flapV+=(-Math.sin(flapA)*70-flapV*3.2)*dt;flapA+=flapV*dt;if(flapA<0){flapA=0;if(flapV<-1.2)beep(140,.05,.05,'triangle');flapV*=-.28;}if(flapA<c){flapV=Math.max(flapV,0);flapA=c;}NODE.flap.rotation.x=-flapA;}
/* ---------- screen, card, album drum ---------- */
{const f=new THREE.Mesh(new THREE.PlaneGeometry(343/500,75/500),lcdMat);f.position.copy(V(0,836,278.6));root.add(f);}
// the pixel screen: a dark glass panel with the film glowing behind it
const showT=new THREE.CanvasTexture(window.RCShow.canvas);showT.colorSpace=THREE.SRGBColorSpace;showT.magFilter=THREE.NearestFilter;showT.minFilter=THREE.LinearFilter;showT.generateMipmaps=false;
const showM=phy({color:0x020203,roughness:.12,clearcoat:1,clearcoatRoughness:.04,emissive:0xffffff,emissiveMap:showT,emissiveIntensity:1});
showM.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 {vec2 sp=vEmissiveMapUv*vec2(${window.RCShow.W}.,${window.RCShow.H}.);vec2 sg=abs(fract(sp)-.5);float w=fwidth(sp.x);totalEmissiveRadiance*=mix(1.-.5*smoothstep(.36,.5,max(sg.x,sg.y)),.82,smoothstep(.1,.28,w));}`).replace('#include <opaque_fragment>',NOSPOT);};
{const f=new THREE.Mesh(new THREE.PlaneGeometry(447/500,267/500),showM);f.position.copy(V(0,408,279.2));root.add(f);}
cardM=new THREE.Mesh(new THREE.BoxGeometry(86/500,54/500,.004),phy({color:0x5b8cff,roughness:.35,clearcoat:.6}));cardM.visible=false;cardM.castShadow=true;root.add(cardM);
const padW=V(-200,690,284),cardFrom=V(-620,560,900);
wheel=NODE.drum;const AR=189/500;
for(let j=0;j<12;j++){const pv=new THREE.Group();wheel.add(pv);const tg=new THREE.Group();pv.add(tg);const fm=phy({map:stripTex(md(TI-st.L+j-5,N)),roughness:.6,clearcoat:.15,clearcoatRoughness:.3,emissive:0xffffff,emissiveIntensity:0});
 fm.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','outgoingLight-=reflectedLight.directSpecular*.95;\n#include <opaque_fragment>');};
 const b=new THREE.Mesh(new THREE.BoxGeometry(440/500,96/500,4/500),[M.dark,M.dark,M.dark,M.dark,fm,M.dark]);tg.add(b);
 const fr=new THREE.Mesh(new THREE.BoxGeometry(450/500,104/500,2/500),new THREE.MeshBasicMaterial({color:0x5b8cff,transparent:true,opacity:0,toneMapped:false}));fr.position.z=-.003;tg.add(fr);pivots.push({pv,tg,fm,fr,jp:j-5,idx:-1});}
let LD=0;
// twelve plates round the drum; a small library simply repeats, so the drum is always full
function updateWheel(){const n=N,f0=Math.floor(st.rot),fr=st.rot-f0;wheel.children[0].rotation.x=-st.rot*STEP;
 pivots.forEach(o=>{const d=o.jp-fr,ad=Math.abs(d);o.pv.rotation.x=d*STEP;const idx=md(f0+o.jp,n);if(idx!==o.idx){o.idx=idx;o.fm.map=o.fm.emissiveMap=stripTex(idx);o.fm.needsUpdate=true;}
  o.fm.emissiveIntensity=LD*(ad<.5?.55:Math.max(.05,.3-ad*.07));const s=Math.max(0,1-ad*1.4);o.tg.position.z=AR+.022*s;o.fr.material.opacity=s*LD;o.fr.material.color.set(P().ac);});}
hero=makeCapsule(CR);hero.visible=false;root.add(hero);hero.traverse(m=>{if(m.isMesh)m.castShadow=true;});
reveal=new THREE.Mesh(new THREE.BoxGeometry(.42,.55,.012),[M.dark,M.dark,M.dark,M.dark,phy({map:bigTex(TI),roughness:.36,clearcoat:0,emissive:0xffffff,emissiveMap:bigTex(TI),emissiveIntensity:.35}),M.dark]);reveal.material[4].onBeforeCompile=pivots[0].fm.onBeforeCompile;reveal.visible=false;reveal.castShadow=true;root.add(reveal);
// printed instruction label on the door
{const c=document.createElement('canvas');c.width=620;c.height=460;const x=c.getContext('2d');x.fillStyle='#efe9da';x.fillRect(0,0,620,460);x.fillStyle='#8f1812';x.fillRect(0,0,620,92);x.fillStyle='#efe9da';x.font="700 50px 'Space Mono',monospace";x.textBaseline='middle';x.fillText('HOW TO PLAY',32,48);
 x.fillStyle='#23211d';[['1','TAP YOUR CARD'],['2','WATCH THE SCREEN'],['3','TAKE THE CAPSULE']].forEach((q,i)=>{const y=146+i*72;x.beginPath();x.arc(58,y,25,0,7);x.fill();x.fillStyle='#efe9da';x.font="700 32px 'Space Mono',monospace";x.textAlign='center';x.fillText(q[0],58,y+2);x.textAlign='left';x.fillStyle='#23211d';x.font="700 34px 'Space Mono',monospace";x.fillText(q[1],104,y+2);});
 x.font="22px 'Space Mono',monospace";x.fillText('MODEL RC-01   SER. NO. 000157',32,362);for(let i=0,X=32;X<560;i++){const w=2+((i*7919)%5);if(i%2)x.fillRect(X,384,w,48);X+=w+1;}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANI;const l=new THREE.Mesh(new THREE.PlaneGeometry(128/500,95/500),phy({map:t,roughness:.45,clearcoat:.5,clearcoatRoughness:.2,polygonOffset:true,polygonOffsetFactor:-2}));l.position.copy(V(192,158,272.4));l.receiveShadow=true;root.add(l);}

// polished floor with the machine's baked contact shade, fading out into the room
{const m=std({color:0x4a4640,roughness:.42,transparent:true,depthWrite:false});const fT=baked('floor');fT.anisotropy=1;m.onBeforeCompile=sh=>{sh.uniforms.uMicro={value:micro};sh.uniforms.uF={value:fT};sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vFP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFP=position.xy;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uMicro,uF;varying vec2 vFP;')
   .replace('#include <map_fragment>',`vec2 ft=vFP/1.2+.5;vec2 fe=abs(fract(ft)-.5);float jo=smoothstep(.4955,.4985,max(fe.x,fe.y));float fn=texture2D(uMicro,vFP*.31).a,fm=texture2D(uMicro,vFP*1.7).b;diffuseColor.rgb*=(.72+.4*fn+.16*fm)*(1.-.6*jo);`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(.2+.42*texture2D(uMicro,vFP*.45).a+.5*jo,.05,1.);')
   .replace('#include <opaque_fragment>','vec2 fu=vec2(vFP.x,-vFP.y)/6.+.5;float fs=(fu.x>0.&&fu.x<1.&&fu.y>0.&&fu.y<1.)?texture2D(uF,fu).r:1.;outgoingLight*=mix(.06,1.,fs);diffuseColor.a=1.-smoothstep(1.7,4.6,length(vFP-vec2(0.,-.6)));\n#include <opaque_fragment>');};
 const f=new THREE.Mesh(new THREE.PlaneGeometry(11,11),m);f.rotation.x=-Math.PI/2;f.position.y=.0005;f.receiveShadow=true;f.renderOrder=-1;scene.add(f);}
/* ---------- palette ---------- */
function applyPal(){const p=P(),s=$('#lp').style;s.setProperty('--bg',p.bg);s.setProperty('--pn',p.pn);s.setProperty('--ln',p.ln);s.setProperty('--tx',p.tx);s.setProperty('--dm',p.dm);s.setProperty('--ac',p.ac);s.setProperty('--acfg',p.fg);
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=p.bg;
 {const h={};_c1.set(p.ac).getHSL(h,THREE.SRGBColorSpace);M.body.color.setHSL(h.h,Math.min(.62,h.s*.62),.24,THREE.SRGBColorSpace);}applyPower();cardM.material.color.set(p.ac);
 hero.userData.tm.color.setHSL(AL[TI].hue/360,.72,.42,THREE.SRGBColorSpace);redrawAll();document.querySelectorAll('#pals button').forEach((b,i)=>b.classList.toggle('on',i===st.pal));}
$('#pals').innerHTML=PAL.map((p,i)=>`<button data-i="${i}" style="background:${p.ac}" aria-label="${p.n}"></button>`).join('');
$('#pals').onclick=e=>{const b=e.target.closest('button');if(b){st.pal=+b.dataset.i;lsSet('rc_pal',st.pal);applyPal();}};
/* ---------- power: the lights come on in three groups (panel, drum, rail + tray) ---------- */
const _c1=new THREE.Color(),_c2=new THREE.Color(),_c3=new THREE.Color(0xfff3e2),_c4=new THREE.Color();
const lvl=(a,b)=>Math.min(1,Math.max(0,(st.pw-a)/(b-a)));
const sparkAt=[0,0,0];
function applyPower(){const p=P();_c1.set(p.ln).multiplyScalar(.7);_c2.set(p.ac);const L3=[lvl(.08,.35),lvl(.32,.62),lvl(.58,.92)];
 // while powering, a group that is part-way on flickers like a tube catching
 if(st.phase==='power')for(let i=0;i<3;i++)if(L3[i]>0&&L3[i]<1&&Math.random()<.3)L3[i]*=.25;
 for(let i=0;i<3;i++){if(L3[i]>0&&!sparkAt[i]){sparkAt[i]=1;spark();}if(st.pw===0)sparkAt[i]=0;}
 // lamps are brighter than white, so they bloom
 const lp=(m,k,g,w=0)=>m.color.copy(_c1).multiplyScalar(.25).lerp(_c4.copy(w?_c3:_c2).multiplyScalar(g),k);lp(M.litA,L3[0],1.5);lp(M.litB,L3[1],2.1);lp(M.litC,L3[2],2);lp(M.barB,L3[1],3.2,1);lp(M.barC,L3[2],3.2,1);
 lampN.intensity=.62*L3[2];lampB.intensity=.8*L3[1];const on=Math.max(L3[1]*.6,L3[2]),am=.35+.65*on;
 // the arcade itself: dim after hours, up to normal as the machine starts
 sun.intensity=1.5*am;scene.environmentIntensity=1.25*(.36+.64*on);scene.backgroundIntensity=.45+.5*on;LD=L3[1];}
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
const T={boot:1200,card:700,spin:1900,crank:1700,show:5600,out:1500,open:2100,done:2200};let spinFrom=0,spinTo=0,lastTick=-1,rollLast=0;
const ease=t=>1-Math.pow(1-t,3),eio=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const tmpq=new THREE.Quaternion(),ax=new V3(),prevP=new V3();let clicks=0,film='',showLast=0,showWas='';
// turn the capsule by as much as it moved, so it rolls instead of sliding
function rollBy(){ax.subVectors(hero.position,prevP);const d=ax.length();if(d>1e-6){ax.set(ax.z,0,-ax.x);if(ax.lengthSq()>1e-12){ax.normalize();tmpq.setFromAxisAngle(ax,d/CR);hero.quaternion.premultiply(tmpq);}}prevP.copy(hero.position);}
function powerOn(){useHeld();st.phase='boot';st.t0=performance.now();st.pw=1;hold=null;st.hold=0;humTo(.05,.25,55);setTimeout(()=>humTo(.012,1.5),400);beep(220,.18,.06,'sawtooth');$('#sub').textContent='BOOTING';hintFor();}
function toReady(){st.phase='ready';st.t0=performance.now();hero.visible=false;reveal.visible=false;cardM.visible=false;NODE.crank.rotation.z=0;NODE.wheel.rotation.y=0;flapA=flapV=0;placeCaps(0,0,false);$('#sub').textContent='INSERT TOKEN';hintFor();evalHold();}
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
  if(f>=1){placeCaps(0,now,true);st.phase='show';st.t0=now;film=window.RCShow.pick();st.u=0;st.tk=-1;beep(220,.1,.07,'triangle');}}
 else if(ph==='show'){// out of sight inside the machine; the pixel screen tells how it gets down
  st.u=Math.min(1,el/T.show);const tk=Math.floor(st.u*26);if(tk!==st.tk){st.tk=tk;beep(420+((tk*53)%7)*90,.045,.022);}
  if(st.u>=1){st.phase='out';st.t0=now;st.clunk=0;hero.visible=true;hero.scale.setScalar(1);outAt(0,hero.position);prevP.copy(hero.position);hero.quaternion.copy(capQ[FIRST]);beep(150,.12,.09,'triangle');}}
 else if(ph==='out'){// rolls down the slope, noses the flap open and comes to rest in the tray
  const f=Math.min(1,el/T.out),r=Math.min(1,Math.max(0,(f-.08)/.6)),d=r*r*(1.7-.7*r);outAt(d,hero.position);if(r>=1){const g=(f-.68)/.32;hero.position.z-=Math.abs(Math.sin(g*Math.PI*2))*Math.exp(-g*4)*.02;if(!st.clunk){st.clunk=1;beep(120,.12,.08,'triangle');}}
  rollBy();if(f>=1){st.phase='open';st.t0=now;beep(660,.08);qFrom.copy(hero.quaternion);}}
 else if(ph==='open'){// lifted out of the tray and up to the viewer, then the lid comes off and the album slides out
  const f=Math.min(1,el/T.open),l=eio(Math.min(1,f/.5)),a=ease(Math.min(1,Math.max(0,f-.46)/.34)),b=Math.max(0,(f-.56)/.44),e2=ease(b);
  hero.position.set(0,REST.y+Math.pow(l,1.5)*(HOLD_.y-REST.y),REST.z+ease(Math.min(1,l*1.5))*(HOLD_.z-REST.z));hero.quaternion.slerpQuaternions(qFrom,qId,l);hero.userData.top.position.y=a*.12;hero.userData.top.position.z=-a*.05;hero.userData.top.rotation.x=-a*.7;
  if(f>.46&&!st.pop){st.pop=1;beep(330,.06,.07,'square');}
  reveal.visible=b>0;if(b>0){reveal.scale.setScalar(.1+.9*Math.pow(e2,2));reveal.position.set(0,HOLD_.y+.04+e2*.4,HOLD_.z+e2*.04);reveal.rotation.y=(1-e2)*2.2;}
  if(f>=1){st.pop=0;st.phase='done';st.t0=now;$('#sub').textContent=FROM?'FROM '+FROM:'UNLOCKED';beep(990,.1);setTimeout(()=>beep(1480,.18),110);}}
 else if(ph==='done'){const t=el/600;reveal.position.y=HOLD_.y+.44+Math.sin(t)*.01;reveal.rotation.y=Math.sin(el/1100)*.14;if(el>=T.done){st.phase='handoff';HANDOFF();}}}
const HOLD_=V(0,250,480);
const qFrom=new THREE.Quaternion(),qId=new THREE.Quaternion();
// what the pixel screen shows, about 20 pictures a second
function drawShow(now){const ph=st.phase,el=now-st.t0;let k='off',u=0;if(ph==='boot'){k='wake';u=Math.min(1,el/T.boot);}else if(ph==='show'){k=film;u=st.u;}else if(ph==='out'||(ph==='open'&&el<T.open*.5))k='out';else if(ph==='open'||ph==='done'||ph==='handoff')k='win';else if(lvl(.58,.92)>=1)k='idle';
 if(k===showWas&&(k==='off'||now-showLast<48))return;showWas=k;showLast=now;window.RCShow.draw(k,u,now,'#'+hero.userData.tm.color.getHexString(),P().ac);showT.needsUpdate=true;lampS.intensity=k==='off'?0:.06;}
// the launcher switches off like a CRT and uncovers the player, which starts the album on this same page
let running=true;
function HANDOFF(){humTo(0,.35);beep(140,.3,.05,'sawtooth');showPlayer();$('#lp').classList.add('off');setTimeout(()=>{$('#lp').classList.add('rc-hidden');running=false;try{renderer.dispose();}catch(e){}},540);}
/* ---------- camera: wide while it is off, close once powered, chase the capsule, frame the tray ---------- */
const cv=$('#c');
// where the camera looks in each part of the run: target, distance, turn and tilt; it always stays in front of the machine
const VIEW={off:[0,1.72,0,7.3,.52,1.44],top:[0,2.2,.1,4.75,.13,1.43],crank:[0,1.78,.3,3.5,-.22,1.36],show:[0,.76,.4,2.85,.2,1.42],out:[0,.5,.5,2.35,-.3,1.25],open:[0,.74,.85,2.3,.08,1.36]};
const orb={tgt:new V3(0,1.72,0),r:7.3,th:.52,ph:1.44};
/* ---------- the camera: bloom round the lamps, film curve, soft vignette and a trace of grain ---------- */
const POST=(()=>{const mk=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,...o}),A=mk(2,2,{samples:4}),B=mk(2,2),C=mk(2,2),D=mk(2,2),E=mk(2,2),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),sc=new THREE.Scene(),oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);q.frustumCulled=false;sc.add(q);
 const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',m=(fs,u,t=false)=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:t});
 const br=m('uniform sampler2D t;uniform vec2 p;varying vec2 v;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);c+=min(texture2D(t,v+o*p).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.95,2.,l),1.);}',{t:{value:null},p:{value:new THREE.Vector2()}});
 const bl=m('uniform sampler2D t;uniform vec2 p;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb*.196;c+=(texture2D(t,v+p*1.41).rgb+texture2D(t,v-p*1.41).rgb)*.297;c+=(texture2D(t,v+p*3.29).rgb+texture2D(t,v-p*3.29).rgb)*.0945;c+=(texture2D(t,v+p*5.18).rgb+texture2D(t,v-p*5.18).rgb)*.0104;gl_FragColor=vec4(c,1.);}',{t:{value:null},p:{value:new THREE.Vector2()}});
 const fi=m('uniform sampler2D t,b1,b2;uniform float n;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+n)*43758.5453);}void main(){vec3 c=texture2D(t,v).rgb;c+=texture2D(b1,v).rgb*.22+texture2D(b2,v).rgb*.3;vec2 d=v-.5;c*=1.-dot(d,d)*.85;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)*.022;}',{t:{value:null},b1:{value:null},b2:{value:null},n:{value:0}},true);
 const go=(mat,to)=>{q.material=mat;renderer.setRenderTarget(to);renderer.render(sc,oc);};const blur=(a,b,w,h)=>{bl.uniforms.t.value=a.texture;bl.uniforms.p.value.set(1/w,0);go(bl,b);bl.uniforms.t.value=b.texture;bl.uniforms.p.value.set(0,1/h);go(bl,a);};
 return{size(w,h){A.setSize(w,h);const a=Math.max(1,w>>2),b=Math.max(1,h>>2);B.setSize(a,b);C.setSize(a,b);D.setSize(Math.max(1,a>>2),Math.max(1,b>>2));E.setSize(D.width,D.height);},
  draw(now){renderer.setRenderTarget(A);renderer.render(scene,cam);br.uniforms.t.value=A.texture;br.uniforms.p.value.set(1/A.width,1/A.height);go(br,B);blur(B,C,B.width,B.height);bl.uniforms.t.value=B.texture;bl.uniforms.p.value.set(2/B.width,0);go(bl,D);blur(D,E,D.width,D.height);blur(D,E,D.width*.5,D.height*.5);
   fi.uniforms.t.value=A.texture;fi.uniforms.b1.value=B.texture;fi.uniforms.b2.value=D.texture;fi.uniforms.n.value=(now%1000)/1000;go(fi,null);},dispose(){[A,B,C,D,E].forEach(t=>t.dispose());}};})();
// slower phones get fewer pixels instead of a slower machine
let slow=0,fastN=0,DPR=Math.min(devicePixelRatio||1,2);
function paint(now,dt){POST.draw(now);if(st.phase!=='off'&&!hold){fastN++;if(fastN>20){slow=slow*.95+dt*.05;if(fastN>70&&slow>.03&&DPR>1){DPR=Math.max(1,DPR-.35);fastN=0;slow=0;resize();}}}}
function resize(){renderer.setPixelRatio(DPR);const s=$('#stage');renderer.setSize(s.clientWidth,s.clientHeight,false);cam.aspect=s.clientWidth/Math.max(1,s.clientHeight);cam.updateProjectionMatrix();const v=renderer.getDrawingBufferSize(new THREE.Vector2());POST.size(v.x,v.y);}
addEventListener('resize',resize);
let pn=0;
function frame(now){if(!running)return;const dt=Math.min(.1,(now-pn)/1000||.016);pn=now;if(document.hidden){requestAnimationFrame(frame);return;}
 if(hold){const f=Math.max(0,Math.min(1,(now-hold.t0)/HOLD[hold.kind]));if(hold.kind==='power'){st.pw=f;humTo(Math.pow(f,2.5)*.03,.08,120+f*8);if(f>=1)powerOn();}else{st.hold=f;if(f>=1)token('hold');}drawRing(hold?f:0);}
 else{drawRing(0);if(st.phase==='off'&&st.pw>0)st.pw=Math.max(0,st.pw-dt*2.5);}
 // the machine trembles as it powers up
 if(st.phase==='power'&&st.pw>.2){const j=(st.pw-.2)*.008;root.position.set((Math.random()-.5)*j,0,(Math.random()-.5)*j*.6);}else root.position.set(0,0,0);
 step(now);const ph=st.phase,dark=ph==='off'||ph==='power'||ph==='idle';
 let g=dark?VIEW.off:VIEW[ph==='done'||ph==='handoff'?'open':ph]||VIEW.top;if(ph==='show')g=[g[0],g[1],g[2],g[3]-st.u*.25,g[4]-st.u*.32,g[5]];
 // narrow or short screens step back until the machine fits
 const fitR=Math.max(1,.62/cam.aspect),k=1-Math.exp(-dt*(dark||ph==='boot'?1.9:ph==='show'?3:ph==='open'?3.4:4.2));
 orb.tgt.x+=(g[0]-orb.tgt.x)*k;orb.tgt.y+=(g[1]-orb.tgt.y)*k;orb.tgt.z+=(g[2]-orb.tgt.z)*k;orb.r+=(g[3]*fitR-orb.r)*k;orb.th+=(g[4]-orb.th)*k;orb.ph+=(g[5]-orb.ph)*k;
 cam.position.set(orb.tgt.x+orb.r*Math.sin(orb.ph)*Math.sin(orb.th),orb.tgt.y+orb.r*Math.cos(orb.ph),orb.tgt.z+orb.r*Math.sin(orb.ph)*Math.cos(orb.th));cam.lookAt(orb.tgt);
 flapStep(Math.min(.033,dt));applyPower();updateWheel();drawShow(now);if(ph==='ready'){_c1.setScalar(2.2);M.litA.color.lerp(_c1,.35+.35*Math.sin(now/250));}
 drawLCD(now);paint(now,dt);requestAnimationFrame(frame);}
placeCaps(0,0,false);applyPal();resize();
(document.fonts&&document.fonts.ready?Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,900))]):Promise.resolve()).then(()=>{redrawAll();st.rot=TI-st.L;st.phase='off';hintFor();evalHold();});
requestAnimationFrame(frame);
window.__launch={st,T,begin,token,powerOn,toReady,get N(){return N;},reveal,cardM,THREE,scene,root,cam,orb,VIEW,CR,hero,get film(){return film;},set film(v){film=v;},M,NODE,renderer,draw:frame,stop(){running=false;}};
}
