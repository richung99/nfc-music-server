/* flat-player.js — RETROCHUNG flat retro player screen */
const $=s=>document.querySelector(s);const pad=n=>String(n).padStart(2,'0'),md=(a,n)=>((a%n)+n)%n;
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const S={pal:lsGet('rc_pal',0),busy:false};
function lcdMsg(a,b){const t=$('#lcd1 .tt'),l=$('#lcd1 .l3');if(!t)return;const o=[t.textContent,l.textContent];t.textContent=a;l.textContent=b;setTimeout(()=>{if(t.isConnected){t.textContent=o[0];l.textContent=o[1];}},1400);}
function refreshLib(){render(true);}
/* ---------- palettes ---------- */
const PAL=[
 {n:'BLUEPRINT',bg:'#0e1420',pn:'#172033',ln:'#27344f',tx:'#dbe6ff',dm:'#7283a8',ac:'#5b8cff',fg:'#06101f',lcd:'#8fe3ff',lb:'#050b14',sel:'#14213d'},
 {n:'PHOSPHOR',bg:'#0d1411',pn:'#15201b',ln:'#254036',tx:'#d3f0dd',dm:'#6d927d',ac:'#4dffa0',fg:'#03160d',lcd:'#7dff9c',lb:'#040a06',sel:'#12281e'},
 {n:'LILAC',bg:'#14101c',pn:'#1e1829',ln:'#352a4c',tx:'#e8defa',dm:'#8d7cb0',ac:'#b98cff',fg:'#14081f',lcd:'#e2c4ff',lb:'#0a0610',sel:'#231a36'},
 {n:'LIME',bg:'#121410',pn:'#1c2018',ln:'#343c2b',tx:'#e6ecd8',dm:'#848e6e',ac:'#c9f23a',fg:'#141a02',lcd:'#dfff6a',lb:'#080a04',sel:'#1f260f'},
 {n:'ROSE',bg:'#1a1216',pn:'#261a21',ln:'#442b37',tx:'#f6dfe8',dm:'#a37888',ac:'#ff6fa8',fg:'#200612',lcd:'#ffb3d1',lb:'#0d0508',sel:'#2c1620'},
 {n:'ICE',bg:'#101214',pn:'#1a1d21',ln:'#2d3238',tx:'#e8ecef',dm:'#7f8891',ac:'#ffe066',fg:'#1a1500',lcd:'#e9f4ff',lb:'#07090b',sel:'#1d1e12'}];
