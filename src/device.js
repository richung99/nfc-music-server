/* device.js — on a computer the page is shown on the glass of a handheld (static/phone.bin, made by tools/export-phone.py from the
   3D Builds model). It rests at a slight tilt, faces you while the mouse is over it, and can be dragged round by its frame or
   the wall behind. The phone is drawn by three.js; the page itself is turned by the same two angles in CSS, so they never part.
   Runs in the head, before anything is drawn. A real phone, upright or on its side, never gets any of this. */
const DEVICE={H:940,W:470,D:3000,SCREEN:844,REST:[2.5,-13],W3:1240,H3:1300};
const POSE={x:2.5,y:-13,vx:0,vy:0,tx:2.5,ty:-13,over:false,grab:null,raf:0,last:0,draw:null};
const isDesk=()=>document.documentElement.classList.contains('desk');
function deviceFit(){const h=document.documentElement,on=innerWidth>=700&&innerHeight>=480;h.classList.toggle('desk',on);
 DEVICE.fit=Math.min(1.4,innerHeight*.93/DEVICE.H,innerWidth*.9/DEVICE.W);h.style.setProperty('--fit',DEVICE.fit.toFixed(4));
 // the rules for short phones look at the window; on the glass it is the screen's own height that counts
 for(const s of document.styleSheets){let r;try{r=s.cssRules;}catch(e){continue;}for(const m of r)if(m.media&&(m._was||/max-height/.test(m.media.mediaText))){m._was=m._was||m.media.mediaText;m.media.mediaText=!on?m._was:parseFloat(m._was.match(/max-height:\s*([\d.]+)/)[1])>=DEVICE.SCREEN?'all':'not all';}}
 if(on)deviceLoad();if(POSE.size)POSE.size();}
// the wall behind the phone: nearly black, with a hint of the chosen palette
function deviceWall(p){document.documentElement.style.setProperty('--desk',`color-mix(in srgb,${p.bg} 34%,#000)`);}
function posePaint(){const h=document.documentElement,s=h.style,r=Math.PI/180;s.setProperty('--rx',POSE.x.toFixed(3)+'deg');s.setProperty('--ry',POSE.y.toFixed(3)+'deg');
 h.classList.toggle('front',Math.abs(POSE.y)<6.5&&Math.abs(POSE.x)<6);h.classList.toggle('away',Math.cos(POSE.x*r)*Math.cos(POSE.y*r)<.03);if(POSE.draw)POSE.draw();}
/* where it wants to be: the front while the mouse is over it, otherwise the tilt */
function poseAim(){if(POSE.grab)return;const t=POSE.over?[0,0]:DEVICE.REST;POSE.tx=t[0];POSE.ty=t[1]+360*Math.round((POSE.y-t[1])/360);}
function poseStep(now){const gone=Math.min(.25,Math.max(.001,(now-POSE.last)/1000)),n=Math.ceil(gone/.012),dt=gone/n;POSE.last=now;// in small steps, so it takes the same time on a slow computer
 poseAim();
 if(!POSE.grab)for(let i=0;i<n;i++)for(const [p,v,t] of [['x','vx','tx'],['y','vy','ty']]){POSE[v]+=((POSE[t]-POSE[p])*190-POSE[v]*26)*dt;POSE[p]+=POSE[v]*dt;}
 const still=!POSE.grab&&Math.abs(POSE.tx-POSE.x)+Math.abs(POSE.ty-POSE.y)<.03&&Math.abs(POSE.vx)+Math.abs(POSE.vy)<.3;
 if(still){POSE.x=POSE.tx;POSE.y=POSE.ty-360*Math.round(POSE.ty/360);POSE.vx=POSE.vy=0;}
 posePaint();POSE.raf=still?0:requestAnimationFrame(poseStep);}
function poseGo(){if(!isDesk())return;if(matchMedia('(prefers-reduced-motion:reduce)').matches&&!POSE.grab){poseAim();POSE.x=POSE.tx;POSE.y=POSE.ty;posePaint();return;}
 if(!POSE.raf){POSE.last=performance.now();POSE.raf=requestAnimationFrame(poseStep);}}
