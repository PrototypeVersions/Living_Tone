'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const P=require('../presets.js');
for(let i=1;i<=504;i++){
 const [bank,pc]=P.slot(i);
 assert.equal(bank[0],176);assert.equal(bank[1],0);assert.equal(pc[0],192);
 assert.equal(bank[2]*128+pc[1]+1,i);assert(pc[1]>=0&&pc[1]<=127);
}
for(const i of [0,505,NaN,1.1,Infinity])assert.throws(()=>P.slot(i));
const data=new Map(),els={},logs=[],handlers={};
const env={assert,console,crypto,TextEncoder,TextDecoder,structuredClone,logs,
  localStorage:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)},
  document:{addEventListener:(id,fn)=>handlers[id]=fn},window:{addEventListener(){}},
  handlers,bind(){},toast(){},confirm:()=>true,fail:e=>{throw e},
  $:id=>['tone','suggested','toneCue','toneLink','motionStop','slot'].includes(id)?
    (els[id]??={classList:{toggle(){}}}):null,
  navigator:{requestMIDIAccess:async()=>({outputs:new Map([
    [0,{name:'Tone Master Pro DAW Mode',state:'connected',open(){throw Error('Wrong port')}}],
    [1,{name:'Tone Master Pro Control',state:'connected',open(){},send:m=>logs.push(m)}]
  ])})},performance,clearInterval,setInterval};
const scripts=['music.js','presets.js','loops.js','audio.js','rig.js'];
const code=scripts.map(f=>fs.readFileSync(__dirname+'/../'+f,'utf8')).join('\n');
vm.runInNewContext(code+`
(async()=>{
 rig=()=>{};
 await connectMidi();assert(midiOut);assert.equal(logs.length,0);
 rememberSlot(155);assert.equal(savedSlot(),155);
 state.id=1;assert.equal(savedSlot(),null);rememberSlot(157);state.id=0;
 assert.equal(savedSlot(),155);rememberSlot(null);assert.equal(savedSlot(),null);
 assert.equal(logs.length,0);
 assert.throws(()=>sendCC(3,50));assert.throws(()=>recallSlot(505));
 const yes=confirm;confirm=()=>false;recallSlot(157);assert.equal(logs.length,0);confirm=yes;
 recallSlot(157);assert.deepEqual(logs.shift(),[176,0,1]);assert.deepEqual(logs.shift(),[192,28]);
 liveControls=true;sendCC(3,64);assert.deepEqual(logs.shift(),[176,3,64]);
 assert.throws(()=>sendCC(0,1));assert.throws(()=>sendCC(4,128));
 startMotion('drift');assert(moving());assert.equal(logs.length,3);assert(logs.every(m=>m[1]>=2&&m[1]<=4));
 document.hidden=true;handlers.visibilitychange();assert(!moving()&&!liveControls);
 document.hidden=false;liveControls=true;startMotion('hall');recallSlot(155);
 assert(!liveControls&&!moving()&&Object.keys(sent).length===0);
 liveControls=true;startMotion('hall');midiOut.state='disconnected';midiOut.onstatechange();
 assert(!midiOut&&!moving()&&!liveControls&&lastRecall===null);
 console.log('504 recalls, per-world links, port choice, cancellation, CC filtering, motion and disconnect passed');
})()
function silver(){return state.id===0}
function guideMode(){return takeGuide}
`,env).catch(e=>{console.error(e);process.exitCode=1});
const hall={groupId:'G1',nodeId:'ACD_TMLargeHall',paramId:'mix',func:'param',valueType:'float',heel:.1,toe:.8};
const sample={info:{displayName:'Original',preset_id:'keep'},audioGraph:{guitarNodes:{G1:[{nodeId:hall.nodeId}]}},ftsw:[[{}]],exp:{midiExp1:[hall]}};
const original=process.argv[2]?P.decode(fs.readFileSync(process.argv[2])):sample;
const before=structuredClone(original);
for(const wide of [true,false]){
 const copy=P.decode(P.encode(P.hallCopy(original,wide)));
 assert.deepEqual(before,original);
 assert.deepEqual(copy.audioGraph,original.audioGraph);assert.deepEqual(copy.ftsw,original.ftsw);
 assert.notEqual(copy.info.preset_id,original.info.preset_id);
 const a=copy.exp.midiExp1.at(-1);
 assert.equal(a.paramId,'decay');assert.equal(a.toe,wide?.70:.55);
 assert.throws(()=>P.hallCopy(copy));
 if(wide&&process.argv[3]){
   const reference=P.decode(fs.readFileSync(process.argv[3]));
   assert.deepEqual(copy.exp,reference.exp);
 }
}
console.log('Hall copies, preserved source and switches, duplicate guard and round trip passed');