const rgba=(h,a)=>{const n=parseInt(h.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${a})`};
function applyPal(i,say){S.pal=i;lsSet('rc_pal',i);const p=PAL[i],st=$('#phone').style;
 st.setProperty('--bg',p.bg);st.setProperty('--pn',p.pn);st.setProperty('--ln',p.ln);st.setProperty('--tx',p.tx);st.setProperty('--dm',p.dm);st.setProperty('--ac',p.ac);st.setProperty('--acfg',p.fg);
 st.setProperty('--lcd',p.lcd);st.setProperty('--lcdbg',p.lb);st.setProperty('--sel',p.sel);st.setProperty('--gr',rgba(p.tx,.035));st.setProperty('--acg',rgba(p.ac,.55));st.setProperty('--acg2',rgba(p.ac,.3));
 document.querySelectorAll('.pals button').forEach((b,j)=>b.classList.toggle('on',j===i));
 ICON_CACHE={};PIXEL_CACHE={};for(const k in ICOURL)delete ICOURL[k];loadAll().then(()=>render(true));
 if(say)lcdMsg('PALETTE '+pad(i+1)+'/'+pad(PAL.length),p.n);}
/* ---------- sound ---------- */
let ac;function tick(f=1800,d=.025,v=.03){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(ac.destination);o.start();g.gain.exponentialRampToValueAtTime(.0005,ac.currentTime+d);o.stop(ac.currentTime+d);}catch(e){}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* ---------- pixel icons (original slot symbols) ---------- */
const SYMBOL_ICON={snail:'snail',stroll:'footprint',quick:'rabbit',fast:'car',ultra:'rocket',bedroom:'bed',cafe:'coffee',drive:'wheel',travel:'plane',gym:'muscle',work:'work',sunny:'sunny',rainy:'rainy',stormy:'stormy',windy:'windy',snowy:'snowy',cloudy:'cloudy'};
const REELS=[{name:'MOOD',symbols:['sunny','rainy','stormy','windy','snowy','cloudy']},{name:'SPEED',symbols:['snail','stroll','quick','fast','ultra']},{name:'SETTING',symbols:['bedroom','cafe','drive','travel','gym','work']}];
const NAMES={sunny:'SUNNY',rainy:'RAINY',stormy:'STORMY',windy:'WINDY',snowy:'SNOWY',cloudy:'CLOUDY',snail:'SNAIL',stroll:'STROLL',quick:'QUICK',fast:'FAST',ultra:'ULTRA',bedroom:'BEDROOM',cafe:'CAFE',drive:'DRIVE',travel:'TRAVEL',gym:'GYM',work:'WORK'};
let ICON_CACHE={},PIXEL_CACHE={};const ICOURL={};
function loadIcon(key){return new Promise(res=>{if(ICON_CACHE[key]){res();return;}const b64=ICON_SVG_B64[key];if(!b64){res();return;}const img=new Image();
 img.onload=()=>{const sz=512,off=document.createElement('canvas');off.width=sz;off.height=sz;const o=off.getContext('2d');o.drawImage(img,0,0,sz,sz);o.globalCompositeOperation='source-in';o.fillStyle=PAL[S.pal].ac;o.fillRect(0,0,sz,sz);ICON_CACHE[key]=off;res();};img.onerror=()=>res();img.src='data:image/svg+xml;base64,'+b64;});}
const loadAll=()=>Promise.all([...new Set(Object.values(SYMBOL_ICON))].map(loadIcon));
const PIXEL_GRID=40,PIXEL_THRESHOLD=30;
function getPixelatedIcon(key){if(PIXEL_CACHE[key])return PIXEL_CACHE[key];const src=ICON_CACHE[key];if(!src)return null;const off=document.createElement('canvas');off.width=PIXEL_GRID;off.height=PIXEL_GRID;const o=off.getContext('2d');o.imageSmoothingEnabled=true;o.drawImage(src,0,0,PIXEL_GRID,PIXEL_GRID);
 const img=o.getImageData(0,0,PIXEL_GRID,PIXEL_GRID),px=img.data;for(let i=0;i<px.length;i+=4)px[i+3]=px[i+3]>PIXEL_THRESHOLD?255:0;o.putImageData(img,0,0);PIXEL_CACHE[key]=off;return off;}
function iconURL(sym){const key=SYMBOL_ICON[sym],pi=key&&getPixelatedIcon(key);if(!pi)return'';return ICOURL[sym]||(ICOURL[sym]=pi.toDataURL());}
const iconImg=(sym,px)=>{const u=iconURL(sym);return u?`<img class="px" width="${px}" height="${px}" src="${u}" alt="">`:`<span style="display:inline-block;width:${px}px;height:${px}px"></span>`;};

const palsHTML=()=>`<div class="pals">${PAL.map((p,i)=>`<button data-pal="${i}" aria-label="${p.n}" style="--p:${p.ac}" class="${i===S.pal?'on':''}"></button>`).join('')}</div>`;
const mm=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const MOODT={sunny:'carefree and genuinely happy. song of the summer energy.',rainy:'interior and quiet, nostalgic and wanting.',stormy:'massive and unsubtle. heavy, dramatic, demanding.',windy:'restless, brisk, evanescent. moving toward something.',snowy:'white and muffled, everything slowed down.',cloudy:'hazy and unhurried. not trying to get anywhere.'};
const SETT={bedroom:"private. just for you, in the room where you're most yourself.",cafe:'semi-public, low stakes. present but not performing.',drive:'the road and the music are the same thing for a while.',travel:'displacement. your normal life is on pause.',gym:'physical, focused, a little aggressive.',work:'productive, but not losing your mind.'};

/* ---------- debug (console only) ---------- */
function dbg(msg){const t=new Date();console.log(`[${t.toTimeString().slice(0,8)}.${String(t.getMilliseconds()).padStart(3,'0')}] ${msg}`);}
function dbgAudio(msg){dbg(`[audio] ${msg} (state=${audio.readyState} paused=${audio.paused} vis=${document.visibilityState})`);}
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function getAlbumId(){const p=location.pathname.split('/').filter(Boolean);return p[p.length-1]||null;}

/* ---------- state ---------- */
const audio=$('#audio');
let album=null,currentTrack=0,isPlaying=false,pendingResume=false;
let shuffleOn=false,shuffleQueue=[],shufflePos=0,loopMode=0;
const P={vol:lsGet('rc_vol',8),open:-1,rate:{}};
const REP=['OFF','ALL','ONE'];
const ttl=()=>album.tracks[currentTrack];
const curT=()=>audio.currentTime||0;
const totT=()=>(audio.duration&&isFinite(audio.duration))?audio.duration:(album&&ttl().duration)||0;

/* ---------- audio analyser + volume ---------- */
// The analyser taps the <audio> element so the LCD bars follow the real music. Volume is then a gain AFTER the
// analyser, so the bars show the music itself rather than shrinking as you turn it down. iOS Safari ignores
// element volume and can drop background audio when routed through WebAudio, so there it stays hardware-volume
// with simulated bars. Add ?viz=off to the URL to bypass the analyser entirely.
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let ANALYSE=!IOS&&new URLSearchParams(location.search).get('viz')!=='off';
let VAC=null,AN=null,MG=null,FD=null,vlev=Array(40).fill(0),vph=0;
const volCurve=v=>Math.pow(v/10,2);
function applyVol(){if(IOS)return;if(MG){audio.volume=1;MG.gain.value=volCurve(P.vol);}else audio.volume=volCurve(P.vol);}
function connectViz(){if(!ANALYSE||AN)return;
 try{VAC=VAC||new(window.AudioContext||window.webkitAudioContext)();}catch(e){ANALYSE=false;return;}
 VAC.resume().then(()=>{if(VAC.state!=='running'||AN)return;
  const src=VAC.createMediaElementSource(audio);AN=VAC.createAnalyser();AN.fftSize=2048;AN.smoothingTimeConstant=.5;MG=VAC.createGain();
  src.connect(AN);AN.connect(MG);MG.connect(VAC.destination);FD=new Uint8Array(AN.frequencyBinCount);applyVol();dbg('analyser connected');}).catch(()=>{});}
addEventListener('pointerdown',connectViz,{capture:true});addEventListener('keydown',connectViz,{capture:true});
function bandVals(nb){if(!AN||!VAC||VAC.state!=='running')return null;AN.getByteFrequencyData(FD);const out=new Array(nb);let prev=4;
 for(let k=0;k<nb;k++){const e=Math.max(prev+1,Math.round(Math.pow(600,(k+1)/nb)));let m=0;for(let b=prev;b<e&&b<FD.length;b++)if(FD[b]>m)m=FD[b];prev=e;
  out[k]=Math.max(0,Math.min(1,(m-80)/160*(1+.9*k/nb)));}return out;}
function volHTML(){return `<div class="vw vin ${IOS?'off':''}" id="volw"><canvas id="vz"></canvas></div>`;}
function drawVol(){const w=$('#volw'),c=$('#vz');if(!w||!c)return;const PX=3,cs=getComputedStyle(w),pw=w.clientWidth,ph=w.clientHeight;
 const W=Math.max(8,Math.floor(pw/PX)),H=Math.max(4,Math.floor(ph/PX));if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
 const x=c.getContext('2d'),st=getComputedStyle($('#phone')),lit=st.getPropertyValue('--lcd'),dm=st.getPropertyValue('--dm'),f=IOS?1:P.vol/10,nb=Math.floor(W/2),bv=isPlaying?bandVals(nb):null;x.clearRect(0,0,W,H);
 for(let i=0;i<nb;i++){const u=(i+.5)/nb,on=(IOS||P.vol>0)&&u<=f+.001;
  let a=bv?bv[i]:(isPlaying?(.35+.65*(.5+.5*Math.sin(vph*1.3+i*.55))*(.4+.6*vlev[i%40])):.3);if(bv&&a<.04)a=.04;
  const hh=on?Math.max(1,Math.round(a*H)):1;x.fillStyle=on?lit:dm;x.globalAlpha=on?1:.45;x.fillRect(i*2,H-hh,1,hh);}
 x.globalAlpha=1;}
setInterval(()=>{if(document.hidden||!isPlaying)return;vph+=.25;for(let i=0;i<40;i++)vlev[i]=Math.random();drawVol();},50);
function setVol(v){P.vol=Math.max(0,Math.min(10,v));lsSet('rc_vol',P.vol);applyVol();drawVol();}

/* ---------- skip icon ---------- */
function skipIcon(d){const pt=a=>{const t=a*Math.PI/180;return [12+9*Math.sin(t),12-9*Math.cos(t)]},e=pt(330),sx=d,a0=pt(30),
  tx=Math.cos(330*Math.PI/180),ty=Math.sin(330*Math.PI/180),tip=[e[0]+tx*4.2,e[1]+ty*4.2],n=[-ty,tx],b1=[e[0]-tx*.6+n[0]*3.4,e[1]-ty*.6+n[1]*3.4],b2=[e[0]-tx*.6-n[0]*3.4,e[1]-ty*.6-n[1]*3.4];
  const px=(arr,ox)=>arr.map(([x,y])=>`<rect x="${ox+x*2}" y="${8+y*2}" width="2" height="2"/>`).join('');
  const D1=[[1,0],[0,1],[1,1],[1,2],[1,3],[0,4],[1,4],[2,4]],D0=[[0,0],[1,0],[2,0],[0,1],[2,1],[0,2],[2,2],[0,3],[2,3],[0,4],[1,4],[2,4]];
  return `<svg viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges"><g transform="${sx<0?'translate(24 0) scale(-1 1)':''}" fill="none" stroke="currentColor" stroke-width="2"><path d="M ${a0[0].toFixed(2)} ${a0[1].toFixed(2)} A 9 9 0 1 1 ${e[0].toFixed(2)} ${e[1].toFixed(2)}"/></g><g transform="${sx<0?'translate(24 0) scale(-1 1)':''}"><polygon stroke="none" points="${tip.join(',')} ${b1.join(',')} ${b2.join(',')}"/></g>${px(D1,6)}${px(D0,12)}</svg>`;}

/* ---------- render ---------- */
function covHTML(){const a=album;
 if(a._gacha){const cs=(a._covers||[]).slice(0,4);return `<div class="cov mos" data-a="cov">${[0,1,2,3].map(i=>cs[i]?`<img src="${esc(cs[i])}" alt="" onerror="this.outerHTML='<i></i>'">`:'<i></i>').join('')}</div>`;}
 return `<div class="cov ${a.cover?'':'nocov'}" data-t="${esc(a.title)}" data-a="cov">${a.cover?`<img src="${location.origin}${esc(a.cover)}" alt="" onerror="this.parentNode.classList.add('nocov');this.remove()">`:''}</div>`;}
function playerHTML(){const a=album,t=ttl(),n=a.tracks.length,tot=totT(),f=tot?Math.min(39,Math.round(curT()/tot*40)):0;
 const sub=a._gacha?[t.artist,t.albumTitle].filter(Boolean).join(' · '):(a.artist||'');
 const vib=a._gacha?`<span class="ic">${a.vibe.map(x=>iconImg(x,18)).join('')}</span>`:`<span>${esc(a.title).toUpperCase()}</span>`;
 const st=pendingResume?'TAP PLAY':isPlaying?'&#9654; PLAY':'&#10073;&#10073; PAUSE',tn=String(t.title||'');
 return `<div class="hd"><b data-a="back" style="cursor:pointer">&#9664; LIB</b><div class="r">${album._cardLink?`<button class="ctag ${cardMsg?'on':''}" data-a="card">${cardMsg||'CARD'}</button>`:''}${palsHTML()}</div></div>
<div class="pdisp">${covHTML()}<div class="lcd" id="lcd1"><i class="sw"></i><div class="l1"><span>TRK ${pad(currentTrack+1)}/${pad(n)}</span><span id="st">${st}</span></div><div class="tt ${tn.length>14?'sm':''}">${esc(tn).toUpperCase()}</div><div class="l3">${esc(sub).toUpperCase()}</div></div></div>
<div class="lcd lc2" style="margin-top:10px"><div><div class="big"><span id="bt">${mm(curT())}</span><small id="btt">/${mm(tot)}</small></div><div class="l1">${vib}</div>${volHTML()}</div><div><canvas id="bot" width="16" height="12" data-a="lopen" aria-label="Edit your buddy"></canvas></div></div>
<div class="seekrow"><button class="sk" data-a="m10" aria-label="Back 10 seconds">${skipIcon(-1)}</button><div class="dots" id="pb">${Array.from({length:40},(_,i)=>`<i class="${i<f?'f':i===f?'h':''}"></i>`).join('')}</div><button class="sk" data-a="p10" aria-label="Forward 10 seconds">${skipIcon(1)}</button></div>
<div class="keys" style="margin-top:12px"><button class="key ${shuffleOn?'on':''}" data-a="shuf"><i></i>Shuf</button><button class="key" data-a="prev"><i></i>&#9664;&#9664;</button><button class="key ac" data-a="pp" style="flex:1.5"><i></i>${isPlaying?'&#10073;&#10073; Pause':'&#9654; Play'}</button><button class="key" data-a="next"><i></i>&#9654;&#9654;</button><button class="key ${loopMode?'on':''}" data-a="rep"><i></i>Rep ${REP[loopMode]}</button></div>
<div id="tl"></div>`;}

/* ---------- ratings (Spin mixes) — same localStorage keys as before so the batch flush keeps working ---------- */
function trackKeys(t){const parts=String(t.url).split('/'),albumId=parts[parts.length-2],file=parts[parts.length-1];return {albumId,file,key:`pending:${albumId}:${file}:${album.mood}:${album.setting}`};}
function rkey(i){if(P.rate[i])return P.rate[i];let pend=null;try{pend=JSON.parse(localStorage.getItem(trackKeys(album.tracks[i]).key));}catch(e){}
 const m=pend?.mood_rating??3,s=pend?.setting_rating??3;return P.rate[i]={m,s,bm:m,bs:s,pend:!!pend};}
function ratedChip(i){const r=P.rate[i]||rkey(i);return r.pend?r.m+'&middot;'+r.s:'RATE';}
function tlHTML(){const a=album,isMix=!!a._gacha;return a.tracks.map((t,i)=>{const open=P.open===i,r=isMix?rkey(i):null;
 let h=`<div class="tr ${i===currentTrack?'on':''}" data-a="trk" data-i="${i}"><b>${pad(i+1)}</b><div class="nm"><span>${esc(t.title).toUpperCase()}</span>${isMix&&t.artist?`<small>${esc(t.artist).toUpperCase()}${t.albumTitle?' &middot; '+esc(t.albumTitle).toUpperCase():''}</small>`:''}</div><span>${t.duration?mm(t.duration):''}</span>${isMix?`<button class="rt ${open?'open':''} ${r.pend?'pd':''}" data-a="edit" data-i="${i}">${ratedChip(i)}</button>`:'<span></span>'}</div>`;
 if(isMix&&open){const q=r,mo=a.mood,se=a.setting,nochg=q.m===q.bm&&q.s===q.bs;
  const row=(k,ic,lab,val,base,sel)=>`<div class="rr"><div class="rl"><div class="rn">${iconImg(ic,16)}<span>${lab} <b>${esc(val).toUpperCase()}</b></span></div></div><div class="pips">${[1,2,3,4,5].map(v=>`<button class="pip ${v===sel&&sel!==base?'on':v===base?'b':''}" data-a="rate" data-k="${k}" data-v="${v}">${v}</button>`).join('')}</div></div>`;
  h+=`<div class="ed">${row('m',mo,'MOOD',mo,q.bm,q.m)}${row('s',se,'SETTING',se,q.bs,q.s)}<div class="ef"><span class="pend2"></span><button class="eb" data-a="ereset">RESET</button><button class="eb ac" data-a="esave" ${nochg?'disabled':''}>${q.pend?'UPDATE':'SAVE'}</button></div></div>`;}
 return h;}).join('');}
function render(keepScroll){if(!album)return;const tl=$('#tl'),sc=tl?tl.scrollTop:0;$('#phone').classList.toggle('playing',isPlaying);$('#phone').style.setProperty('--bpm','.6s');
 $('#app').innerHTML=playerHTML();$('#tl').innerHTML=tlHTML();if(keepScroll)$('#tl').scrollTop=sc;drawVol();{const fr=isPlaying?buddy.play:buddy.pause;drawBuddy($('#bot'),fr[bfr%fr.length]);}}
function upd(){const tot=totT(),f=tot?Math.min(39,Math.round(curT()/tot*40)):0,pb=$('#pb');if(!pb)return;
 pb.querySelectorAll('i').forEach((e,i)=>e.className=i<f?'f':i===f?'h':'');const bt=$('#bt');if(bt)bt.textContent=mm(curT());const bb=$('#btt');if(bb)bb.textContent='/'+mm(tot);}
function showError(msg){let e=$('#err');if(!e){e=document.createElement('div');e.id='err';e.className='st-err';$('#phone').appendChild(e);}e.innerHTML=`<b>ERROR</b><span>${esc(msg)}</span><button class="key" data-a="back" style="flex:none;width:160px">&#9664; Library</button>`;e.className='st-err on';}

/* ---- buddy (per-account animated pixel pet) ---- */
const BW=16,BH=12,MAXF=4;
const SPR={
 ROBOT:['..XXXXXXXX..','.X........X.','X..XX..XX..X','X..XX..XX..X','X..........X','X.XXXXXXXX.X','.X........X.','..XXXXXXXX..'],
 GHOST:['..XXXXXX..','.X......X.','X..X..X..X','X..X..X..X','X........X','X........X','X........X','X.X.XX.X.X','XX.XXXX.XX'],
 CAT:['.X........X.','XXX......XXX','X.XXXXXXXX.X','X..........X','X..XX..XX..X','X..XX..XX..X','X....XX....X','.X........X.','..XXXXXXXX..'],
 ALIEN:['..XXXXXXX..','.X.......X.','X.XXX.XXX.X','X.XXX.XXX.X','X.........X','.X.......X.','..X.....X..','...XXXXX...','..X.....X..']};
const EXTRA={
 INVADER:{play:[['..X.....X..','...X...X...','..XXXXXXX..','.XX.XXX.XX.','XXXXXXXXXXX','X.XXXXXXX.X','X.X.....X.X','...XX.XX...'],['..X.....X..','X..X...X..X','X.XXXXXXX.X','XXX.XXX.XXX','XXXXXXXXXXX','.XXXXXXXXX.','..X.....X..','.X.......X.']]},
 BLOB:{play:[['....XXXX....','..XX....XX..','.X........X.','X..X....X..X','X..........X','.XXXXXXXXXX.'],['............','....XXXX....','.XXX....XXX.','X..X....X..X','X..........X','XXXXXXXXXXXX']]},
 BUNNY:{play:[['.X.....X.','X.X...X.X','X.X...X.X','X.XXXXX.X','.X.....X.','X..X.X..X','X.......X','X...X...X','.X.....X.','..XXXXX..'],['.X.....X.','X.X...X.X','X.X...X.X','X.XXXXX.X','.X.....X.','X.......X','X..X.X..X','X...X...X','.X.....X.','..XXXXX..']]},
 CASSETTE:{play:[cas(0),cas(1)]}};
function cas(f){const r=['XXXXXXXXXXXXXX','X............X','X.XXX....XXX.X','X.X.X....X.X.X','X.XXX....XXX.X','X............X','X..XXXXXXXX..X','X..X......X..X','XXXXXXXXXXXXXX'].map(x=>[...x]);if(f){r[3][3]='X';r[3][10]='X';}return r.map(x=>x.join(''));}
const blank=()=>Array.from({length:BH},()=>Array(BW).fill(0));
function mk(rows,dy){const g=blank(),h=rows.length,w=rows[0].length,x0=Math.floor((BW-w)/2),y0=Math.floor((BH-h)/2)+dy;rows.forEach((r,y)=>[...r].forEach((c,x)=>{const gx=x0+x,gy=y0+y;if(c==='X'&&gx>=0&&gx<BW&&gy>=0&&gy<BH)g[gy][gx]=1;}));return g;}
function preset(n){if(EXTRA[n]){const e=EXTRA[n],z2=g=>{g[1][13]=1;g[0][14]=1;g[0][13]=1;return g;};return {name:n,fps:3,play:e.play.map(r=>mk(r,0)),pause:[z2(mk(e.play[0],1)),mk(e.play[0],1)]};}const s=SPR[n],z=g=>{g[1][13]=1;g[0][14]=1;g[0][13]=1;return g;};return {name:n,fps:3,play:[mk(s,0),mk(s,-1)],pause:[z(mk(s,1)),mk(s,1)]};}
const PRES=['ROBOT','GHOST','CAT','ALIEN','INVADER','BLOB','BUNNY','CASSETTE'];
const clone=o=>JSON.parse(JSON.stringify(o));
let buddy=lsGet('rc_buddy',null)||preset('ROBOT');
const LAB={open:false,d:null,st:'play',fr:0,mir:true,paint:1};
let bfr=0;
function drawBuddy(cv,g){if(!cv)return;const x=cv.getContext('2d');x.clearRect(0,0,BW,BH);x.fillStyle=getComputedStyle($('#phone')).getPropertyValue('--lcd');for(let y=0;y<BH;y++)for(let i=0;i<BW;i++)if(g[y][i])x.fillRect(i,y,1,1);}
(function loop(){if(!document.hidden){bfr++;const fr=(isPlaying?buddy.play:buddy.pause);drawBuddy($('#bot'),fr[bfr%fr.length]);
 if(LAB.open){const f=LAB.d[LAB.st];drawBuddy($('#lprev'),f[bfr%f.length]);}}setTimeout(loop,1000/(LAB.open?LAB.d.fps:buddy.fps));})();
/* ---- buddy lab (builder) ---- */
function openLab(){LAB.d=clone(buddy);LAB.st='play';LAB.fr=0;LAB.open=true;let el=$('#lab');if(!el){el=document.createElement('div');el.id='lab';$('#phone').appendChild(el);}el.className='on';renderLab();}
function closeLab(){LAB.open=false;$('#lab').className='';}
function renderLab(){const d=LAB.d,fs=d[LAB.st],n=fs.length;
 $('#lab').innerHTML=`<div class="hd"><b>BUDDY LAB</b><button class="x" data-a="lclose" aria-label="Close">X</button></div>
 <div class="lcd lp"><i class="sw"></i><canvas id="lprev" width="16" height="12"></canvas><div><div class="l1"><span>PREVIEW</span></div><div class="tt" style="font-size:26px">${d.name.toUpperCase()}</div><div class="l3">${LAB.st.toUpperCase()} &middot; ${n} FR &middot; ${d.fps} FPS</div></div></div>
 <div class="lab" style="margin-top:12px">ANIMATION</div>
 <div class="keys" style="margin-top:5px"><button class="key ${LAB.st==='play'?'on':''}" data-a="lst" data-s="play"><i></i>Playing</button><button class="key ${LAB.st==='pause'?'on':''}" data-a="lst" data-s="pause"><i></i>Paused</button></div>
 <div class="keys fr">${fs.map((f,i)=>`<button class="key ${i===LAB.fr?'on':''}" data-a="lfr" data-i="${i}"><i></i>${i+1}</button>`).join('')}${n<MAXF?'<button class="key sm" data-a="ladd">+</button>':''}</div>
 <canvas id="lgrid" width="${BW*24}" height="${BH*24}"></canvas>
 <div class="hint">tap or drag to draw &middot; start on a lit pixel to erase &middot; previous frame shows as a ghost</div>
 <div class="keys fr"><button class="key ${LAB.mir?'on':''}" data-a="lmir"><i></i>Mirror</button><button class="key" data-a="lcopy"><i></i>Copy prev</button><button class="key" data-a="lclr"><i></i>Clear</button><button class="key" data-a="ldel"><i></i>Del frame</button></div>
 <div class="keys fr"><button class="key" data-a="lslow"><i></i>Slower</button><button class="key" data-a="lfast"><i></i>Faster</button></div>
 <div class="lab" style="margin-top:14px">START FROM</div>
 <div class="keys fr">${PRES.slice(0,4).map(k=>`<button class="key" data-a="lpre" data-n="${k}"><i></i>${k}</button>`).join('')}</div><div class="keys fr">${PRES.slice(4).map(k=>`<button class="key" data-a="lpre" data-n="${k}"><i></i>${k}</button>`).join('')}</div>
 <div class="keys fr" style="margin-top:14px"><button class="key" data-a="lcancel"><i></i>Cancel</button><button class="key ac" data-a="lsave" style="flex:2"><i></i>Save to account</button></div>
 <div class="hint">your buddy is saved to your account and follows you to every device</div>`;
 drawGrid();bindGrid();}
function drawGrid(){const cv=$('#lgrid');if(!cv)return;const x=cv.getContext('2d'),c=24,st=getComputedStyle($('#phone')),ac=st.getPropertyValue('--ac'),pn=st.getPropertyValue('--pn'),ln=st.getPropertyValue('--ln'),dm=st.getPropertyValue('--dm'),fs=LAB.d[LAB.st],g=fs[LAB.fr],pv=LAB.fr>0?fs[LAB.fr-1]:null;
 x.clearRect(0,0,cv.width,cv.height);for(let y=0;y<BH;y++)for(let i=0;i<BW;i++){x.fillStyle=(i+y)%2?'#0000':'#ffffff06';x.fillRect(i*c,y*c,c,c);
  if(pv&&pv[y][i]&&!g[y][i]){x.fillStyle=dm;x.globalAlpha=.3;x.fillRect(i*c+4,y*c+4,c-8,c-8);x.globalAlpha=1;}
  if(g[y][i]){x.fillStyle=ac;x.fillRect(i*c+1,y*c+1,c-2,c-2);}}
 x.strokeStyle=ln;x.lineWidth=1;x.beginPath();for(let i=0;i<=BW;i++){x.moveTo(i*c+.5,0);x.lineTo(i*c+.5,BH*c);}for(let y=0;y<=BH;y++){x.moveTo(0,y*c+.5);x.lineTo(BW*c,y*c+.5);}x.stroke();}
function bindGrid(){const cv=$('#lgrid');let down=false;
 const cell=e=>{const r=cv.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/r.width*BW),Math.floor((e.clientY-r.top)/r.height*BH)];};
 const put=(x,y)=>{if(x<0||y<0||x>=BW||y>=BH)return;const g=LAB.d[LAB.st][LAB.fr];g[y][x]=LAB.paint;if(LAB.mir)g[y][BW-1-x]=LAB.paint;};
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);down=true;const [x,y]=cell(e);LAB.paint=LAB.d[LAB.st][LAB.fr][y]&&LAB.d[LAB.st][LAB.fr][y][x]?0:1;put(x,y);drawGrid();tick(LAB.paint?1500:900,.01,.015);};
 cv.onpointermove=e=>{if(!down)return;const [x,y]=cell(e);put(x,y);drawGrid();};cv.onpointerup=cv.onpointercancel=()=>{down=false;};}
