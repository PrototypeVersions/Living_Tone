'use strict';
// The clock for fixed takes is the audio render thread. Main-thread timers only paint cues.
const loopLengths=[0,2,4,8,16];
let loopBars=8, fixed=null, pendingRecord=false, takeGuide='chords';
// Bar zero of the current practice phrase, measured on the backing clock.
let cueOrigin=0;
function loopPlan(now,origin,bpm,bars,sr){
 if(!loopLengths.includes(bars)||!bars)throw Error('Select a loop length.');
 const bar=240/bpm,beat=bar/4;
 // Allow time to queue the first click even if the player just missed a downbeat.
 const index=origin==null?0:Math.max(0,Math.ceil((now+.12+bar-origin)/bar));
 const start=origin==null?now+.16+bar:origin+index*bar;
 const first=Math.round(start*sr),frames=Math.round(bar*bars*sr);
 return {start,first,frames,index,bars,beat,end:start+bars*bar,fromStop:origin==null};
}
function clipRate(t){
 return t.bars?t.rate*t.buffer.duration/(t.bars*secBar()):t.rate;
}
function gridOffset(t,at){
 const len=t.bars*secBar()/t.rate;
 const offset=at-t.anchor*secBar();
 return ((offset%len)+len)%len;
}
// The processor can play the beginning immediately while the main thread analyzes
// and schedules the regular, phase-locked source. It never passes live input through.
function registerLoopCapture(){
 class LoopCapture extends AudioWorkletProcessor{
  constructor(opts){
    super();
    const {first,frames}=opts.processorOptions;
    this.first=first;this.samples=new Float32Array(frames);
    this.edge=Math.min(Math.round(.008*sampleRate),frames>>2);
    this.received=0;this.done=false;this.closed=false;
    this.port.onmessage=()=>{this.closed=true};
  }
  process(inputs,outputs){
    if(this.closed)return false;
    const input=inputs[0]?.[0],out=outputs[0][0],a=this.samples;
    for(let j=0;j<out.length;j++){
      const pos=currentFrame+j-this.first;
      if(pos<0)continue;
      if(pos<a.length){
        if(input){a[pos]=input[j];this.received++}
        continue;
      }
      if(!this.done){
        this.done=true;
        if(this.received!==a.length){
          this.port.postMessage({error:'Audio input dropped during the take. Check the connection and try again.'});
          return false;
        }
        this.port.postMessage({samples:a});
      }
      const k=pos-a.length;
      if(k>=a.length)return false;
      out[j]=a[k]*Math.min(1,k/this.edge,(a.length-1-k)/this.edge);
    }
    return true;
  }
 }
 registerProcessor('aftertone-loop',LoopCapture);
}
function clickBeat(time,accent){
 const osc=ctx.createOscillator(),env=ctx.createGain();
 osc.frequency.value=accent?1175:880;
 env.gain.setValueAtTime(0,time);env.gain.linearRampToValueAtTime(muted?0:state.volume*.0019,time+.002);
 env.gain.linearRampToValueAtTime(0,time+.065);
 // Count-in is audible only in the local monitor, never in an exported mix.
 osc.connect(env);env.connect(ctx.destination);
 osc.onended=()=>{osc.disconnect();env.disconnect()};
 osc.start(time);osc.stop(time+.08);return {osc,env};
}
function dropCapture(p){
 p.node.port.onmessage=null;p.node.port.postMessage('close');
 p.node.disconnect();p.monitor.disconnect();
 try{p.input.disconnect(p.node)}catch{}
}
function cancelFixed(message='Take cancelled'){
 const p=fixed;if(!p)return;
 fixed=null;
 globalThis.blooperMotion?.finish(p);
 if(backing==='other')stopOtherGuide();
 for(const click of p.clicks){click.env.disconnect();click.osc.stop()}
 dropCapture(p);inputUI();toast(message);
}
function finishFixed(p,data){
 if(fixed!==p)return;
 fixed=null;
 globalThis.blooperMotion?.finish(p);
 try{
   if(data.error)throw Error(data.error);
   const t=addClip(data.samples,ctx.sampleRate,'Guitar '+(tracks.length-3),{
     bars:p.bars,anchor:p.index%(2*p.bars)
   },p);
   cueOrigin=p.index;
   toast(t.name+' · '+p.bars+' bars in sync'+(silent(t)?' · Solo is active':''));
 }catch(err){dropCapture(p);fail(err)}
 inputUI();
}
function handoff(p,s,time){
 // Complementary ramps keep the first attack while the UI catches up.
 const fade=gain(s.owner.layer,0);
 s.connect(fade);
 fade.gain.setValueAtTime(0,time);fade.gain.linearRampToValueAtTime(1,time+.015);
 p.monitor.gain.setValueAtTime(p.monitor.gain.value,time);
 p.monitor.gain.linearRampToValueAtTime(0,time+.015);
 const cleanup=()=>{
   if(ctx.currentTime>=time+.02||ctx.state==='closed')dropCapture(p);
   else setTimeout(cleanup,80);
 };
 setTimeout(cleanup,100);
}
async function startFixed(){
 if(pendingRecord||fixed)return;
 pendingRecord=true;
 try{
   await init();
   if(!liveStream||!inputNode)throw Error('Connect your guitar input first.');
   if(tracks.length>=16)throw Error('Remove a layer to make room.');
   const p=loopPlan(ctx.currentTime,playing?started:null,state.bpm,loopBars,ctx.sampleRate);
   p.input=inputNode;p.clicks=[];
   p.node=new AudioWorkletNode(ctx,'aftertone-loop',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],processorOptions:{first:p.first,frames:p.frames}});
   if(backing==='other')stopOtherGuide();
   fixed=p;
   p.monitor=gain(bus,tracks.some(t=>t.solo&&(backing==='studio'||t.buffer))?0:.82);
   p.node.port.onmessage=({data})=>finishFixed(p,data);
   p.node.onprocessorerror=()=>{if(fixed===p)cancelFixed('Loop recorder unavailable. Reconnect the input.')};
   p.input.connect(p.node);p.node.connect(p.monitor);
   for(let i=0;i<4;i++){
     const click=clickBeat(p.start-(4-i)*p.beat,i===0);
     p.clicks.push(click);
   }
   globalThis.blooperMotion?.begin(p);
   if(p.fromStop){
     paused=0;tracks.slice(4).forEach(t=>t.savedPosition=0);
     startTransport(p.start);
   }
   inputUI();
 }catch(err){if(fixed)cancelFixed();throw err}
 finally{pendingRecord=false}
}
function checkLoop(){
 if(fixed&&ctx.currentTime>fixed.end+2)cancelFixed('No recording arrived. Reconnect your input.');
}

