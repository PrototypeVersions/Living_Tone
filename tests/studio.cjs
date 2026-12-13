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
const code=['music.js','loops.js','audio.js','panels.js'].map(n=>fs.readFileSync(__dirname+'/../'+n,'utf8')).join('\n');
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
 console.log('Fixed loop, anchor, second take, WAV, count-in and cancellation passed');
 console.log('Mock transport, take, project round-trip and corrupted project checks passed');
})()`,env).catch(e=>{console.error(e);process.exitCode=1});