function labAct(a,b){const d=LAB.d,fs=d[LAB.st];
 if(a==='lclose'||a==='lcancel'){closeLab();return;}
 if(a==='lsave'){buddy=clone(LAB.d);closeLab();lcdMsg('SAVING','BUDDY');saveBuddy(buddy).then(ok=>lcdMsg(ok?'BUDDY SAVED':'SAVED HERE',ok?'ON YOUR ACCOUNT':'NOT SYNCED YET'));return;}
 if(a==='lst'){LAB.st=b.dataset.s;LAB.fr=0;}
 else if(a==='lfr')LAB.fr=+b.dataset.i;
 else if(a==='ladd'){if(fs.length<MAXF){fs.push(clone(fs[LAB.fr]));LAB.fr=fs.length-1;}}
 else if(a==='ldel'){if(fs.length>1){fs.splice(LAB.fr,1);LAB.fr=Math.max(0,LAB.fr-1);}}
 else if(a==='lclr')fs[LAB.fr]=blank();
 else if(a==='lcopy'){if(LAB.fr>0)fs[LAB.fr]=clone(fs[LAB.fr-1]);}
 else if(a==='lmir')LAB.mir=!LAB.mir;
 else if(a==='lslow')d.fps=Math.max(1,d.fps-1);else if(a==='lfast')d.fps=Math.min(8,d.fps+1);
 else if(a==='lpre'){const p=preset(b.dataset.n);LAB.d=p;LAB.fr=0;}
 renderLab();}

