'use strict';
// Only take buffers enter these engines. The dry transport always stays on the grid.
const realms=[
 ['Cathedral','An airy choir grows out of the ringing strings.'],
 ['Gravity','Slow octave descents and a low, reversed undertow.'],
 ['Mirage','Small pieces of a phrase scatter across the stereo field.'],
 ['Erosion','The tape buckles, loses detail, then gathers itself again.'],
 ['Ascension','A long climb from low shadows to a bright choir, then quiet.'],
 ['Odyssey','Your guitar moves through eight scenes. Each new journey changes the order, pacing and featured layers.']
];
let other,compareDry=false;
function resetOther(data){
 other={world:0,amount:80,hall:56};
 for(const k of Object.keys(other)){
   if(Number.isInteger(data?.[k]))other[k]=clamp(data[k],0,k==='world'?realms.length-1:100);
 }
 compareDry=false;
}
resetOther();
function driftGuide(){return backing==='other'&&state.id===0&&state.root===4}
const driftChords=[
 ['Em',[0,0,0,2,2,0],[0,0,0,2,1,0],5],
 ['Cmaj7',[0,0,0,2,3],[0,0,0,2,3],4],
 ['G',[3,0,0,0,2,3],[3,0,0,0,1,2],5],
 ['Dsus2',[0,3,2,0],[0,3,1,0],3]
];
function driftPick(i,beat){return [driftChords[i][3],2,1,0,1,2,-1,-1][beat]}

