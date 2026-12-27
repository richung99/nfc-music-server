/* flat.js — RETROCHUNG flat library: genre pad, favorites, mixes, mini-drum spin */
const $=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,'0'),md=(a,n)=>((a%n)+n)%n;
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
let AL=[],GEN=['ALL','MIXES','FAVS'],MIXI=1,FAVI=2;
const S={gi:0,q:'',pal:lsGet('rc_pal',0),busy:false,saved:[],sess:[],favs:new Set(lsGet('rc_favs',[]))};
/* ---------- palettes ---------- */
function applyPal(i,say){S.pal=i;lsSet('rc_pal',i);const p=PAL[i],st=$('#phone').style;deviceWall(p);
 st.setProperty('--bg',p.bg);st.setProperty('--pn',p.pn);st.setProperty('--ln',p.ln);st.setProperty('--tx',p.tx);st.setProperty('--dm',p.dm);st.setProperty('--ac',p.ac);st.setProperty('--acfg',p.fg);
 st.setProperty('--lcd',p.lcd);st.setProperty('--lcdbg',p.lb);st.setProperty('--sel',p.sel);st.setProperty('--gr',rgba(p.tx,.035));st.setProperty('--acg',rgba(p.ac,.55));st.setProperty('--acg2',rgba(p.ac,.3));
 ICON_CACHE={};PIXEL_CACHE={};for(const k in ICOURL)delete ICOURL[k];loadAll().then(()=>{if(!S.busy&&$('#cyl'))buildDrum();});
 if(say&&!S.busy)lcdMsg('PALETTE '+pad(i+1)+'/'+pad(PAL.length),p.n);}
/* ---------- sound ---------- */
let ac;function tick(f=1800,d=.025,v=.03,type){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();tone(ac,f,d,v,type);}catch(e){}}
const press=(f=1200,d=.04,v=.034)=>tick(f,d,v,'press');// a key going down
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
/* ---------- data ---------- */
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h;};
// "Jazz, Lo-Fi" is two genres: gs is what albums are matched on, g is the text
const genres=s=>{const l=[...new Set(String(s||'').toUpperCase().split(',').map(x=>x.trim()).filter(Boolean))];return l.length?l:['OTHER'];};
const gLab=a=>`<em class="gn">${esc(a.gs[0])}</em>${a.gs.length>1?' +'+(a.gs.length-1):''}`;
function mapAlbum(a){const gs=genres(a.genre),h=hue(a.title||a.id);
 return {id:a.id,t:a.title||a.id,a:a.artist||'—',g:gs.join(', '),gs,y:a.year||'',cover:a.cover,n:(a.tracks||[]).length,c:[`hsl(${h} 45% 28%)`,`hsl(${(h+50)%360} 40% 14%)`]};}
function mapMix(p,isNew){return {mix:true,id:p.id,t:p.name,a:(p.trackCount||0)+' TRACKS',g:'MIX',p,vibe:[p.mood,p.speed,p.setting],isNew};}
const isSaved=id=>S.saved.some(p=>p.id===id);
function mixList(){const seen=new Set(),out=[];S.sess.forEach(p=>{if(!seen.has(p.id)){seen.add(p.id);out.push(mapMix(p,!isSaved(p.id)));}});S.saved.forEach(p=>{if(!seen.has(p.id)){seen.add(p.id);out.push(mapMix(p,false));}});return out;}
const matchQ=a=>!S.q||(a.t+' '+a.a+' '+(a.g||'')).toLowerCase().includes(S.q.toLowerCase());
const list=()=>S.gi===MIXI?mixList().filter(matchQ):S.gi===FAVI?AL.filter(a=>S.favs.has(a.id)).filter(matchQ):AL.filter(a=>(S.gi===0||a.gs.includes(GEN[S.gi]))&&matchQ(a));
const gcount=i=>i===0?AL.length:AL.filter(a=>a.gs.includes(GEN[i])).length;
/* ---------- chrome ---------- */
let AIK={available:false,set:false},ME={};
/* ---------- activity log (feeds the year-end wrapped; see listening.js) ---------- */
const ACT_SESS=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now());
function act(name,ref){try{const ev={id:((window.crypto&&crypto.randomUUID)?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2,12)),t:Date.now(),tz:new Date().getTimezoneOffset(),act:name,ref:ref?String(ref).slice(0,200):undefined,sess:ACT_SESS};
 fetch('/api/plays',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plays:[ev]}),keepalive:true}).catch(()=>{});}catch(e){}}
/* ---------- discovery feed (3 new artists, 9AM / 9PM; 30s previews only, finding the album is on you) ---------- */
let DISC={enabled:false,list:[],at:null,refreshing:false,needsDrive:false};const DA=new Audio();let DI=-1;
const discSeen=()=>{try{return localStorage.getItem('rc_disc_seen')||'';}catch(e){return '';}};
const discNew=()=>DISC.enabled&&DISC.list.length&&DISC.at&&DISC.at!==discSeen();
async function loadDisc(){try{const r=await fetch('/api/discoveries');if(!r.ok)return;const d=await r.json();DISC={enabled:!!d.enabled,list:d.discoveries||[],at:d.generatedAt,refreshing:!!d.refreshing,needsDrive:!!d.needsDrive};}catch(e){return;}
 swapKey('.dsk',discKey());
 if(DISC.refreshing&&!DISC.list.length)setTimeout(()=>{loadDisc().then(()=>{if($('#spin').classList.contains('on')&&$('#spin .dsc'))discCard();});},9000);}