/* ---------- album loading ---------- */
function vibeOf(pl){return [pl.mood,pl.speed,pl.setting].filter(Boolean);}
async function loadAlbum(){
 const raw=sessionStorage.getItem('gachaPlaylist');
 if(raw&&location.pathname.indexOf('/play/gacha')===0){
  try{const pl=JSON.parse(raw);sessionStorage.removeItem('gachaPlaylist');
   const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):'';
   album={title:pl.name,artist:[pl.mood,pl.speed,pl.setting].map(cap).join(' · '),cover:null,mood:pl.mood||'',setting:pl.setting||'',vibe:vibeOf(pl),
    tracks:pl.tracks.map(t=>({title:t.title,url:t.url,duration:t.duration||0,artist:t.artist,albumTitle:t.albumTitle})),_gacha:true,_covers:pl.covers||[]};
   dbg(`gacha playlist loaded: "${album.title}" (${album.tracks.length} tracks)`);return true;}
  catch(e){dbg('gacha playlist parse error: '+e.message);}}
 const id=getAlbumId();if(!id||id==='gacha'){showError('No album specified.');return false;}
 // /api/card returns your own copy if you have one, otherwise the card owner's (streamed through the server)
 const from=new URLSearchParams(location.search).get('from');
 try{const res=await fetch(`${location.origin}/api/card/${id}${from?`?from=${encodeURIComponent(from)}`:''}`);if(!res.ok)throw new Error(`Album "${id}" not found.`);const card=await res.json();album=card.album;album._from=card.from||null;
  if(!album.tracks||!album.tracks.length)throw new Error('This album has no tracks.');
  album._artist=album.artist;album.artist=[album.artist,album.year].filter(Boolean).join(' \xB7 ');}
 catch(e){showError(e.message);return false;}
 if(!album._from&&'serviceWorker' in navigator&&navigator.serviceWorker.controller){navigator.serviceWorker.controller.postMessage({type:'CACHE_ALBUM',albumId:id,tracks:album.tracks.map(t=>({file:t.file})),cover:true});}
 return true;}