const poseOver=o=>{if(o!==POSE.over){POSE.over=o;poseGo();}};
// one fixed area for both poses, so the phone turning under the mouse never changes the answer
const onPhone=e=>Math.abs(e.clientX-innerWidth/2)<236*DEVICE.fit&&Math.abs(e.clientY-innerHeight/2)<470*DEVICE.fit;
addEventListener('pointermove',e=>{if(!isDesk())return;const g=POSE.grab;
 if(g){if(e.pointerId!==g.id)return;const dx=(e.clientX-g.x)*.42,dy=(e.clientY-g.y)*-.42;POSE.y+=dx;POSE.x=Math.max(-65,Math.min(65,POSE.x+dy));g.x=e.clientX;g.y=e.clientY;poseGo();return;}
 if(!e.buttons||e.pointerType==='touch')poseOver(onPhone(e));},true);
addEventListener('pointerdown',e=>{if(!isDesk()||e.button)return;if(e.target!==document.documentElement&&e.target!==document.body){if(e.pointerType==='touch')poseOver(true);return;}
 e.preventDefault();POSE.grab={id:e.pointerId,x:e.clientX,y:e.clientY};POSE.vx=POSE.vy=0;try{document.documentElement.setPointerCapture(e.pointerId);}catch(x){}document.documentElement.classList.add('spin');poseGo();},true);