function discStop(){DA.pause();DI=-1;}
function discCard(){const L=DISC.list;
 const body=L.length?L.map((d,i)=>`<div class="dc ${i===DI?'on':''}"><div class="cov dcv ${d.albumCover?'im':''}">${d.albumCover?`<img src="${esc(d.albumCover)}" alt="" loading="lazy">`:''}</div><div class="dci"><b>${esc(d.artist).toUpperCase()}</b><span>${esc(d.track)}</span><em>${esc(d.album||'')}${d.similarTo?` &middot; LIKE ${esc(d.similarTo).toUpperCase()}`:''}</em><div class="dpb"><i id="dpb${i}"></i></div></div>${keyCap(i===DI?'on':'',i===DI?'stop':'play',i===DI?'stop':'play',`data-a="dplay" data-i="${i}"`)}</div>`).join('')
  :`<div class="lcd"><i class="sw"></i><div class="tt">${DISC.needsDrive?'NO DRIVE':DISC.refreshing?'DIGGING':'NOTHING YET'}</div><div class="l3">${DISC.needsDrive?'<span data-a="link" style="cursor:pointer">TAP TO CONNECT DRIVE</span>':DISC.refreshing?'CHECK BACK IN A MINUTE':'NEXT DROP 9AM / 9PM'}</div></div>`;
 $('#spin').innerHTML=`<div class="sp-card dsc"><div class="sp-top"><b>discover</b><span class="sil">${L.length} new</span><button class="x" data-a="spclose" aria-label="Close">X</button></div><div class="dcl">${body}</div></div>`;}
function openDisc(){const sp=$('#spin');sp.className='on';discCard();
 if(DISC.at){try{localStorage.setItem('rc_disc_seen',DISC.at);}catch(e){}}swapKey('.dsk',discKey());act('discovery-open');loadDisc().then(()=>{if($('#spin .dsc'))discCard();});}
async function discPlay(i){const d=DISC.list[i];if(!d)return;if(DI===i){discStop();discCard();return;}
 DI=i;discCard();act('discovery-preview',d.artist+' - '+d.track);
 const go=url=>{DA.src=url;DA.play().catch(()=>{});};
 DA.onerror=async()=>{DA.onerror=null; // stored Deezer links expire: ask for a fresh one once
  try{const r=await fetch('/api/discoveries/preview?artist='+encodeURIComponent(d.artist)+'&track='+encodeURIComponent(d.track));if(r.ok){const j=await r.json();if(j.previewUrl){go(j.previewUrl);return;}}}catch(e){}
  discStop();discCard();};
 DA.ontimeupdate=()=>{const el=document.getElementById('dpb'+i);if(el&&DA.duration)el.style.width=(DA.currentTime/DA.duration*100)+'%';};
 DA.onended=()=>{discStop();discCard();};go(d.previewUrl);}
const discKey=()=>DISC.enabled?keyCap('d dsk '+(discNew()?'on':''),'neu','discover','data-a="disc" aria-label="Discover new artists"'):'<div class="k off dsk"></div>';
const aiKey=()=>AIK.available?keyCap('d aik '+(AIK.set?'set':''),'ai','ai key','data-a="ai" aria-label="Your AI key, for names and tags"'):'<div class="k off aik"></div>';
const swapKey=(sel,html)=>{const b=document.querySelector(sel);if(b)b.outerHTML=html;};
function libHTML(){return `<div class="hd"><b>retrochung</b><div class="r" id="cnt"></div>${ME.owner?'<button class="hdb" data-a="guests">guests</button>':''}</div><div class="lcd" id="lcd"></div>
<input class="input" id="q" placeholder="search" value="${esc(S.q)}" autocomplete="off" autocapitalize="off" spellcheck="false">
<div id="drumw"><div id="drum"><div id="cyl"></div></div></div>
<div class="bed" id="gk"><button class="k num w2" id="gkey" style="touch-action:none"><b id="gtx">all</b><span>hold for genre</span></button>${keyCap('','mix','mixes',`data-g="${MIXI}"`)}${keyCap('','fav','favs',`data-g="${FAVI}"`)}${discKey()}${aiKey()}
${keyCap('m','shuf','shuffle','id="bShuf"')}${keyCap('a','spin','spin','id="bSpin"')}${keyCap('d','add','add','data-a="upload" aria-label="Add an album"')}${keyCol()}${keyCap('w2 l','play','play','id="bPlay"')}</div>`;}
const cov=a=>`<div class="cov ${a.cover?'im':''}" data-t="${esc(a.t)}" style="--c1:${a.c[0]};--c2:${a.c[1]}">${a.cover?`<img src="${esc(a.cover)}" alt="" loading="lazy" onerror="this.parentNode.classList.remove('im');this.remove()">`:''}</div>`;
/* ---------- LCD ---------- */
let L=[],rot=0,anim=0,lastSel=-1,idleT=Date.now();
const STEP=22,R=214,PITCH=R*Math.sin(STEP*Math.PI/180);
const curAl=()=>L.length?L[md(Math.round(rot),L.length)]:null;
function lcdSet(l1a,l1b,tt,l3,star){const el=$('#lcd');if(!el)return;
 el.innerHTML='<i class="sw"></i>'+(star==null?'':`<button class="star ${star?'on':''}" data-a="star" aria-label="Favorite">${star?'&#9733;':'&#9734;'}</button>`)+`<div class="l1"><span>${l1a}</span><span>${l1b}</span></div><div class="tt ${tt.length>20?'sm':''}">${tt}</div><div class="l3">${l3}</div>`;}
function lcdTxt(a,b){const t=$('#lcd .tt'),l=$('#lcd .l3');if(t){t.textContent=a;t.className='tt '+(a.length>20?'sm':'');}if(l)l.textContent=b;}
const starOf=a=>a.mix?isSaved(a.id):S.favs.has(a.id);
function lcd(a){if(!a){const m=S.gi===FAVI?['NO FAVORITES','TAP THE STAR ON AN ALBUM']:S.gi===MIXI?['NO MIXES YET','PRESS SPIN']:['NO MATCHES','CLEAR SEARCH'];lcdSet('-- / --','EMPTY',m[0],m[1]);return;}
 const i=L.indexOf(a);lcdSet(`${pad(i+1)} / ${pad(L.length)}`,a.mix?(a.isNew?'MIX &middot; NEW':'MIX &middot; SAVED'):`${gLab(a)}${a.y?' &middot; '+esc(a.y):''}`,esc(a.t).toUpperCase(),a.mix?a.vibe.map(x=>NAMES[x]||'').join(' &middot; '):esc(a.a).toUpperCase(),starOf(a));}
