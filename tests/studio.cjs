// Deterministic, device-free transport test. AudioParams record targets without rendering sound.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Parameter{
 setValueAtTime(v,t){assert(Number.isFinite(v)&&Number.isFinite(t));this.value=v}
 linearRampToValueAtTime(...a){this.setValueAtTime(...a)}
 exponentialRampToValueAtTime(...a){this.setValueAtTime(...a)}
 setTargetAtTime(...a){this.setValueAtTime(...a)}
 cancelScheduledValues(){}
}
class Node {
 constructor(){for(const key of 'gain threshold knee ratio attack release pan frequency Q delayTime detune playbackRate'.split(' '))this[key]=new Parameter()}
 connect(n){assert(n);return n}
 disconnect(){}
 start(at,where=0){assert(Number.isFinite(at)&&Number.isFinite(where)&&at>=0)}
 stop(at){if(!at)this.onended?.()}
}
class AudioContext{
 constructor(){Object.assign(this,{currentTime:0,state:'running',destination:new Node(),sampleRate:24000})}
 createBuffer(n,length,sampleRate){
   const a=Array.from({length:n},()=>new Float32Array(length));
   return {length,sampleRate,duration:length/sampleRate,getChannelData:i=>a[i],copyToChannel:(b,i)=>a[i].set(b)};
 }
}
for(const name of 'Gain Analyser Convolver DynamicsCompressor Delay Oscillator BiquadFilter StereoPanner MediaStreamDestination BufferSource'.split(' '))AudioContext.prototype['create'+name]=()=>new Node();
class AudioWorkletNode extends Node{
 constructor(ctx,type,opts){super();this.params=opts.processorOptions;this.port={postMessage(){}}}
}
const env={assert,AudioWorkletNode,setTimeout(fn){env.clean=fn},AudioContext,window:{AudioContext},Worker:class{},Blob,URL,TextEncoder,TextDecoder,console,
 confirm:()=>true,transport(){},renderTracks(){},renderScene(){},refreshRecorder(){},toast(){},bind(){},inputUI(){},$:()=>({close(){}})};
