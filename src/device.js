/* device.js — decides whether the page is shown inside the phone picture (see device.css) and how big it is. Runs in the head,
   before anything is drawn. A real phone, upright or on its side, never gets it. */
const DEVICE={H:895,W:441};
function deviceFit(){const h=document.documentElement,on=innerWidth>=700&&innerHeight>=480;h.classList.toggle('desk',on);
 h.style.setProperty('--fit',Math.min(1.4,innerHeight*.93/DEVICE.H,innerWidth*.9/DEVICE.W).toFixed(4));
 // the rules for short phones look at the window; inside the picture the screen is always tall
 for(const s of document.styleSheets){let r;try{r=s.cssRules;}catch(e){continue;}for(const m of r)if(m.media&&(m._was||/max-height/.test(m.media.mediaText))){m._was=m._was||m.media.mediaText;m.media.mediaText=on?'not all':m._was;}}}
// the wall behind the phone takes its colour from the chosen palette
function deviceWall(p){document.documentElement.style.setProperty('--desk',`color-mix(in srgb,${p.bg} 86%,${p.tx})`);}
deviceFit();addEventListener('resize',deviceFit);
try{deviceWall(PAL[JSON.parse(localStorage.getItem('rc_pal'))||0]||PAL[0]);}catch(e){}
