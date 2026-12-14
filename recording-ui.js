'use strict';
// Finger numbers use the same voicings as the Silver Tide practice sheets.
const shapes=[
 [[1,3,2],[1,3,2]], [[1,3,3],[1,4,3]], [[1,1,2],[1,1,2]], [[0,1,0],[0,1,0]]
];
const melodies={
 // [string, fret] in playing order. Each step takes one eighth of the loop.
 melody:[[1,3],[1,6],[0,5],[0,3],[0,1],[1,3],[2,2],[1,3]],
 swell:[[0,0,10],[5,0,8],[10,0,5],[15,1,6],[20,1,3]]
};
const stringNames=['High e','B','G','D','A','Low E'];
function silver(){return state.id===0&&state.root===2}
function setPhraseStart(){
 // Changing exercises during playback should give the player a complete pass.
 cueOrigin=playing?Math.ceil(elapsed()/secBar()-1e-8):0;
}
function guideMode(){
 return silver()&&loopBars&&(takeGuide==='melody'||loopBars===8)?takeGuide:'chords';
}
function showSteps(active){
 const el=$('noteSteps');
 if(el.hidden||el.dataset.active===String(active))return;
 el.dataset.active=String(active);
 el.innerHTML=melodies.melody.map(([row,fret],i)=>
   '<span'+(i===active?' aria-current="step"':'')+'><small>'+(i+1)+'</small> '+(row===0?'e':stringNames[row])+'<b>'+fret+'</b></span>'
 ).join('');
}
function refreshRecorder(){
 const locked=!!(fixed||take);
 showTone();
 const build=backing==='ascend',alt=backing==='other';
 $('otherPanel').hidden=!alt;
 $('passage').hidden=!inOdyssey();
 $('otherGuideLabel').hidden=!alt;
 $('otherGuide').value=otherGuide;
 $('guideInfo').hidden=!alt||otherGuide==='quiet';
 if(alt)realmUI();
 else{$('title').textContent=worlds[state.id].name;$('genre').textContent=worlds[state.id].feel}
 $('ascentPanel').hidden=$('arcTools').hidden=!build;
 if(build)ascentUI();
 $('chapter').hidden=backing!=='studio'&&!build&&!alt;$('macros').hidden=backing!=='studio';$('auto').hidden=backing!=='studio';
 $('sideTitle').textContent=backing==='studio'?'Conductor':alt?'Otherworlds':build?'Ascend':'Practice';
 $('practiceHelp').hidden=backing==='studio'||build||alt;
 $('backing').disabled=locked;
 $('duration').value=loopBars;$('duration').disabled=locked;
 $('backing').value=backing;
 $('guideLabel').hidden=!silver()||!loopBars;
 $('cueStyle').querySelector('option[value="swell"]').disabled=loopBars!==8;
 if(loopBars!==8&&takeGuide==='swell')takeGuide='chords';
 $('noteSteps').hidden=guideMode()!=='melody'||(build&&!fixed);
 $('noteSteps').dataset.active='';
 showSteps(-1);
 $('cueStyle').value=takeGuide;$('cueStyle').disabled=locked;
 $('perform').hidden=!fixed;$('takeLine').hidden=!fixed;
 if($('openJourney'))$('openJourney').disabled=locked;
 document.body.classList.toggle('tracking',!!fixed);
 if(fixed){document.body.classList.remove('focus');$('scene').scrollIntoView({block:'nearest'})}
 $('focus').disabled=!!fixed;$('focus').innerHTML=icon(document.body.classList.contains('focus')?'shrink':'expand');
 for(const id of ['prev','next','choose','tempo','key','sessions','input','recall','pedal','guide','rig','help','import','period'])$(id).disabled=!!fixed;
 $('pedal').innerHTML=icon('plug')+(footMap?'Footswitch on':'Footswitch');
 lastCue='';showCount();
}
function chordSVG(rows,digits,selected,cols){
 const step=360/cols;
 let html='<svg viewBox="0 0 452 202" role="img" aria-label="Fretboard, high e on top"><g text-anchor="middle" font-family="system-ui" fill="#ccc" font-size="14">';
 for(let i=0;i<=cols;i++){
   const x=75+i*step;
   html+='<path d="M'+x+' 26V194" stroke="#929295" stroke-width="'+(i?1:4)+'"/>';
   if(i)html+='<text x="'+(x-step*.5)+'" y="17">'+i+'</text>';
 }
 for(let i=0;i<6;i++){
   const y=40+i*28,active=selected===i;
   html+='<text x="24" y="'+(y+5)+'">'+stringNames[i]+'</text><path d="M75 '+y+'H435" stroke="'+(active?'white':'#767679')+'" stroke-width="'+(.95+i*.22)+'"/>';
   if(rows[i]!=null){
     const x=rows[i]===0?56:75+(rows[i]-.5)*step;
     html+='<circle cx="'+x+'" cy="'+y+'" r="12" stroke="#eee" fill="'+(active?'white':'#343437')+'"/><text x="'+x+'" y="'+(y+5)+'" font-weight="bold" fill="'+(active?'black':'white')+'">'+(digits[i]||'○')+'</text>';
   }
 }
 return html+'</g></svg>';
}
function showCue(p,dt,bar,beat){
 const count=dt<0,remain=Math.ceil(-dt/p.beat);
 const current=chordAt(bar),next=chordAt(bar+2);
 const mode=guideMode();
 let name=current.name,detail='Next   '+next.name,board='',key;
 let label=count?(p.preview||remain>4?'Get ready':'Count in   '+remain):(p.preview?'Practice':'Recording')+'   ·   Bar '+(bar-p.index+1)+' / '+p.bars+'   ·   Beat '+(beat+1);
 if(mode!=='chords'){
   const list=melodies[mode];
   const melody=mode==='melody';
   const fraction=clamp(dt/(4*p.bars*p.beat));
   const i=melody?Math.min(list.length-1,Math.floor(fraction*list.length+1e-8)):
     Math.max(0,list.findLastIndex(a=>a[0]<=Math.max(0,dt)*state.bpm/68));
   const [s,f]=list[i].slice(-2),following=list[i+1]?.slice(-2),rows=[];rows[s]=f;
   name=stringNames[s]+' · fret '+f;
   if(melody){
     showSteps(count?-1:i);
     if(!count)label=(p.preview?'Practice':'Recording')+'   ·   Note '+(i+1)+' / '+list.length+'   ·   Beat '+(beat+1);
   }
   detail=count?'Start here':following?'Next   '+stringNames[following[0]]+' · fret '+following[1]:
     (p.preview&&melody?'Last note · Then pick B 3 again':'Let it ring');
   key=label+mode+i;
   if(key!==lastCue)board=chordSVG(rows,rows,s,melody?6:10);
 }else{
   key=label+name;
   if(key!==lastCue&&driftGuide()){
     const i=Math.floor(bar/2)%4,[,rows,digits]=driftChords[i],pick=driftPick(i,(bar%2)*4+beat);
     board=chordSVG(rows,digits,count?-1:pick,3);
     detail=(count?'Hold the shape':pick<0?'Let ring':'Pick '+stringNames[pick])+'   ·   Next '+next.name;
   }else if(key!==lastCue&&silver()){
     const [rows,digits]=shapes[Math.floor(bar/2)%4],pick=[2,1,0,-1,1,2,-1,-1][(bar%2)*4+beat];
     board=chordSVG(rows,digits,count?-1:pick,3);
     detail=(count?'Hold the shape':pick<0?'Let ring':'Pick '+stringNames[pick])+'   ·   Next '+next.name;
   }
 }
 if(lastCue===key)return;
 lastCue=key;
 $('recordState').textContent=label;$('nowNote').textContent=name;$('nextNote').textContent=detail;
 $('strings').innerHTML=board;$('strings').hidden=!board;
}
let lastCue='';
function showCount(){
 const p=fixed,dt=p?ctx.currentTime-p.start:0;
 const preview=!p&&playing&&!take&&(driftGuide()?tracks.length===4:backing!=='studio'&&backing!=='ascend'&&backing!=='other'&&silver());
 if($('perform').hidden===!!(preview||p)){
   $('perform').hidden=!(preview||p);document.body.classList.toggle('tracking',!!(preview||p));
   lastCue='';
 }
 const local=p?clamp(dt/p.beat+1e-8,0,p.bars*4-.000001):elapsed()*4/secBar()+1e-8;
 const bars=p?.bars||loopBars||8;
 const offset=local/4-cueOrigin;
 const cycleStart=cueOrigin+Math.max(0,Math.floor(offset/bars))*bars;
 const bar=(p?.index||0)+Math.floor(local/4);
 const waiting=p&&dt<0,remain=waiting?Math.ceil(-dt/p.beat):0;
 const beat=waiting?(4-remain)%4:Math.floor(local%4);
 const chord=chordAt(bar),next=chordAt(bar+2);
 const text=waiting?(remain>4?'Waiting for count-in':'Count in · '+remain)+'   →   '+chord.name:
   chord.name+'   →   '+next.name+'   ·   '+(p?'Bar '+(bar-p.index+1)+' of '+p.bars:'Beat '+(Math.floor(local%8)+1)+' of 8');
 if($('harmony').textContent!==text)$('harmony').textContent=text;
 [...$('beatDots').children].forEach((el,i)=>el.classList.toggle('active',playing&&i===beat));
 const hint=p?(waiting?'Start after four clicks':'Auto-stop in '+Math.ceil(Math.max(0,p.end-ctx.currentTime))+'s'):
  take?'Press R to finish':loopBars?'4 clicks · '+(loopBars*secBar()).toFixed(1)+'s · Auto-stop':'Press R to start and finish';
 if($('recHint').textContent!==hint)$('recHint').textContent=hint;
 if(backing!=='studio'&&backing!=='ascend'){
   const seq=worlds[state.id].chords;
   const k=Math.floor(bar/2)%seq.length;
   if($('practiceChords').dataset.key!==state.id+'-'+state.root+'-'+k){
     $('practiceChords').dataset.key=state.id+'-'+state.root+'-'+k;
     $('practiceChords').innerHTML=seq.map((_,i)=>'<span class="'+(i===k?'lit':'')+'">'+chordAt(i*2).name+'</span>').join('');
   }
 }
 if(p){
   $('takeLine').firstChild.style.width=(100*local/(p.bars*4))+'%';
   showCue(p,dt,bar,waiting?0:beat);
 }else if(preview){
   const index=guideMode()==='chords'?Math.floor(bar/bars)*bars:cycleStart;
   showCue({preview:true,bars,index,beat:secBar()/4},(local/4-index)*secBar(),Math.max(index,bar),beat);
 }else{
   showSteps(-1);
 }
}
bind('duration',e=>{loopBars=Number(e.target.value);setPhraseStart();e.target.blur();refreshRecorder()},'change');
bind('cueStyle',e=>{takeGuide=e.target.value;setPhraseStart();e.target.blur();refreshRecorder()},'change');
bind('otherGuide',e=>{
 otherGuide=e.target.value;e.target.blur();
 $('guideInfo').hidden=backing!=='other'||otherGuide==='quiet';
 guideLevels();
},'change');
bind('backing',async e=>{
 const mode=e.target.value;e.target.blur();
 if(fixed||take||pendingRecord){e.target.value=backing;return}
 if(follow)stopMotion();
 const rewind=['ascend','other'].includes(mode)||['ascend','other'].includes(backing),resume=rewind&&playing;
 compareDry=false;
 if(rewind){halt(true,false);resetArc()}
 backing=mode;
 for(const t of tracks){
   if(!t.layer||(!rewind&&backing==='studio'))continue;
   for(const [param,val] of [[t.layer.gain,1],[t.pan.pan,(t.balance||0)/100],[t.filter.frequency,13500]]){
     param.cancelScheduledValues(ctx.currentTime);smooth(param,val,.12);
   }
 }
 mix();renderTracks();refreshRecorder();
 if(rewind)drawArc(0);
 if(resume)await play();
 if(backing==='other')toast('Otherworlds · Select a sound while your guitar loops.');
 else if(backing==='ascend')toast('Ascend · Only your recordings and imports play. Choose Rise or Wander.');
 else if(backing!=='studio')toast('Practice mode · Studio effects paused. Guide audio stays out of exports.');
},'change');

