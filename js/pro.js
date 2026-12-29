// Keyframes, curves, LUTs, waveforms, voiceover and auto-captions
const panel=(title,html)=>$('fx').append(mk(`<details><summary>${title}</summary>${html}</details>`));
const btn=(id,text)=>`<button class="btn btn-sm btn-outline-light w-100 mb-1" id="${id}">${text}</button>`;

// Keyframes: position, scale and opacity of the selected overlay
function at(l,t){
  const K=l.keys;if(!K?.length)return l;const r=t-l.start;
  const i=K.findIndex(k=>k.t>r);if(i===0)return K[0];if(i<0)return K[K.length-1];
  const a=K[i-1],b=K[i],q=(r-a.t)/(b.t-a.t),p=l.ease==='in'?q*q:l.ease==='out'?1-(1-q)**2:l.ease==='both'?q*q*(3-2*q):q,o={};for(const n of ['x','y','scale','op'])o[n]=a[n]+(b[n]-a[n])*p;return o;
}
function keyChange(l,change){
  const t=Math.max(0,Math.round((now()-l.start)*10)/10),{x,y,scale,op}=at(l,l.start+t);
  l.keys=[...(l.keys||[]).filter(k=>k.t!==t),{x,y,scale,op,...change,t}].sort((a,b)=>a.t-b.t);
}
$('lprops').append(mk('<div>'+btn('k_add','◆ Add keyframe at playhead')+btn('k_clear','Clear keyframes')+'</div>'));
$('k_add').onclick=()=>edit(()=>keyChange(layers[ls],{}),true);
$('k_clear').onclick=()=>edit(()=>delete layers[ls].keys,true);

// Colour curves (per clip) and one .cube LUT (whole project)
panel('Colour curves and LUT',['shadows','mids','highs'].map(n=>`<label>${n}<input type="range" class="form-range" id="cv_${n}" min="-60" max="60" value="0"></label>`).join('')+'<label>.cube LUT<input class="form-control form-control-sm" type="file" id="lutfile" accept=".cube"></label>'+btn('lut_off','Remove LUT'));
['shadows','mids','highs'].forEach((n,i)=>$('cv_'+n).onchange=e=>edit(()=>picked.forEach(j=>{const cv=[...(clips[j].cv||[0,0,0])];cv[i]=+e.target.value;clips[j].cv=cv;}),true));
$('lutfile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;const text=await f.text();
  const n=+(text.match(/LUT_3D_SIZE\s+(\d+)/)||[])[1],data=text.split('\n').filter(s=>/^\s*[-\d.]/.test(s)).flatMap(s=>s.trim().split(/\s+/).map(Number));
  if(!n||data.length!==n**3*3){$('msg').textContent='That is not a valid 3D .cube file.';return;}
  lut={n,data};saved='';
};
$('lut_off').onclick=()=>{lut=null;saved='';$('lutfile').value='';};
function grade(){
  const cv=clips[cur].cv||[0,0,0];if(!lut&&!cv.some(Boolean))return;
  const pts=[0,64+cv[0],128+cv[1],192+cv[2],255],table=new Uint8ClampedArray(256);
  for(let v=0;v<256;v++){const i=Math.min(3,v>>6);table[v]=pts[i]+(pts[i+1]-pts[i])*(v-i*64)/(i<3?64:63);}
  const img=g.getImageData(0,0,c.width,c.height),d=img.data;
  for(let i=0;i<d.length;i+=4){
    let r=table[d[i]],gr=table[d[i+1]],b=table[d[i+2]];
    if(lut){const s=(lut.n-1)/255,j=(Math.round(r*s)+lut.n*(Math.round(gr*s)+lut.n*Math.round(b*s)))*3;r=lut.data[j]*255;gr=lut.data[j+1]*255;b=lut.data[j+2]*255;}
    d[i]=r;d[i+1]=gr;d[i+2]=b;
  }
  g.putImageData(img,0,0);
}

