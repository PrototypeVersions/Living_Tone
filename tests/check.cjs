const assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../presets.js'),{worlds,score,stats,phrases,movement}=require('../music.js');
assert.deepEqual(P.slot(155),[[176,0,1],[192,26]]);
assert.throws(()=>P.slot(0));
const pcm=new Float32Array(6000);for(let i=2050;i<3950;i++)pcm[i]=.2*Math.sin(i/10);
const [first]=phrases(pcm,1000,1);
assert(Math.abs(first.start-2)<.2);
assert(stats(pcm).peak<.21);
for(let id=0;id<5;id++)for(let b=0;b<1800;b++){
  const {energy,stage}=movement(b,80);
  assert(stage>=0&&stage<5);
  for(const e of score(id,b,energy,.6,b%12))assert(e.t>=0&&e.t<4&&e.n>=24&&e.n<104&&e.amp>0&&e.len>0);
}
console.log('Checked 9,000 bars, phrase selection, levels and MIDI');
(async()=>{
for(const file of process.argv.slice(2)){
 const pack=await P.open(new Blob([fs.readFileSync(file)]));
 for(const [id,w] of worlds.entries()){
   if(pack.kind==='fender'){
     const {p,load}=P.fender(pack,id,w);
     assert.deepEqual(P.decode(P.encode(p)),p);
     for(const lane of P.lanes)for(const a of p.exp[lane]){
       const node=p.audioGraph.guitarNodes.G1.find(n=>n.nodeId===a.nodeId);
       assert.equal(typeof node.dspUnitParameters[a.paramId],'number');
     }
     console.log(p.info.displayName,load,'DSP');
   } else {
     const p=P.yamaha(pack,id,w);
     assert.equal(p.version,5);assert.equal(p.data.device,pack.cat.device);
     console.log(p.data.meta.name,p.data.tone.THRGroupAmp['@asset']);
   }
 }
}
})().catch(e=>{console.error(e);process.exitCode=1});
