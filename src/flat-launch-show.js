/* flat-launch-show.js — the pixel screen on the front of the capsule machine.
   While the capsule is out of sight inside the machine, the screen shows how it gets down: a different little film each time.
   RCShow.pick() chooses the next film (all of them play before any repeats); RCShow.draw(kind,u,ms,colour) paints one frame,
   u running 0..1 over the film. The ball always comes in at the top and leaves at the bottom. */
window.RCShow=(()=>{
const W=114,H=68,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
const K='#14131a',WH='#fffaf0',R='#ff3b30',Y='#ffcf24',B='#2f7bff',G='#23c465',PK='#ff79b8',GY='#8b97c4',DK='#23263a',OR='#ff8a1f',BR='#8a4b2a',SK='#79d7ff';
const TAU=Math.PI*2,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,seg=(u,a,b)=>cl((u-a)/(b-a)),es=t=>t*t*(3-2*t);
const r=(c,X,Y0,w,h)=>{x.fillStyle=c;x.fillRect(Math.round(X),Math.round(Y0),Math.round(w),Math.round(h));};
const box=(c,X,Y0,w,h)=>{r(K,X-1,Y0-1,w+2,h+2);r(c,X,Y0,w,h);};
function disc(c,X,Y0,q){X=Math.round(X);Y0=Math.round(Y0);x.fillStyle=c;for(let j=-Math.ceil(q);j<=q;j++){const w=Math.floor(Math.sqrt(Math.max(0,q*q-j*j))+.3);if(q*q-j*j>=0)x.fillRect(X-w,Y0+j,w*2+1,1);}}
const odisc=(c,X,Y0,q)=>{disc(K,X,Y0,q+1);disc(c,X,Y0,q);};
function line(c,a,b,d,e,t=1){x.fillStyle=c;const n=Math.max(1,Math.ceil(Math.max(Math.abs(d-a),Math.abs(e-b))));for(let i=0;i<=n;i++)x.fillRect(Math.round(mix(a,d,i/n)-(t-1)/2),Math.round(mix(b,e,i/n)-(t-1)/2),t,t);}
// text art: each letter is a colour
const PAL={k:K,w:WH,r:R,y:Y,b:B,g:G,p:PK,o:OR,n:BR,s:SK,d:DK,a:GY};
function art(rows,X,Y0,flip){X=Math.round(X);Y0=Math.round(Y0);rows.forEach((s,j)=>{for(let i=0;i<s.length;i++){const c=PAL[s[i]];if(c){x.fillStyle=c;x.fillRect(X+(flip?s.length-1-i:i),Y0+j,1,1);}}});}
// the capsule: coloured half, ivory half, black seam, one highlight; a is how far it has rolled
function ball(c,X,Y0,a=0,q=5){X=Math.round(X);Y0=Math.round(Y0);const s=Math.sin(a),k=Math.cos(a);for(let j=-q-1;j<=q+1;j++)for(let i=-q-1;i<=q+1;i++){const d=i*i+j*j;if(d>(q+1.1)*(q+1.1))continue;const v=i*s-j*k;x.fillStyle=d>(q+.2)*(q+.2)?K:Math.abs(v)<.8?K:v>0?c:WH;x.fillRect(X+i,Y0+j,1,1);}x.fillStyle='#fff';x.fillRect(X-2,Y0-3,2,1);x.fillRect(X-3,Y0-2,1,1);}
// a figure built from ellipses and thick strokes that share one dark outline: parts are ['e',colour,x,y,rx,ry,tilt] or ['l',colour,x0,y0,x1,y1,width]; colour null = only cuts into the outline
function form(parts,edge=K){const put=(q,g)=>{x.fillStyle=g?edge:q[1];if(q[0]==='l'){const w=q[6]/2+g,n=Math.max(1,Math.ceil(Math.hypot(q[4]-q[2],q[5]-q[3])));for(let i=0;i<=n;i++)dot(mix(q[2],q[4],i/n),mix(q[3],q[5],i/n),w,w,0);}else dot(q[2],q[3],q[4]+g,q[5]+g,q[6]||0);};
 parts.forEach(q=>put(q,1));parts.forEach(q=>put(q,0));}
// one filled ellipse, tilted by t radians
function dot(X,Y0,a,b,t){const m=Math.ceil(Math.max(a,b))+1,s=Math.sin(t),k=Math.cos(t),cx=Math.round(X),cy=Math.round(Y0);for(let j=-m;j<=m;j++){let i0=null,i1=0;for(let i=-m;i<=m;i++){const dx=cx+i-X,dy=cy+j-Y0,p=(dx*k+dy*s)/a,q=(dy*k-dx*s)/b;if(p*p+q*q<=1.02){if(i0===null)i0=i;i1=i;}}if(i0!==null)x.fillRect(cx+i0,cy+j,i1-i0+1,1);}}
const ell=(c,X,Y0,a,b,t=0)=>{x.fillStyle=c;dot(X,Y0,a,b,t);};
const cloud=(X,Y0)=>art(['   wwww   ',' wwwwwwww ','wwwwwwwwww','wwwwwwwwww'],X,Y0);
const stars=(ms,n=22)=>{for(let i=0;i<n;i++){if((Math.floor(ms/300)+i)%7)r(i%3?'#c9d4ff':WH,(i*37)%W,(i*23)%(H-8),1,1);}};
const sky=(...c)=>c.forEach((q,i)=>r(q,0,H*i/c.length,W,H/c.length+1));
// position along a list of [time,x,y] keys; "hop" adds an arc between two keys
function keys(k,u){let i=0;while(i<k.length-2&&u>k[i+1][0])i++;const a=k[i],b=k[i+1],t=seg(u,a[0],b[0]);return[mix(a[1],b[1],t),mix(a[2],b[2],b[4]?t*t:t)-(b[3]||0)*4*t*(1-t)];}
let flip=false,sd=0;// each run may be mirrored and has its own seed
const rnd=i=>{const v=Math.sin(sd*91.7+i*47.3)*43758.5453;return v-Math.floor(v);};
// pins [x,y,radius] of the pachinko board, and one simulated run down it. Of a few tries it keeps the liveliest: far from side to side, and neither rushed nor stuck
const PINS=(()=>{const o=[[21,21,5],[93,21,5],[57,28,6],[35,47,5],[79,47,5],[2,38,5],[112,38,5]];for(const [y,xs] of [[13,[39,57,75]],[19,[37,77]],[33,[21,93]],[37,[44,70]],[50,[15,57,99]]])xs.forEach(v=>o.push([v,y,1.2]));return o;})();
let run=null,runFor=-1;
function pach(){if(runFor===sd&&run)return run;runFor=sd;let best=-1;for(let t=0;t<60;t++){const g=n=>{const v=Math.sin(sd*17.3+t*91.1+n*37.7)*43758.5453;return v-Math.floor(v);};
  let X=W/2+(g(1)-.5)*70,Y=-7,vx=(g(2)-.5)*50,vy=20,an=0;const path=[],hits=[],q=4;let n=0,lo=X,hi=X,turns=0,last=0;
  for(;n<560&&Y<H+7;n++){for(let k=0;k<4;k++){const d=1/240;vy+=62*d;X+=vx*d;Y+=vy*d;an+=vx*d/q;
    if(Y<q+1&&vy<0){Y=q+1;vy=-vy*.6;}
    if(X<q+1){X=q+1;vx=Math.abs(vx)*.85;}if(X>W-q-1){X=W-q-1;vx=-Math.abs(vx)*.85;}
    PINS.forEach((p,m)=>{const dx=X-p[0],dy=Y-p[1],D=Math.hypot(dx,dy),R0=q+p[2]+.6;if(D<R0){const nx=dx/D,ny=dy/D,v=vx*nx+vy*ny;X=p[0]+nx*R0;Y=p[1]+ny*R0;if(v<0){const big=p[2]>2;vx-=(big?1.75:1.62)*v*nx;vy-=(big?1.75:1.62)*v*ny;if(big){vx+=nx*26;vy+=ny*22;}if(-v>6)hits.push([n,m]);if(Math.abs(nx)<.12)vx+=(g(n)-.5)*30;}}});}
   lo=Math.min(lo,X);hi=Math.max(hi,X);const s1=Math.sign(vx);if(s1!==last&&Math.abs(vx)>8){turns++;last=s1;}path.push([X,Y,an]);}
  let off=0;path.forEach((a,m)=>{off=Math.max(off,Math.abs((a[1]+7)/(H+14)-m/path.length));});const ok=n>200&&n<440,score=(ok?100:0)+(hi-lo)*1.8+turns*3-off*160;if(Y>=H+7&&score>best){best=score;run={path,hits};}}
 return run;}
const F={
 // drifts down on a striped parachute past clouds and a bird
 parachute(u,ms,c){sky('#4aa8ff','#6bbcff','#8ed0ff','#b5e3ff');const up=u*70;for(let i=0;i<5;i++)cloud((i*31+rnd(i)*20+ms*.004*(i%2?1:-1)+W*2)%(W+12)-10,(i*22+80-up*(1+i%2*.4)+300)%90-10);
  const bx=(ms*.03)%(W+30)-15;art(Math.floor(ms/160)%2?['k     k',' kk kk ','  kkk  ']:['       ',' kkkkk ','kk k kk'],bx,14);
  const gy=mix(H+26,H-9,seg(u,.7,.95));r(K,0,gy-1,W,1);r(G,0,gy,W,30);for(let i=0;i<W;i+=9)r('#18a04f',i,gy+2,3,1);
  const s=Math.sin(u*13)*(1-seg(u,.8,.95)),X=W/2+s*17,Y0=u<.12?mix(-8,16,es(u/.12)):mix(16,H-14,es(cl((u-.12)/.83))),open=es(seg(u,.1,.2)),fold=seg(u,.94,1);
  const cw=15*open*(1-fold*.4),cy=Y0-19*open+fold*8,cx=X-s*5;if(open>.1){for(const q of[-1,-.35,.35,1])line(K,cx+q*cw,cy+2,X+q*3,Y0-4);for(let i=-Math.round(cw);i<=cw;i++){const h=Math.round(Math.sqrt(1-(i/(cw+.01))**2)*9);r(K,cx+i,cy-h,1,h+3);if(Math.abs(i)<cw-1)r(Math.floor((i+30)/6)%2?R:WH,cx+i,cy-h+1,1,h);}}ball(c,X,Y0,s*.5);},
 // pachinko: a real bouncing ball among pins and bumpers; a new way down every time
 pachinko(u,ms,c){const P=pach();r('#0f1b5c',0,0,W,H);for(let i=0;i<9;i++)for(let j=0;j<6;j++)if((i+j)%2)r('#13216b',i*13,j*12,13,12);
  const f=u*(P.path.length-1),i=Math.floor(f),a=P.path[i],b=P.path[Math.min(i+1,P.path.length-1)],X=mix(a[0],b[0],f-i),Y0=mix(a[1],b[1],f-i),now=i,lit=k=>P.hits.some(h=>h[1]===k&&now>=h[0]&&now<h[0]+9);
  PINS.forEach((q,k)=>{const on=lit(k);if(q[2]>2){ell(K,q[0],q[1],q[2]+1.2,q[2]+1.2);ell(on?WH:[R,G,PK][k%3],q[0],q[1],q[2]+.2,q[2]+.2);ell(on?Y:WH,q[0],q[1],q[2]-2.3,q[2]-2.3);if(on)for(let m=0;m<8;m++){const e=m/8*TAU;r(Y,q[0]+Math.cos(e)*(q[2]+4),q[1]+Math.sin(e)*(q[2]+4),1,1);}}else odisc(on?WH:Y,q[0],q[1],1.2);});
  for(let k=0;k<6;k++)r(K,k*W/5-1,H-7,2,7);for(let k=0;k<5;k++){const on=u>.93&&Math.floor(X/(W/5))===k;r(on&&Math.floor(ms/80)%2?WH:[R,B,Y,B,R][k],k*W/5+2,H-2,W/5-4,2);}
  for(let k=1;k<4;k++){const q=P.path[Math.max(0,i-k*3)];x.globalAlpha=.22-.05*k;disc(c,q[0],q[1],4);x.globalAlpha=1;}ball(c,X,Y0,a[2],4);},
 // a mine cart takes it over hills and round a loop
 coaster(u,ms,c){sky('#ff9a5a','#ffb56b','#ffd08a','#ffe2ad');odisc('#fff1b0',84,17,9);const cam=u*170,g=X=>44+Math.sin(X*.055)*11+Math.sin(X*.021+1)*6;for(let i=0;i<W;i++){const h=20+Math.abs(((i+cam*.4)%46)-23)*.8;r('#e0733f',i,H-34+h*.6,1,40);}
  for(let i=-1;i<W+8;i+=1){const Y0=g(i+cam);if((i+Math.floor(cam))%8===0){r(K,i,Y0+2,2,40);r(BR,i,Y0+3,1,40);}}for(let i=0;i<W;i++){const Y0=g(i+cam);r(K,i,Y0,1,4);r('#e8edf8',i,Y0+1,1,1);}
  const X=mix(-14,46,es(seg(u,0,.16)))+seg(u,.8,1)*90,e=g(X+cam),d=g(X+cam+4)-g(X+cam-4),jump=Math.sin(seg(u,.42,.6)*Math.PI)*13;const Y0=e-6-jump;ball(c,X,Y0-6-(jump>1?3:0),ms*.004);
  const tl=cl(d/8,-1,1)*3;for(let q=-8;q<=8;q++){const o=q/8*tl;r(K,X+q,Y0-3+o,1,9);if(Math.abs(q)<8)r(q%4===0?'#b5281f':R,X+q,Y0-2+o,1,6);}odisc(GY,X-5,Y0+6-tl*.6,2);odisc(GY,X+5,Y0+6+tl*.6,2);if(jump>2)for(let q=0;q<3;q++)r(WH,X-14-q*4,Y0-2+q*3,5,1);},
 // borrowed by a flying saucer and beamed back down
 ufo(u,ms,c){sky('#0c0b2b','#141244','#1e1a5e','#2a2478');stars(ms);odisc('#ffe9a8',18,14,7);r('#e2c674',15,12,2,2);r('#e2c674',20,16,2,1);r(K,0,H-9,W,1);r('#1c7a4a',0,H-8,W,8);art([' ggg ','ggggg','ggggg',' knk ','  n  '],8,H-14);art(['  g  ',' ggg ','ggggg','  n  '],98,H-13);
  const X=W/2+Math.sin(u*9)*mix(26,2,seg(u,.45,.6))+(1-seg(u,0,.14))*-80+seg(u,.9,1)*90,Y0=17+Math.sin(ms*.006)*2-seg(u,.9,1)*26,beam=seg(u,.55,.6)*(1-seg(u,.86,.9));
  if(beam>0){for(let j=0;j<H-26;j++){const w=(5+j*.28)*beam;r((j+Math.floor(ms/60))%6<3?'#c6ffd2':'#8dfcae',X-w,Y0+6+j,w*2,1);}}
  const by=u<.55?Y0-6:mix(Y0-2,H-13,es(seg(u,.6,.86)));if(u<.55)ball(c,X,by,Math.sin(u*9)*.4,4);
  for(let i=-15;i<=15;i++){const h=Math.sqrt(1-(i/15.5)**2)*4;r(K,X+i,Y0-h-1,1,h*2+3);r('#b8c4e0',X+i,Y0-h,1,h*2+1);}for(let i=-2;i<=2;i++)disc((i+Math.floor(ms/140)+9)%3?Y:R,X+i*5.5,Y0+1,1);x.globalAlpha=.35;disc('#d8f7ff',X,Y0-5,7);x.globalAlpha=1;if(u>=.55)ball(c,X>W?W/2:u>.88?W/2:X,u>.88?H-13:by,u*8);},
 // sinks through the deep past fish, a jellyfish and bubbles
 deepsea(u,ms,c){sky('#1fb0e8','#148fd0','#0d6db3','#0a4f92','#083a73');for(let i=0;i<4;i++){const q=(i*30+ms*.004)%(W+30)-15;x.globalAlpha=.12;for(let j=0;j<40;j++)r('#fff',q-j*.4,j,6,1);x.globalAlpha=1;}
  const F1=['  kkkk  k',' kooookko','kokooooow',' kooookko','  kkkk  k'],F2=['  kkkk  k',' kyyyykky','kykyyyyyw',' kyyyykky','  kkkk  k'];const f=(ms*.025)%(W+24);art(F1,W+6-f,16+rnd(1)*8);art(F2,f-16,38+rnd(2)*8,true);
  r(K,0,H-7,W,1);r('#e8c37a',0,H-6,W,6);for(let i=0;i<5;i++){const X=6+i*24+rnd(i)*8;for(let j=0;j<9;j++)r(G,X+Math.sin(ms*.004+j*.7+i)*1.5,H-7-j,2,1);}
  // a jellyfish: the bell squeezes and lets go, and everything below it trails half a beat behind
  {const T=ms*.0024,sq=(Math.sin(T)+1)/2,jx=90+Math.sin(ms*.0004)*4,jy=27-Math.sin(T-.9)*2.500,rx=8.500-sq*1.800,ry=7+sq*1.500;
   for(let i=0;i<6;i++){const X=jx-rx*.8+i*rx*.32;for(let q=0;q<17+(i%3)*4;q++){x.globalAlpha=.75*(1-q/26);r(i%2?'#ffd0f2':'#f7a6e0',X+Math.sin(T*1.1-q*.3+i*.7)*(q*.13)-(X-jx)*q*.012,jy+q,1,1);}}
   for(const m of[-1,1])for(let q=0;q<11;q++){x.globalAlpha=.8*(1-q/16);r('#ffe3f8',jx+m*1.500-1+Math.sin(T-q*.5+m)*1.200,jy+q,2+(q%3===0?1:0),1);}
   for(let v=0;v<=ry;v++){const w=rx*Math.sqrt(1-(v/(ry+.4))**2);x.globalAlpha=.62;r('#f58fd6',jx-w,jy-v,w*2+1,1);x.globalAlpha=.5;if(v<ry-2)r('#ffc4ee',jx-w*.55,jy-v,w*1.100,1);x.globalAlpha=.95;r('#ffd9f5',jx-w,jy-v,1,1);r('#ffd9f5',jx+w,jy-v,1,1);}
   x.globalAlpha=.95;r('#ffd9f5',jx-rx*.35,jy-ry,rx*.7+1,1);for(let i=-3;i<=3;i++)r(i%2?'#ffd9f5':'#f58fd6',jx+i*rx*.29-1,jy+(i%2?1:0),2,1);r('#fff',jx-rx*.45,jy-ry*.65,2,1);r('#fff',jx-rx*.45-1,jy-ry*.65+1,1,2);x.globalAlpha=1;}
  const X=48+Math.sin(u*10)*13,Y0=mix(-8,H-12,u<.06?u*2.6:cl(.16+(u-.06)*.9)),spl=1-seg(u,.02,.12);if(u>.02&&spl>0)for(let i=0;i<6;i++)r(WH,X+(i-2.5)*5,3+Math.abs(i-2.5)*2-spl*4,2,2);for(let i=0;i<7;i++){const t=(ms*.0009+i/7)%1;const by=Y0-8-t*30;if(by>0){x.fillStyle='#c9f2ff';const bx=Math.round(X+Math.sin(t*9+i)*4+(i%3-1)*3),yy=Math.round(by),z=1+i%2;x.fillRect(bx,yy-z,z,1);x.fillRect(bx-z,yy,1,z);x.fillRect(bx+z,yy,1,z);x.fillRect(bx,yy+z,z,1);}}ball(c,X,Y0,Math.sin(u*10)*.7);},
 // the shop cat watches it land, pats it twice, then slowly, on purpose, pushes it off the shelf
 cat(u,ms,c){r('#2d3357',0,0,W,H);for(let i=0;i<W;i+=16)r('#333a63',i,0,8,H);
  box('#8fd3f5',78,7,26,24);cloud(80+(ms*.0015)%6,12);r('#f4e6cf',90,7,2,24);r('#f4e6cf',78,18,26,2);for(const q of[[76,5,30,2],[76,31,30,2],[76,5,2,28],[104,5,2,28]])r('#f4e6cf',...q);
  x.save();x.translate(12,0);box('#a8633a',4,48,58,4);r('#c98052',4,48,58,1);r('#5e3320',10,53,3,5);r('#5e3320',52,53,3,5);
  // what it is doing: look, pat, pat, push, lean over the edge to watch it fall, sit back pleased
  const pat=a=>Math.sin(seg(u,a,a+.09)*Math.PI),push=es(seg(u,.56,.74)),back=es(seg(u,.88,.96)),lean=push*(1-back),down=es(seg(u,.75,.8))*(1-back);
  const bx=u<.2?48:48+seg(u,.36,.42)*2+seg(u,.48,.54)*2+push*11,fall=seg(u,.74,.9);
  const by=u<.13?mix(-8,42,(u/.13)**2):u<.2?42-Math.sin(seg(u,.13,.2)*Math.PI)*5:42,X=bx+fall*9,Y0=by+(fall>.12?((fall-.12)/.88)**2*36:0);
  const E=[],S=[];// ellipses [x,y,rx,ry] and strokes [x0,y0,x1,y1,width]; drawn dark one pixel larger first, so it all gets one outline
  const lx=lean*6,ly=lean*3,hx=29+lx*1.3+down*3+seg(u,.2,.26)*1,hy=20+ly+down*3+(u<.13?-1:0)+Math.sin(ms*.003)*.5;
  let tx=12,ty=45,a=Math.PI*1.02;const sway=Math.sin(ms*.0036)*.085+(u>.5&&u<.75?Math.sin(ms*.013)*.05:0);for(let i=0;i<13;i++){const nx=tx+Math.cos(a)*2.1,ny=ty+Math.sin(a)*2.1;S.push([tx,ty,nx,ny,i>10?3:4]);tx=nx;ty=ny;a+=.16+sway*(i/9);}
  E.push([20,39.5,9.5,8],[25+lx*.6,33+ly*.6,7,9.5],[hx,hy,9,7]);S.push([15,46,24,46,3],[26+lx*.4,38,27+lx*.4,46,4]);
  const reach=Math.max(pat(.33),pat(.45),lean>0&&u<.8?1:0),px=mix(31,Math.min(X-7,58),reach),py=mix(46,u<.55?37+(1-Math.max(pat(.33),pat(.45)))*4:42,reach);S.push([29+lx*.7,34+ly*.6,mix(30,(29+lx*.7+px)/2,reach),mix(40,40,reach),4],[mix(30,(29+lx*.7+px)/2,reach),40,px,py,4]);
  const ell=(q,e,g)=>{x.fillStyle=q;for(let j=-Math.ceil(e[3]+g);j<=e[3]+g;j++){const w=(e[2]+g)*Math.sqrt(Math.max(0,1-(j/(e[3]+g+.001))**2));x.fillRect(Math.round(e[0]-w),Math.round(e[1]+j),Math.round(w*2)+1,1);}};
  const ear=(q,g)=>{for(const m of[-1,1])for(let j=0;j<7+g;j++){const w=(j+1)*.62+g*.8;r(q,hx+m*5.6-w+m*(6-j)*.18,hy-12-g+j,w*2,1);}};
  const O='#f28c28',O2='#cf6a14',CR='#fff3df';ear(K,1);S.forEach(l=>line(K,l[0],l[1],l[2],l[3],l[4]+2));E.forEach(e=>ell(K,e,1));ear(O,0);S.forEach(l=>line(O,l[0],l[1],l[2],l[3],l[4]));E.forEach(e=>ell(O,e,0));
  // tabby stripes, cream chest, muzzle and socks
  for(const q of[3,6,9])if(S[q])line(O2,S[q][0]-1,S[q][1],S[q][0]+1,S[q][1],3);for(let i=0;i<3;i++)line(O2,13+i*4,34+i%2,15+i*4,39+i%2,1.2);ell(CR,[28+lx*.8,31+ly*.6,2.6,4.5],0);for(const q of[-3,0,3])r(O2,hx+q-.5,hy-6,1,q?2:3);
  for(const m of[-1,1])r(PK,hx+m*5.8-.5,hy-8.500,2,3);ell(CR,[hx+1.5,hy+3.4,4,2.4],0);r(CR,px-1.500,py-1,4,3);r(CR,25+lx*.4,45,4,2);r(CR,21,45,4,2);
  const shut=back>.5||ms%3100<130,ex=hx+1+(down?1:0),ey=hy-1+(down?1:0);for(const m of[-1,1]){const q=Math.round(ex+m*3.8)-1;if(shut){r(K,q-.5,ey+1,3,1);}else{r('#d8f07a',q-.5,ey-1,3,3);r(K,q+(u>.13?.5:0),ey-1+(down||u>.13?.5:0),1.500,3);}}
  r('#e8607a',hx+1,hy+2,2,1);r(K,hx+1.500,hy+3,1,1);r(K,hx,hy+4,1,1);r(K,hx+3,hy+4,1,1);x.globalAlpha=.6;for(const j of[3,5]){r(CR,hx+7,hy+j,5,1);r(CR,hx-9,hy+j,4,1);}x.globalAlpha=1;
  ball(c,X,Y0,(X-48)*.2+fall*2+(pat(.36)-pat(.48))*.25);x.restore();},
};
// eight longer films. Each block has its own helpers and adds one film to F
{
// a dachshund catches the ball on the bounce, trots it across the park, digs a hole, noses it in and grins at us
const GR=53,HIP=27,
 hold=(u,k)=>{let i=0;while(i<k.length-2&&u>k[i+1][0])i++;const a=k[i],b=k[i+1],t=es(seg(u,a[0],b[0]));return a.map((v,j)=>j?mix(v,b[j],t):u);},
 ramp=(u,a,w)=>{const t=seg(u,a,a+w);return w*(t*t*t-t*t*t*t/2)+Math.max(0,u-a-w);},
 // how far it has walked, and how much the whole park has slid past
 dist=u=>132*(ramp(u,.265,.05)-ramp(u,.5,.055))/.2375-26*es(seg(u,.735,.79)),
 HEAD=[[0,7,-12,-.75,.12],[.06,8,-11,-.45,.12],[.105,9,-9,.15,.1],[.14,8,-9,-.45,.15],[.182,10,-10,-.6,.75],[.2,10,-10,-.4,.3],[.25,10,-7,.1,.3],[.31,8,-12,-.22,.3],[.52,8,-12,-.18,.3],[.585,11,-5,.3,.3],[.725,11,-5,.3,.3],[.755,9,-9,.05,.3],[.79,11,0,.32,.3],[.8,11,0,.32,.55],[.825,5,-3,.3,.05],[.835,5,-3,.3,.05],[.868,15,0,.25,.05],[.9,13,-4,.65,.05],[.935,11,-6,.6,.05],[.96,9,-11,0,0],[1,9,-11,0,0]],
 bend=(ax,ay,bx,by,l,s)=>{const dx=bx-ax,dy=by-ay,D=Math.max(.1,Math.hypot(dx,dy)),h=Math.sqrt(Math.max(0,l*l-D*D/4));return[(ax+bx)/2+s*h*dy/D,(ay+by)/2-s*h*dx/D];};
const fillp=(q,c=q[1])=>{if(q[0]==='e')ell(c,q[2],q[3],q[4],q[5],q[6]||0);else{const n=Math.max(1,Math.ceil(Math.hypot(q[4]-q[2],q[5]-q[3])));for(let i=0;i<=n;i++)ell(c,mix(q[2],q[4],i/n),mix(q[3],q[5],i/n),q[6]/2,q[6]/2);}};
function dogPose(u,ms){
 const hop=u<.1?Math.abs(Math.sin(u/.05*Math.PI)):0,cr=es(seg(u,.1,.14))*(1-es(seg(u,.145,.165))),j=seg(u,.15,.25),air=j>0&&j<1,lift=air?36*j*(1-j):0,land=Math.sin(seg(u,.25,.3)*Math.PI);
 const w=es(seg(u,.27,.31))*(1-es(seg(u,.52,.555)))+Math.sin(seg(u,.735,.79)*Math.PI)*.75,d=dist(u),ph=d/22,dig=es(seg(u,.55,.585))*(1-es(seg(u,.725,.75))),low=es(seg(u,.765,.79))*(1-es(seg(u,.92,.955)));
 const T=(u-.585)/.021*Math.PI,dg=dig*Math.sin(T*2);
 const pitch=-.24*hop+.13*cr+(u>=.14&&u<.25?hold(u,[[.14,0],[.168,-.55],[.2,-.4],[.25,.14]])[1]:.14*(1-seg(u,.25,.29))*(u>=.25))-.03*w+.2*dig+.12*low;
 const P=[HIP+hop*.5+Math.sin(j*Math.PI/2)*5*(1-es(seg(u,.27,.36)))-low*0+dg*.6+es(seg(u,.836,.868))*2*(1-es(seg(u,.93,.96))),GR-14-hop*.5+cr*3-lift+land*3-Math.abs(Math.sin(ph*TAU))*1.3*w-dig*1.2];
 const cs=Math.cos(pitch),sn=Math.sin(pitch),at=(a,b)=>[P[0]+a*cs-b*sn,P[1]+a*sn+b*cs],C=at(25,0),k=hold(u,HEAD),Hd=[C[0]+k[1],C[1]+k[2]+Math.sin(ph*TAU*2-.8)*.7*w+dig*dg*.5];
 // four feet: 0 near hind, 1 near fore, 2 far hind, 3 far fore. A trot moves them in diagonal pairs
 const feet=[0,1,2,3].map(i=>{const fore=i%2,far=i>1,q=((ph+(i===0||i===3?0:.5))%1+1)%1,st=q<.5,bx=(fore?27:-1)+(far?3:0);
  let X=HIP+bx+w*(st?5.5-q*22:-5.5+es((q-.5)*2)*11),Y=GR-1-(st?0:Math.sin((q-.5)*TAU)*4*w);
  if(P[0]>HIP+.5&&u<.4&&u>=.25)X+=P[0]-HIP;
  if(hop&&fore){const s=at(bx+2,13);X=s[0];Y=Math.min(GR-1,s[1]-hop*1);}
  if(air){const s=at(bx+(fore?mix(5,3,j):mix(-7,3,es(j))),fore?mix(10,12,j):mix(14,11,j)),b=es(seg(j,0,.15))*(1-es(seg(j,.88,1)));X=mix(HIP+bx+(j>.5?5:0),s[0],b);Y=Math.min(GR-1,mix(GR-1,s[1],b));}
  if(fore&&dig>0){const a=T+(far?Math.PI:0),dp=Math.min(5,seg(u,.585,.68)*7);X=mix(X,HIP+33+Math.cos(a)*5,dig);Y=mix(Y,GR-1+dp*.6-Math.sin(a)*(3+dp*.3),dig);}
  return[X,Y];});
 return{P,C,at,Hd,ha:k[3],jaw:k[4],feet,pitch,w,ph,dig,dg,hop,air,j,low};}
const mouth=p=>{const s=Math.sin(p.ha),k=Math.cos(p.ha);return[p.Hd[0]+13*k-3.5*s,p.Hd[1]+13*s+3.5*k];};
F.dog=(u,ms,c)=>{
 const O='#b9652c',HI='#dd8d49',SH='#8d4720',EAR='#74371a',TAN='#efb878',ED='#24130f';
 const p=dogPose(u,ms),d=dist(u),sc=(X,v,per)=>((X-d*v)%per+per)%per;
 // the park: sky, far hills, round trees, a lawn, and the earth below cut open
 sky('#9fdcf5','#b4e4f6','#c9ecf6','#dcf3f4');for(const [X,Y] of[[20,8],[82,13]]){const q=sc(X,.08,140)-14;ell('#eefafc',q,Y+2,9,3);ell('#eefafc',q-1,Y,5,4);}
 for(let i=0;i<W;i++){const h=Math.sin((i+d*.2)*.045)*4+Math.sin((i+d*.2)*.021+2)*4;r('#b4dfc0',i,31-h,1,30);}
 for(const [X,s] of[[14,1],[70,.8],[128,1.1]]){const q=sc(X,.45,176)-26;r('#8fae8f',q-1.5,34,3,14);ell('#8fcb9b',q,30-s*3,11*s,10*s);ell('#a3d8aa',q-3*s,27-s*3,6*s,5*s);}
 r('#8ad07a',0,44,W,12);r('#9bdb88',0,44,W,2);
 const hx=HIP+34+dist(.6)-d,hp=seg(u,.59,.72);if(hp>0){form([['e','#9a6238',hx+15,GR,6*hp,4.4*hp]],'#5d3420');ell('#b98455',hx+13.5,GR-2.6*hp,3*hp,1.2);}
 r('#9a6238',0,GR,W,20);r('#865130',0,GR+9,W,8);for(const [X,Y,s] of[[12,7,2],[48,11,3],[93,6,2],[121,12,2]])ell('#b57f50',sc(X,1,150)-12,GR+Y,s,1.5);
 r('#4fb04c',0,GR-1,W,4);r('#74cc60',0,GR-1,W,1);for(let i=0;i<8;i++){const q=sc(i*20,1,160)-12;r('#4fb04c',q,GR+3,4,1);}
 // the hole
 const dp=seg(u,.585,.72)*18;if(dp>0){const hw=mix(4,8,seg(dp,0,8));for(let j=-1;j<dp;j++){const b=dp>=17?1:Math.min(1,Math.sqrt((dp-j)/5)),q=hw*b+(j>1&&(j>>1)%3===1?-.6:.3);r('#5d3420',hx-q-1,GR+j,q*2+3,1);r('#3b2018',hx-q,GR+j,q*2+1,1);}}
 // clods thrown out behind
 for(let i=0;i<13;i++){const t=(u-.592-i*.0105)*5.6;if(t>0&&t<.7){const X=HIP+30-t*(95+rnd(i)*40),Y=GR-3-t*(105+rnd(i+20)*40)+t*t*170;if(Y<GR)ell(i%3?'#865130':'#5d3420',X,Y,i%2?2.4:1.6,i%2?2:1.6);}}
 // where the ball is
 const M=mouth(p),cu=.195,c0=mouth(dogPose(cu,0)),rel=mouth(dogPose(.79,0));let bx,by,ba,free=true;const g=440,ts=5.6;
 if(u<cu){bx=c0[0]+(cu-u)*150;const t0=.11,t=(u-t0)*ts;if(t<0){by=47-.5*g*(((u-.022)*ts)**2>0?1:1)*0-55*(1-(cl((u-.022)/(t0-.022))**2));}else{const TT=(cu-t0)*ts,v=(47-c0[1])/TT+.5*g*TT;by=47-v*t+.5*g*t*t;}ba=(c0[0]-bx)*.09;}
 else if(u<.79){[bx,by]=M;ba=(p.ha-dogPose(cu,0).ha);free=false;}
 else{const hc=HIP+34+dist(.6)-dist(.8),t=seg(u,.848,.885),e=t*(1.5-.5*t);bx=mix(rel[0],hc,e);const e1=cl((u-.868)*ts,0,9);by=mix(rel[1],47,seg(u,.79,.8))+.5*g*e1*e1;ba=.1+(bx-rel[0])/5;}
 // the dog, back to front
 const {P,C,at,Hd,ha,feet}=p,far=[],near=[];feet.forEach((f,i)=>{const fore=i%2,q=i>1,s=at(fore?25+(q?3:0):-1+(q?3:0),fore?4:3),k0=bend(s[0],s[1],f[0],f[1]-1,7,fore?-1:1),k=[k0[0],Math.min(k0[1],p.dig>0&&fore?99:GR-4)],col=q?SH:O;(q?far:near).push(['l',col,s[0],s[1],k[0],k[1],fore?5:6.5],['l',col,k[0],k[1],f[0],f[1]-1,4],['e',q?SH:TAN,f[0]+1,f[1]-.6,3,1.6]);});
 const wag=Math.sin(ms*(p.dig>0||u<.15||u>.9?.034:.022))*(u<.15||u>.88?.5:.3),tl=[];{let [tx,ty]=at(-6,-3),a=Math.PI+.75+p.pitch+(u>.55&&u<.75?.2:0);for(let i=0;i<8;i++){const nx=tx+Math.cos(a)*2.1,ny=ty+Math.sin(a)*2.1;tl.push(['l',O,tx,ty,nx,ny,4-i*.27]);tx=nx;ty=ny;a+=wag*.32+.07;}}
 const ct=Math.cos(ha),st=Math.sin(ha),hd=(a,b)=>[Hd[0]+a*ct-b*st,Hd[1]+a*st+b*ct],front=u>.945,tip=hd(11,1.2),j2=ha+.25+p.jaw,jr=hd(3,3),jt=[jr[0]+Math.cos(j2)*7,jr[1]+Math.sin(j2)*7];
 form(far,ED);
 const nk=at(26,-3),body=[...tl,['l',O,...P,...C,12.5],['e',O,...at(-1,.3),7.3,6.4,p.pitch],['e',O,...at(25,.8),7.4,6.9,p.pitch],['l',O,...nk,Hd[0]-1,Hd[1]+1,8]];
 if(!free||(u>.182&&u<.82)||!front)body.push(['l',SH,...jr,...jt,2.6]);
 if(!front)body.push(['e',O,...Hd,6.2,5.6,ha]);
 form([...body,...near],ED);
 // light along the back, shade under the belly, a tan chest
 {const a=at(-3,4.8),b=at(20,5);line(SH,...a,...b,2);const e=at(-3,-5),f=at(20,-5);line(HI,...e,...f,2);ell(TAN,...at(29,3),2.4,4,-.3+p.pitch);near.forEach(q=>fillp(q));const h=at(4.5,.5),h2=at(3.5,4);line(SH,...h,...h2,1);const m=at(20,1),m2=at(20.5,4);line(SH,...m,...m2,1);}
 if(!free||(u>.186&&u<cu))ball(c,bx,by,ba);
 if(!front){form([['l',O,...hd(2,.5),...tip,4.6]],ED);form([['e',O,...Hd,6,5.4,ha],['l',O,...hd(2,.5),...tip,4.6]],O);line(HI,...hd(-2,-4),...hd(2,-3.6),2);line(TAN,...hd(5,2.3),...hd(10,2.6),1.6);ell(ED,...hd(12,-.2),1.8,1.6);
  const E=hd(3,-1.6);if(ms%2600<110)r(ED,E[0]-1,E[1],3,1);else{r(ED,E[0]-1,E[1]-1,3,3);r('#fff',E[0]-1,E[1]-1,1,1);}}
 // collar
 {const a=mix(nk[0],Hd[0],.42),b=mix(nk[1],Hd[1],.42),n=Math.atan2(Hd[1]-nk[1],Hd[0]-nk[0])+Math.PI/2;if(!front)line('#2aa7a0',a-Math.cos(n)*4,b-Math.sin(n)*4,a+Math.cos(n)*4,b+Math.sin(n)*4,2);}
 // the ear follows late
 const flap=p.w*Math.sin(p.ph*TAU*2-1.6)*.45+(p.air?mix(.5,-1.5,p.j)*-1*(p.j>.5?1.0:.5):0)+p.hop*.3+p.dg*.25;
 if(!front){const e0=hd(-2.5,-3),a=.1+flap+Math.max(0,ha)*-.2,q=[e0[0]-Math.sin(a)*4.6,e0[1]+Math.cos(a)*4.6];form([['e',EAR,...q,3.2,5.8,a],['e',EAR,...e0,2.2,2,0]],ED);line('#96502a',q[0]-1.3,q[1]-2,q[0]-1.3-Math.sin(a)*3,q[1]+2,1);}
 else{// looks at us
  const t=es(seg(u,.945,.965)),X=Hd[0]+2,Y=Hd[1]+1+(1-t)*2+Math.sin(ms*.012)*.5,q=Math.sin(ms*.012-1)*.1;
  form([['e','#2aa7a0',X-2,Y+7.5,5,3]],ED);form([['e',O,X,Y,8.5,7.6],['e',TAN,X,Y+4,5.4,4]],ED);ell(HI,X-1,Y-4.5,4,1.4);form([['e',EAR,X-9,Y+1.5,3,7,.16+q],['e',EAR,X+9,Y+1.5,3,7,-.16-q]],ED);
  form([['e','#ff7f95',X,Y+8,1.8,2.8]],ED);ell(TAN,X,Y+3.6,5,3);line(ED,X-3,Y+4.6,X,Y+5.4,1);line(ED,X+3,Y+4.6,X,Y+5.4,1);ell(ED,X,Y+1.8,2,1.3);
  for(const m of[-4,4]){const o=Math.round(X+m);if(u>.985||u<.955){r(ED,o-1,Y-1.5,3,1);}else{r(ED,o-1,Y-3,3,3);r('#fff',o-1,Y-3,1,1);}}
  }
 if(free&&u>.79){x.save();x.beginPath();x.rect(0,0,W,H);x.clip();ball(c,bx,by,ba);x.restore();}else if(free&&u<=.186)ball(c,bx,by,ba);
};
}
{
// two circus seals play catch with it, then head it through the hoop into the pool
const SG=7000,SV=h=>Math.sqrt(2*SG*h);// one gravity for the whole film; SV = speed gained over a drop of h
const S0=.088,S1=.262,S2=S1+.1265,S3=.545,S4=S3+.1265,SU=SV(21)/SG,S5=S4+SU+Math.sqrt(2*52.5/SG);// catch, throw, catch, throw, header, splash
// how far the nose gives way (down is +) around a catch and a throw
const sCatch=(u,t,v,A=5)=>{const s=u-t,q=2*A/v;return s<0?0:s<q?v*s-v*s*s/(2*q):A*(1-es(cl((s-q)/.055)));};
const sThrow=(u,t,v,A=6)=>{const s=u-t,q=2*A/v,z=6/v;return s<-q-.045?0:s<-q?A*es((s+q+.045)/.045):s<0?A*(1-((s+q)/q)**2):s<z?-(v*s-v*s*s/(2*z)):-3*(1-es(cl((s-z)/.06)));};
F.seals=(u,ms,c)=>{
 // big top: broad soft stripes meeting at the roof, one warm pool of light
 for(let j=0;j<59;j++){x.fillStyle='#43254f';x.fillRect(0,j,W,1);x.fillStyle='#4c2b59';for(let k=-5;k<5;k++){const a=57+(k*2)*(7+j*.13),b=57+(k*2+1)*(7+j*.13);x.fillRect(Math.round(a),j,Math.round(b)-Math.round(a),1);}}
 r('#2e1a3b',0,55,W,3);r('#6b3f63',0,54,W,1);r('#8a5a5e',0,58,W,10);r('#9c6a68',0,58,W,1);
 const near=(t,a,b)=>es(seg(u,t-a,t))*(1-es(seg(u,t+.012,t+.012+b)));
 const hold=(a,b)=>es(seg(u,a-.05,a))*(1-es(seg(u,b+.012,b+.07)));
 // nose of each seal in its own coordinates (the right one is the mirror image)
 const wob=es(seg(u,S0+.03,S0+.06))*(1-es(seg(u,S1-.055,S1-.025))),wp=(u-S0-.03)*58,ph=Math.sin(wp)*.42*wob;
 const nL=[31+Math.sin(wp-1)*2.6*wob,26+sCatch(u,S0,SV(27.5))+sThrow(u,S1,SV(14))+sThrow(u,S4,SV(21))],nR=[31,26+sCatch(u,S2,SV(14))+sThrow(u,S3,SV(14))];
 // the ball
 let X,Y0,A;const fly=(t0,x0,y0,v,x1,t1)=>{const s=u-t0;X=mix(x0,x1,s/(t1-t0));Y0=y0-v*s+SG*s*s/2;};
 if(u<S0){X=31;Y0=-8+SG*u*u/2;A=-.5+u/S0*.5;}
 else if(u<S1){X=nL[0]+6.5*Math.sin(ph);Y0=nL[1]-6.5*Math.cos(ph);A=ph*1.6;}
 else if(u<S2){fly(S1,31,19.5,SV(14),83,S2);A=TAU*(u-S1)/(S2-S1);}
 else if(u<S3){X=83;Y0=nR[1]-6.5;const q=(u-S2)/(S3-S2);A=TAU*(1+q*4+Math.sin(q*TAU)*-.4);}
 else if(u<S4){fly(S3,83,19.5,SV(14),31,S4);A=-TAU*(u-S3)/(S4-S3);}
 else if(u<S5){fly(S4,31,19.5,SV(21),57,S5);A=(u-S4)/(S5-S4)*TAU*1.25;}
 else{const s=u-S5;X=57+Math.sin(s*50)*1.5;Y0=51+170*s+90*(1-Math.exp(-s*40))/40*2;A=TAU*1.25+s*8;}
 // pool, cut open so you can see in
 r(K,39,52,36,16);r('#2f8fc9',41,53,32,15);r('#2479b3',41,58,32,10);r('#1c639a',41,63,32,5);
 // hoop hangs on two cords; far half first
 const sw=u>S5-.032?Math.round(Math.sin((u-S5+.032)*70)*1.8*Math.exp(-(u-S5+.032)*14)):0,hoop=f=>{for(let g=1;g>=0;g--)for(let i=0;i<=40;i++){const a=(f?0:Math.PI)+i/40*Math.PI,hx=57+Math.cos(a)*11.5,hy=37+sw+Math.sin(a)*2.8;r(g?K:f?'#ffc83d':'#b8791c',hx-(g?1.5:.5),hy-(g?1.5:.5),g?4:2,g?4:2);}if(f)r('#fff0b0',49,39+sw,5,1);};
 line('#9a7590',45,0,45,36+sw,1);line('#9a7590',69,0,69,36+sw,1);hoop(0);
 const clap=es(seg(u,S5-.02,S5+.015)),beat=(Math.cos((u-S5)*150)+1)/2;
 for(const m of[0,1]){
  const h=m?hold(S2,S3):Math.max(hold(S0,S1),near(S4,.05,.06)),N=m?nR:nL,bx=m?W-X:X,P=q=>m?W-q:q;
  let look=cl(Math.atan2(Y0-33,Math.max(3,bx-28)),-1.35,.15);if(clap)look=mix(look,-.45-.12*beat,clap);
  const th=mix(look,-1.2,h),br=Math.sin(ms*.003+m*2)*.4,Hx=28+Math.sin(ms*.0016+m)*.5,Hy=34+br-clap*(1-beat)*1.2;
  const nx=mix(Hx+Math.cos(th)*9,N[0],h),ny=mix(Hy+Math.sin(th)*9,N[1],h),dx=Math.cos(th),dy=Math.sin(th),hx=nx-dx*9,hy=ny-dy*9;
  // podium
  for(let j=0;j<13;j++){const w=14;r(K,P(19)-w-1,55+j,w*2+2,1);for(let i=-Math.floor(w);i<w;i++){const k=Math.floor((i/w+1)*3);r(k%2?'#e8dcc8':'#c23b45',P(19)+i,55+j,1,1);if(i>w*.6)r(k%2?'#bfae9f':'#8e2738',P(19)+i,55+j,1,1);}}
  // spine: hips, belly, chest, neck, head, blended into one smooth tapering body
  const cx=24+(hx-28)*.3,cy=43+(hy-34)*.35,kn=[[5,51,2],[10,49.5,4.2],[17,46.5,7.3],[cx,cy,7],[mix(cx,hx,.62)+.6,mix(cy,hy,.62),5.2],[hx,hy,4.9]],sp=[];
  for(let i=0;i<5;i++){const a=kn[Math.max(0,i-1)],b=kn[i],d=kn[i+1],e=kn[Math.min(5,i+2)];for(let q=0;q<6;q++){const t=q/6,f=n=>.5*(2*b[n]+(d[n]-a[n])*t+(2*a[n]-5*b[n]+4*d[n]-e[n])*t*t+(3*b[n]-a[n]-3*d[n]+e[n])*t**3);sp.push([f(0),f(1),f(2)]);}}sp.push(kn[5]);
  const C=m?['#8d6f63','#67504c','#b0917d','#d2b89c']:['#6580a3','#485d82','#8fabc8','#c3d3e2'];
  const tl=Math.sin(ms*.004+m)*1+clap*beat*2;
  const L=(q,a,b,d,e,w)=>['l',q,P(a),b,P(d),e,w];
  const arm=(far)=>{const s=far?1:0,q=far?C[1]:C[0],o=far?3:0,tx=mix(30+o,36,clap),ty=mix(51.4,43.5+(far?-1:1)*(1.5+(1-beat)*4.5),clap),ex=mix(25+o,29,clap),ey=mix(49,45+(far?-1:1)*(1-beat)*2,clap);return[L(q,cx+1,cy+2,ex,ey,5),L(q,ex,ey,tx,ty,3.6)];};
  form(arm(1));
  form([L(C[1],6,50,2.5,43-tl,3),L(C[0],6,50,7,43-tl,3),...sp.map(s=>['e',C[1],P(s[0]),s[1],s[2],s[2]]),['e',C[1],P(hx+dx*4),hy+dy*4,3.4,3.4,0],['e',C[1],P(hx+dx*6.6),hy+dy*6.6,2.4,2.4,0]]);
  sp.forEach(s=>s[2]>2&&ell(C[0],P(s[0])-.8,s[1]-1,s[2]-1,s[2]-1));ell(C[0],P(hx+dx*4)-.4,hy+dy*4-.5,2.9,2.9);ell(C[0],P(hx+dx*6.4)-.3,hy+dy*6.4-.4,2,2);
  // pale throat and chest, then the light along the back
  for(let i=15;i<27;i++){const s=sp[i],w=1.6+Math.sin((i-15)/11*Math.PI)*1.6;ell(C[3],P(s[0]+s[2]-w-.6),s[1]+1.3,w,w);}
  for(let i=9;i<(m?14:28);i++){const s=sp[i];ell(C[2],P(s[0])-(m?1:s[2]*.45+.6),s[1]-(m?s[2]-2:s[2]*.45+.6),1,1);}
  r(K,P(19)-17,54,34,5);r('#f0b838',P(19)-16,55,32,3);r('#ffe08a',P(19)-16,55,32,1);r('#b87a20',P(19)-16,57,32,1);
  form(arm(0));
  // face: muzzle, nose, eye, whiskers
  const F2=(a,b)=>[P(hx+dx*a-dy*b),hy+dy*a+dx*b];
  let q=F2(5.6,1);ell(C[3],q[0],q[1],2.2,2.2);q=F2(8.2,-.3);r(K,q[0]-1,q[1]-1,3,2);
  q=F2(1.3,-1.2);if(clap>.5||(ms+m*1300)%2700<110&&h<.5&&u<S4){r(K,q[0]-1,q[1],3,1);r(K,q[0]-2,q[1]+1,1,1);r(K,q[0]+2,q[1]+1,1,1);}else{r(K,q[0]-1,q[1]-1,3,3);r(WH,q[0]-1,q[1]-1,1,1);}
  q=F2(6,1.9);{const w=F2(3,1.6);line(C[1],q[0],q[1],w[0],w[1],1);}x.globalAlpha=1;
 }
 // spinning: two short arcs of air round the ball
 const sp=es(seg(u,S2+.03,S2+.06))*(1-es(seg(u,S3-.05,S3-.03)));if(sp>.3)for(const o of[0,Math.PI])for(let i=0;i<7;i++){const a=o+ms*.02+i*.13;if(Math.sin(a)<.45)r('#ffe9c0',X+Math.cos(a)*9.5,Y0+Math.sin(a)*9.5,1,1);}
 ball(c,X,Y0,A);hoop(1);
 // water: surface, rings, crown of drops, bubbles
 const s=u-S5;for(let i=0;i<32;i++){const a=s>0?Math.sin((Math.abs(i-15.5)-s*260)*.5)*2.2*Math.exp(-s*14)*Math.exp(-Math.max(0,Math.abs(i-15.5)-s*260)*.5):0;if(!(s>0&&s<.03&&Math.abs(i-16)<5))r('#bdeaff',41+i,53+a,1,1);}
 if(s>0){for(let i=0;i<8;i++){const k=(i-3.5)/3.5,vx=k*150,vy=410-Math.abs(k)*190-(i%2)*110+rnd(i)*50,X1=57+k*5+vx*s,Y1=52-vy*s+SG*s*s/2;if(Y1<53){r(i%2?'#bdeaff':'#6cc4ee',X1,Y1,2,2);}}
  const col=Math.sin(cl(s/.075)*Math.PI)*9;for(let i=-3;i<=3;i++){const hh=col*(1-Math.abs(i)/4);if(hh>1){r('#6cc4ee',57+i,53-hh,1,hh);r('#e6f8ff',57+i,53-hh,1,1);}}
  for(let i=0;i<4;i++){const t=s-.02-i*.022,by=66-t*150;if(t>0&&by>55){const bx=57+(i%2?4:-5)+Math.sin(t*60+i)*1.5;r('#bdeaff',bx,by,2,2);}}}
 // pool rim
 for(const X1 of[38,73]){r(K,X1-1,50,5,18);r('#f0b838',X1,51,3,17);r('#ffe08a',X1,51,1,17);r('#b87a20',X1+2,51,1,17);}
};
}
{
// an arcade claw: the ball lands on a heap of plush toys, the claw fetches it, nearly loses it, and drops it on the lip of the chute
const CW_G=520,CW_REST=[37,43],CW_UP=6.500,CW_DN=20.5;
const cwArc=(t,a,b,h)=>{const q=seg(t,a,b);return h*4*q*(1-q);};
// trolley position, cable length, how far the prongs are open (radians), how far the ball has slipped: all plain functions of time in seconds
const cwX=t=>92-55*es(seg(t,.2,1.35))+51*es(seg(t,3.2,4.35));
const cwLen=t=>{const j=t-3.02;return mix(CW_UP,CW_DN,es(seg(t,1.4,1.95)))-(CW_DN-CW_UP)*es(seg(t,2.35,2.98))+(j>0&&j<1?Math.sin(j*30)*1.6*Math.exp(-j*7):0);};
const cwSlip=t=>5*seg(t,2.84,3.02)**2-2.6*es(seg(t,3.2,3.45));
const CW_REL=4.55;
const cwOpen=t=>{const o=.68;return t<2?mix(.12,o,es(seg(t,1.05,1.5))):t<CW_REL-.05?mix(o,0,es(seg(t,1.98,2.2)))+cwSlip(t)*.05:mix(cwSlip(CW_REL)*.05,.9,1-(1-seg(t,CW_REL-.05,CW_REL+.16))**2);};
// the claw hangs from the trolley like a pendulum: worked out once, the same every time
const CW_SW=(()=>{const o=[],d=1/240;let a=0,v=0;for(let i=0;i<=1400;i++){const t=i*d,L=cwLen(t)+14,e=.01,ac=(cwX(t+e)-2*cwX(t)+cwX(t-e))/e/e*.5,dL=(cwLen(t+e)-cwLen(t-e))/2/e,k=t>1.4&&t<2.4?9:1.5;
 v+=(-(CW_G/L)*Math.sin(a)-ac/L*Math.cos(a)*.8-2*dL/L*v*.4-k*v)*d;a+=v*d;o.push(a);}return o;})();
const cwSw=t=>{const f=cl(t,0,5.8)*240,i=Math.floor(f);return mix(CW_SW[i],CW_SW[i+1],f-i)*(1-es(seg(t,1.7,1.98))*(1-es(seg(t,2.3,2.7))));};
// a point of the hanging claw: p across, q down from where the cable leaves the trolley
const cwAt=(t,p,q)=>{const a=cwSw(t),s=Math.sin(a),k=Math.cos(a);return[cwX(t)+p*k+q*s,11-p*s+q*k];};
const cwBallHeld=t=>cwAt(t,0,cwLen(t)+14+cwSlip(t));
const cwRelP=cwBallHeld(CW_REL),CW_LIP=[88,36.500];
const cwFall=Math.sqrt(2*Math.max(1,CW_LIP[1]-cwRelP[1])/CW_G),CW_T1=CW_REL+cwFall,CW_T2=CW_T1+.28;
function cwBall(t){
 if(t<.5){const q=t-.055;return[mix(47,40,t/.5),q<0?-8:-8+.5*CW_G*q*q*.99*(51/ (.5*CW_G*.445*.445*.99)),t*5];}
 if(t<.86)return[mix(40,37.500,seg(t,.5,.86)),43-cwArc(t,.5,.86,9),2.5+seg(t,.5,.86)*1.6];
 if(t<1.04)return[mix(37.500,37,seg(t,.86,1.04)),43-cwArc(t,.86,1.04,2),4.1+seg(t,.86,1.04)*.4];
 if(t<2.1)return[37,43,4.5];
 if(t<CW_REL){const p=cwBallHeld(t),q=es(seg(t,2.1,2.25));return[mix(37,p[0],q),mix(43,p[1],q),4.5+cwSlip(t)*.16-cwSw(t)];}
 const a0=4.5+cwSlip(CW_REL)*.16;
 if(t<CW_T1){const q=t-CW_REL;return[mix(cwRelP[0],CW_LIP[0],q/cwFall),cwRelP[1]+.5*CW_G*q*q,a0];}
 if(t<CW_T2){const q=seg(t,CW_T1,CW_T2);return[mix(CW_LIP[0],98,q),CW_LIP[1]-cwArc(t,CW_T1,CW_T2,.125*CW_G*.28*.28),a0+q*3];}
 const q=t-CW_T2;return[98,CW_LIP[1]+CW_G*.14*q+.5*CW_G*q*q,a0+3+q*8];}
// a stuffed body: outline, shade, body, sheen
const puff=(a,b,h,X,Y0,p,q,t=0)=>{ell(K,X,Y0,p+1,q+1,t);ell(b,X,Y0,p,q,t);ell(a,X-p*.08,Y0-q*.1,p*.9,q*.88,t);ell(h,X-p*.42,Y0-q*.56,p*.26,q*.15,-.35);};
const cwEye=(X,Y0,lx,ly,shut)=>{X=Math.round(X);Y0=Math.round(Y0);if(shut){r(K,X-1,Y0,4,1);return;}r(K,X-1,Y0-1,4,5);r(K,X,Y0-2,2,7);r(WH,X+(lx>.3?1:0),Y0-1+(ly>.3?2:0),lx>.3||lx<-.3?1:2,2);};
// the motor housing the prongs hang from, turned with the cable
const CW_HUB=['....kkkkk....','....kwslk....','.kkkkwslkkkk.','kwwwwwssslldk','kwssssssslldk','kwssssssslldk','kwskssssskldk','klllllllllddk','.kkkkkkkkkkk.'],CW_HC={k:K,w:'#f8fbff',s:'#b7c3da',l:'#8895b3',d:'#626e8d'};
function cwHub(X,Y0,a){const s=Math.sin(a),k=Math.cos(a),cx=Math.round(X),cy=Math.round(Y0);for(let j=-9;j<=10;j++)for(let i=-10;i<=10;i++){const p=Math.round(i*k-j*s)+6,q=Math.round(i*s+j*k)+3,g=(CW_HUB[q]||'')[p],col=CW_HC[g];if(col){x.fillStyle=col;x.fillRect(cx+i,cy+j,1,1);}}}
F.claw=(u,ms,c)=>{const t=u*5.6,[bx,by,ba]=cwBall(t);
 // inside the cabinet
 r('#3a3f7d',0,0,W,H);for(let i=0;i<4;i++)r('#40468a',6+i*28,0,14,H);
 x.fillStyle='rgba(190,200,255,.10)';for(let j=8;j<H;j++)x.fillRect(Math.round(40-j*.7),j,Math.round(34+j*1.4),1);
 const look=(X,Y0)=>{const dx=bx-X,dy=by-Y0,d=Math.hypot(dx,dy)||1;return[dx/d,dy/d];},gasp=t>2.88&&t<3.5,blink=k=>(ms+k*900)%2900<120;
 const press=t>.5?Math.exp(-(t-.5)*7)*Math.cos((t-.5)*22)*2:0,hop=t>CW_T2+.05?Math.abs(Math.sin((t-CW_T2)*11))*2.500:0,tug=t>2.3?Math.exp(-(t-2.3)*6)*Math.sin((t-2.3)*20)*1.2:0;
 // back of the heap: a sleepy bear and a rabbit
 {const X=20,Y0=49;puff('#a8744f','#84563a','#c08c64',X-8,Y0-9,3.500,3.500);puff('#a8744f','#84563a','#c08c64',X+7,Y0-9,3.500,3.500);puff('#a8744f','#84563a','#c08c64',X,Y0,12,11);r('#d9a679',X-10,Y0-10,3,3);r('#d9a679',X+6,Y0-10,3,3);const [lx]=look(X,Y0-4);cwEye(X-5,Y0-5,lx,by>Y0?1:-1,blink(2));cwEye(X+5,Y0-5,lx,by>Y0?1:-1,blink(2));}
 // the octopus it lands on
 {const X=37,Y0=63+Math.max(-1,press)-tug-hop,[lx,ly]=look(X,Y0-4);puff('#a884f0','#7d5bc9','#cdb5ff',X,Y0,16-Math.min(0,press)*.3,14-Math.max(0,press)*.4);cwEye(X-6,Y0-6,lx,ly,t>.48&&t<.8);cwEye(X+4,Y0-6,lx,ly,t>.48&&t<.8);r('#f29ad0',X-10,Y0-1,3,2);r('#f29ad0',X+8,Y0-1,3,2);if(gasp){r(K,X-1,Y0-1,3,4);r('#e8607a',X,Y0+1,1,1);}else{r(K,X-1,Y0-1,3,1);r(K,X-2,Y0-2,1,1);r(K,X+2,Y0-2,1,1);}}
 // rail and trolley
 const tx=cwX(t),X0=Math.round(tx);
 r(K,0,2,W,5);r('#8e9bb8',0,3,W,3);r('#e9f0fc',0,3,W,1);r('#5d6888',0,5,W,1);
 // chute: dark well behind, ball inside, glass in front
 r(K,85,42,W-85,H);r('#1c1e40',87,42,W-87,H);r('#272a58',87,42,3,H);x.globalAlpha=.2;for(let j=48;j<H;j++)r('#fff',104-(j-48)*.6,j,3,1);x.globalAlpha=1;
 const inWell=t>=CW_T2;if(inWell&&by<H+8)ball(c,bx,by,ba);
 // cable, claw and ball
 const D=cwLen(t),o=cwOpen(t),P=(p,q)=>cwAt(t,p,q),L=(col,a,b,w)=>['l',col,...P(...a),...P(...b),w];
 const pr=(m,s,k)=>{const S=[3.500,3.500],pts=[[0,0],[4.8,5],[5.200,10.500],[2.300,15.600]].map(([a,b])=>[(S[0]+(a*Math.cos(o)+b*Math.sin(o))*k)*m,D+S[1]+b*Math.cos(o)-a*Math.sin(o)]);return pts;};
 form([L('#c3cde2',[0,0],[0,D-3],1)]);
 // rear prong
 {const q=2.5+o*5;form([L('#6f7b99',[0,D+3],[0,D+9],2),L('#6f7b99',[0,D+9],[0,D+17-q],2)]);}
 if(t<CW_T1-.06)ball(c,bx,by,ba);
 for(const m of[-1,1]){const p=pr(m,0,1);form([L('#a9b6d0',p[0],p[1],2.600),L('#a9b6d0',p[1],p[2],2.600),L('#a9b6d0',p[2],p[3],2)]);
  const e=m<0?-.6:-.5,hi=([a,b])=>P(a+e,b);line('#f6faff',...hi(p[0]),...hi(p[1]));line(m<0?'#f6faff':'#d5dff0',...hi(p[1]),...hi(p[2]));}
 cwHub(...P(0,D),cwSw(t));if(t>=CW_T1-.06&&!inWell)ball(c,bx,by,ba);
 // trolley over the cable's top end
 box('#e8463c',X0-9,6,19,5);r('#ff8a78',X0-9,6,19,1);r('#a82a2c',X0-9,10,19,1);r(K,X0-2,11,5,1);
 for(const m of[-6,6]){r(K,X0+m-2,1,5,7);r(K,X0+m-3,2,7,5);r('#c9d3e6',X0+m-2,3,5,3);r('#c9d3e6',X0+m-1,2,3,5);r('#f8fbff',X0+m-1,2,2,1);const a=tx*.4;r(K,X0+m,4,1,1);r('#5d6888',X0+m+Math.cos(a)*1.4,4+Math.sin(a)*1.4,1,1);}
 // front of the heap: a chick and a frog
 {const X=11,Y0=62-hop,[lx,ly]=look(X,Y0-6);puff('#ffd23e','#e0a01e','#fff0a6',X,Y0,14,13);cwEye(X-3,Y0-6,lx,ly,blink(1));cwEye(X+6,Y0-6,lx,ly,blink(1));if(gasp){r(K,X,Y0-3,5,6);r(K,X-1,Y0-2,7,4);r('#ff8a1f',X,Y0-2,5,4);r('#8a2f1a',X+1,Y0-1,3,2);}else{r(K,X-1,Y0-2,7,3);r(K,X,Y0+1,5,1);r('#ff8a1f',X,Y0-2,5,2);r('#ffb45c',X,Y0-2,3,1);r('#ff8a1f',X+1,Y0,3,1);}}
 {const X=67,Y0=62-hop,j=gasp?-1:0,[lx,ly]=look(X,Y0-10);for(const m of[-1,1])puff('#4fd07a','#2e9c58','#a5f0b8',X+m*7.500,Y0-10+j,5,5);ell(K,X,Y0,16,12);ell('#2e9c58',X,Y0,15,11);ell('#4fd07a',X-1,Y0-1,13.600,9.800);ell('#c9f7c0',X,Y0+7,9,5);
  for(const m of[-1,1]){disc(WH,X+m*7.500,Y0-10+j,3);disc(K,X+m*7.500+lx*1.4,Y0-10+j+ly*1.4,1.500);}
  if(gasp){r(K,X-2,Y0-3,5,6);r(K,X-3,Y0-2,7,4);r('#e8607a',X-1,Y0,3,2);}else{r(K,X-5,Y0-2,11,1);r(K,X-6,Y0-3,1,1);r(K,X+6,Y0-3,1,1);}r('#ffa6b8',X-10,Y0-2,3,2);r('#ffa6b8',X+8,Y0-2,3,2);}
 // glass front of the chute with its padded lip
 x.globalAlpha=.09;r('#bcd0ff',87,47,W-87,H);x.globalAlpha=1;r(K,85,43,2,H);
 const win=t>CW_T2-.02,fl=Math.floor(ms/110)%2;box('#e8463c',85,43,W-84,4);r('#ff8a78',85,43,W,1);r('#a82a2c',85,46,W,1);for(let i=0;i<4;i++)r(win&&(i+fl)%2?WH:Y,89+i*7,44,2,2);};
}
{
// turntable from straight above. Times below are in seconds of the 5.6 s film; angles in radians, clockwise on screen
const TX=40,TY=34,PV=[96,17],OM=4.05,LAND=.52,RIM=4.72;
// how the ball is carried: standing still when it lands, dragged up to the speed of the disc, then faster as it winds round the hole
const turn=t=>{const q=Math.max(0,t-LAND),a=.34;return -2.25+(q<a?OM*q*q/(2*a):OM*(q-a/2))+Math.pow(Math.max(0,t-4),2)*1.5;};
const RAD=[[0,24],[LAND,24],[1.5,23],[2.9,18.5],[3.7,13.5],[4.3,9.5],[RIM,6.5],[4.98,0],[9,0]];
const radius=t=>{let i=0;while(i<RAD.length-2&&t>RAD[i+1][0])i++;const p=k=>RAD[cl(k,0,RAD.length-1)],a=p(i),b=p(i+1),m=k=>{const l=p(k-1),n=p(k+1);return k<2||k>=RAD.length-2?0:(n[1]-l[1])/(n[0]-l[0]);},h=b[0]-a[0],s=seg(t,a[0],b[0]),s2=s*s,s3=s2*s;return (2*s3-3*s2+1)*a[1]+(s3-2*s2+s)*h*m(i)+(3*s2-2*s3)*b[1]+(s3-s2)*h*(i+1===7?-20:m(i+1));};
const hop=(t,a,d,h)=>{const s=(t-a)/d;return s<0||s>1?0:4*h*s*(1-s);};
// every pixel of a set of fat strokes, once each, so shadows stay even
function shade(st,ox,oy,al){const S=new Set();st.forEach(q=>{const n=Math.ceil(Math.hypot(q[2]-q[0],q[3]-q[1])*2)+1,w=q[4]/2,m=Math.ceil(w);for(let i=0;i<=n;i++){const X=mix(q[0],q[2],i/n)+ox,Y0=mix(q[1],q[3],i/n)+oy;for(let j=-m;j<=m;j++)for(let k=-m;k<=m;k++)if(j*j+k*k<=w*w+.3)S.add(Math.round(X+k)+Math.round(Y0+j)*400);}});x.globalAlpha=al;x.fillStyle='#0a0910';S.forEach(p=>x.fillRect(((p%400)+400)%400,Math.floor(p/400),1,1));x.globalAlpha=1;}
F.record=(u,ms,c)=>{const t=u*5.6,spin=t*OM;
 // plinth: walnut with a bevelled edge
 r('#4a2a1c',0,0,W,H);r('#a8683f',1,1,W-2,H-2);r('#8d5432',2,2,W-3,H-3);r('#6d3e26',2,H-3,W-3,2);r('#6d3e26',W-3,2,2,H-3);
 for(const [a,b,w] of [[74,9,14],[70,57,30],[76,29,10],[82,46,24]])r('#965b37',a,b,w,1);
 // platter and record, one pixel at a time: rim, strobe dots, grooves, sheen, label, hole
 disc('#5d3420',TX+2.4,TY+1,31.6);
 const wave=t>5.08?(t-5.08)*64+4:-9,glow=t>5.08?1-(t-5.08)/.44:0,warm=v=>v>.8?'#fff2b0':v>.6?'#ffd873':v>.4?'#f5a94a':v>.2?'#b8683a':'#5a3530',wob=Math.sin(spin)*.09;
 for(let j=-32;j<=32;j++)for(let i=-32;i<=32;i++){const d=Math.hypot(i,j);if(d>32.3)continue;const a=Math.atan2(j,i);let q;
  if(d>31.3)q=K;else if(d>28.6){const n=(((a-spin)/TAU*20)%1+1)%1;q=d>30.4?(i+j<0?'#eef2fb':'#9aa3bd'):n<.45?'#636b88':(i+j<0?'#c9d0e2':'#aab2c9');}
  else if(d>27.6)q=K;
  else if(d>13.6){const g=Math.floor(d),gap=g===22||g===17,s=Math.cos(2*(a+.86+wob+(g%2)*.05)),f=Math.cos(a-spin);let v=s>.93?3:s>.76?2:s>.5?1:0;if(gap)v=Math.max(0,v-1);else if(g%2&&v)v-=.5;if(f>.965&&v<.5&&!gap)v=.5;
   q=gap?['#1a1923','#2b2a39','#3d3c50'][Math.floor(v)]:v>=3?'#85849f':v>=2.5?'#737290':v>=2?'#5c5b75':v>=1.5?'#4c4b62':v>=1?'#3b3a4d':v>=.5?'#323142':'#292835';}
  else if(d>12.9)q='#14131a';
  else if(d>6.6){const b=((a-spin)%TAU+TAU)%TAU;q=d>11.6?'#1d9c94':b<Math.PI?'#2cc4b6':'#fff0cf';if(d<=11.6&&d>10.4&&b>=Math.PI)q='#ecd3a2';if(d<=11.6&&d>10.4&&b<Math.PI)q='#23aea3';const sx=Math.cos(spin-Math.PI/2)*9,sy=Math.sin(spin-Math.PI/2)*9;if(Math.hypot(i-sx,j-sy)<1.6)q='#ff7a4d';}
  else if(d>5.7)q=i+j<0?'#0f5f5c':'#bff3ea';else if(glow>0)q=warm(glow+(i+j<-3.5?-.2:0));else q=i+j<-3.5?'#07060c':'#15131f';
  if(d>6.6&&d<27.6&&wave>0){const e=Math.abs(d-wave),e2=Math.abs(d-wave+9);if(e<1.5||e2<1){x.fillStyle=q;x.fillRect(TX+i,TY+j,1,1);x.globalAlpha=e<1.5?.95:.45;q=warm(1.35-wave/32);}}
  x.fillStyle=q;x.fillRect(TX+i,TY+j,1,1);x.globalAlpha=1;}
 // start button and speed slider
 r('#6d3e26',87,47,4,16);box('#2b2a35',88,46,3,16);box('#dfe4f0',86,mix(51,54,.5),7,3);r('#fff',86,mix(51,54,.5),7,1);
 ell('#6d3e26',103.5,57.5,5.4,5.4);ell(K,102,56,5.4,5.4);ell('#aab2c9',102,56,4.4,4.4);ell('#dfe4f0',101.6,55.6,3,3);r('#fff',100,54,2,1);
 // tonearm: lifts and swings a touch on its pivot
 const up=es(seg(t,2.45,2.78))*(1-es(seg(t,3.2,3.5))),jolt=Math.exp(-Math.max(0,t-1.5)*6)*(t>1.5&&t<2.4?Math.sin((t-1.5)*30)*.5:0),track=-.05*u,th=-up*.1+track,C0=Math.cos(th),S0=Math.sin(th),lift=up*5+Math.abs(jolt)+Math.sin(spin)*.12;
 const P=(a,b)=>[PV[0]+a*C0-b*S0,PV[1]+a*S0+b*C0],B3=s=>{const p=[[0,0],[-7,29],[-22,8],[-34,22]],m=1-s,f=k=>m*m*m*p[0][k]+3*m*m*s*p[1][k]+3*m*s*s*p[2][k]+s*s*s*p[3][k];return P(f(0),f(1));};
 const st=[],N=14;for(let i=0;i<N;i++){const a=B3(i/N),b=B3((i+1)/N);st.push([...a,...b,2]);}
 const h0=P(-34,22),h1=P(-40,29),w0=P(1,-4),w1=P(2.5,-10);
 const under=()=>{const o=1.6+lift*.9;shade([...st.map(q=>[...q.slice(0,4),3]),[...h0,...h1,6]],o,o,.42);};
 const arm=()=>{const L=q=>[q[0],q[1]-lift*.55,q[2],q[3]-lift*.55,q[4]],n=q=>['l',q[5]||'#d5dbea',...L(q)],rx=(h1[1]-h0[1])/9.2,ry=-(h1[0]-h0[0])/9.2;
  form(st.map(n));
  st.forEach((q,i)=>{if(i>1){const l=L(q);line('#8b94b0',l[0]+.6,l[1]+.7,l[2]+.6,l[3]+.7);line('#fff',l[0]-.4,l[1]-.4,l[2]-.4,l[3]-.4);}});
  // headshell: a flat plate with a collar where it plugs in and a coloured cartridge at the tip
   const l=L([...h0,...h1]),ux=-ry,uy=rx,hit=(i,j)=>{const dx=i-l[0],dy=j-l[1];return[dx*ux+dy*uy,dx*rx+dy*ry];},pl=(g,fn)=>{for(let j=-9;j<=15;j++)for(let i=-14;i<=9;i++){const X=Math.round(l[0])+i,Y1=Math.round(l[1])+j,[a,b]=hit(X,Y1),w=a<1?1.7:3.1;if((a>-1.4-g&&a<10+g&&Math.abs(b)<w+g))r(fn(a,b),X,Y1,1,1);}};
   pl(1,()=>K);pl(0,(a,b)=>a<1?'#8b94b0':a>6?(b>.9?'#ff9a7e':b<-1.4?'#b53a2c':'#e8553f'):b>.9?'#ffffff':b<-1.4?'#98a1bc':'#d5dbea');};
 const base=()=>{ell('#5d3420',PV[0]+2,PV[1]+2,9.4,9.4);ell(K,...PV,9.4,9.4);ell('#7f88a4',...PV,8.4,8.4);ell('#aab2c9',PV[0]-.6,PV[1]-.6,7,7);ell('#949cb8',...PV,5.4,5.4);};
 const cap=()=>{form([['l','#aab2c9',PV[0],PV[1],...w0,3],['l','#4a4d63',...w0,...w1,7]]);line('#8086a3',w0[0]-2,w0[1]-1,w1[0]-2,w1[1]);line('#2f3144',w0[0]+3,w0[1],w1[0]+3,w1[1]);odisc('#dfe4f0',PV[0],PV[1],3.4);r('#fff',PV[0]-2,PV[1]-2,2,2);r('#8b94b0',PV[0]+1,PV[1]+2,2,1);};
 // the ball: height above the disc z shows as size, a shift, and the distance to its shadow
 const a=turn(t),q=radius(t),J=1.19,z=t<LAND?16*(1-(t/LAND)**2):hop(t,LAND,.26,2.5)+hop(t,J,.46,9)+hop(t,J+.46,.2,2),sink=seg(t,RIM+.06,5.12);
 let X=TX+Math.cos(a)*q,Y0=TY+Math.sin(a)*q;if(t<LAND)Y0=mix(-12,Y0+16*.45,t/LAND);
 const bz=5*(1-sink*sink*.85)+z*.13,rot=a+seg(t,J,J+.46)*TAU,put=()=>{if(t>5.08)return;x.save();if(sink>.45){x.beginPath();for(let j=-6;j<=6;j++){const w=Math.floor(Math.sqrt(Math.max(0,33-j*j)));x.rect(TX-w,TY+j,w*2+1,1);}x.clip();}ball(c,X,Y0-z*.45,rot,Math.max(1,Math.round(bz)));x.restore();};
 const sh=()=>{if(sink<=0)shade([[X,t<LAND?TY+Math.sin(a)*q:Y0,X,t<LAND?TY+Math.sin(a)*q:Y0,11-z*.12]],1.6+z*.55,1.6+z*.55,.42*cl(1.15-z/14));};
 base();
 if(z>2){under();arm();cap();sh();put();}else{sh();put();under();if(up>.2)put();arm();cap();}
};
}
{
// a penguin kicks the ball off a snowy hill; it rolls into a giant snowball, scoops up two friends, bursts on a rock and drops into the fishing hole
const I=(X,a,w)=>{const t=cl((X-a)/w);return w*(t*t*t-t*t*t*t/2)+Math.max(0,X-a-w);},gnd=X=>.36*(I(X,22,40)-I(X,238,36)),slo=X=>(gnd(X+1)-gnd(X-1))/2,
 KU=.2,BU=.64,X0=30,XB=276,DUR=(BU-KU)*5.6,V0=34,AC=2*(XB-X0-V0*DUR)/DUR/DUR,VB=V0+AC*DUR,HX=XB+92,LU=.86,G0=300,
 PA=100,PB=156,PC=202,
 rollX=u=>{const t=cl(u-KU,0,BU-KU)*5.6;return X0+V0*t+.5*AC*t*t;},rad=X=>5+12*Math.pow(cl((X-X0-4)/(XB-X0-30)),.85),
 // the snowball: centre, radius, how far it has turned
 snowball=u=>{const X=rollX(u),q=rad(X),s=slo(X),n=Math.hypot(1,s);return[X+q*s/n,gnd(X)-q/n,q];},
 turn=u=>{const X=rollX(u);let a=0;const n=60;for(let i=0;i<n;i++)a+=(X-X0)/n/rad(X0+(X-X0)*(i+.5)/n);return a;},
 when=PX=>{let u=KU;while(u<BU){const s=snowball(u);if(s[0]+s[2]>PX-4)break;u+=.001;}return u;},UB=when(PB),UC=when(PC),UA=when(PA)-.075;
// a penguin, feet at X,Y, turned by a about its middle. o: s side it faces, flap 0..1, look -1..1, step, wide, dizzy, kick, scarf
function peng(X,Y,a,o={}){
 const s=o.s||1,k=Math.cos(a),n=Math.sin(a),P=(i,j)=>{const q=i*s,v=j+11;return[X+q*k-v*n,Y-11+q*n+v*k];},E=(c,i,j,rx,ry,t=0)=>['e',c,...P(i,j),rx,ry,a+t*s],L=(c,i,j,g,h,w)=>['l',c,...P(i,j),...P(g,h),w];
 const D='#2c3557',D2='#46527f',BL='#f6f8ff',BE='#cfd9f0',OG='#ff9d2e',lk=(o.look||0)*1.5,f=o.flap||0,st=o.step||0,kk=o.kick||0,hy=o.hy||0;
 const feet=[E('#e07f1a',-2.5+(o.sit?6:0),-1-Math.max(0,st)*2.5-(o.sit?1.5:0),3,1.7),E(OG,3+kk*6+(o.sit?5:0),-1-Math.max(0,-st)*2.5-kk*3-(o.sit?0:0),3.2,1.8,-kk*.6)];
 form([...feet,L(D,-5.5,-15,-7.5-f*4,-8-f*9,3.4),L(D,4.5,-15,6.5+f*4.5,-8-f*9,3.2),E(D,0,-10,7,9),E(D,.8,-20.5+hy,5.8,5.3)]);
 form([E(BL,1.8,-9,4.6,7)],D);form([E(BL,2.6+lk*.4,-19.6+hy,3.8,3.2)],D);
 const S=(c,z)=>{x.fillStyle=c;dot(z[0],z[1],z[2],z[3],z[4]||0);};{const z=P(3.2,-4.5);S(BE,[z[0],z[1],2.6,2,a]);const h=P(-2.6,-23+hy);S(D2,[h[0],h[1],2,1.2,a-.5*s]);const b=P(-4.6,-12);S(D2,[b[0],b[1],1,3.4,a]);}
 const bk=[P(5+lk,-19+hy),P(8.5+lk,-18.2+hy-(o.look||0)*1)];if(o.sit){const m=P(3,-18+hy);S(OG,[m[0],m[1],2,1.3,a]);}else{line('#c96a12',bk[0][0],bk[0][1]+1,bk[1][0],bk[1][1]+1,1);line(OG,...bk[0],...bk[1],2);}
 for(const m of o.sit?[.6,5.2]:[1.6,5]){const e=P(m+lk*.5,-21+hy-(o.look<0?1:0));if(o.dizzy){r(K,e[0]-1,e[1]-1,1,1);r(K,e[0]+1,e[1]-1,1,1);r(K,e[0],e[1],1,1);r(K,e[0]-1,e[1]+1,1,1);r(K,e[0]+1,e[1]+1,1,1);}else if(o.wide){r('#fff',e[0]-1,e[1]-1,3,3);r(K,e[0],e[1],1,2);}else r(K,e[0]-.5,e[1]-.5,2,2);}
 if(o.scarf){const A=P(-4,-15.2+hy*.5),B1=P(5,-15.2+hy*.5),t=P(-8-f*2,-13+Math.sin(X+f*4));form([['l',o.scarf,...A,...t,2],['l',o.scarf,...A,...B1,2.4]]);}
}
const chunk=(X,Y,q)=>{form([['e','#c4d6f1',X,Y,q,q*.9]],'#5f78ab');ell('#f7fbff',X-q*.2,Y-q*.2,q*.7,q*.6);};
F.snow=(u,ms,c)=>{
 const T=5.6,g=330;
 // the ball: falls in, gets kicked, rolls inside the snowball, pops out, one bounce, down the hole
 let bx=X0,by=gnd(X0)-6,ba=0;const [sx,sy,sr]=snowball(u),rolling=u>=KU&&u<BU,a=turn(Math.min(u,BU)),hB=snowball(BU);
 const l1=.085,l2=.135,b1=(HX-30-hB[0]),U1=.79;// first landing on the ice
 if(u<l1)by=mix(-20,gnd(X0)-6,(u/l1)**2);else if(u<l2){const t=(u-l1)*T,D=(l2-l1)*T;by=gnd(X0)-6-.5*g*t*(D-t)*1.4;}
 else if(rolling){const o=Math.max(0,sr-6)*.3;bx=sx+Math.cos(a-.6)*o;by=sy+Math.sin(a-.6)*o-(sr<6?1-(sr-5):0);ba=a;}
 else if(u>=BU){const D=(U1-BU)*T,ye=gnd(HX-20)-6;if(u<U1){const t=(u-BU)*T,v=(ye-hB[1]-.5*g*D*D)/D;bx=mix(hB[0],HX-20,t/D);by=hB[1]+v*t+.5*g*t*t;}else{const D2=(LU-U1)*T,t=(u-U1)*T,yh=ye+7;const v=(7-.5*g*D2*D2)/D2;bx=Math.min(HX,mix(HX-20,HX,t/D2));by=t<D2?ye+v*t+.5*g*t*t:yh+Math.min(1,1)*((v+g*D2)*(1-Math.exp(-(t-D2)*3))/3+26*(t-D2));}ba=a+(bx-hB[0])*.12;}
 // the camera rides along, then coasts to a stop at the hole
 const ce=seg(u,BU,BU+.2),end=HX-60,cam=u<BU?rollX(u)-42:mix(XB-42,end,1-(1-ce)**3),cy=gnd(cam+46)-mix(50,42,es(seg(u,.56,.84))),px=X=>X-cam,py=Y=>Y-cy;
 // night: a big moon, far mountains, a row of snowy pines, all pale and quiet
 sky('#33457f','#40558f','#5069a2','#647fb5','#7a95c6');ell('#6f88bd',73,14,13,13);ell('#fbf3d3',73,14,8.5,8.5);ell('#ece0b4',75,16,2.2,1.8);ell('#ece0b4',70,11,1.4,1.2);
 for(const [X,Y] of[[14,8],[37,14],[58,5],[95,17],[106,30]])r('#b9c8ea',X,Y,1,1);
 for(let i=0;i<W;i++){const m=v=>{const q=((v%62)+62)%62;return Math.abs(q-31);},h=m(i+cam*.1),h2=m((i+cam*.1)*1.3+22);r('#8ea6d2',i,30+h*.7,1,50);if(h<10)r('#b5c6e6',i,30+h*.7,1,Math.max(1,(10-h)*.7-((i>>1)%3)));r('#839cca',i,38+h2*.45,1,50);}
 for(let i=0;i<7;i++){const q=((i*27+(i%3)*6-cam*.45)%189+189)%189-20,b=57+(i%2)*4;for(let v=0;v<3;v++){const w=4.5+v*2.6,Y=b-27+v*8;for(let j=0;j<9;j++){const z=w*(j+1)/9;r('#5f7bb0',q-z,Y+j,z*2+1,1);if(j<5)r('#a9bee3',q-z,Y+j,z*1.2+1,1);}}}
 // things half sunk in the snow come first, the hill goes over them
 const inAir=(from,to,X1,Y1,pk,X2,Y2)=>{const t=seg(u,from,to);return[mix(X1,X2,t),mix(Y1,Y2,t)-pk*4*t*(1-t),t];};
 const stuck=(U,at,o,out,PX)=>{if(u<U||u>=BU)return;const e=es(seg(u,U,U+.03)),q=at+a-turn(U),R0=sr+out,up=o.head?q+Math.PI/2:q-Math.PI/2,mx=sx+Math.cos(q)*(R0-11),my=sy+Math.sin(q)*(R0-11),wa=o.head?Math.PI/2:-Math.PI/2;let ra=up;const st=o.head?at+Math.PI/2:at-Math.PI/2;ra=mix(up-st,up,e);
  peng(px(mix(PX+(sx-snowball(U)[0]),mx,e)),py(mix(gnd(PX)-11,my,e))+11,ra,{...o,flap:o.head?.6+.4*Math.sin(ms*.03):0,step:Math.sin(ms*.03)});};
 stuck(UB,-.15,{scarf:'#3fb98a',wide:1},9,PB);stuck(UC,-.5,{scarf:'#c77be0',wide:1,head:1},13,PC);
 if(rolling&&sr>7.2){const X=px(sx),Y=py(sy);form([['e','#a9c1e6',X,Y,sr,sr]]);ell('#d3e2f7',X-sr*.06,Y-sr*.06,sr*.93,sr*.93);ell('#f4f9ff',X-sr*.16,Y-sr*.18,sr*.74,sr*.72);
  // packed layers that turn with it
  for(const [f,b0,le] of[[.78,.4,.9],[.74,2.6,.8],[.8,4.5,1]])for(let i=0;i<=16;i++){const q=a+b0+le*i/16;r('#b7cdec',X+Math.cos(q)*sr*f,Y+Math.sin(q)*sr*f,sr>11?2:1,1);}
  const hx=px(bx),hy=py(by);ell('#a9c1e6',hx,hy,Math.min(8,sr*.8),Math.min(8,sr*.8));}
 if(u<BU)ball(c,px(bx),py(by),ba);
 // the rock
 {const X=px(XB+20),Y=py(gnd(XB+20));if(X<W+20)form([['e','#66708f',X,Y,9,13],['e','#66708f',X+4,Y,7,8],['e','#f4f9ff',X-.5,Y-11,5.4,3]]),ell('#8d99ba',X-3.5,Y-4,3,5),ell('#66708f',X-1,Y-8,1.4,1.6),ell('#c9daf3',X+1.5,Y-10,3,1.4);}
 // hill, then the frozen lake cut open
 for(let i=0;i<W;i++){const X=i+cam,Y=py(gnd(X)),ice=X>G0+Math.min(12,0);if(X<G0){r('#5f78ab',i,Y-1,1,1);r('#ffffff',i,Y,1,3);r('#c9daf3',i,Y+3,1,70);r('#e3edfb',i,Y+3,1,Math.round(13*Math.sqrt(cl((G0-X)/34))));}
  else{const w=G0+14-X,o=Math.abs(X-HX)<9.5;r('#23658f',i,Y+2,1,60);r('#1b4f78',i,Y+15,1,60);if(!o){r('#5f8fc0',i,Y-1,1,1);r('#f2fbff',i,Y,1,2);r('#bfe6f7',i,Y+2,1,3);r('#8cc6e6',i,Y+5,1,2);}else r('#4d9cc4',i,Y+3,1,1);if(w>0)r('#c9daf3',i,Y+2,1,w*2.2);}}
 const hy0=py(gnd(HX));for(const m of[-1,1]){r('#8cc6e6',px(HX)+m*10-(m>0?0:1),hy0-1,2,7);form([['e','#f2fbff',px(HX)+m*12,hy0-1,3,1.8]],'#5f8fc0');}
 // spray behind the snowball
 if(rolling&&sr>8)for(let i=0;i<6;i++){const t=((u*T*3.2+i/6)%1),X=px(sx-sr*.5-t*16-i%2*3),Y=py(gnd(cam+X))-1-Math.sin(t*Math.PI)*(5+i%3*3);ell('#ffffff',X,Y,1.6*(1-t)+.5,1.6*(1-t)+.5);}
 // the kicker
 {const wu=es(seg(u,.15,.185)),kk=u<.187?-.55*wu:mix(-.55,1,seg(u,.187,.2))*(1-es(seg(u,.225,.27))),KX=X0-17-wu*1.5+(kk>0?kk*1.5:0),hop=u>.25?Math.abs(Math.sin(u*70)):0;const look=u<.05?-.8:u<.14?-.2:0;if(px(KX)>-14)peng(px(KX),py(gnd(KX)-hop*4),-.12*wu*(1-seg(u,.187,.2))+(kk>0?-.12*kk:0),{kick:kk,look,scarf:'#ffcf3a',flap:Math.max(kk>0?kk:0,hop,u<.12?.25+.25*Math.sin(ms*.02):0),hy:u<.05?-.5:0});}
 // one waits for the ride, one for the other
 if(u<UB)peng(px(PB),py(gnd(PB)),.05,{s:-1,scarf:'#3fb98a',wide:u>UB-.08,flap:es(seg(u,UB-.07,UB))});
 if(u<UC)peng(px(PC),py(gnd(PC)),.05,{s:-1,scarf:'#c77be0',wide:u>UC-.08,flap:es(seg(u,UC-.07,UC))});
 // this one dives clear, toward us, and lands on its belly
 {const t=seg(u,UA,UA+.085),e=t,X=PA+e*16,Y=gnd(PA)+mix(0,gnd(PA+16)-gnd(PA)+19,e)-13*4*e*(1-e)*1.1,cr=Math.sin(seg(u,UA-.03,UA)*Math.PI)*1.5;if(px(X)>-22&&px(X)<W+16)peng(px(X)+(t>=1?es(seg(u,UA+.085,UA+.14))*10:0),py(Y+cr+(t>=1?es(seg(u,UA+.085,UA+.14))*3.6:0)),es(e)*1.75,{s:u<UA-.02?-1:1,scarf:'#ff7a5c',flap:t>0&&t<1?1:t>=1?.3:0,wide:t>0&&t<1});}
 // it bursts
 if(u>=BU){const t=(u-BU)*T,z=hB;if(t<.12){x.globalAlpha=1-t/.12;ell('#ffffff',px(z[0]),py(z[1]),18+t*50,17+t*40);x.globalAlpha=1;}
  for(let i=0;i<14;i++){const q=i/14*TAU,vx=Math.cos(q)*75+48,vy=Math.sin(q)*80-85,X=z[0]+Math.cos(q)*10+vx*t,Y=z[1]+Math.sin(q)*10+vy*t+.5*g*t*t,R1=(2+i%3*1.3)*(1-seg(t,.35,.75));if(R1>1.2&&Y<gnd(X)+2)chunk(px(X),py(Y),R1);}
  const land=(end0,X1,X2,pk,o,ex)=>{const [X,Y,t]=inAir(BU,end0,z[0]+ex,z[1]+8,pk,X2,gnd(X2)),b=seg(u,end0,end0+.05),bo=Math.sin(b*Math.PI)*3,sw=t>=1?Math.sin(ms*.006+X2)*.13:0;peng(px(X),py(Y)-bo,(t-1)*o.spin+sw,{...o,sit:1,dizzy:t>=1,wide:t<1,flap:t<1?1:0});
   if(t>=1)for(let i=0;i<3;i++){const q=ms*.006+i*TAU/3;const sX=px(X)+1+Math.sin(sw)*20+Math.cos(q)*9,sY=py(Y)-28+Math.sin(q)*2.5;const A=Math.round(sX),B2=Math.round(sY);r('#2a3866',A-2,B2-1,5,3);r('#2a3866',A-1,B2-2,3,5);r('#ffd84a',A-1,B2,3,1);r('#ffd84a',A,B2-1,1,3);}};
  land(.755,0,HX-47,3,{scarf:'#3fb98a',spin:TAU,s:1},-15);land(.81,0,HX+31,20,{scarf:'#c77be0',spin:TAU*1.0,s:-1},12);
  if(u>=LU){const q=(u-LU)*T;for(let i=0;i<7;i++){const v=(i-3)*13,Y=-(70-Math.abs(i-3)*12)*q+.5*g*q*q;if(Y<2)ell(i%2?'#e8f9ff':'#9fdcf2',px(HX)+(i-3)*2+v*q,hy0+Y,1.5,1.5);}
   x.save();x.beginPath();x.rect(0,hy0-9,W,H);x.clip();ball(c,px(bx),py(by),ba);x.restore();for(let i=0;i<4;i++){const Y=py(by)-9-i*4-Math.sin(ms*.01+i);if(Y>hy0+4&&Y<H)ell('#8fd0ea',px(HX)+Math.sin(i*2+ms*.008)*3,Y,1.3,1.3);}}
  else ball(c,px(bx),py(by),ba);}
};
}
{
// a fat frog mistakes it for supper, gulps it down, regrets it and burps it into the pond
const FG=7000,FV=h=>Math.sqrt(2*FG*h),Q0=Math.sqrt(2*47/FG),Q1=Q0+.125,Q2=Q1+Math.sqrt(2*15/FG),TG=Q2+.02,TI=TG+.055,GU=.52,BU=.675,BS=BU+Math.sqrt(2*19/FG)+Math.sqrt(2*41/FG);
F.frog=(u,ms,c)=>{
 // dusk: soft sky, far trees, still water, then the depth in front
 r('#4b3f78',0,0,W,8);r('#5d4983',0,8,W,8);r('#75558a',0,16,W,7);r('#93658c',0,23,W,6);
 ell('#d99a8f',22,25,8,8);for(let i=0;i<W;i++){const h=4+Math.sin(i*.09)*2+Math.sin(i*.23+1)*1.4;r('#3d3865',i,30-h,1,h+1);}
 r('#4a5a8e',0,30,W,8);r('#41568c',0,36,W,8);r('#385086',0,43,W,8);
 r('#7f6f9c',14,32,17,1);r('#7f6f9c',17,35,11,1);r('#6a6797',19,38,7,1);
 r('#23497f',0,50,W,6);r('#1c3e70',0,56,W,6);r('#163460',0,62,W,6);
 r('#8fa6d8',0,50,W,1);
 const fx=82,bob=Math.sin(ms*.002)*.4;
 // the weight of things landing on pads
 const dip=(t,k)=>u<t?0:Math.sin((u-t)*75)*k*Math.exp(-(u-t)*22);
 // ball
 let X=-20,Y0=-20,A=0,show=true;const mx=fx-1,my=28;
 if(u<Q0){X=9;Y0=-8+FG*u*u/2;A=-.6+u/Q0*.6;}
 else if(u<Q1){const s=u-Q0,T=Q1-Q0;X=mix(9,30,s/T);Y0=39-FG*T/2*s+FG*s*s/2;A=s/T*TAU*.75;}
 else if(u<TG){const s=u-Q1,v=FV(15);X=30+s*110;Y0=39-v*s+FG*s*s/2;A=TAU*.75+s*22;}
 else if(u<TI){const s=u-TG,t=(s/(TI-TG))**1.6,x0=30+(TG-Q1)*110,s0=TG-Q1,y0=39-FV(15)*s0+FG*s0*s0/2;X=mix(x0,mx,t);Y0=mix(y0,my,t);A=TAU*.75+s0*22+t*2;}
 else if(u<BU)show=false;
 else if(u<BS){const s=u-BU;X=mix(mx,47,s/(BS-BU));Y0=my-FV(19)*s+FG*s*s/2;A=-s/(BS-BU)*TAU;}
 else{const s=u-BS;X=47+Math.sin(s*45)*1.6;Y0=50+150*s+7*(1-Math.exp(-s*45));A=-TAU-s*8;}
 // lily pads: stems go down into the deep
 const pad=(X1,Y1,w,h)=>{for(let j=0;j<20;j++)r(j<6?'#2c6f5e':'#245a58',X1+Math.sin(j*.18+X1)*2,Y1+2+j,2,1);ell(K,X1,Y1+1,w+1,h+1);ell('#1f7a4c',X1,Y1+1,w,h);ell('#3fae62',X1,Y1,w,h);ell('#5cc777',X1-w*.18,Y1-h*.25,w*.62,h*.5);
  for(let k=0;k<4;k++){const a=k*TAU/4+.5;line('#3fae62',X1,Y1,X1+Math.cos(a)*w*.8,Y1+Math.sin(a)*h*.75,1);}};
 const d1=dip(Q0,2.6),d2=dip(Q1,2.6),d3=dip(BU,1.5)+dip(GU+.02,1.2);
 pad(9,47+d1,9,2.6);pad(30,47+d2,9,2.6);pad(fx,49.5+d3,29,3.4);
 for(const [t,X1] of [[Q0,9],[Q1,30]]){const s=u-t;if(s>0&&s<.13){const w=10+s*70;x.globalAlpha=1-s/.13;for(const m of[-1,1])r('#b9c8ec',X1+m*w-2,50,4,1);x.globalAlpha=1;}}
 // frog: every beat is one number
 const lean=es(seg(u,Q1,TG-.02))*(1-es(seg(u,TI,TI+.03))),full=es(seg(u,TI-.004,TI+.012))*(1-es(seg(u,GU-.03,GU))),gulp=Math.sin(seg(u,GU-.02,GU+.05)*Math.PI);
 const swell=es(seg(u,GU+.035,GU+.1))*(1-es(seg(u,BU-.005,BU+.03))),heave=es(seg(u,BU-.04,BU-.012))*(1-es(seg(u,BU-.012,BU+.004))),burp=es(seg(u,BU-.012,BU))*(1-es(seg(u,BU+.05,BU+.085))),jig=swell*Math.sin(ms*.03)*.6;
 const tongue=u>TG-.03&&u<TI,open=Math.max(burp,es(seg(u,TG-.045,TG-.025))*(1-es(seg(u,TI-.002,TI+.008))));
 const br=Math.sin(ms*.0032)*.5,bw=22+br+swell*6+jig-heave*1.5,bh=14.5+swell*3+heave*1.5,by=48+d3-bh+1.5,hy=25+d3-br*.6-swell*2.5+gulp*2+lean*1.5-heave*1+burp*1.5,hx=fx-lean*1.5+Math.sin(seg(u,TI+.02,GU-.02)*TAU*1.5)*full*1.2;
 const O='#6f9f3c',O2='#4c7a34',O3='#93c052',CR='#ecdf9f',CR2='#cdb878',cheek=mix(-1,1,es(seg(u,TI+.05,TI+.09)))*(1-2*es(seg(u,TI+.12,TI+.15)));
 const lump=[hx+cheek*15,hy+3.5];
 const foot=m=>[['l',O2,fx+m*22,46.5+d3,fx+m*27,48.5+d3,3],['l',O2,fx+m*21,47+d3,fx+m*22.5,50+d3,3]];
 form([...foot(-1),...foot(1),['e',O2,fx-bw+4+swell*2,41+d3,7,7.5,0],['e',O2,fx+bw-4-swell*2,41+d3,7,7.5,0],['e',O2,fx,by,bw,bh,0],['e',O2,hx,hy,17.5+burp*1,9.5+burp*1.5,0],['e',O2,hx-10,hy-9,5.6,5.6],['e',O2,hx+10,hy-9,5.6,5.6],...(full>.05?[['e',O2,lump[0],lump[1],9*full,8.5*full,0]]:[])]);
 // light from the upper left
 ell(O,fx-bw+3+swell*2,40+d3,5.6,6.2);ell(O,fx+bw-5-swell*2,40+d3,5,6);ell(O,fx-1,by-1,bw-2,bh-1.6);ell(CR2,fx,by+3,bw*.68,bh*.8);ell(CR,fx-1,by+2.4,bw*.62,bh*.74);
 ell(O2,hx,hy+2,17,8.6+burp*1.5);ell(O,hx-.8,hy-.4,16.4,8.6);
 if(full>.05){ell(O2,lump[0],lump[1],9*full,8.5*full);ell(O,lump[0]-.8,lump[1]-.8,7.9*full,7.5*full);if(full>.6)ell(O3,lump[0]-2.6,lump[1]-3,2.4,1.6);}
 ell(O3,hx-7,hy-3.6,4.5,1.6);
 for(const m of[-1,1])ell(O,hx+m*10-.6,hy-9.5,4.8,4.8);
 // front legs planted between the haunches
 for(const m of[-1,1]){const ax=fx+m*(12+swell),ay=39+d3;form([['l',O,ax,ay,fx+m*13,47+d3,4],['l',O,fx+m*13,48+d3,fx+m*10,49.5+d3,2.6],['l',O,fx+m*13,48+d3,fx+m*16.5,49.5+d3,2.6]]);ell(O,ax,ay-1,2.6,2.6);}
 // eyes follow the ball; crossed while it wonders what it ate
 const wonder=full>.5,shut=gulp>.35||heave>.5||(ms%2900<110&&!show),wide=Math.max(swell,burp*.8);let ex=show&&u<1?X:hx,ey=Y0;if(u>BS+.06){ex=hx-14;ey=44;}
 for(const m of[-1,1]){const cx=Math.round(hx+m*10),cy=Math.round(hy-9.5);
  if(shut||u>.93){line(K,cx-3,cy+1,cx,cy+(u>.93&&!gulp?-1:2),1);line(K,cx+3,cy+1,cx,cy+(u>.93&&!gulp?-1:2),1);continue;}
  ell(K,cx,cy,4.2,wide>.4?4.4:3.9);ell('#ffe9a6',cx,cy,3.3,wide>.4?3.5:3);let a=Math.atan2(ey-cy,ex-cx),px=Math.cos(a)*1.6,py=Math.sin(a)*1.5;if(wonder){px=cheek*1.6;py=1;}if(!show&&!wonder){px=0;py=.4;}
  r(K,cx+px-1,cy+py-1,3,wide>.4?2:3);r('#fff',cx+px-1,cy+py-1,1,1);
  if(wonder||lean>.4){ell(O,cx,cy-3.6,4.2,1.4);r(K,cx-3,cy-2,7,1);}}
 // mouth
 const Mx=hx-.5,My=hy+3.6;
 if(open>.1){const w=mix(9,8.5,burp),h=mix(6.2,6.8,burp)*open;ell(K,Mx,My+1,w+1,h+1);ell('#7a2338',Mx,My+1,w,h);ell('#d9637a',Mx,My+1+h*.6,w*.6,h*.36);}
 else if(full>.3){for(let i=-6;i<=6;i++)if(Math.abs(Mx+i-lump[0])<20)r(K,Mx+i+cheek*3,My+1+Math.round(Math.sin(i*1.1+ms*.006)*.7),1,1);}
 else if(gulp>.1||full>.02)r(K,Mx-3,My+1,7,1);
 else if(swell>.4){for(let i=-6;i<=6;i++)r(K,Mx+i,My+1+Math.round(Math.sin(i*1.3+ms*.02)*.8),1,1);}
 else for(let i=-13;i<=13;i++)r(K,Mx+i,My+1.6-(i/13)**4*3.2+(1-(i/13)**2)*(u>BS?1.4:.6),1,1);
 r(O2,hx-2,hy-2,1,1);r(O2,hx+2,hy-2,1,1);
 // the lump goes down
 if(gulp>.1){const t=seg(u,GU-.02,GU+.05);const k=Math.sin(t*Math.PI)**.5;ell(CR2,fx,mix(37,43,t)+1,6.6*k,4.6*k);ell('#f8edbb',fx-.5,mix(37,43,t),6*k,3.8*k);}
 // tongue: out fast, sticks, brings it home
 if(tongue){const t=u<TG?es(seg(u,TG-.03,TG)):1,s0=TG-Q1,tx=u<TG?mix(Mx,30+s0*110+5,t):X+5,ty=u<TG?mix(My,39-FV(15)*s0+FG*s0*s0/2+1,t):Y0+1;form([['l','#ef7f93',Mx,My,tx,ty,3],['e','#ef7f93',tx,ty,3,3,0]]);line('#ffb3be',Mx,My-1,tx,ty-1,1);}
 // splash behind and in front of the ball
 const s=u-BS;if(show&&X>-15)ball(c,X,Y0,A);
 if(s>0){if(s>.007)for(let i=0;i<8;i++){const k=(i-3.5)/3.5,vy=430-Math.abs(k)*180-(i%2)*90+rnd(i)*50,X1=47+k*4+k*130*s,Y1=49-vy*s+FG*s*s/2;if(Y1<50)r(i%2?'#cfe0ff':'#8fb4ea',X1,Y1,2,2);}
  const col=Math.sin(cl(s/.075)*Math.PI)*10;for(let i=-3;i<=3;i++){const h=col*(1-Math.abs(i)/4);if(h>1){r('#8fb4ea',47+i,50-h,1,h);r('#e8f1ff',47+i,50-h,1,1);}}
  for(let k=0;k<2;k++){const t=s-k*.04;if(t>0){const w=3+t*110;x.globalAlpha=cl(1-t/.15);for(const m of[-1,1]){const a=Math.max(41,47+m*w-2),b=Math.min(53,47+m*w+3);if(b>a)r('#e8f1ff',a,50,b-a,1);};x.globalAlpha=1;}}
  for(let i=0;i<4;i++){const t=s-.02-i*.022,yy=66-t*170;if(t>0&&yy>52)r('#a9c4f0',47+(i%2?4:-5)+Math.sin(t*60+i)*1.5,yy,2,2);}}
 // the burp itself
 const p=u-BU;if(p>.014&&p<.1)for(let i=0;i<3;i++){const t=p/.1,q=(4-i*.7)*Math.sin(cl(t*.85+.15)*Math.PI);if(q>1.5){x.globalAlpha=.8;ell('#d5e6a0',Mx-6-t*(16+i*7)+i*2,My-t*(4+i*5)+i*2,q,q);x.globalAlpha=1;}}
};
}
{
// a tall brass and walnut marble machine; the camera follows the ball down: dish, wire track, geared cup wheel, spiral, bell
const MB={b:'#d9a03c',h:'#ffe49a',s:'#96632a',d:'#5e3b1e',w:'#8a5636',wh:'#b37a4c',ws:'#5f3823'};
const ST={b:'#aebad2',h:'#eef3fc',s:'#7583a3',d:'#4a5472'},WG={b:'#b98352',h:'#e0b184',s:'#8f5c38',d:'#53301d'};
const MG=430,MDX=57,MDY=28,MWX=51,MWY=147,MWR=22,MHX=60,MHY=198,MHR=27,MHP=21,MBX=99,MBY=248;
// wire track, as the line the ball's centre follows: down to the left, round the bend, away to the right
const MT=(()=>{const o=[],ln=(a,b,d,e)=>{const n=Math.ceil(Math.hypot(d-a,e-b)*2);for(let i=0;i<n;i++)o.push([mix(a,d,i/n),mix(b,e,i/n)]);};const f=.2;
 ln(72,69.400,24,82);const q=10,cx=24+q*Math.sin(f)*-1,cy=82+q*Math.cos(f);for(let i=0;i<=60;i++){const a=-Math.PI/2-f-i/60*(Math.PI-2*f*.0-.02);o.push([cx+Math.cos(a)*q,cy+Math.sin(a)*q]);}
 const e=o[o.length-1];ln(e[0],e[1],52,e[1]+(52-e[0])*.2);o.push([52,e[1]+(52-e[0])*.2]);return o;})();
// the ball's whole journey, worked out once with gravity, then replayed; each entry is time, x, y, spin, which part of the machine it is in
const MW0=-.86,MW1=1.12; // where on the wheel (angle, clockwise from the right-hand side) a cup receives and lets go of the ball
const MP=(()=>{const o=[],d=1/300;let t=0,a=0;const put=(X,Y0,z,e)=>{o.push([t,X,Y0,a,z,e]);t+=d;};
 // falls into the dish at the back rim, then circles inwards, faster and faster
 let Y=-26,v=150;const p0=25;const dish=(p,h)=>[MDX+p*Math.cos(h),MDY+p*.36*Math.sin(h)+(27-p)*.2-5];let h=-2.5;const[sx,sy]=dish(p0,h);
 while(Y<sy){v+=MG*d;Y+=v*d;put(sx-(sy-Y)*.18,Y,0);a+=d*3;}
 let p=p0;while(p>1){const w=7+34/(p+3);h+=w*d;p-=(9+(p0-p)*1.02)*d;const q=dish(p,h);put(q[0],q[1],1);a+=w*d*.8;}
 let[X]=dish(p,h),q=o[o.length-1];X=q[1];Y=q[2];v=30;const y1=72.500;while(Y<y1){v+=MG*d;Y+=v*d;X+=(60-X)*.06;put(X,Y,2);}
 // along the wire
 let i=0;while(Math.hypot(MT[i][0]-X,MT[i][1]-Y)>1.6&&i<60)i++;let s=44;const y0=Y-3;while(i<MT.length-1){const k=Math.floor(i),A=MT[k],B=MT[k+1];s=Math.sqrt(3400+1.0*MG*Math.max(0,A[1]-y0)*.62);put(mix(A[0],B[0],i-k),mix(A[1],B[1],i-k),3);a+=(B[0]>A[0]?1:-1)*s*d/5;i+=s*d*2;}
 // off the end and into a cup
 const vx=s*.85;let vy=s*.2;X=MT[MT.length-1][0];Y=MT[MT.length-1][1];const cup=g=>[MWX+MWR*Math.cos(g),MWY+MWR*Math.sin(g)];const C=cup(MW0);while(Y<C[1]){vy+=MG*d;Y+=vy*d;X=Math.min(X+vx*d,C[0]);put(X,Y,4);a+=d*8;}
 o.tw=t;// the weight of the ball turns the wheel
 let g=MW0,w=.5;while(g<MW1){w+=(7.5*Math.cos(g*.7)+1.5-w*.9)*d;g+=w*d;const q=cup(g),f=es(seg(t-o.tw,0,.12));put(mix(X,q[0],f),mix(Y,q[1],f),5);a+=w*d*.9;}
 o.tr=t;o.wr=w;q=o[o.length-1];X=q[1];Y=q[2];let ux=26;vy=22;const yh=MHY-5;while(Y<yh){vy+=MG*d;Y+=vy*d;X+=ux*d;put(X,Y,6);a+=d*6;}
 // round and round the spiral: front, right, back, left
 let z=-Math.PI/2+0,sp=2.6;o.hs=X;const zx=Math.asin(cl((X-MHX)/MHR,-1,1));z=zx;const zE=Math.PI*4+.05;while(z<zE){sp+=(12.5-sp*1.35)*d;z+=sp*d;put(MHX+MHR*Math.sin(z),MHY-5+7*Math.cos(z)-7*Math.cos(zx)+7*Math.cos(zx)*0+MHP*(z-zx)/TAU+7*(Math.cos(zx)-1),7,z);a+=sp*d*3.2*Math.cos(z);}
 q=o[o.length-1];X=q[1];Y=q[2];ux=sp*MHR*.8;o.hx=X;o.hy=Y;
 while(X<MBX-11.5){X+=ux*d;Y+=ux*d*.1;put(X,Y,8);a+=ux*d/5;}
 o.tb=t;ux=-20;vy=-30;while(Y<MBY+41){vy+=MG*d;Y+=vy*d;X+=ux*d;put(X,Y,9);a-=d*9;}
 o.T=t;return o;})();
// the camera: the ball's height, smoothed both ways so it glides
const MC=(()=>{const n=MP.length,o=[],y=i=>cl(MP[cl(i,0,n-1)][2]-34,0,MBY-34);for(let i=0;i<n;i+=6){let s=0,w=0;for(let k=-150;k<=150;k+=10){const g=Math.exp(-((k/75)**2));s+=y(i+k)*g;w+=g;}o.push(s/w);}return o;})();
const MSPIN=t=>{// how far the wheel has turned, and how it coasts to rest with the next cup in place
 if(t<MP.tw)return 0;if(t<MP.tr){const i=Math.round(t*300),q=MP[Math.min(i,MP.length-1)];return Math.max(0,Math.atan2(q[2]-MWY,q[1]-MWX)-MW0);}
 const a0=MW1-MW0,D=TAU/2-a0,k=MP.wr/D;return a0+D*(1-Math.exp(-k*(t-MP.tr)));};
// a brass gear drawn whole: pitch radius q, n teeth, turned by a
function mbGear(X,Y0,q,n,a,MB,holes,cy){const m=q+3.500,inn=(i,j)=>{const d=Math.hypot(i,j);if(d<=q-1.700)return 1;if(d>q+2)return 0;let f=((Math.atan2(j,i)-a)/TAU*n)%1;if(f<0)f++;return Math.abs(f-.5)>.5-(.27-(d-q)*.035)?1:0;};
 const M=Math.ceil(m);for(let j=-M;j<=M;j++){if(Y0+j<cy-1||Y0+j>cy+H)continue;for(let i=-M;i<=M;i++){const s=inn(i,j);let col=null;if(s){const d=Math.hypot(i,j),l=(i+j)/(d+.01);col=MB.b;
   if(d>q-3.200&&d<=q-1.500)col=l<-.55?MB.h:l>.7?MB.s:MB.b;else if(d>q-1.500)col=l>.75?MB.s:MB.b;
   if(holes){const e=q*.52,z=q*.23;for(let k=0;k<5;k++){const b=a+k/5*TAU,h=Math.hypot(i-Math.cos(b)*e,j-Math.sin(b)*e);if(h<z)col=null;else if(h<z+1)col=MB.s;}if(col===null)col=MB.d;}
  }else if(inn(i-1,j)||inn(i+1,j)||inn(i,j-1)||inn(i,j+1))col=K;if(col){x.fillStyle=col;x.fillRect(X+i,Y0+j,1,1);}}}
 disc(K,X,Y0,3);disc('#c9d3e6',X,Y0,2);r('#fff',X-1,Y0-1,1,1);}
const mbRod=(a,b,d,e,w=2)=>{form([['l',MB.b,a,b,d,e,w]],MB.d);line(MB.h,a,b-(Math.abs(d-a)>Math.abs(e-b)?.6:0),d,e-(Math.abs(d-a)>Math.abs(e-b)?.6:0),1);};
F.marble=(u,ms,c)=>{const t=cl(u/.985)*MP.T,f=cl(t*300,0,MP.length-1.01),i=Math.floor(f),A=MP[i],B=MP[Math.min(i+1,MP.length-1)],bx=mix(A[1],B[1],f-i),by=mix(A[2],B[2],f-i),ba=A[3],z=A[4];
 const fc=cl(f/6,0,MC.length-1.01),cam=Math.round(mix(MC[Math.floor(fc)],MC[Math.floor(fc)+1],fc%1));
 // workshop wall
 r('#27465a',0,0,W,H);for(let k=0;k<5;k++)r('#2b4c61',k*26-6,0,13,H);for(let k=-1;k<5;k++){const Y=k*76-Math.round(cam*.5)+30;disc('#305468',k%2?30:84,Y+20,21);}
 x.save();x.translate(0,-cam);const put=()=>ball(c,bx,by,ba);const vis=(a,b)=>b>cam-2&&a<cam+H+2;
 // two walnut posts carry everything
 for(const X of[3,106]){r(K,X-1,cam-1,7,H+2);r(MB.w,X,cam-1,5,H+2);r(MB.wh,X,cam-1,1,H+2);r(MB.ws,X+4,cam-1,1,H+2);}
 const beam=(Y)=>{r(K,1,Y-1,112,6);r(MB.w,2,Y,110,4);r(MB.wh,2,Y,110,1);r(MB.ws,2,Y+3,110,1);for(const X of[5,108]){r(K,X-1,Y,3,3);r(MB.h,X,Y+1,1,1);}};
 // ---- dish
 if(vis(0,72)){beam(44);const R0=31,rim=11.500;
  // spout and underside
  for(let j=0;j<=26;j++){const w=j<16?mix(R0,7,Math.pow(j/16,.8)):7,Y=MDY+3+j,e=j<4?Math.sqrt(1-((j+3-0)/rim)**2)*0:0;r(K,MDX-w-1,Y,w*2+3,1);for(let k=-Math.round(w);k<=w;k++){const l=k/w;x.fillStyle=l<-.75?MB.s:l<-.45?MB.b:l<-.2?MB.h:l<.35?MB.b:MB.s;x.fillRect(MDX+k,Y,1,1);}}
  r(K,MDX-9,MDY+29,19,5);r(MB.b,MDX-8,MDY+30,17,3);r(MB.h,MDX-7,MDY+30,6,1);r(MB.s,MDX+4,MDY+30,5,3);
  ell(K,MDX,MDY,R0+2,rim+2);ell(MB.b,MDX,MDY,R0+1,rim+1);ell(MB.h,MDX-1,MDY-.5,R0-.5,rim);ell(MB.d,MDX,MDY,R0-1.500,rim-1);
  ell(MB.s,MDX,MDY+1,R0-2,rim-1.700);ell('#b57f30',MDX+1,MDY+2.500,R0-7,rim-3.700);ell(MB.b,MDX+1.500,MDY+3.500,R0-14,rim-5.800);[4,6,7,7,7,6,4].forEach((w,j)=>r(K,MDX-w,MDY+2+j,w*2+1,1));
 }
 if(z===2||z===1&&Math.hypot(bx-MDX,(by-MDY)*1.5)<9){x.save();x.beginPath();x.rect(0,cam,W,MDY+8-cam);x.rect(0,MDY+34,W,200);x.clip();put();x.restore();}else if(z<2)put();
 // ---- wire track: a far wire, the ball, a near wire
 if(vis(66,128)){const N=MT.length,off=(k,e)=>{const a=MT[Math.max(0,k-1)],b=MT[Math.min(N-1,k+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;return[MT[k][0]+nx*e,MT[k][1]+ny*e];};
  // the first stretch lies under the ball; the bend and the way back are one long outer wire
  const n1=Math.round(Math.hypot(48,12.600)*2),wire=(a,b,e,dy,far)=>{const q=[];for(let k=a;k<=b;k+=3)q.push(off(Math.min(k,b),e));q.push(off(b,e));const L=q.slice(1).map((g,k)=>['l',far?MB.s:MB.b,q[k][0],q[k][1]+dy,g[0],g[1]+dy,1.900]);form(L);if(!far)L.forEach(g=>line(MB.h,g[2]-.3,g[3]-.4,g[4]-.3,g[5]-.4,1));},
   ties=(a,b,e)=>{for(let k=a;k<=b;k+=16){const g=off(k,e);r(K,g[0]-1,g[1]-4,3,5);r(MB.b,g[0],g[1]-4,1,5);}};
  // hangers come down from the beam above
  for(const [X,y0,y1] of[[40,49,108],[70,49,73]]){r(K,X-1,y0,4,y1-y0);r(MB.h,X,y0,1,y1-y0);r(MB.s,X+1,y0,1,y1-y0);}
  wire(0,n1-4,-7,-4,1);wire(n1-10,N-1,7,-4,1);ties(6,n1-8,-7);ties(n1+58,N-4,7);
  if(z===3||z===4)put();
  wire(0,n1-4,-7,0);wire(n1-10,N-1,7,0);r(K,5,89,5,6);r(MB.b,6,90,3,4);r(MB.h,6,90,2,1);}
 // ---- cup wheel and gears
 if(vis(MWY-36,MWY+36)){const sp=MSPIN(t);beam(MWY-2);
  const cupAt=k=>MW0+sp+k*TAU/6;
  for(let k=0;k<3;k++){const g=cupAt(k);form([['l',ST.b,MWX-Math.cos(g)*17,MWY-Math.sin(g)*17,MWX+Math.cos(g)*17,MWY+Math.sin(g)*17,3]]);}
  // each cup is a steel bowl, open to the back of the turn: far wall, ball, near wall
  const cup=(k,near)=>{const g=cupAt(k),X=MWX+MWR*Math.cos(g),Y=MWY+MWR*Math.sin(g),cs=Math.cos(g),sn=Math.sin(g),X0=Math.round(X),Y0=Math.round(Y),inn=(i,j)=>{const a=X0+i-X,b=Y0+j-Y,p=a*cs+b*sn,q=-a*sn+b*cs;return q>(near?2.5:-2.500)&&(p/7.600)**2+(q/7.400)**2<=1;};
   for(let j=-10;j<=10;j++)for(let i=-10;i<=10;i++){let col=null;if(inn(i,j)){const l=(i+j)/8;col=near?(l<-.35?ST.h:l>.75?ST.s:ST.b):ST.d;}else if(inn(i-1,j)||inn(i+1,j)||inn(i,j-1)||inn(i,j+1))col=K;if(col)r(col,X0+i,Y0+j,1,1);}
   if(near){const e=(p,q)=>[X+p*cs-q*sn,Y+p*sn+q*cs];line(ST.h,...e(-6.500,3),...e(6.500,3),1);}};
  for(let k=0;k<6;k++)cup(k,0);if(z===5)put();for(let k=0;k<6;k++)cup(k,1);
  // the brass axle gear drives a walnut one: 12 teeth to 16, pitch circles touching, a tooth of one always in a gap of the other
  mbGear(MWX-28,MWY,16,16,-sp*12/16+TAU/32,WG,1,cam);mbGear(MWX,MWY,12,12,sp,MB,0,cam);}
 // ---- spiral
 if(vis(MHY-14,MHY+66)){const z0=Math.asin(cl((MP.hs-MHX)/MHR,-1,1)),zE=Math.PI*4,pt=(a,R1)=>[MHX+R1*Math.sin(a),MHY+7*(R1/MHR)*Math.cos(a)-7+MHP*(a-z0)/TAU],run=front=>{
   for(let q=-.35;q<zE+.03;q+=.02){const fr=Math.cos(q)>=0;if(fr!==front)continue;const o=pt(q,MHR+5),n=pt(q,MHR-5);r(K,o[0]-1,o[1]-1,3,front?6:4);r(K,n[0]-1,n[1]-1,3,3);}
   for(let q=-.35;q<zE+.03;q+=.012){const fr=Math.cos(q)>=0;if(fr!==front)continue;const o=pt(q,MHR+5),n=pt(q,MHR-5),l=Math.sin(q);line(front?'#a8702e':'#7d5226',n[0],n[1],o[0],o[1],1);}
   for(let q=-.35;q<zE+.03;q+=.012){const fr=Math.cos(q)>=0;if(fr!==front)continue;const o=pt(q,MHR+5),n=pt(q,MHR-5),l=Math.sin(q);if(front){r(l<-.2?MB.h:l>.6?MB.s:MB.b,o[0],o[1],1,3);r(MB.h,o[0],o[1],1,1);r(MB.s,o[0],o[1]+3,1,1);}else{r(MB.b,n[0],n[1],1,1);r(MB.s,o[0],o[1],1,1);}}};
  const back=z===7&&Math.cos(A[5])<0;
  run(false);if(back)put();
  r(K,MHX-4,MHY-14,9,cam+H-MHY+20);r(MB.w,MHX-3,MHY-13,7,cam+H-MHY+20);r(MB.wh,MHX-2,MHY-13,2,cam+H-MHY+20);r(MB.ws,MHX+2,MHY-13,2,cam+H-MHY+20);disc(K,MHX,MHY-15,4);disc(MB.b,MHX,MHY-15,3);r(MB.h,MHX-2,MHY-17,2,2);
  run(true);if(z>=6&&!back&&z<8)put();
  // the run-out toward the bell
  }
 if(vis(MP.hy-10,MBY+30)){const e=MBX-25;for(const g of[1,0]){const y=MP.hy+(g?3:7);form([['l',g?MB.s:MB.b,MP.hx+1,y,e,y+(e-MP.hx)*.1,1.900]]);if(!g)line(MB.h,MP.hx+1,y-.4,e,y-.4+(e-MP.hx)*.1,1);if(g&&z===8)put();}
  const k=t-MP.tb,sw=k>0?Math.sin(k*15)*.42*Math.exp(-k*2.2):0,px=MBX,py=MBY-21,s=Math.sin(-sw),q=Math.cos(sw);
  r(K,88,py-5,19,5);r(MB.w,89,py-4,18,3);r(MB.wh,89,py-4,18,1);
  mbBell(px,py,-sw);if(z===9)put();
}
 x.restore();};
// a brass bell hung from its loop, tilted by a
function mbBell(X,Y0,a){const s=Math.sin(a),k=Math.cos(a),prof=q=>q<0?0:q<2?1.5:q<5?2+Math.sqrt((q-2)/3)*3:q<15?5+(q-5)*.18:q<19?7+(q-15)*.9:0,inn=(p,q)=>Math.abs(p)<=prof(q)&&q<19;
 for(let j=-2;j<=25;j++)for(let i=-14;i<=14;i++){const p=i*k+j*s,q=-i*s+j*k;let col=null;if(inn(p,q)){const l=p/(prof(q)+.01);col=l<-.7?MB.b:l<-.3?MB.h:l<.35?MB.b:MB.s;if(q>=16.5)col=l<.3?MB.h:MB.b;if(q>=14.5&&q<15.5)col=MB.s;}else if((Math.hypot(p,q-20)<2.2))col=MB.s;else if(inn(p-1,q)||inn(p+1,q)||inn(p,q-1)||inn(p,q+1)||Math.hypot(p,q-20)<3.2)col=K;if(col){x.fillStyle=col;x.fillRect(X+i,Math.round(Y0)+j,1,1);}}}
}
{
// the listener on stage behind a keyboard. Times are in seconds of the 5.6 s film
const KX=18,KP=9,KB=33,KF=46,GR=430,WC=i=>KX+KP*i+4.5,BI=[0,1,3,4,5,7,8],BC=i=>KX+KP*(BI[i]+1),YW=37,YB=28;
const HUE=['#ff5a4f','#ff8f2e','#ffc928','#7fd63a','#2fcf87','#2bc4d8','#4a94ff','#8a78ff','#d56bff','#ff6fb5'];
// what gets struck: [time, key, black?]
const HIT=[[.46,2],[.98,4],[1.5,1],[1.82,0,1],[2.04,1,1],[2.32,2,1],[2.54,3,1],[2.76,4,1],[3.04,5,1],[3.26,6,1],[3.86,9],[4.06,8]];
const PTS=HIT.map(h=>[h[0],h[2]?BC(h[1]):WC(h[1]),h[2]?YB:YW]),R0=4.06,V0=118,V1=34,XE=17,TR=2*(WC(8)-XE)/(V0+V1),RE=R0+TR,rollX=t=>{const q=t-R0;return WC(8)-V0*q+(V0-V1)/(2*TR)*q*q;};
const rollT=X=>{const A=(V0-V1)/(2*TR),d=WC(8)-X;return R0+(V0-Math.sqrt(V0*V0-4*A*d))/(2*A);};
const STR=[...HIT.map(h=>({t:h[0],k:h[1],b:!!h[2],n:h[0]!==4.06})),...[7,6,5,4,3,2,1,0].map(k=>({t:rollT(WC(k)+4.5),k,b:false,n:k%2,g:1}))];
const LIS=['...XXXXXXXX...','..X........X..','.X.XXXXXXXX.X.','.X.XXXXXXXX.X.','XX.X..XX..X.XX','XX.X..XX..X.XX','XX.XXXXXXXX.XX','XX.XXX..XXX.XX','...XXXXXXXX...','...XXXXXXXX...','...XX.XX.XX...','..............'];
// the 14 x 12 sprite at twice the size with its corners rounded off. h headphones, b body, e features
const BIG=(rows=>{const g=rows.map((s,j)=>[...s].map((q,i)=>{const ph=j<8&&(j===0||i<2||i>11||(j===1&&(i===2||i===11)));return q==='X'?(ph?'h':'b'):(j>3&&j<8&&i>3&&i<10?'e':' ');})),A=(j,i)=>(g[j]||[])[i]||' ',o=[];for(let j=0;j<12;j++){o.push([],[]);for(let i=0;i<14;i++){const p=A(j,i),a=A(j-1,i),b=A(j,i+1),l=A(j,i-1),d=A(j+1,i);o[j*2].push(l===a&&l!==d&&a!==b?a:p,a===b&&a!==l&&b!==d?b:p);o[j*2+1].push(d===l&&d!==b&&l!==a?l:p,b===d&&b!==a&&d!==l?d:p);}}return o;});
const G1=BIG(LIS);
function listener(X,Y0,shut,lx,ly){const g=G1;X=Math.round(X);Y0=Math.round(Y0);g.forEach((s,j)=>s.forEach((q,i)=>{if(q!==' '){x.fillStyle=K;x.fillRect(X+i-1,Y0+j,3,1);x.fillRect(X+i,Y0+j-1,1,3);}}));
 // dark between head and headband
 g.forEach((s,j)=>s.forEach((q,i)=>{if(q===' ')return;let k=q==='e'?(j<12?'#fffaf0':K):q==='h'?'#7f8fd0':'#fffaf0';if(q==='b'&&i>18)k='#e3d6c4';if(q==='h'){if(i>25||(j>14))k='#5765a8';else if(j<1||i<1)k='#b7c3f2';}if(q==='b'&&j>19)k='#e3d6c4';x.fillStyle=k;x.fillRect(X+i,Y0+j,1,1);}));
 for(const a of[8,16]){if(shut)r(K,X+a+lx,Y0+10,4,1);else{r(K,X+a+lx,Y0+9+ly,4,2);r(K,X+a+1+lx,Y0+8+ly,2,4);}}}
function note(q,X,Y0){X=Math.round(X);Y0=Math.round(Y0);const P=[[0,0],[0,1],[0,2],[0,3],[0,4],[0,5],[1,0],[2,1],[3,2],[3,3],[-1,5],[-2,5],[-3,6],[-2,6],[-1,6],[0,6],[-3,7],[-2,7],[-1,7],[0,7],[-2,8],[-1,8]];x.fillStyle=K;P.forEach(p=>{x.fillRect(X+p[0]-1,Y0+p[1],3,1);x.fillRect(X+p[0],Y0+p[1]-1,1,3);});x.fillStyle=q;P.forEach(p=>x.fillRect(X+p[0],Y0+p[1],1,1));r('#fff',X-2,Y0+6,1,1);}
const tint=(a,b,t)=>{const f=(s,i)=>parseInt(s.slice(1+i*2,3+i*2),16);return `rgb(${[0,1,2].map(i=>Math.round(mix(f(a,i),f(b,i),t)))})`;};
F.piano=(u,ms,c)=>{const t=u*5.6;
 // curtain, floor, spotlight
 r('#2c1a42',0,0,W,H);for(let i=-3;i<W;i+=12){r('#342050',i,0,6,56);r('#3b2559',i+1,0,3,56);}
 r('#1f1230',0,55,W,1);r('#5b3550',0,56,W,12);r('#6a4059',0,56,W,1);r('#4f2d47',0,61,W,1);
 for(const [al,a,b] of [[.1,9,44],[.12,6,34]]){x.globalAlpha=al;for(let j=0;j<56;j++){const w=mix(a,b,j/56);r('#ffe9b0',63-w,j,w*2,1);}x.globalAlpha=al*1.4;ell('#ffe9b0',63,60,b,5);x.globalAlpha=1;}
 // trapdoor on the left
 ell('#8a5a6c',8,62,8.4,3.8);ell('#0d0814',8,62,7.4,2.9);
 // stand and shadow
 x.globalAlpha=.35;ell('#0d0814',64,64,44,2.4);x.globalAlpha=1;
 for(const m of[30,98])form([['l','#6b7190',m,52,m,63,2.4],['l','#6b7190',m-5,64,m+5,64,2]]);r('#a9b0cc',29,54,1,8);r('#a9b0cc',97,54,1,8);
 let X,Y0,G=null;const L=PTS[0];
 if(t<L[0]){const q=t/L[0];X=L[1]-8*(1-q);Y0=YW-GR/2*(L[0]*L[0]-t*t);G=YW;}
 else if(t<R0){let i=0;while(t>=PTS[i+1][0])i++;const a=PTS[i],b=PTS[i+1],T=b[0]-a[0],q=t-a[0],v=(b[2]-a[2]-GR/2*T*T)/T;X=mix(a[1],b[1],q/T);Y0=a[2]+v*q+GR/2*q*q;G=mix(a[2],b[2],q/T>.5?1:0);}
 else if(t<RE){X=rollX(t);Y0=YW+1;G=YW+1;}
 else{const q=t-RE;X=XE-V1*q;Y0=YW+1+GR/2*q*q;}
 // the listener keeps time, hopping a little on every struck note
 let beat=0;STR.forEach(s=>{if(!s.g){const q=(t-s.t)/.3;if(q>0&&q<1)beat=Math.max(beat,Math.sin(q*Math.PI));}});if(t>R0)beat=(Math.sin((t-R0)*14)+1)/2*.9;
 // case behind the keys
 box('#c8433c',KX-1,28,96,24);r('#ec6d5a',KX-1,28,96,1);r('#9c2f31',KX-1,31,96,2);r('#7f2429',KX-1,50,96,2);r('#c8433c',KX+90,29,5,22);r('#ec6d5a',KX+90,28,5,1);r('#9c2f31',KX+94,29,1,23);
 STR.forEach((s,i)=>{if(!s.n)return;const q=(t-s.t)/1.15;if(q<=.04||q>=1)return;const X1=(s.b?BC(s.k):WC(s.k))+Math.sin(q*6+i)*2+(m=>(m<0?-14:19)*cl(1-(Math.abs(m)-14)/16)*Math.sin(cl(q*1.6)*1.57))((s.b?BC(s.k):WC(s.k))-60),Y1=(s.b?20:23)-q*q*10-q*24;note(HUE[s.b?(s.k*1.4|0):s.k],X1,Y1);x.globalAlpha=1;});
 listener(49+Math.sin(ms*.0035)*1.4,3-beat*2,(ms%2600)<130,Math.round(cl((X-63)/14,-1,1)),Y0>24?1:0);
 r(K,KX-1,KB-1,91,18);
 const st=(k,b)=>{let d=0,l=0;STR.forEach(s=>{if(s.k!==k||s.b!==b)return;const q=t-s.t;if(q<-.03)return;const e=s.g?.09:.05;d=Math.max(d,q<0?1+q/.03:q<e?1:1-es(seg(q,e,e+.16)));l=Math.max(l,q<0?0:1-seg(q,.16,.62));});return[d,l];};
 for(let i=0;i<10;i++){const [d,l]=st(i,false),X=KX+KP*i,o=Math.round(d*2),h=HUE[i];r(tint('#fffaf0',h,l*.62),X,KB+o,8,KF-KB);r(tint('#ddd2cb',h,l*.8),X+7,KB+o,1,KF-KB);r(tint('#bdb0b4',h,l*.8),X,KB+o,8,1);r('#fff',X,KF-1+o,7,1);r(tint('#cbbfc2',h,l),X,KF+o,8,4-o);r(tint('#a4979f',h,l*.7),X,49,8,1);}
 for(let i=0;i<7;i++){const [d,l]=st(i,true),X=BC(i)-4,o=Math.round(d*2),h=HUE[(i*1.4|0)];x.globalAlpha=.3;r('#3a2b45',X+6,KB+1,2,9);x.globalAlpha=1;r(K,X,KB-3+o,7,12-o);r(tint('#34323f',h,l*.85),X+1,KB-2+o,5,7);r(tint('#5b586b','#ffffff',l*.5),X+1,KB-2+o,1,7);r(tint('#6e6b80','#ffffff',l*.5),X+1,KB+5+o,5,1);r(tint('#1f1e28',h,l*.55),X+1,KB+6+o,5,2-o*.5);}
 // the ball
 if(G!==null){const h=cl((G-Y0)/30);x.globalAlpha=.4*(1-h);x.fillStyle='#1b1026';const w=Math.round(5-h*3);if(X>KX-2)x.fillRect(Math.round(X)-w,Math.round(G)+6,w*2+1,2);x.globalAlpha=1;}
 const turnA=t<R0?(X-L[1])/5.5:(WC(8)-L[1])/5.5+(X-WC(8))/5.5;
 if(Y0<76){x.save();if(t>RE+.2){x.beginPath();x.rect(0,0,W,62);for(let j=0;j<=3;j++){const w=Math.round(7.4*Math.sqrt(Math.max(0,1-(j/3)**2)));x.rect(8-w,62+j,w*2+1,1);}x.clip();}ball(c,X,Y0,turnA);x.restore();}
};
}
const NAMES=Object.keys(F),NIGHT='#141626';
function pick(){let bag=[];try{bag=(JSON.parse(localStorage.getItem('rc_show_bag2'))||[]).filter(n=>F[n]);}catch(e){}
 let last='';try{last=localStorage.getItem('rc_show_last')||'';}catch(e){}
 if(!bag.length){bag=NAMES.slice();for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag[bag.length-1]===last&&bag.length>1)bag.unshift(bag.pop());}
 const n=bag.pop();try{localStorage.setItem('rc_show_bag2',JSON.stringify(bag));localStorage.setItem('rc_show_last',n);}catch(e){}
 sd=Math.random()*1000;flip=Math.random()<.5;if(n==='pachinko')pach();return n;}
function draw(kind,u,ms,c,accent){x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;
 if(kind==='off'){r('#0b0c18',0,0,W,H);return;}
 if(kind==='wake'){r('#0b0c18',0,0,W,H);const w=es(cl(u*2))*W/2,h=Math.max(1,es(cl(u*2-1))*H/2);r('#dff3ff',W/2-w,H/2-h,w*2,h*2);return;}
 if(kind==='idle'){// waiting for you: a plain loading wheel, eight dots, the bright one going round once a second
  r(NIGHT,0,0,W,H);const n=Math.floor(ms/125)%8;for(let i=0;i<8;i++){const a=i/8*TAU-TAU/4,age=(n-i+8)%8;x.globalAlpha=[1,.72,.52,.38,.28,.2,.16,.13][age];const X=Math.round(W/2-4+Math.cos(a)*19),Y0=Math.round(H/2-4+Math.sin(a)*19);[3,5,7,7,7,5,3].forEach((w,j)=>r(WH,X+(7-w)/2,Y0+j,w,1));}x.globalAlpha=1;return;}
 if(kind==='out'){// here it comes: arrows down to the slide
  r(accent,0,0,W,H);for(let i=0;i<9;i++)for(let j=0;j<6;j++)if((i+j)%2)r('rgba(0,0,0,.12)',i*13,j*13,13,13);for(let k=0;k<3;k++){const y=((ms*.045+k*24)%72)-14;for(let i=0;i<15;i++)r(K,W/2-15+i,y+i-1,31-i*2,3);for(let i=0;i<12;i++)r(WH,W/2-12+i,y+i,25-i*2,1);}return;}
 if(kind==='win'){// the album card is floating in front of this now, so it only keeps quiet company: slow level bars from edge to edge
  r(NIGHT,0,0,W,H);const t=es(cl(u/.3));for(let i=0;i<14;i++){const v=(Math.sin(ms*.0031+i*1.7)+Math.sin(ms*.0019+i*2.9)+2)/4,h=Math.round(t*(8+v*40));x.globalAlpha=.42;r(accent,2+i*8,H-4-h,6,h);x.globalAlpha=.85;r(accent,2+i*8,H-6-h,6,1);x.globalAlpha=1;}return;}
 if(flip){x.setTransform(-1,0,0,1,W,0);}(F[kind]||F.parachute)(cl(u),ms,c);x.setTransform(1,0,0,1,0,0);}
return{canvas:cv,names:NAMES,pick,draw,W,H};
})();
