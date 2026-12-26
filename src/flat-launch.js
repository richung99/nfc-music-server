/* flat-launch.js — RETROCHUNG NFC launcher: a capsule-toy machine with the library drum behind glass on top.
   The machine is a CAD model (static/gacha-machine.bin, made by tools/export-gacha-machine.py); everything that moves,
   lights up or shows an album is driven from here. The look is photographic: light and reflections come from a photographed
   shopping arcade (Poly Haven, CC0), the soft shade in the corners is baked into the model file, and a little bloom is added last.
   1. the album tag opens this page; the machine is powered off
   2. press and hold (the key, or anywhere on the machine) to power it on; this touch is also what lets the phone play sound
   3. the drum finds the album by itself and the camera moves in on the dial
   4. you turn the dial: drag it round with a finger (or hold the key / space), one full turn through nine ratchet clicks
   5. the pixel screen shows the capsule on its way down (another little film each time, see flat-launch-show.js),
      and it rolls down the slide into the tray and opens
   6. the screen switches off like a CRT and the player takes over on this same page, so the music can start by itself */
const $=s=>document.querySelector(s);
const md=(a,n)=>((a%n)+n)%n;
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const rawId=location.pathname.split('/').filter(Boolean).pop()||'';
const ID=decodeURIComponent(rawId);
// the player (flat-player.js) is already loaded underneath, waiting; this uncovers it and starts it
function showPlayer(){$('#phone').classList.remove('rc-hidden');if(window.RC_startPlayer)window.RC_startPlayer();}
const DIRECT=()=>{$('#lp').classList.add('rc-hidden');showPlayer();};
const FONT="'LCD Serif','Songti SC','STSong','Noto Serif CJK SC','Source Han Serif SC','SimSun',serif",MONO="'Space Mono',ui-monospace,Menlo,monospace";
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h;};
const st={pal:Math.min(PAL.length-1,Math.max(0,lsGet('rc_pal',0)|0)),phase:'idle',t0:0,rot:0,agit:0,u:0,tk:-1,L:12,pw:0};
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
const lampN=new THREE.PointLight(0xfff0dc,0,1.9,1.7),lampB=new THREE.PointLight(0xfff4e8,0,2,1.7),lampS=new THREE.PointLight(0xffffff,0,2,1.6),lampX=new THREE.PointLight(0xfff0dc,0,.62,1.5);// lampX: the light bar inside the slide
lampN.position.set(0,2.43,.36);lampB.position.set(0,2.72,.47);lampS.position.set(0,.8,1.25);lampX.position.set(0,.425,.44);scene.add(lampN,lampB,lampS,lampX);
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
  else if(ph==='turn'){hdr('RC-01','READY');big('TURN THE DIAL',54);if(D.raw>.02||Math.floor(now/600)%2===0)bar(D.raw/TURN);}
  else if(ph==='done'){hdr(FROM?('FROM '+FROM):'UNLOCKED',a.genre.slice(0,12));const t=a.title.toUpperCase().slice(0,22);big(t,fit(t));lx.globalAlpha=.72*lv;lx.font=`700 24px ${FONT}`;lx.fillText(a.artist.toUpperCase().slice(0,30),22,122);}
  else{const cur=md(Math.round(st.rot),N);const txt={spin:'SEEKING '+String(cur+1).padStart(2,'0')+'/'+String(N).padStart(2,'0'),show:'IN TRANSIT',out:'COLLECT BELOW',open:'OPENING'}[ph]||'';
   hdr('RC-01','BUSY');big(txt,txt.length>10?52:58);bar(ph==='show'?st.u:Math.min(1,el/2500));}}
 lx.globalAlpha=1;lx.fillStyle='rgba(0,0,0,.22)';for(let y=0;y<h;y+=3)lx.fillRect(0,y,w,1);ltex.needsUpdate=true;}
