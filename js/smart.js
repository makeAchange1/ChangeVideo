// Auto-reframe, silence and filler-word removal, text-based editing, free stock media
(()=>{
const btn=(id,t)=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" id="${id}">${t}</button>`;
const say=t=>$('msg').textContent=t;
const busy=async(id,fn)=>{const b=$(id);b.disabled=true;stop();try{await fn();}catch(e){console.warn(e);say('That did not work: '+e.message);}b.disabled=false;};

// ---- Auto-reframe: follow people, or movement when nobody is found ----
$('props').append(mk(`<div><b>Auto-reframe</b><div>${btn('reframe','Reframe to vertical and follow')}${btn('reframe_off','Stop following')}</div></div>`));
async function track(k){
  const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=media[k.m].el.src;await new Promise(r=>v.onloadeddata=r);
  await loadSeg();
  const t=document.createElement('canvas');t.width=64;t.height=36;const x=t.getContext('2d',{willReadFrequently:true}),path=[];let prev,last={x:.5,y:.5};
  const centre=weight=>{let sx=0,sy=0,n=0;for(let i=0;i<64*36;i++){const w=weight(i*4);if(w){sx+=(i%64+.5)/64*w;sy+=((i/64|0)+.5)/36*w;n+=w;}}return n>12?{x:sx/n,y:sy/n}:null;};
  for(let at_=k.in;at_<k.out;at_+=.4){
    await new Promise(r=>{v.onseeked=r;v.currentTime=at_+.001;});
    await prepareOne(v);x.clearRect(0,0,64,36);x.drawImage(cutout(v),0,0,64,36);let person=x.getImageData(0,0,64,36).data;
    if(cutout(v)===v)person=null;
    let found=person&&centre(i=>person[i+3]>128?1:0);
    x.drawImage(v,0,0,64,36);const now_=x.getImageData(0,0,64,36).data;
    if(!found&&prev)found=centre(i=>Math.abs(now_[i]-prev[i])+Math.abs(now_[i+1]-prev[i+1])+Math.abs(now_[i+2]-prev[i+2])>60?1:0);
    prev=now_;
    // ease towards the new position so the camera does not jump
    if(found)last=path.length?{x:last.x+(found.x-last.x)*.7,y:last.y+(found.y-last.y)*.7}:found;
    path.push({t:at_,...last});say(`Following the subject… ${Math.round((at_-k.in)/(k.out-k.in)*100)}%`);
  }
  return path;
}
$('reframe').onclick=()=>busy('reframe',async()=>{
  const chosen=[...picked].map(i=>clips[i]).filter(Boolean);if(!chosen.length)return;
  const paths=[];for(const k of chosen)paths.push(await track(k));
  $('ar').value='0.5625';size();edit(()=>chosen.forEach((k,i)=>{k.fill=true;k.follow=paths[i];}),true);say('Reframed to 9:16. Play it to check.');
});
$('reframe_off').onclick=()=>edit(()=>picked.forEach(i=>delete clips[i].follow),true);
// How far to shift the picture so the subject sits in the middle, without showing an edge
window.followShift=(k,time,dw,dh)=>{
  const P=k.follow;if(!P?.length)return [0,0];let i=P.findIndex(p=>p.t>time);
  let p=i===0?P[0]:i<0?P.at(-1):null;if(!p){const a=P[i-1],b=P[i],f=(time-a.t)/(b.t-a.t);p={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};}
  const limit=(v,m)=>Math.max(-m,Math.min(m,v));
  return [limit((.5-p.x)*dw,Math.max(0,(dw-c.width)/2)),limit((.5-p.y)*dh,Math.max(0,(dh-c.height)/2))];
};

// ---- Cut time ranges (source seconds) out of a clip ----
function cutOut(i,ranges){
  const k=clips[i],pieces=[];let from=k.in;
  for(const [a,b] of ranges.sort((p,q)=>p[0]-q[0])){if(a-from>.1)pieces.push({...k,in:from,out:a});from=Math.max(from,b);}
  if(k.out-from>.1)pieces.push({...k,in:from,out:k.out});
  if(!pieces.length){say('That would remove the whole clip.');return false;}
  pieces.forEach((p,n)=>{if(n)delete p.tr;});edit(()=>clips.splice(i,1,...pieces));return true;
}
$('props').append(mk(`<div><b>Smart cleanup</b><label>Silence level<input type="range" class="form-range" id="sil_db" min="1" max="20" value="4"></label><div>${btn('silence','Remove silences')}</div>
<b>Edit by text (English)</b><div>${btn('words_go','Transcribe clip')}${btn('words_um','Mark filler words')}${btn('words_cut','Cut marked words')}</div><div id="words"></div></div>`));
const audioOf=async(file,rate)=>{const a=new AudioContext({sampleRate:rate});try{return await a.decodeAudioData(await file.arrayBuffer());}finally{a.close();}};
$('silence').onclick=()=>busy('silence',async()=>{
  const k=clips[sel];if(!k)return;const a=await audioOf(media[k.m].file,16000),d=a.getChannelData(0),level=$('sil_db').value/200,quiet=[];let start=null;
  for(let t=k.in;t<k.out;t+=.05){let e=0;for(let i=t*16000|0,end=i+800;i<end;i++)e+=(d[i]||0)**2;
    if(Math.sqrt(e/800)<level){start??=t;}else if(start!==null){if(t-start>=.5)quiet.push([start+.1,t-.1]);start=null;}}
  if(start!==null&&k.out-start>=.5)quiet.push([start+.1,k.out]);
  const i=clips.indexOf(k);if(!quiet.length){say('No silences of half a second or more.');return;}
  if(cutOut(i,quiet))say(`Removed ${quiet.length} silence(s).`);
});

// ---- Text-based editing: the transcript belongs to the source file ----
const transcripts=new Map(),marked=new Set();let asr;
const FILLERS=/^(um+|uh+|erm*|hmm+|mm+|ah+)$/i;
window.showWords=()=>{
  const k=clips[sel],list=k&&transcripts.get(media[k.m].file)||[];
  $('words').replaceChildren(...list.filter(w=>w.e>k.in&&w.s<k.out).map(w=>{const b=mk('<button type="button" class="btn btn-sm me-1 mb-1"></button>');b.textContent=w.text;b.className+=marked.has(w)?' btn-danger text-decoration-line-through':' btn-secondary';
    b.onclick=()=>{marked.has(w)?marked.delete(w):marked.add(w);showWords();};return b;}));
};
window.setTranscript=(file,words)=>{transcripts.set(file,words);showWords();};
$('words_go').onclick=()=>busy('words_go',async()=>{
  const k=clips[sel];if(!k)return;say('Loading the speech model and transcribing. This can take a few minutes.');
  if(!asr){const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2');asr=await pipeline('automatic-speech-recognition','onnx-community/whisper-tiny.en_timestamped');}
  const a=await audioOf(media[k.m].file,16000),out_=await asr(a.getChannelData(0),{return_timestamps:'word',chunk_length_s:30,stride_length_s:5});
  setTranscript(media[k.m].file,out_.chunks.map(({text,timestamp:[s,e]})=>({text:text.trim(),s,e:e??s+.3})));say('Tap words to mark them, then press Cut marked words.');
});
$('words_um').onclick=()=>{const k=clips[sel],list=k&&transcripts.get(media[k.m].file);if(!list){say('Transcribe the clip first.');return;}
  list.forEach(w=>{if(FILLERS.test(w.text.replace(/[^a-z]/gi,'')))marked.add(w);});showWords();};
$('words_cut').onclick=()=>{const k=clips[sel],list=k&&transcripts.get(media[k.m].file);const cuts=(list||[]).filter(w=>marked.has(w)&&w.e>k.in&&w.s<k.out);
  if(!cuts.length){say('Mark some words first.');return;}if(cutOut(sel,cuts.map(w=>[w.s,w.e])))say(`Cut ${cuts.length} word(s).`);marked.clear();};

// ---- Free stock photos and videos from Wikimedia Commons ----
$('over').closest('label').after(mk(`<details data-tool="media" class="show" open><summary>Stock photos and videos</summary><div class="input-group input-group-sm mb-1"><input class="form-control" id="st_q" placeholder="Search, e.g. beach" aria-label="Stock search"><select class="form-select" id="st_type" aria-label="Type"><option value="bitmap">Photos</option><option value="video">Videos</option></select><button class="btn btn-primary" id="st_go">Search</button></div><div id="st_list" class="d-flex flex-wrap gap-2"></div></details>`));
const strip=h=>new DOMParser().parseFromString(h||'','text/html').body.textContent.trim();
$('st_go').onclick=()=>busy('st_go',async()=>{
  const q=$('st_q').value.trim();if(!q)return;const video=$('st_type').value==='video';$('st_list').textContent='Searching…';
  const url='https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrnamespace:6,gsrlimit:12,gsrsearch:`filetype:${$('st_type').value} ${q}`,prop:'imageinfo',iiprop:'url|mime|size|extmetadata',iiurlwidth:video?320:1280});
  let pages;try{const r=await fetch(url);if(!r.ok)throw 0;pages=Object.values((await r.json()).query?.pages||{});}catch{$('st_list').textContent='Search failed. Check your connection.';return;}
  $('st_list').replaceChildren(...pages.map(p=>{
    const i=p.imageinfo[0],m=i.extmetadata||{},credit=`${strip(m.Artist?.value)||'Unknown'}, ${m.LicenseShortName?.value||'see source'}`,name=p.title.replace(/^File:/,'');
    const card=mk('<figure class="m-0" style="width:130px"><img class="w-100 rounded" alt=""><figcaption class="small text-truncate"></figcaption><button type="button" class="btn btn-sm btn-outline-warning">Add</button> <a class="small" target="_blank" rel="noopener">Source</a></figure>');
    card.querySelector('img').src=i.thumburl;card.querySelector('figcaption').textContent=card.title=`${name} (${credit})`;card.querySelector('a').href=i.descriptionurl;
    card.querySelector('button').onclick=async e=>{e.target.disabled=true;say('Downloading…');
      try{if(video&&i.size>80e6)throw Error('that video is larger than 80 MB');const r=await fetch(video?i.url:i.thumburl);if(!r.ok)throw Error('download failed');
        const b=await r.blob(),file=new File([b],name,{type:b.type});if(video)await add([file]);else await $('over').onchange({target:{files:[file],value:''}});say(`Added. Credit: ${credit}`);}
      catch(err){say('Could not add it: '+err.message);}e.target.disabled=false;};
    return card;}));
  if(!pages.length)$('st_list').textContent='Nothing found.';
});
$('st_q').onkeydown=e=>{if(e.key==='Enter')$('st_go').click();};

const before_=render;render=function(){before_();showWords();window.relabel?.();};
render();
})();
