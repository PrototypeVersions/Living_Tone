'use strict';
// One synchronized fixed take. Only documented knob CCs; no loop erase,
// footswitch, preset recall or feedback commands in the performance.
globalThis.blooperMotion=(()=>{
 let arm=null,running=null,timer=null;
 const button=$('bMotion');
 const keys=[
  [0,26,38,45,35,74,38],
  [8,26,55,63,52,71,49],
  [16,36,77,81,77,61,70],
  [24,39,65,70,62,80,57],
  [28,30,54,49,49,87,47],
  [32,26,38,45,35,74,38]
 ];
 function values(t){
  const i=keys.findIndex(k=>k[0]>=t);
  if(i<=0)return keys[i===0?0:keys.length-1].slice(1);
  const a=keys[i-1],b=keys[i];
  return a.slice(1).map((v,j)=>Math.round(v+(b[j+1]-v)*(t-a[0])/(b[0]-a[0])));
 }
 function reset(){
  clearInterval(timer);timer=null;arm=running=null;button.textContent='Pedals';
 }
 function send(t){
  const r=running;
  if(!r||r.port.state!=='connected'||document.hidden)throw Error('MIDI unavailable');
  if(r.tmp&&(!liveControls||!midiOut||midiOut!==r.tmpPort||midiOut.state!=='connected'))throw Error('TMP unavailable');
  const [speed,wear,time,mix,clock,hall]=values(t);
  const list=[[r.b,17,speed],[r.b,18,wear]];
  if(r.m)list.push([r.m,14,time],[r.m,15,mix],[r.m,18,clock]);
  for(const [ch,cc,v] of list){
   const k=ch+':'+cc;
   if(r.last[k]!==v){r.port.send([175+ch,cc,v]);r.last[k]=v}
  }
  if(r.tmp&&r.last.hall!==hall){sendCC(3,hall);r.last.hall=hall}
 }
 function finish(p){
  if(!running||running.p!==p)return;
  // No extra hardware changes on cancellation. Last positions are held.
  if(ctx.currentTime>=p.end&&!document.hidden){
   try{send(32)}catch{toast('Check pedal settings · MIDI unavailable')}
  }
  reset();
 }
 function begin(p){
  if(!arm)return;
  if(p.bars!==8||Math.abs(p.end-p.start-32)>.001||arm.port.state!=='connected'||document.hidden||
    (arm.tmp&&(!liveControls||midiOut!==arm.tmpPort||midiOut.state!=='connected'))){
   reset();throw Error('Pedals disarmed. Check MIDI and choose 8 bars at 60 BPM.');
  }
  running={...arm,p,last:{}};arm=null;
  button.textContent='Cancel pedal motion';
  timer=setInterval(()=>{
   if(!running||running.p!==p)return;
   const t=ctx.currentTime-p.start;
   if(t<0)return;
   if(t>=32){finish(p);return}
   try{send(t)}catch{reset();toast('Pedal motion stopped · audio take continues')}
  },40);
 }
 bind('bMotion',async()=>{
  if(running||arm){reset();toast('Motion off · settings held');return}
  if(fixed||take||pendingRecord)throw Error('Finish recording first.');
  if(!navigator.requestMIDIAccess)throw Error('Use Chrome and allow MIDI access.');
  const access=await navigator.requestMIDIAccess();
  const ports=[...access.outputs.values()].filter(p=>p.state==='connected'&&!/tone master|fender|^TMP/i.test(p.name));
  panel('Pedals · A living signal',`
   <p>One 32-second performance: Blooper bends time; original MOOD changes space and clock; optional TMP hall follows the same arc. No automatic recording, erasing or preset recall on the pedals.</p>
   <div class="settings"><label>MIDI output <select id="bOut"><option value="">Choose interface</option></select></label>
   <label>Blooper channel <select id="bChannel"></select></label>
   <label>MOOD channel <select id="mChannel"><option value="0">Off</option></select></label></div>
   <details><summary>One-time MOOD channel setup</summary>
   <p>Save any Blooper loop you need. Stop playback, lower your headphone volume, and unplug only Blooper's MIDI cable. Connect MOOD's TAP/MIDI to the MIDIBox ring-active output. Disconnect MOOD power, hold both MOOD footswitches while reconnecting power, then release both. Select channel 3 above and click the button below. This sends Program Change 0 (live mode) to teach MOOD the selected channel. Reconnect Blooper MIDI afterward.</p>
   <button class="outline" id="mTeach">Assign MOOD channel</button></details>
   <p>Test at low volume. For the Blooper test, play a loop in NORM, MOD A engaged. For MOOD, engage its wet channel and play a note or feed it the Blooper loop. Each click alternates between two audible settings. Check that the other pedal does not respond.</p>
   <div class="line"><button class="outline" id="bTest">Test Blooper</button><button class="outline" id="mTest">Test MOOD</button></div>
   <p><label><input type="checkbox" id="bCheck"> I verified only Blooper responds on its selected channel.</label></p>
   <p><label><input type="checkbox" id="mCheck"> I verified only original MOOD responds on its selected channel.</label></p>
   <p><label><input type="checkbox" id="tCheck" ${liveControls&&midiOut?'':'disabled'}> Include TMP · I verified EXP 3 is assigned to hall/reverb on the current preset.</label></p>
   <p class="muted">To enable TMP, first use Rig → Connect TMP → enable live controls, after checking EXP 3 on the unit. Pedal settings stay at their last positions if you cancel or switch tabs. Start at low volume.</p>
   <p id="bInfo" role="status"></p>
   <button class="solid" id="bArm">Arm next take</button>`);
  ports.forEach((p,i)=>$('bOut').add(new Option(p.name,String(i))));
  for(let i=1;i<=16;i++){$('bChannel').add(new Option(i,i));$('mChannel').add(new Option(i,i))}
  $('bChannel').value='2';$('mChannel').value='3';
  const info=s=>$('bInfo').textContent=s;
  info(ports.length?'Choose your USB MIDI interface. No MIDI sent yet.':'No separate MIDI output found. Connect your interface and reopen Pedals.');
  const config=()=>{
   const key=$('bOut').value,port=key===''?null:ports[Number(key)],b=Number($('bChannel').value),m=Number($('mChannel').value);
   if(!port||port.state!=='connected')throw Error('Select a connected MIDIBox interface.');
   if(m===b)throw Error('Choose different channels for the two pedals.');
   return {port,b,m};
  };
  for(const id of ['bOut','bChannel','mChannel'])$(id).onchange=()=>{$('bCheck').checked=$('mCheck').checked=false};
  let bHigh=false,mHigh=false;
  bind('mTeach',()=>{
   const {port,m}=config();
   if(!m)throw Error('Select a MOOD channel first.');
   if(!confirm('Blooper MIDI is unplugged, and MOOD is powered on in channel-learning mode with both footswitches released?'))return;
   port.send([191+m,0]);$('mCheck').checked=$('bCheck').checked=false;
   info('Sent live-mode PC 0 on channel '+m+'. Reconnect Blooper MIDI, then test both pedals separately.');
  });
  bind('bTest',()=>{
   const {port,b}=config();bHigh=!bHigh;
   port.send([175+b,17,bHigh?28:42]);port.send([175+b,18,bHigh?32:68]);
   info('Blooper: MOD A and Stability sent on channel '+b+'. Listen for a change only on Blooper.');
  });
  bind('mTest',()=>{
   const {port,m}=config();if(!m)throw Error('Select MOOD channel first.');mHigh=!mHigh;
   port.send([175+m,15,mHigh?30:85]);
   info('MOOD: Mix sent on channel '+m+'. Listen for a change only on MOOD.');
  });
  bind('bArm',()=>{
   const {port,b,m}=config(),tmp=$('tCheck').checked;
   if(!$('bCheck').checked||(m&&!$('mCheck').checked))return info('Verify each enabled pedal before arming.');
   if(!liveStream||loopBars!==8||Number(state.bpm)!==60||fixed||take||pendingRecord)return info('Connect input and choose 8 bars at 60 BPM before arming.');
   if(tmp&&(!liveControls||!midiOut||midiOut.state!=='connected'))return info('Connect TMP and enable verified live controls first.');
   if(tmp)stopMotion();
   arm={port,b,m,tmp,tmpPort:tmp?midiOut:null};
   button.textContent='Pedals armed · cancel';closePanel();toast('Click Record guitar for one synchronized take.');
  });
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
 addEventListener('pagehide',reset);
 return {begin,finish,reset};
})();