let msgT;function lcdMsg(a,b){lcdSet('RC-01','MSG',a,b);clearTimeout(msgT);msgT=setTimeout(()=>{if(!S.busy)lcd(curAl());},1600);}
/* ---------- drum ---------- */
function buildDrum(){L=list();const cyl=$('#cyl');if(!cyl)return;cyl.innerHTML=L.map((a,i)=>`<div class="it" data-i="${i}"><span class="n">${pad(i+1)}</span>${a.mix?mosHTML(a.id,a.p.covers):cov(a)}<div style="min-width:0"><div class="ti">${esc(a.t)}</div><div class="su">${esc(a.a)}</div></div><span class="g">${a.mix?`<span class="vb">${a.vibe.map(x=>iconImg(x,14)).join('')}</span>${a.isNew?'NEW':''}`:gLab(a)}</span></div>`).join('');mosFill();cyl.style.transform=`translateZ(${-R}px)`;lastSel=-1;if(rot>=L.length)rot=0;setRot(rot,true);}
function setRot(r,force){rot=r;const n=L.length;if(!n){lcd(null);return;}const s=md(Math.round(rot),n);
 document.querySelectorAll('#cyl .it').forEach((e,i)=>{let d=md(i-rot,n);if(d>n/2)d-=n;const ad=Math.abs(d);e.style.transform=`rotateX(${-d*STEP}deg) translateZ(${R}px)`;e.style.opacity=ad>3.4?0:Math.max(0,1-ad*.2);e.style.display=ad>3.6?'none':'';e.classList.toggle('cur',i===s);});
 if(s!==lastSel||force){const moved=lastSel!==-1&&!force;lastSel=s;if(moved){tick();idleT=Date.now();}if(!S.busy)lcd(curAl());}}
function animTo(to,dur,ease=t=>1-Math.pow(1-t,3)){cancelAnimationFrame(anim);return new Promise(res=>{const from=rot,t0=performance.now();const f=now=>{const p=Math.min(1,(now-t0)/dur);setRot(from+(to-from)*ease(p));if(p<1)anim=requestAnimationFrame(f);else{setRot(to);res();}};anim=requestAnimationFrame(f);});}
/* ---------- genre key + hold-slide-release pad ---------- */
function setGLabel(i){if(i==null)i=S.gi;const k=$('#gkey');if(!k)return;const g=i<MIXI&&i!==undefined&&GEN[i]!=='MIXES'&&GEN[i]!=='FAVS';k.classList.toggle('on',i<MIXI);$('#gtx').textContent=(i<MIXI?GEN[i]:'ALL').toLowerCase();}
function setGenre(i){S.gi=i;rot=0;document.querySelectorAll('#gk [data-g]').forEach(k=>k.classList.toggle('on',+k.dataset.g===i));setGLabel();buildDrum();}
// Two ways in, so no press is ever wasted: hold and slide to a genre, or let go without sliding and the list stays open for a tap.
// A quick tap goes back to all albums, or opens the list when all albums are showing already. id is the finger being followed.
const GP={open:false,hv:-1,t:null,id:null,slid:false,want:false};let READY=false;
const gpHelp=()=>GP.id==null?'TAP A GENRE':'SLIDE OR LET GO';
function gpLcd(){const i=GP.hv,l=$('#gpl');if(!l)return;l.innerHTML=i<0?`<div class="l1"><span>GENRE</span><span>PICK ONE</span></div><div class="tt" style="font-size:22px">${esc(S.gi<MIXI?GEN[S.gi]:'ALL')}</div><div class="l3">${GP.slid?'LET GO TO CANCEL':gpHelp()}</div>`:`<div class="l1"><span>${pad(i+1)} / ${pad(MIXI)}</span><span>${gcount(i)} ALBUM${gcount(i)===1?'':'S'}</span></div><div class="tt" style="font-size:22px">${esc(GEN[i])}</div><div class="l3">LET GO TO SELECT</div>`;}
function gpOpen(){if(!READY){GP.want=true;lcdSet('RC-01','GENRE','LOADING','ONE MOMENT');return;}if(S.busy||GP.open||MIXI<2)return;let el=$('#gpad');if(!el){el=document.createElement('div');el.id='gpad';$('#phone').appendChild(el);}
 el.style.setProperty('--bb',($('#phone').getBoundingClientRect().bottom-$('#gk').getBoundingClientRect().top)*$('#phone').offsetHeight/$('#phone').getBoundingClientRect().height+'px');GP.open=true;GP.hv=-1;GP.slid=false;const n=MIXI;
 el.innerHTML=`<div class="gp-c"><div class="lcd" id="gpl"></div><div class="gp-grid ${n>24?'dense':''}">${GEN.slice(0,MIXI).map((g,i)=>`<button class="key ${S.gi===i?'on':''}" data-p="${i}"><i></i>${esc(g)}<small>${gcount(i)}</small></button>`).join('')}</div></div>`;
 el.className='on';gpLcd();tick(900,.05,.03);}
function gpHover(i){if(i===GP.hv)return;if(i>=0)GP.slid=true;GP.hv=i;document.querySelectorAll('#gpad [data-p]').forEach(k=>k.classList.toggle('hv',+k.dataset.p===i));gpLcd();if(i>=0)tick(1100+i*45,.012,.012);}
function gpClose(sel){const el=$('#gpad');if(el)el.className='';GP.open=false;GP.hv=-1;GP.id=null;if(sel>=0){tick(1500,.08,.04);setGenre(sel);}}
const gpAt=e=>{const el=document.elementFromPoint(e.clientX,e.clientY),g=el&&el.closest('#gpad [data-p]');return g?+g.dataset.p:-1;};
const gpStay=()=>{GP.id=null;GP.slid=false;gpHover(-1);gpLcd();};// left open, waiting for a tap
document.addEventListener('pointerdown',e=>{if(e.button>0||(GP.id!=null&&!e.isPrimary))return;// a new first finger takes over if the last one was never reported as lifted
 if(GP.open){GP.id=e.pointerId;GP.slid=true;gpHover(gpAt(e));gpLcd();return;}
 if(!e.target.closest('#gkey')||S.busy)return;GP.id=e.pointerId;clearTimeout(GP.t);GP.t=setTimeout(()=>{GP.t=null;gpOpen();},220);});