const lcdMat=phy({color:0x020304,roughness:.09,clearcoat:1,clearcoatRoughness:.03,emissive:0xffffff,emissiveMap:ltex,emissiveIntensity:1.5});lcdMat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',NOSPOT);};
/* ---------- the machine model ---------- */
let wheel,pivots=[],hero,reveal;const root=new THREE.Group();scene.add(root);const NODE={};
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
/* ---------- the way out: the roll down the slide was simulated (tools/roll-out-capsule.py) and is played back pose by pose ---------- */
const ROLL=HD.roll,rP=(i,o)=>{const p=ROLL.p[i];return o.copy(V(p[0],p[1],p[2]));},rQ=(i,o)=>{const p=ROLL.p[i];return o.set(p[3],p[4],p[5],p[6]);},rA=new V3(),rB=new THREE.Quaternion();
function rollAt(ms){const f=Math.min(ROLL.p.length-1.001,Math.max(0,ms/1000*ROLL.fps)),i=Math.floor(f);rP(i,hero.position).lerp(rP(i+1,rA),f-i);rQ(i,hero.quaternion).slerp(rQ(i+1,rB),f-i);}
/* ---------- screen, card, album drum ---------- */
{const f=new THREE.Mesh(new THREE.PlaneGeometry(343/500,75/500),lcdMat);f.position.copy(V(0,836,278.6));root.add(f);}
// the pixel screen: a dark glass panel with the film glowing behind it
const showT=new THREE.CanvasTexture(window.RCShow.canvas);showT.colorSpace=THREE.SRGBColorSpace;showT.magFilter=THREE.NearestFilter;showT.minFilter=THREE.LinearFilter;showT.generateMipmaps=false;
const showM=phy({color:0x020203,roughness:.12,clearcoat:1,clearcoatRoughness:.04,emissive:0xffffff,emissiveMap:showT,emissiveIntensity:1});
showM.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 {vec2 sp=vEmissiveMapUv*vec2(${window.RCShow.W}.,${window.RCShow.H}.);vec2 sg=abs(fract(sp)-.5);float w=fwidth(sp.x);totalEmissiveRadiance*=mix(1.-.5*smoothstep(.36,.5,max(sg.x,sg.y)),.82,smoothstep(.1,.28,w));}`).replace('#include <opaque_fragment>',NOSPOT);};
{const f=new THREE.Mesh(new THREE.PlaneGeometry(447/500,267/500),showM);f.position.copy(V(0,408,279.2));root.add(f);}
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
 x.fillStyle='#23211d';[['1','TAP YOUR CARD'],['2','TURN THE DIAL'],['3','TAKE THE CAPSULE']].forEach((q,i)=>{const y=146+i*72;x.beginPath();x.arc(58,y,25,0,7);x.fill();x.fillStyle='#efe9da';x.font="700 32px 'Space Mono',monospace";x.textAlign='center';x.fillText(q[0],58,y+2);x.textAlign='left';x.fillStyle='#23211d';x.font="700 34px 'Space Mono',monospace";x.fillText(q[1],104,y+2);});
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
 {const h={};_c1.set(p.ac).getHSL(h,THREE.SRGBColorSpace);M.body.color.setHSL(h.h,Math.min(.62,h.s*.62),.24,THREE.SRGBColorSpace);}applyPower();
 hero.userData.tm.color.setHSL(AL[TI].hue/360,.72,.42,THREE.SRGBColorSpace);redrawAll();}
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
 lampN.intensity=.62*L3[2];lampB.intensity=.8*L3[1];lampX.intensity=.16*L3[2];const on=Math.max(L3[1]*.6,L3[2]),am=.35+.65*on;
 // the arcade itself: dim after hours, up to normal as the machine starts
 sun.intensity=1.5*am;scene.environmentIntensity=1.25*(.36+.64*on);scene.backgroundIntensity=.45+.5*on;LD=L3[1];}
/* ---------- sound: beeps, sparks and the power hum (all made after the first touch) ---------- */
let ac,hum=null;
function beep(f,d,v=.05,type='square'){try{if(!ac)return;if(ac.state==='suspended')ac.resume();tone(ac,f,d,v,type);}catch(e){}}
function spark(){try{if(!ac)return;const t=ac.currentTime,o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();o.type='square';o.frequency.value=120;f.type='bandpass';f.frequency.value=800;f.Q.value=2;
 g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);o.connect(f);f.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.13);}catch(e){}}
function humInit(){if(!ac||hum)return;try{const g=ac.createGain();g.gain.value=0;g.connect(ac.destination);const o1=ac.createOscillator(),o2=ac.createOscillator(),g1=ac.createGain(),g2=ac.createGain();
 o1.frequency.value=120;o2.frequency.value=240;g1.gain.value=.6;g2.gain.value=.2;o1.connect(g1);g1.connect(g);o2.connect(g2);g2.connect(g);o1.start();o2.start();hum={g,o1,o2};}catch(e){}}
function humTo(v,r=.08,f){if(!hum)return;const t=ac.currentTime;hum.g.gain.cancelScheduledValues(t);hum.g.gain.setValueAtTime(hum.g.gain.value,t);hum.g.gain.linearRampToValueAtTime(v,t+r);
 if(f){hum.o1.frequency.cancelScheduledValues(t);hum.o2.frequency.cancelScheduledValues(t);hum.o1.frequency.linearRampToValueAtTime(f,t+r);hum.o2.frequency.linearRampToValueAtTime(f*2,t+r);}}
/* the machine says its own name when it comes on: the vocaloid voice, over a little run on a harp */
let voiceRaw=null,voice=null,voiceBus=null;fetch('/retrochung_final_v4.wav').then(r=>r.ok?r.arrayBuffer():null).then(b=>{voiceRaw=b;}).catch(()=>{});
async function voiceReady(){if(voice||!voiceRaw||!ac)return;const b=voiceRaw;voiceRaw=null;try{voice=await ac.decodeAudioData(b);}catch(e){}}
function sayName(){try{if(!ac)return;const t=ac.currentTime+.12;voiceBus=ac.createGain();voiceBus.connect(ac.destination);
 if(voice){const s=ac.createBufferSource(),g=ac.createGain();s.buffer=voice;g.gain.value=1.1;s.connect(g);g.connect(voiceBus);s.start(t);}
 [[2093,.65],[1318,.74],[2637,.83],[1760,.93],[2093,1.07],[1568,1.2],[1046,1.35]].forEach(([f,at])=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(.06,t+at+.02);g.gain.exponentialRampToValueAtTime(.001,t+at+.7);o.connect(g);g.connect(voiceBus);o.start(t+at);o.stop(t+at+.75);});}catch(e){}}
const hushName=()=>{try{if(voiceBus){voiceBus.gain.setValueAtTime(voiceBus.gain.value,ac.currentTime);voiceBus.gain.linearRampToValueAtTime(0,ac.currentTime+.12);}}catch(e){}};
/* ---------- input: the power hold, the dial, and the touch that unlocks sound ---------- */
function gesture(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();}catch(e){}humInit();voiceReady();if(window.RC_primeAudio)window.RC_primeAudio();}
const held=new Map(),used=new Set();let hold=null;// a finger that completed one step has to lift before it counts again
const useHeld=()=>held.forEach((t,id)=>used.add(id)),HOLD=3200;
function evalHold(){let fresh=false;held.forEach((t,id)=>{if(!used.has(id))fresh=true;});
 if((st.phase==='off'||st.phase==='power')&&fresh){if(!hold){hold={t0:performance.now()};st.phase='power';}}
 else if(hold){hold=null;if(st.phase==='power'){st.phase='off';humTo(0,.4,120);}}}
/* The dial. raw is how far it has really turned (0..one turn), want is where the finger has pulled it, n is the last tooth it
   clicked past. It has some weight (it can only follow so fast), a spring in every tooth, and a pawl: it never turns back past one. */
const TURN=Math.PI*2,TEETH=9,TOOTH=TURN/TEETH,D={raw:0,want:0,n:0,shown:0,speed:0,idle:0,grab:null};
const dialReset=()=>{D.raw=D.want=D.n=D.shown=D.speed=D.idle=0;D.grab=null;};
const stage=$('#stage'),dp=new V3();
// finger position as an angle round the dial, clockwise; null when it is too close to the middle to tell
function dialAngle(e){const b=stage.getBoundingClientRect();NODE.crank.getWorldPosition(dp).project(cam);const x=e.clientX-b.left-(dp.x+1)/2*b.width,y=e.clientY-b.top-(1-dp.y)/2*b.height;return Math.hypot(x,y)<16?null:Math.atan2(y,x);}
function dialMove(e){if(st.phase!=='turn'||!held.has(e.pointerId)||(D.grab&&D.grab.id!==e.pointerId))return;const a=dialAngle(e);if(a==null){D.grab=null;return;}
 if(D.grab)D.want=Math.min(TURN,Math.max(D.n*TOOTH-.1,D.want+Math.atan2(Math.sin(a-D.grab.a),Math.cos(a-D.grab.a))));D.grab={id:e.pointerId,a};D.idle=0;}
function dialStep(dt,now){let key=false;held.forEach((t,id)=>{if(t==='key'&&!used.has(id))key=true;});if(key){D.want=Math.min(TURN,Math.max(D.want,D.raw)+4*dt);D.idle=0;}
 const was=D.raw,base=D.n*TOOTH;
 if(!key&&!D.grab)D.want=D.raw-base>TOOTH*.7?base+TOOTH:base; // let go between teeth: it falls back into the last one, or over into the next
 const d=D.want-D.raw,m=(key||D.grab?7.5:4)*dt;D.raw+=Math.max(-m,Math.min(m,d));
 while(D.n<TEETH&&D.raw>=(D.n+1)*TOOTH-1e-4){D.n++;const last=D.n===TEETH;beep(last?95:150+(D.n%2)*30,last?.16:.05,.08,'square');beep(last?520:900,last?.05:.012,.035);try{navigator.vibrate&&navigator.vibrate(last?40:12);}catch(e){}}
 D.speed+=(Math.abs(D.raw-was)/Math.max(dt,.001)-D.speed)*Math.min(1,dt*6);D.idle+=dt;
 const q=D.raw/TOOTH-D.n;let see=D.raw;if(q>0&&D.n<TEETH)see=(D.n+q*(.5+.5*q*q))*TOOTH;
 // left alone it gives itself a little nudge now and then
 const w=D.idle>1.1?(D.idle-1.1)%2.4:9;if(w<.5&&D.n<TEETH)see+=Math.sin(w/.5*Math.PI)*.2;
 D.shown+=(see-D.shown)*Math.min(1,dt*32);NODE.crank.rotation.z=-D.shown;NODE.wheel.rotation.y=-D.raw/TEETH;const stir=Math.min(1,D.speed/3.2);placeCaps(stir>.03?stir:0,now,false);
 return D.n===TEETH&&Math.abs(D.shown-TURN)<.03;}
stage.addEventListener('pointerdown',e=>{held.set(e.pointerId,'touch');try{stage.setPointerCapture(e.pointerId);}catch(x){}gesture();evalHold();if(!D.grab)dialMove(e);});
stage.addEventListener('pointermove',dialMove);
const lift=e=>{used.delete(e.pointerId);if(D.grab&&D.grab.id===e.pointerId)D.grab=null;if(held.delete(e.pointerId))evalHold();};
addEventListener('pointerup',e=>{gesture();lift(e);});addEventListener('pointercancel',lift);
addEventListener('keydown',e=>{if(e.code!=='Space'||e.repeat)return;e.preventDefault();held.set('space','key');gesture();evalHold();});
addEventListener('keyup',e=>{if(e.code!=='Space')return;e.preventDefault();used.delete('space');if(held.delete('space'))evalHold();});
$('#lp').addEventListener('contextmenu',e=>e.preventDefault());
/* the row of keys: the wide one is always the next thing to do, and fills up as you do it */
$('#lbed').innerHTML=keyCap('d','lib','library','id="klib"')+'<button class="k w4 hk" id="kgo"></button>'+keyCol();
const kgo=$('#kgo');let mode='',downMode='',fill=-1;
function keyStep(){const ph=st.phase,m=ph==='off'||ph==='power'||ph==='idle'?'power':ph==='turn'?'turn':'skip';
 if(m!==mode){mode=m;fill=-1;kgo.classList.toggle('run',m==='skip');kgo.innerHTML='<i></i>'+keySym({power:'pow',turn:'dial',skip:'next'}[m])+`<span>${{power:'hold to power on',turn:'turn the dial',skip:'skip'}[m]}</span>`;}
 const f=m==='power'?st.pw:m==='turn'?D.raw/TURN:0;if(f!==fill){fill=f;kgo.firstChild.style.width=(f*100).toFixed(1)+'%';}}
kgo.addEventListener('pointerdown',e=>{downMode=mode;if(mode==='skip')return;held.set(e.pointerId,'key');gesture();evalHold();});
// only a press that began on "skip" skips: a finger still down from turning the dial does not
kgo.addEventListener('click',e=>{if(mode==='skip'&&(downMode==='skip'||!e.detail)&&st.phase!=='handoff'){gesture();st.phase='handoff';HANDOFF();}});
$('#klib').onclick=()=>{location.href='/';};
// the player underneath listens for the same key, so it stops here
$('#lbed [data-a=pal]').onclick=e=>{e.stopPropagation();st.pal=(st.pal+1)%PAL.length;lsSet('rc_pal',st.pal);applyPal();};
/* ---------- run sequence ---------- */
const T={boot:2000,spin:1900,show:5600,out:2350,open:2100,done:2200};let spinFrom=0,spinTo=0,lastTick=-1,rollLast=0;
const ease=t=>1-Math.pow(1-t,3),eio=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
let film='',showLast=0,showWas='';
function powerOn(){useHeld();st.phase='boot';st.t0=performance.now();st.pw=1;hold=null;humTo(.05,.25,55);setTimeout(()=>humTo(.012,1.5),400);beep(220,.18,.06,'sawtooth');sayName();}
// everything back in its place, then the drum goes looking for the album
function begin(){st.phase='spin';st.t0=performance.now();st.u=0;st.tk=-1;st.rot=spinFrom=TI-st.L;spinTo=TI;lastTick=Math.round(spinFrom);hero.visible=false;reveal.visible=false;hero.quaternion.identity();hero.userData.top.position.set(0,0,0);hero.userData.top.rotation.set(0,0,0);
 capA.setColorAt(FIRST,hero.userData.tm.color);capA.instanceColor.needsUpdate=true;NODE.crank.rotation.z=0;NODE.wheel.rotation.y=0;dialReset();placeCaps(0,0,false);beep(520,.05);}
function step(now,dt){const ph=st.phase,el=now-st.t0;
 if(ph==='boot'){if(el>=T.boot)begin();}
 else if(ph==='spin'){const f=Math.min(1,el/T.spin);st.rot=spinFrom+(spinTo-spinFrom)*ease(f);const ri=Math.round(st.rot);if(ri!==lastTick){lastTick=ri;beep(1100+(md(ri,12))*40,.025,.03);}
  if(f>=1){st.rot=TI;st.phase='turn';st.t0=now;beep(880,.06);}}
 else if(ph==='turn'){if(dialStep(dt,now)){D.grab=null;useHeld();placeCaps(0,now,true);st.phase='show';st.t0=now;film=window.RCShow.pick();st.u=0;st.tk=-1;beep(220,.1,.07,'triangle');}}
 else if(ph==='show'){// out of sight inside the machine; the pixel screen tells how it gets down
  st.u=Math.min(1,el/T.show);const tk=Math.floor(st.u*26);if(tk!==st.tk){st.tk=tk;beep(420+((tk*53)%7)*90,.045,.022);}
  if(st.u>=1){st.phase='out';st.t0=now;st.clunk=0;st.rat=-1;hero.visible=true;hero.scale.setScalar(1);rollAt(0);}}
 else if(ph==='out'){// down the slide, a bump against the front of the tray, and to rest; every knock in the simulation is heard
  // first it is only heard, rattling down inside, while the camera gets to the opening
  const q=el-UNSEEN,k=Math.floor(el/UNSEEN*5);if(q<0&&k>st.rat){st.rat=k;beep([210,170,230,150,190][k],.045,.05,'triangle');}
  rollAt(q);while(st.clunk<ROLL.hits.length&&q>=ROLL.hits[st.clunk][0]*1000){const v=ROLL.hits[st.clunk++][1];beep(150-v*50,.09,Math.min(.12,.03+v*.13),'triangle');beep(1500,.012,v*.05);}
  if(q>=T.out){st.phase='open';st.t0=now;beep(660,.08);qFrom.copy(hero.quaternion);pFrom.copy(hero.position);}}
 else if(ph==='open'){// lifted out of the tray and up to the viewer, then the lid comes off and the album slides out
  const f=Math.min(1,el/T.open),l=eio(Math.min(1,f/.5)),a=ease(Math.min(1,Math.max(0,f-.46)/.34)),b=Math.max(0,(f-.56)/.44),e2=ease(b);
  hero.position.set(pFrom.x*(1-l),pFrom.y+Math.pow(l,1.5)*(HOLD_.y-pFrom.y),pFrom.z+ease(Math.min(1,l*1.5))*(HOLD_.z-pFrom.z));hero.quaternion.slerpQuaternions(qFrom,qId,l);hero.userData.top.position.y=a*.12;hero.userData.top.position.z=-a*.05;hero.userData.top.rotation.x=-a*.7;
  if(f>.46&&!st.pop){st.pop=1;beep(330,.06,.07,'square');}
  reveal.visible=b>0;if(b>0){reveal.scale.setScalar(.1+.9*Math.pow(e2,2));reveal.position.set(0,HOLD_.y+.04+e2*.4,HOLD_.z+e2*.04);reveal.rotation.y=(1-e2)*2.2;}
  if(f>=1){st.pop=0;st.phase='done';st.t0=now;beep(990,.1);setTimeout(()=>beep(1480,.18),110);}}
 else if(ph==='done'){const t=el/600;reveal.position.y=HOLD_.y+.44+Math.sin(t)*.01;reveal.rotation.y=Math.sin(el/1100)*.14;if(el>=T.done){st.phase='handoff';HANDOFF();}}}
const HOLD_=V(0,250,480);
const UNSEEN=750,pFrom=new V3(),qFrom=new THREE.Quaternion(),qId=new THREE.Quaternion();
// what the pixel screen shows, about 20 pictures a second
function drawShow(now){const ph=st.phase,el=now-st.t0;let k='off',u=0;if(ph==='boot'){k='wake';u=Math.min(1,el/T.boot);}else if(ph==='show'){k=film;u=st.u;}else if(ph==='out'||(ph==='open'&&el<T.open*.5))k='out';else if(ph==='open'||ph==='done'||ph==='handoff'){k='win';u=ph==='open'?Math.min(1,el/T.open*2-1):1;}else if(lvl(.58,.92)>=1){k='idle';u=ph==='turn'?D.raw/TURN:0;}
 if(k===showWas&&(k==='off'||now-showLast<48))return;showWas=k;showLast=now;window.RCShow.draw(k,u,now,'#'+hero.userData.tm.color.getHexString(),P().ac);showT.needsUpdate=true;lampS.intensity=k==='off'?0:.06;}
// the launcher switches off like a CRT and uncovers the player, which starts the album on this same page
let running=true;
function HANDOFF(){hushName();humTo(0,.35);beep(140,.3,.05,'sawtooth');showPlayer();$('#lp').classList.add('off');setTimeout(()=>{$('#lp').classList.add('rc-hidden');running=false;try{renderer.dispose();}catch(e){}},540);}
/* ---------- camera: wide while it is off, close once powered, chase the capsule, frame the tray ---------- */
const cv=$('#c');
// where the camera looks in each part of the run: target, distance, turn and tilt; it always stays in front of the machine
const VIEW={off:[0,1.72,0,7.3,.52,1.44],top:[0,2.2,.1,4.75,.13,1.43],turn:[0,1.45,.35,2.32,-.08,1.41],show:[0,.76,.4,2.85,.2,1.42],out:[0,.33,.42,1.7,-.3,1.36],open:[0,.74,.85,2.3,.08,1.36]};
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
 if(hold){const f=Math.max(0,Math.min(1,(now-hold.t0)/HOLD));st.pw=f;humTo(Math.pow(f,2.5)*.03,.08,120+f*8);if(f>=1)powerOn();}
 else if(st.phase==='off'&&st.pw>0)st.pw=Math.max(0,st.pw-dt*2.5);
 // the machine trembles as it powers up
 if(st.phase==='power'&&st.pw>.2){const j=(st.pw-.2)*.008;root.position.set((Math.random()-.5)*j,0,(Math.random()-.5)*j*.6);}else root.position.set(0,0,0);
 step(now,dt);const ph=st.phase,dark=ph==='off'||ph==='power'||ph==='idle';
 let g=dark?VIEW.off:VIEW[ph==='done'||ph==='handoff'?'open':ph]||VIEW.top;if(ph==='show')g=[g[0],g[1],g[2],g[3]-st.u*.25,g[4]-st.u*.32,g[5]];
 // narrow or short screens step back until the machine fits
 const fitR=Math.max(1,.62/cam.aspect),k=1-Math.exp(-dt*(dark||ph==='boot'?1.9:ph==='show'?3:ph==='open'?3.4:4.2));
 orb.tgt.x+=(g[0]-orb.tgt.x)*k;orb.tgt.y+=(g[1]-orb.tgt.y)*k;orb.tgt.z+=(g[2]-orb.tgt.z)*k;orb.r+=(g[3]*fitR-orb.r)*k;orb.th+=(g[4]-orb.th)*k;orb.ph+=(g[5]-orb.ph)*k;
 cam.position.set(orb.tgt.x+orb.r*Math.sin(orb.ph)*Math.sin(orb.th),orb.tgt.y+orb.r*Math.cos(orb.ph),orb.tgt.z+orb.r*Math.sin(orb.ph)*Math.cos(orb.th));cam.lookAt(orb.tgt);
 applyPower();updateWheel();drawShow(now);keyStep();
 drawLCD(now);paint(now,dt);requestAnimationFrame(frame);}
placeCaps(0,0,false);$('#sub').textContent=FROM?'from '+FROM:'card';applyPal();resize();
(document.fonts&&document.fonts.ready?Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,900))]):Promise.resolve()).then(()=>{redrawAll();st.rot=TI-st.L;st.phase='off';evalHold();});
requestAnimationFrame(frame);
window.__launch={st,T,D,begin,powerOn,dialAngle,get N(){return N;},reveal,THREE,scene,root,cam,orb,VIEW,CR,hero,get film(){return film;},set film(v){film=v;},M,NODE,renderer,draw:frame,stop(){running=false;}};
}
