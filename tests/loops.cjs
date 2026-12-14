const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const env={console,assert,AudioWorkletProcessor:class{constructor(){this.port={postMessage:data=>this.data=data}}}};
const code=['music.js','loops.js','audio.js','ascent.js','otherworlds.js','odyssey.js'].map(n=>fs.readFileSync(__dirname+'/../'+n,'utf8')).join('\n');
vm.runInNewContext(code+`
let Processor,currentFrame=0,sampleRate=24000;
function registerProcessor(name,Class){Processor=Class}
registerLoopCapture();
for(const sr of [24000,44100,48000,96000])for(const bpm of [45,68,93,128,160])for(const bars of [2,4,8,16]){
 const p=loopPlan(14.587,1.162,bpm,bars,sr);
 assert(p.start-14.587>p.beat*4);
 assert(Math.abs(p.frames/sr-bars*240/bpm)<=.5001/sr);
 const t={rate:1,bars,anchor:p.index%(bars*2),buffer:{duration:p.frames/sr}};
 for(const ratio of [.5,1,2]){
   t.rate=ratio;state.bpm=bpm;
   const offset=gridOffset(t,p.start-1.162);
   assert(Math.min(offset,secBar()*bars/t.rate-offset)<1e-8);
   assert(Math.abs(t.buffer.duration/clipRate(t)-secBar()*bars/ratio)<1e-8);
 }
}
const p=loopPlan(.23,null,68,2,sampleRate),node=new Processor({processorOptions:p});
const expected=i=>Math.fround(((i%223)-111)/128);
for(currentFrame=0;currentFrame<p.first+p.frames+1024;currentFrame+=128){
 const src=Float32Array.from({length:128},(_,j)=>expected(currentFrame+j)),out=new Float32Array(128);
 node.process([[src]],[[out]]);
 for(let j=0;j<128;j++){
   const i=currentFrame+j-p.first-p.frames;
   if(i<0)assert.equal(out[j],0);
   if(i>200)assert.equal(out[j],expected(p.first+i));
 }
}
assert.equal(node.data.samples.length,p.frames);
for(let i=0;i<p.frames;i++)assert.equal(node.data.samples[i],expected(p.first+i));
assert(!decodePedal([176,80,0]));assert(!decodePedal([176,3,91]));
assert(!decodePedal([176,21,127]));assert(!decodePedal([192,9]));assert(!decodePedal([144,38,0]));
assert.equal(decodePedal([176,80,127]).id,'Ch 1 · CC 80');
assert.equal(decodePedal([146,60,80]).id,'Ch 3 · Note 60');
state.id=0;state.root=2;
assert.equal([0,2,4,6].map(i=>chordAt(i).name).join(' '),'Dm B♭ F C');
assert.equal([0,2,4,6].map(i=>rhythmScore(i)[0][2]%12).join(' '),'2 10 5 0');
assert.equal(rhythmScore(1).length,rhythmScore(0).length+1);
console.log('80 timing configurations, PCM boundaries, immediate playback, rhythm and MIDI filtering passed');
`,env);