document.addEventListener('pointermove',e=>{if(GP.open&&(e.pointerId===GP.id||(GP.id==null&&e.pointerType==='mouse')))gpHover(gpAt(e));});
document.addEventListener('pointerup',e=>{if(e.pointerId!==GP.id)return;GP.id=null;
 if(GP.t){clearTimeout(GP.t);GP.t=null;if(S.busy)return;if(READY&&S.gi!==0){press();setGenre(0);}else gpOpen();return;}
 if(!GP.open)return;if(GP.hv>=0||GP.slid)gpClose(GP.hv);else gpStay();});
document.addEventListener('pointercancel',e=>{if(e.pointerId!==GP.id)return;GP.id=null;if(GP.t){clearTimeout(GP.t);GP.t=null;}if(GP.open)gpStay();});
// the phone's own long-press, scroll and edge-swipe gestures would take the finger away, and its late click would land on whatever is under the list
document.addEventListener('touchstart',e=>{if(e.target.closest&&e.target.closest('#gkey,#gpad')&&e.cancelable)e.preventDefault();},{passive:false});
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('#gk,#gpad'))e.preventDefault();});
/* ---------- play / favorites / saving ---------- */
const go=(u,name)=>{if(window.__RC_NAV)window.__RC_NAV(u);else bootGo(name,u,ac);};
function playMix(p){if(!p||!p.tracks||!p.tracks.length)return false;act('mix-play',p.name||p.id);try{sessionStorage.setItem('gachaPlaylist',JSON.stringify(p));}catch(e){if(!window.__RC_NAV)return false;}go(location.origin+'/play/gacha?skip=1',p.name);return true;}
function playItem(a){if(!a||S.busy)return;tick(1700,.08,.04);if(a.mix){playMix(a.p);return;}go(`${location.origin}/play/${encodeURIComponent(a.id)}?skip=1`,a.t);}
async function fetchSaved(){try{const r=await fetch('/api/saved');if(r.ok)S.saved=await r.json();}catch(e){}}
async function savePl(p){try{const r=await fetch('/api/saved',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});if(r.ok||r.status===409){await fetchSaved();return true;}}catch(e){}return false;}
async function unsavePl(id){try{await fetch('/api/saved/'+encodeURIComponent(id),{method:'DELETE'});await fetchSaved();return true;}catch(e){return false;}}
async function toggleStar(){const a=curAl();if(!a)return;press(1300);
 if(a.mix){const was=isSaved(a.id);if(was)await unsavePl(a.id);else await savePl(a.p);const keep=a.id;buildDrum();const i=L.findIndex(x=>x.id===keep);if(i>=0){rot=i;setRot(i,true);}lcdMsg(was?'REMOVED':'SAVED TO MIXES','');return;}
 if(S.favs.has(a.id))S.favs.delete(a.id);else S.favs.add(a.id);lsSet('rc_favs',[...S.favs]);
 if(S.gi===FAVI){const keep=Math.round(rot);buildDrum();rot=Math.min(keep,Math.max(0,L.length-1));setRot(rot,true);}else lcd(a);}
/* ---------- shuffle: random genre, then a track ---------- */
async function shuffle(){if(S.busy||!AL.length)return;S.busy=true;
 lcdSet('SHUFFLE','STEP 1/2','PICKING GENRE','...');
 const m=MIXI-1;let pick=0;
 if(m>=1){pick=1+Math.floor(Math.random()*m);const steps=16+Math.floor(Math.random()*6);let delay=55;
  for(let n=0;n<steps;n++){const gi=1+md(pick-1-(steps-1-n),m);setGLabel(gi);lcdTxt(GEN[gi],'PICKING GENRE');tick(900+gi*60,.04,.035);await wait(delay);delay*=1.09;}}
 S.gi=pick;document.querySelectorAll('#gk [data-g]').forEach(k=>k.classList.remove('on'));setGLabel();rot=0;buildDrum();
 lcdSet('SHUFFLE','STEP 2/2',esc(GEN[pick]),'SPINNING DRUM...');tick(1500,.12,.04);await wait(450);
 const n=L.length,fin=Math.floor(Math.random()*n),r0=Math.round(rot);
 await animTo(r0+n*2+md(fin-md(r0,n),n),2600,t=>1-Math.pow(1-t,3.2));
 const a=L[fin];tick(1700,.14,.045);S.busy=false;lcd(a);} /* lands on the album; the user presses Play */
/* ---------- gacha batch state (shared with the classic Spin screen via the same localStorage keys) ---------- */
const COOLDOWN_MS=30*60*1000;let batch=null,pulledIds=[];
const devState=()=>lsGet('gacha_device_state',{});
function saveDev(){lsSet('gacha_device_state',{batchId:batch&&batch.batchId,pulledIds,sessionPlaylists:S.sess});}
function syncDev(){const s=devState();if(batch&&s.batchId===batch.batchId){pulledIds=Array.isArray(s.pulledIds)?s.pulledIds:[];S.sess=Array.isArray(s.sessionPlaylists)?s.sessionPlaylists:[];}else{pulledIds=[];S.sess=[];}}
const pullsLeft=()=>batch?Math.max(0,batch.playlists.length-pulledIds.length):0;
const avail=()=>batch?batch.playlists.filter(p=>!pulledIds.includes(p.id)):[];
const cooldownMs=()=>(batch&&batch.regenerationTriggerAt)?Math.max(0,batch.regenerationTriggerAt+COOLDOWN_MS-Date.now()):0;
const fmtCd=ms=>{const t=Math.ceil(ms/1000);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
const fmtDur=s=>{const h=Math.floor(s/3600),m=Math.floor((s%3600)/60);return h>0?h+'h '+m+'m':m+'m';};
async function flushPendingRatings(){const pending=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k||!k.startsWith('pending:'))continue;try{const r=JSON.parse(localStorage.getItem(k));if(r)pending.push(r);}catch(e){}}
 if(!pending.length)return;try{const r=await fetch('/api/ratings/flush',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ratings:pending})});if(r.ok){const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('pending:'))ks.push(k);}ks.forEach(k=>localStorage.removeItem(k));}}catch(e){}}
