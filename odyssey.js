'use strict';
// A route is a score in bars, independent of the length of any recording.
// Reopening the same project replays the route from the beginning. Later
// passages have their own durations, order, featured parts and source windows.
const ODYSSEY=5;
function inOdyssey(){return backing==='other'&&other.world===ODYSSEY}
const routes=new Map();
const landscapes={
 // title, direct, cloud, lower octave, upper octave, fragments, space, energy
 home:['First light',.86,.15,.05,0,.02,.27,.26],
 deep:['Undertow',.08,.36,.55,0,.09,.72,.45],
 glass:['Prisms',.12,.28,.03,.23,.6,.57,.57],
 tide:['Slow waves',.04,.59,.18,.14,.1,.83,.61],
 hush:['Still water',.01,.05,.02,0,0,.68,.04],
 echo:['Recollection',.22,.25,.08,.04,.23,.65,.34],
 bloom:['Open sky',.12,.81,.26,.41,.24,.94,.98],
 shore:['Return',.72,.22,.04,0,.03,.31,.29]
};
function routeFor(round){
 const key=round+'/'+state.period;
 if(routes.has(key))return routes.get(key);
 const r=randomSeed((round+21)*1597334677>>>0);
 const middle=round===0?['deep','glass','hush','echo','tide','bloom']:
  [['glass','deep','hush','echo','bloom','tide'],['tide','echo','deep','bloom','hush','glass'],
   ['deep','tide','glass','hush','echo','bloom'],['echo','hush','glass','deep','tide','bloom']][Math.floor(r()*4)];
 const names=['home',...middle,'shore'];
 const weights=names.map(k=>({home:6,deep:11,glass:10,tide:12,hush:5,echo:10,bloom:16,shore:10})[k]*(round?.68+.68*r():1));
 // A rest should still feel like a breath if the user chooses a one-hour arc.
 const gap=names.indexOf('hush');
 weights[gap]=Math.min(weights[gap],520/state.period);
 const sum=weights.reduce((a,b)=>a+b);
 let total=0,end=0;
 const plan=names.map((name,i)=>{
   const start=end;total+=weights[i];
   end=Math.max(start+1,Math.round(state.period*total/sum));
   return {name,start,end,lead:round===0?[0,0,1,2,2,0,1,0][i]:Math.floor(r()*127),salt:Math.floor(r()*1e7)};
 });
 if(routes.size>=8)routes.clear();
 routes.set(key,plan);return plan;
}
function passageAt(pos){
 const round=Math.floor(pos/state.period),x=pos-round*state.period;
 const plan=routeFor(round),i=plan.findIndex(s=>x<s.end),s=plan[i];
 const local=x-s.start,size=s.end-s.start,phase=local/size;
 const prev=landscapes[plan[Math.max(0,i-1)].name],next=landscapes[s.name];
 const u=ease(local/Math.min(2.5,size*.43));
 const [direct,pad,low,high,pieces,space,energy]=next.slice(1).map((v,j)=>prev[j+1]+u*(v-prev[j+1]));
 return {...s,round,index:i,local,phase,title:next[0],direct,pad,low,high,pieces,space,energy};
}
// Pick a real, ringing window from a past bar. Store references only, never a
// copy of the audio. The key follows the active buffer, tempo and tape speed.
const recollections=new WeakMap();
function recallWindow(t,span,choice){
 const buf=t.source.buffer;
 let memo=recollections.get(buf);
 if(!memo||memo.span!==span){
   const slots=Math.min(16,Math.max(1,Math.ceil(buf.duration/span-.00001)));
   const events=[];
   for(let i=0;i<slots;i++){
     const at=i*span,win=ringingWindow(buf,at,Math.min(span,buf.duration-at),t.peak);
     if(win)events.push({win,at});
   }
   memo={span,events};recollections.set(buf,memo);
 }
 return memo.events.length?memo.events[choice%memo.events.length]:null;
}
// Only one pass through a cut string. Repeating a very short sample under
// a long envelope produced a regular thudding sound on some decays.
function driftNote(t,buf,from,length,when,pitch,volume,side,reverse,attack){
 if(length<.05||volume<.002)return;
 const sample=fragment(buf,from,length,reverse,0);
 otherVoice(t,sample,when,pitch,length/pitch,volume,side,attack,0,false);
}
function scheduleOdyssey(bar,time,all,only){
 const s=passageAt(bar),b=secBar(),n=all.length,lead=s.lead%n;
 const phase=s.round*state.period+s.start;
 const lost=s.name==='hush',remember=s.name==='echo',full=s.name==='bloom';
 const free=remember||lost;
 const unison=s.name==='home'||s.name==='shore';
 const pulse=.92+.08*Math.sin(bar*.33);
 ascentRoom.send.gain.setTargetAtTime(s.space,time,.44*b);
 for(const [i,t] of all.entries()){
   if(only&&t!==only)continue;
   const path=otherPath(t),buf=t.source.buffer,rate=clipRate(t),span=b*rate;
   const r=randomSeed((bar*17987+s.salt+i*99001)>>>0);
   const pan=Math.sin(.23*bar+i*2.4)*.66;
   const center=i===lead,breath=.5+.5*Math.cos((bar-phase)*(.41+i*.031)+i*2.3);
   // The original stays time-locked for comparison and for subsequent takes.
   // In the middle passages only a featured player breaks the surface.
   let presence=unison?(center?1:.3+.6*breath):center?.74+.26*breath:.09*breath;
   if(s.name==='home'&&s.round===0)presence=i===0?1:ease((s.local-1.25*i)/2);
   if(free)presence=0;
   const dry=presence*s.direct;
   if(bar===0||only)path.focus.gain.setValueAtTime(dry,time);
   else path.focus.gain.setTargetAtTime(dry,time,b*.32);
   path.regen.gain.setTargetAtTime(.19+s.space*.27,time,b*.25);
   path.tap.delayTime.setTargetAtTime(Math.min(1.65,b*.1875),time,.23);
   path.tone.frequency.setTargetAtTime(1450+2400*s.high+650*s.energy,time,b*.4);
   // A pause for the tail of the previous scene. A single partial returns.
   if(lost&&(!center||s.local!==Math.floor((s.end-s.start)*.68)))continue;
   if(remember&&!center)continue;
   if(n>4&&(i-lead+n)%n>=4)continue;
   if(!center&&!unison&&!full&&breath<.29)continue;
   let at=(time-t.origin)*rate;
   let win=ringingWindow(buf,at,span,t.peak);
   // Reach back to the same player's opening phrase, first backwards, then
   // forward. Select different notes in later arcs, not a new synth voice.
   const memory=free||(s.name==='glass'&&center&&r()<.32);
   if(memory){
     const token=free?Math.floor(s.local/3)+s.round*3:Math.floor(r()*16);
     const found=recallWindow(t,span,token);
     if(found){at=found.at;win=found.win}
   }
   if(!win)continue;
   const norm=Math.min(1,Math.sqrt(2/Math.min(4,n)));
   const role=free?1:center?1:full?.8+.2*breath:.25+.63*breath;
   const gain=norm*role*win.boost*pulse;
   const lag=(center?.035:.18)*r()*b;
   // Two long, overlapping resyntheses give a changing chord without
   // rearticulating the picked notes. Shorter foreground events drift over it.
   if(s.pad>.025){
     const frame=freezeFrame(buf,win,r,at,span,17);
     const stretch=1.3+.47*r(),offset=time+lag;
     const sing=(speed,level,side,length,delay=0)=>
       otherVoice(t,frame,offset+delay*b,rate*speed,b*length,level*gain,side,.42,.0025);
     sing(.997,(lost?.12:s.pad*.72),-.59+.24*pan,stretch);
     sing(1.003,(lost?.12:s.pad*.72),.59+.24*pan,stretch+.14,.09);
     if(s.low>.06)sing(.5,s.low,.19*pan,stretch+.27);
     if(s.high>.025)sing(2,s.high*(.55+.45*breath),-pan,stretch*.86,.18);
     // A fifth only beside a lone remembered tone, away from the chord bed.
     if(remember&&s.local%3===1)sing(1.5,.15,.57,1.37,.32);
   }
   if(s.name==='deep'&&r()<.77){
     driftNote(t,buf,win.start,win.length,time+b*.42,.5*rate,gain*.42,pan,true,.76);
   }
   if(remember&&s.local%3!==1){
     const len=Math.min(2.7,buf.duration,span*.8);
     const start=(at+win.at-.025+buf.duration)%buf.duration;
     const reverse=s.local%3===0;
     driftNote(t,buf,start,len,time+lag,rate*(reverse?.5:1),.63*gain,-pan,reverse,reverse?.72:.025);
   }
   if(!lost&&s.pieces>.06){
     const count=Math.min(6,Math.ceil(8*s.pieces*r()));
     for(let k=0;k<count;k++){
       const fraction=(k+.15+.58*r())/count,len=win.length*(.43+.54*r());
       const pitch=r()<.25?.5:r()<.4?2:1;
       driftNote(t,buf,win.start+(win.length-len)*r(),len,time+b*fraction,
         rate*pitch*(.994+.012*r()),s.pieces*.68*gain,1.7*r()-.85,r()>.47,.2+.44*r());
     }
   }
 }
}
