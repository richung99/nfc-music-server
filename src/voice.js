/* voice.js — the machine says its own name: the vocaloid voice, over a little run on a harp. Shared by the gacha machine and
   the loading screen. Fetched and decoded ahead of time so it starts the moment it is asked for. */
const VOICE={buf:null,bus:null};
fetch('/retrochung_final_v4.wav').then(r=>r.ok?r.arrayBuffer():null).then(b=>{const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(b&&O)new O(1,1,44100).decodeAudioData(b,d=>{VOICE.buf=d;},()=>{});}).catch(()=>{});
function sayName(ac,wait=.12){try{if(!ac)return;const t=ac.currentTime+wait,bus=VOICE.bus=ac.createGain();bus.connect(ac.destination);
 if(VOICE.buf){const s=ac.createBufferSource(),g=ac.createGain();s.buffer=VOICE.buf;g.gain.value=1.1;s.connect(g);g.connect(bus);s.start(t);}
 [[2093,.65],[1318,.74],[2637,.83],[1760,.93],[2093,1.07],[1568,1.2],[1046,1.35]].forEach(([f,at])=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(.06,t+at+.02);g.gain.exponentialRampToValueAtTime(.001,t+at+.7);o.connect(g);g.connect(bus);o.start(t+at);o.stop(t+at+.75);});}catch(e){}}
function hushName(ac,over=.12){try{const g=VOICE.bus&&VOICE.bus.gain;if(g){g.setValueAtTime(g.value,ac.currentTime);g.linearRampToValueAtTime(0,ac.currentTime+over);}}catch(e){}}
