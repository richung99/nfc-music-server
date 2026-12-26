/* sound.js — the one voice behind every click and beep in the app: a small struck bar, like a toy marimba.
   Callers ask for the notes the app was composed with and all of them are brought down together here, so the melodies
   stay the same. The brightness is only in the first few thousandths of a second (a tap), never in the note itself.
   Short sounds are the light notes of a fast run; anything of 50 ms or more, or "press", is a key being pressed:
   the same bar, struck harder over a resonator, so it has weight and rings on. */
let TAPN=null;
const barNote=(ac,out,ty,f,t,v,len,from)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=ty;o.frequency.setValueAtTime(from||f,t);if(from)o.frequency.exponentialRampToValueAtTime(f,t+.018);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+.0015);g.gain.exponentialRampToValueAtTime(.0002,t+len);o.connect(g);g.connect(out);o.start(t);o.stop(t+len+.01);};
function barTap(ac,out,t,v){if(!TAPN||TAPN.sampleRate!==ac.sampleRate){const n=Math.ceil(ac.sampleRate*.004);TAPN=ac.createBuffer(1,n,ac.sampleRate);const b=TAPN.getChannelData(0);for(let i=0;i<n;i++)b[i]=(Math.random()*2-1)*Math.pow(1-i/n,4);}
 const s=ac.createBufferSource(),q=ac.createBiquadFilter(),g=ac.createGain();s.buffer=TAPN;q.type='bandpass';q.frequency.value=2600;q.Q.value=.7;g.gain.value=v;s.connect(q);q.connect(g);g.connect(out);s.start(t);}
function tone(ac,f,d,v,type,out,at){const t=at==null?ac.currentTime:at,o=out||ac.destination;
 if(f<=250){barNote(ac,o,type==='sawtooth'?'sawtooth':'triangle',f,t,v*(type==='sawtooth'?.6:.8),d);return;}// thuds and hums were low already
 const n=f/1.9;
 if(d<.05&&type!=='press'){barNote(ac,o,'sine',n,t,v*1.22,Math.max(.07,d*1.7));barNote(ac,o,'sine',n*3.93,t,v*.62,.02);barTap(ac,o,t,v*1.3);return;}
 const w=Math.min(.042,v*.95),ring=.2+Math.min(.16,d*1.1);
 barNote(ac,o,'sine',n,t,w*1.35,ring);barNote(ac,o,'sine',n*1.004,t,w*.4,ring*1.25);// two almost equal notes: the slow shimmer of a resonator
 barNote(ac,o,'sine',n/2,t,w*1.25,ring*.7,n*.8);// weight: an octave below, dropping into place
 barNote(ac,o,'sine',n*3.93,t,w*.6,.035);barTap(ac,o,t,w*1.7);}