// Read only the selected input. Never treat program changes, release messages,
// clock, or our own expression sends as a press. A learning press cannot record.
let footPort=null,footMap=null,learning=false,lastPress=-Infinity;
function pedalStatus(text){if($('midiStatus'))$('midiStatus').textContent=text}
function disconnectFoot(){
 learning=false;footMap=null;
 if(footPort){footPort.onmidimessage=null;footPort.onstatechange=null;footPort.close().catch(()=>{});footPort=null}
 refreshRecorder();
}
function footMessage({data,timeStamp}){
 const hit=decodePedal(data);
 if(!hit)return;
 if(learning){
   if(!$('modal').open||!$('midiStatus')){learning=false;return}
   learning=false;footMap=hit.id;lastPress=timeStamp;
   pedalStatus('Learned '+hit.label+'. Close this panel and press again to record.');
   refreshRecorder();return;
 }
 if(hit.id!==footMap||timeStamp-lastPress<350)return;
 lastPress=timeStamp;
 if($('modal').open||document.hidden||fixed||pendingRecord)return;
 if(!liveStream){toast('Connect your guitar input first.');return}
 capture().catch(fail);
}
async function listenPedal(){
 const port=midiAccess.inputs.get($('pedalPort').value);
 if(!port)throw Error('Choose a connected MIDI input.');
 disconnectFoot();
 await port.open();
 if(!$('midiStatus')||!$('modal').open){await port.close();return}
 footPort=port;learning=true;footPort.onmidimessage=footMessage;
 footPort.onstatechange=()=>{if(port.state==='disconnected'){disconnectFoot();toast('Footswitch disconnected')}};
 pedalStatus('Listening on '+port.name+'. Press a momentary switch once. If nothing appears, check whether the switch sends MIDI to this input.');
}
function footPanel(){
 panel('Record by foot','<div id="pedalInfo"><p>Assign a spare switch to send a momentary MIDI CC, for example CC 80 with 127 on press and 0 on release. Select the input that receives it. A normal effect switch may send nothing.</p><div class="line"><button class="outline" id="findPorts">Find MIDI inputs</button><button class="outline" id="forget">Disconnect footswitch</button></div><div id="portList"></div><p role="status" id="midiStatus"></p><p>Learning uses one press without recording. Once connected, close the panel and keep Aftertone visible. In a fixed take, extra presses are ignored. In Free, press again to finish. The binding lasts only in this tab.</p></div>');
 pedalStatus(footMap?'Bound to '+footPort.name+' · '+footMap: 'You can always use R without MIDI.');
 bind('forget',()=>{disconnectFoot();pedalStatus('Footswitch disconnected.')});
 bind('findPorts',async()=>{
   if(!navigator.requestMIDIAccess)throw Error('Use Chrome with MIDI access enabled.');
   midiAccess=await navigator.requestMIDIAccess();
   const ports=[...midiAccess.inputs.values()].filter(p=>p.state==='connected');
   if(!$('portList'))return;
   if(!ports.length){pedalStatus('No MIDI inputs found. Connect a MIDI device and try again.');return}
   $('portList').innerHTML='<select id="pedalPort" aria-label="Footswitch MIDI input"></select><div class="line"><button id="learn" class="solid">Learn footswitch</button></div>';
   for(const port of ports)$('pedalPort').add(new Option(port.name,port.id));
   const tmp=ports.find(p=>/tone master pro control/i.test(p.name));if(tmp)$('pedalPort').value=tmp.id;
   bind('learn',listenPedal);
 });
}
$('modal').addEventListener('close',()=>{if(learning)disconnectFoot()});
bind('pedal',footPanel);
bind('fullMix',()=>{$('backing').value='studio';$('backing').dispatchEvent(new Event('change'))});
const entryMode=new URLSearchParams(location.search).get('mode');
if(entryMode==='otherworlds'||entryMode==='odyssey'){
 if(entryMode==='odyssey')resetOther({world:ODYSSEY,amount:90,hall:80});
 backing='other';state.root=4;state.bpm=60;state.period=80;loopBars=8;
 renderScene();
}else if(new URLSearchParams(location.search).get('mode')==='ascend'){
 backing='ascend';
 if(new URLSearchParams(location.search).get('path')==='wander')ascent.path='wander';
 renderTracks();drawArc(0);
}else if(new URLSearchParams(location.search).get('practice')==='silver'){
 backing='rhythm';
 if(new URLSearchParams(location.search).get('cue')==='melody')takeGuide='melody';
 renderTracks();
}
refreshRecorder();

