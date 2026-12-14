'use strict';
// A recommendation, a remembered slot and a sent command are three different things.
// None is a report of the physical unit's current state.
const packs={},fxCC=[21,22,23,24,26,27,28,29],switchState={},sent={};
let midiAccess,board=null,lastRecall=null,liveControls=false,motionTimer=null,motionStyle='hall',connecting=false;
const roleIdeas={
 chords:['1 · Chords','Pick gently and let the chord ring.','Keep the top three strings ringing together. Change shape every eight beats.',[18,26,39,18]],
 melody:['2 · Melody','Pick one note per bar and let it sing.','Let each note ring until the next cue. Keep the pick light and add a little vibrato.',[23,32,50,28]],
 swell:['3 · Swell','Fade each note in after the pick attack.','Start with the guitar volume down. Pick, turn up slowly, then fade before the next cue.',[14,43,73,39]]
};
function toneIdea(){
 const w=worlds[state.id],name='AT '+w.name;
 let role=w.name,tip=w.tip,detail=w.tip;
 // Invert the generated Fender expression ranges to show pedal positions.
 const exp=w.tone.map((v,i)=>Math.round(100*clamp((v-[8,8,6,4][i])/[54,70,51,45][i])));
 if(backing==='other'&&driftGuide())return {
   name:'FX: Pedal Board 2',role:'Slow Drift',tip:'Try TMP 155. Let each chord ring for eight beats.',
   detail:'Use your customized TMP slot 155. Begin with Chorus, Space Delay and Large Hall on. The effect you hear after recording comes from the browser.',
   exp:[16,28,35,20]
 };
 if(silver()&&loopBars){
   const cue=guideMode(),data=roleIdeas[cue];
   [role,tip,detail]=data;
   if(cue==='melody'&&loopBars!==8)tip='Change notes every '+(loopBars/2)+(loopBars===2?' beat.':' beats.');
   if(cue==='chords'&&loopBars!==8)role='Chords';
   return {name,role,tip,detail,exp:data[3]};
 }
 return {name,role,tip,detail,exp};
}
function slotKey(){return 'aftertone:tmp-slot:v1:'+(backing==='other'&&driftGuide()?'drift':state.id)}
function savedSlot(){
 try{
   const n=Number(localStorage.getItem(slotKey()));
   return Number.isInteger(n)&&n>=1&&n<=504?n:null;
 }catch{return null}
}
function rememberSlot(n){
 if(n!==null)Presets.slot(n);
 try{if(n===null)localStorage.removeItem(slotKey());else localStorage.setItem(slotKey(),String(n))}
 catch{throw Error('Browser storage is unavailable. You can still recall a slot.')}
}
function moving(){return follow||motionTimer!==null}
function showTone(){
 const idea=toneIdea(),n=savedSlot();
 $('tone').disabled=!!(fixed||take);
 $('suggested').textContent=idea.name+(n?' · #'+n:'');
 $('toneCue').textContent=(idea.role===worlds[state.id].name?'':idea.role+'  ·  ')+idea.tip;
 const mismatch=!!(lastRecall&&n&&n!==lastRecall);
 $('toneLink').textContent=mismatch?'Check TMP · Sent #'+lastRecall:lastRecall?'Sent #'+lastRecall:midiOut?'TMP connected':'Open Rig';
 $('toneLink').classList.toggle('different',mismatch);
 $('motionStop').hidden=!moving();
}
function clearCommands(){
 liveControls=false;board=null;
 for(const o of [sent,switchState])for(const k in o)delete o[k];
}
function motionUI(){
 $('motionStop').hidden=!moving();
 if(!$('startMotion'))return;
 $('startMotion').textContent=moving()?'Stop motion':'Start motion';
 $('motionKind').disabled=moving();
}
function stopMotion(){
 if(motionTimer!==null)clearInterval(motionTimer);
 motionTimer=null;follow=false;automated=-1;motionUI();
}
function resetOutput(){
 stopMotion();clearCommands();lastRecall=null;
 if(midiOut)midiOut.onstatechange=null;
 midiOut=null;showTone();
 if($('midi'))rig();
}
async function connectMidi(){
 if(connecting||midiOut)return;
 if(!navigator.requestMIDIAccess)throw Error('Use desktop Chrome with MIDI access enabled.');
 connecting=true;
 try{
   midiAccess=await navigator.requestMIDIAccess();
   const ports=[...midiAccess.outputs.values()].filter(o=>o.state==='connected'&&/tone master pro control/i.test(o.name)&&!/daw/i.test(o.name));
   if(ports.length!==1)throw Error(ports.length?'Connect just one Tone Master Pro Control output.':'No Tone Master Pro Control output. Check the USB data cable and Chrome MIDI permission.');
   const port=ports[0];await port.open();
   if(port.state!=='connected')throw Error('TMP disconnected during setup.');
   midiOut=port;clearCommands();lastRecall=null;
   port.onstatechange=()=>{if(port===midiOut&&port.state==='disconnected'){resetOutput();toast('TMP disconnected. Motion stopped.')}};
   showTone();if($('midi'))rig();
 }finally{connecting=false}
}
function transmit(messages){
 if(!midiOut||midiOut.state!=='connected'){resetOutput();throw Error('Connect Tone Master Pro Control first.')}
 try{for(const message of messages)midiOut.send(message)}
 catch{resetOutput();throw Error('MIDI send failed. Check the TMP display and reconnect.')}
}
function recallSlot(n){
 const messages=Presets.slot(n);
 if(!confirm('Recall TMP slot '+n+'? Save any unsaved edits on the unit first. Start with low output.'))return;
 stopMotion();clearCommands();
 transmit(messages);lastRecall=n;showTone();rig();$('slot').value=n;
 toast('Sent #'+n+' · Check the preset name on the TMP.');
}
function sendCC(cc,v){
 if(!liveControls||!Number.isInteger(v)||v<0||v>127||(!(cc>=1&&cc<=4&&Number.isInteger(cc))&&!fxCC.includes(cc)))throw Error('Check the assignments and enable live controls.');
 transmit([[176,cc,v]]);sent[cc]=v;
 const el=$('cc'+cc);
 if(el){el.value=v;paintRange(el);el.previousElementSibling.textContent=Math.round(100*v/127)+'%'}
}
function motionValues(kind,t){
 const sweep=(lo,hi,seconds)=>Math.round(1.27*(lo+(hi-lo)*(.5-.5*Math.cos(2*Math.PI*t/seconds))));
 return kind==='hall'?[[3,sweep(24,59,74)]]:[[2,sweep(18,43,83)],[3,sweep(25,65,151)],[4,sweep(12,36,117)]];
}
function startMotion(kind){
 if(!liveControls||!midiOut||document.hidden)throw Error('Enable live controls first.');
 stopMotion();
 motionStyle=kind;
 if(kind==='follow'){
   if(!state.auto||backing!=='studio'||!playing)throw Error('Play Full studio with Conductor on first.');
   follow=true;
 }else{
   const start=performance.now();
   const step=()=>{
     if(document.hidden||!liveControls||!midiOut){stopMotion();return}
     try{
       for(const [cc,v] of motionValues(kind,(performance.now()-start)/1000))if(sent[cc]!==v)sendCC(cc,v);
     }catch(e){stopMotion();fail(e)}
   };
   motionTimer=setInterval(step,125);step();
 }
 motionUI();
}
function disarmRig(){
 stopMotion();liveControls=false;
 if($('allowFX')){$('allowFX').checked=false;$('liveArea').disabled=$('fx').disabled=true}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)disarmRig()});