/* ---------- playback ---------- */
function startMusicPlayback(){if(!album)return;applyVol();audio.play().then(()=>setPlaying(true)).catch(e=>{dbg(`autoplay blocked: ${e.name}`);markStalled();});}
let _nextTrackPreloaded=false,_preloadedIndex=null,_advanceTimer=null,_heartbeatTimer=null;
function loadTrack(index,autoPlay=false){
 if(!album||index<0||index>=album.tracks.length)return;
 lgSend(true,LG.how==='auto'?'ended':'skipped');
 currentTrack=index;_nextTrackPreloaded=false;_preloadedIndex=null;
 if(_advanceTimer){clearTimeout(_advanceTimer);_advanceTimer=null;}if(_heartbeatTimer){clearTimeout(_heartbeatTimer);_heartbeatTimer=null;}
 audio.oncanplay=null;audio.src=`${location.origin}${album.tracks[index].url}`;applyVol();audio.load();
 if(autoPlay){let started=false;const tryPlay=src=>{if(started)return;started=true;audio.oncanplay=null;
   audio.play().then(()=>setPlaying(true)).catch(e=>{dbg(`play() rejected via ${src}: ${e.name}`);markStalled();});};
  audio.oncanplay=()=>tryPlay('canplay');setTimeout(()=>tryPlay('timeout-1500'),1500);}
 P.open=-1;render(true);const row=$('#tl .tr.on');if(row)row.scrollIntoView({behavior:'smooth',block:'nearest'});
 updateMediaSession();lgOpen();}