const code=['music.js','loops.js','audio.js','ascent.js','otherworlds.js','odyssey.js','panels.js'].map(n=>fs.readFileSync(__dirname+'/../'+n,'utf8')).join('\n');
vm.runInNewContext(code+`
(async()=>{
 tracks=voices.map(name=>({name,volume:78}));
 await play();assert(playing&&active.size>10);
 take=[Float32Array.from({length:24000},(_,i)=>.19*Math.sin(i*.063))];takeSize=24000;
 finishTake();assert.equal(tracks.length,5);
 const clip=tracks[4];assert.equal(clip.buffer.duration,1);
 for(let n=0;n<30;n++){ctx.currentTime+=.5;tick()}
 assert(nextBar>4);assert(active.size>70);
 const project=packSession();
 halt(false);assert.equal(active.size,0);assert(paused>0);
 await play();assert(playing);
 const backup=clip.buffer.getChannelData(0).slice();clip.buffer.getChannelData(0).fill(0);
 await restore(project);assert(!playing);assert.equal(tracks.length,5);
 assert.deepEqual(tracks[4].buffer.getChannelData(0),backup);
 await assert.rejects(restore(project.slice(0,project.size-1)));
 await play();halt();assert.equal(elapsed(),0);
 liveStream=true;inputNode=ctx.createGain();backing='rhythm';
 await capture();assert.equal(fixed.bars,8);assert.equal(fixed.clicks.length,4);
 assert.equal(fixed.index,0);assert.equal(started,fixed.start);
 ctx.currentTime=fixed.end+.004;
 const samples=Float32Array.from({length:fixed.frames},(_,i)=>Math.cos(i*.01)*.13);
 finishFixed(fixed,{samples});assert(!fixed);assert.equal(tracks[5].bars,8);
 assert.equal((await guitarWav(tracks[5].buffer).arrayBuffer()).byteLength,44+samples.length*2);
 ctx.currentTime+=.8;await capture();assert.equal(fixed.index,10);
 const position=fixed.index;
 ctx.currentTime=fixed.end+.05;finishFixed(fixed,{samples});
 assert.equal(tracks[6].anchor,position);halt();
 const saved=packSession();backing='studio';await restore(saved);
 assert.equal(tracks[6].anchor,position);assert.equal(backing,'rhythm');
 await capture();await capture();assert(!playing&&!fixed);
 backing='ascend';tracks[0].solo=true;
 tracks[4].mute=true;
 tracks[5].reverse=true;
 const original=tracks[5].buffer.getChannelData(0).slice();
 for(const path of ['rise','wander']){
   resetAscent({path,space:49});
   state.period=20;
   await play();
   for(let bar=1;bar<21;bar++){
     ctx.currentTime=started+bar*secBar();
     tick();
   }
   // Muted transport still runs in sync, with its fader at zero and no derived voices.
   assert([...active].every(s=>s.owner?.buffer&&(s.owner!==tracks[4]||s===tracks[4].source)));
   assert.equal(tracks[4].fader.gain.value,0);
   assert(active.size>40);
   assert.equal(tracks[0].fader.gain.value,0);
   assert.deepEqual(tracks[5].buffer.getChannelData(0),original);
   assert.equal(tracks[5].source.playbackRate.value,clipRate(tracks[5]));
   arcHold=6;assert.deepEqual(partShape(8,1,2),partShape(40,1,2));
   halt();assert.equal(active.size,0);assert.equal(arcHold,null);
 }
 const build=packSession();backing='studio';resetAscent();
 await restore(build);assert.equal(backing,'ascend');assert.equal(ascent.path,'wander');assert.equal(ascent.space,49);
 await play();halt(false);await play();halt();
 backing='other';state.id=0;state.root=4;state.bpm=60;
 assert.equal([0,2,4,6].map(i=>chordAt(i).name).join(' '),'Em Cmaj7 G Dsus2');
 for(let w=0;w<5;w++){
   resetOther({world:w,amount:86,hall:47});
   await play();
   ctx.currentTime=started+4.01;tick();
   assert([...active].every(s=>s.owner?.buffer));
   assert([...active].some(s=>s.owner?.buffer&&s!==s.owner.source));
   assert.equal(tracks[5].realm.out.gain.value,.86);
   compareDry=true;mix();
   assert.equal(tracks[5].realm.out.gain.value,0);assert.equal(tracks[5].layer.gain.value,1);
   assert.equal(ascentRoom.out.gain.value,0);
   halt();assert.equal(active.size,0);assert(!tracks[5].realm);
   assert.deepEqual(tracks[5].buffer.getChannelData(0),original);
 }
 // Import an earlier Ascension project explicitly into Odyssey. An ordinary
 // restore below must still open the user's original world.
 const realmProject=packSession();
 await restore(realmProject,true);
 assert(inOdyssey());assert.equal(tracks.length,7);assert.equal(other.amount,86);
 assert.deepEqual(tracks[5].buffer.getChannelData(0),original);
 state.period=80;
 for(const period of [20,21,80,240,900,2400]){
   state.period=period;
   for(let i=0;i<40;i++){
     const plan=routeFor(i);
     assert.equal(plan.length,8);assert.equal(plan.at(-1).end,period);
     assert.equal(new Set(plan.map(s=>s.name)).size,8);
     for(const scene of plan){
       assert(scene.start<scene.end);
       assert.equal(passageAt(i*period+scene.start).name,scene.name);
     }
   }
 }
 state.period=80;
 assert.notDeepEqual(routeFor(0).map(s=>s.start),routeFor(1).map(s=>s.start));
 await play();
 for(let i=1;i<=95;i++){
   ctx.currentTime=started+4*i;tick();
   assert(![...active].some(s=>!s.owner?.buffer||(s.owner.mute&&(s!==s.owner.source||s.owner.fader.gain.value!==0))));
   // Drop completed nodes in the mock just as the audio thread does.
   for(const s of active)if(s!==s.owner.source)s.stop();
 }
 assert.deepEqual(tracks[5].buffer.getChannelData(0),original);
 compareDry=true;mix();assert.equal(tracks[5].realm.out.gain.value,0);
 assert.equal(tracks[5].layer.gain.value,1);compareDry=false;mix();
 other.world=4;mix();assert.equal(tracks[5].realm.focus.gain.value,0);
 other.world=5;mix();halt();assert.equal(active.size,0);
 await restore(packSession());assert(inOdyssey());
 console.log('Odyssey · old project, eight scenes, 240 routes, mute, bypass, source and project round trip passed');
 backing='studio';resetOther();
 await restore(realmProject);assert.equal(backing,'other');assert.equal(other.world,4);
 assert(!compareDry);assert.equal(other.amount,86);
 await capture();assert.equal(fixed.frames,ctx.sampleRate*32);
 for(let i=0;i<8;i++){ctx.currentTime=started+.001+i*4;tick()}
 assert.equal(fixed.clicks.length,4);
 assert.equal(kitBus.gain.value,.68);assert.equal(clickBus.gain.value,0);
 const guides=()=>[...active].filter(s=>s.otherGuide);
 assert.equal(guides().length,8*4+Array.from({length:8},(_,i)=>rhythmScore(i).length).reduce((a,b)=>a+b));
 assert.equal([0,2,4,6].map(i=>rhythmScore(i)[0][2]%12).join(' '),'4 0 7 2');
 assert(!otherGuideBar(fixed.index-1)&&!otherGuideBar(fixed.index+8));
 ctx.currentTime=fixed.end+.004;tick();
 const after=Float32Array.from({length:fixed.frames},(_,i)=>.11*Math.sin(i*.12));
 finishFixed(fixed,{samples:after});
 assert(tracks.at(-1).source);assert([...active].some(s=>s.owner===tracks.at(-1)&&s!==s.owner.source));
 halt();
 assert(!otherGuideBar(0));
 tracks=tracks.slice(0,4);
 await play();assert(guides().length>0);
 otherGuide='click';guideLevels();assert.equal(kitBus.gain.value,0);assert.equal(clickBus.gain.value,.68);
 otherGuide='quiet';guideLevels();assert.equal(kitBus.gain.value,0);assert.equal(clickBus.gain.value,0);
 otherGuide='rhythm';guideLevels();
 await capture();assert.equal(guides().length,0);assert(!otherGuideBar(fixed.index-1));
 ctx.currentTime=fixed.start;tick();assert(guides().length>0);
 cancelFixed();assert.equal(guides().length,0);halt();
 loopBars=0;await capture();assert(take&&playing&&guides().length);
 take=[samples.slice(0,24000)];takeSize=24000;finishTake();
 assert.equal(guides().length,0);halt();
 console.log('Otherworlds · guide roots, rehearsal, take, cancellation, free recording, click and off passed');
 const x=Float64Array.from({length:8192},(_,i)=>Math.sin(i*.021)),y=new Float64Array(x.length),z=x.slice();
 transform(x,y);transform(x,y,true);
 assert(x.every((v,i)=>Math.abs(v-z[i])<1e-9));
 console.log('Otherworlds · five engines, isolated sources, bypass, save, capture, immediate handoff and FFT passed');
 console.log('Both Ascend paths, source isolation, hold, saved settings, original samples and grid lock passed');
 console.log('Fixed loop, anchor, second take, WAV, count-in and cancellation passed');
 console.log('Mock transport, take, project round-trip and corrupted project checks passed');
})()`,env).catch(e=>{console.error(e);process.exitCode=1});