async function fetchBatch(){try{const r=await fetch('/api/gacha/batch');if(!r.ok)throw 0;const d=await r.json();const isNew=!batch||batch.batchId!==d.batchId;batch=d;if(isNew){await flushPendingRatings();syncDev();}return true;}catch(e){return false;}}
/* ---------- mini-drum spin overlay ---------- */
class IDrum{constructor(el,symbols){this.el=el;this.n=symbols.length;this.rot=0;this.STEP=40;this.R=Math.round(26/Math.tan(20*Math.PI/180));this.last=-1;
 el.innerHTML=symbols.map(x=>`<div class="ii">${iconImg(x,38)}</div>`).join('');this.set(0);}
 set(r){this.rot=r;const n=this.n,s=md(Math.round(r),n);this.el.style.transform=`translateZ(${-this.R}px)`;[...this.el.children].forEach((e,i)=>{let d=md(i-r,n);if(d>n/2)d-=n;const ad=Math.abs(d);e.style.transform=`rotateX(${-d*this.STEP}deg) translateZ(${this.R}px)`;e.style.opacity=ad>2.5?0:Math.max(0,1-ad*.3);e.style.display=ad>2.7?'none':'';});if(s!==this.last){if(this.last!==-1)tick(1400+s*70,.012,.012);this.last=s;}}
 to(idx,dur,loops){return new Promise(res=>{const n=this.n,from=this.rot,base=Math.round(from),to=base+n*loops+md(idx-md(base,n),n),t0=performance.now();const f=now=>{const p=Math.min(1,(now-t0)/dur);this.set(from+(to-from)*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f);else{this.set(to);res();}};requestAnimationFrame(f);});}}
const SPC={drums:[],busy:false,pl:null,pulled:false};
const spl=(a,b,t,c,star)=>{const l=$('#spl');if(l)l.innerHTML=`<i class="sw"></i>${star==null?'':`<button class="star ${star?'on':''}" data-a="sstar" aria-label="Save">${star?'&#9733;':'&#9734;'}</button>`}<div class="l1"><span>${a}</span><span>${b}</span></div><div class="tt" style="font-size:${t.length>16?20:24}px">${t}</div><div class="l3">${c}</div>`;};
function statusLine(){if(!batch)return['OFFLINE','CANNOT REACH SERVER'];if(batch.isGenerating)return['CURATING','NEW BATCH IN PROGRESS'];if(pullsLeft()>0)return['READY',`${pullsLeft()} / ${batch.playlists.length} PULLS LEFT`];const cd=cooldownMs();return['NO PULLS',cd>0?'NEXT BATCH IN '+fmtCd(cd):'WAITING FOR NEW BATCH'];}
async function openSpin(){const sp=$('#spin');sp.className='on';SPC.pl=null;SPC.pulled=false;
 sp.innerHTML=`<div class="sp-card"><div class="sp-top"><b>spin</b><span class="sil">three mini drums</span><button class="x" data-a="spclose" aria-label="Close">X</button></div>
 <div class="idrums">${REELS.map((r,i)=>`<div class="idc"><div class="rl2">${r.name}</div><div class="idr"><div class="icyl" id="id${i}"></div></div></div>`).join('')}</div>
 <div class="lcd" id="spl"></div>
 <div class="bed">${keyCap('w2 d','x','close','data-a="spclose"')}${keyCap('w2 a dis','spin','spin','id="spb" data-a="spgo"')}${keyCap('w2 l dis','play','play','id="spp" data-a="sppl"')}</div></div>`;
 spl('SPIN','LOADING','...','CHECKING BATCH');await loadAll();SPC.drums=REELS.map((r,i)=>new IDrum($('#id'+i),r.symbols));
 await fetchBatch();if(!$('#spl'))return;const st=statusLine();spl('SPIN',st[0],st[1].split(' ')[0]==='NEXT'?'COOLDOWN':st[0]==='READY'?'PRESS SPIN':st[0],st[1]);if(batch&&!batch.isGenerating&&pullsLeft()>0)$('#spb').classList.remove('dis');}
