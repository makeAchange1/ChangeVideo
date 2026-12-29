// RNNoise (AI noise removal) and WebCodecs fast export
$('nr').parentNode.after(mk('<label><input type="checkbox" id="ai"> AI noise removal (RNNoise)</label>'));
const RN=new URL('vendor/rnnoise/',location.href).href;
let rnLib,rnLive;
async function rnnoise(ctx){
  if(!rnLib){const lib=await import(RN+'index.js');rnLib={lib,wasm:await lib.loadRnnoise({url:RN+'rnnoise.wasm',simdUrl:RN+'rnnoise_simd.wasm'})};}
  await ctx.audioWorklet.addModule(RN+'workletProcessor.js');
  return new rnLib.lib.RnnoiseWorkletNode(ctx,{maxChannels:2,wasmBinary:rnLib.wasm});
}
async function live(){
  try{
    audio();await ac.resume();
    if($('ai').checked&&!rnLive)rnLive=await rnnoise(ac);
    bus.disconnect();rnLive?.disconnect();
    if($('ai').checked){bus.connect(rnLive);rnLive.connect(hp);}else bus.connect(hp);
  }catch(e){$('ai').checked=false;bus?.connect(hp);$('msg').textContent='AI noise removal could not load. It needs the published HTTPS site or a local server.';}
}
$('ai').onchange=live;

// Mix all sound offline, much quicker than playing it
window.mixAudio=mix;async function mix(){
  const ctx=new OfflineAudioContext(2,Math.ceil(total()*48000),48000),cache=new Map();
  const buffer=f=>{if(!cache.has(f))cache.set(f,f.arrayBuffer().then(d=>ctx.decodeAudioData(d)).catch(()=>null));return cache.get(f);};
  const node=(type,set)=>{const n=type==='gain'?ctx.createGain():type==='comp'?ctx.createDynamicsCompressor():ctx.createBiquadFilter();if(type!=='gain'&&type!=='comp')n.type=type;set?.(n);return n;};
  const nr=$('nr').checked,input=node('gain');
  const chain=[input];if($('ai').checked)chain.push(await rnnoise(ctx));
  chain.push(node('highpass',n=>n.frequency.value=nr?100:10),node('lowpass',n=>n.frequency.value=nr?9000:22000));
  [['lowshelf',200,'bass'],['peaking',1000,'mid'],['highshelf',4000,'treble']].forEach(([t,hz,id])=>chain.push(node(t,n=>{n.frequency.value=hz;n.gain.value=+$(id).value;})));
  if($('comp').checked)chain.push(node('comp',n=>{n.threshold.value=-24;n.ratio.value=4;}));
  await fxChain(ctx,chain.reduce((a,b)=>(a.connect(b),b)),[ctx.destination]);
  const play=(buf,to,when,offset,dur,rate=1,vol=1,fade=0,length=0,pan=0,curve=null)=>{
    const s=ctx.createBufferSource(),v=ctx.createGain();s.buffer=buf;s.playbackRate.value=rate;v.gain.value=vol;
    const f=Math.min(fade,length/2);
    if(f){v.gain.setValueAtTime(0,when);v.gain.linearRampToValueAtTime(vol,when+f);v.gain.setValueAtTime(vol,when+length-f);v.gain.linearRampToValueAtTime(0,when+length);}
    const sp=ctx.createStereoPanner();sp.pan.value=pan;if(curve){v.gain.cancelScheduledValues(0);v.gain.setValueAtTime(curve[0][1],when);for(const [t,val] of curve)v.gain.linearRampToValueAtTime(val,Math.max(when,t));}s.connect(v).connect(sp).connect(to);s.start(when,offset,dur);
  };
  for(const [i,k] of clips.entries()){const b=await buffer(media[k.m].file);if(b&&!capBox.v1mute)play(shapeAudio(ctx,b,k.in,k.out-k.in,k.speed),input,before(i),0,len(k),1,k.vol*(capBox.v1vol??100)/100,k.fade,len(k),(capBox.v1pan||0)/100,k.keys?.map(q=>[before(i)+q.t,q.vol*(capBox.v1vol??100)/100]));}
  for(const l of layers){const m=lm[l.s];if(m.img||l.mute||l.start>=total())continue;const b=await buffer(m.file);if(b)play(shapeAudio(ctx,b,l.off||0,l.dur*(l.rate||1),l.rate||1),input,l.start,0,l.dur,1,l.vol??1,0,0,l.pan||0);}
  if(song){const b=await buffer(song);if(b){const s=ctx.createBufferSource(),v=ctx.createGain();s.buffer=b;s.loop=true;v.gain.value=+$('mvol').value;const sp=ctx.createStereoPanner();sp.pan.value=(capBox.mpan||0)/100;s.connect(v).connect(sp).connect(ctx.destination);s.start();
    if($('duck').checked)for(const k of [...clips.map((k,i)=>({f:media[k.m].file,at:before(i),in:k.in,d:len(k),r:k.speed,on:!capBox.v1mute&&k.vol>0})),...layers.filter(l=>!lm[l.s].img&&!l.mute).map(l=>({f:lm[l.s].file,at:l.start,in:l.off||0,d:l.dur,r:l.rate||1,on:true}))]){
      const a=k.on&&await buffer(k.f);if(!a)continue;const d=a.getChannelData(0),sr=a.sampleRate;
      for(let t=0;t<k.d;t+=.1){let e=0,n=0;for(let i=Math.floor((k.in+t*k.r)*sr),end=i+sr*.1*k.r;i<end&&i<d.length;i+=16){e+=d[i]*d[i];n++;}if(n&&Math.sqrt(e/n)>.02){v.gain.setValueAtTime(+$('mvol').value*.3,k.at+t);v.gain.setValueAtTime(+$('mvol').value,k.at+t+.11);}}}}}
  await new Promise(r=>setTimeout(r,300));
  return ctx.startRendering();
}
async function seekLayers(t){
  for(const l of layers){const m=lm[l.s],v=m.el,x=t-l.start;
    if(m.img||m.audio||x<0||x>=l.dur||x>=v.duration||Math.abs(v.currentTime-x)<.001)continue;
    await new Promise(r=>{v.addEventListener('seeked',r,{once:true});v.currentTime=x;});}
}