// Waveforms on the video track
const decode=async(file,rate)=>{const a=new AudioContext(rate?{sampleRate:rate}:{});try{return await a.decodeAudioData(await file.arrayBuffer());}finally{a.close();}};
const waves=new Map();
function wave(b,k){
  const m=media[k.m];
  if(!waves.has(m)){waves.set(m,null);decode(m.file,8000).then(a=>{const s=a.getChannelData(0),p=new Float32Array(Math.ceil(s.length/80));for(let i=0;i<s.length;i++)p[i/80|0]=Math.max(p[i/80|0],Math.abs(s[i]));waves.set(m,{sampleRate:100,getChannelData:()=>p});render();}).catch(()=>{});}
  const a=waves.get(m);if(!a)return;
  const w=document.createElement('canvas');w.width=200;w.height=34;const x=w.getContext('2d'),d=a.getChannelData(0);x.fillStyle='#9fe0b4';
  const from=k.in*a.sampleRate,step=(k.out-k.in)*a.sampleRate/200;
  for(let i=0;i<200;i++){let p=0;for(let j=Math.floor(from+i*step);j<from+(i+1)*step;j++)p=Math.max(p,Math.abs(d[j]||0));x.fillRect(i,34-p*30,1,p*30);}
  b.style.background=`url(${w.toDataURL()}) 0 0/100% 100%, #2b4470`;
}
const featureRender=render;
render=function(){
  featureRender();
  [...$('tl').children].forEach((b,i)=>wave(b,clips[i]));
  ['shadows','mids','highs'].forEach((n,i)=>$('cv_'+n).value=clips[sel]?.cv?.[i]||0);
};

// Voiceover: records from the playhead and adds an audio layer on V2
$('time-panel').querySelector('.bar').append(mk('<button class="btn btn-sm btn-outline-danger" id="voice">● Voiceover</button>'));
let mic;
$('voice').onclick=async()=>{
  if(mic){mic.stop();return;}
  if(!clips.length)return;
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:$('micsel').value?{deviceId:{exact:$('micsel').value}}:true});}catch{$('msg').textContent='Allow microphone access to record.';return;}
  const chunks=[],start=now();let began;mic=new MediaRecorder(stream);
  mic.ondataavailable=e=>chunks.push(e.data);
  mic.onstop=()=>{
    const dur=(performance.now()-began)/1000,file=new File(chunks,'Voiceover',{type:mic.mimeType.replace('video','audio')});
    stream.getTracks().forEach(t=>t.stop());mic=null;$('voice').textContent='● Voiceover';
    const v=document.createElement('video');v.src=URL.createObjectURL(file);
    const src={el:v,name:'Voiceover',file,img:false,audio:true};if(ac)src.gain=node(v,bus);lm.push(src);
    edit(()=>{layers.push({s:lm.length-1,start,dur,x:.5,y:.5,scale:40,op:100,blend:'source-over',mask:'none',msize:80,feather:0,inv:0});ls=layers.length-1;},true);
  };
  if(!playing)await toggle();mic.start();began=performance.now();$('voice').textContent='■ Stop recording';
};

// Auto-captions: Whisper runs in the browser; the model downloads on first use
panel('Auto-captions (English)',btn('cc','Caption the selected clip'));
let whisper;
$('cc').onclick=async()=>{
  const k=clips[sel];if(!k)return;stop();$('cc').disabled=true;
  try{
    $('msg').textContent='Loading the speech model and transcribing. This can take a few minutes.';
    const lang=$('cc_lang')?.value||'english',model=lang==='english'?'Xenova/whisper-tiny.en':'Xenova/whisper-tiny';
    if(!whisper||whisper.id!==model){const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2');whisper=await pipeline('automatic-speech-recognition',model);whisper.id=model;}
    const a=await decode(media[k.m].file,16000),audio=a.getChannelData(0).slice(k.in*16000,k.out*16000);
    const {chunks}=await whisper(audio,{return_timestamps:true,chunk_length_s:30,stride_length_s:5,...(lang==='english'?{}:{language:lang,task:'transcribe'})});
    const i=clips.indexOf(k);if(i<0)return;
    edit(()=>chunks.forEach(({text,timestamp:[s,e]})=>titles.push({text:text.trim(),start:before(i)+s/k.speed,dur:((e??k.out-k.in)-s)/k.speed})),true);
    $('msg').textContent=`Added ${chunks.length} captions. Check them under Timed titles.`;
  }catch(e){$('msg').textContent='Auto-captions failed: '+e.message;}
  finally{$('cc').disabled=false;}
};
render();
