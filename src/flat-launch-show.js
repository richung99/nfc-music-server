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
const cloud=(X,Y0)=>art(['   wwww   ',' wwwwwwww ','wwwwwwwwww','wwwwwwwwww'],X,Y0);
const stars=(ms,n=22)=>{for(let i=0;i<n;i++){if((Math.floor(ms/300)+i)%7)r(i%3?'#c9d4ff':WH,(i*37)%W,(i*23)%(H-8),1,1);}};
const sky=(...c)=>c.forEach((q,i)=>r(q,0,H*i/c.length,W,H/c.length+1));
// position along a list of [time,x,y] keys; "hop" adds an arc between two keys
function keys(k,u){let i=0;while(i<k.length-2&&u>k[i+1][0])i++;const a=k[i],b=k[i+1],t=seg(u,a[0],b[0]);return[mix(a[1],b[1],t),mix(a[2],b[2],b[4]?t*t:t)-(b[3]||0)*4*t*(1-t)];}
let flip=false,sd=0;// each run may be mirrored and has its own seed
const rnd=i=>{const v=Math.sin(sd*91.7+i*47.3)*43758.5453;return v-Math.floor(v);};
const F={
 // drifts down on a striped parachute past clouds and a bird
 parachute(u,ms,c){sky('#4aa8ff','#6bbcff','#8ed0ff','#b5e3ff');const up=u*70;for(let i=0;i<5;i++)cloud((i*31+rnd(i)*20+ms*.004*(i%2?1:-1)+W*2)%(W+12)-10,(i*22+80-up*(1+i%2*.4)+300)%90-10);
  const bx=(ms*.03)%(W+30)-15;art(Math.floor(ms/160)%2?['k     k',' kk kk ','  kkk  ']:['       ',' kkkkk ','kk k kk'],bx,14);
  const gy=mix(H+26,H-9,seg(u,.7,.95));r(K,0,gy-1,W,1);r(G,0,gy,W,30);for(let i=0;i<W;i+=9)r('#18a04f',i,gy+2,3,1);
  const s=Math.sin(u*13)*(1-seg(u,.8,.95)),X=W/2+s*17,Y0=u<.12?mix(-8,16,es(u/.12)):mix(16,H-14,es(cl((u-.12)/.83))),open=es(seg(u,.1,.2)),fold=seg(u,.94,1);
  const cw=15*open*(1-fold*.4),cy=Y0-19*open+fold*8,cx=X-s*5;if(open>.1){for(const q of[-1,-.35,.35,1])line(K,cx+q*cw,cy+2,X+q*3,Y0-4);for(let i=-Math.round(cw);i<=cw;i++){const h=Math.round(Math.sqrt(1-(i/(cw+.01))**2)*9);r(K,cx+i,cy-h,1,h+3);if(Math.abs(i)<cw-1)r(Math.floor((i+30)/6)%2?R:WH,cx+i,cy-h+1,1,h);}}ball(c,X,Y0,s*.5);},
 // pachinko: bounces from pin to pin, a new way down every time
 pachinko(u,ms,c){r('#0f1b5c',0,0,W,H);for(let j=0;j<5;j++)for(let i=0;i<9;i++){const X=9+i*12+(j%2?6:0);if(X<W-4){odisc((Math.floor(ms/200)+i+j)%4?Y:'#fff',X,15+j*10,1.4);}}
  for(let i=0;i<6;i++)r(K,i*W/5-1,H-9,2,9);for(let i=0;i<5;i++)r([R,B,Y,B,R][i],i*W/5+2,H-2,W/5-4,2);
  const n=6,k=cl(u*1.12,0,1)*n,i=Math.min(n-1,Math.floor(k)),t=k-i;let X=W/2;const xs=[X];for(let q=0;q<n;q++){X+=(rnd(q)>.5?1:-1)*(q?6:3);xs.push(cl(X,16,W-16));}
  const X1=mix(xs[i],xs[i+1],t),y0=i?i*10-3:-8,y1=(i+1)*10-3;const Y1=mix(y0,y1,t)-Math.sin(t*Math.PI)*(i?6:0)+(u>.9?seg(u,.9,1)*26:0);if(i&&t<.25){r(WH,xs[i]-4,y0+9,2,1);r(WH,xs[i]+4,y0+8,2,1);}ball(c,X1,Y1,X1*.25);},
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
const NAMES=Object.keys(F);
function pick(){let bag=[];try{bag=(JSON.parse(localStorage.getItem('rc_show_bag'))||[]).filter(n=>F[n]);}catch(e){}
 let last='';try{last=localStorage.getItem('rc_show_last')||'';}catch(e){}
 if(!bag.length){bag=NAMES.slice();for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag[bag.length-1]===last&&bag.length>1)bag.unshift(bag.pop());}
 const n=bag.pop();try{localStorage.setItem('rc_show_bag',JSON.stringify(bag));localStorage.setItem('rc_show_last',n);}catch(e){}
 sd=Math.random()*1000;flip=Math.random()<.5;return n;}
