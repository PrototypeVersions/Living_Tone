'use strict';
// The Last Light: a finite, offline composition from recorded PCM only.
// No transport, microphone, MIDI, project settings or original buffers are changed.
(function(){
 const SR=32000, BAR_COUNT=48;
 const scenes=[
  ['First light', [1,.10,.04,.10,.05,0], .08,.05,.02],
  ['Undertow',    [.58,.55,.32,.95,.12,.40], .42,.55,.10],
  ['Distant signals',[.27,.43,.56,.35,.93,.72], .52,.12,.60],
  ['Still water', [.07,.04,.03,.17,.26,.13], .19,.16,.09],
  ['Open sky',    [.83,.72,.63,.82,1,.65], .85,.31,.44],
  ['Last light',  [.68,.29,.16,.31,.38,.18], .21,.09,.12]
 ];
 const mod=(a,n)=>((a%n)+n)%n;
 const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
 const role=(i,j)=>i<6?scenes[j][1][i]:(i%2?scenes[j][1][4]:scenes[j][1][5])*.66;
 function wav(b){
  const n=b.length, bytes=new ArrayBuffer(44+n*4),v=new DataView(bytes);
  const str=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i))};
  str(0,'RIFF');v.setUint32(4,36+n*4,true);str(8,'WAVE');str(12,'fmt ');
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);
  v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*4,true);
  v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,n*4,true);
  const l=b.getChannelData(0),r=b.getChannelData(1);let peak=0;
  for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
  if(!Number.isFinite(peak)||peak<.000001)throw Error('The arrangement rendered without audible audio. Check your layers.');
  const scale=Math.min(2.5,.89/peak);
  for(let i=0;i<n;i++)for(let c=0;c<2;c++){
    const x=bound((c?r[i]:l[i])*scale,-1,1);
    v.setInt16(44+i*4+c*2,Math.round(x*(x<0?32768:32767)),true);
  }
  return new Blob([bytes],{type:'audio/wav'});
 }
 function random(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
 function snapshot(){
  const real=tracks.slice(4).filter(t=>t.buffer),solo=real.some(t=>t.solo);
  return real.map((t,i)=>({t,i})).filter(({t})=>!t.mute&&(!solo||t.solo)&&t.volume>0).map(({t,i})=>({
   i, buffer:t.buffer, rate:clipRate(t), anchor:t.bars?t.anchor*secBar():0,
   reverse:!!t.reverse, volume:t.volume, boost:t.boost||0,balance:t.balance||0,rms:t.rms
  }));
 }
 async function arrange(parts,bar){
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!Offline)throw Error('Offline rendering is unavailable in this browser. Use a current Chrome browser.');
  const end=BAR_COUNT*bar, o=new Offline(2,Math.ceil((end+4)*SR),SR),rng=random(120231);
  const out=o.createGain(),sum=o.createGain(),compress=o.createDynamicsCompressor();
  compress.threshold.value=-14;compress.knee.value=12;compress.ratio.value=4;
  compress.attack.value=.015;compress.release.value=.35;
  sum.connect(compress);compress.connect(out);out.connect(o.destination);
  const room=o.createConvolver(),ir=o.createBuffer(2,Math.floor(SR*3.6),SR);
  for(let c=0;c<2;c++){
   const a=ir.getChannelData(c);let z=0;
   for(let i=0;i<a.length;i++){z=.55*z+.45*(rng()*2-1);a[i]=z*Math.pow(1-i/a.length,3)*Math.min(1,i/800)}
  }
  room.buffer=ir;const wet=o.createGain();wet.gain.value=.32;room.connect(wet);wet.connect(sum);
  out.gain.setValueAtTime(0,0);out.gain.linearRampToValueAtTime(1,.9);
  out.gain.setValueAtTime(1,end-1.5*bar);out.gain.linearRampToValueAtTime(.07,end);
  out.gain.linearRampToValueAtTime(0,end+3.5);
  const norm=Math.min(1,Math.sqrt(5/parts.length));
  function connect(input,volume,pan,cut,send){
   const f=o.createBiquadFilter(),p=o.createStereoPanner(),g=o.createGain(),w=o.createGain();
   f.type='lowpass';f.frequency.value=cut;f.Q.value=.25;
   p.pan.value=bound(pan,-.95,.95);g.gain.value=volume;w.gain.value=send;
   input.connect(f);f.connect(p);p.connect(g);g.connect(sum);g.connect(w);w.connect(room);
   return g.gain;
  }
  for(const part of parts){
   const {i,rate,anchor,volume,boost,balance}=part;
   let b=part.buffer;
   if(part.reverse){
    const reversed=o.createBuffer(1,b.length,b.sampleRate),src=b.getChannelData(0),dst=reversed.getChannelData(0);
    for(let j=0;j<src.length;j++)dst[j]=src[src.length-1-j];b=reversed;
   }
   const a=b.getChannelData(0),sr=b.sampleRate;
   const base=norm*.24*Math.pow(volume/80,.75)*Math.pow(10,bound(boost,-18,18)/20)
     *bound(.085/Math.max(.004,part.rms||.085),.3,2.3);
   const pan=bound(([-.24,-.62,.60,0,.27,-.22][i%6])+balance/180,-.9,.9);
   const direct=o.createBufferSource();direct.buffer=b;direct.loop=true;direct.playbackRate.value=rate;
   const g=connect(direct,0,pan,i===3?1900:9000,.26);
   g.setValueAtTime(0,0);g.linearRampToValueAtTime(base*role(i,0),Math.min(bar,2));
   for(let j=1;j<scenes.length;j++){
    const t=j*8*bar;
    g.setValueAtTime(base*role(i,j-1),t-.55*bar);
    g.linearRampToValueAtTime(base*role(i,j),t+.85*bar);
   }
   g.setValueAtTime(base*role(i,5),end-2*bar);g.linearRampToValueAtTime(0,end);
   direct.start(0,mod(-anchor*rate,b.duration));direct.stop(end);
   // Select a ringing fragment near the current harmony, not an unrelated chord.
   function grain(at,pitch,reverse,level,side,duration,cut){
    if(level<.002||at>=end-.35)return;
    const count=Math.max(8,Math.min(a.length,Math.round(duration*sr*rate*pitch)));
    const start=mod(Math.floor((at-anchor)*rate*sr),a.length);
    let best=start,energy=-1;
    const search=Math.min(Math.floor(bar*rate*sr*.28),Math.floor(a.length/2));
    for(let k=0;k<5;k++){
     const pos=mod(start+Math.floor(search*k/4),a.length);let e=0;
     for(let j=0;j<count;j+=Math.max(1,Math.floor(count/180))){const v=a[(pos+j)%a.length];e+=v*v}
     if(e>energy){energy=e;best=pos}
    }
    if(energy<1e-7)return;
    const clip=o.createBuffer(1,count,sr),pcm=clip.getChannelData(0);
    for(let j=0;j<count;j++)pcm[j]=a[(best+(reverse?count-1-j:j))%a.length];
    const s=o.createBufferSource();s.buffer=clip;s.playbackRate.value=rate*pitch;
    const len=Math.min(count/(sr*rate*pitch),end-at),env=connect(s,0,side,cut,.72);
    if(len<.05)return;
    env.setValueAtTime(0,at);env.linearRampToValueAtTime(level,at+len*.38);
    env.linearRampToValueAtTime(level*.72,at+len*.65);env.linearRampToValueAtTime(0,at+len);
    s.start(at);s.stop(at+len);
   }
   for(let k=0;k<BAR_COUNT;k++){
    const j=Math.floor(k/8),sc=scenes[j],at=k*bar;
    if(j===0&&k<2)continue;
    if(j===3&&(i!==4&&i!==5||k%3!==1))continue;
    const focus=i===4||i===5?1.12:.68,atten=j===5?Math.max(.05,1-(k-40)/8):1;
    if((k+i)%2===0&&sc[2]>.1){
     grain(at+bar*.12,1,true,base*sc[2]*focus*atten,pan*.6,.95+1.2*rng(),4100);
     if(j===4)grain(at+bar*.62,2,false,base*.45*atten,-pan,.8,6500);
    }
    if(sc[3]>.1&&(k+i)%3===0)
     grain(at+bar*.27,.5,true,base*sc[3]*focus*atten,-pan*.6,1.4+1.2*rng(),1800);
    if(sc[4]>.08&&(i===4||i===5||i%3===k%3)){
     for(let m=0;m<(j===2?3:2);m++)
      grain(at+bar*(.10+.24*m+.08*rng()),rng()<.45?2:1,rng()<.55,
       base*sc[4]*.55*atten,rng()*1.65-.825,.18+.44*rng(),5800);
    }
   }
  }
  return wav(await o.startRendering());
 }
 let url=null,busy=false;
 const button=$('finishPiece');
 bind('finishPiece',async()=>{
  if(busy)return;
  if(fixed||take||pendingRecord||recordingMix?.state==='recording')throw Error('Finish the current recording first.');
  const parts=snapshot(),bar=secBar();
  if(!parts.length)throw Error('Record or open a project with at least one audible guitar layer first.');
  if(playing)halt();
  busy=true;button.disabled=true;
  panel('The Last Light','<p>Composing '+parts.length+' guitar layers into six movements. No drums, bass guide, synthetic instruments or pedal commands.</p><p>First light → Undertow → Distant signals → Still water → Open sky → Last light.</p><p id="finaleStatus" role="status">Rendering your piece locally…</p><p>Your original project remains intact.</p>');
  const status=$('finaleStatus');
  try{
   const blob=await arrange(parts,bar);
   if(url)URL.revokeObjectURL(url);
   url=URL.createObjectURL(blob);
   if(status.isConnected){
    status.textContent='Finished · '+timeText(BAR_COUNT*bar+4)+' · Stereo WAV';
    const audio=document.createElement('audio');audio.controls=true;audio.src=url;
    audio.style.width='100%';audio.preload='auto';audio.volume=.65;
    const download=document.createElement('button');download.className='solid';download.textContent='Download finished WAV';
    download.onclick=()=>saveFile('The-Last-Light.wav',blob);
    status.after(audio,download);audio.play().catch(()=>{});
   }else saveFile('The-Last-Light.wav',blob);
  }catch(e){
   if(status.isConnected)status.textContent=e.message||String(e);
   else fail(e);
  }finally{busy=false;button.disabled=false}
 });
})();