function setPlaying(state){isPlaying=state;if(state)pendingResume=false;
 if('mediaSession' in navigator)navigator.mediaSession.playbackState=state?'playing':'paused';
 if(state)_startMsKeepAlive();else _stopMsKeepAlive();render(true);}
function togglePlay(){if(!album)return;_startKeepalive();
 if(isPlaying){audio.pause();setPlaying(false);}else{audio.play().then(()=>setPlaying(true)).catch(e=>dbg(`togglePlay failed: ${e.name}`));}}
function markStalled(){pendingResume=true;if(isPlaying){isPlaying=false;}if('mediaSession' in navigator)navigator.mediaSession.playbackState='paused';render(true);}
function attemptResume(){if(!pendingResume)return;pendingResume=false;audio.play().then(()=>setPlaying(true)).catch(e=>{dbg(`attemptResume failed: ${e.name}`);markStalled();});}

/* ---------- shuffle / loop ---------- */
function buildShuffleQueue(s){const a=Array.from({length:album.tracks.length},(_,i)=>i);for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
 const si=a.indexOf(s);if(si>0){a.splice(si,1);a.unshift(s);}shuffleQueue=a;shufflePos=0;}
const nextShuffleTrack=()=>{shufflePos=(shufflePos+1)%shuffleQueue.length;return shuffleQueue[shufflePos];};
const prevShuffleTrack=()=>{shufflePos=(shufflePos-1+shuffleQueue.length)%shuffleQueue.length;return shuffleQueue[shufflePos];};

/* ---------- Android keepalive ---------- */
let _keepaliveEl=null;
function _startKeepalive(){if(_keepaliveEl)return;try{_keepaliveEl=new Audio('/silent.mp3');_keepaliveEl.loop=true;_keepaliveEl.volume=.001;const p=_keepaliveEl.play();if(p)p.catch(()=>{_keepaliveEl=null;});}catch(e){_keepaliveEl=null;}}

/* ---------- preload + gapless-ish advance ---------- */
function _preloadNextTrack(index){if(index==null||index<0||!album.tracks[index])return;if(_preloadedIndex===index)return;_preloadedIndex=index;
 fetch(`${location.origin}${album.tracks[index].url}`).catch(()=>{});}
function _getNextIndex(){if(loopMode===2)return currentTrack;if(shuffleOn)return nextShuffleTrack();if(currentTrack<album.tracks.length-1)return currentTrack+1;if(loopMode===1)return 0;return -1;}
function _advanceTrack(){const next=_getNextIndex();if(next===-1){setPlaying(false);audio.currentTime=0;upd();return;}_nextTrackPreloaded=false;loadTrack(next,true);}
const MAX_HEARTBEAT_MS=8000;
function _scheduleAdvance(remaining){
 if(_advanceTimer){clearTimeout(_advanceTimer);_advanceTimer=null;}if(_heartbeatTimer){clearTimeout(_heartbeatTimer);_heartbeatTimer=null;}
 if(!remaining||!isFinite(remaining)||remaining<0)return;
 if(remaining<=20)_preloadNextTrack(peekNext());
 if(remaining<=.5){const next=_getNextIndex();if(next===-1)return;_nextTrackPreloaded=true;loadTrack(next,true);}
 else if(remaining<=8.5){const delay=Math.max(0,(remaining-.5)*1000);_advanceTimer=setTimeout(()=>{if(!isPlaying)return;const next=_getNextIndex();if(next===-1)return;_nextTrackPreloaded=true;loadTrack(next,true);},delay);}
 else{const hb=Math.min(MAX_HEARTBEAT_MS,Math.floor(remaining/3*1000));_heartbeatTimer=setTimeout(()=>{if(!isPlaying||!audio.duration)return;_scheduleAdvance(audio.duration-audio.currentTime);},hb);}}
// look at the next index WITHOUT consuming the shuffle queue (the original code advanced the queue while preloading)
function peekNext(){if(loopMode===2)return currentTrack;if(shuffleOn)return shuffleQueue[(shufflePos+1)%shuffleQueue.length];if(currentTrack<album.tracks.length-1)return currentTrack+1;if(loopMode===1)return 0;return -1;}

/* ---------- listening log (feeds the year-end wrapped) ----------
   Counts seconds actually heard (seeks and pauses don't add time) and reports each listen to /api/plays. A listen is
   re-reported as it grows (at the play threshold, then every minute, then when it ends); the server upserts by id, so
   retries are harmless. Unsent reports wait in localStorage. */
const LG={cur:null,how:'launch',sess:'',q:(()=>{try{return JSON.parse(localStorage.getItem('rc_plays_q'))||[];}catch(e){return[];}})()};
const lgSave=()=>{try{localStorage.setItem('rc_plays_q',JSON.stringify(LG.q.slice(-200)));}catch(e){}};
const lgId=()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2,12);
LG.sess=lgId();
const LGDEV=/iPhone|iPad|iPod/.test(navigator.userAgent)?'ios':/Android/.test(navigator.userAgent)?'android':'desktop';
function lgOpen(){LG.cur=null;if(!album||!album.tracks[currentTrack])return;
 const t=album.tracks[currentTrack],parts=String(t.url).split('/'),mix=!!album._gacha,how=LG.how;LG.how='auto';
 const pwa=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone;
 LG.cur={sec:0,sent:0,ct:audio.currentTime||0,counted:false,seeks:0,pauses:0,pauseSec:0,pa:0,restarts:0,bg:0,
  ev:{v:2,id:lgId(),t:Date.now(),tz:new Date().getTimezoneOffset(),sess:LG.sess,
  albumId:parts[parts.length-2]||album.id||'',file:decodeURIComponent(parts[parts.length-1]||''),
  album:mix?(t.albumTitle||''):album.title,artist:t.artist||album._artist||'',track:t.title||'',
  n:currentTrack+1,of:album.tracks.length,how,shuf:shuffleOn?1:0,loop:loopMode,vol:P.vol,dev:LGDEV,pwa:pwa?1:0,
  launch:window.RC_DEFER_PLAYER?'nfc':'web',who:window.RC_TOKEN||undefined,
  genre:album.genre||undefined,year:album.year?String(album.year):undefined,mood:mix?album.mood:undefined,setting:mix?album.setting:undefined,
  off:navigator.onLine===false?1:0,
  src:mix?'spin':album._from?'card':undefined,from:album._from&&album._from.name?String(album._from.name):undefined}};}
