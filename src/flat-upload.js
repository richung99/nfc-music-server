const $=s=>document.querySelector(s);const pad=n=>String(n).padStart(2,'0');
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}};const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const PAL=[
 {n:'BLUEPRINT',bg:'#0e1420',pn:'#172033',ln:'#27344f',tx:'#dbe6ff',dm:'#7283a8',ac:'#5b8cff',fg:'#06101f',lcd:'#8fe3ff',lb:'#050b14',sel:'#14213d'},
 {n:'PHOSPHOR',bg:'#0d1411',pn:'#15201b',ln:'#254036',tx:'#d3f0dd',dm:'#6d927d',ac:'#4dffa0',fg:'#03160d',lcd:'#7dff9c',lb:'#040a06',sel:'#12281e'},
 {n:'LILAC',bg:'#14101c',pn:'#1e1829',ln:'#352a4c',tx:'#e8defa',dm:'#8d7cb0',ac:'#b98cff',fg:'#14081f',lcd:'#e2c4ff',lb:'#0a0610',sel:'#231a36'},
 {n:'LIME',bg:'#121410',pn:'#1c2018',ln:'#343c2b',tx:'#e6ecd8',dm:'#848e6e',ac:'#c9f23a',fg:'#141a02',lcd:'#dfff6a',lb:'#080a04',sel:'#1f260f'},
 {n:'ROSE',bg:'#1a1216',pn:'#261a21',ln:'#442b37',tx:'#f6dfe8',dm:'#a37888',ac:'#ff6fa8',fg:'#200612',lcd:'#ffb3d1',lb:'#0d0508',sel:'#2c1620'},
 {n:'ICE',bg:'#101214',pn:'#1a1d21',ln:'#2d3238',tx:'#e8ecef',dm:'#7f8891',ac:'#ffe066',fg:'#1a1500',lcd:'#e9f4ff',lb:'#07090b',sel:'#1d1e12'}];