requestAnimationFrame(frame);

function ascentUI(){
 const wander=ascent.path==='wander';
 $('rise').setAttribute('aria-pressed',String(!wander));
 $('wander').setAttribute('aria-pressed',String(wander));
 $('arcInfo').textContent=wander?'A slow exchange. Each take steps forward, answers, then recedes.':'Your first take leads. The others enter slowly, pull back, then rise together.';
 $('skipArc').textContent=wander?'Next section':'Hear peak';
 $('arcControls').replaceChildren(...['motion','sustain','space'].map((k,i)=>
   control('arc-'+k,['Movement','Sustain','Hall'][i],ascent[k],v=>{ascent[k]=v;mix()})));
}
function drawAscent(pos){
 const {phase,section,name,wander}=arcShape(pos);
 const held=arcHold!==null,bar=Math.floor(phase*state.period);
 const label='0'+(section+1)+' · '+name;
 if($('stage').textContent!==label){
   $('stage').textContent=label;
   $('ticks').innerHTML=Array.from({length:5},(_,i)=>'<i class="'+(i===section?'lit':'')+'"></i>').join('');
 }
 const count=tracks.slice(4).filter(t=>!silent(t)).length;
 const hint=!count?(tracks.length>4?'Unmute a take to hear it.':'Record or import a guitar layer, or open a saved project in Sessions.'):
   (held?'Holding this section':'Bar '+(bar+1)+' of '+state.period+' · '+timeText(state.period*secBar())+' per cycle')+
   ' · '+count+(count===1?' take':' takes')+' · Guitar only';
 if($('arcHint').textContent!==hint)$('arcHint').textContent=hint;
 const holdLabel=held?'Resume arc':'Hold here';
 if($('holdArc').textContent!==holdLabel)$('holdArc').textContent=holdLabel;
 const c=$('orbit'),g=c.getContext('2d');g.clearRect(0,0,680,144);
 const y=u=>132-116*arcCurve(u,wander);
 g.beginPath();
 for(let x=0;x<=680;x+=2)g.lineTo(x,y(x/680));
 g.strokeStyle='#dbd5c8';g.lineWidth=3;g.stroke();
 g.lineTo(680,144);g.lineTo(0,144);g.closePath();
 const fill=g.createLinearGradient(0,0,0,144);
 fill.addColorStop(0,'#f9d9a84a');fill.addColorStop(1,'#f9d9a800');
 g.fillStyle=fill;g.fill();
 const x=7+666*phase;
 g.beginPath();g.moveTo(x,0);g.lineTo(x,144);g.strokeStyle='#f7dbac80';g.lineWidth=2;g.stroke();
 g.fillStyle='#ffe2ae';g.beginPath();g.arc(x,y(phase),6.5,0,2*Math.PI);g.fill();
}
for(const path of ['rise','wander'])bind(path,()=>{
 if(ascent.path===path)return;
 ascent.path=path;arcHold=null;arcOffset=-elapsed()/secBar();ascentUI();
});
bind('holdArc',()=>{
 const bar=elapsed()/secBar();
 if(arcHold===null)arcHold=arcBar(bar);
 else{arcOffset=arcHold-bar;arcHold=null}
});
bind('skipArc',async()=>{
 const bar=elapsed()/secBar(),p=arcBar(bar)/state.period;
 const target=ascent.path==='wander'?(Math.floor(p*5)+1)/5:Math.floor(p)+.76;
 arcHold=null;arcOffset=target*state.period-bar;
 if(!playing&&tracks.slice(4).some(t=>!silent(t)))await play();
});

