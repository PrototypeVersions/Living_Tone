'use strict';
(()=>{
 const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,x)=>a+(b-a)*x;
 const rand=(a,b)=>a+Math.random()*(b-a), choose=a=>a[Math.floor(Math.random()*a.length)];
 let access,ports=[],rig=null,timer=null,run=null,busy=false,stream=null,ctx=null,analyser=null,samples=null,source=null,level=0;
 const log=s=>{const e=$('log');e.textContent=(new Date().toLocaleTimeString()+'  '+s+'\n'+e.textContent).slice(0,2500)};
 const status=s=>$('status').textContent=s;
 const error=e=>{$('warning').textContent=e.message||String(e);status('Check the rig.');};
 const cc=(p,ch,c,v)=>{if(!p||p.state!=='connected')throw Error('MIDI output disconnected. Stop pedals physically if necessary.');p.send([175+ch,c,clamp(Math.round(v),0,127)])};
 const read=()=>{const p=ports.find(x=>x.id===$('port').value),b=+$('bc').value,m=+$('mc').value;
  if(!p||p.state!=='connected'||b===m)throw Error('Choose the pedal MIDI output and two different channels.');
  const t=$('tmp').checked?Array.from(access.outputs.values()).find(o=>o.state==='connected'&&/tone master pro control/i.test(o.name)&&!/daw/i.test(o.name)):null;
  if($('tmp').checked&&!t)throw Error('Tone Master Pro Control output not found.');
  return {p,b,m,t,replace:$('replace').checked};
 };
 function ui(){
  const live=!!run,ready=!!access&&!!$('port').value&&$('verified').checked;
  $('start').disabled=live||busy||!ready;$('stop').disabled=!live;$('next').disabled=!live;
  for(const id of ['connect','port','bc','mc','verified','tmp','replace','testB','testM'])$(id).disabled=live||busy||(['testB','testM'].includes(id)&&!access);
 }
 for(let i=1;i<=16;i++)for(const id of ['bc','mc'])$(id).add(new Option(i,i));
 $('bc').value='2';$('mc').value='3';
 for(const id of ['port','bc','mc'])$(id).onchange=()=>{$('verified').checked=false;ui()};
 $('verified').onchange=ui;
 $('connect').onclick=async()=>{try{
  if(run)return;if(!navigator.requestMIDIAccess)throw Error('Open in desktop Chrome.');
  access=await navigator.requestMIDIAccess();ports=Array.from(access.outputs.values()).filter(p=>p.state==='connected'&&!/tone master|fender|^TMP/i.test(p.name));
  $('port').replaceChildren(new Option('Choose interface',''));
  for(const p of ports)$('port').add(new Option(p.name,p.id));
  const preferred=ports.find(p=>/C2MIDI Pro Port 1/i.test(p.name));if(preferred)$('port').value=preferred.id;
  $('verified').checked=false;status('Select the pedal interface, then verify the two channels.');$('warning').textContent='';
  access.onstatechange=()=>{if(run&&(run.r.p.state!=='connected'||(run.r.t&&run.r.t.state!=='connected')))stop('MIDI disconnected')};ui();
 }catch(e){error(e)}};
 let bt=false,mt=false;
 $('testB').onclick=()=>{try{const r=read();bt=!bt;cc(r.p,r.b,17,bt?26:40);cc(r.p,r.b,18,bt?32:60);log('Blooper test: MOD A and stability')}catch(e){error(e)}};
 $('testM').onclick=()=>{try{const r=read();mt=!mt;cc(r.p,r.m,15,mt?30:64);log('MOOD test: mix')}catch(e){error(e)}};
 function clearInput(){
  if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;source?.disconnect();source=null;analyser=null;samples=null;level=0;
 }
 async function openInput(id){
  clearInput();const media=navigator.mediaDevices;
  if(!media)throw Error('Audio input requires HTTPS and microphone permission.');
  stream=await media.getUserMedia({audio:{...(id?{deviceId:{exact:id}}:{}),echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  if(!ctx)ctx=new AudioContext();await ctx.resume();
  source=ctx.createMediaStreamSource(stream);analyser=ctx.createAnalyser();analyser.fftSize=1024;source.connect(analyser);samples=new Float32Array(analyser.fftSize);
  $('listen').checked=true;$('inputState').textContent='Listening to activity only · '+(stream.getAudioTracks()[0].label||'selected input');
 }
 $('input').onclick=async()=>{try{
  await openInput($('audioDevice').value);const ds=await navigator.mediaDevices.enumerateDevices(),id=stream.getAudioTracks()[0].getSettings().deviceId;
  $('audioDevice').replaceChildren(new Option('Default input',''));for(const d of ds.filter(x=>x.kind==='audioinput'))$('audioDevice').add(new Option(d.label||'Audio input',d.deviceId));
  $('audioDevice').value=id||''; 
 }catch(e){clearInput();$('listen').checked=false;error(e)}};
 $('audioDevice').onchange=async()=>{try{await openInput($('audioDevice').value)}catch(e){clearInput();error(e)}};
 $('listen').onchange=()=>{if(!$('listen').checked){clearInput();$('inputState').textContent='Timed score · no audio input.'}};
 const scenes=[
  {name:'Open air',b:[27,105,110,75,12],m:[66,28,48,44,92,40],h:34,wet:1,micro:1,hold:14},
  {name:'Submerged',b:[40,85,112,35,52],m:[84,53,73,57,65,56],h:66,wet:1,micro:3,hold:22},
  {name:'Broken signals',b:[33,72,105,90,66],m:[44,42,34,48,80,74],h:47,wet:3,micro:1,hold:13},
  {name:'Wide sky',b:[39,115,116,76,19],m:[92,50,85,38,98,52],h:70,wet:1,micro:3,hold:21},
  {name:'Drift',b:[31,90,110,48,39],m:[68,36,52,40,83,39],h:43,wet:2,micro:2,hold:17},
  {name:'Breathing room',b:[12,100,111,75,10],m:[49,20,42,31,105,32],h:25,wet:1,micro:1,hold:10}
 ];
 const bCC=[14,15,16,17,18],mCC=[14,15,16,17,18,19];
 function send(dev,c,v,force=false){const r=run.r,k=dev+':'+c,n=clamp(Math.round(v),0,127);if(!force&&run.last[k]===n)return;
  if(dev==='b')cc(r.p,r.b,c,n);else if(dev==='m')cc(r.p,r.m,c,n);else if(r.t)cc(r.t,1,c,n);
  run.last[k]=n;
 }
 function command(n){send('b',11,n,true)}
 function mood(on){send('m',103,on?127:85,true);run.mood=on;$('mState').textContent=on?'Microloop held · '+run.scene.name:'Listening for a new fragment';}
 function switchScene(now,first=false){
  const previous=run.scene;const intensity=$('intensity').value;
  const candidates=scenes.filter(s=>s!==previous && (intensity!=='gentle'||s.wet!==3));
  const next=first?scenes[0]:choose(candidates);
  run.from=run.current.slice();run.scene=next;run.sceneAt=now;
  const v=intensity==='gentle'?.6:intensity==='wild'?1.5:1;
  run.sceneEnd=now+rand(18,34)/v;run.moodNext=now+rand(3,7);run.moodOff=now;
  if(run.mood)mood(false);
  send('m',21,next.wet);send('m',23,next.micro);
  run.target=[...next.b,...next.m,next.h].map((n,i)=>clamp(n+rand(-5,5)*v,i===0?5:0,i===0?46:i===6?60:127));
  $('scene').textContent=next.name;$('action').textContent='Rebuilding the texture · play freely';log('Direction: '+next.name);
 }
 // Physical loop state is commanded, not read back. No future MIDI messages
 // are queued; a stopped or hidden tab cannot continue a scheduled action.
 function loopTick(now){
  if(!run.r.replace)return;
  const q=run.loop;
  if(now<q.at)return;
  switch(q.phase){
   case 'clear':
    command(4);send('b',14,0);send('b',30,0);q.phase='erase';q.at=now+.45;$('bState').textContent='Releasing old loop';break;
   case 'erase':
    command(7);q.phase='record';q.at=now+.45;log('Blooper: replace unsaved current loop');break;
   case 'record':
    // Capture only after a little guitar activity if the listener is enabled.
    if($('listen').checked&&analyser&&level<.006&&now<q.waitUntil){q.at=now+.3;return}
    command(1);q.phase='play';q.at=now+rand(7,14);$('bState').textContent='Recording a new loop';log('Blooper: recording');break;
   case 'play':
    command(2);send('b',30,1);q.phase='overdub';q.at=now+rand(16,32);$('bState').textContent='Playing and transforming';log('Blooper: playback');break;
   case 'overdub':
    send('b',30,0);command(3);q.phase='finishDub';q.at=now+rand(5,9);$('bState').textContent='Overdubbing your new playing';log('Blooper: overdub');break;
   case 'finishDub':
    command(2);send('b',30,1);q.phase='clear';q.at=now+rand(21,38);q.waitUntil=q.at+10;$('bState').textContent='Evolving layered loop';log('Blooper: layered playback');break;
  }
 }
 function tick(){
  if(!run)return;
  try{
   if(document.hidden)throw Error('Tab hidden');
   if(run.r.p.state!=='connected'||(run.r.t&&run.r.t.state!=='connected'))throw Error('MIDI disconnected');
   const now=(performance.now()-run.start)/1000;
   if(now>=run.sceneEnd)switchScene(now);
   loopTick(now);
   if(now>=run.moodNext){
    if(run.mood){mood(false);run.moodOff=now;run.moodNext=now+rand(3,7)}
    else if($('listen').checked&&analyser&&level<.004&&now-run.moodOff<12){run.moodNext=now+.5}
    else {mood(true);run.moodNext=now+run.scene.hold*rand(.7,1.35);log('MOOD: captured a fresh microloop')}
   }
   const u=clamp((now-run.sceneAt)/7,0,1),smooth=u*u*(3-2*u),motion=$('intensity').value==='wild'?1.3:$('intensity').value==='gentle'?.45:1;
   const busy=$('listen').checked&&analyser?clamp(level/.12,0,1):.3;
   run.current=run.target.map((v,i)=>lerp(run.from[i],v,smooth)+Math.sin(now/(3.2+i*.45)+i*2.1)*3.5*motion);
   const vals=run.current;
   const quiet=run.r.replace&&['erase','record','play'].includes(run.loop.phase);
   bCC.forEach((c,i)=>send('b',c,i===0?(quiet?0:clamp(vals[i]*(1-.28*busy),0,46)):vals[i]));
   mCC.forEach((c,i)=>send('m',c,i===1?clamp(vals[5+i]*(1-.22*busy),10,60):vals[5+i]));
   if(run.r.t){send('t',3,clamp(vals[11],20,78));$('tMeter').value=run.last['t:3'];$('tState').textContent='Hall moving · EXP 3'}
   $('bMeter').value=run.last['b:14'];$('mMeter').value=run.last['m:15'];
   $('elapsed').textContent=[Math.floor(now/60),Math.floor(now%60)].map(x=>String(x).padStart(2,'0')).join(':');
  }catch(e){stop(e.message||'MIDI error')}
 }
 function stop(reason='Stopped'){
  if(!run)return;const r=run.r;clearInterval(timer);timer=null;run=null;let problems=[];
  try{if(r.replace)cc(r.p,r.b,11,4);cc(r.p,r.b,14,0)}catch(e){problems.push('Blooper')}
  try{cc(r.p,r.m,103,85);cc(r.p,r.m,15,25)}catch(e){problems.push('MOOD')}
  try{if(r.t)cc(r.t,1,3,38)}catch(e){problems.push('TMP')}
  $('scene').textContent='At rest';$('action').textContent='Conductor stopped · no new commands';$('bState').textContent='Loop muted';$('mState').textContent='Wet channel only';$('tState').textContent='Released';
  $('warning').textContent=problems.length?'Could not release '+problems.join(', ')+'. Stop or bypass those pedals physically.':'Pedal settings remain at the last release positions. Move the physical knobs to regain manual settings.';
  status(reason);log('Stopped: '+reason);clearInput();$('listen').checked=false;ui();
 }
 $('start').onclick=async()=>{if(run||busy)return;
  try{
   if(document.hidden||!$('verified').checked)throw Error('Verify channels and keep this tab visible.');
   const r=read();if(r.replace&&!confirm('Start a session that repeatedly erases and replaces the current unsaved Blooper loop? Saved slots are untouched.'))return;
   busy=true;ui();await r.p.open();if(r.t)await r.t.open();
   if(document.hidden||r.p.state!=='connected'||(r.t&&r.t.state!=='connected'))throw Error('MIDI unavailable');
   $('warning').textContent='';run={r,start:performance.now(),last:{},scene:null,sceneAt:0,sceneEnd:0,mood:false,current:[18,100,110,75,10,50,25,45,40,95,40,38],loop:{phase:'clear',at:0,waitUntil:12}};
   send('b',14,0);send('b',30,0);send('m',103,85);if(r.replace)command(4);
   switchScene(0,true);$('bState').textContent=r.replace?'Preparing fresh capture':'Existing loop · sound changes only';$('tState').textContent=r.t?'Hall motion enabled':'Not included';
   status('Live · improvise freely');log('Started'+(r.replace?' · replacement enabled':' · no Blooper erasing'));
   timer=setInterval(tick,150);tick();
  }catch(e){if(run)stop('Start failed');error(e)}finally{busy=false;ui()}
 };
 $('stop').onclick=()=>stop();$('next').onclick=()=>{if(run)try{switchScene((performance.now()-run.start)/1000)}catch(e){stop(e.message)}};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('Paused because the tab was hidden')});
 addEventListener('pagehide',()=>{stop('Page closed');clearInput()});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&run)stop()});
 function draw(){
  requestAnimationFrame(draw);if(analyser&&samples){analyser.getFloatTimeDomainData(samples);let sum=0;for(const s of samples)sum+=s*s;level=.85*level+.15*Math.sqrt(sum/samples.length)}else level=0;
  $('meter').value=clamp(level*5,0,1);
  const c=$('wave'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
  for(let j=0;j<7;j++){g.beginPath();for(let i=0;i<=800;i+=4){const t=run?(performance.now()-run.start)/1000:0,amp=run?8+level*60:2;const y=50+(j-3)*6+amp*Math.sin(i*.014+j*.5+t*.45)*Math.sin(i*.003);if(i===0)g.moveTo(i,y);else g.lineTo(i,y)}g.strokeStyle='rgba(180,196,202,.33)';g.stroke()}
 }
 draw();ui();
})();
