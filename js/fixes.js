// Fixes for listed limitations: audio in fast export, live transitions, soft green screen, large videos, storage, captions
(()=>{
const say=t=>$('msg').textContent=t,btn=(id,t)=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" id="${id}">${t}</button>`;

// ---- Fast export: keep pitch at any speed, and apply the noise gate ----
// Time-stretch by overlapping short windows, picking the offset that lines up best with the previous one
function stretch(data,rate,length=Math.ceil(data.length/rate),position=n=>n*512*rate){
  const N=2048,H=512,S=256,out=new Float32Array(length),weight=new Float32Array(out.length);
  const win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));let prev=0;
  for(let o=0,n=0;o<out.length;o+=H,n++){
    const target=Math.round(position(n));let best=target;
    if(n){const want=prev+H;let top=-Infinity;
      for(let c_=Math.max(0,target-S);c_<=target+S;c_+=4){let score=0;for(let i=0;i<N-H;i+=8)score+=(data[c_+i]||0)*(data[want+i]||0);if(score>top){top=score;best=c_;}}}
    for(let i=0;i<N&&o+i<out.length;i++){out[o+i]+=(data[best+i]||0)*win[i];weight[o+i]+=win[i];}
    prev=best;
  }
  for(let i=0;i<out.length;i++)if(weight[i]>.001)out[i]/=weight[i];
  return out;
}
function gate(data,rate,threshold){
  const step=Math.round(rate*.01);let gain=1;
  for(let at_=0;at_<data.length;at_+=step){const end=Math.min(data.length,at_+step);let e=0;for(let i=at_;i<end;i++)e+=data[i]*data[i];
    const want=Math.sqrt(e/(end-at_))<threshold?.1:1;for(let i=at_;i<end;i++){gain+=(want-gain)*.005;data[i]*=gain;}}
}
window.stretchAudio=(data,length,position)=>stretch(data,1,length,position);
window.shapeAudio=(ctx,buffer,offset,duration,speed)=>{
  const sr=buffer.sampleRate,from=Math.floor(offset*sr),to=Math.min(buffer.length,Math.ceil((offset+duration)*sr)),channels=[];
  for(let ch=0;ch<buffer.numberOfChannels;ch++){let d=buffer.getChannelData(ch).slice(from,to);if(Math.abs(speed-1)>.01)d=stretch(d,speed);
    if($('nr').checked&&!$('ai').checked)gate(d,sr,+$('gate').value);channels.push(d);}
  const out=ctx.createBuffer(channels.length,Math.max(1,channels[0].length),sr);channels.forEach((d,ch)=>out.copyToChannel(d,ch));return out;
};

// ---- Transitions: the outgoing clip keeps moving ----
const ghosts=new Map();
function ghost(){
  const k=clips[cur],p=clips[cur-1];if(!k?.tr||!p)return null;
  const length=Math.min(k.trd||.8,len(k)),into=(el().currentTime-k.in)/k.speed;if(into<0||into>=length)return null;
  let v=ghosts.get(p.m);if(!v){v=document.createElement('video');v.muted=true;v.preload='auto';v.src=media[p.m].el.src;ghosts.set(p.m,v);}
  // continue past the cut if there is footage, otherwise replay the tail of the clip
  const max=media[p.m].el.duration,start=p.out+length*p.speed<=max?p.out:Math.max(p.in,p.out-length*p.speed);
  return {v,p,time:Math.min(max-.05,start+into*p.speed)};
}
window.liveOld=old=>{
  const g_=ghost();if(!g_){ghosts.forEach(v=>v.pause());return;}
  const {v,p,time}=g_;v.playbackRate=p.speed;
  if(playing===true){if(v.paused)v.play().catch(()=>{});}else v.pause();
  if(!v.seeking&&Math.abs(v.currentTime-time)>(playing===true?.25:.02))v.currentTime=time;
  if(v.readyState<2||v.seeking)return;
  const x=old.getContext('2d'),cr=p.crop||[0,0,0,0],w=v.videoWidth*(1-cr[0]-cr[2]),h=v.videoHeight*(1-cr[1]-cr[3]),s=Math[p.fill?'max':'min'](old.width/w,old.height/h);
  x.save();x.fillStyle='#000';x.fillRect(0,0,old.width,old.height);x.filter=`brightness(${p.bright}%) contrast(${p.contrast}%) saturate(${p.sat}%)`;
  x.drawImage(v,cr[0]*v.videoWidth,cr[1]*v.videoHeight,w,h,(old.width-w*s)/2,(old.height-h*s)/2,w*s,h*s);x.restore();
};
const baseCutouts=window.prepareCutouts;
window.prepareCutouts=async t=>{
  const g_=ghost();
  if(g_){const {v,time}=g_;if(v.readyState<2)await new Promise(r=>v.addEventListener('loadeddata',r,{once:true}));
    if(Math.abs(v.currentTime-time)>.001)await new Promise(r=>{v.addEventListener('seeked',r,{once:true});v.currentTime=time;});}
  return baseCutouts(t);
};

