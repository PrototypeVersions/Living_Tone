'use strict';
// A separate performance clock lets a section stretch without moving the tape.
const ascentDefaults={path:'rise',motion:74,space:63,sustain:72};
let ascent={...ascentDefaults},arcOffset=0,arcHold=null,ascentRoom=null;
function resetArc(){arcOffset=0;arcHold=null}
function arcBar(bar){return Math.max(0,arcHold??(bar+arcOffset))}
function resetAscent(settings){
 resetArc();ascent={...ascentDefaults};
 if(settings?.path==='wander')ascent.path='wander';
 for(const k of ['motion','space','sustain']){
   const v=settings?.[k];
   if(Number.isInteger(v)&&v>=0&&v<=100)ascent[k]=v;
 }
}
function ease(x){x=clamp(x);return x*x*(3-2*x)}
function arcShape(bar){
 const p=arcBar(bar)/state.period,phase=p%1,section=Math.floor(phase*5);
 const wander=ascent.path==='wander';
 const names=wander?['Drift','Exchange','Stillness','Ripples','Distance']:['First light','Gather','Suspension','Ascent','Afterglow'];
 return {phase,section,energy:arcCurve(phase,wander),name:names[section],wander};
}
function arcCurve(phase,wander){
 const section=Math.min(4,Math.floor(phase*5));
 // A breath before the crest. Independent swells keep crossing the arc boundary.
 const line=wander?[.34,.46,.29,.23,.50,.34]:[.06,.35,.61,.39,1,.06];
 return line[section]+(line[section+1]-line[section])*ease(phase*5-section);
}
function partShape(bar,i,n){
 const {phase,energy:e,wander}=arcShape(bar),depth=ascent.motion/100;
 // Each take has its own phrasing, independent of its audio loop length.
 const x=arcBar(bar),cycle=(a,b)=>.5+.5*Math.cos(2*Math.PI*x/a+b);
 const breath=cycle(11.7+3.13*i,i*2.7),slow=cycle(31.9+5.38*i,i*2.03);
 const turn=.62*slow+.38*breath,front=ease((turn-.24)/.64);
 const entry=i===0?1:ease((phase-.05-.26*(i-1)/Math.max(1,n-2))/.18)*(1-ease((phase-.83)/.17));
 const open=wander?1:entry;
 const presence=n===1?1:wander?.12+.88*front:i===0?.77+.23*front:.26+.57*front+.17*e;
 const body=(.38+.51*e)*presence*open;
 const dry=(1-depth)*.55*(.18+.82*open)+depth*body;
 const density=open*(.42+e*.72)*(wander?.3+.7*(1-front):.6+.4*slow);
 const sustain=ascent.sustain/100;
 return {
   dry:dry*(1-.44*sustain),pad:sustain*density,
   low:i===0&&!wander?.52*ease((e-.22)/.47):0,
   high:wander?(.15*ease((breath-.64)/.36)*slow):.34*ease((e-.63)/.32),
   pan:depth*(.17+.47*e)*Math.sin(x/(3.8+i*.84)+i*2.37),
   cutoff:1300+6100*e+1600*breath+1900*(1-sustain)
 };
}
// Locate the ringing part of a note within this bar of the *playing* source.
// Sample a short energy envelope. Ignore the pick and never borrow a random
// chord from elsewhere in the recording. Circular indexing handles loop seams.
function ringingWindow(buffer,start,span,peak){
 const a=buffer.getChannelData(0),sr=buffer.sampleRate,n=a.length;
 const frames=Math.min(n,Math.max(1,Math.floor(span*sr)));
 const offset=((Math.floor(start*sr)%n)+n)%n,hop=Math.max(1,Math.floor(sr*.03));
 let best=0,index=0;
 for(let j=0;j<frames;j+=hop){
   let sum=0;
   for(let k=j;k<Math.min(frames,j+hop);k+=7){const y=a[(offset+k)%n];sum+=y*y}
   if(sum>best){index=j;best=sum}
 }
 if(best<(.008*peak)**2*hop/7)return null;
 const width=Math.min(frames,Math.round(sr*.72));
 const from=Math.min(index+Math.floor(sr*.058),Math.max(0,frames-Math.min(width,Math.round(.2*sr))));
 // Use a shorter grain on a fast decay and compensate gently for the
 // quieter part of the string. Never amplify a near-silent tail indefinitely.
 let length=Math.min(width,frames-from),sum=0,samples=0;
 for(let j=0;j<length;j+=hop){
   let power=0,count=0;
   for(let k=j;k<Math.min(length,j+hop);k+=7){
     const y=a[(offset+from+k)%n];power+=y*y;count++;
   }
   if(j>sr*.22&&power<best*.014){length=j;break}
   sum+=power;samples+=count;
 }
 const boost=clamp(.36*Math.sqrt(best*7/hop/(sum/samples+1e-12)),1,2.4);
 return {start:((offset+from)%n)/sr,length:length/sr,at:index/sr,boost};
}
// Overlap gently detuned pieces of the actual take. Only the copies move in
// pitch. The looping source stays locked to the recorder's grid.
function sustainVoice(t,win,time,duration,ratio,amp,random){
 if(amp<.009||duration<.15)return;
 const rate=clipRate(t)*ratio,buf=t.source.buffer;
 const len=Math.min(1.18,win.length*.87/rate);
 if(len<.085)return;
 const count=Math.min(26,Math.max(2,Math.ceil(duration/(len*.42))));
 for(let k=0;k<count;k++){
   const at=time+k*duration/count;
   const detune=1+(random()-.5)*.009;
   const offset=(win.start+random()*Math.max(0,win.length-len*rate*detune))%buf.duration;
   const s=eventSource(ctx.createBufferSource(),t),pan=ctx.createStereoPanner();
   s.buffer=buf;s.loop=true;s.playbackRate.value=rate*detune;
   pan.pan.value=(k%2?1:-1)*(.22+.53*random());pan.connect(t.cloud);
   const env=gain(pan,0),g=env.gain;
   s.connect(env);
   const level=amp*win.boost*(.73+.27*random())*(.48+.52*Math.sin(Math.PI*k/count));
   g.setValueAtTime(0,at);g.linearRampToValueAtTime(level,at+len*.47);
   g.linearRampToValueAtTime(0,at+len);
   s.start(at,offset);s.stop(at+len+.002);
 }
}
// Occasionally turn the end of a note around and let it rise into a gap.
function turnAround(t,win,at,amp,side){
 const buf=t.source.buffer,sr=buf.sampleRate,a=buf.getChannelData(0);
 const length=Math.max(1,Math.round(win.length*sr)),start=Math.round(win.start*sr);
 const cut=ctx.createBuffer(1,length,sr),data=cut.getChannelData(0);
 for(let j=0;j<length;j++)data[j]=a[(start+length-1-j)%a.length];
 const s=eventSource(ctx.createBufferSource(),t),pan=ctx.createStereoPanner();
 s.buffer=cut;s.playbackRate.value=clipRate(t)*.5;
 const dur=cut.duration/s.playbackRate.value;
 pan.pan.value=side;pan.connect(t.cloud);
 const env=gain(pan,0);s.connect(env);
 env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(amp,at+.78*dur);
 env.gain.linearRampToValueAtTime(0,at+dur);
 s.start(at);
}
function openAscentRoom(){
 if(ascentRoom)return;
 // Only recorded faders feed this hall. An old studio reverb tail cannot
 // introduce a synth into the guitar-only mix.
 const hall=ctx.createConvolver(),ir=ctx.createBuffer(2,Math.round(ctx.sampleRate*6),ctx.sampleRate);
 const r=randomSeed(841);
 for(let c=0;c<2;c++){
   let z=0;const a=ir.getChannelData(c);
   for(let j=0;j<a.length;j++){
     z=z*.79+.52*(r()-.5);
     a[j]=z*Math.min(1,j/(ctx.sampleRate*.075))*(1-j/a.length)**3;
   }
 }
 hall.buffer=ir;const send=gain(hall,0),out=gain(limiter,0);
 hall.connect(out);ascentRoom={send,out};
}
function mixAscent(){
 const alternate=backing==='other',on=backing==='ascend'||alternate;
 if(on)openAscentRoom();
 if(!ascentRoom)return;
 smooth(ascentRoom.out.gain,alternate?(compareDry?0:other.hall*.014*other.amount/100):on?ascent.space*.017:0);
 if(!on){ascentRoom.send.gain.cancelScheduledValues(ctx.currentTime);smooth(ascentRoom.send.gain,0);return}
 for(const t of tracks.slice(4)){
   if(alternate){otherPath(t);realmLevel(t)}
   if(t.cloud)continue;
   t.fader.connect(ascentRoom.send);
   t.cloud=ctx.createBiquadFilter();t.cloud.frequency.value=2900;t.cloud.Q.value=.35;
   t.cloud.connect(t.filter);
 }
}
function scheduleAscent(bar,time){
 const clips=tracks.slice(4).filter(t=>!silent(t)&&t.source);
 const b=secBar(),e=arcShape(bar).energy;
 ascentRoom.send.gain.setTargetAtTime(.48+.64*e,time,.45);
 clips.forEach((t,i)=>{
   const part=partShape(bar,i,clips.length),tau=bar===0?.015:Math.min(1,b*.26);
   const target=(p,v)=>p.setTargetAtTime(v,time,tau);
   const norm=Math.min(1,Math.sqrt(3/clips.length));
   if(bar===0)t.layer.gain.setValueAtTime(part.dry*norm,time);
   else target(t.layer.gain,part.dry*norm);
   target(t.pan.pan,clamp((t.balance||0)/100+part.pan,-1,1));
   target(t.filter.frequency,part.cutoff);
   // Bound simultaneous granular voices on large projects, rotating the
   // extra parts while the foundation stays put. Dry loops always continue.
   if(part.pad<.005||(clips.length>6&&i>0&&(i-1+Math.floor(bar/2))%(clips.length-1)>=5))return;
   const rate=clipRate(t);
   const win=ringingWindow(t.source.buffer,(time-t.origin)*rate,b*rate,t.peak);
   if(!win)return;
   const r=randomSeed(48317*(bar+1)+789*i),delay=Math.min(b*.8,win.at/rate);
   const voice=(ratio,weight,late=0)=>sustainVoice(t,win,time+delay+late,b-delay-late,ratio,part.pad*weight*norm,r);
   voice(1,.78);
   voice(.5,part.low);
   voice(2,part.high,b*.18);
   if(i===bar%clips.length&&delay<b*.5&&r()<(ascent.path==='wander'?.54:.24))
     turnAround(t,win,time+Math.max(delay,b*.78-win.length*2/rate),part.pad*.83,r()>.5?.55:-.55);
 });
}
