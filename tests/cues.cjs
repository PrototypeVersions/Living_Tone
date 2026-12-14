// The guide must complete a full phrase both during capture and immediately
// after the worklet hands playback back to the running transport.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const scripts=['music.js','loops.js','audio.js','ascent.js','otherworlds.js','odyssey.js','recording-ui.js'];
const code=scripts.map(p=>fs.readFileSync(__dirname+'/../'+p,'utf8')).join('\n');
const events={},elements={};
function element(){
 return {classList:{remove(){},contains(){},toggle(){}},hidden:false,
   querySelector(){return {}},addEventListener(){},firstChild:{style:{}},dataset:{},
   scrollIntoView(){},children:[],blur(){}};
}
const $=name=>elements[name]??=element();
const env={console,assert,$,events,bind(key,f){events[key]=f},URLSearchParams,
 location:{search:'?practice=silver&cue=melody'},document:{body:element()},icon(){return ''},
 requestAnimationFrame(){},frame(){},transport(){},showTone(){},renderTracks(){},toast(){},fail(e){throw e}};
vm.runInNewContext(code+`
assert.equal(guideMode(),'melody');
ctx={currentTime:0};playing=true;started=0;
addClip=()=>({name:'Guitar 1',buffer:{}});
inputUI=refreshRecorder;
const positions=['B · fret 3','B · fret 6','High e · fret 5','High e · fret 3','High e · fret 1','B · fret 3','G · fret 2','B · fret 3'];
function step(i){
 showCount();
 assert.equal($('nowNote').textContent,positions[i]);
 assert.equal($('noteSteps').dataset.active,String(i));
 assert($('recordState').textContent.includes('Note '+(i+1)+' / 8'));
 assert($('strings').innerHTML.includes('<svg'));
}
let scenarios=0;
for(const bpm of [45,68,93,128,160])for(const bars of [2,4,8,16])for(const index of [0,1,4,7,11]){
 state.bpm=bpm;loopBars=bars;cueOrigin=0;
 const p=fixed={start:index*secBar(),end:(index+bars)*secBar(),beat:secBar()/4,index,bars};
 ctx.currentTime=p.start-p.beat;refreshRecorder();
 assert.equal($('noteSteps').dataset.active,'-1');
 for(let pass=0;pass<3;pass++){
   if(pass===1){
     ctx.currentTime=p.end+.006;
     finishFixed(p,{samples:[]});
     assert.equal(cueOrigin,index);step(0);
   }
   for(let i=0;i<8;i++)for(const f of [0,.5,.999]){
     ctx.currentTime=p.start+(pass+(i+f)/8)*bars*secBar();
     step(i);
   }
 }
 scenarios++;
}
state.bpm=68;loopBars=8;ctx.currentTime=3.38*secBar();
events.cueStyle({target:{value:'melody',blur(){}}});
assert.equal(cueOrigin,4);assert.equal($('recordState').textContent,'Get ready');
for(let i=0;i<8;i++){ctx.currentTime=(4+i)*secBar();step(i)}
halt();assert.equal(cueOrigin,0);
backing='other';state.root=4;state.bpm=60;playing=true;started=0;
tracks=[{},{},{},{}];loopBars=8;
for(let j=0;j<32;j++){
 ctx.currentTime=j+.01;showCount();
 const i=Math.floor(j/8),pick=driftPick(i,j%8);
 assert.equal($('nowNote').textContent,['Em','Cmaj7','G','Dsus2'][i]);
 assert($('nextNote').textContent.startsWith(pick<0?'Let ring':'Pick '+stringNames[pick]));
 assert($('strings').innerHTML.includes('<svg'));
}
console.log('All 32 Slow Drift beats and chord diagrams passed');
console.log(scenarios+' timing scenarios passed through recording, two repeats, mid-loop selection and reset');
`,env);
