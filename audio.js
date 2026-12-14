'use strict';
const state={id:0,root:2,bpm:68,auto:true,period:80,motion:64,space:58,memory:55,volume:68};
const voices=['Velvet pad','Glass plucks','Low pulse','Harmonics'];
const voiceIcons=['waves','pluck','bass','stars'];
let tracks=[],ctx,master,bus,limiter,wet,delay,analyser,clockWorker,playing=false,started=0,paused=0,nextBar=0;
let liveStream,inputNode,worklet,sourceName='',historyPCM=[],historySize=0,take=null,takeSize=0,level=0,lastLoud=-99;
let recordingMix,mixStream,midiOut,follow=false,automated=-1,muted=false;
const active=new Set(),secBar=()=>240/state.bpm,elapsed=()=>playing?Math.max(0,ctx.currentTime-started):paused;
const smooth=(p,v,t=.04)=>p.setTargetAtTime(v,ctx.currentTime,t);
function gain(to,level=1){const n=ctx.createGain();n.gain.value=level;n.connect(to);return n}
async function init(){
 if(!window.AudioContext)throw Error('Open in a recent version of Chrome for Web Audio.');
 if(!ctx){
   ctx=new AudioContext({latencyHint:'interactive'});
   master=gain(ctx.destination,0);setupGuides();
   limiter=ctx.createDynamicsCompressor();
   limiter.threshold.value=-11;limiter.knee.value=7;limiter.ratio.value=10;limiter.attack.value=.004;limiter.release.value=.24;
   limiter.connect(master);bus=gain(limiter);
   analyser=ctx.createAnalyser();analyser.fftSize=512;master.connect(analyser);
   const hall=ctx.createConvolver(),ir=ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate),rand=randomSeed(85);
   for(let c=0;c<2;c++){
     const a=ir.getChannelData(c);let prev=0;
     for(let i=0;i<a.length;i++){prev=prev*.58+(rand()-.5)*.86;a[i]=prev*(1-i/a.length)**3.6*Math.min(i/600,1)}
   }
   hall.buffer=ir;wet=gain(limiter,0);hall.connect(wet);bus.connect(hall);
   delay=ctx.createDelay(2);const feedback=gain(delay,.27);const cut=ctx.createBiquadFilter();cut.frequency.value=3100;
   delay.connect(cut);cut.connect(feedback);bus.connect(delay);cut.connect(gain(wet,.34));
   mixStream=ctx.createMediaStreamDestination();master.connect(mixStream);
   const url=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(1),80)'],{type:'text/javascript'}));
   clockWorker=new Worker(url);URL.revokeObjectURL(url);
   clockWorker.onmessage=tick;
 }
 if(ctx.state!=='running')await ctx.resume();
 tracks.forEach(connect);mix();
}
function connect(t){
 if(t.fader)return;
 t.fader=gain(bus,0);
 t.pan=ctx.createStereoPanner();t.pan.connect(t.fader);
 t.filter=ctx.createBiquadFilter();t.filter.frequency.value=13000;t.filter.Q.value=.45;t.filter.connect(t.pan);
 t.layer=gain(t.filter);
}
function silent(t){return backingMix(t)}
function mix(){
 if(!ctx)return;
 guideLevels();
 smooth(master.gain,muted?0:state.volume/100);
 smooth(wet.gain,backing==='studio'?state.space/100*1.18:0);
 smooth(delay.delayTime,45/state.bpm);
 for(const t of tracks){
   connect(t);
   smooth(t.fader.gain,silent(t)?0:(t.volume/80)**1.7*(t.match||1)*10**((t.boost||0)/20));
 }
 mixAscent();
}
function eventSource(source,t){
 source.owner=t;active.add(source);
 source.onended=()=>{source.disconnect();active.delete(source)};
 return source;
}
function note(e,time,beat){
 const t=tracks[e.voice],v=e.voice,f=440*2**((e.n-69)/12),dur=e.len*beat;
 const p=ctx.createStereoPanner();p.pan.value=e.pan;p.connect(t.layer);
 const env=gain(p,0),vol=env.gain,attack=[Math.min(1.5,dur*.25),.008,.035,.45][v];
 vol.setValueAtTime(0,time);vol.linearRampToValueAtTime(e.amp,time+attack);
 if(v===0||v===3)vol.linearRampToValueAtTime(e.amp*.76,time+dur*.61);
 vol.exponentialRampToValueAtTime(.00005,time+dur);
 const partials=[[[1,1,-5],[1,.7,4],[2,.18,2]],[[1,1,0],[2,.47,1],[3,.2,2],[5,.065,5]],[[1,1,0],[2,.38,0],[3,.11,0]],[[1,1,0],[2,.28,4],[3,.09,-4]]][v];
 for(const [ratio,amp,cents] of partials){
   const osc=eventSource(ctx.createOscillator(),t);osc.type=v===2&&state.id===3?'triangle':'sine';
   osc.frequency.value=f*ratio;osc.detune.value=cents;
   const amplitude=gain(env,amp);osc.connect(amplitude);
   if(v===1&&ratio>1)amplitude.gain.setTargetAtTime(0,time+.03,.23);
   osc.start(time);osc.stop(time+dur+.01);
 }
}
function cutBuffer(t,offset,len,reverse){
 const sr=t.buffer.sampleRate,start=clamp(Math.floor(offset*sr),0,t.buffer.length-1);
 const a=t.buffer.getChannelData(0).slice(start,start+Math.max(1,Math.round(len*sr)));
 if(reverse)a.reverse();
 const b=ctx.createBuffer(1,a.length,sr),n=Math.min(Math.floor(a.length/3),Math.round(sr*.012));
 for(let i=0;i<n;i++){a[i]*=i/n;a[a.length-1-i]*=i/n}
 b.copyToChannel(a,0);return b;
}
function startClip(t,time,position=0,bridge=null){
 if(t.source){t.source.stop();t.source=null}
 if(!playing)return;
 if(backing==='other'){otherPath(t);realmLevel(t)}
 const s=eventSource(ctx.createBufferSource(),t);
 s.buffer=t.reverse?cutBuffer(t,0,t.buffer.duration,true):t.buffer;
 const rate=clipRate(t);
 if(t.bars)position=gridOffset(t,time-started);
 s.playbackRate.value=rate;s.loop=true;
 if(bridge)handoff(bridge,s,time);else s.connect(t.layer);
 if(backing==='other')s.connect(t.realm.focus);
 t.source=s;t.origin=time-position;
 s.start(time,(position*rate)%s.buffer.duration);
}
function echo(t,bar,time,energy,r){
 const choice=t.best[bar%t.best.length],span=Math.min(choice.length,secBar()*(.28+.65*r()));
 const rate=r()<.45?.5:r()>.76?2:1;
 const at=choice.start+(choice.length-span)*r(),rev=r()<.56;
 const source=eventSource(ctx.createBufferSource(),t);source.buffer=cutBuffer(t,at,span,rev);source.playbackRate.value=rate;
 const dur=source.buffer.duration/rate,p=ctx.createStereoPanner();
 p.pan.value=r()*1.6-.8;p.connect(t.filter);
 const env=gain(p,0);source.connect(env);
 env.gain.setValueAtTime(0,time);env.gain.linearRampToValueAtTime(.25+energy*.31,time+dur*.32);
 env.gain.linearRampToValueAtTime(0,time+dur);
 source.start(time);
}
function schedule(bar,time){
 if(backing==='other'){
   if(otherGuideBar(bar))scheduleGuides(bar,time);
   return scheduleOther(bar,time);
 }
 if(backing==='ascend')return scheduleAscent(bar,time);
 scheduleGuides(bar,time);
 const {energy,stage}=movement(bar,state.period),m=state.auto&&backing==='studio'?state.motion/100:0;
 const r=randomSeed(bar*9317+9819),e=.56+(energy-.56)*m*1.35;
 const duck=liveStream&&ctx.currentTime-lastLoud<2.5;
 const clips=tracks.slice(4),audible=clips.filter(t=>!silent(t));
 const answer=state.auto&&backing==="studio"&&!duck&&bar%2===1&&audible.length&&r()<state.memory/100;
 const events=score(state.id,bar,e,m,state.root);
 if(answer){
   const t=audible[Math.floor(r()*audible.length)],p=t.best[Math.floor(r()*t.best.length)];
   p.pattern??=imprint(t.buffer.getChannelData(0),t.buffer.sampleRate,p);
   if(p.pattern.length){
     const voice=stage===3?3:1;
     for(let i=events.length-1;i>=0;i--)if(events[i].voice===voice)events.splice(i,1);
     events.push(...reply(p.pattern,state.id,bar,state.root,stage));
   }
 }
 for(const ev of events)note(ev,time+ev.t*secBar()/4,secBar()/4);
 tracks.forEach((t,i)=>{
   const weight=i<4?[.67+e*.45,.43+e*.8,.6+e*.65,.58+e*.64][i]:stage===4?1:clips.length>1?.25+.75*(.5+.5*Math.cos(i*3+bar*.52)):.88;
   // Stagger the disappearances. A soloed take always keeps its foundation.
   const breathe=i>=4&&audible.length>1&&!t.solo&&stage!==4;
   const focus=(Math.floor(bar/4)+stage)%Math.max(1,audible.length);
   const blend=breathe&&audible[focus]!==t?Math.max(.03,1-1.42*m):1;
   const level=backing!=='studio'&&i>=4?1:(1+(weight-1)*m)*(duck&&i<4?1-.38*m:1)*blend;
   t.layer.gain.setTargetAtTime(level,time,.45);
   t.filter.frequency.setTargetAtTime(13500-m*(10000-6200*Math.sin(bar*.33+i)),time,.8);
   t.pan.pan.setTargetAtTime((t.balance||0)/100*(1-.35*m)+Math.sin(i*2+bar*.27)*.35*m,time,.8);
 });
 if(state.auto&&backing==='studio'&&audible.length&&r()<state.memory/100*(duck?.22:1)){
   const t=audible[Math.floor(r()*audible.length)];
   echo(t,bar,time+secBar()*(r()<.5?.25:.5),e,r);
 }
}
function tick(){
 checkLoop();
 if(!playing)return;
 const now=ctx.currentTime,b=secBar(),pos=elapsed()/b;
 if(started+nextBar*b<now-.1)nextBar=Math.ceil(pos);
 while(started+nextBar*b<now+.65){schedule(nextBar,Math.max(now+.001,started+nextBar*b));nextBar++}
 if(follow&&midiOut&&state.auto&&backing==='studio'){
   const v=Math.round(19+51*movement(pos,state.period).energy+8*Math.sin(pos*1.4));
   if(v!==automated){automated=v;try{sendCC(3,v)}catch(e){fail(e)}}
 }
}
async function play(){
 await init();
 if(playing)return;
 startTransport(ctx.currentTime+.07);
}
function startTransport(begin){
 started=begin-paused;nextBar=Math.ceil(paused/secBar());playing=true;
 if(backing!=="other"&&backing!=="ascend"&&paused>0&&nextBar*secBar()-paused>.15){
   // Restore the sustained bed and the unsounded notes of this bar on resume.
   const b=Math.floor(paused/secBar()),offset=paused-b*secBar();
   const list=score(state.id,b,.56,.5,state.root);
   for(const ev of list)if(ev.voice&&ev.t*secBar()/4>=offset)note(ev,begin+ev.t*secBar()/4-offset,secBar()/4);
   for(const ev of score(state.id,b-b%2,.56,.5,state.root).filter(e=>e.voice===0))note({...ev,len:Math.max(1,(2-b%2-offset/secBar())*4)},begin,secBar()/4);
 }
 tracks.slice(4).forEach(t=>startClip(t,begin,t.savedPosition??paused));
 tick();transport();
}
function halt(reset=true,finishMix=reset){
 if(follow||midiOut)stopMotion();
 if(fixed)cancelFixed();
 if(reset){cueOrigin=0;if(backing==='ascend')resetArc()}
 if((backing==='ascend'||backing==='other')&&ascentRoom)ascentRoom.send.gain.cancelScheduledValues(ctx.currentTime);
 paused=reset?0:elapsed();playing=false;
 for(const s of active)s.stop();
 for(const t of tracks){
   if(t.buffer)t.savedPosition=reset?0:t.source?Math.max(0,ctx.currentTime-t.origin):t.savedPosition;
   t.source=null;
   if(t.realm)releaseRealm(t);
   if(!t.layer)continue;
   for(const p of [t.layer.gain,t.pan.pan,t.filter.frequency])p.cancelScheduledValues(ctx.currentTime);
 }
 if(finishMix&&recordingMix?.state==='recording')recordingMix.stop();
 transport();
}
function addClip(a,sr,name,opts={},bridge=null){
 if(tracks.length>=((take||fixed)?15:16))throw Error('Remove an audio layer to make room.');
 if(a.length<.12*sr)throw Error('Play for a little longer.');
 if(a.length>sr*60*16)throw Error('Choose an audio file shorter than 16 minutes.');
 const measured=stats(a);
 if(!(measured.peak>.00005))throw Error('No signal found. Check the input and try again.');
 const buffer=ctx.createBuffer(1,a.length,sr);buffer.copyToChannel(a,0);
 const edge=Math.min(Math.round(.008*sr),a.length>>2),pcm=buffer.getChannelData(0);
 for(let i=0;i<edge;i++){pcm[i]*=i/edge;pcm[a.length-1-i]*=i/edge}
 const t={name,buffer,rate:1,volume:78,boost:0,balance:0,...opts,...measured,best:phrases(a,sr,secBar())};
 if(backing==='other'&&!fixed&&!take)stopOtherGuide();
 tracks.push(t);connect(t);mix();
 if(playing){
   if(backing==='ascend')t.layer.gain.value=.26;
   const start=ctx.currentTime+.035;
   startClip(t,start,0,bridge);
   if(backing==='other'&&bridge)scheduleOther(bridge.index+bridge.bars,start,t);
 }
 renderTracks();return t;
}
// Keep only a rolling history while armed. Never patch input to the speakers.
async function arm(deviceId){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Chrome requires a local file, localhost or HTTPS for audio input.');
 await init();
 const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,...(deviceId?{deviceId:{exact:deviceId}}:{})}});
 try{
   if(!worklet){
     const code="class Capture extends AudioWorkletProcessor {constructor(){super();this.b=new Float32Array(2048);this.i=0} process(inputs){const a=inputs[0][0];if(a)for(const v of a){this.b[this.i++]=v;if(this.i===2048){this.port.postMessage(this.b,[this.b.buffer]);this.b=new Float32Array(2048);this.i=0}}return true}}registerProcessor('capture',Capture)";
     const url=URL.createObjectURL(new Blob([code,';(',registerLoopCapture.toString(),')()'],{type:'text/javascript'}));
     try{await ctx.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
     worklet=new AudioWorkletNode(ctx,'capture',{numberOfOutputs:0});
     worklet.port.onmessage=({data})=>{
       if(!liveStream)return;
       historyPCM.push(data);historySize+=data.length;
       if(historySize>ctx.sampleRate*15+2048)historySize-=historyPCM.shift().length;
       const rms=stats(data).rms;level=Math.min(1,rms*10);
       if(rms>.008)lastLoud=ctx.currentTime;
       if(take){take.push(data);takeSize+=data.length;if(takeSize>=ctx.sampleRate*900)finishTake()}
     };
   }
   disarm();liveStream=stream;sourceName=stream.getAudioTracks()[0].label;
   inputNode=ctx.createMediaStreamSource(stream);inputNode.connect(worklet);
   stream.getAudioTracks()[0].onended=()=>{if(liveStream===stream)disarm()};
   inputUI();
 }catch(err){stream.getTracks().forEach(t=>t.stop());throw err}
}
function disarm(){
 if(fixed)cancelFixed("Input lost. Take cancelled.");
 if(take)finishTake();
 inputNode?.disconnect();liveStream?.getTracks().forEach(t=>t.stop());liveStream=null;
 level=historySize=0;historyPCM=[];inputUI();
}
function flatten(arr,n){let a=new Float32Array(n),i=0;for(const x of arr){a.set(x,i);i+=x.length}return a}
function finishTake(){
 if(backing==='other')stopOtherGuide();
 const samples=flatten(take,takeSize);take=null;inputUI();
 try{const t=addClip(samples,ctx.sampleRate,'Guitar '+(tracks.length-3));if(!playing)play().catch(fail);if(t.buffer.duration>secBar()*3)layerPanel(t)}catch(err){fail(err)}
}
async function capture(){
 if(pendingRecord)return;
 if(fixed){
   const stop=fixed.fromStop&&ctx.currentTime<fixed.start;
   cancelFixed();if(stop)halt(true,false);
   return;
 }
 if(take){finishTake();return}
 if(!liveStream)return inputs(true);
 if(tracks.length>=16)throw Error('Remove an audio layer first.');
 if(loopBars)return startFixed();
 if(backing==='other'&&!playing&&otherGuide!=='quiet'){
   await init();
   if(!liveStream||take)return;
   take=[];takeSize=0;startTransport(ctx.currentTime+.07);
 }else{take=[];takeSize=0}
 inputUI();
}
async function recordMix(){
 if(recordingMix?.state==='recording'){recordingMix.stop();return}
 await init();
 const parts=[],rec=new MediaRecorder(mixStream.stream);recordingMix=rec;
 rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
 rec.onstop=()=>{
   saveFile('Aftertone-'+Date.now()+ (rec.mimeType.includes('mp4')?'.mp4':'.webm'),new Blob(parts,{type:rec.mimeType}));
   printUI(false);
 };
 rec.start(2000);printUI(true);if(!playing)await play();
}
