/* boot.js — the RETROCHUNG loading screen between the library and the player. It opens in the library, inside the tap (phones
   only allow sound there), and says the name; the player page then draws the very same screen, picks the bar up where it was,
   and finishes it when the album is really ready. */
const BOOT={el:null,t0:0,done:0,raf:0,CELLS:20,SAY:1550};
// how full the bar is after e ms: most of the way while the name is said, then creeping until the album has arrived
const bootAt=e=>e<BOOT.SAY?.8*(1-Math.pow(1-e/BOOT.SAY,1.6)):.8+.15*(1-Math.exp((BOOT.SAY-e)/4000));
function bootShow(name,t0){if(BOOT.el)return;const d=document.createElement('div'),h=s=>String(s||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));BOOT.t0=t0||Date.now();BOOT.done=0;const e=(Date.now()-BOOT.t0)/1000;
 d.id='boot';d.setAttribute('role','status');d.setAttribute('aria-label','Loading '+(name||''));
 d.innerHTML=`<div><b aria-hidden="true">${[...'retrochung'].map((c,i)=>`<i style="animation-delay:${(i*.08-e).toFixed(2)}s">${c}</i>`).join('')}</b><p>${'<u></u>'.repeat(BOOT.CELLS)}</p><small><span>loading</span><span>${h(name)}</span></small></div>`;
 document.querySelector('#phone').appendChild(d);BOOT.el=d;const u=d.querySelectorAll('u');let was=-1;
 const f=()=>{if(BOOT.el!==d)return;const n=BOOT.done?BOOT.CELLS:Math.floor(bootAt(Date.now()-BOOT.t0)*BOOT.CELLS);if(n!==was){was=n;u.forEach((c,i)=>c.classList.toggle('on',i<n));}BOOT.raf=requestAnimationFrame(f);};f();}
function bootClear(){cancelAnimationFrame(BOOT.raf);if(BOOT.el)BOOT.el.remove();BOOT.el=null;}
// the last cells fill, then the screen underneath is uncovered
function bootDone(){const d=BOOT.el;if(!d||BOOT.done)return;BOOT.done=1;setTimeout(()=>{d.classList.add('off');setTimeout(()=>{if(BOOT.el===d)bootClear();},240);},130);}
// library side: show it, say the name, open the player. A tap on the screen skips the rest of the wait.
function bootGo(name,url,ac){if(BOOT.el)return;bootShow(name);sayName(ac,.02);
 let gone=false;const go=()=>{if(gone)return;gone=true;hushName(ac,.15);try{sessionStorage.setItem('rc_boot',JSON.stringify({t:BOOT.t0,n:name}));}catch(e){}location.href=url;};
 const T=setTimeout(go,BOOT.SAY);setTimeout(()=>{if(BOOT.el)BOOT.el.onclick=()=>{clearTimeout(T);go();};},250);}
// player side: carry on with the one the library started, or begin one if this page was opened directly
function bootResume(){let b=null;try{b=JSON.parse(sessionStorage.getItem('rc_boot'));sessionStorage.removeItem('rc_boot');}catch(e){}bootShow(b&&b.n,b&&Date.now()-b.t<120000?b.t:0);}
// coming back with the browser's back button brings the old page back as it was left: take the screen off it
addEventListener('pageshow',e=>{if(e.persisted)bootClear();});
