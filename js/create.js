// Freeze frame, reverse and speed ramps (rendered as new media), shapes, stickers, animated GIFs, logo preset
(()=>{
const btn=(id,t)=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" id="${id}">${t}</button>`;
const say=t=>$('msg').textContent=t;

// ---- Render part of a clip into a new video file; map(t) gives the source time for output time t ----
async function bake(k,dur,map,{reverse=false,sound=true,name}){
  const M=Mediabunny,file=media[k.m].file,v=media[k.m].el,FPS=30,sc=Math.min(1,1920/Math.max(v.videoWidth,v.videoHeight));
  const size={width:Math.round(v.videoWidth*sc/2)*2,height:Math.round(v.videoHeight*sc/2)*2};
  const track=await new M.Input({source:new M.BlobSource(file),formats:M.ALL_FORMATS}).getPrimaryVideoTrack(),first=await track.getFirstTimestamp();
  const mp4=await M.getFirstEncodableVideoCodec(['avc'],size),codec=mp4||await M.getFirstEncodableVideoCodec(['vp9','vp8'],size);
  const out_=new M.Output({format:mp4?new M.Mp4OutputFormat():new M.WebMOutputFormat(),target:new M.BufferTarget()});
  const canvas=document.createElement('canvas');Object.assign(canvas,size);const x=canvas.getContext('2d');
  const vs=new M.CanvasSource(canvas,{codec,bitrate:M.QUALITY_HIGH});out_.addVideoTrack(vs,{frameRate:FPS});
  let samples=null,as=null;
  if(sound){try{const ctx=new AudioContext({sampleRate:48000}),a=await ctx.decodeAudioData(await file.arrayBuffer());ctx.close();
    samples=new AudioBuffer({length:Math.ceil(dur*48000),numberOfChannels:a.numberOfChannels,sampleRate:48000});
    for(let ch=0;ch<a.numberOfChannels;ch++){const from=a.getChannelData(ch),to=samples.getChannelData(ch);const source=reverse?from.slice().reverse():from,place=t=>reverse?from.length-1-map(t)*48000:map(t)*48000;
      to.set(stretchAudio(source,to.length,n=>Math.max(0,place(n*512/48000))));}
    as=new M.AudioBufferSource({codec:await M.getFirstEncodableAudioCodec(mp4?['aac','opus']:['opus']),bitrate:M.QUALITY_HIGH});out_.addAudioTrack(as);}catch{samples=null;}}
  await out_.start();if(samples)await as.add(samples);
  const total_=Math.max(1,Math.round(dur*FPS)),sink=new M.CanvasSink(track,{...size,fit:'fill'}),chunk=reverse?15:total_;
  for(let n=0;n<total_;n+=chunk){
    const count=Math.min(chunk,total_-n),times=[...Array(count)].map((_,i)=>Math.max(first,map((n+i)/FPS)));
    if(reverse)times.reverse();
    const frames=[];let i=0;
    for await(const w of sink.canvasesAtTimestamps(times)){
      if(!reverse){if(w)x.drawImage(w.canvas,0,0);await vs.add((n+i)/FPS,1/FPS);if(++i%15===0)say(`Rendering ${Math.round((n+i)/total_*100)}%`);}
      else frames.push(w?await createImageBitmap(w.canvas):null);
    }
    for(const f of frames.reverse()){if(f){x.drawImage(f,0,0);f.close();}await vs.add((n+i)/FPS,1/FPS);i++;}
  }
  await out_.finalize();
  const result=new File([out_.target.buffer],name,{type:mp4?'video/mp4':'video/webm'}),el_=document.createElement('video');
  el_.playsInline=true;el_.preload='auto';el_.src=URL.createObjectURL(result);await new Promise((ok,no)=>{el_.onloadeddata=ok;el_.onerror=no;});
  const m={el:el_,name,file:result};if(ac)m.gain=node(el_,bus);media.push(m);return {m:media.length-1,in:0,out:el_.duration,speed:1};
}
async function job(fn){
  if(!window.VideoEncoder){say('This needs a browser with WebCodecs, such as Chrome or Edge.');return;}
  stop();$('ui').disabled=true;say('Rendering…');
  try{await fn();}catch(e){console.warn(e);say('Could not render this clip.');}
  $('ui').disabled=false;render();
}
$('props').prepend(mk(`<div>${btn('freeze','❄ Freeze frame (2 s)')}${btn('reverse','⏪ Reverse clip')}<label>Speed ramp<select class="form-select form-select-sm" id="ramp"><option value="">Choose a ramp</option><option value="up">Slow to fast</option><option value="down">Fast to slow</option><option value="hero">Slow motion in the middle</option></select></label></div>`));
$('freeze').onclick=()=>job(async()=>{
  const i=cur,k=clips[i];if(!k)return;const at_=Math.min(el().currentTime,k.out-.05);
  const still=await bake(k,2,()=>at_,{sound:false,name:'Freeze frame'});
  const parts=[{...k,out:at_},{...k,...still,tr:''},{...k,in:at_,tr:''}].filter(p=>p.out-p.in>.05);
  edit(()=>{clips.splice(i,1,...parts);sel=i+parts.findIndex(p=>p.m===still.m);});say('Freeze frame added.');
});
$('reverse').onclick=()=>job(async()=>{
  const i=sel,k=clips[i];if(!k)return;const dur=len(k);
  const made=await bake(k,dur,t=>Math.max(k.in,k.out-(t+1/30)*k.speed),{reverse:true,name:'Reversed '+media[k.m].name});
  edit(()=>clips[i]={...k,...made});say('Clip reversed.');
});
// Speed over the clip, as a multiple of its current speed, at position p from 0 to 1
const CURVES={up:p=>.5+1.5*p,down:p=>2-1.5*p,hero:p=>1.6-1.25*Math.sin(Math.PI*p)**2};
$('ramp').onchange=e=>{const curve=CURVES[e.target.value];e.target.value='';if(!curve)return;job(async()=>{
  const i=sel,k=clips[i];if(!k)return;
  // Walk through the source in small steps to build the output-time to source-time table
  const table=[],dt=1/240;for(let s=k.in;s<k.out;s+=curve((s-k.in)/(k.out-k.in))*k.speed*dt)table.push(s);
  const map=t=>table[Math.min(table.length-1,Math.floor(t/dt))];
  const made=await bake(k,table.length*dt,map,{name:'Ramped '+media[k.m].name});
  edit(()=>clips[i]={...k,...made});say('Speed ramp applied.');
});};

// ---- Shapes and stickers become image overlays ----
const addOverlay=file=>$('over').onchange({target:{files:[file],value:''}});
const SHAPES={rect:'▭',circle:'●',star:'★',arrow:'➜',line:'▬',bubble:'💬'};
function make(kind){
  const t=document.createElement('canvas');t.width=t.height=400;const x=t.getContext('2d');x.fillStyle=$('shcol').value;x.beginPath();
  const poly=p=>p.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));
  if(kind==='rect')x.rect(20,80,360,240);else if(kind==='circle')x.arc(200,200,180,0,7);else if(kind==='line')x.rect(10,180,380,40);
  else if(kind==='star')poly([...Array(10)].map((_,i)=>{const r=i%2?80:190,a=i*Math.PI/5-Math.PI/2;return [200+r*Math.cos(a),200+r*Math.sin(a)];}));
  else if(kind==='arrow')poly([[20,150],[220,150],[220,60],[390,200],[220,340],[220,250],[20,250]]);
  else if(kind==='bubble'){x.roundRect(20,40,360,250,50);poly([[110,280],[80,380],[200,280]]);}
  else{x.font='300px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(kind,200,220);}
  x.fill();t.toBlob(b=>addOverlay(new File([b],'Shape '+(SHAPES[kind]||kind)+'.png',{type:'image/png'})));
}
const media_=$('over').closest('label');
media_.after(mk(`<div data-tool="media" class="show"><b>Shapes and stickers</b> <input type="color" id="shcol" value="#ffd23f" aria-label="Shape colour"><div id="shapes">${Object.entries(SHAPES).map(([k,t])=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" data-k="${k}">${t}</button>`).join('')}${['😀','😂','😍','🔥','👍','🎉','❤️','⭐'].map(e=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" data-k="${e}">${e}</button>`).join('')}</div></div>`));
$('shapes').onclick=e=>{const k=e.target.dataset.k;if(k)make(k);};

// ---- Animated GIFs (frames decoded with ImageDecoder) ----
const gifs=new WeakMap();
function gif(m){
  if(!gifs.has(m)){const g_={frames:[],length:0};gifs.set(m,g_);g_.ready=(async()=>{
    const d=new ImageDecoder({data:await m.file.arrayBuffer(),type:'image/gif'});await d.tracks.ready;await d.completed;
    for(let i=0;i<Math.min(300,d.tracks.selectedTrack.frameCount);i++){const {image}=await d.decode({frameIndex:i});g_.length+=(image.duration||1e5)/1e6;g_.frames.push({end:g_.length,bmp:await createImageBitmap(image)});image.close();}
  })().catch(e=>console.warn(e));}
  return gifs.get(m);
}
const isGif=l=>window.ImageDecoder&&lm[l.s].file?.type==='image/gif';
const basePrepared=window.prepared;
window.prepared=(l,v)=>{
  if(isGif(l)&&!l.strokes?.length&&!l.auto&&!l.bg){const g_=gif(lm[l.s]);if(g_.frames.length){const t=Math.max(0,now()-l.start)%g_.length;return (g_.frames.find(f=>t<f.end)||g_.frames[0]).bmp;}}
  return basePrepared(l,v);
};
const baseCutouts=window.prepareCutouts;
window.prepareCutouts=async t=>{for(const l of layers)if(isGif(l))await gif(lm[l.s]).ready;return baseCutouts(t);};

// ---- Logo preset, remembered in this browser ----
$('over').closest('label').before(mk(`<div data-tool="media" class="show">${btn('logo_add','Add my logo')}</div>`));
$('lprops').append(mk(btn('logo_save','Save as my logo')));
$('logo_save').onclick=async()=>{const l=layers[ls],m=l&&lm[l.s];if(!m?.img){say('Select an image overlay first.');return;}
  await tx('readwrite',s=>s.put({file:m.file,place:{x:l.x,y:l.y,scale:l.scale,op:l.op}},'logo'));say('Logo saved. Use “Add my logo” in any project.');};
$('logo_add').onclick=async()=>{
  const p=await tx('readonly',s=>s.get('logo'));if(!p){say('No logo saved yet. Select an image overlay and press “Save as my logo”.');return;}
  const n=layers.length;await addOverlay(p.file);
  const wait=setInterval(()=>{if(layers.length>n){clearInterval(wait);edit(()=>Object.assign(layers[ls],p.place,{start:0,dur:Math.max(1,total())}),true);}},50);
};
const before_=render;render=function(){before_();layers.forEach(l=>{if(isGif(l))gif(lm[l.s]);});};
render();
})();