function lgAct(name,ref){lgPost({id:lgId(),t:Date.now(),tz:new Date().getTimezoneOffset(),act:name,ref:ref?String(ref).slice(0,200):undefined,sess:LG.sess});}
function lgPost(ev,beacon){const list=ev?[...LG.q.filter(x=>x.id!==ev.id),ev]:LG.q.slice();if(!list.length)return;LG.q=list;lgSave();
 const body=JSON.stringify({plays:list.slice(0,50)});
 if(beacon&&navigator.sendBeacon){try{if(navigator.sendBeacon('/api/plays',new Blob([body],{type:'application/json'})))return;}catch(e){}}
 fetch('/api/plays',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:body.length<60000})
  .then(r=>{if(!r.ok)throw 0;const sent=new Set(list.slice(0,50).map(x=>x.id));LG.q=LG.q.filter(x=>!sent.has(x.id));lgSave();if(LG.q.length)lgPost(null);}).catch(()=>{});}
// closing = this listen is over; end = 'ended' (ran out) or 'skipped' (the listener moved on). Early skips (1-5s) are kept so skip rates are real.
function lgSend(closing,end,beacon){const c=LG.cur;if(!c)return;
 if(closing){const rem=(audio.duration||0)-audio.currentTime;if(rem>0&&rem<1.5&&end!=='skipped')c.sec+=rem;}
 if(c.pa){c.pauseSec+=(Date.now()-c.pa)/1000;c.pa=Date.now();}
 if(c.sec>=(closing?1:5)&&(c.sec>c.sent||closing)){c.sent=c.sec;
  const r1=x=>Math.round(x*10)/10,dur=(audio.duration&&isFinite(audio.duration))?audio.duration:(album&&album.tracks[currentTrack]&&album.tracks[currentTrack].duration)||0;
  const ev={...c.ev,sec:r1(c.sec),dur:r1(dur),seeks:c.seeks,pauses:c.pauses,pauseSec:r1(c.pauseSec),restarts:c.restarts,bg:r1(c.bg)};
  if(closing&&end){ev.end=end;if(end==='skipped')ev.skipAt=r1(audio.currentTime||c.ct);}
  lgPost(ev,beacon);}
 if(closing)LG.cur=null;}
function lgTick(){const c=LG.cur;if(!c||audio.paused)return;const ct=audio.currentTime,d=ct-c.ct,dur=(audio.duration&&isFinite(audio.duration))?audio.duration:0;
 if(d>0&&d<2.5){c.sec+=d;if(document.visibilityState==='hidden')c.bg+=d;}
 else if(audio.loop&&dur&&c.ct>dur-3&&ct<3){lgSend(true,'ended');LG.how='loop';lgOpen();if(LG.cur)LG.cur.ct=ct;return;}   // repeat-one: each lap is its own listen
 c.ct=ct;
 if(!c.counted&&c.sec>=Math.min(30,(dur||60)/2)){c.counted=true;lgSend();}else if(c.sec-c.sent>=60)lgSend();}
audio.addEventListener('timeupdate',lgTick);
audio.addEventListener('pause',()=>{const c=LG.cur;if(c&&!audio.ended&&!c.pa&&c.sec>.5){c.pauses++;c.pa=Date.now();}});
audio.addEventListener('playing',()=>{const c=LG.cur;if(c&&c.pa){c.pauseSec+=(Date.now()-c.pa)/1000;c.pa=0;}});
audio.addEventListener('seeked',()=>{const c=LG.cur;if(c&&c.sec>.5)c.seeks++;});
audio.addEventListener('ended',()=>{const c=LG.cur;if(c&&audio.duration&&isFinite(audio.duration)&&c.ct<audio.duration)c.sec+=audio.duration-c.ct;lgSend(true,'ended');});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')lgSend(false,null,true);});
addEventListener('pagehide',()=>lgSend(false,null,true));
if(LG.q.length)setTimeout(()=>lgPost(null),3000);
audio.addEventListener('timeupdate',upd);
audio.addEventListener('loadedmetadata',upd);
audio.addEventListener('playing',()=>{if(!album)return;setPlaying(true);if(audio.duration)_scheduleAdvance(audio.duration-audio.currentTime);});
audio.addEventListener('pause',()=>{if(document.visibilityState!=='visible')return;
 if(_advanceTimer){clearTimeout(_advanceTimer);_advanceTimer=null;}if(_heartbeatTimer){clearTimeout(_heartbeatTimer);_heartbeatTimer=null;}
 if(!pendingResume&&isPlaying)setPlaying(false);});
audio.addEventListener('stalled',markStalled);
audio.addEventListener('error',()=>{dbg(`ERROR code=${audio.error?.code}`);markStalled();});
audio.addEventListener('waiting',()=>{setTimeout(()=>{if(audio.readyState<3&&!audio.paused)markStalled();},4000);});
audio.addEventListener('ended',_advanceTrack);

/* ---------- controls ---------- */
function prevAction(){if(audio.currentTime>3){if(LG.cur)LG.cur.restarts++;audio.currentTime=0;}else{LG.how='prev';if(shuffleOn){loadTrack(prevShuffleTrack(),isPlaying);}else{loadTrack(currentTrack-1,isPlaying);}}}
function nextAction(){LG.how='next';if(shuffleOn){loadTrack(nextShuffleTrack(),isPlaying);}else if(currentTrack<album.tracks.length-1){loadTrack(currentTrack+1,isPlaying);}else if(loopMode===1){loadTrack(0,isPlaying);}else LG.how='auto';}
function skipBy(d){if(!audio.duration)return;audio.currentTime=Math.max(0,Math.min(audio.duration-.5,audio.currentTime+d));upd();}
document.addEventListener('keydown',e=>{if(!album||LAB.open)return;if(e.code==='Space'){e.preventDefault();attemptResume();togglePlay();}if(e.code==='ArrowRight')nextAction();if(e.code==='ArrowLeft')prevAction();});

/* ---------- screen lock recovery ---------- */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||!album)return;
 if(VAC&&VAC.state==='suspended')VAC.resume().catch(()=>{});
 if(isPlaying&&audio.paused){audio.play().then(()=>{setPlaying(true);if(audio.duration)_scheduleAdvance(audio.duration-audio.currentTime);}).catch(()=>markStalled());}
 else if(isPlaying&&!audio.paused&&audio.duration){const rem=audio.duration-audio.currentTime;if(rem<=.5){_advanceTrack();return;}_scheduleAdvance(rem);}
 upd();});

/* ---------- MediaSession ---------- */
let _msLast=0;const _msDebounce=fn=>()=>{const n=Date.now();if(n-_msLast<300)return;_msLast=n;fn();};
function updateMediaSession(){if(!('mediaSession' in navigator)||!album)return;const t=ttl();
 const meta={title:t.title,artist:album._gacha?(t.artist||''):(album.artist||''),album:album._gacha?(t.albumTitle||album.title||''):(album.title||'')};
 if(album.cover)meta.artwork=[{src:location.origin+album.cover,sizes:'500x500',type:'image/jpeg'}];
 navigator.mediaSession.metadata=new MediaMetadata(meta);navigator.mediaSession.playbackState=isPlaying?'playing':'paused';
 navigator.mediaSession.setActionHandler('play',_msDebounce(()=>{pendingResume=false;audio.play().then(()=>setPlaying(true)).catch(()=>markStalled());}));
 navigator.mediaSession.setActionHandler('pause',_msDebounce(()=>{if(!isPlaying)return;audio.pause();setPlaying(false);}));
 navigator.mediaSession.setActionHandler('previoustrack',_msDebounce(()=>{if(audio.currentTime>3){if(LG.cur)LG.cur.restarts++;audio.currentTime=0;}else{LG.how='prev';loadTrack(currentTrack-1,isPlaying);}}));
 navigator.mediaSession.setActionHandler('nexttrack',_msDebounce(()=>{LG.how='next';loadTrack(currentTrack+1,isPlaying);}));
 navigator.mediaSession.setActionHandler('seekto',d=>{if(d.seekTime!==undefined)audio.currentTime=d.seekTime;});}
