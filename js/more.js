// Audio tools, main-clip masks, text styling, scene detection, shortcuts and project files
(()=>{
const range=(id,n,min,max,v)=>`<label>${n}<input type="range" class="form-range" id="${id}" min="${min}" max="${max}" value="${v}"></label>`;
const btn=(id,t)=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" id="${id}">${t}</button>`;
const list=(id,n,o)=>`<label>${n}<select class="form-select form-select-sm" id="${id}">${o.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
const audioPanel=$('nr').closest('details'),textPanel=$('t_add').closest('details'),settings=$('ar').closest('details');
const set=(key,v)=>edit(()=>capBox={...capBox,[key]:v},true);

// ---- Per-track volume and pan, detach audio ----
audioPanel.append(mk(`<div><b>Tracks</b>${range('v1vol','V1 volume',0,200,100)}${range('v1pan','V1 pan',-100,100,0)}${range('mpan','Music pan',-100,100,0)}
<b>Selected overlay or voice track</b>${range('lvol','Track volume',0,200,100)}${range('lpan','Track pan',-100,100,0)}
<b>Effects</b>${range('rev','Reverb',0,100,0)}${range('pitch','Pitch shift',-12,12,0)}<label><input type="checkbox" id="limit"> Limiter</label> <label><input type="checkbox" id="duck"> Duck music under speech</label></div>`));
for(const k of ['v1vol','v1pan','mpan'])$(k).onchange=e=>set(k,+e.target.value);
$('lvol').onchange=e=>edit(()=>{if(layers[ls])layers[ls].vol=e.target.value/100;},true);
$('lpan').onchange=e=>edit(()=>{if(layers[ls])layers[ls].pan=e.target.value/100;},true);
$('props').append(mk(btn('detach','Detach audio')+''));
$('detach').onclick=()=>{
  const k=clips[sel];if(!k)return;const f=media[k.m].file,file=new File([f],'Audio',{type:(f.type||'video/webm').replace('video','audio')});
  const v=document.createElement('video');v.src=URL.createObjectURL(file);const src={el:v,name:'Audio from '+media[k.m].name,file,img:false,audio:true};if(ac)src.gain=node(v,bus);
  lm.push(src);const start=before(sel);
  edit(()=>{layers.push({s:lm.length-1,start,dur:len(k),off:k.in,rate:k.speed,vol:k.vol,x:.5,y:.5,scale:40,op:100,blend:'source-over',mask:'none',msize:80,feather:0,inv:0});clips[sel].vol=0;ls=layers.length-1;},true);
};

// ---- Reverb, pitch shift and limiter (used live and in fast export) ----
const code=`registerProcessor('pitch',class extends AudioWorkletProcessor{
  static get parameterDescriptors(){return [{name:'ratio',defaultValue:1}]}
  constructor(){super();this.buf=[new Float32Array(8192),new Float32Array(8192)];this.w=0;this.p=0;}
  process(inputs,outputs,params){const i=inputs[0],o=outputs[0],r=params.ratio[0],win=2048;
    for(let n=0;n<o[0].length;n++){this.p=(this.p+(1-r)/win+1)%1;
      for(let ch=0;ch<o.length;ch++){const b=this.buf[ch];b[this.w]=i.length?(i[ch]||i[0])[n]:0;
        if(r===1){o[ch][n]=b[this.w];continue;}
        let out=0;for(const h of [0,.5]){const q=(this.p+h)%1,at=(this.w-q*win+8192)%8192,a=at|0,f=at-a;out+=(b[a]*(1-f)+b[(a+1)%8192]*f)*Math.sin(Math.PI*q)**2;}
        o[ch][n]=out;}
      this.w=(this.w+1)%8192;}
    return true;}});`;
const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
function impulse(ctx){const n=ctx.sampleRate*1.5,b=ctx.createBuffer(2,n,ctx.sampleRate);for(let c_=0;c_<2;c_++){const d=b.getChannelData(c_);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3;}return b;}
window.fxChain=async(ctx,input,outs)=>{
  let last=input;const semis=+$('pitch').value;
  if(semis){await ctx.audioWorklet.addModule(url);const p=new AudioWorkletNode(ctx,'pitch',{outputChannelCount:[2]});p.parameters.get('ratio').value=2**(semis/12);last.connect(p);last=p;}
  const sum=ctx.createGain();last.connect(sum);
  if(+$('rev').value){const cv=ctx.createConvolver(),wet=ctx.createGain();cv.buffer=impulse(ctx);wet.gain.value=$('rev').value/100;last.connect(cv);cv.connect(wet);wet.connect(sum);}
  let end=sum;
  if($('limit').checked){const l=ctx.createDynamicsCompressor();l.threshold.value=-6;l.knee.value=0;l.ratio.value=20;l.attack.value=.002;l.release.value=.1;sum.connect(l);end=l;}
  for(const o of outs)end.connect(o);
};
let tail;const rewire=async()=>{audio();await ac.resume();cp.disconnect();tail?.disconnect();tail=ac.createGain();cp.connect(tail);await fxChain(ac,tail,[ac.destination,out]);};
for(const id of ['rev','pitch','limit'])$(id).addEventListener('change',rewire);
$('play').addEventListener('click',()=>{if(!tail&&(+$('rev').value||+$('pitch').value||$('limit').checked))rewire();},true);

// Ducking: preview follows the dialogue level
window.duckLevel=rms=>$('duck').checked&&rms>.02?.3:1;

// ---- Masks on main clips ----
$('props').append(mk(`<div><b>Clip mask</b>${list('k_mask','Shape',[['','None'],['ellipse','Ellipse'],['rect','Rectangle']])}${range('k_msize','Mask size',10,100,80)}${range('k_mfeather','Mask feather',0,100,0)}<label><input type="checkbox" id="k_minv"> Invert mask</label></div>`));
const each=fn=>edit(()=>picked.forEach(i=>fn(clips[i])),true);
$('k_mask').onchange=e=>each(k=>k.mask=e.target.value);$('k_msize').onchange=e=>each(k=>k.msize=+e.target.value);$('k_mfeather').onchange=e=>each(k=>k.mfeather=+e.target.value);$('k_minv').onchange=e=>each(k=>k.minv=e.target.checked);
window.clipMask=()=>{
  const k=clips[cur];if(!k.mask)return;const W=c.width,H=c.height,s=(k.msize||80)/100;
  g.save();g.globalCompositeOperation=k.minv?'destination-out':'destination-in';g.filter=`blur(${(k.mfeather||0)*H/1000}px)`;g.beginPath();
  k.mask==='rect'?g.rect(W*(1-s)/2,H*(1-s)/2,W*s,H*s):g.ellipse(W/2,H/2,W*s/2,H*s/2,0,0,7);g.fill();
  g.filter='none';g.globalCompositeOperation='destination-over';g.fillStyle='#000';g.fillRect(0,0,W,H);g.restore();
};

// ---- Fonts and text style ----
textPanel.before(mk(`<div data-tool="text" class="show">${list('font','Font',[['sans-serif','Sans'],['serif','Serif'],['monospace','Monospace'],['cursive','Handwriting'],['Impact, sans-serif','Impact']])}
<label>Text colour <input type="color" id="tcol" value="#ffffff"></label> <label>Outline <input type="color" id="ecol" value="#000000"></label>
<label>Upload a font (.ttf, .otf, .woff2)<input class="form-control form-control-sm" type="file" id="fontfile" accept=".ttf,.otf,.woff,.woff2"></label></div>`));
$('font').onchange=e=>set('font',e.target.value);$('tcol').onchange=e=>set('color',e.target.value);$('ecol').onchange=e=>set('edge',e.target.value);
async function useFont(f){const face=new FontFace('cvfont',await f.arrayBuffer());await face.load();document.fonts.add(face);if(![...$('font').options].some(o=>o.value==='cvfont'))$('font').add(new Option(f.name||'Uploaded font','cvfont'));}
$('fontfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{await useFont(f);await tx('readwrite',s=>s.put(f,'font'));set('font','cvfont');}catch{$('msg').textContent='That font file could not be loaded.';}};
tx('readonly',s=>s.get('font')).then(f=>f&&useFont(f).then(render)).catch(()=>{});

// ---- Scene detection ----
$('props').append(mk(btn('scenes','Split at scene changes')));
$('scenes').onclick=async()=>{
  const k=clips[sel];if(!k)return;stop();$('msg').textContent='Looking for scene changes…';$('scenes').disabled=true;
  const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=media[k.m].el.src;await new Promise(r=>v.onloadeddata=r);
  const t=document.createElement('canvas');t.width=32;t.height=18;const x=t.getContext('2d',{willReadFrequently:true}),cuts=[];let prev;
  for(let at_=k.in;at_<k.out;at_+=.2){
    await new Promise(r=>{v.onseeked=r;v.currentTime=at_+.001;});x.drawImage(v,0,0,32,18);const d=x.getImageData(0,0,32,18).data;
    if(prev){let diff=0;for(let i=0;i<d.length;i+=4)diff+=Math.abs(d[i]-prev[i])+Math.abs(d[i+1]-prev[i+1])+Math.abs(d[i+2]-prev[i+2]);if(diff/(32*18*3)>40&&at_-(cuts.at(-1)??k.in)>.5&&k.out-at_>.3)cuts.push(+at_.toFixed(2));}
    prev=d;
  }
  $('scenes').disabled=false;const i=clips.indexOf(k);
  if(i>=0&&cuts.length){const pts=[k.in,...cuts,k.out];edit(()=>clips.splice(i,1,...pts.slice(1).map((o,n)=>({...k,in:pts[n],out:o}))));}
  $('msg').textContent=cuts.length?`Split at ${cuts.length} scene change(s).`:'No scene changes found.';
};

// ---- Custom keyboard shortcuts ----
const ACTIONS={play:['Play / pause',' '],back:['Back 5 seconds','j'],fwd:['Forward 5 seconds','l'],split:['Split','s'],del:['Delete','delete'],fprev:['Previous frame',','],fnext:['Next frame','.'],mark:['Add marker','m']};
let keys={};try{keys=JSON.parse(localStorage.getItem('cv-keys'))||{};}catch{}
const keyOf=a=>keys[a]??ACTIONS[a][1],nice=k=>k===' '?'Space':k;
settings.parentNode.append(mk(`<details data-tool="export" open><summary>Keyboard shortcuts</summary>${Object.entries(ACTIONS).map(([a,[n]])=>`<label class="d-flex justify-content-between">${n}<input class="form-control form-control-sm w-50" data-key="${a}" readonly></label>`).join('')}<small>Click a box, then press the new key.</small></details>`));
const show=()=>document.querySelectorAll('[data-key]').forEach(i=>i.value=nice(keyOf(i.dataset.key)));show();
document.querySelectorAll('[data-key]').forEach(i=>i.onkeydown=e=>{if(e.key==='Tab')return;e.preventDefault();e.stopPropagation();keys[i.dataset.key]=e.key.toLowerCase();try{localStorage.setItem('cv-keys',JSON.stringify(keys));}catch{}show();});
const jump=d=>{const t=now()+d;stop();seek(Math.max(0,Math.min(total(),t)));};
const run={play:toggle,back:()=>jump(-5),fwd:()=>jump(5),split:()=>$('split').click(),del:()=>$('del').click(),fprev:()=>$('f_back').click(),fnext:()=>$('f_next').click(),mark:()=>$('mark').click()};
onkeydown=e=>{if($('ui').disabled||e.ctrlKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.tagName==='BUTTON'&&e.key===' ')return;
  const a=Object.keys(ACTIONS).find(a=>keyOf(a)===e.key.toLowerCase());if(a){e.preventDefault();run[a]();}};

// ---- Saved projects and project files ----
settings.parentNode.append(mk(`<details data-tool="export" open><summary>Projects</summary><div class="input-group input-group-sm mb-1"><input class="form-control" id="pname" placeholder="Project name"><button class="btn btn-outline-light" id="psave">Save</button></div>
<div class="input-group input-group-sm mb-1"><select class="form-select" id="plist" aria-label="Saved projects"></select><button class="btn btn-outline-light" id="popen">Open</button></div>
${btn('pexport','Download project file')}<label>Open a project file<input class="form-control form-control-sm" type="file" id="pimport" accept=".cvproj"></label></details>`));
const record=()=>({state:snap(),settings:SET.map(i=>$(i).value),lut,song,media:media.map(m=>m.file),lm:lm.map(m=>m.file)});
const names=async()=>{const all=await tx('readonly',s=>s.getAllKeys());$('plist').replaceChildren(...all.filter(k=>k.startsWith('p:')).map(k=>new Option(k.slice(2),k)));};names();
$('psave').onclick=async()=>{const n=$('pname').value.trim();if(!n){$('msg').textContent='Type a project name first.';return;}await tx('readwrite',s=>s.put(record(),'p:'+n));await names();$('plist').value='p:'+n;$('msg').textContent='Project saved.';};
const load_=async p=>{clearInterval(timer);stop();await tx('readwrite',s=>s.put(p,'now'));location.reload();};
$('popen').onclick=async()=>{if($('plist').value)load_(await tx('readonly',s=>s.get($('plist').value)));};
// File layout: 4-byte header length, JSON header, then each media file's bytes
$('pexport').onclick=()=>{
  const r=record(),files=[...r.media,...r.lm,...(r.song?[r.song]:[])];
  const head=new TextEncoder().encode(JSON.stringify({...r,media:r.media.length,lm:r.lm.length,song:!!r.song,files:files.map(f=>({name:f.name,type:f.type,size:f.size}))}));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([new Uint32Array([head.length]),head,...files]));a.download=($('pname').value.trim()||'project')+'.cvproj';a.click();
};
$('pimport').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const n=new Uint32Array(await f.slice(0,4).arrayBuffer())[0],h=JSON.parse(await f.slice(4,4+n).text());let at_=4+n;
    const files=h.files.map(m=>new File([f.slice(at_,at_+=m.size)],m.name,{type:m.type}));
    await load_({state:h.state,settings:h.settings,lut:h.lut,song:h.song?files[h.media+h.lm]:null,media:files.slice(0,h.media),lm:files.slice(h.media,h.media+h.lm)});
  }catch{$('msg').textContent='That is not a valid project file.';}
};

const before_=render;render=function(){
  before_();const k=clips[sel],l=layers[ls];
  $('v1vol').value=capBox.v1vol??100;$('v1pan').value=capBox.v1pan||0;$('mpan').value=capBox.mpan||0;$('lvol').value=(l?.vol??1)*100;$('lpan').value=(l?.pan||0)*100;
  if(k){$('k_mask').value=k.mask||'';$('k_msize').value=k.msize||80;$('k_mfeather').value=k.mfeather||0;$('k_minv').checked=!!k.minv;}
  $('font').value=capBox.font||'sans-serif';$('tcol').value=capBox.color||'#ffffff';$('ecol').value=capBox.edge||'#000000';
};
render();
})();
