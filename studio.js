'use strict';
const $=id=>document.getElementById(id);
const paths={
 studio:'M3 10v4m4-9v14m5-17v20m5-15v10m4-7v4',
 guitar:'M14 7l3-3 3-1 1 1-1 3-3 3M12 9l5-5 3 3-5 5M13 8c-2-2-5-1-5 2 0 2-2 2-3 2-4 2-3 6-1 8s6 3 8-1c0-1 0-3 2-3 3 0 4-3 2-5M7 16l1 1m3-4 1-1',
 sliders:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5v4h4V5zM13 15v4h4v-4z',
 folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01',
 stars:'M10 3Q10 12 2 13q8 0 8 8 1-8 8-8-7-1-8-10zM19 2v6m-3-3h6',
 down:'M6 9l6 6 6-6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
 play:'M7 4l13 8-13 8Z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',stop:'M6 6h12v12H6Z',
 volume:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
 shrink:'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5',
 upload:'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
 plug:'M8 3v5m8-5v5m-10 0h12v3a6 6 0 0 1-12 0zM12 17v5',
 history:'M3 5v5h5M3 10a9 9 0 1 1 2 8m7-11v6l4 2',
 disc:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 orbit:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M2 18c4 5 24-9 20-12S-2 14 2 18zM12 12h.1',
 waves:'M2 7q3-3 7 0t7 0 6 0M2 12q3-3 7 0t7 0 6 0M2 17q3-3 7 0t7 0 6 0',
 pluck:'M2 12h3l2-7 4 14 4-16 3 12 2-3h2',
 bass:'M2 12Q7 0 12 12T22 12M2 17q5-9 10 0t10 0',
 more:'M4 12h.1M12 12h.1M20 12h.1',x:'M5 5l14 14M19 5 5 19'
};
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','pause','stop'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='more'?3:1.65)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let noticeTimer;
function toast(msg){
 const el=$('notice');($('modal').open?$('modal'):document.body).append(el);el.textContent=msg;
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.textContent='',4500);
}
const fail=e=>toast(e.message||String(e));
const bind=(id,fn,event='click')=>$(id)['on'+event]=async e=>{try{await fn(e)}catch(error){fail(error)}};
function paintRange(el){el.style.setProperty('--p',100*(+el.value-(+el.min||0))/((+el.max||100)-(+el.min||0))+'%')}
function range(id,value,fn){
 const el=$(id);el.value=value;paintRange(el);el.oninput=()=>{paintRange(el);fn(+el.value)};
}
function control(id,title,val,fn,min=0,max=100,unit='%'){
 const el=document.createElement('label');el.className='control';
 el.innerHTML=esc(title)+'<output></output><input type="range" aria-label="'+esc(title)+'" min="'+min+'" max="'+max+'">';
 const input=el.lastElementChild;input.id=id;input.value=val;
 function show(){paintRange(input);el.querySelector('output').textContent=input.value+unit}
 show();input.oninput=()=>{show();fn(+input.value)};
 return el;
}
function saveFile(name,blob){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function timeText(sec){return [Math.floor(sec/60),Math.floor(sec%60)].map(n=>String(n).padStart(2,'0')).join(':')}
function transport(){
 $('play').innerHTML=icon(playing?'pause':'play');$('play').setAttribute('aria-label',playing?'Pause':'Play');
 $('clock').textContent=timeText(elapsed());
}
function printUI(on){
 $('print').innerHTML=icon('disc')+(on?'Finish mix':'Record mix');$('print').classList.toggle('live',on);
}
function inputUI(){
 $('capture').innerHTML='<b class="dot"></b>'+(fixed?'Cancel take':take?'Finish take':'Record guitar');
 $('capture').classList.toggle('live',!!(take||fixed));
 refreshRecorder();
 $('input').innerHTML=icon('plug')+(liveStream?'Input on':'Connect input');
 $('meter').hidden=$('recall').hidden=!liveStream;
 $('inputState').textContent=liveStream?sourceName:'';
}
function peakShape(t,i){
 const r=randomSeed(1234+i*62+state.id*10),bars=[],source=t.buffer?.getChannelData(0);
 for(let j=0;j<360;j++){
   if(source){
     const length=source.length/360;let max=0;
     for(let k=Math.floor(j*length);k<(j+1)*length;k+=Math.max(1,Math.floor(length/300)))max=Math.max(max,Math.abs(source[k]||0));
     bars.push(max/t.peak);
   }else{
     const env=[.53+.2*Math.sin(j*.05)+.11*Math.cos(j*.17),.12+.88*Math.exp(-(j%30)*.1),.24+.64*Math.exp(-(j%60)*.039),.37+.32*Math.cos(j*.102)+.14*Math.sin(j*.19)][i];
     bars.push(clamp(env*(.27+r()*.9),.045,1));
   }
 }
 return bars;
}
function drawWaves(pos){
 tracks.forEach((t,i)=>{
   const c=t.canvas;if(!c)return;
   const w=c.width,h=c.height,g=c.getContext('2d'),progress=t.buffer?((playing?Math.max(0,ctx.currentTime-t.origin):(t.savedPosition||0))*clipRate(t)/t.buffer.duration)%1:pos%2/2;
   g.clearRect(0,0,w,h);
   for(let x=0;x<w;x+=5){
     const y=Math.max(2,t.shape[Math.floor(x/w*360)]*h*.95);
     g.fillStyle=x<w*progress?'#f4f4f5':'#89898e';g.fillRect(x,(h-y)/2,3,y);
   }
   if(playing){g.fillStyle='#fff';g.fillRect(w*progress,0,2,h)}
 });
}
function renderTracks(){
 $('count').textContent=tracks.length-(backing==='other'?4:0);
 $('mixer').replaceChildren();
 tracks.forEach((t,i)=>{
   if(backing==='other'&&i<4){t.canvas=null;return}
   const row=document.createElement('div');row.className='track';row.classList.toggle('quiet',silent(t));
   const sub=t.buffer?(t.reverse?'Rev · ':'')+(t.bars?(t.bars/t.rate)+' bars':timeText(t.buffer.duration/t.rate)):['Atmosphere','Melody','Bass','Overtones'][i];
   row.innerHTML='<div class="badge">'+icon(voiceIcons[i]||'guitar')+'</div><div><strong>'+esc(t.name)+'</strong><small>'+sub+'</small></div><canvas class="wave" width="760" height="98" aria-hidden="true"></canvas><div class="pair"><button aria-label="Mute '+esc(t.name)+'" aria-pressed="'+!!t.mute+'" class="'+(t.mute?'on':'')+'">M</button><button aria-label="Solo '+esc(t.name)+'" aria-pressed="'+!!t.solo+'" class="'+(t.solo?'on':'')+'">S</button></div><input id="v'+i+'" aria-label="'+esc(t.name)+' volume" type="range" max="110"><button aria-label="Edit '+esc(t.name)+'" class="icon">'+icon('more')+'</button>';
   $('mixer').append(row);t.canvas=row.querySelector('canvas');t.shape=peakShape(t,i);
   const buttons=row.querySelectorAll('button');
   ['mute','solo'].forEach((flag,k)=>buttons[k].onclick=()=>{t[flag]=!t[flag];mix();renderTracks()});
   buttons[2].onclick=()=>layerPanel(t);
   range('v'+i,t.volume,n=>{t.volume=n;mix()});
 });
 if(backing==='other'&&tracks.length===4){
   const intro=document.createElement('div');intro.className='firstTake';
   intro.innerHTML=driftGuide()?'<b>Em &nbsp; → &nbsp; Cmaj7 &nbsp; → &nbsp; G &nbsp; → &nbsp; Dsus2</b><p>Press Play to rehearse the fretboard. Stop, connect your guitar input, then press R. After four clicks, follow the white dot.</p>':'<b>Start with a recording</b><p>Import a take or connect your input and press R. Leave space for the notes to ring.</p>';
   if(inOdyssey()){
     intro.innerHTML='<b>Listen to your saved layers</b><p>Choose your .aftertone project. Your takes and mixer settings carry over. No guitar connection needed.</p><button class="solid" id="openJourney">Open in Odyssey</button>';
     intro.querySelector('button').onclick=()=>{if(!fixed&&!take)$('journeyFile').click()};
   }else if(driftGuide()){
     const sheet=document.createElement('button');sheet.className='outline';sheet.textContent='Show chord diagrams';
     sheet.onclick=()=>{if(!fixed)driftSheet()};
     intro.append(sheet);
   }
   $('mixer').append(intro);
 }
 drawWaves(elapsed()/secBar());
}
function renderScene(){
 const w=worlds[state.id];
 $('title').textContent=w.name;$('genre').textContent=w.feel;
 $('key').textContent=notes[state.root]+' minor';$('tempo').textContent=state.bpm+' BPM';
 $('auto').setAttribute('aria-checked',String(state.auto));
 $('period').innerHTML=state.period+' bars '+icon('down');
 $('macros').replaceChildren(...['motion','space','memory'].map((k,i)=>control(k,['Movement','Space','Memory'][i],state[k],v=>{state[k]=v;mix()})));
 range('volume',state.volume,n=>{state.volume=n;muted=false;$('mute').innerHTML=icon('volume');$('mute').setAttribute('aria-label','Mute output');mix()});
 landscape($('land'),state.id);renderTracks();drawArc(0);
}
function drawArc(pos){
 if(backing==='other')return drawRealm(pos);
 if(backing==='ascend')return drawAscent(pos);
 const {stage,phase}=movement(pos,state.period);
 const title=state.auto?'0'+(stage+1)+' · '+stages[stage]:'Manual';
 if($('stage').textContent!==title){
   $('stage').textContent=title;$('ticks').innerHTML=stages.map((s,i)=>'<i class="'+(i===stage&&state.auto?'lit':'')+'"></i>').join('');
 }
 const c=$('orbit'),g=c.getContext('2d');g.clearRect(0,0,680,144);
 const ph=state.auto?pos*.36:0;
 for(let j=0;j<19;j++){
   g.beginPath();
   for(let x=0;x<=680;x+=3){
     const u=x/680,mid=Math.sin(Math.PI*u),y=72+mid*(Math.sin(u*8+j*.112+ph)*38+Math.cos(u*14-j*.085+ph*.35)*18+(j-9)*1.3);
     g.lineTo(x,y);
   }
   g.strokeStyle='rgba(235,235,238,'+(state.auto?.22+j*.022:.13)+')';g.lineWidth=1.35;g.stroke();
 }
}
const specks=Array.from({length:75},()=>[Math.random()*2100,Math.random()*500,Math.random()*6]);
const spectrum=new Uint8Array(256);
function drawDust(sec){
 const canvas=$('dust'),g=canvas.getContext('2d');
 if(canvas.width!==2100){canvas.width=2100;canvas.height=610}
 g.clearRect(0,0,2100,610);if(!playing)return;
 analyser?.getByteFrequencyData(spectrum);
 specks.forEach(([x,y,p],i)=>{
   g.fillStyle='rgba(255,255,255,'+(.28+.25*Math.sin(p+sec*.8)+spectrum[i]/650)+')';
   g.beginPath();g.arc((x+sec*2)%2100,(y+500-sec%500)%500,1.4+spectrum[i]/110,0,7);g.fill();
 });
}
let lastDraw=-999;
function frame(ms){
 requestAnimationFrame(frame);if(ms-lastDraw<60)return;lastDraw=ms;
 const sec=elapsed(),pos=sec/secBar();
 $('clock').textContent=timeText(sec);drawArc(pos);drawWaves(pos);drawDust(sec);showCount();
 if(liveStream){$('meter').value=level;$('inputState').textContent=take?timeText(takeSize/ctx.sampleRate):sourceName}
 if($('chords'))[...$('chords').children].forEach((el,i)=>el.classList.toggle('selected',i===Math.floor(pos/2)%worlds[state.id].chords.length));
}
async function change(id,root=worlds[id].key,bpm=worlds[id].bpm){
 if(fixed||take)throw Error('Finish or cancel the current take first.');
 const resume=playing;halt(true,false);if(midiOut)disarmRig();
 Object.assign(state,{id,root,bpm});tracks.slice(4).forEach(t=>t.best=phrases(t.buffer.getChannelData(0),t.buffer.sampleRate,secBar()));
 renderScene();refreshRecorder();if(resume)await play();
}
bind('play',()=>playing?halt(false):play());
bind('stop',()=>halt());
bind('prev',()=>backing==='other'?selectRealm((other.world+realms.length-1)%realms.length):change((state.id+4)%5));
bind('next',()=>backing==='other'?selectRealm((other.world+1)%realms.length):change((state.id+1)%5));
bind('choose',()=>choose());bind('tempo',()=>tuning());bind('key',()=>tuning());
bind('auto',()=>{state.auto=!state.auto;$('auto').setAttribute('aria-checked',String(state.auto));if(!state.auto){if(follow)stopMotion();tracks.forEach(t=>{if(t.layer){for(const [p,v] of [[t.layer.gain,1],[t.pan.pan,(t.balance||0)/100],[t.filter.frequency,13500]]){p.cancelScheduledValues(ctx.currentTime);smooth(p,v,.2)}}})}});
bind('period',()=>periodPanel());bind('focus',()=>{$('focus').innerHTML=icon(document.body.classList.toggle('focus')?'shrink':'expand')});
bind('mute',()=>{muted=!muted;$('mute').innerHTML=icon(muted?'mute':'volume');$('mute').setAttribute('aria-label',muted?'Unmute output':'Mute output');mix()});
bind('home',()=>window.scrollTo({top:0,behavior:'smooth'}));bind('capture',capture);bind('print',recordMix);
bind('recall',()=>{const a=flatten(historyPCM,historySize).slice(-15*ctx.sampleRate);const t=addClip(a,ctx.sampleRate,'Memory '+(tracks.length-3));layerPanel(t)});
bind('input',()=>inputs());bind('guide',()=>guide());bind('sessions',()=>sessions());bind('help',()=>help());bind('rig',()=>rig());
bind('import',()=>$('files').click());
bind('files',async e=>{
 const files=[...e.target.files];e.target.value='';await init();
 for(const f of files){
   try{
     const b=await ctx.decodeAudioData(await f.arrayBuffer());
     const mono=new Float32Array(b.length);
     for(let k=0;k<b.numberOfChannels;k++){const a=b.getChannelData(k);for(let i=0;i<b.length;i++)mono[i]+=a[i]/b.numberOfChannels}
     addClip(mono,b.sampleRate,f.name.replace(/\.[^.]+$/,'').slice(0,44));
   }catch(err){fail(err)}
 }
},'change');
document.addEventListener('keydown',e=>{
 if($('modal').open||e.repeat||e.target.matches('input:not([type=range]),textarea'))return;
 if(e.code==='KeyR'&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();$('capture').click();return}
 if(e.target.matches('select,input'))return;
 if(e.key==='Escape'&&document.body.classList.contains('focus'))$('focus').click();
 if(e.code==='Space'&&(!e.target.matches('button:focus-visible')||e.target.id==='play')){e.preventDefault();$('play').click()}

});
const fresh=()=>voices.map((name,i)=>({name,volume:[72,65,69,56][i]}));
tracks=fresh();renderScene();