let _msKeepAliveTimer=null;
function _startMsKeepAlive(){if(_msKeepAliveTimer)return;_msKeepAliveTimer=setInterval(()=>{if(!isPlaying||!('mediaSession' in navigator))return;navigator.mediaSession.playbackState='playing';},15000);}
function _stopMsKeepAlive(){if(_msKeepAliveTimer){clearInterval(_msKeepAliveTimer);_msKeepAliveTimer=null;}}

/* ---------- per-account buddy (server-side, cached locally) ---------- */
function saveBuddy(b){lsSet('rc_buddy',b);return fetch('/api/buddy',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.ok).catch(()=>false);}
function loadBuddy(){fetch('/api/buddy').then(r=>r.ok?r.json():null).then(b=>{if(b&&b.play&&b.pause){buddy=b;lsSet('rc_buddy',b);}}).catch(()=>{});}


/* ---------- input ---------- */
document.addEventListener('pointerdown',e=>{
 const vw=e.target.closest('#volw');if(vw&&!IOS){vw.setPointerCapture(e.pointerId);
  const set=ev=>{const r=vw.getBoundingClientRect();const v=Math.max(0,Math.min(10,Math.round((ev.clientX-r.left-6)/(r.width-12)*10)));if(v!==P.vol)setVol(v);};set(e);
  const up=()=>{vw.removeEventListener('pointermove',set);vw.removeEventListener('pointerup',up);vw.removeEventListener('pointercancel',up);};vw.addEventListener('pointermove',set);vw.addEventListener('pointerup',up);vw.addEventListener('pointercancel',up);return;}
 const pb=e.target.closest('#pb');if(pb){pb.setPointerCapture(e.pointerId);
  const seek=ev=>{if(!audio.duration)return;const r=pb.getBoundingClientRect();audio.currentTime=Math.max(0,Math.min(audio.duration-.5,(ev.clientX-r.left)/r.width*audio.duration));upd();};seek(e);
  const up=()=>{pb.removeEventListener('pointermove',seek);pb.removeEventListener('pointerup',up);pb.removeEventListener('pointercancel',up);};pb.addEventListener('pointermove',seek);pb.addEventListener('pointerup',up);pb.addEventListener('pointercancel',up);}});
const rerenderTL=()=>{const tl=$('#tl'),sc=tl.scrollTop;tl.innerHTML=tlHTML();tl.scrollTop=sc;};
document.addEventListener('click',e=>{
 const pb=e.target.closest('.pals button');if(pb){applyPal(+pb.dataset.pal,true);return;}
 const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
 if(a==='lopen'){tick(1300,.03);openLab();return;}if(a[0]==='l'&&LAB.open){tick(1300,.03);labAct(a,b);return;}
 if(a==='back'){location.href='/';return;}
 if(a==='card'){writeCard();return;}
 if(!album)return;
 if(a==='pp'){attemptResume();togglePlay();}
 else if(a==='cov'){attemptResume();}
 else if(a==='next')nextAction();else if(a==='prev')prevAction();
 else if(a==='shuf'){shuffleOn=!shuffleOn;if(shuffleOn)buildShuffleQueue(currentTrack);render(true);}
 else if(a==='rep'){loopMode=(loopMode+1)%3;audio.loop=loopMode===2;render(true);}
 else if(a==='m10')skipBy(-10);else if(a==='p10')skipBy(10);
 else if(a==='trk'){LG.how='pick';loadTrack(+b.dataset.i,true);}
 else if(a==='edit'){const i=+b.dataset.i;P.open=P.open===i?-1:i;if(P.open===i)rkey(i);rerenderTL();}
 else if(a==='rate'){const q=rkey(P.open);q[b.dataset.k]=+b.dataset.v;rerenderTL();}
 else if(a==='ereset'){const q=rkey(P.open);q.m=q.bm;q.s=q.bs;rerenderTL();}
 else if(a==='esave'){const i=P.open,q=rkey(i),k=trackKeys(album.tracks[i]);
  try{localStorage.setItem(k.key,JSON.stringify({mood_rating:q.m,setting_rating:q.s,mood:album.mood,setting:album.setting,albumId:k.albumId,file:k.file}));}catch(err){}
  q.bm=q.m;q.bs=q.s;q.pend=true;P.open=-1;rerenderTL();lcdMsg('SAVED','NEXT BATCH');}
});

/* ---------- album card: write this album's link onto an NFC card (Android), or copy it ---------- */
let cardMsg='',cardT=null;
function cardSay(t,hold){cardMsg=t;const b=document.querySelector('[data-a="card"]');if(b){b.textContent=t||'CARD';b.classList.toggle('on',!!t);}
 clearTimeout(cardT);if(!hold)cardT=setTimeout(()=>cardSay(''),2200);}
async function writeCard(){const link=album&&album._cardLink;if(!link||cardMsg)return;
 if('NDEFReader' in window){cardSay('TAP CARD',true);
  try{await new NDEFReader().write({records:[{recordType:'url',data:link}]},{signal:AbortSignal.timeout(20000)});cardSay('WRITTEN');lgAct('card-write',album.id);return;}catch(e){}}
 try{await navigator.clipboard.writeText(link);cardSay('COPIED');lgAct('card-write',album.id);}catch(e){window.prompt('',link);cardSay('');}}
async function fetchCardLink(){if(!album||album._gacha||album._from||!album.id)return;
 try{const r=await fetch(`${location.origin}/api/card-link/${encodeURIComponent(album.id)}`);if(r.ok){album._cardLink=(await r.json()).link;render(true);}}catch(e){}}

/* ---------- init ---------- */
// iOS only lets an <audio> element play once it has been played inside a touch. The NFC launcher calls this from its
// hold gestures (with a silent clip) so the album can start by itself when the player takes over on the same page.
let _primed=false;
function primeAudio(){if(_primed||album)return;_primed=true;audio.src=`${location.origin}/silent.mp3`;const p=audio.play();
 if(p&&p.then)p.then(()=>{audio.pause();audio.removeAttribute('src');audio.load();}).catch(()=>{_primed=false;});}
async function init(){
 S.pal=lsGet('rc_pal',S.pal);applyPal(S.pal);loadBuddy();
 await loadAll();
 if(!(await loadAlbum()))return;
 document.title=`${album.title} - RETROCHUNG`;
 loopMode=0;loadTrack(0,false);startMusicPlayback();fetchCardLink();
}
// The NFC launcher page sets RC_DEFER_PLAYER and starts the player itself after the unlock animation.
if(window.RC_DEFER_PLAYER){window.RC_startPlayer=init;window.RC_primeAudio=primeAudio;}else init();
