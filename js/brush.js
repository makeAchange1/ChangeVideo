// Live sliders with value labels, erase/restore brush and plain-background remover
(()=>{
// ---- Automatic plain-background removal and brush strokes ----
const cache=new WeakMap();
function flood(x,W,H,tol){
  const img=x.getImageData(0,0,W,H),d=img.data,seen=new Uint8Array(W*H),stack=[],t=tol*tol;
  const push=(p,r,g_,b)=>{if(seen[p])return;const i=p*4;if((d[i]-r)**2+(d[i+1]-g_)**2+(d[i+2]-b)**2>t)return;seen[p]=1;stack.push(p,r,g_,b);};
  const seed=p=>push(p,d[p*4],d[p*4+1],d[p*4+2]);
  for(let i=0;i<W;i++){seed(i);seed((H-1)*W+i);}for(let j=0;j<H;j++){seed(j*W);seed(j*W+W-1);}
  while(stack.length){const b=stack.pop(),g_=stack.pop(),r=stack.pop(),p=stack.pop(),px=p%W;d[p*4+3]=0;
    if(px)push(p-1,r,g_,b);if(px<W-1)push(p+1,r,g_,b);if(p>=W)push(p-W,r,g_,b);if(p<W*(H-1))push(p+W,r,g_,b);}
  x.putImageData(img,0,0);
}
window.prepared=(l,v)=>{
  const s=l.bg?cutout(v):v;if(!l.auto&&!l.strokes?.length)return s;
  const W=s.videoWidth||s.naturalWidth||s.width,H=s.videoHeight||s.naturalHeight||s.height;if(!W)return s;
  let o=cache.get(l);if(!o){o={out:document.createElement('canvas'),mask:document.createElement('canvas')};cache.set(l,o);}
  const key=[v.currentTime||0,s===v,l.auto||0,JSON.stringify(l.strokes||[]),v.src].join();
  if(o.key===key)return o.out;o.key=key;
  const k=Math.min(1,960/Math.max(W,H)),w=Math.round(W*k),h=Math.round(H*k),x=o.out.getContext('2d',{willReadFrequently:true}),m=o.mask.getContext('2d');
  o.out.width=o.mask.width=w;o.out.height=o.mask.height=h;x.drawImage(s,0,0,w,h);
  if(l.auto)flood(x,w,h,l.auto);
  if(l.strokes?.length){
    const original=document.createElement('canvas');original.width=w;original.height=h;original.getContext('2d').drawImage(v,0,0,w,h);
    for(const st of l.strokes){
      m.clearRect(0,0,w,h);m.lineCap=m.lineJoin='round';m.lineWidth=st.size*w;m.strokeStyle='#000';m.beginPath();
      st.pts.forEach(([a,b],i)=>i?m.lineTo(a*w,b*h):m.moveTo(a*w,b*h));m.lineTo(st.pts.at(-1)[0]*w+.01,st.pts.at(-1)[1]*h);m.stroke();
      if(st.restore){m.globalCompositeOperation='source-in';m.drawImage(original,0,0);m.globalCompositeOperation='source-over';x.drawImage(o.mask,0,0);}
      else{x.globalCompositeOperation='destination-out';x.drawImage(o.mask,0,0);x.globalCompositeOperation='source-over';}
    }
  }
  return o.out;
};

// ---- Brush tool ----
$('lprops').prepend(mk(`<div class="mb-2"><div class="btn-group btn-group-sm w-100 mb-1"><button type="button" class="btn btn-outline-light" id="b_erase">🧽 Erase</button><button type="button" class="btn btn-outline-light" id="b_restore">🖌 Restore</button><button type="button" class="btn btn-outline-light" id="b_reset">Reset</button></div>
<label>Brush size<input type="range" class="form-range" id="b_size" min="1" max="40" value="10"></label>
<label>Auto remove plain background<input type="range" class="form-range" id="o_auto" min="0" max="100" value="0"></label></div>`));
$('o_auto').onchange=e=>edit(()=>layers[ls].auto=+e.target.value,true);
let mode='',stroke=null;
const stage=$('stage'),ring=mk('<div id="ring" hidden></div>');stage.append(ring);
function setMode(m){mode=mode===m?'':m;for(const n of ['erase','restore'])$('b_'+n).classList.toggle('active',mode===n);ring.hidden=true;
  if(mode){stop();const l=layers[ls];if(l&&(now()<l.start||now()>=l.start+l.dur)){seek(l.start+.01);}$('msg').textContent=`Rub over the selected overlay to ${mode}. Press the button again to finish.`;}}
$('b_erase').onclick=()=>setMode('erase');$('b_restore').onclick=()=>setMode('restore');
$('b_reset').onclick=()=>edit(()=>{delete layers[ls].strokes;layers[ls].auto=0;},true);
function view(){const r=c.getBoundingClientRect(),s=Math.min(r.width/c.width,r.height/c.height);return {s,left:r.left+(r.width-c.width*s)/2,top:r.top+(r.height-c.height*s)/2};}
// Pointer position -> position inside the overlay's own picture (undoes move, scale, rotation, mirror and crop)
function local(e,l){
  const v=view(),m=lm[l.s].el,a=at(l,now()),cr=l.crop||[0,0,0,0],W=m.videoWidth||m.naturalWidth,H=m.videoHeight||m.naturalHeight;
  const w=c.width*a.scale/100,h=w*H*(1-cr[1]-cr[3])/(W*(1-cr[0]-cr[2])),dx=(e.clientX-v.left)/v.s-a.x*c.width,dy=(e.clientY-v.top)/v.s-a.y*c.height,r=-(l.rot||0)*Math.PI/180;
  const px=(dx*Math.cos(r)-dy*Math.sin(r))*(l.flip?-1:1),py=dx*Math.sin(r)+dy*Math.cos(r);
  return {u:cr[0]+(px/w+.5)*(1-cr[0]-cr[2]),v:cr[1]+(py/h+.5)*(1-cr[1]-cr[3]),brush:$('b_size').value/100,screen:w*v.s/(1-cr[0]-cr[2])};
}
function cursor(e){const p=local(e,layers[ls]),s=stage.getBoundingClientRect(),d=p.brush*p.screen;ring.hidden=false;
  Object.assign(ring.style,{width:d+'px',height:d+'px',left:e.clientX-s.left-d/2+'px',top:e.clientY-s.top-d/2+'px'});return p;}
const take=(type,fn)=>stage.addEventListener(type,e=>{if(!mode||!layers[ls]||e.target!==c||$('ui').disabled)return;e.stopPropagation();e.preventDefault();fn(e);},true);
take('pointerdown',e=>{c.setPointerCapture(e.pointerId);const p=cursor(e),l=layers[ls];past.push(snap());future=[];stroke={size:p.brush,restore:mode==='restore',pts:[[p.u,p.v]]};(l.strokes||(l.strokes=[])).push(stroke);});
take('pointermove',e=>{const p=cursor(e);if(stroke)stroke.pts.push([p.u,p.v]);});
for(const t of ['pointerup','pointercancel'])take(t,()=>{stroke=null;render();});

// ---- Live sliders ----
const UNIT={p_speed:'×',p_fade:'s',sil_db:'',h_hue:'°',a_hue:'°',a_start:'s',a_dur:'s',a_blur:' px',pitch:' st',c_angle:'°',tr_dur:'s',p_rot:'°',p_flip:'',l_start:'s',l_dur:'s',o_rot:'°',o_tol:'',o_auto:'',gate:'',bass:' dB',mid:' dB',treble:' dB',cv_shadows:'',cv_mids:'',cv_highs:''};
const text=(i,n)=>{const id=i.id;if(id==='p_vol'||id==='mvol')return Math.round(n*100)+'%';if(id==='gate')return Math.round(n*1000)/10+'%';return +(+n).toFixed(2)+(UNIT[id]??'%');};
window.relabel=()=>labels();function labels(){
  for(const i of $('fx').querySelectorAll('input[type=range]')){
    let s=i.nextElementSibling;if(!s?.classList.contains('scale'))i.after(s=mk('<span class="scale"><small></small><b></b><small></small></span>'));
    s.children[0].textContent=text(i,i.min);s.children[1].textContent=text(i,i.value);s.children[2].textContent=text(i,i.max);
  }
}
let live=null;
const apply=()=>{if(!live||!live.pending)return;live.pending=false;const {i,len}=live,v=i.value;i.onchange?.({target:i});past.length=Math.min(past.length,len+1);i.value=v;labels();};
$('fx').addEventListener('input',e=>{const i=e.target;if(i.type!=='range')return;labels();
  if(!i.onchange)return;if(!live||live.i!==i)live={i,len:past.length};if(!live.pending){live.pending=true;requestAnimationFrame(apply);}});
$('fx').addEventListener('change',e=>{if(live&&e.target===live.i){e.stopPropagation();apply();live=null;}},true);
const before_=render;render=function(){before_();const l=layers[ls];if(l&&!live)$('o_auto').value=l.auto||0;labels();};
render();
})();