async function doSpin(){if(SPC.busy||!batch||batch.isGenerating||!pullsLeft()||!SPC.drums.length)return;const choices=avail();if(!choices.length)return;act('spin');
 SPC.busy=true;$('#spb').classList.add('dis');$('#spp').classList.add('dis');spl('SPIN','ROLLING','...','&nbsp;');
 const chosen=choices[Math.floor(Math.random()*choices.length)],tg=[chosen.mood,chosen.speed,chosen.setting].map((x,i)=>Math.max(0,REELS[i].symbols.indexOf(x))),D=[900,1300,2300];
 await Promise.all(SPC.drums.map((d,i)=>d.to(tg[i],D[i],2+i).then(()=>tick(900+i*200,.08,.04))));
 pulledIds.push(chosen.id);S.sess.unshift(chosen);saveDev();tick(1700,.14,.045);
 if(!pullsLeft()){try{const r=await fetch('/api/gacha/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({batchId:batch.batchId})});if(r.ok)batch=await r.json();}catch(e){}}
 SPC.pl=chosen;SPC.pulled=true;showReveal();SPC.busy=false;$('#spp').classList.remove('dis');if(pullsLeft()>0&&!batch.isGenerating)$('#spb').classList.remove('dis');}
function showReveal(){const p=SPC.pl;if(!p)return;spl(esc(p.name?'MIX':'MIX')+' &middot; '+(p.trackCount||0)+' TRK',fmtDur(p.totalDuration||0),esc(p.name).toUpperCase(),[p.mood,p.speed,p.setting].map(x=>NAMES[x]||'').join(' &middot; '),isSaved(p.id));$('#spl').insertAdjacentHTML('beforeend',mosHTML(p.id,p.covers));mosFill();}
async function spinStar(){const p=SPC.pl;if(!p)return;press(1300);if(isSaved(p.id))await unsavePl(p.id);else{await savePl(p);act('spin-save',p.name||p.id);}showReveal();}
function closeSpin(){if(SPC.busy)return;discStop();$('#spin').className='';if(SPC.pulled){SPC.pulled=false;setGenre(MIXI);}}
/* ---------- AI: the user's own key (Gemini / Groq / OpenRouter free, Claude paid) ---------- */
const AIPV=[{k:'gemini',n:'GEMINI',f:'BEST PICK',u:'AISTUDIO.GOOGLE.COM/APIKEY',h:'https://aistudio.google.com/apikey',t:'RECOMMENDED · FREE · NO CARD',p:'AQ...'},
 {k:'groq',n:'GROQ',f:'FREE',u:'CONSOLE.GROQ.COM/KEYS',h:'https://console.groq.com/keys',t:'FREE KEY · NO CARD',p:'gsk_...'},
 {k:'openrouter',n:'OPENROUTER',f:'FREE',u:'OPENROUTER.AI/KEYS',h:'https://openrouter.ai/keys',t:'FREE MODELS · 50 A DAY',p:'sk-or-...'},
 {k:'anthropic',n:'CLAUDE',f:'PAID',u:'CONSOLE.ANTHROPIC.COM/SETTINGS/KEYS',h:'https://console.anthropic.com/settings/keys',t:'BEST QUALITY · PAID',p:'sk-ant-...'}];
let AIP=0;
function aiCard(msg){const on=AIK.set,p=AIPV[AIP],live=on&&AIK.provider===p.k;
 $('#spin').innerHTML=`<div class="sp-card"><div class="sp-top"><b>ai</b><span class="sil">your own key</span><button class="x" data-a="spclose" aria-label="Close">X</button></div>
 <div class="lcd"><i class="sw"></i><div class="l1"><span>AI · ${p.n}</span><span>${on?esc(AIK.name||''):'NO KEY'}</span></div><div class="tt">${msg?esc(msg[0]):live?'ON':'OFF'}</div><div class="tg"><span>TAGS</span><span>NAMES</span></div><div class="l3">${msg?esc(msg[1]):live?'KEY ....'+esc(AIK.last4||''):on?'USING '+esc(AIK.name||'')+' · PICK TO SWITCH':esc(p.t)}</div></div>
 <div class="prov">${AIPV.map((x,i)=>`<button class="sk ${i===AIP?'on':''} ${on&&AIK.provider===x.k?'live':''}" data-a="aiprov" data-i="${i}"><i></i><b>${x.n}</b><em class="${x.k==='anthropic'?'pd':''}">${x.f}</em></button>`).join('')}</div>
 <input id="aik" class="aiin" type="password" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${p.p}">
 <a class="ailink" href="${p.h}" target="_blank" rel="noopener noreferrer"><span>GET A ${p.k==='anthropic'?'':'FREE '}KEY</span><b>${p.u} &#8599;</b></a>
 <div class="bed">${keyCap('w2 d','x','close','data-a="spclose"')}${on?keyCap('w2 m','bk','remove','data-a="airm"'):''}${keyCap((on?'w2':'w4')+' l','ok','save','data-a="aisave"')}</div></div>`;}
function openAI(){const sp=$('#spin');sp.className='on';if(AIK.set){const i=AIPV.findIndex(x=>x.k===AIK.provider);if(i>=0)AIP=i;}aiCard();}
async function aiSave(){const el=$('#aik');const key=el&&el.value.trim();if(!key){aiCard(['NO KEY','PASTE A KEY BELOW']);return;}
 aiCard(['CHECKING','...']);
 try{const r=await fetch('/api/ai-key',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:AIPV[AIP].k,key})});const d=await r.json();
  if(!r.ok){aiCard(['FAILED',d.error||'TRY AGAIN']);return;}
  AIK=d;aiCard(['KEY OK','TAGS + NAMES ON']);swapKey('#gk .aik',aiKey());}
 catch(e){aiCard(['FAILED','NO CONNECTION']);}}
async function aiRemove(){try{const r=await fetch('/api/ai-key',{method:'DELETE'});if(r.ok){AIK={available:true,set:false};swapKey('#gk .aik',aiKey());aiCard(['REMOVED','']);}}catch(e){}}
/* ---------- guests: the owner invites people with a link and can remove them (see guests.js) ---------- */
let GU={list:null,link:'',ask:'',msg:null,busy:false};
function guestCard(){const L=GU.list,n=L?L.length:0,m=GU.msg||(!L?['...','LOADING']:[n?`${n} GUEST${n===1?'':'S'}`:'NO GUESTS YET','ONE LINK LETS ONE PERSON IN']);
 const sc=$('#spin .dcl'),y=sc?sc.scrollTop:0;
 $('#spin').innerHTML=`<div class="sp-card dsc gst"><div class="sp-top"><b>guests</b><span class="sil">only you see this</span><button class="x" data-a="spclose" aria-label="Close">X</button></div>
 <div class="lcd"><i class="sw"></i><div class="tt">${m[0]}</div><div class="l3">${m[1]}</div></div>
 ${n?`<div class="dcl">${L.map(g=>`<div class="dc"><div class="dci"><b>${esc(g.name||g.email)}</b><span>${esc(g.email)}</span></div>${keyCap(GU.ask===g.id?'on':'','x',GU.ask===g.id?'sure?':'remove',`data-a="gout" data-i="${esc(g.id)}"`)}</div>`).join('')}</div>`:''}
 <div class="bed">${keyCap('w6 l','guest','invite someone',`data-a="ginv" ${GU.link?'':'disabled'}`)}</div></div>`;const s2=$('#spin .dcl');if(s2)s2.scrollTop=y;}
