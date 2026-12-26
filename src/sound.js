/* sound.js — the one voice behind every click and beep in the app.
   Callers still ask for the notes the app was composed with; all of them are brought down together here, so the
   melodies stay the same. A rounded tone with the buzz filtered off, a quiet octave below for body, a small drop in
   pitch at the start and a soft knock, so it feels like a key being pressed and not like a buzzer. */
const VOICE={div:2.6,cut:1500,sub:.4,knock:.55,drop:1.22,boost:1.7};
let KNOCK=null;
function tone(ac,f,d,v,type,out,at){const V=VOICE,t=at==null?ac.currentTime:at,low=f<=250,f0=low?f:Math.max(165,f/V.div),len=Math.max(.055,d*1.45),end=t+len,dest=out||ac.destination,top=v*(low?1.15:V.boost);
 const lp=ac.createBiquadFilter(),g=ac.createGain();lp.type='lowpass';lp.frequency.value=Math.min(V.cut,Math.max(700,f0*3.5));lp.Q.value=.4;
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(top,t+.003);g.gain.exponentialRampToValueAtTime(.0003,end);lp.connect(g);g.connect(dest);
 const o=ac.createOscillator();o.type=type==='sawtooth'?'sawtooth':'triangle';o.frequency.setValueAtTime(f0*(low?1:V.drop),t);o.frequency.exponentialRampToValueAtTime(f0,t+.014);o.connect(lp);o.start(t);o.stop(end+.01);
 if(f0>260){const s=ac.createOscillator(),q=ac.createGain();s.type='sine';s.frequency.value=f0/2;q.gain.value=V.sub;s.connect(q);q.connect(lp);s.start(t);s.stop(end+.01);}
 if(!low){if(!KNOCK||KNOCK.sampleRate!==ac.sampleRate){const n=Math.ceil(ac.sampleRate*.016);KNOCK=ac.createBuffer(1,n,ac.sampleRate);const b=KNOCK.getChannelData(0);for(let i=0;i<n;i++)b[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);}
  const n=ac.createBufferSource(),k=ac.createBiquadFilter(),q=ac.createGain();n.buffer=KNOCK;k.type='lowpass';k.frequency.value=950;q.gain.value=top*V.knock;n.connect(k);k.connect(q);q.connect(dest);n.start(t);}}
