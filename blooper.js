'use strict';
// Only CC 17 and 18. No future messages queued on the shared MIDI interface.
globalThis.blooperMotion=(()=>{
 let arm=null, running=null, timer;
 const button=$('bMotion');
 const keys=[[0,26,51],[8,26,51],[16,26,76],[24,38,76],[28,26,76],[32,26,38]];
 function values(t){
  const i=keys.findIndex(k=>k[0]>=t);
  if(i<=0)return keys[i===0?0:5].slice(1);
  const a=keys[i-1],b=keys[i];
  return [1,2].map(j=>Math.round(a[j]+(b[j]-a[j])*(t-a[0])/(b[0]-a[0])));
 }
 function reset(){
  clearInterval(timer);arm=running=null;button.textContent='Blooper';
 }
 function send(t){
  const r=running;
  if(r.port.state!=='connected')throw Error('MIDI disconnected');
  values(t).forEach((v,i)=>{
   if(v!==r.last[i]){r.port.send([175+r.channel,17+i,v]);r.last[i]=v}
  });
 }
 function finish(p){
  if(!running||running.p!==p)return;
  try{if(running.sent)send(ctx.currentTime>=p.end?32:0)}
  catch{toast('Check Blooper settings · MIDI unavailable')}
  reset();
 }
 function begin(p){
  if(!arm)return;
  if(p.bars!==8||Math.abs(p.end-p.start-32)>.001||arm.port.state!=='connected'){
   reset();throw Error('Blooper disarmed. Check MIDI and choose 8 bars at 60 BPM.');
  }
  running={...arm,p,last:[]};arm=null;
  button.textContent='Cancel motion';
  timer=setInterval(()=>{
   if(!running||running.p!==p)return;
   const t=ctx.currentTime-p.start;
   if(t<0)return;
   if(t>=32){finish(p);return}
   try{running.sent=true;send(t)}
   catch{reset();toast('MIDI stopped · audio take continues')}
  },25);
 }
 bind('bMotion',async()=>{
  if(running||arm){reset();toast('Motion off · settings held');return}
  if(fixed||take||pendingRecord)throw Error('Finish recording first.');
  if(!navigator.requestMIDIAccess)throw Error('Use Chrome and allow MIDI access.');
  const access=await navigator.requestMIDIAccess();
  const ports=[...access.outputs.values()].filter(p=>p.state==='connected'&&!/tone master|fender|^TMP/i.test(p.name));
  panel('Blooper · Fractured memory',`
   <p>Start your reversed loop in NORM with modifier A on. Leave MOOD on its own MIDI channel.</p>
   <p class="muted">One 32-second take · Stability rises, reverse slows, then settles. Only MOD A and Stability change. The knobs stay still. Click Cancel motion to freeze the settings.</p>
   <div class="settings"><label>MIDI output <select id="bOut"><option value="">Choose interface</option></select></label>
   <label>Blooper channel <select id="bChannel"></select></label></div>
   <p id="bInfo"></p><p><label><input type="checkbox" id="bCheck"> I verified this channel controls only Blooper.</label></p>
   <button class="outline" id="bArm">Arm next take</button>`);
  ports.forEach((p,i)=>$('bOut').add(new Option(p.name,String(i))));
  for(let i=1;i<=16;i++)$('bChannel').add(new Option(i,i));
  $('bChannel').value='2';
  $('bInfo').textContent=ports.length?'Channel 2 is the factory default. Check your rig before arming.':'No separate MIDI output found. Connect your interface and reopen Blooper.';
  bind('bArm',()=>{
   const port=ports[$('bOut').value],channel=Number($('bChannel').value);
   if(!port||!$('bCheck').checked||port.state!=='connected'){
    $('bInfo').textContent='Select the MIDIBox interface and confirm the channel.';return;
   }
   if(!liveStream||loopBars!==8||Number(state.bpm)!==60||fixed||take||pendingRecord){
    $('bInfo').textContent='Connect input and choose 8 bars at 60 BPM before arming.';return;
   }
   arm={port,channel};button.textContent='Blooper armed · cancel';closePanel();toast('Press R for one automated take');
  });
 });
 addEventListener('pagehide',reset);
 return {begin,finish,reset};
})();