async function guestLoad(){try{const r=await fetch('/api/guests');if(!r.ok)throw 0;const d=await r.json();GU.link=d.invite;GU.list=d.guests||[];if(!d.guests)GU.msg=["CAN'T LOAD",'GOOGLE DRIVE DID NOT ANSWER'];}catch(e){GU.msg=["CAN'T LOAD",'NO CONNECTION'];}if($('#spin .gst'))guestCard();}
function openGuests(){GU={list:null,link:'',ask:'',msg:null,busy:false};$('#spin').className='on';guestCard();guestLoad();}
// the link is fetched before the tap, because phones only open the share sheet straight from a tap
async function guestInvite(){const url=GU.link;if(!url)return;GU.ask='';
 const used=m=>{GU.msg=m;GU.link='';guestCard();fetch('/api/guests').then(r=>r.json()).then(d=>{GU.link=d.invite;if($('#spin .gst'))guestCard();}).catch(()=>{});};
 if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:'RETROCHUNG',text:'Come listen on my jukebox',url});used(['SENT','GOOD FOR 7 DAYS']);return;}catch(e){if(e&&e.name==='AbortError')return;}}
 try{await navigator.clipboard.writeText(url);used(['LINK COPIED','SEND IT TO ONE PERSON, GOOD FOR 7 DAYS']);}catch(e){GU.msg=['COPY THIS',`<input class="aiin" readonly value="${esc(url)}" onfocus="this.select()">`];guestCard();}}
async function guestOut(id){if(GU.busy)return;if(GU.ask!==id){GU.ask=id;guestCard();return;}
 GU.busy=true;GU.msg=['...','SAVING'];guestCard();try{const r=await fetch('/api/guests/remove',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});if(!r.ok)throw 0;GU.list=(await r.json()).guests||[];GU.msg=['REMOVED','THEY ARE SIGNED OUT NOW'];}catch(e){GU.msg=['NOT REMOVED','GOOGLE DRIVE DID NOT ANSWER'];}GU.busy=false;GU.ask='';guestCard();}
/* ---------- events ---------- */
let DRAG=false;// a finger is on the drum
function bindLib(){
 $('#gk').onclick=e=>{const b=e.target.closest('[data-g]');if(!b||S.busy)return;press();setGenre(+b.dataset.g);};
 $('#q').oninput=e=>{S.q=e.target.value;rot=0;buildDrum();};
 $('#bPlay').onclick=()=>NEEDL?goLink():playItem(curAl());$('#bShuf').onclick=()=>NEEDL?goLink():shuffle();$('#bSpin').onclick=()=>{if(NEEDL)goLink();else if(!S.busy)openSpin();};
 const w=$('#drumw');let d=null;DRAG=false;
 w.onpointerdown=e=>{if(e.target.closest('.lnk'))return;if(S.busy)return;cancelAnimationFrame(anim);w.setPointerCapture(e.pointerId);DRAG=true;d={y:e.clientY,r0:rot,pts:[[performance.now(),e.clientY]],mv:false,tgt:e.target};w.style.cursor='grabbing';};
 w.onpointermove=e=>{if(!d)return;const dy=e.clientY-d.y;if(Math.abs(dy)>6)d.mv=true;if(d.mv&&L.length){setRot(d.r0-dy/PITCH);d.pts.push([performance.now(),e.clientY]);if(d.pts.length>6)d.pts.shift();}};
 w.onpointerup=e=>{DRAG=false;if(!d)return;w.style.cursor='grab';const dd=d;d=null;
  if(!dd.mv){const it=dd.tgt.closest&&dd.tgt.closest('.it');if(it){const i=+it.dataset.i,n=L.length;let k=md(i-Math.round(rot),n);if(k>n/2)k-=n;if(k===0)playItem(L[i]);else animTo(Math.round(rot)+k,380);}return;}
  const p=dd.pts,a=p[0],b=p[p.length-1],v=(b[0]-a[0])>0?-(b[1]-a[1])/PITCH/((b[0]-a[0])/1000):0;
  animTo(Math.round(rot+Math.max(-6,Math.min(6,v))*.3),520,t=>1-Math.pow(1-t,4));};
 w.onpointercancel=()=>{DRAG=false;d=null;};
 w.onwheel=e=>{if(S.busy||!L.length)return;e.preventDefault();animTo(Math.round(rot)+Math.sign(e.deltaY),240);};
}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-a]');if(!a)return;const k=a.dataset.a;
 if(k==='star')toggleStar();else if(k==='sstar')spinStar();else if(k==='spclose')closeSpin();else if(k==='spgo')doSpin();else if(k==='sppl'){if(SPC.pl&&playMix(SPC.pl)){}}else if(k==='ai')openAI();else if(k==='link')goLink();else if(k==='pal')applyPal((S.pal+1)%PAL.length,true);else if(k==='upload'){if(NEEDL)goLink();else go('/upload');}else if(k==='disc')openDisc();else if(k==='dplay')discPlay(+a.dataset.i);else if(k==='aiprov'){AIP=+a.dataset.i;aiCard();}else if(k==='aisave')aiSave();else if(k==='airm')aiRemove();else if(k==='guests'){if(!S.busy)openGuests();}else if(k==='ginv')guestInvite();else if(k==='gout')guestOut(a.dataset.i);});
document.addEventListener('click',e=>{if(e.target.id==='spin')closeSpin();});
const QUIPS=['PLEASE STAND BY','DRUM RPM: ENOUGH','NO SHUFFLING WAS HARMED','PRESS ANY KEY. NOT THAT ONE.','NOW WITH 40% MORE KNOB','SERIOUSLY GOOD MUSIC ONLY'];
setInterval(()=>{if(document.hidden||S.busy||GP.open||Date.now()-idleT<8000||!$('#lcd'))return;const a=curAl(),l3=$('#lcd .l3');if(l3&&a&&!a.mix){l3.textContent=QUIPS[Math.floor(Math.random()*QUIPS.length)];setTimeout(()=>{if(l3.isConnected)l3.textContent=a.a.toUpperCase();},2600);}idleT=Date.now();},3000);
/* ---------- init ---------- */
/* ---------- Drive link: only asked for when it is missing and needed (empty library, or a key that needs music) ---------- */
let NEEDL=false;const goLink=()=>{location.href='/auth/google?back='+encodeURIComponent('/');};
async function checkLink(){try{const m=await(await fetch('/api/me')).json();NEEDL=!!(m.multiTenant&&m.email&&!m.driveLinked);}catch(e){}if(!NEEDL)return false;
 const no=/[?&]drive=no\b/.test(location.search);if(no)history.replaceState(null,'','/');
 lcdSet('RC-01','NO DRIVE',no?'NOT CONNECTED':'NO ALBUMS',no?'TICK THE GOOGLE DRIVE BOX':'YOUR MUSIC LIVES IN YOUR DRIVE');
 if(!$('#drumw .lnk'))$('#drumw').insertAdjacentHTML('beforeend',keyCap('l lnk','lib','connect google drive','data-a="link"'));return true;}
