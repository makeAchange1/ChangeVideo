// Overlay controls, cropping, background removal and one track per layer
(()=>{
const range=(id,n,min,max,v)=>`<label>${n}<input type="range" class="form-range" id="${id}" min="${min}" max="${max}" value="${v}"></label>`;
const btn=(a,t)=>`<button type="button" class="btn btn-sm btn-outline-light" data-a="${a}">${t}</button>`;
const SIDES=['Left','Top','Right','Bottom'],crops=p=>SIDES.map((s,i)=>range(p+i,`Crop ${s.toLowerCase()} %`,0,45,0)).join('');

// ---- Overlay panel ----
const box=mk(`<div><div class="d-flex flex-wrap gap-1 mb-2">${btn('fit','Fit')}${btn('fill','Fill')}${btn('mid','Centre')}${btn('tl','↖')}${btn('tr','↗')}${btn('bl','↙')}${btn('br','↘')}${btn('flip','Mirror')}${btn('up','Bring forward')}${btn('down','Send back')}${btn('dup','Duplicate')}</div>
${range('o_rot','Rotate °',-180,180,0)}${crops('o_c')}
<label><input type="checkbox" id="o_bg"> Remove background (people)</label>
<div class="d-flex gap-2 align-items-center mb-1"><input type="color" id="o_col" value="#ffffff" aria-label="Background colour">${btn('col','Remove this colour')}${btn('nocol','Keep')}</div>${range('o_tol','Colour tolerance',5,200,60)}</div>`);
$('lprops').prepend(box);$('l_scale').max=300;
const set=change=>edit(()=>{const l=layers[ls];Object.assign(l,change);if(l.keys&&('x' in change||'scale' in change))keyChange(l,change);},true);
const aspect=l=>{const v=lm[l.s].el,c_=l.crop||[0,0,0,0];return (v.videoHeight||v.naturalHeight)*(1-c_[1]-c_[3])/((v.videoWidth||v.naturalWidth)*(1-c_[0]-c_[2]));};
box.onclick=e=>{
  const a=e.target.dataset.a,l=layers[ls];if(!a||!l)return;
  const full=c.height/aspect(l)/c.width*100,w=at(l,now()).scale/100,h=w*c.width*aspect(l)/c.height;
  const corner=(r,b)=>set({x:r?1-w/2-.03:w/2+.03,y:b?1-h/2-.03:h/2+.03});
  if(a==='fit')set({x:.5,y:.5,scale:Math.min(100,full)});
  if(a==='fill')set({x:.5,y:.5,scale:Math.min(300,Math.max(100,full))});
  if(a==='mid')set({x:.5,y:.5});
  if(a.length===2)corner(a[1]==='r',a[0]==='b');
  if(a==='flip')set({flip:!l.flip});
  if(a==='col')set({col:$('o_col').value});
  if(a==='nocol')set({col:''});
  if(a==='dup'){const src=lm[l.s];duplicate(src,l);}
  const to=ls+(a==='up'?1:-1);
  if((a==='up'||a==='down')&&layers[to])edit(()=>{[layers[ls],layers[to]]=[layers[to],layers[ls]];ls=to;},true);
};
// A video element can only show one time at once, so each copy needs its own
function duplicate(src,l){
  const m=document.createElement(src.img?'img':'video');m.playsInline=true;m.src=src.el.src;
  m[src.img?'onload':'onloadeddata']=()=>{const n={...src,el:m,gain:undefined};if(ac&&!src.img)n.gain=node(m,bus);lm.push(n);
    edit(()=>{layers.push({...structuredClone(l),s:lm.length-1});ls=layers.length-1;},true);};
}
$('o_rot').onchange=e=>set({rot:+e.target.value});
$('o_tol').onchange=e=>set({tol:+e.target.value});
SIDES.forEach((s,i)=>$('o_c'+i).onchange=e=>{const cr=[...(layers[ls].crop||[0,0,0,0])];cr[i]=e.target.value/100;set({crop:cr});});

// ---- Main video crop ----
$('props').append(mk(`<div><b>Crop the video</b>${crops('v_c')}<label><input type="checkbox" id="v_fill"> Fill the frame (no black bars)</label><label><input type="checkbox" id="v_all" checked> Apply to all clips</label></div>`));
const onClips=fn=>edit(()=>($('v_all').checked?clips:[...picked].map(i=>clips[i])).forEach(fn),true);
SIDES.forEach((s,i)=>$('v_c'+i).onchange=e=>onClips(k=>{const cr=[...(k.crop||[0,0,0,0])];cr[i]=e.target.value/100;k.crop=cr;}));
$('v_fill').onchange=e=>onClips(k=>k.fill=e.target.checked);

// ---- Background removal (MediaPipe, runs in the browser) ----
let seg,loading,queue=Promise.resolve(),current;const cache=new WeakMap(),dir='vendor/mediapipe/';
window.loadSeg=()=>loading||(loading=(async()=>{
  await new Promise((ok,no)=>{const sc=document.createElement('script');sc.src=dir+'selfie_segmentation.js';sc.onload=ok;sc.onerror=no;document.head.append(sc);});
  const m=new SelfieSegmentation({locateFile:f=>dir+f});m.setOptions({modelSelection:0});
  m.onResults(r=>{const x=current.getContext('2d');x.globalCompositeOperation='destination-in';x.drawImage(r.segmentationMask,0,0,current.width,current.height);x.globalCompositeOperation='source-over';});
  await m.initialize();seg=m;
})().catch(e=>{loading=null;$('msg').textContent='Background removal could not load.';console.warn(e);}));
// Segmentation is asynchronous: jobs run one at a time, and the last finished cut-out is shown meanwhile
function request(v){
  let o=cache.get(v);if(!o)cache.set(v,o={time:-1,out:null,job:null});
  const time=v.currentTime||0;if(!seg||o.time===time)return o.job||Promise.resolve();
  o.time=time;
  return o.job=queue=queue.then(async()=>{
    const W=v.videoWidth||v.naturalWidth,H=v.videoHeight||v.naturalHeight,k=Math.min(1,720/Math.max(W,H)),frame=document.createElement('canvas');
    frame.width=W*k;frame.height=H*k;frame.getContext('2d').drawImage(v,0,0,frame.width,frame.height);
    current=frame;await seg.send({image:frame});o.out=frame;
    const t=document.createElement('canvas');t.width=t.height=32;const x=t.getContext('2d',{willReadFrequently:true});x.drawImage(frame,0,0,32,32);
    if(x.getImageData(0,0,32,32).data.filter((a,i)=>i%4===3&&a>128).length<20)$('msg').textContent='No person found in this overlay. Use Auto remove plain background, or the Erase brush.';
  }).catch(e=>console.warn(e));
}
window.prepareOne=v=>request(v);
window.cutout=v=>{request(v);return cache.get(v)?.out||v;};
window.prepareCutouts=async t=>{for(const l of layers)if(l.bg&&t>=l.start&&t<l.start+l.dur){await loadSeg();await request(lm[l.s].el);}};
$('o_bg').onchange=async e=>{const on=e.target.checked;if(on){$('msg').textContent='Loading background removal…';await loadSeg();if(!seg){e.target.checked=false;return;}}set({bg:on});$('msg').textContent=on?'Background removed.':'Background restored.';};

// ---- One track per layer ----
const inner=$('inner'),v1=$('tl').parentNode,a1=$('a1').parentNode;$('v2').parentNode.hidden=true;
function choose(i){ls=i;render();document.querySelector('#rail [data-id=layer]').click();}
function block(l,i){
  const T=total()||1,b=mk('<button type="button"><span class="edge l"></span><em></em><span class="edge r"></span></button>');
  b.children[1].textContent=lm[l.s].name;b.style.left=l.start/T*100+'%';b.style.width=l.dur/T*100+'%';b.className=i===ls?'on':'';
  b.onpointerdown=e=>{
    e.preventDefault();stop();if(l.lock){choose(i);return;}
    const mode=e.target.classList.contains('l')?'l':e.target.classList.contains('r')?'r':'move';
    const x=e.clientX,start=l.start,dur=l.dur,pps=b.parentNode.clientWidth/T,old=snap();let moved=false;
    const move=ev=>{const d=Math.round((ev.clientX-x)/pps*10)/10;if(!d&&!moved)return;moved=true;
      if(mode==='move')l.start=Math.max(0,start+d);
      else if(mode==='r')l.dur=Math.max(.2,dur+d);
      else{l.start=Math.max(0,Math.min(start+dur-.2,start+d));l.dur=dur+start-l.start;}
      b.style.left=l.start/T*100+'%';b.style.width=l.dur/T*100+'%';};
    const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);if(moved){past.push(old);future=[];}choose(i);};
    addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
  };
  return b;
}
function tracks(){
  inner.querySelectorAll('.extra').forEach(n=>n.remove());
  let v=2,a=2;
  layers.forEach((l,i)=>{const audio=lm[l.s].audio,row=mk(`<div class="track extra"><i>${audio?'A'+a++:'V'+v++}</i><div class="lane"></div></div>`);
    row.lastChild.append(block(l,i));audio?inner.append(row):inner.querySelector('.track:not([hidden])').before(row);});
}
const before_=render;render=function(){
  before_();tracks();
  const l=layers[ls],k=clips[sel];
  if(l){$('o_rot').value=l.rot||0;$('o_tol').value=l.tol||60;$('o_bg').checked=!!l.bg;if(l.col)$('o_col').value=l.col;SIDES.forEach((s,i)=>$('o_c'+i).value=(l.crop?.[i]||0)*100);}
  if(k){SIDES.forEach((s,i)=>$('v_c'+i).value=(k.crop?.[i]||0)*100);$('v_fill').checked=!!k.fill;}
  if(layers.some(x=>x.bg))loadSeg();
};