const go=mk('<button class="btn btn-sm btn-warning">⚡ Export</button>');$('exp').before(go);
let cancel=false,running=false,fallback=false;
window.fastExport=()=>go.onclick();go.onclick=async()=>{
  if(running){cancel=true;return;}
  if(!clips.length||rec)return;
  if(!window.VideoEncoder||!window.AudioEncoder){$('exp').click();return;}
  stop();fallback=false;running=true;cancel=false;$('ui').disabled=$('exp').disabled=busyFast=true;$('dl').hidden=true;go.textContent='Cancel';
  const M=Mediabunny;let output;
  try{
    const size_={width:c.width,height:c.height},fps=+$('fps').value;
    const want=$('codec').value,mp4=(!want||want==='avc')&&await M.getFirstEncodableVideoCodec(['avc'],size_);
    const video=mp4||await M.getFirstEncodableVideoCodec(want?[want]:['vp9','vp8'],size_);
    const sound=await M.getFirstEncodableAudioCodec(mp4?['aac','opus']:['opus']);
    if(!video||!sound)throw Error('No suitable encoder. Use Export video instead.');
    let file=null;
    if(window.showSaveFilePicker){const ext=mp4?'mp4':'webm';const h=await showSaveFilePicker({suggestedName:'edited.'+ext,types:[{accept:{['video/'+ext]:['.'+ext]}}]});file=await h.createWritable();}
    $('msg').textContent='Mixing audio…';const mixed=await mix();
    output=new M.Output({format:mp4?window.wantMov?new M.MovOutputFormat():new M.Mp4OutputFormat():new M.WebMOutputFormat(),target:file?new M.StreamTarget(file,{chunked:true}):new M.BufferTarget()});
    const vs=new M.CanvasSource(c,{codec:video,bitrate:+$('br').value*1e6||M.QUALITY_HIGH,latencyMode:'realtime'}),as=new M.AudioBufferSource({codec:sound,bitrate:M.QUALITY_HIGH});
    output.addVideoTrack(vs,{frameRate:fps});output.addAudioTrack(as);await output.start();await as.add(mixed);
    const frames=Math.floor(total()*fps);let n=0;
    for(const [i,k] of clips.entries()){
      const track=await new M.Input({source:new M.BlobSource(media[k.m].file),formats:M.ALL_FORMATS}).getPrimaryVideoTrack();
      const first=await track.getFirstTimestamp(),t0=before(i),times=[];for(let f=n;f<frames&&f/fps<t0+len(k);f++)times.push(Math.max(first,k.in+Math.max(0,f/fps-t0)*k.speed));
      let j=0;
      for await(const w of new M.CanvasSink(track,{poolSize:2}).canvasesAtTimestamps(times)){
        if(cancel)throw Error('Cancelled.');
        const t=n/fps,src=w?.canvas||fake;if(!src)throw Error('Could not decode a frame.');
        fake=Object.assign(src,{videoWidth:src.width,videoHeight:src.height,currentTime:times[j++],seeking:false,paused:true});cur=i;
        await seekLayers(t);await prepareCutouts(t);compose();await vs.add(t,1/fps);
        if(++n%15===0)$('msg').textContent=`Exporting ${Math.round(n/frames*100)}%`;
      }
      fake=null;
    }
    await output.finalize();
    if(file){$('msg').textContent='Export finished and saved to your device.';return;}
    $('dl').href=URL.createObjectURL(new Blob([output.target.buffer],{type:mp4?'video/mp4':'video/webm'}));
    $('dl').download=window.wantMov&&mp4?'edited.mov':mp4?'edited.mp4':'edited.webm';$('dl').hidden=false;$('msg').textContent='Export finished.';
  }catch(e){await output?.cancel().catch(()=>{});fallback=!cancel&&e.name!=='AbortError';$('msg').textContent=fallback?'Fast export is not possible for this video, so the standard export is running.':'Export cancelled.';console.warn(e);}
  finally{fake=null;busyFast=false;running=false;$('ui').disabled=$('exp').disabled=false;go.textContent='⚡ Export';seek(0);if(fallback)$('exp').click();}
};