// Radix-2 FFT. Each inverse frame has the captured magnitude spectrum with
// new phases. Overlap-add a circular series of frames to remove the pick attack
// and keep a stationary spectrum without looping the original waveform.
function transform(re,im,inverse=false){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){
   let bit=n>>1;while(j&bit){j^=bit;bit>>=1}j^=bit;
   if(i<j){let v=re[i];re[i]=re[j];re[j]=v;v=im[i];im[i]=im[j];im[j]=v}
 }
 for(let width=2;width<=n;width*=2){
   const angle=(inverse?2:-2)*Math.PI/width,c=Math.cos(angle),s=Math.sin(angle),half=width>>1;
   for(let block=0;block<n;block+=width){
     let x=1,y=0;
     for(let i=block;i<block+half;i++){
       const j=i+half,u=x*re[j]-y*im[j],v=x*im[j]+y*re[j];
       re[j]=re[i]-u;im[j]=im[i]-v;re[i]+=u;im[i]+=v;
       const next=x*c-y*s;y=x*s+y*c;x=next;
     }
   }
 }
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
function freezeFrame(buf,win,r,at,span,frames=9){
 const sr=buf.sampleRate,n=sr>=64000?16384:sr>=32000?8192:4096,hop=n>>1;
 const a=buf.getChannelData(0),x=new Float64Array(n),y=new Float64Array(n);
 const mag=new Float64Array(hop),taper=new Float64Array(n);
 const first=Math.round(sr*win.start);
 let power=0;
 for(let j=0;j<n;j++){
   const v=a[(first+j)%a.length];
   taper[j]=Math.sin(Math.PI*j/n);x[j]=v*taper[j]*taper[j];power+=v*v;
 }
 transform(x,y);
 for(let j=1;j<hop;j++){
   const hz=sr*j/n;
   if(hz>49&&hz<7100)mag[j]=Math.hypot(x[j],y[j])/(1+(hz/3200)**2);
 }
 // Add two quieter snapshots from this bar so an arpeggio leaves a chord.
 for(const where of [.32,.62]){
   const begin=Math.floor((at+span*where)*sr);
   y.fill(0);
   for(let j=0;j<n;j++)x[j]=a[((begin+j)%a.length+a.length)%a.length]*taper[j]*taper[j];
   transform(x,y);
   for(let j=1;j<hop;j++){
     const hz=sr*j/n;
     if(hz>49&&hz<7100)mag[j]+=.6*Math.hypot(x[j],y[j])/(1+(hz/3200)**2);
   }
 }
 const out=ctx.createBuffer(1,hop*frames,sr),s=out.getChannelData(0);
 for(let frame=0;frame<frames;frame++){
   x[0]=y[0]=x[hop]=y[hop]=0;
   for(let j=1;j<hop;j++){
     const phase=r()*Math.PI*2;
     x[j]=x[n-j]=mag[j]*Math.cos(phase);
     y[j]=mag[j]*Math.sin(phase);y[n-j]=-y[j];
   }
   transform(x,y,true);
   for(let j=0;j<n;j++)s[(frame*hop+j)%s.length]+=x[j]*taper[j];
 }
 const {peak,rms}=stats(s),level=Math.min(3.4,Math.sqrt(power/n)/(rms+1e-9),.9/(peak+1e-9));
 for(let j=0;j<s.length;j++)s[j]*=level;
 return out;
}
// Every path returns before its own track fader. Limit regeneration in the
// delay loop itself, independent of the output limiter and the mix volume.
function otherPath(t){
 if(t.realm)return t.realm;
 const out=gain(t.filter,0),tap=ctx.createDelay(2),tone=ctx.createBiquadFilter(),regen=gain(tap,0);
 tone.frequency.value=2700;tone.Q.value=.38;
 tap.connect(tone);tone.connect(regen);tone.connect(gain(out,.43));
 const inlet=gain(out);inlet.connect(tap);
 const focus=gain(out,0);
 return t.realm={out,tap,tone,regen,inlet,focus};
}
function releaseRealm(t){
 if(!t.realm)return;
 for(const node of Object.values(t.realm))node.disconnect();
 t.realm=null;
}
function realmLevel(t){
 if(!t.realm)return;
 const depth=compareDry?0:other.amount/100;
 smooth(t.realm.out.gain,depth,.09);
 // In Odyssey the foreground is a separate, automated send, so adjusting
 // a track or comparing the original never rewrites its scheduled dynamics.
 if(!inOdyssey()){
   t.realm.focus.gain.cancelScheduledValues(ctx.currentTime);
   smooth(t.realm.focus.gain,0,.18);
   smooth(t.realm.tone.frequency,2700,.2);
 }
 smooth(t.layer.gain,inOdyssey()?(1-depth)**2:1-depth*.94,.09);
}
function otherVoice(t,buffer,at,rate,dur,vol,side,attack=.36,wow=0,repeat=true){
 if(vol<.001||dur<.025)return;
 const s=eventSource(ctx.createBufferSource(),t),p=ctx.createStereoPanner(),env=gain(p,0);
 s.buffer=buffer;s.loop=repeat;s.playbackRate.value=rate;
 p.pan.value=side;p.connect(t.realm.inlet);s.connect(env);
 if(wow){
   const speed=s.playbackRate;speed.setValueAtTime(rate,at);
   for(let j=1;j<=6;j++)speed.linearRampToValueAtTime(rate*(1+wow*Math.sin(j*2.64+at*.51)),at+dur*j/6);
 }
 const g=env.gain;
 g.setValueAtTime(0,at);g.linearRampToValueAtTime(vol,at+attack*dur);
 g.linearRampToValueAtTime(vol*.76,at+Math.max(attack,.64)*dur);
 g.linearRampToValueAtTime(0,at+dur);
 s.start(at);s.stop(at+dur+.003);
}
function fragment(buf,at,span,reverse,wear){
 const sr=buf.sampleRate,n=Math.max(1,Math.round(span*sr)),a=buf.getChannelData(0);
 const b=ctx.createBuffer(1,n,sr),copy=b.getChannelData(0),start=Math.round(at*sr);
 const steps=2**Math.round(15-9*wear),stride=1+Math.floor(5*wear);
 let sample=0;
 for(let i=0;i<n;i++){
   if(i%stride===0){
     const v=a[(start+(reverse?n-1-i:i))%a.length];
     sample=wear?Math.round(Math.tanh(v*(1+wear*2))*steps)/steps/(1+wear):v;
   }
   copy[i]=sample*Math.min(1,i/(sr*.009),(n-1-i)/(sr*.009));
 }
 return b;
}
function otherEnergy(bar){
 const x=bar/state.period%1;
 if(other.world===4)return .06+.94*ease(x/.8)*(1-ease((x-.8)/.2));
 return .49+.24*Math.cos(bar*.317)+.17*Math.sin(bar*.132);
}
function scheduleOther(bar,time,only=null){
 const all=tracks.slice(4).filter(t=>t.source&&!silent(t)),b=secBar(),world=other.world;
 if(inOdyssey())return scheduleOdyssey(bar,time,all,only);
 const e=otherEnergy(bar),r=randomSeed(7387+bar*51473+world*971);
 ascentRoom.send.gain.setTargetAtTime(.39+.53*e,time,.65);
 for(const [i,t] of all.entries()){
   if(only&&t!==only)continue;
   const path=otherPath(t),buf=t.source.buffer,rate=clipRate(t);
   const norm=Math.min(1,Math.sqrt(2/all.length)),at=(time-t.origin)*rate;
   const sway=Math.sin(bar/(2.9+i*.9)+i*2.51);
   const feedback=[.23,.34,.46,.53,.29][world]+e*.14;
   path.regen.gain.setTargetAtTime(feedback,time,.25);
   path.tap.delayTime.setTargetAtTime(Math.min(1.7,b*[.19,.25,.09375,.128,.1875][world])*(world===3?1+.045*sway:1),time,.39);
   // Keep long sessions bounded. Rotate the extra voices in large sessions.
   if(all.length>4&&(i+Math.floor(bar/2))%all.length>=4)continue;
   const win=ringingWindow(buf,at,b*rate,t.peak);
   if(!win)continue;
   const amp=norm*win.boost*(.82+.18*sway),choir=world===0||world===4;
   if(choir){
     const pad=freezeFrame(buf,win,r,at,b*rate),level=amp*(world===4?.23+.65*e:.69+.19*e);
     const sing=(pitch,weight,pan,offset,length)=>otherVoice(t,pad,time+b*offset,rate*pitch,b*length,weight*level,pan,.33,.002);
     sing(.997,.67,-.61,0,1.4);sing(1.004,.61,.62,.06,1.32);
     sing(.5,world===4?.82-.28*e:.25,.16*sway,0,1.22);
     sing(2,world===4?.45*ease((e-.48)/.45):.12+.1*e,.58*sway,.25,1.09);
   }
   if(world===1||world===4){
     const cut=fragment(buf,win.start,win.length,true,0);
     const weight=amp*(world===1?1:.52*(1-e));
     otherVoice(t,cut,time,rate*.5,b*1.23,.79*weight,-.17,.51,.006);
     otherVoice(t,cut,time+b*.22,rate*.25,b*.93,.34*weight,.13,.55,.004);
   }
   if(world===2||world===3||(world===4&&e>.44)){
     const tape=world===3,wear=tape?.18+.78*(.5+.5*Math.sin(.23*bar+i-1.56)):0;
     const count=tape?4:7+Math.floor(e*7);
     for(let k=0;k<count;k++){
       const pitch=tape?[1,.5,1,.5][k]:[1,2,.5,1,2][Math.floor(r()*5)];
       const pos=tape?Math.floor(r()*4)/4:r();
       const span=win.length*(tape?.53+.44*r():.16+.4*r());
       const slice=fragment(buf,win.start+pos*(win.length-span),span,tape?k%2===1:r()>.52,wear);
       const dur=tape?b*(.27+.14*r()):Math.min(.72,span/(pitch*rate)*(1.4+r()));
       const weight=world===4?.32*e:tape?.72:.57;
       otherVoice(t,slice,time+k*b/count,rate*pitch,dur,amp*weight*(.67+.33*r()),r()*1.86-.93,tape?.23:.44,tape?.009+.045*wear:.005);
     }
   }
 }
}