// The last library is kept on this device and shown at once. The server may be asleep, or busy reading Drive, so the
// fresh one is fetched meanwhile and swapped in if anything changed. Nothing waits for the Spin mixes or the AI.
const LIBK='rc_lib';
const forgetLib=()=>{try{localStorage.removeItem(LIBK);}catch(e){}try{navigator.serviceWorker&&navigator.serviceWorker.controller&&navigator.serviceWorker.controller.postMessage({type:'FORGET'});}catch(e){}};
// asks again while the server is waking up; anything that isn't our own JSON answer means it isn't there yet
async function getJ(url,ms=100000){const t0=performance.now();for(;;){let r=null;try{r=await fetch(url,{headers:{accept:'application/json'}});}catch(e){}
 if(r&&/json/.test(r.headers.get('content-type')||'')){if(r.ok)return r.json();const er=new Error('SERVER '+r.status);er.status=r.status;throw er;}
 if(r&&r.status<500&&!r.ok){const er=new Error('SERVER '+r.status);er.status=r.status;throw er;}
 if(performance.now()-t0>ms)throw new Error('OFFLINE');await wait(2500);}}
const cntTxt=()=>AL.length+(AL.length===1?' album':' albums');
// always A to Z by title: capitals and accents don't matter, and 2 comes before 10
const AZ=new Intl.Collator('en',{sensitivity:'base',numeric:true,ignorePunctuation:true}),byName=(a,b)=>AZ.compare(a.t,b.t)||AZ.compare(a.a,b.a);
function setLib(al){const g=S.gi<MIXI?GEN[S.gi]:S.gi===MIXI?'MIXES':'FAVS',cur=curAl();AL=[...al].sort(byName);
 GEN=['ALL',...[...new Set(AL.flatMap(a=>a.gs))].sort(),'MIXES','FAVS'];MIXI=GEN.length-2;FAVI=GEN.length-1;S.gi=g==='MIXES'?MIXI:g==='FAVS'?FAVI:Math.max(0,GEN.indexOf(g));
 const q=$('#q'),typing=q&&document.activeElement===q,at=q?q.selectionStart:0;
 $('#app').innerHTML=libHTML();bindLib();READY=true;$('#cnt').textContent=cntTxt();
 document.querySelectorAll('#gk [data-g]').forEach(k=>k.classList.toggle('on',+k.dataset.g===S.gi));setGLabel();
 const L2=list(),i=cur?L2.findIndex(a=>a.id===cur.id):0;rot=Math.max(0,i);buildDrum();
 if(typing){const n=$('#q');n.focus({preventScroll:true});try{n.setSelectionRange(at,at);}catch(e){}}
 if(GP.want){GP.want=false;gpOpen();}}
const libFree=()=>!S.busy&&!GP.open&&GP.id==null&&!DRAG&&$('#spin').className!=='on';// nobody's hand is on it
async function init(){
 const saved=lsGet(LIBK,null);$('#app').innerHTML=libHTML();applyPal(S.pal);
 let shown='';if(saved&&saved.v===1&&Array.isArray(saved.al)&&saved.al.length){saved.al.forEach(a=>{a.gs=genres(a.g);});ME=saved.me||{};shown=JSON.stringify(saved.al);setLib(saved.al);}
 else lcdSet('RC-01','LIBRARY','LOADING','ONE MOMENT');
 let done=false;setTimeout(()=>{if(done)return;const c=$('#cnt');if(c)c.textContent='waking up';if(!shown&&!GP.want)lcdSet('RC-01','LIBRARY','WAKING UP','UP TO A MINUTE AFTER A BREAK');},4000);
 const albums=getJ('/api/albums').then(a=>({a}),e=>({e})),me=getJ('/api/me').catch(()=>null);
 getJ('/api/ai-key').then(k=>{AIK=k;swapKey('#gk .aik',aiKey());}).catch(()=>{});
 const m=await me;
 if(m){if(m.multiTenant&&!m.email){forgetLib();location.href='/login.html';return;}
  if(saved&&saved.me&&m.email!==saved.me.email){forgetLib();shown='';READY=false;AL=[];S.gi=0;$('#app').innerHTML=libHTML();lcdSet('RC-01','LIBRARY','LOADING','ONE MOMENT');}
  ME=m;if(m.owner&&!$('.hdb'))$('.hd').insertAdjacentHTML('beforeend','<button class="hdb" data-a="guests">guests</button>');else if(!m.owner&&$('.hdb'))$('.hdb').remove();}
 const {a,e}=await albums;done=true;
 if(e&&e.status===401){forgetLib();location.href='/login.html';return;}
 if(e){if(shown)$('#cnt').textContent='saved copy';else{READY=true;lcdSet('RC-01','ERROR','CANNOT LOAD',esc(e.message||'OFFLINE'));}}
 else{const al=a.filter(x=>!x.hidden).map(mapAlbum).filter(x=>!x.gs.includes('DEVELOPER')),now=JSON.stringify(al);
  if(al.length)lsSet(LIBK,{v:1,me:{email:ME.email,owner:!!ME.owner,multiTenant:!!ME.multiTenant},al});else forgetLib();
  if(now!==shown){while(!libFree())await wait(400);setLib(al);}else $('#cnt').textContent=cntTxt();
  if(!al.length&&!await checkLink())lcdSet('RC-01','EMPTY','NO ALBUMS','<a href="/upload" style="color:inherit">+ ADD ALBUM</a>');}
 loadDisc();
 // the mixes need these; whoever is looking at them sees them arrive
 const mixes=()=>{if(S.gi===MIXI&&libFree())buildDrum();};loadAll().then(mixes);fetchSaved().then(mixes);fetchBatch().then(mixes);
}
init();