// Separate monitor sends never touch the recorder, project PCM or mix export.
let backing='studio',otherGuide='rhythm',kitBus,clickBus,noiseBuffer;
function setupGuides(){
 kitBus=gain(ctx.destination,0);clickBus=gain(ctx.destination,0);
 const random=randomSeed(1359);
 noiseBuffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.32),ctx.sampleRate);
 const samples=noiseBuffer.getChannelData(0);
 for(let i=0;i<samples.length;i++)samples[i]=2*random()-1;
}
function guideLevels(){
 const v=muted?0:state.volume/100;
 const mode=backing==='other'?otherGuide:backing;
 if(kitBus)smooth(kitBus.gain,mode==='rhythm'?v:0,.012);
 if(clickBus)smooth(clickBus.gain,mode==='click'?v:0,.012);
}
function chordAt(bar){
 const seq=worlds[state.id].chords,d=seq[Math.floor(bar/2)%seq.length];
 const root=(state.root+degree(d))%12;
 return {d,root,name:backing==='other'&&driftGuide()?driftChords[Math.floor(bar/2)%4][0]:notes[root]+([0,3,4].includes(d)?'m':'')};
}
function rhythmScore(bar){
 const chord=chordAt(bar),next=chordAt(bar+1),change=next.d!==chord.d;
 const root=36+chord.root-(chord.root>=9?12:0);
 const parts=[['bass',0,root,1.42,.135],['bass',2,root,1.14,.102],
   ['kick',0,0,.24,.23],['kick',2,0,.21,.185],
   ['rim',1,0,.105,.084],['rim',3,0,.135,.092]];
 for(let i=0;i<8;i++)parts.push(['hat',i/2,0,i%2?.042:.071,i%2?.034:.056]);
 if(change)parts.push(['rim',3.5,0,.09,.071],['rim',3.75,0,.08,.085]);
 if(bar%2===0)parts.push(['hat',0,0,.29,.072]);
 return parts;
}
// Stop queued rehearsal beats before a count-in or a cancelled take.
// Guide sources have their own destination and never feed a guitar effect.
function stopOtherGuide(){
 for(const s of active)if(s.otherGuide){s.stop();s.disconnect();active.delete(s)}
}
function guideSource(source){
 source.otherGuide=backing==='other';
 return eventSource(source,null);
}
function otherGuideBar(bar){
 // The scheduler looks ahead into the first playback bar while the worklet
 // still holds the take. Gate on the bar number, not the end message.
 if(fixed)return bar>=fixed.index&&bar<fixed.index+fixed.bars;
 return !!take||(tracks.length===4&&driftGuide());
}
function scheduleGuides(bar,at){
 if(!kitBus)return;
 const beat=secBar()/4;
 for(let i=0;i<4;i++){
   const time=at+i*beat,osc=guideSource(ctx.createOscillator()),env=gain(clickBus,0);
   osc.frequency.value=i?880:1320;osc.connect(env);env.gain.setValueAtTime(0,time);
   env.gain.linearRampToValueAtTime(i?.092:.145,time+.002);env.gain.exponentialRampToValueAtTime(.0001,time+.054);
   osc.start(time);osc.stop(time+.06);
 }
 for(const [kind,offset,n,length,volume] of rhythmScore(bar)){
   const time=at+offset*beat,dur=kind==='bass'?length*beat:length;
   const env=gain(kitBus,0),v=env.gain;
   v.setValueAtTime(0,time);v.linearRampToValueAtTime(volume,time+(kind==='bass'?.016:.002));
   if(kind==='bass')v.linearRampToValueAtTime(volume*.56,time+dur*.67);
   v.exponentialRampToValueAtTime(.00001,time+dur);
   if(kind==='bass'||kind==='kick'){
     const osc=guideSource(ctx.createOscillator());
     if(kind==='bass'){
       osc.type='triangle';osc.frequency.value=440*2**((n-69)/12);
     }else{
       osc.frequency.setValueAtTime(142,time);osc.frequency.exponentialRampToValueAtTime(48,time+.076);
     }
     osc.connect(env);osc.start(time);osc.stop(time+dur+.01);
   }else{
     const s=guideSource(ctx.createBufferSource()),f=ctx.createBiquadFilter();
     f.type=kind==='hat'?'highpass':'bandpass';f.frequency.value=kind==='hat'?6850:1620;f.Q.value=kind==='hat'?.5:.85;
     s.buffer=noiseBuffer;s.connect(f);f.connect(env);s.start(time);s.stop(time+dur+.01);
   }
 }
}
function backingMix(t){
 const guideOnly=backing!=='studio'&&!t.buffer;
 const solo=tracks.some(a=>a.solo&&(backing==='studio'||a.buffer));
 return guideOnly||t.mute||(!t.solo&&solo);
}
function guitarWav(buffer){
 const samples=buffer.getChannelData(0),size=samples.length*2;
 const file=new DataView(new ArrayBuffer(44+size));
 const label=(offset,str)=>{for(let i=0;i<str.length;i++)file.setUint8(offset+i,str.charCodeAt(i))};
 label(0,'RIFF');file.setUint32(4,36+size,true);label(8,'WAVEfmt ');
 file.setUint32(16,16,true);file.setUint16(20,1,true);file.setUint16(22,1,true);
 file.setUint32(24,buffer.sampleRate,true);file.setUint32(28,2*buffer.sampleRate,true);
 file.setUint16(32,2,true);file.setUint16(34,16,true);label(36,'data');file.setUint32(40,size,true);
 for(let i=0;i<samples.length;i++)file.setInt16(44+i*2,Math.round(32767*clamp(samples[i],-1,1)),true);
 return new Blob([file],{type:'audio/wav'});
}
function decodePedal(data){
 if(!data||data.length!==3)return null;
 const [status,key,value]=data,type=status&240,ch=(status&15)+1;
 if(type===176){
   // Exclude bank select, expression, the eight studio switch sends and channel mode.
   if(value<64||key<5||key>=120||[21,22,23,24,26,27,28,29,32].includes(key))return null;
 }else if(type!==144||value===0)return null;
 const label='Ch '+ch+' · '+(type===176?'CC ':'Note ')+key;
 return {id:label,label};
}