window.addEventListener('pagehide',disarmRig);
bind('tone',()=>rig());bind('motionStop',()=>stopMotion());

function rig(buildOpen=false){
 const w={...worlds[state.id],bpm:state.bpm},idea=toneIdea(),saved=savedSlot();
 const drift=driftGuide();
 const n=saved||lastRecall||(drift?155:null);
 const linkName=drift?'Slow Drift':w.name;
 panel('Rig',`
 <div class="rigHead"><small>Suggested preset · ${esc(idea.role)}</small>
 <strong>${esc(idea.name)}</strong><p>${esc(idea.detail)}</p></div>
 <details class="drawer" ${buildOpen?'open':''}><summary>${drift?"Alternative preset · AT Silver Tide":"Get this preset · TMP or THR"}</summary>
 <p>Load your private builder ZIPs here. Aftertone reads them locally. Import the Fender .preset into a spare My Presets slot with Pro Control, or open the Yamaha .thrl6p in THR Remote.</p>
 <button class="outline" id="packs">Load builder ZIPs</button><input type="file" id="zips" accept=".zip" multiple hidden><div id="exports"></div></details>
 <div class="box rigBox">
 <div class="flex"><b>Tone Master Pro</b><button class="outline" id="midi">${midiOut?'Disconnect':'Connect TMP'}</button></div>
 <p>${midiOut?'Control · Channel 1. Check the TMP display for the active preset.':'Use USB MIDI receive for PC and CC on channel 1 or Omni. Connecting sends no commands.'}</p>
 <div class="slotRow"><label for="slot">My Presets</label><input type="number" min="1" max="504" step="1" placeholder="1–504" id="slot" value="${n||''}">
 <button id="go" class="solid" ${midiOut?'':'disabled'}>Recall slot</button></div>
 <div class="slotActions"><button id="remember">Remember for ${esc(linkName)}</button><button id="forgetSlot" ${saved?'':'hidden'}>Forget</button></div>
 <p id="slotState"></p>
 </div>
 <details class="drawer" id="express" ${moving()?'open':''}><summary>Expression &amp; motion</summary>
 <p>Suggested EXP positions for ${esc(idea.name)} · ${esc(idea.role)}. These are pedal positions within the preset’s assigned ranges.</p>
 <div class="expRecipe">${['Gain','Chorus','Hall','Delay'].map((label,i)=>'<span>EXP '+(i+1)+' · '+label+'<b>'+idea.exp[i]+'%</b></span>').join('')}</div>
 <div id="midiPanel"></div></details>
 <details class="drawer"><summary>Customize a Fender preset</summary>
 <p>Make EXP 3 change Large Hall mix and decay together. Start with an exported preset that already maps EXP 3 to Large Hall mix alone, such as your customized FX Pedal Board 2 in slot 155.</p>
 <div class="line"><select id="bloom" aria-label="Hall decay range"><option value="wide">Hall Bloom · 35–70%</option><option value="soft">Soft Bloom · 35–55%</option></select>
 <button id="sourceButton" class="outline">Choose .preset</button></div>
 <input id="sourcePreset" type="file" accept=".preset" hidden><p id="copyResult"></p>
 <button class="solid" id="copyPreset" hidden>Download copy</button>
 <p>Original switches and effects stay in the copy. Import it into a spare slot with Pro Control and check it at low volume.</p></details>
 <p class="rigNote">TMP changes affect your next take. Recorded layers keep the tone you captured. Connect input separately for audio.</p>`);
 let original=null,copy=null;
 function prepareCopy(){
   $('copyPreset').hidden=true;
   if(!original)return;
   copy=Presets.hallCopy(original,$('bloom').value==='wide');
   $('copyResult').textContent=original.info.displayName+' → '+copy.info.displayName+' · EXP 3 now includes decay.';
   $('copyPreset').hidden=false;
 }
 bind('sourceButton',()=>$('sourcePreset').click());
 bind('sourcePreset',async e=>{
   const f=e.target.files[0];if(!f)return;
   e.target.value='';original=copy=null;$('copyPreset').hidden=true;
   $('copyResult').textContent='';
   if(f.size>5000000)throw Error('Choose an exported Fender .preset under 5 MB.');
   const data=Presets.decode(new Uint8Array(await f.arrayBuffer()));
   if(e.target.isConnected){original=data;prepareCopy()}
 },'change');
 bind('bloom',prepareCopy,'change');
 bind('copyPreset',()=>saveFile(copy.info.displayName+'.preset',new Blob([Presets.encode(copy)])));
 function slotStatus(){
   const slot=savedSlot(),mismatch=lastRecall&&slot&&slot!==lastRecall;
   $('slotState').textContent=(slot?'Saved here for '+linkName+' · #'+slot:'No linked slot. Remember saves only in this browser.')+
     (lastRecall?'  /  Last recall sent · #'+lastRecall:'')+(mismatch?' · Check preset':'');
   $('slotState').classList.toggle('different',!!mismatch);
   $('forgetSlot').hidden=!slot;showTone();
 }
 slotStatus();
 bind('remember',()=>{rememberSlot(Number($('slot').value));slotStatus();toast('Slot linked locally. No MIDI sent.')});
 bind('forgetSlot',()=>{rememberSlot(null);slotStatus()});
 bind('go',()=>recallSlot(Number($('slot').value)));
 bind('midi',async()=>{if(midiOut){const port=midiOut;resetOutput();await port.close()}else await connectMidi()});
 bind('packs',()=>$('zips').click());
 bind('zips',async e=>{
   const files=[...e.target.files],errors=[];
   for(const f of files)try{const pack=await Presets.open(f);packs[pack.kind]=pack}catch(err){errors.push(err.message)}
   if($('exports'))rig(true);if(errors.length)toast(errors.join(' · '));
 },'change');
 for(const [kind,pack] of Object.entries(packs)){
   try{
     const tmp=kind==='fender',result=tmp?Presets.fender(pack,state.id,w):Presets.yamaha(pack,state.id,w);
     const details=tmp?'Blues Maker → amp & cab → Chorus → Space Delay → Large Hall. '+result.load.toFixed(1)+' / '+pack.cost.budget+' DSP. Four expression lanes. No switch assignments.':result.data.tone.THRGroupAmp['@asset']+' · Tape echo & plate reverb';
     $('exports').insertAdjacentHTML('beforeend','<div class="box"><b>'+(tmp?'Tone Master Pro':'THR30II')+'</b><p>'+esc(details)+'</p><button id="'+kind+'" class="solid">Download AT '+w.name+(tmp?'.preset':'.thrl6p')+'</button></div>');
     bind(kind,()=>saveFile('AT '+w.name+(tmp?'.preset':'.thrl6p'),new Blob([tmp?Presets.encode(result.p):JSON.stringify(result,null,2)])));
   }catch(err){$('exports').append(document.createTextNode(err.message))}
 }
 if(Object.keys(packs).length)$('exports').insertAdjacentHTML('beforeend','<p>Experimental files. Import into a spare slot at low output volume. No preset is sent over MIDI.</p>');
 if(!midiOut){
   $('midiPanel').innerHTML='<p>Connect TMP to send positions, move individual sliders or run slow automatic changes.</p>';
   return;
 }
 $('midiPanel').innerHTML=`
 <p id="boardLabel"></p>
 <label class="checkLive"><input type="checkbox" id="allowFX" ${liveControls?'checked':''}> I checked the TMP assignments. Enable live controls.</label>
 <fieldset id="liveArea" ${liveControls?'':'disabled'}>
 <button class="solid" id="sendIdea">Send suggested EXP 1–4</button>
 <p>Sliders send immediately. A dash means no command has been sent. Verify effects are on.</p>
 <div class="controls" id="lanes"></div>
 <div class="line"><select aria-label="Motion style" id="motionKind">
 <option value="hall">Breathing hall · EXP 3</option><option value="drift">Slow drift · EXP 2–4</option>
 <option value="follow">Follow conductor · EXP 3</option></select>
 <button id="startMotion" class="outline">Start motion</button></div>
 <p>Hall and drift run independently of playback. Follow needs Full studio playing. Stop leaves the last positions in place.</p>
 </fieldset>
 <details class="drawer"><summary>Switches &amp; preset labels</summary>
 <button class="outline" id="map">Read labels from .preset</button><input type="file" id="mapFile" hidden accept=".preset">
 <p>For eight-effects mode only. The generated AT presets have no switch assignments. Checkmarks show commands sent.</p>
 <fieldset id="fx" ${liveControls?'':'disabled'}></fieldset></details>`;
 $('boardLabel').textContent=board?'File labels · '+board.info.displayName:lastRecall===155?'Assumed labels from your customized FX Pedal Board 2. Verify them on the TMP.':drift?'Check EXP Assign against your customized slot 155.':'Check EXP Assign on the TMP. Suggested positions assume the generated AT preset.';
 $('motionKind').value=motionStyle;
 bind('allowFX',()=>{
   liveControls=$('allowFX').checked;
   if(!liveControls)stopMotion();
   $('liveArea').disabled=$('fx').disabled=!liveControls;
 },'change');
 bind('sendIdea',()=>{
   stopMotion();
   idea.exp.forEach((percent,i)=>sendCC(i+1,Math.round(percent*127/100)));
   toast('Sent four EXP positions for '+idea.role);
 });
 bind('map',()=>$('mapFile').click());
 bind('mapFile',async e=>{
   const f=e.target.files[0];if(!f)return;
   const data=Presets.decode(new Uint8Array(await f.arrayBuffer()));
   if(!e.target.isConnected)return;
   disarmRig();clearCommands();board=data;rig();$('express').open=true;
 },'change');
 bind('startMotion',()=>{if(moving())stopMotion();else startMotion($('motionKind').value)});
 motionUI();
 Presets.lanes.forEach((lane,i)=>{
   const cc=i+1,assignments=board?.exp?.[lane];
   const label=board?(Array.isArray(assignments)&&assignments.map(a=>a?.paramId).filter(Boolean).join(' + ')||'Unassigned'):
     lastRecall===155?['Blues Maker gain','Chorus depth','Hall mix','Delay mix'][i]:'CC '+cc;
   const elem=control('cc'+cc,'EXP '+cc+' · '+label,sent[cc]??0,v=>{
     try{stopMotion();sendCC(cc,v)}catch(e){fail(e)}
   },0,127,'');
   elem.querySelector('output').textContent=sent[cc]==null?'—':Math.round(sent[cc]/127*100)+'%';
   $('lanes').append(elem);
 });
 fxCC.forEach((cc,i)=>{
   const raw=board?.ftsw?.[[0,1,2,3,5,6,7,8][i]],a=Array.isArray(raw)?raw[0]:raw;
   const names=Array.isArray(a?.nodes)?a.nodes.map(n=>{
     const group=board.audioGraph.guitarNodes[n?.groupId];
     const node=Array.isArray(group)&&group.find(b=>b?.nodeId===n?.nodeId);
     return packs.fender?.cat[node?.FenderId]?.name||node?.FenderId||n?.nodeId;
   }).join(' + '):'';
   const name=a?.customLabel||names||(!board&&lastRecall===155?['Loop 1','Dynamic Comp','Blues Maker','Chorus','Loop 3','Tremolo','Space Delay','Large Hall'][i]:'Switch '+(i+1));
   const row=document.createElement('div');row.className='line';
   const span=document.createElement('span');span.style.width='45%';span.textContent=name;row.append(span);
   for(const v of [127,0]){
     const b=document.createElement('button');b.className='outline';b.textContent=v?'On':'Off';
     b.setAttribute('aria-label',name+(v?' on':' off'));
     if(switchState[cc]===v)b.textContent+=' ✓';
     b.onclick=()=>{try{
       sendCC(cc,v);switchState[cc]=v;
       for(const el of row.querySelectorAll('button'))el.textContent=el.textContent.replace(' ✓','');b.textContent+=' ✓';
     }catch(e){fail(e)}};
     row.append(b);
   }
   $('fx').append(row);
 });
}
