'use strict';
// A small monochrome landscape renderer. Each scene has its own terrain seed.
// Generate rock faces back to front, then reflect the horizon through wind ripples.
function landscape(canvas,id){
 const W=canvas.width=2100,H=canvas.height=610,ctx=canvas.getContext('2d'),img=ctx.createImageData(W,H);
 const rand=randomSeed(525+id*185),buf=new Float32Array(W*H);
 const a=Float32Array.from({length:65536},rand);
 const lerp=(a,b,t)=>a+(b-a)*t;
 function noise(x,y){
   const i=Math.floor(x),j=Math.floor(y),ix=(i+256*j)&65535;
   let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
   return lerp(lerp(a[ix],a[(ix+1)&65535],u),lerp(a[(ix+256)&65535],a[(ix+257)&65535],u),v);
 }
 function fract(x,y,levels=6){
   let n=0,g=.53;
   for(let i=0;i<levels;i++){n+=noise(x,y)*g;g*=.51;x=x*2.07+18;y=y*2.03+31}
   return n;
 }
 const mx=[1370,1520,1240,1560,1330][id],my=[170,145,215,188,168][id],radius=[76,52,96,108,45][id],water=442;
 for(let y=0;y<water;y++)for(let x=0;x<W;x++){
   const r=Math.hypot(x-mx,y-my),haze=Math.exp(-r/240);
   let value=7+68*(y/water)**2+85*haze+14*(fract(x/355,y/95,4)-.5);
   if(r<radius+1){
     const surface=fract(x*.08,y*.08,5)*32+noise(x/31,y/31)*12;
     value=lerp(value,id===3&&r<radius-4?25:262-surface,clamp(radius+1-r));
   }
   buf[y*W+x]=value;
 }
 for(let i=0;i<1450;i++){
   const x=Math.floor(rand()*W),y=Math.floor(rand()*310),b=rand()**4*178;
   buf[y*W+x]+=b;buf[y*W+x+1]+=b*.34;buf[(y+1)*W+x]+=b*.25;
 }
 for(let k=0;k<6;k++){
   const ridge=new Float32Array(W),off=rand()*80;
   for(let x=0;x<W;x++){
     const dist=Math.abs(x-mx)/800;
     const lift= k<3? (160-k*18)+(dist-.3)*160: (k===3?72:20)+Math.min(1.4,dist)*(k===5?200:165)-k*11;
     const n=fract(x/205,off,8);
     ridge[x]=water-Math.max(0,lift+(n-.52)*(k<4?330:195)+(id===4?-38:0));
   }
   for(let x=0;x<W;x++){
     const h=ridge[x],slope=x<4?0:(h-ridge[x-4])/4;
     const side=x<mx?1:-1;
     for(let y=Math.ceil(h);y<water;y++){
       const dy=y-h,fog=(1-Math.exp(-dy/108)),q=x+dy*(.35*side+.32*noise(x*.009,off));
       const rock=fract(q*.041+off,y*.013,5);
       const dx=clamp((slope*side+.85)*.48),light=clamp(.25+dx*.32+(rock-.5)*1.63);
       const snow=clamp((light-.46)*5+(300-y)/145);
       let v=[83,60,36,22,13,7][k]+fog*[62,69,70,57,34,7][k];
       v+=(light*.42+snow*.58)*[46,94,134,77,29,10][k]*Math.exp(-dy/90);
       buf[y*W+x]=v;
     }
   }
 }
 for(let y=water;y<H;y++)for(let x=0;x<W;x++){
   const dy=y-water, row=rand(),rip=noise(x/(14+dy*.42),y*2.42);
   const sy=clamp(Math.floor(water-1-dy*1.95+(rip-.5)*dy*.6),0,water-1);
   const sx=clamp(Math.floor(x+(rip-.5)*(16+dy)),0,W-1);
   const path=Math.exp(-Math.abs(x-mx)/(26+dy*.37));
   buf[y*W+x]=buf[sy*W+sx]*(.65+row*.32)+path*(rip**3*250+15)+rip*12;
 }
 for(let i=0;i<buf.length;i++){
   const x=i%W,y=Math.floor(i/W),v=buf[i]+(rand()-.5)*10;
   const b=lerp(10,v,clamp((x-85)/1010))*(1-.44*clamp((y-470)/140));
   img.data.set([b,b*1.006,b*1.016,255],4*i);
 }
 ctx.putImageData(img,0,0);
}