function driftSheet(){
 const cards=driftChords.map(([name,rows,digits,bass])=>
   '<section><b>'+name+'</b><small>Start on '+stringNames[bass]+'</small>'+chordSVG(rows,digits,-1,3)+'</section>').join('');
 panel('Slow Drift · Play guide','<p>Standard tuning. Hold each chord for eight beats. High e is on top. 1 is index, 2 middle and 3 ring. Circles are open strings. Skip unmarked strings.</p><div class="driftSheet">'+cards+'</div><p>Pick the starting string, then G, B, high e, B, G. Let it ring for beats 7 and 8. Play softly with a fingertip for a gentler attack.</p><p>A short drum fill signals the next chord when Bass &amp; drums is selected. The guide stays out of your take and mix. Use headphones and select the guitar input separately from MIDI. Press R once for a four-click count-in. At 60 BPM an eight-bar take lasts 32 seconds.</p>');
}
function realmUI(){
 $('title').textContent=realms[other.world][0];$('genre').textContent='Otherworlds';
 $('realm').innerHTML=realms.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('');
 $('realm').value=other.world;$('realm').disabled=!!(fixed||take);
 $('realmNote').textContent=realms[other.world][1];
 if(inOdyssey())$('realmNote').textContent=tracks.length===4?'Open a project or record a take to begin.':realms[other.world][1];
 $('realmControls').replaceChildren(...['amount','hall'].map((k,i)=>
   control('realm-'+k,['Transformation','Hall'][i],other[k],v=>{other[k]=v;mix()})));
 $('compare').setAttribute('aria-pressed',String(compareDry));
 $('compare').textContent=compareDry?'Return to '+realms[other.world][0]:'Hear original';
 $('realmHelp').textContent=inOdyssey()?'Press Play and let the scenes unfold. Record mix saves the performance. Stop returns to the beginning.':'Change sounds while the take loops. The next bar starts the transition. Your original recording stays intact.';
}
function selectRealm(i){
 if(fixed||take)return;
 other.world=i;compareDry=false;realmUI();mix();
 if(tracks.length===4)renderTracks();
 drawArc(elapsed()/secBar());
}
bind('realm',e=>{selectRealm(Number(e.target.value));e.target.blur()},'change');
bind('compare',()=>{compareDry=!compareDry;realmUI();mix()});
function drawRealm(pos){
 const fraction=pos/state.period%1,count=tracks.slice(4).filter(t=>!silent(t)).length;
 const journey=inOdyssey()?passageAt(pos):null;
 const caption=$('passage');
 caption.hidden=!journey||!count;
 if(!caption.hidden){
   const text=compareDry?'Original':'Scene '+(journey.index+1)+' · '+journey.title;
   if(caption.textContent!==text)caption.textContent=text;
 }
 const label=!count?(tracks.length===4?'Awaiting guitar':'All takes muted'):compareDry?'Original':journey?
   (journey.index+1)+' / 8 · '+journey.title:('Bar '+(1+Math.floor(fraction*state.period))+' · '+timeText(state.period*secBar()));
 if($('stage').textContent!==label){$('stage').textContent=label;$('ticks').innerHTML=''}
 const g=$('orbit').getContext('2d');
 g.clearRect(0,0,680,144);
 if(journey){
   const plan=routeFor(journey.round);
   for(const item of plan){
     const start=680*item.start/state.period,end=680*item.end/state.period;
     const live=item.name===journey.name;
     g.fillStyle=live?'#98e2d924':'#ffffff08';
     g.fillRect(start,4,Math.max(1,end-start-3),136);
   }
   if(!plan.heights)plan.heights=Array.from({length:171},(_,i)=>
     passageAt((journey.round+Math.min(.99999,i/170))*state.period).energy);
   for(let j=-4;j<=4;j++){
     g.beginPath();
     for(let x=0;x<=680;x+=4){
       const h=plan.heights[x/4];
       g.lineTo(x,128-h*104+j*(1+h*3)*Math.cos(x*.047+j*.09-pos*.17));
     }
     g.strokeStyle='#9de1d984';g.lineWidth=1.5;g.stroke();
   }
   g.fillStyle='#f7deb2';g.fillRect(fraction*676,4,3,136);
   return;
 }
 for(let j=0;j<13;j++){
   g.beginPath();
   for(let x=0;x<=680;x+=4){
     const u=x/680,h=otherEnergy(u*state.period);
     const wave=Math.sin(u*18+j*.23+pos*.54)+.45*Math.cos(13*u-j*.28+pos*.23);
     const y=other.world===4?124-100*h+wave*10:72+Math.sin(u*Math.PI)*((j-6)*6+wave*22*h);
     g.lineTo(x,y);
   }
   g.strokeStyle='rgba(154,228,224,'+(.22+.026*j)+')';g.lineWidth=1.55;g.stroke();
 }
 g.fillStyle='#f7deb2';g.fillRect(fraction*676,4,3,136);
}