function draw(kind,u,ms,c,accent){x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;
 if(kind==='off'){r('#0b0c18',0,0,W,H);return;}
 if(kind==='wake'){r('#0b0c18',0,0,W,H);const w=es(cl(u*2))*W/2,h=Math.max(1,es(cl(u*2-1))*H/2);r('#dff3ff',W/2-w,H/2-h,w*2,h*2);return;}
 if(kind==='idle'){// waiting for you: one mystery capsule. u is how far the dial has been turned; the further, the more it shakes
  r('#12142a',0,0,W,H);for(let i=0;i<26;i++){const q=(Math.sin(i*12.9)*43758.5)%1,v=Math.abs(q),t=(Math.sin(ms*.0016+i*2.1)+1)/2;if(t>.35)r(t>.8?'#8b97c4':'#343a66',(i*41)%W,(v*H*1.7+i*7)%H,1,1);}
  const q=19,a=Math.sin(ms*.0016)*.16+(u>0?Math.sin(ms*.045)*u*.22:0),X=W/2+(u>0?Math.sin(ms*.06)*u*2:0),Y0=H/2-2+Math.sin(ms*.0021)*1.6-(u>0?Math.abs(Math.sin(ms*.03))*u*2:0),s=Math.sin(a),k=Math.cos(a);
  const w=15-Math.sin(ms*.0021)*1.5;for(let j=-2;j<=2;j++){const e=w*Math.sqrt(1-(j/2.6)**2);r('#0a0b1a',W/2-e,H-7+j,e*2,1);}
  x.fillStyle=K;for(let j=-q-1;j<=q+1;j++)for(let i=-q-1;i<=q+1;i++){const d=Math.sqrt(i*i+j*j);if(d>q+.9)continue;const v=i*s-j*k,h=i*k+j*s,rim=d>q-.5;let col=rim||Math.abs(v)<1.2?K:v>0?accent:WH;
   if(!rim&&Math.abs(v)>=1.2){if(d>q-4&&i+j*1.3>6)col=v>0?'#00000000':'#d9d3c6';if((i+11)**2/5+(j+9)**2/9<1)col='#fff';}
   if(col==='#00000000'){x.fillStyle=accent;x.fillRect(Math.round(X)+i,Math.round(Y0)+j,1,1);x.fillStyle='rgba(0,0,0,.22)';}else x.fillStyle=col;x.fillRect(Math.round(X)+i,Math.round(Y0)+j,1,1);}
  x.save();x.translate(Math.round(X),Math.round(Y0));x.rotate(a);x.fillStyle=K;['.#####.','##...##','##...##','....##.','...##..','...##..','.......','...##..','...##..'].forEach((z,j)=>[...z].forEach((g,i)=>{if(g==='#')x.fillRect(i-3,j-14,1,1);}));x.restore();return;}
 if(kind==='out'){// here it comes: arrows down to the slide
  r(accent,0,0,W,H);for(let i=0;i<9;i++)for(let j=0;j<6;j++)if((i+j)%2)r('rgba(0,0,0,.12)',i*13,j*13,13,13);for(let k=0;k<3;k++){const y=((ms*.045+k*24)%72)-14;for(let i=0;i<15;i++)r(K,W/2-15+i,y+i-1,31-i*2,3);for(let i=0;i<12;i++)r(WH,W/2-12+i,y+i,25-i*2,1);}return;}
 if(kind==='win'){sky(R,OR,Y);for(let i=0;i<16;i++){const a=i/16*TAU+ms*.0006;if(i%2){for(let q=8;q<80;q+=2)r('rgba(255,255,255,.35)',W/2+Math.cos(a)*q-q*.06,H/2+Math.sin(a)*q-q*.06,1+q*.13,1+q*.13);}}
  for(let i=0;i<26;i++)r([WH,B,G,PK,K][i%5],(i*29+Math.sin(ms*.003+i)*5+W)%W,(i*17+ms*.035)%(H+6)-3,3,2);
  art(['     kk     ','    kyyk    ','    kyyk    ','kkkkyyyykkkk','kyyyyyyyyyyk',' kyykyykyyk ','  kykyykyk  ','  kyyyyyyk  ',' kyyyyyyyyk ',' kyyykkyyyk ','kyykk  kkyyk','kkk      kkk'],W/2-6,H/2-7+Math.sin(ms*.008)*2);return;}
 if(flip){x.setTransform(-1,0,0,1,W,0);}(F[kind]||F.parachute)(cl(u),ms,c);x.setTransform(1,0,0,1,0,0);}
return{canvas:cv,names:NAMES,pick,draw,W,H};
})();
