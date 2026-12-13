'use strict';
function panel(title,markup){
 $('heading').textContent=title;$('content').innerHTML=markup;
 if(!$('modal').open)$('modal').showModal();
 $('modal').scrollTop=0;
}
function closePanel(){$('modal').close()}
bind('close',closePanel);
$('modal').onclose=()=>{$('content').replaceChildren();document.body.append($('notice'))};
$('modal').onclick=e=>{if(e.target===$('modal')){
 const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel()
}};
function choices(title,list,fn){
 panel(title,list.map(([name,hint,selected],i)=>'<button class="choice '+(selected?'selected':'')+'" id="item'+i+'">'+esc(name)+'<small>'+esc(hint)+'</small></button>').join(''));
 list.forEach((_,i)=>bind('item'+i,()=>{closePanel();return fn(i)}));
}
function choose(){
 choices('Soundscapes',worlds.map((w,i)=>[w.name,w.feel+' · '+notes[w.key]+'m · '+w.bpm+' BPM',i===state.id]),i=>change(i));
}
function periodPanel(){
 const hour=state.bpm*15,values=[20,80,240,480,hour];
 choices('Length of one arc',values.map(n=>[n===hour?'One hour':n+' bars',timeText(n*secBar()+.001),state.period===n]),i=>{if(backing==='ascend')resetArc();state.period=values[i];$('period').innerHTML=state.period+' bars '+icon('down')});
}
function tuning(){
 panel('Key & tempo','<p>Changing the backing restarts playback. Fixed loops follow tempo like tape, changing pitch. Free takes retain their original duration.</p><div class="line"><select aria-label="Key" id="tonic">'+notes.map((n,i)=>'<option value="'+i+'" '+(state.root===i?'selected':'')+'>'+n+' minor</option>').join('')+'</select><label><input id="speed" type="number" min="45" max="160" value="'+state.bpm+'"> BPM</label><button class="solid" id="apply">Apply</button></div>');
 bind('apply',()=>{const bpm=Number($('speed').value),root=Number($('tonic').value);if(!Number.isInteger(bpm)||bpm<45||bpm>160)throw Error('Use 45–160 BPM');closePanel();return change(state.id,root,bpm)});
}
function help(){
 panel('Playing Aftertone','<p><b>1 · Listen.</b> Press Play or Space. Choose a different soundscape by its title. Play guide shows you where to start on the neck.</p><p><b>2 · Add a phrase.</b> Use headphones. Select your guitar input, check its meter, choose a length and press R once. Four clicks lead into a fixed take. Press R again only to cancel. In Free mode press R to start and finish. Bass &amp; drums and Click only play in your headphones and stay out of both the guitar take and the mix export. The input stays armed until you disconnect it. Keep last 15s rescues a phrase you just played. Import accepts audio files.</p><p><b>3 · Let go.</b> Leave the Conductor on and keep your Mac awake. Movement changes the blend, tone and stereo position. Space adds reverb and delay. Memory brings back fragments at different speeds and directions. It also listens for accents and brightness changes in your recordings, then answers that contour with new notes from the current chord. The meter above the sliders shows which of five chapters is playing. Choose a longer arc for a slow build.</p><p><b>4 · Keep the result.</b> Record mix captures browser playback, including looped takes. Finish mix downloads it. Save an editable project in Sessions before closing this tab. Your files stay on this device.</p><p>M mutes a layer. S solos it. The three dots open the layer editor. Stop resets the clock. Reverb tails fade naturally.</p>');
}
async function inputs(start=false){
 if(fixed||take)throw Error('Finish your current take first.');
 const wasConnected=!!liveStream;
 const devices=(await navigator.mediaDevices?.enumerateDevices()||[]).filter(d=>d.kind==='audioinput');
 panel('Guitar input','<p>Use headphones and choose your guitar’s USB input. Capture uses channel 1, with no software monitoring. Check that the meter moves only when you play.</p><div class="line"><select aria-label="Audio device" id="device"><option value="">System default</option>'+devices.filter(d=>d.deviceId).map((d,i)=>'<option value="'+esc(d.deviceId)+'">'+esc(d.label||'Input '+(i+1))+'</option>').join('')+'</select></div><p>Chrome may hide device names until permission is granted. Once connected, Aftertone keeps a rolling 15 seconds in memory. Disconnect to clear it.</p><div class="line">'+(liveStream?'<button class="outline" id="off">Disconnect</button>':'')+'<button id="arm" class="solid">Connect'+(start?' & record':'')+'</button></div>');
 if(liveStream){$('device').value=liveStream.getAudioTracks()[0].getSettings().deviceId||'';bind('off',()=>{disarm();closePanel()})}
 bind('arm',async()=>{const chosen=$('device').value;
   $('arm').disabled=true;
   try{await arm(chosen);
     if(!wasConnected&&!chosen&&start&&!/tone master|thr30|usb audio/i.test(sourceName)){
       await inputs(true);toast('Connected to '+sourceName+'. Select the guitar input before recording.');return;
     }
     closePanel();if(start)await capture()}finally{if($('arm'))$('arm').disabled=false}
 });
}
function layerPanel(t){
 const b=t.buffer;
 panel(t.name,'<div class="controls" id="edit"></div>'+(b?'<p>'+timeText(b.duration)+' · '+(20*Math.log10(t.rms)).toFixed(1)+' dB RMS · '+(20*Math.log10(t.peak)).toFixed(1)+' dB peak · '+(20*Math.log10(t.match)).toFixed(1)+' dB automatic trim</p><div class="line"><button class="outline" id="reverse">'+(t.reverse?'Play forward':'Reverse')+'</button><select id="rate" aria-label="Tape speed">'+[.5,1,2].map(v=>'<option '+(v===t.rate?'selected':'')+' value="'+v+'">'+v+'× speed</option>').join('')+'</select><button class="outline" id="wav">Original WAV</button><button class="outline" id="remove">Remove</button></div><p>Extract a phrase as a new layer. Suggestions favor changing dynamics and quiet edges. The full take will be muted.</p><div class="line"><select id="phrase" aria-label="Phrase">'+t.best.map((p,i)=>'<option value="'+i+'">'+(i===0?'Top pick · ':'')+timeText(p.start)+' – '+timeText(p.start+p.length)+'</option>').join('')+'</select><button class="solid" id="cut">Keep phrase</button></div>':'<p>Conductor movement animates the stereo position around your pan setting.</p>'));
 $('edit').append(control('pan','Pan',t.balance||0,v=>{t.balance=v;if(t.pan)smooth(t.pan.pan,v/100)},-100,100,''),control('boost','Gain',t.boost||0,v=>{t.boost=v;mix()},-18,18,' dB'));
 if(!b)return;
 bind('wav',()=>saveFile('Aftertone-take-'+Date.now()+'.wav',guitarWav(b)));
 function restart(){if(playing)startClip(t,ctx.currentTime+.025);renderTracks()}
 bind('reverse',()=>{t.reverse=!t.reverse;restart();layerPanel(t)});
 bind('rate',()=>{t.rate=+$('rate').value;restart()},'change');
 bind('remove',()=>{if(!confirm('Remove this layer from the session?'))return;for(const s of active)if(s.owner===t)s.stop();t.fader.disconnect();tracks.splice(tracks.indexOf(t),1);mix();renderTracks();closePanel()});
 bind('cut',()=>{const p=t.best[+$('phrase').value];const clip=cutBuffer(t,p.start,p.length,false);const child=addClip(clip.getChannelData(0),clip.sampleRate,t.name+' · phrase',{solo:t.solo});t.mute=true;t.solo=false;mix();renderTracks();closePanel();toast(child.name+' added')});
}
function guide(){
 const w=worlds[state.id],strings=[64,59,55,50,45,40],scale=[0,3,5,7,10];
 panel(w.name+' · Play guide','<p>'+w.tip+'</p><div class="line" id="chords">'+w.chords.map((d,i)=>'<button class="outline" id="chord'+i+'">'+notes[(state.root+degree(d))%12]+([0,3,4].includes(d)?'m':'')+'</button>').join('')+'</div><p>'+notes[state.root]+' minor pentatonic · White marks the root. High E is on top. Tap any marked note or chord to hear it.</p><div id="board"></div><button class="solid" id="jam">'+(playing?'Pause':'Play')+' backing</button>');
 for(const midi of strings)for(let f=0;f<=12;f++){
   const el=document.createElement('button'),n=midi+f,d=(n-state.root)%12;
   if(scale.includes(d)){
     el.innerHTML='<span class="'+(d===0?'root':'')+'">'+notes[n%12]+'</span>';
     el.onclick=()=>preview([n]).catch(fail);
   }else el.disabled=true;
   $('board').append(el);
 }
 for(let f=0;f<=12;f++)$('board').insertAdjacentHTML('beforeend','<small>'+f+'</small>');
 w.chords.forEach((d,i)=>bind('chord'+i,()=>preview([0,2,4].map(k=>48+state.root+degree(d+k)))));
 bind('jam',async()=>{if(playing)halt(false);else await play();$('jam').textContent=(playing?'Pause':'Play')+' backing'});
}
async function preview(midi){
 await init();midi.forEach((n,i)=>{
   const s=eventSource(ctx.createOscillator(),null),t=ctx.currentTime+.015+i*.045;
   s.type='triangle';s.frequency.value=440*2**((n-69)/12);const v=gain(bus,0);
   v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.12,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+1.7);
   s.connect(v);s.start(t);s.stop(t+1.8);
 });
}
// Length-prefixed JSON followed by mono, native float PCM for each take.
function packSession(){
 const data=tracks.map(t=>({name:t.name,volume:t.volume,mute:!!t.mute,solo:!!t.solo,boost:t.boost||0,balance:t.balance||0,rate:t.rate||1,reverse:!!t.reverse,bars:t.bars||0,anchor:t.anchor||0,length:t.buffer?.length||0,sr:t.buffer?.sampleRate||0}));
 const meta=new TextEncoder().encode(JSON.stringify({version:1,state,data,loopBars,backing,takeGuide,ascent}));
 const size=new DataView(new ArrayBuffer(4));size.setUint32(0,meta.length,true);
 return new Blob([size,meta,...tracks.slice(4).map(t=>t.buffer.getChannelData(0))],{type:'application/octet-stream'});
}
function valid(n,l,h){if(!Number.isFinite(n)||n<l||n>h)throw Error('Invalid project value');return n}
async function restore(f){
 const len=new DataView(await f.slice(0,4).arrayBuffer()).getUint32(0,true);valid(len,1,65536);
 const {version,state:s,data,loopBars:bars,backing:mode,takeGuide:guideMode,ascent:settings}=JSON.parse(await f.slice(4,len+4).text());
 if(version!==1||!Array.isArray(data)||data.length<4||data.length>16||typeof s.auto!=='boolean')throw Error('Not an Aftertone project');
 for(const [key,lo,hi] of [['id',0,4],['root',0,11],['bpm',45,160],['period',20,2400],['volume',0,100],['motion',0,100],['space',0,100],['memory',0,100]])
   if(!Number.isInteger(valid(s[key],lo,hi)))throw Error('Invalid project');
 let cursor=4+len;const imported=[];
 for(const [i,item] of data.entries()){
   const t={name:String(item.name).slice(0,90),volume:valid(item.volume,0,110),mute:!!item.mute,solo:!!item.solo,boost:valid(item.boost,-18,18),balance:valid(item.balance,-100,100),rate:valid(item.rate,.5,2),reverse:!!item.reverse};
   if(i>=4){
     const sr=valid(item.sr,8000,96000),n=valid(item.length,.12*sr,sr*960);
     if(!Number.isInteger(n)||cursor+n*4>f.size)throw Error('Recording is incomplete');
     if(item.bars){
       if(!loopLengths.includes(item.bars)||!Number.isInteger(item.anchor)||item.anchor<0||item.anchor>=item.bars*2||![.5,1,2].includes(t.rate)||n<sr*item.bars*1.49||n>sr*item.bars*5.34)throw Error('Invalid timed loop');
       t.bars=item.bars;t.anchor=item.anchor;
     }
     const a=new Float32Array(await f.slice(cursor,cursor+n*4).arrayBuffer());cursor+=n*4;
     const m=stats(a);valid(m.peak,.00005,100);valid(m.rms,0,100);
     t.buffer=ctx.createBuffer(1,n,sr);t.buffer.copyToChannel(a,0);Object.assign(t,m,{best:phrases(a,sr,240/s.bpm)});
   }
   imported.push(t);
 }
 if(cursor!==f.size)throw Error('Invalid project length');
 if(fixed||take)throw Error('Finish recording before replacing this session.');
 if(!confirm('Replace the current session with this saved project?'))return;
 halt();follow=false;tracks.forEach(t=>t.fader?.disconnect());tracks=imported;
 loopBars=loopLengths.includes(bars)?bars:8;
 backing=['studio','rhythm','click','quiet','ascend'].includes(mode)?mode:'studio';
 resetAscent(settings);
 takeGuide=['chords','melody','swell'].includes(guideMode)?guideMode:'chords';
 for(const key of Object.keys(state))state[key]=s[key];mix();renderScene();refreshRecorder();closePanel();toast('Project restored');
}
function sessions(){
 panel('Sessions','<p>Save the soundscape, mix settings and original recordings in a portable project. Playback starts from the beginning when reopened. Your rig files and connections stay separate.</p><div class="line"><button id="save" class="solid">Save project</button><button id="load" class="outline">Open project</button><input id="file" hidden type="file" accept=".aftertone"></div><p>For guitar alone, open the three dots on any recorded layer and choose Original WAV. Record mix captures studio playback without practice guides. Finish recording before you close the tab.</p>');
 bind('save',()=>{if(fixed||take)throw Error('Finish your take first');saveFile('Aftertone-'+worlds[state.id].name.replaceAll(' ','-')+'-'+Date.now()+'.aftertone',packSession())});
 bind('load',()=>{if(fixed||take)throw Error('Finish your take first');$('file').click()});
 bind('file',async e=>{const f=e.target.files[0];if(f){e.target.value='';await init();await restore(f)}},'change');
}
const packs={},fxCC=[21,22,23,24,26,27,28,29],switchState={},sent={};
let midiAccess,board=null;
function sendCC(cc,v){
 if(!midiOut||midiOut.state==='disconnected'){follow=false;throw Error('Connect Tone Master Pro Control first.')}
 midiOut.send([176,cc,v]);sent[cc]=v;
 if($('cc'+cc)){
   const el=$('cc'+cc);el.value=v;paintRange(el);el.previousElementSibling.textContent=v;
 }
}
async function connectMidi(){
 if(!navigator.requestMIDIAccess)throw Error('Use desktop Chrome with MIDI access enabled.');
 midiAccess=await navigator.requestMIDIAccess();
 const port=[...midiAccess.outputs.values()].find(o=>o.state==='connected'&&/tone master pro control/i.test(o.name)&&!/daw/i.test(o.name));
 if(!port)throw Error('Tone Master Pro Control was not found. Check the USB cable and Chrome MIDI permissions.');
 await port.open();midiOut=port;
 port.onstatechange=()=>{if(port.state==='disconnected'){midiOut=null;follow=false;toast('MIDI disconnected');if($('midi'))rig()}};
 rig();
}
function rig(){
 const w={...worlds[state.id],bpm:state.bpm};
 panel('Rig','<p>Build a matching preset for <b>'+w.name+'</b>. Choose the original private ZIPs. Only selected data and template files are read, locally in this tab.</p><div class="line"><button class="outline" id="packs">Load builder ZIPs</button><input type="file" id="zips" accept=".zip" multiple hidden></div><div id="exports"></div><div class="box"><div class="flex"><b>Fender · Channel 1</b><button class="outline" id="midi">'+(midiOut?'Disconnect':'Connect MIDI')+'</button></div><p>'+(midiOut?'Tone Master Pro Control · Last commands only. The unit may have changed.':'Use USB MIDI receive on Omni or channel 1. Connect only when ready to control the physical unit.')+'</p><div id="midiPanel"></div></div><p>Yamaha presets import through THR Remote. Chase Bliss and the Fender looper stay under your physical control.</p>');
 bind('packs',()=>$('zips').click());
 bind('zips',async e=>{
   const files=[...e.target.files],errors=[];
   for(const f of files)try{const pack=await Presets.open(f);packs[pack.kind]=pack}catch(err){errors.push(err.message)}
   rig();if(errors.length)toast(errors.join(' · '));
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
 bind('midi',async()=>{if(midiOut){follow=false;const old=midiOut;midiOut=null;old.onstatechange=null;await old.close();rig()}else await connectMidi()});
 if(!midiOut)return;
 $('midiPanel').innerHTML='<div class="line"><label>Slot <input type="number" min="1" max="504" value="155" id="slot"></label><button id="go" class="outline">Recall slot</button></div><div class="line"><button class="outline" id="map">Read switch labels from .preset</button><input type="file" id="mapFile" hidden accept=".preset"></div><p id="boardLabel"></p><div class="controls" id="lanes"></div><p>Sliders show 0 until a command is sent. Check your assignments. Follow moves EXP 3 between 11 and 78 while the Conductor plays. Turning it off leaves the last value in place.</p><button class="outline" id="follow"></button><p>Effects · Eight-switch mode</p><div id="fx"></div>';
 $('boardLabel').textContent=board?'Labels only · '+board.info.displayName:'Default labels for your customized slot 155';
 bind('go',()=>{follow=false;for(const msg of Presets.slot(+$('slot').value))midiOut.send(msg);for(const k in switchState)delete switchState[k];for(const k in sent)delete sent[k];board=null;const n=$('slot').value;rig();$('slot').value=n;toast('Sent recall for slot '+n)});
 bind('map',()=>$('mapFile').click());
 bind('mapFile',async e=>{const f=e.target.files[0];if(!f)return;board=Presets.decode(new Uint8Array(await f.arrayBuffer()));rig()},'change');
 function showFollow(){$('follow').textContent=follow?'Stop following EXP 3':'Follow conductor on EXP 3'}
 showFollow();bind('follow',()=>{if(!state.auto)throw Error('Turn on the Conductor first.');automated=-1;follow=!follow;showFollow()});
 Presets.lanes.forEach((lane,i)=>{
   const label=board?(board.exp?.[lane]||[]).map(a=>a.paramId).join(' + ')||'Unassigned':['Gain','Chorus depth','Hall mix','Delay mix'][i];
   $('lanes').append(control('cc'+(i+1),'EXP '+(i+1)+' · '+label,sent[i+1]||0,v=>{if(i===2){follow=false;showFollow()}sendCC(i+1,v)},0,127,''));
 });
 fxCC.forEach((cc,i)=>{
   const raw=board?.ftsw?.[[0,1,2,3,5,6,7,8][i]],a=Array.isArray(raw)?raw[0]:raw;
   const names=a?.nodes?.map(n=>{const node=board.audioGraph.guitarNodes[n.groupId]?.find(b=>b.nodeId===n.nodeId);return packs.fender?.cat[node?.FenderId]?.name||node?.FenderId||n.nodeId}).join(' + ');
   const name=board?(a?.customLabel||names||'Switch '+(i+1)):['Loop 1','Dynamic Comp','Blues Maker','Chorus','Loop 3','Tremolo','Space Delay','Large Hall'][i];
   const row=document.createElement('div');row.className='line';
   const span=document.createElement('span');span.style.width='45%';span.textContent=name;row.append(span);
   for(const v of [127,0]){
     const b=document.createElement('button');b.className='outline';b.textContent=v?'On':'Off';
     if(switchState[cc]===v)b.textContent+=' ✓';
     b.onclick=()=>{sendCC(cc,v);switchState[cc]=v;for(const el of row.querySelectorAll('button'))el.textContent=el.textContent.replace(' ✓','');b.textContent+=' ✓'};
     row.append(b);
   }
   $('fx').append(row);
 });
}