// ---- Green screen: soft edges ----
$('o_tol').closest('label').after(mk('<label>Edge softness<input type="range" class="form-range" id="o_soft" min="0" max="100" value="0"></label>'));
$('o_soft').onchange=e=>edit(()=>layers[ls].soft=+e.target.value,true);

// ---- Large videos: edit with a small proxy, export from the original ----
const proxied=new WeakSet();
window.makeProxy=async m=>{
  const M=Mediabunny,input=new M.Input({source:new M.BlobSource(m.file),formats:M.ALL_FORMATS}),track=await input.getPrimaryVideoTrack();
  if(!track||Math.max(track.displayWidth,track.displayHeight)<=1920||!window.VideoEncoder)return false;
  const wide=track.displayWidth>=track.displayHeight,size=wide?{width:960}:{height:960};
  const mp4=await M.getFirstEncodableVideoCodec(['avc'],{width:960,height:540});
  const output=new M.Output({format:mp4?new M.Mp4OutputFormat():new M.WebMOutputFormat(),target:new M.BufferTarget()});
  const job=await M.Conversion.init({input,output,video:{...size,codec:mp4?'avc':'vp8',bitrate:M.QUALITY_MEDIUM}});
  job.onProgress=p=>say(`Preparing a smooth preview of ${m.name}… ${Math.round(p*100)}%`);await job.execute();
  const url=URL.createObjectURL(new Blob([output.target.buffer]));
  await new Promise((ok,no)=>{m.el.onloadeddata=ok;m.el.onerror=no;m.el.src=url;});
  say('Smooth preview ready. Fast export still uses the original quality.');return true;
};
let making=false;
async function proxies(){
  if(making)return;making=true;
  for(const m of media){if(proxied.has(m)||!m.file)continue;proxied.add(m);try{if(await makeProxy(m))seek(now());}catch(e){console.warn(e);}}
  making=false;
}

// ---- Storage: ask the browser not to clear the saved project, and offer a backup ----
$('plist').closest('details').append(mk('<small id="store_info" class="d-block text-secondary">Download a project file to keep a backup.</small>'));
let asked=false;
async function persist(){if(asked||!navigator.storage?.persist)return;asked=true;
  const ok=await navigator.storage.persist();$('store_info').textContent=(ok?'This browser will keep your saved work.':'The browser may clear saved work if storage runs low.')+' Download a project file to keep a backup.';}

// ---- Captions in other languages ----
$('cc').before(mk('<label>Spoken language<select class="form-select form-select-sm" id="cc_lang">'+[['english','English'],['malayalam','Malayalam'],['hindi','Hindi'],['tamil','Tamil'],['arabic','Arabic'],['spanish','Spanish'],['french','French'],['german','German']].map(([v,t])=>`<option value="${v}">${t}</option>`).join('')+'</select></label>'));
$('cc').closest('details').querySelector('summary').textContent='Auto-captions';

// ---- Keep the standard export going when the tab is hidden ----
const ticker=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'],{type:'text/javascript'})));
ticker.onmessage=()=>{if(rec&&document.hidden&&!busyFast)compose();};

const before_=render;render=function(){before_();$('o_soft').value=layers[ls]?.soft||0;if(clips.length){persist();proxies();}window.relabel?.();};
render();
})();