const rgba=(h,a)=>{const n=parseInt(h.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${a})`};
const S={pal:lsGet('rc_pal',0)};
function applyPal(i){S.pal=i;lsSet('rc_pal',i);const p=PAL[i],st=$('#phone').style;
 st.setProperty('--bg',p.bg);st.setProperty('--pn',p.pn);st.setProperty('--ln',p.ln);st.setProperty('--tx',p.tx);st.setProperty('--dm',p.dm);st.setProperty('--ac',p.ac);st.setProperty('--acfg',p.fg);
 st.setProperty('--lcd',p.lcd);st.setProperty('--lcdbg',p.lb);st.setProperty('--sel',p.sel);st.setProperty('--gr',rgba(p.tx,.035));st.setProperty('--acg',rgba(p.ac,.55));st.setProperty('--acg2',rgba(p.ac,.3));
 document.querySelectorAll('.pals button').forEach((b,j)=>b.classList.toggle('on',j===i));}
const palsHTML=()=>`<div class="pals">${PAL.map((p,i)=>`<button data-pal="${i}" aria-label="${p.n}" style="--p:${p.ac}" class="${i===S.pal?'on':''}"></button>`).join('')}</div>`;

const AUD=/\.(mp3|m4a|flac|wav|ogg|aac|opus)$/i;
const NAMES=['AUDIO','COVER','INFO','SEND'];
const F={t:'',a:'',y:'',g:''};let count=0,aiS='none';let files=[],cover=null,coverImg=null,coverUrl='',step=0,phase='idle',prog=0,focusF=null;
const esc=s=>String(s).replace(/"/g,'&quot;');
const nice=n=>n.replace(/\.[^.]+$/,'').replace(/^\d+[\s._-]+/,'').replace(/_+/g,' ');
const sortF=l=>[...l].filter(x=>AUD.test(x.name)).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
let GENRES=['JAZZ','POP','RAP','LO-FI','INDIE','ROCK','SOUL','CLASSICAL'];
fetch('/api/albums').then(r=>r.json()).then(l=>{const c={};(Array.isArray(l)?l:(l.albums||[])).forEach(x=>{const g=String(x.genre||'').trim().toUpperCase();if(g)c[g]=(c[g]||0)+1;});const g=Object.keys(c).sort((a,b)=>c[b]-c[a]).slice(0,10);if(g.length){GENRES=g;if(step===2)render();}}).catch(()=>{});
function addFiles(l){const have=new Set(files.map(f=>f.name+f.size));files=sortF([...files,...[...l].filter(f=>!have.has(f.name+f.size))]);guess();}
function guess(){const m=files.length&&files[0].name.match(/^(.*?)\s[-\u2013]\s/);if(m&&files.every(f=>f.name.startsWith(m[1]))&&!F.a)F.a=m[1];}
const can=s=>s===0?true:s===1?files.length>0:s===2?files.length>0:files.length>0&&F.t.trim();
const need=()=>step===0&&!files.length?'ADD FILES TO CONTINUE':step===2&&!F.t.trim()?'ADD A TITLE TO CONTINUE':'';
function dither(cv,img){const W=48;cv.width=W;cv.height=W;const x=cv.getContext('2d'),st=getComputedStyle($('#phone')),lit=st.getPropertyValue('--lcd').trim(),bg=st.getPropertyValue('--lcdbg').trim();
 x.fillStyle=bg;x.fillRect(0,0,W,W);if(!img)return;const t=document.createElement('canvas');t.width=t.height=W;const tx=t.getContext('2d');
 const s=Math.min(img.width,img.height);tx.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,W,W);const d=tx.getImageData(0,0,W,W).data;
 const B=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];x.fillStyle=lit;
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){const k=(j*W+i)*4,v=(d[k]*.3+d[k+1]*.59+d[k+2]*.11)/255;if(v>(B[(j%4)*4+i%4]+.5)/16)x.fillRect(i,j,1,1);}}
function body(){
 if(phase==='done')return `<div class="empty">ALBUM SHELVED<br>${count} TRACKS<br><small>${({tagged:'AI TAGGED MOOD + SETTING',limit:'AI LIMIT HIT · NOT TAGGED',failed:'AI FAILED · NOT TAGGED'})[aiS]||'NO AI KEY · NOT TAGGED'}</small></div>`;
 if(step===0)return files.length?files.map((f,i)=>`<div class="tk"><b>${pad(i+1)}</b><i>${nice(f.name).toUpperCase()}</i><u data-a="rm" data-i="${i}">&times;</u></div>`).join('')+`<div class="tk more" data-a="pick"><b>+</b><i>ADD MORE</i></div>`:`<div class="empty tap" data-a="pick"><b>+</b>TAP TO ADD TRACKS<small>PICK AS MANY AS YOU WANT</small></div>`;
 if(step===1)return cover?`<div class="cvw"><img src="${coverUrl}" alt=""></div>`:`<div class="empty tap" data-a="cover"><b>+</b>TAP TO ADD ART</div>`;
 if(step===2)return [['t','TITLE'],['a','ARTIST'],['y','YEAR'],['g','GENRE']].map(([k,l])=>`<label class="row2 ${focusF===k?'on':''}"><span>${l}</span><input data-f="${k}" value="${esc(F[k])}" autocomplete="off" spellcheck="false" ${k==='y'?'inputmode="numeric" maxlength="4"':''}></label>`).join('')+`<div class="gen">${GENRES.map(g=>`<button class="gc ${F.g.trim().toUpperCase()===g?'on':''}" data-a="genre" data-g="${g}">${g}</button>`).join('')}</div>`;
 return `<div class="sum">${cover?`<div class="cvw s"><img src="${coverUrl}" alt=""></div>`:`<div class="cvw s"></div>`}<div class="tx">${(F.t||'UNTITLED').toUpperCase()}<small>${(F.a||'NO ARTIST').toUpperCase()}</small><small>${[F.y,F.g].filter(Boolean).join(' \u00b7 ').toUpperCase()||'&nbsp;'}</small><small>${files.length} TRACKS</small></div></div><canvas class="bars2" id="bars" width="60" height="6"></canvas>`;}
function head2(){if(phase==='done')return['DONE','SHELVED'];if(phase==='up')return prog>=1?['SAVING','SHELVING + AI TAGS']:['SEND',Math.round(prog*100)+'%'];
 return[['AUDIO','ADD TRACKS'],['COVER','ADD ART'],['INFO','NAME IT'],['SEND','CHECK + SEND']][step];}
function render(){const [h1,tt]=head2(),n=need();
 $('#app').innerHTML=`<div class="hd"><b data-a="back" style="cursor:pointer">&#9664; LIB</b><div class="r">${palsHTML()}</div></div>
 <div class="lcd big"><i class="sw"></i><div class="l1"><span>NEW ALBUM &middot; ${phase==='done'?'4':step+1}/4</span><span>${NAMES[phase==='done'?3:step]}</span></div><div class="tt">${tt}</div><div class="scr">${body()}</div><div class="l3">${errMsg||n||'&nbsp;'}</div></div>
 <div class="deck"><div class="steps">${NAMES.map((s,i)=>`<button class="sk ${i===step&&phase!=='done'?'on':''} ${(i<step||phase==='done')?'done':''}" data-a="go" data-s="${i}"><i></i><b>${i+1}</b>${s}</button>`).join('')}</div>
 ${phase==='done'?`<div class="act"><button class="key" data-a="again"><i></i>Add another</button><button class="key ac" data-a="back"><i></i>Open library</button></div>`:
 `<div class="nav3"><button class="key" data-a="prev" ${step===0||phase==='up'?'disabled':''}><i></i>Back</button>${step===0?`<button class="key" data-a="pick"><i></i>${files.length?'Add more':'Add files'}</button>`:step===1?`<button class="key" data-a="cover"><i></i>${cover?'Change':'Pick image'}</button>`:''}${step===3?`<button class="key ac" data-a="${reauth?'reauth':'send'}" ${can(3)&&phase==='idle'?'':'disabled'}><i></i>${phase==='up'?'Sending...':reauth?'Reconnect':'Upload'}</button>`:`<button class="key ${(step===0&&files.length)||step===2||(step===1&&cover)?'ac':''}" data-a="next" ${can(step)&&!n?'':'disabled'}><i></i>${step===1&&!cover?'Skip':'Next'}</button>`}</div>`}</div><div style="height:30px"></div>`;
 drawBars();
 if(focusF){const el=document.querySelector(`[data-f=${focusF}]`);if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}}}
function drawBars(){const c=$('#bars');if(!c)return;const x=c.getContext('2d'),st=getComputedStyle($('#phone')),lit=st.getPropertyValue('--lcd'),dm=st.getPropertyValue('--dm');x.clearRect(0,0,60,6);
 const run=phase==='up';for(let i=0;i<30;i++){const lt=run&&i/30<=prog;const hh=lt?Math.max(1,Math.round((.3+.7*Math.abs(Math.sin(performance.now()/160+i*.9)))*6)):1;x.fillStyle=lt?lit:dm;x.globalAlpha=lt?1:.45;x.fillRect(i*2,6-hh,1,hh);}x.globalAlpha=1;}
function slug(t){return t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||('album-'+Date.now());}
let errMsg='',reauth=false;
function send(){phase='up';prog=0;errMsg='';render();
 const fd=new FormData();fd.append('title',F.t.trim());fd.append('artist',F.a.trim());fd.append('year',F.y.trim());fd.append('genre',F.g.trim());fd.append('albumId',slug(F.t));
 files.forEach(f=>fd.append('audio',f,f.name));if(cover)fd.append('cover',cover,cover.name);
 const x=new XMLHttpRequest();x.open('POST','/upload/process');
 x.upload.onprogress=e=>{if(!e.lengthComputable)return;prog=Math.min(.97,e.loaded/e.total);const t=$('.lcd.big .tt');if(t)t.textContent=Math.round(prog*100)+'%';drawBars();};
 const fail=m=>{phase='idle';errMsg=m;step=m==='ALREADY ON THE SHELF'?2:3;render();};
 x.onload=()=>{let r={};try{r=JSON.parse(x.responseText);}catch(e){}
  if(x.status===409)return fail('ALREADY ON THE SHELF');
  if(x.status===403&&r.error==='needs_drive_write'){reauth=true;return fail('RECONNECT DRIVE TO UPLOAD');}
  if(x.status===401||x.status===403||(x.responseURL&&/login|auth/.test(x.responseURL)))return fail('SIGN IN AGAIN');
  if(x.status>=200&&x.status<300&&r.success){prog=1;count=r.trackCount||files.length;aiS=r.ai||'none';phase='done';render();}else fail((r.error||'UPLOAD FAILED').toUpperCase().slice(0,40));};
 x.onerror=()=>fail('NO CONNECTION');x.send(fd);}
document.addEventListener('input',e=>{const f=e.target.closest('[data-f]');if(!f)return;F[f.dataset.f]=f.value;focusF=f.dataset.f;errMsg='';const nx=document.querySelector('[data-a=next]');if(nx)nx.disabled=!can(2)||!F.t.trim();const l=$('.lcd.big .l3');if(l)l.innerHTML=(F.t.trim()?'':'ADD A TITLE TO CONTINUE')||'&nbsp;';});
document.addEventListener('focusin',e=>{const f=e.target.closest('[data-f]');if(f){focusF=f.dataset.f;document.querySelectorAll('.row2').forEach(r=>r.classList.toggle('on',r.contains(f)));}});
document.addEventListener('click',e=>{
 const pb=e.target.closest('.pals button');if(pb){applyPal(+pb.dataset.pal);render();return;}
 const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const a=b.dataset.a;if(a!=='go'||true)focusF=null;
 if(a==='back'){location.href='/';return;}
 if(NEEDL&&(a==='pick'||a==='send')){location.href='/auth/google?back=/upload';return;}   // ask before any files are chosen, so none are lost
 if(a==='pick')$('#fi').click();else if(a==='cover')$('#fc').click();
 else if(a==='next'){step=Math.min(3,step+1);render();}else if(a==='prev'){step=Math.max(0,step-1);render();}
 else if(a==='go'){const s=+b.dataset.s;let ok=true;for(let i=0;i<s;i++)if(i===0&&!files.length||i===2&&!F.t.trim()&&s>2)ok=false;if(phase==='idle'&&ok){step=s;render();}}
 else if(a==='send')send();
 else if(a==='reauth'){location.href='/auth/google?back=/upload';}
 else if(a==='rm'){files.splice(+b.dataset.i,1);render();}
 else if(a==='genre'){F.g=F.g.trim().toUpperCase()===b.dataset.g?'':b.dataset.g;focusF=null;render();}
 else if(a==='again'){errMsg='';F.t=F.a=F.y=F.g='';files=[];cover=null;coverUrl='';step=0;phase='idle';render();}});
$('#fi').onchange=e=>{addFiles(e.target.files);e.target.value='';render();};
function setCover(f){cover=f;coverUrl=URL.createObjectURL(f);render();}
$('#fc').onchange=e=>{if(e.target.files[0])setCover(e.target.files[0]);};
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{e.preventDefault();const L=[...e.dataTransfer.files];const au=sortF(L);if(au.length)addFiles(au);const im=L.find(f=>/^image\//.test(f.type));if(im)setCover(im);else render();});
setInterval(()=>{if(phase==='up')drawBars();},80);
applyPal(S.pal);render();
let NEEDL=false;fetch('/api/me').then(r=>r.json()).then(m=>{NEEDL=!!(m.multiTenant&&m.email&&!m.driveLinked);}).catch(()=>{});
