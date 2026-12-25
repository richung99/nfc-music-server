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
const slot=()=>{r(K,W/2-10,H-3,20,3);r('#3a3f63',W/2-8,H-2,16,2);};// way out at the bottom
function gear(c,X,Y0,q,n,a){const t=q+3;for(let i=0;i<n;i++){const b=a+i/n*TAU;line(K,X+Math.cos(b)*(q-1),Y0+Math.sin(b)*(q-1),X+Math.cos(b)*t,Y0+Math.sin(b)*t,5);}disc(K,X,Y0,q+1);for(let i=0;i<n;i++){const b=a+i/n*TAU;line(c,X+Math.cos(b)*(q-1),Y0+Math.sin(b)*(q-1),X+Math.cos(b)*(t-1),Y0+Math.sin(b)*(t-1),3);}disc(c,X,Y0,q);disc(K,X,Y0,q*.45+1);disc('#3a3f63',X,Y0,q*.45);for(let i=0;i<3;i++){const b=a+i/3*TAU;r(K,X+Math.cos(b)*q*.72-.5,Y0+Math.sin(b)*q*.72-.5,2,2);}}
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
 // squeezed down between big clock gears, tooth by tooth
 gears(u,ms,c){r('#3b2a5c',0,0,W,H);for(let i=0;i<W;i+=14)for(let j=0;j<H;j+=14)r('#46336c',i+(j/14%2)*7,j,6,6);const st=Math.floor(u*20)+es(cl((u*20%1)*1.8)),a=st*.32;
  gear('#d98f2b',26,14,13,10,a);gear('#b8c4e0',59,33,12,10,-a+.3);gear(Y,91,13,11,9,a);gear('#e0653a',22,54,13,10,-a);gear('#6bd0c0',93,52,14,11,a*.8);gear(PK,58,-6,8,7,a);
  const p=keys([[0,42,-7],[.12,42,9],[.3,45,19],[.46,42,34],[.58,41,41],[.74,57,52,3],[.88,57,57],[1,57,H+8]],u);ball(c,p[0]+(Math.floor(u*40)%2&&u<.7?1:0),p[1],a*2);slot();if(Math.floor(u*20)!==Math.floor((u-.012)*20)){r(WH,p[0]+8,p[1]-5,2,2);r(WH,p[0]-9,p[1]+3,2,2);}},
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
 // sinks through the deep past fish, an octopus and bubbles
 deepsea(u,ms,c){sky('#1fb0e8','#148fd0','#0d6db3','#0a4f92','#083a73');for(let i=0;i<4;i++){const q=(i*30+ms*.004)%(W+30)-15;x.globalAlpha=.12;for(let j=0;j<40;j++)r('#fff',q-j*.4,j,6,1);x.globalAlpha=1;}
  const F1=['  kkkk  k',' kooookko','kokooooow',' kooookko','  kkkk  k'],F2=['  kkkk  k',' kyyyykky','kykyyyyyw',' kyyyykky','  kkkk  k'];const f=(ms*.025)%(W+24);art(F1,W+6-f,16+rnd(1)*8);art(F2,f-16,38+rnd(2)*8,true);
  r(K,0,H-7,W,1);r('#e8c37a',0,H-6,W,6);for(let i=0;i<5;i++){const X=6+i*24+rnd(i)*8;for(let j=0;j<9;j++)r(G,X+Math.sin(ms*.004+j*.7+i)*1.5,H-7-j,2,1);}
  const ox=90,oy=H-16;for(let i=0;i<4;i++)for(let j=0;j<7;j++)r('#c23a7a',ox-6+i*4+Math.sin(ms*.006+j*.8+i)*1.4,oy+4+j,2,1);odisc(PK,ox,oy,6);r(K,ox-3,oy-1,2,2);r(K,ox+2,oy-1,2,2);
  const X=48+Math.sin(u*10)*13,Y0=mix(-8,H-12,u<.06?u*2.6:cl(.16+(u-.06)*.9)),spl=1-seg(u,.02,.12);if(u>.02&&spl>0)for(let i=0;i<6;i++)r(WH,X+(i-2.5)*5,3+Math.abs(i-2.5)*2-spl*4,2,2);for(let i=0;i<7;i++){const t=(ms*.0009+i/7)%1;const by=Y0-8-t*30;if(by>0){x.fillStyle='#c9f2ff';const bx=Math.round(X+Math.sin(t*9+i)*4+(i%3-1)*3),yy=Math.round(by),z=1+i%2;x.fillRect(bx,yy-z,z,1);x.fillRect(bx-z,yy,1,z);x.fillRect(bx+z,yy,1,z);x.fillRect(bx,yy+z,z,1);}}ball(c,X,Y0,Math.sin(u*10)*.7);},
 // through the factory: belts, a stamp and a robot arm
 factory(u,ms,c){r('#54608c',0,0,W,H);for(let i=0;i<W;i+=19){r('#4a5580',i,0,1,H);}for(let j=8;j<H;j+=17)r('#4a5580',0,j,W,1);const belt=(X,Y0,w,d)=>{box('#2b2f4a',X,Y0,w,5);for(let i=0;i<w;i+=6)r('#6f7fb0',X+((i+d*ms*.02)%w+w)%w,Y0+1,3,1);for(let i=3;i<w;i+=8)odisc(GY,X+i,Y0+3,1);};
  belt(0,23,74,1);belt(38,44,76,-1);belt(0,63,66,1);const st=Math.sin(cl((u-.16)/.1)*Math.PI);box(GY,41,-2,5,6+st*4);box(Y,36,3+st*4,15,4);for(let i=0;i<15;i+=4)r(K,36+i,4+st*4,2,2);
  const p=keys([[0,8,-8],[.08,8,17,0,1],[.18,42,17],[.24,44,17],[.38,72,17],[.46,82,38,5],[.66,47,38],[.72,38,38],[.8,28,57,4],[.9,54,57],[1,66,H+10,3]],u);const sq=u>.19&&u<.235;
  const ax=94,arm=seg(u,.4,.46)*(1-seg(u,.5,.58)),hx=mix(104,90,arm),hy=mix(8,28,arm);line(K,108,0,hx,hy,5);line(OR,108,0,hx,hy,3);odisc(OR,hx,hy,3);line(K,hx-4,hy+3,hx-5,hy+7,2);line(K,hx+3,hy+3,hx+4,hy+7,2);
  if(sq){for(let i=-8;i<=8;i++)r(K,p[0]+i,14,1,8);r(c,p[0]-7,15,15,3);r(WH,p[0]-7,19,15,2);}else ball(c,p[0],p[1],p[0]*.2);if(u>.235&&u<.32)art(['  y  ',' yyy ','yyyyy',' yyy ',' y y '],p[0]+8,6);},
 // shot out of a circus cannon through a hoop of fire into a net
 cannon(u,ms,c){r('#7a1230',0,0,W,H);for(let i=0;i<W;i+=16)r('#96183c',i,0,8,H);for(let i=0;i<W;i+=12){disc(Y,i+6,2,5);disc(R,i,2,5);}r(K,0,H-9,W,1);r('#d99a4e',0,H-8,W,8);
  const fire=u>.24,a=-.72,cx=20,cy=H-17,kick=fire?Math.max(0,1-(u-.24)*12)*3:0;const T=seg(u,.24,.62);let X=cx+16+T*62,Y0=cy-14-Math.sin(T*Math.PI*.86)*36+T*10;
  const hx=66,hy=17;for(let i=0;i<22;i++){const b=i/22*TAU,f=(Math.floor(ms/90)+i)%3;line(f?OR:Y,hx+Math.cos(b)*5,hy+Math.sin(b)*11,hx+Math.cos(b)*(6+f),hy+Math.sin(b)*(12+f),2);}
  if(u<.13)ball(c,cx+10,mix(-8,cy-16,es(u/.13)),0);if(fire){if(T<1)ball(c,X,Y0,T*14);else{const q=seg(u,.62,1),b=Math.abs(Math.cos(q*Math.PI*2.5))*(1-q)*14;ball(c,97,H-21-b+q*q*22,14+q*3);}if(T<.5)for(let i=1;i<4;i++)r('#ffd9a0',X-i*6,Y0+i*4,3,3);}
  const dx=Math.cos(a),dy=Math.sin(a);for(let q=-6;q<=16;q++){line(K,cx-kick+q*dx+dy*6,cy+q*dy-dx*6,cx-kick+q*dx-dy*6,cy+q*dy+dx*6,2);}for(let q=-5;q<=15;q++)line(q>11||q%8===2?Y:B,cx-kick+q*dx+dy*4.5,cy+q*dy-dx*4.5,cx-kick+q*dx-dy*4.5,cy+q*dy+dx*4.5,2);odisc(BR,cx-2,cy+7,5);disc(Y,cx-2,cy+7,1);
  if(!fire&&u>.13){const f=seg(u,.13,.24);line(WH,cx-7,cy+2,cx-12+f*4,cy-6+f*6);r(Math.floor(ms/60)%2?Y:R,cx-13+f*5,cy-8+f*7,3,3);}if(fire&&u<.36){const f=seg(u,.24,.36);for(let i=0;i<6;i++)disc(i%2?WH:'#d8d2e8',cx+15+i*3+f*8*(i%3),cy-13-i*2-f*6+(i%2)*4,(1-f)*5);}
  for(const q of[85,109]){r(K,q-1,H-20,3,14);}for(let i=86;i<109;i+=2)r(WH,i,H-16+Math.sin((i-86)/23*Math.PI)*3+(i%4?0:1),1,1),r(WH,i,H-13+Math.sin((i-86)/23*Math.PI)*3,1,1);},
 // the shop cat finds it, plays with it, and knocks it off the shelf
 cat(u,ms,c){r('#ffb3a0',0,0,W,H);for(let i=0;i<W;i+=12)for(let j=0;j<H;j+=12)r('#ffa28c',i+(j/12%2)*6,j,3,3);box('#79d7ff',76,6,28,20);r(WH,89,6,2,20);r(WH,76,15,28,2);cloud(78,9);box(BR,6,48,82,5);r('#a86038',6,48,82,1);r(K,14,54,3,9);r(K,76,54,3,9);
  const bat=u>.3&&u<.72,k=(u-.3)/.105,b=bat?Math.abs(Math.sin(k*Math.PI)):0,hit=u>.72;let X,Y0;if(u<.3){const q=keys([[0,56,-8],[.14,56,41,0,1],[.22,54,41,8],[.3,50,41]],u);X=q[0];Y0=q[1];}else if(bat){X=50+Math.sin(k*2.1)*5;Y0=41-b*17;}else{const q=keys([[.72,50,41],[.84,88,41],[1,100,H+10,3,1]],u);X=q[0];Y0=q[1];}
  const wag=Math.round(Math.sin(ms*.008)*3),paw=bat?(Math.floor(k)%2?-5:-2):hit&&u<.8?0:2,cx=20;for(let j=0;j<9;j++)r(K,cx-9-Math.sin(j*.35)*3+(j>5?wag*(j-5)*.3:0),42-j*1.6,3,3);
  art(['   k      k    ','  kok    kok   ','  kookkkkook   ','  koooooooook  ',' kooooooooook  ',(ms%2600<140?' kookkooookkok ':' koowkoooowkok '),' koookkoookkok ',' koooopppooook ','  koowwkwwook  ','   kkoooookk   ','   kooooooook  ','  kooowwwooook ','  koowwwwwoook ','  koowwwwwoook ','  kooowwwooook ','  kkkkkkkkkkkk '],cx-5,32);
  const px=Math.min(cx+27,hit&&u<.8?X-7:cx+15),py=41+paw;line(K,cx+7,43,px,py,5);line(OR,cx+7,43,px,py,3);r(WH,px-1,py-1,3,3);ball(c,X,Y0,X*.3+(bat?k*2:0));if(hit&&u<.78)art(['k k k',' kkk ','kkkkk',' kkk ','k k k'],X+8,34);if(u>.86){r(K,cx+17,22,9,9);r(WH,cx+18,23,7,7);r(K,cx+21,24,2,3);r(K,cx+21,28,2,1);}},
 // rides a balloon-launched rocket: up, round the moon, and home
 rocket(u,ms,c){sky('#08071f','#0f0d33','#171449','#211c60');stars(ms,34);const mx=78,my=22;odisc('#e9e4d4',mx,my,10);disc('#c9c2ab',mx-3,my-3,2);disc('#c9c2ab',mx+4,my+2,3);r('#c9c2ab',mx-5,my+5,2,1);r(K,0,H-6,W,1);r('#5a4fb0',0,H-5,W,5);
  const t=u;let X,Y0,A;if(t<.2){X=22;Y0=mix(H-14,H-14,1)-0;A=0;}else if(t<.42){const q=es(seg(t,.2,.42));X=mix(22,mx-20,q);Y0=mix(H-14,my,q);A=q*.5;}else if(t<.68){const b=Math.PI+seg(t,.42,.68)*TAU*.86;X=mx+Math.cos(b)*20;Y0=my+Math.sin(b)*17;A=b+Math.PI;}else{const q=es(seg(t,.68,.94));const b=Math.PI+TAU*.86;X=mix(mx+Math.cos(b)*20,W/2,q);Y0=mix(my+Math.sin(b)*17,H-15,q);A=mix(b+Math.PI,TAU,cl(q*1.6));}
  if(t<.12)ball(c,22,mix(-8,H-26,es(t/.12)),0,4);const fx=Math.sin(A),fy=-Math.cos(A),sx=-fy,sy=fx,burn=t>.16&&t<.95;if(burn)for(let i=0;i<5;i++)disc([WH,Y,Y,OR,R][i],X-fx*(9+i*2.4),Y0-fy*(9+i*2.4)+(ms/50+i)%2,3-i*.5);
  for(const q of[-1,1]){line(K,X-fx*6+sx*q*4,Y0-fy*6+sy*q*4,X-fx*9+sx*q*7,Y0-fy*9+sy*q*7,4);line(R,X-fx*6+sx*q*4,Y0-fy*6+sy*q*4,X-fx*9+sx*q*7,Y0-fy*9+sy*q*7,2);}
  for(let q=-8;q<=10;q++){const w=q>4?5-(q-4)*.8:5;line(K,X+fx*q+sx*w,Y0+fy*q+sy*w,X+fx*q-sx*w,Y0+fy*q-sy*w,2);}for(let q=-7;q<=9;q++){const w=q>4?3.8-(q-4)*.75:3.8;if(w>0)line(q>5?R:WH,X+fx*q+sx*w,Y0+fy*q+sy*w,X+fx*q-sx*w,Y0+fy*q-sy*w,1.6);}
  if(t>=.12)ball(c,X+fx*1,Y0+fy*1,A,3);if(t<.2)for(const q of[-1,1])r(K,22+q*9,H-20,2,14);if(t>.92)for(let i=0;i<6;i++)disc('#c9c4e8',W/2+(i-2.5)*7*seg(t,.92,1),H-7,2);}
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
 if(kind==='idle'){// waiting for a token: the capsules queue up and hop
  r(DK,0,0,W,H);for(let i=0;i<W+12;i+=12)for(let j=0;j<H+12;j+=12)if((i+j)/12%2)r('#2b2f4a',i-(ms*.006)%24,j,12,12);r(K,0,H-13,W,1);r(accent,0,H-12,W,12);for(let i=0;i<W;i+=10)r(K,i+(ms*.01)%10,H-6,5,1);
  [R,Y,B,G,PK].forEach((q,i)=>{const h=Math.abs(Math.sin(ms*.0045-i*.6))*18;ball(q,15+i*21,H-19-h,Math.sin(ms*.0045-i*.6)*.6);});return;}
 if(kind==='out'){// here it comes: arrows down to the flap
  r(accent,0,0,W,H);for(let i=0;i<9;i++)for(let j=0;j<6;j++)if((i+j)%2)r('rgba(0,0,0,.12)',i*13,j*13,13,13);for(let k=0;k<3;k++){const y=((ms*.045+k*24)%72)-14;for(let i=0;i<15;i++)r(K,W/2-15+i,y+i-1,31-i*2,3);for(let i=0;i<12;i++)r(WH,W/2-12+i,y+i,25-i*2,1);}return;}
 if(kind==='win'){sky(R,OR,Y);for(let i=0;i<16;i++){const a=i/16*TAU+ms*.0006;if(i%2){for(let q=8;q<80;q+=2)r('rgba(255,255,255,.35)',W/2+Math.cos(a)*q-q*.06,H/2+Math.sin(a)*q-q*.06,1+q*.13,1+q*.13);}}
  for(let i=0;i<26;i++)r([WH,B,G,PK,K][i%5],(i*29+Math.sin(ms*.003+i)*5+W)%W,(i*17+ms*.035)%(H+6)-3,3,2);
  art(['     kk     ','    kyyk    ','    kyyk    ','kkkkyyyykkkk','kyyyyyyyyyyk',' kyykyykyyk ','  kykyykyk  ','  kyyyyyyk  ',' kyyyyyyyyk ',' kyyykkyyyk ','kyykk  kkyyk','kkk      kkk'],W/2-6,H/2-7+Math.sin(ms*.008)*2);return;}
 if(flip){x.setTransform(-1,0,0,1,W,0);}(F[kind]||F.parachute)(cl(u),ms,c);x.setTransform(1,0,0,1,0,0);}
return{canvas:cv,names:NAMES,pick,draw,W,H};
})();