// it only turns while it is held: let go, and it returns to the front or to the tilt, depending on where the mouse is
const poseDrop=e=>{const g=POSE.grab;if(!g||e.pointerId!==g.id)return;POSE.grab=null;POSE.vx=POSE.vy=0;POSE.over=e.type==='pointerup'&&onPhone(e);document.documentElement.classList.remove('spin');poseGo();};
addEventListener('pointerup',poseDrop,true);addEventListener('pointercancel',poseDrop,true);
document.addEventListener('mouseleave',()=>{if(!POSE.grab)poseOver(false);});
// the next page picks the phone up the way this one left it
addEventListener('pagehide',()=>{try{sessionStorage.setItem('rc_pose',JSON.stringify([POSE.over,Date.now()]));}catch(e){}});
try{const p=JSON.parse(sessionStorage.getItem('rc_pose'));if(p&&p[0]&&Date.now()-p[1]<60000){POSE.over=true;POSE.x=POSE.tx=POSE.y=POSE.ty=0;}}catch(e){}
/* ---------- the phone itself ---------- */
function deviceLoad(){if(POSE.loading)return;POSE.loading=true;
 Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js'),fetch('/phone.bin?v=5').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}),document.fonts.load('600 40px RCK','rc-01').catch(()=>{}),document.fonts.load('500 40px RCK','rc-01').catch(()=>{})]).then(([T,buf])=>{
 const cv=document.createElement('canvas');cv.id='dev3d';cv.setAttribute('aria-hidden','true');
 const R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'low-power'});R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1;
 const {D,W3,H3}=DEVICE,S=new T.Scene(),cam=new T.PerspectiveCamera(2*Math.atan(H3/2/D)*180/Math.PI,W3/H3,D-900,D+900);cam.position.z=D;
 // a dark studio: tall soft panels either side, one overhead, a dim one behind the camera. All the light there is comes from these.
 const st=new T.Scene();st.background=new T.Color(.012,.013,.016);const panel=(x,y,z,w,h,e,c=[1,1,1])=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c[0]*e,c[1]*e,c[2]*e),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);st.add(m);};
 panel(9,3,1,1.4,9,4,[.92,.96,1]);panel(-9,1,3,2,11,3.4,[1,.98,.95]);panel(0,11,2,12,3,7);panel(-5,7,11,9,5,2.6);panel(0,4,12,12,9,1.7);panel(0,-6,12,12,9,.7);panel(-4,-5,12,8,6,.5);panel(-6,3,-9,3,10,4);panel(7,0,-9,4,12,.42);panel(3.4,5,-10,1.2,5,3);panel(0,-10,0,10,3,2);
 const pm=new T.PMREMGenerator(R);S.environment=pm.fromScene(st,.02).texture;pm.dispose();
 const mk=(c,metalness,roughness,o)=>new T.MeshPhysicalMaterial({color:c,metalness,roughness,...o});
 const M={body:mk(0xfbecc8,0,.5,{clearcoat:.1,clearcoatRoughness:.5}),door:mk(0xeedcb2,0,.5,{clearcoat:.1,clearcoatRoughness:.5}),glass:mk(0x020203,0,.08,{specularIntensity:.55}),cart:mk(0x58534b,0,.6),bumper:mk(0xb3201c,0,.36,{clearcoat:.3,clearcoatRoughness:.3}),well:mk(0x15120f,0,.8),key:mk(0xa9adb4,1,.3)};
 const n=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),o=4+n,G=new T.Group(),B=new T.Group(),al=x=>x+(-x&3);
 for(const h of head){let a=o+h.at;const P=Float32Array.from(new Int16Array(buf,a,h.v*3),v=>v/50);a+=al(h.v*6);const N=new Int8Array(buf,a,h.v*3);a+=al(h.v*3);const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3,true));g.setIndex(new T.BufferAttribute(new Uint16Array(buf,a,h.i),1));B.add(new T.Mesh(g,M[h.m]));}
 // it turns about the middle of its own bulk, not about the glass
 B.position.set(0,0,12);G.add(B);
 // the printing, drawn in millimetres on flat sheets that lie on the surfaces: w x h, centre x and y, depth, and whether it is on the back
 const sheet=(w,h,x,y,z,back,k,draw,mat)=>{const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const g=c.getContext('2d');g.scale(k,k);draw(g);const t=new T.CanvasTexture(c);t.anisotropy=8;t.colorSpace=mat?T.SRGBColorSpace:T.NoColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(w/.17,h/.17),mat?mat(t):new T.MeshBasicMaterial({color:0x2b2620,alphaMap:t,transparent:true,depthWrite:false}));m.position.set(x/.17,y/.17,z/.17);if(back)m.rotation.y=Math.PI;B.add(m);return{c,g,t,redo(){g.clearRect(0,0,w,h);draw(g);t.needsUpdate=true;if(POSE.draw)POSE.draw();}};};
 const GHOST=['...XXXXXXXX...','..X........X..','.X.XXXXXXXX.X.','.X.XXXXXXXX.X.','XX.X..XX..X.XX','XX.X..XX..X.XX','XX.XXXXXXXX.XX','XX.XXX..XXX.XX','...XXXXXXXX...','...XXXXXXXX...','...XX.XX.XX...'];
 const ghost=(g,x,y,d)=>GHOST.forEach((r,j)=>[...r].forEach((q,k)=>{if(q==='X')g.fillRect(x+k*d,y+j*d,d+.02,d+.02);})),F="px RCK,system-ui,sans-serif";
 sheet(36,20.2,0,12.7,-7.03,true,24,g=>{g.fillStyle='#fff';ghost(g,3.2,4.5,1.02);g.font='600 5'+F;g.fillText('rc-01',20,10.6);g.globalAlpha=.62;g.font='500 1.75'+F;g.fillText('portable jukebox',20.1,14.2);});
 S.add(G);
 POSE.draw=()=>{G.rotation.set(-POSE.x*Math.PI/180,POSE.y*Math.PI/180,0);R.render(S,cam);};
 POSE.size=()=>{const f=DEVICE.fit;if(!isDesk())return;R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.setSize(W3*f,H3*f,false);cv.style.cssText=`width:${W3*f}px;height:${H3*f}px;margin:${-H3*f/2}px 0 0 ${-W3*f/2}px`;POSE.draw();};
 cv.addEventListener('webglcontextlost',()=>{cv.remove();POSE.draw=POSE.size=null;document.documentElement.classList.remove('live');});
 POSE.size();document.documentElement.appendChild(cv);document.documentElement.classList.add('live');
 }).catch(()=>{});}
deviceFit();posePaint();addEventListener('resize',deviceFit);
try{deviceWall(PAL[JSON.parse(localStorage.getItem('rc_pal'))||0]||PAL[0]);}catch(e){}
