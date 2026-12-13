'use strict';
// Read only named data members. No archive content ever runs or gets written to disk.
const Presets=(()=>{
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  function xor(bytes){return Uint8Array.from(bytes,(v,i)=>v^[74,76,68][i%3])}
  function encode(p){return xor(encoder.encode(JSON.stringify(p)))}
  function decode(bytes){const p=JSON.parse(decoder.decode(xor(bytes)));if(!p.audioGraph?.guitarNodes||!p.info)throw Error('Unrecognized Fender preset');return p}
  async function open(file){
    if(file.size>5000000)throw Error('Select the original builder ZIP under 5 MB.');
    const bytes=new Uint8Array(await file.arrayBuffer()), v=new DataView(bytes.buffer);
    const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
    let i=bytes.length-22;
    while(i>=0&&u32(i)!==0x06054b50)i--;
    if(i<0)throw Error('ZIP directory missing.');
    const entries=new Map(),count=u16(i+10);i=u32(i+16);
    for(let j=0;j<count;j++){
      if(u32(i)!==0x02014b50)throw Error('Bad ZIP entry');
      const name=decoder.decode(bytes.subarray(i+46,i+46+u16(i+28)));
      entries.set(name,{method:u16(i+10),size:u32(i+24),len:u32(i+20),offset:u32(i+42),crc:u32(i+16)});
      i+=46+u16(i+28)+u16(i+30)+u16(i+32);
    }
    const tmp=entries.has('tone-master-pro-presets/assets/template.preset');
    async function get(path){
      const entry=entries.get((tmp?'tone-master-pro-presets/':'thr30ii-presets/')+path);
      if(!entry||entry.size>10000000||![0,8].includes(entry.method))throw Error('Original builder ZIP required. Missing or invalid '+path);
      const {offset:o,len,size,method,crc}=entry;
      const pos=o+30+u16(o+26)+u16(o+28);
      let data=bytes.slice(pos,pos+len);
      if(method===8){
        const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        data=new Uint8Array(size);let p=0;
        for await(const chunk of stream){data.set(chunk,p);p+=chunk.length}
        if(p!==size)throw Error('Truncated archive');
      }
      let sum=-1;
      for(let b of data){sum^=b;for(let j=0;j<8;j++)sum=(sum>>>1)^((sum&1)?0xedb88320:0)}
      if((~sum>>>0)!==crc)throw Error('ZIP checksum mismatch');
      return path.endsWith('.preset')?decode(data):JSON.parse(decoder.decode(data));
    }
    const cat=await get('data/catalog.json');
    if(!tmp)return {kind:'yamaha',cat,template:await get('assets/template.thrl6p')};
    return {kind:'fender',cat,template:await get('assets/template.preset'),cost:await get('data/dsp_cost.json'),extras:(await get('data/unit_defaults.json')).defaults};
  }
  function yamaha(pack,id,w){
    const p=structuredClone(pack.template),t=p.data.tone;
    if(p.version!==5||p.schema!=='L6Preset')throw Error('Unsupported version');
    const [drive,depth,space,delay]=w.tone,amp=pack.cat.amps[[0,1,8,4,0][id]];
    p.data.meta.name='AT '+w.name;
    const val=n=>(n+.5)/100;
    Object.assign(t.THRGroupAmp,{'@asset':amp[2],Drive:val(drive),Master:val(id===3?35:56),Bass:.465,Mid:.545,Treble:.525});
    t.THRGroupCab.SpkSimType=pack.cat.cabs.findIndex(c=>c[0]===amp[4]);
    if(t.THRGroupCab.SpkSimType<0)throw Error('Cabinet missing');
    Object.assign(t.THRGroupFX2Effect,{'@enabled':id!==3,Speed:id===1?.345:.155,Depth:val(depth),'@wetDry':.425});
    Object.assign(t.THRGroupFX3EffectEcho,{Time:Math.min(.9,30/w.bpm),'@wetDry':val(delay),Feedback:id===1?.445:.285});
    Object.assign(t.THRGroupFX4EffectReverb,{'@enabled':true,Decay:val(space+23),'@wetDry':val(space),Tone:.545});
    t.THRGroupGate['@enabled']=id===3;
    return p;
  }
  const lanes=['exp1','exp2','midiExp1','midiExp2'];
  function fender(pack,id,w){
    const p=structuredClone(pack.template),[drive,depth,space,delay]=w.tone;
    const amp=id===3?'ACD_HypersonicAmp6L6RedCabIR':'ACD_DeluxeReverb65NoFxCabIR';
    const fx=[
      ['ACD_BluesBreaker',{gain:drive/100,tone:.5,volume:.46}],
      [amp,{gain:id===3?.39:id===2?.44:.28}],
      ['ACD_Chorus_CE5Mono',{mix:id===3?.07:.23,rate:.43,depth:depth/100,highpassfilter:.35,lowpassfilter:.62,noteDivision:'off',tapTimeBPM:w.bpm}],
      ['ACD_SpaceEcho',{mix:delay/100,tapTimeBPM:w.bpm,delaytime:60/w.bpm,sustain:id===1?.42:.29}],
      ['ACD_TMLargeHall',{mix:space/100,decay:space/100+.24,damping:.56,predelay:24,highshelfgaindb:-2,lowshelfgaindb:-1,hallsize:78,diffusion:.79,earlydispersion:true,modulationdepth:21}]
    ];
    let load=0;
    const nodes=fx.map(([key,values])=>{
      const spec=pack.cat[key],a={bypassType:'Post',...(spec.defaults||pack.extras[key]),...values,bypass:false};
      load+=pack.cost.modules[key];
      for(const [k,d] of Object.entries(spec.dsp)){
        if(['muteInput','muteOutput','clipState'].includes(k))continue;
        const v=a[k==='tapTime'?'tapTimeBPM':k];
        if(v==null||k!=='tapTime'&&typeof v==='number'&&(v<d.min||v>d.max)||d.controlType==='list'&&!d.listItems.includes(v))throw Error('Unsupported setting '+key+' / '+k);
      }
      return {FenderId:key,nodeId:key,nodeType:'dspUnit',dspUnitParameters:a};
    });
    if(!(load<=pack.cost.budget))throw Error('DSP budget unavailable or exceeded');
    for(const k in p.audioGraph.guitarNodes)p.audioGraph.guitarNodes[k]=k==='G1'?nodes:[];
    p.audioGraph.template='gtrSeries';p.ftsw=p.ftsw.map(()=>[]);p.scenes=[];p.bpm=w.bpm;
    p.info.displayName='AT '+w.name;p.info.preset_id=crypto.randomUUID();
    function assign(n,paramId,heel,toe){
      return {expAutoOff:true,expAutoOn:0,func:'param',groupId:'G1',heel,liveMode:false,nodeId:nodes[n].nodeId,paramId,taper:'t50',toe,valueType:'float'};
    }
    p.exp.exp1=[assign(0,'gain',.08,.62)];
    p.exp.exp2=[assign(2,'depth',.08,.78)];
    p.exp.midiExp1=[assign(4,'mix',.06,.57),assign(4,'decay',.35,.70)];
    p.exp.midiExp2=[assign(3,'mix',.04,.49)];
    return {p,load};
  }
  // Modify only the verified Large Hall EXP 3 case in an exported preset.
  // Copy the manufacturer's assignment format and keep every switch and block.
  function hallCopy(original,wide=true){
    const p=structuredClone(original),list=p.exp?.midiExp1;
    if(!Array.isArray(list))throw Error('This preset has no MIDI EXP 3 assignments.');
    const mix=list.filter(a=>a?.paramId==='mix'&&a.func==='param'&&a.valueType==='float'&&
      a.groupId==='G1'&&a.nodeId==='ACD_TMLargeHall');
    const group=p.audioGraph?.guitarNodes?.G1;
    const hall=Array.isArray(group)&&group.find(n=>n?.nodeId==='ACD_TMLargeHall');
    if(mix.length!==1||!hall||hall.FenderId&&hall.FenderId!=='ACD_TMLargeHall')
      throw Error('Choose a compatible export with Large Hall mix assigned to EXP 3, such as your FX Pedal Board 2.');
    if(list.length>=5)throw Error('EXP 3 is full. Choose a preset with fewer assignments.');
    for(const lane of Object.values(p.exp)){
      if(Array.isArray(lane)&&lane.some(a=>a?.groupId==='G1'&&a.nodeId===hall.nodeId&&a.paramId==='decay'))
        throw Error('Hall decay is already assigned. Choose the original preset to avoid conflicts.');
    }
    list.push({...mix[0],paramId:'decay',heel:.35,toe:wide?.70:.55,taper:'t50'});
    p.info.displayName=wide?'AT Hall Bloom':'AT Soft Bloom';
    p.info.preset_id=crypto.randomUUID();
    return p;
  }
  function slot(n){
    if(!Number.isInteger(n)||n<1||n>504)throw Error('Choose a slot from 1 to 504');
    return [[176,0,Math.floor((n-1)/128)],[192,(n-1)%128]];
  }
  return {open,decode,encode,yamaha,fender,hallCopy,lanes,slot};
})();
if(typeof module!=='undefined')module.exports=Presets;
