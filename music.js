'use strict';
// Scale degrees for the bed, chord colors and the answering voice share a tonic.
const worlds = [
  {name:'Silver Tide',feel:'Ambient',key:2,bpm:68,chords:[0,5,2,6],tone:[24,32,34,28],tip:'Let the low D string ring. Play two high notes and leave the next bar empty. Listen for them coming back.'},
  {name:'Glass Garden',feel:'Psychedelic',key:9,bpm:84,chords:[0,3,6,0],tone:[35,64,27,44],tip:'Slide between the marked notes on one string. Fade in with the volume knob for a bowed sound.'},
  {name:'Night Train',feel:'Slow blues',key:4,bpm:76,chords:[0,0,3,0,5,4,0,4],tone:[46,12,17,14],tip:'Answer a short low phrase one octave up. Bend the minor third slightly sharp, then settle back on the root.'},
  {name:'Black Sun',feel:'Heavy',key:4,bpm:104,chords:[0,0,5,6],tone:[59,8,11,8],tip:'Mute the low E with your palm. Alternate tight eighth notes with one wide, ringing fifth.'},
  {name:'Still Air',feel:'Minimal',key:7,bpm:56,chords:[0,2,3,5],tone:[18,24,44,19],tip:'Play one held note per chord. Try a natural harmonic at fret 12 on the G string. Let silence become part of the loop.'}
];
const notes='C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' '), minor=[0,2,3,5,7,8,10];
const degree=n=>minor[(n%7+7)%7]+Math.floor(n/7)*12;
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
function randomSeed(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
function stats(a){
  let peak=0,power=0;
  for(let x of a){peak=Math.max(peak,Math.abs(x));power+=x*x}
  const rms=Math.sqrt(power/Math.max(a.length,1));
  return {peak,rms,match:Math.min(15.85,.085/(rms||1),.84/(peak||1))};
}
// Find eventful spans with quiet endpoints, then suppress nearby candidates.
function phrases(a,sr,bar){
  const step=Math.max(1,Math.round(sr*.04)), bins=[],rank=[];
  let max=0;
  for(let i=0;i<a.length;i+=step){
    let e=0;for(let j=i;j<Math.min(i+step,a.length);j++)e+=a[j]*a[j];
    bins.push(Math.sqrt(e/step));max=Math.max(max,bins.at(-1));
  }
  const size=Math.min(a.length,Math.round(bar*sr*(a.length>=2*bar*sr?2:1)));
  const w=Math.max(1,Math.floor(size/step));
  for(let i=0;i*step+size<=a.length;i+=2){
    let energy=0,flux=0,active=0;
    for(let j=i;j<i+w;j++){
      energy+=bins[j];flux+=Math.max(0,bins[j]-(bins[j-1]||0));active+=bins[j]>max*.1;
    }
    const edge=bins[i]+bins[i+w-1];
    rank.push({start:i*step/sr,length:size/sr,score:(energy+flux*3)/w+max*.18*active/w-edge*.18});
  }
  const best=[];
  for(let p of rank.sort((x,y)=>y.score-x.score)){
    if(best.every(q=>Math.abs(p.start-q.start)>p.length*.74))best.push(p);
    if(best.length===8)break;
  }
  return best;
}
const stages=['Arrival','Bloom','Undertow','Dissolve','Return'];
function movement(bar,period){
  const position=(bar%period)*5/period,stage=Math.floor(position), phase=position-stage;
  const levels=[.38,.96,.75,.12,.66,.38],smooth=(1-Math.cos(phase*Math.PI))*.5;
  return {stage,phase,energy:levels[stage]*(1-smooth)+levels[stage+1]*smooth};
}
// Events in beats. Small deterministic variations keep a bar stable during scheduling.
function score(id,bar,energy,motion,root){
  const w=worlds[id], r=randomSeed(241+bar*857+id*7653), out=[];
  const d=w.chords[Math.floor(bar/2)%w.chords.length], base=36+root;
  const add=(voice,t,n,len,amp,pan=0)=>out.push({voice,t,n,len,amp,pan});
  const chord=[0,2,4,id===3?7:6].map(i=>degree(i+d));
  const blues=id===2, heavy=id===3;
  if(bar%2===0)chord.forEach((n,i)=>add(0,i*.038,base+12+n-(n>14?12:0),8.8,(heavy?.019:.042)*(.68+energy*.5),[-.46,.3,-.16,.54][i]));
  const rhythm=heavy?[0,.5,1,1.75,2.5,3,3.5]:blues?[0,1.66,2,3.66]:id===1?[0,1.5,2.5]:[0,2.5];
  rhythm.forEach((t,i)=>{
    if(i&&r()>energy+.12)return;
    add(2,t,base+degree(d+(i&&r()<.27?4:0))-12,heavy?.37:blues?.8:i?1.45:2.65,heavy?.14:.095);
  });
  const pattern=[[0,4,8,6,4,2],[0,2,6,8,11,6],[4,2,0,6,2,0],[0,4,7,4,0,4],[8,6,4,2,0,4]][id];
  const steps=blues?[0,.666,1,1.666,2,2.666,3,3.666]:[0,.5,1,1.5,2,2.5,3,3.5];
  steps.forEach((t,i)=>{
    if(r()>(.18+energy*.62)*(id===4?.48:1) && !(i===0&&bar%2===0))return;
    const j=(i+bar%2*3+(r()<motion*.25?2:0))%pattern.length;
    add(1,t+r()*.018,base+12+degree(d+pattern[j]),heavy?.65:2.4,.05+r()*.035,(r()-.5)*1.3);
  });
  if(energy>.49 || bar%4===3){
    const pitch=base+24+degree(d+[0,2,4,6][Math.floor(r()*4)]);
    add(3,r()>.5?1:2,pitch,3.4,.034,(r()-.5)*1.5);
    if(r()<motion*energy)add(3,3,pitch-12,3,.026,.5);
  }
  return out;
}
if(typeof module!=='undefined')module.exports={worlds,stats,phrases,score,movement,clamp};

// Extract the rhythm and relative brightness of a phrase. Brightness is used
// for contour, not as a pitch estimate, so this also works with chords or fuzz.
function imprint(samples,sr,phrase){
 const start=Math.floor(phrase.start*sr),span=Math.round(phrase.length*sr);
 const features=[];
 for(let i=0;i<16;i++){
   let power=0,change=0;
   const a=start+Math.floor(i*span/16),b=Math.min(samples.length,start+Math.floor((i+1)*span/16));
   for(let j=a+1;j<b;j++){
     power+=samples[j]**2;change+=(samples[j]-samples[j-1])**2;
   }
   const rms=Math.sqrt(power/Math.max(1,b-a)),prev=features.at(-1)?.rms||0;
   features.push({i,rms,flux:rms-.87*prev,color:Math.sqrt(change/(power+1e-12))});
 }
 const peak=Math.max(...features.map(f=>f.rms)),accents=[];
 for(const f of features.sort((a,b)=>b.flux-a.flux)){
   if(f.rms>peak*.12&&f.flux>.035*peak&&accents.every(g=>Math.abs(g.i-f.i)>1))accents.push(f);
   if(accents.length===5)break;
 }
 const ranked=accents.slice().sort((a,b)=>a.color-b.color);
 return accents.sort((a,b)=>a.i-b.i).map(f=>({step:f.i,weight:f.rms/peak,rank:ranked.indexOf(f)}));
}
function reply(pattern,id,bar,root,stage){
 const w=worlds[id],d=w.chords[Math.floor(bar/2)%w.chords.length];
 return pattern.map(({step,rank,weight})=>{
   const j=stage===2?pattern.length-rank-1:rank;
   const n=48+root+degree(d+[0,2,4,6,7][j]);
   return {voice:stage===3?3:1,t:(stage===4?15-step:step)/4,n:n>83?n-12:n,len:1.5+weight,amp:.038+.043*weight,pan:.48*Math.sin(step*2)};
 });
}
if(typeof module!=='undefined')Object.assign(module.exports,{imprint,reply});