// ---- Resize and rotate handles on the preview ----
const sb=$('selbox'),grip=mk('<span class="grip size" title="Drag to resize"></span>'),spin=mk('<span class="grip spin" title="Drag to rotate"></span>');sb.append(grip,spin);
function handle(el,fn){el.onpointerdown=e=>{
  const it=window.current;if(!it)return;e.preventDefault();e.stopPropagation();stop();
  const r=sb.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,d=Math.hypot(e.clientX-cx,e.clientY-cy),size=it.type==='layer'?at(it.obj,now()).scale:it.obj.size??1;
  past.push(snap());future=[];el.setPointerCapture(e.pointerId);
  el.onpointermove=ev=>fn(it,{cx,cy,ev,ratio:Math.hypot(ev.clientX-cx,ev.clientY-cy)/d,size});
  el.onpointerup=el.onpointercancel=()=>{el.onpointermove=null;render();};
};}
handle(grip,(it,{ratio,size})=>{const o=it.obj,n=size*ratio;if(it.type==='layer'){o.scale=Math.min(300,Math.max(5,n));if(o.keys)keyChange(o,{scale:o.scale});}else o.size=Math.min(5,Math.max(.3,n));});
handle(spin,(it,{cx,cy,ev})=>{let a=Math.round(Math.atan2(ev.clientY-cy,ev.clientX-cx)*180/Math.PI+90);if(a>180)a-=360;const snapTo=Math.round(a/45)*45;it.obj.rot=Math.abs(a-snapTo)<4?snapTo:a;});
(function follow(){requestAnimationFrame(follow);const it=window.current;spin.hidden=it?.type!=='layer';sb.style.transform=it?.type==='layer'?`rotate(${it.obj.rot||0}deg)`:'';})();
render();
})();
