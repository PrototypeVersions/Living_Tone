const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const sent=[],port={name:'MIDIBox',state:'connected',send:m=>sent.push(m)};
const el={},handlers={},$=id=>el[id]??={add(){}};
let tick;
const sandbox={$,bind:(id,f)=>handlers[id]=f,navigator:{requestMIDIAccess:async()=>({outputs:[port]})},
 Option:class{},addEventListener(){},panel(){},closePanel(){},toast(){},fixed:null,take:null,pendingRecord:false,
 liveStream:true,state:{bpm:60},loopBars:8,ctx:{currentTime:0},setInterval:f=>tick=f,clearInterval(){}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../blooper.js','utf8'),sandbox);
(async()=>{
 const b=sandbox.blooperMotion,p={start:4,end:36,bars:8};
 async function arm(){
  await handlers.bMotion();$('bOut').value='0';$('bCheck').checked=true;handlers.bArm();
 }
 await arm();b.begin(p);tick();assert.equal(sent.length,0);
 for(let t=4;t<=36;t+=.25){sandbox.ctx.currentTime=t;tick()}
 assert.deepEqual(JSON.parse(JSON.stringify(sent.slice(0,2))),[[177,17,26],[177,18,51]]);
 assert(sent.every(([s,c])=>s===177&&[17,18].includes(c)));
 assert.equal(sent.at(-1)[2],38);
 const n=sent.length;b.begin(p);sandbox.ctx.currentTime=5;tick();assert.equal(sent.length,n);
 await arm();b.begin(p);b.reset();tick();assert.equal(sent.length,n);
 await arm();b.begin(p);port.state='disconnected';tick();assert.equal(sent.length,n);
 console.log('Passed count-in, CC limits, ending, single take, cancel and disconnect');
})();
