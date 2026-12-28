// Timeline zoom with ruler and playhead, plus direct manipulation on the preview
(()=>{
// ---- Timeline ----
const panel=$('time-panel'),scroll=mk('<div id="scroll"></div>'),inner=mk('<div id="inner"><div id="ruler"></div><div id="head"></div></div>');
panel.style.overflowX='';scroll.append(inner);panel.querySelector('.track').before(scroll);
panel.querySelectorAll(':scope>.track').forEach(t=>inner.append(t));
const ruler=inner.firstChild,line=ruler.nextSibling,zoom=$('zoom');
zoom.max=20;
const lane=()=>inner.clientWidth-30;
function marks(){
  const T=total(),px=lane()/(T||1),step=[.1,.5,1,2,5,10,30,60,300].find(s=>s*px>=60)||600;
  ruler.replaceChildren();
  for(let t=0;T&&t<T;t+=step){const m=mk('<span></span>');m.style.left=t*px+'px';m.textContent=+t.toFixed(1)+'s';ruler.append(m);}
}
function setZoom(z){
  z=Math.min(20,Math.max(1,z));zoom.value=z;inner.style.width=z*100+'%';marks();
  scroll.scrollLeft=30+lane()*now()/(total()||1)-scroll.clientWidth/2;
}
zoom.oninput=()=>setZoom(+zoom.value);
scroll.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();setZoom(+zoom.value*(e.deltaY<0?1.2:1/1.2));}},{passive:false});
const scrub=e=>{const x=e.clientX-ruler.getBoundingClientRect().left;stop();seek(Math.max(0,Math.min(1,x/lane()))*total());};
ruler.onpointerdown=e=>{ruler.setPointerCapture(e.pointerId);scrub(e);ruler.onpointermove=scrub;};
ruler.onpointerup=ruler.onpointercancel=()=>ruler.onpointermove=null;
new ResizeObserver(marks).observe(scroll);
const before_=render;render=function(){before_();marks();};

// ---- Preview ----
const sel_=mk('<div id="selbox" hidden></div>');$('stage').append(sel_);
let picked_=null,drag=null,pinch=null,lastTap=0;const points=new Map();
const tool=id=>document.querySelector(`#rail [data-id=${id}]`)?.click();
// Picture area inside the element (the canvas may be letterboxed)
function view(){const r=c.getBoundingClientRect(),s=Math.min(r.width/c.width,r.height/c.height);return {s,left:r.left+(r.width-c.width*s)/2,top:r.top+(r.height-c.height*s)/2};}
const textBox=(text,x,y,size,base)=>{const f=c.height/base*size;g.font=`bold ${f}px sans-serif`;return {x:x*c.width,y:y*c.height-f*.35,w:g.measureText(text).width+12,h:f*1.3};};
// Everything visible at the playhead, topmost first
function items(){
  const t=now(),out=[];
  if($('cap').value)out.push({type:'cap',obj:capBox,box:()=>textBox($('cap').value,capBox.x,capBox.y??+$('cpos').value,capBox.size,18)});
  [...titles].reverse().forEach(o=>{if(t>=o.start&&t<o.start+o.dur)out.push({type:'title',obj:o,box:()=>textBox(o.text,o.x??.5,o.y??.8,o.size??1,16)});});
  for(let i=layers.length-1;i>=0;i--){const l=layers[i],m=lm[l.s];if(m.audio||l.hide||l.lock||t<l.start||t>=l.start+l.dur)continue;
    out.push({type:'layer',obj:l,i,box:()=>{const a=at(l,now()),v=m.el,w=c.width*a.scale/100;const cr=l.crop||[0,0,0,0];return {x:a.x*c.width,y:a.y*c.height,w,h:w*(v.videoHeight||v.naturalHeight)*(1-cr[1]-cr[3])/((v.videoWidth||v.naturalWidth)*(1-cr[0]-cr[2]))};}});}
  return out;
}
const point=e=>{const v=view();return {x:(e.clientX-v.left)/v.s,y:(e.clientY-v.top)/v.s};};
const inside=(p,b)=>Math.abs(p.x-b.x)<=b.w/2&&Math.abs(p.y-b.y)<=b.h/2;
function choose(it){
  picked_=it;if(!it)return;
  if(it.type==='layer'){ls=it.i;render();tool('layer');}else tool('text');
}
function position(it){
  const o=it.obj;
  if(it.type==='layer')return at(o,now());
  return {x:o.x??.5,y:o.y??(it.type==='cap'?+$('cpos').value:.8)};
}
function move(it,x,y){
  const o=it.obj;x=Math.min(1,Math.max(0,x));y=Math.min(1,Math.max(0,y));
  if(Math.abs(x-.5)<.015)x=.5;if(Math.abs(y-.5)<.015)y=.5;
  o.x=x;o.y=y;if(o.keys)keyChange(o,{x,y});
}
const sizeOf=it=>it.type==='layer'?at(it.obj,now()).scale:it.obj.size??1;
function resize(it,v){
  const o=it.obj;
  if(it.type!=='layer'){o.size=Math.min(5,Math.max(.3,v));return;}
  o.scale=Math.min(300,Math.max(5,v));if(o.keys)keyChange(o,{scale:o.scale});
}
const record=()=>{past.push(snap());future=[];};
c.onpointerdown=e=>{
  if($('ui').disabled)return;
  c.setPointerCapture(e.pointerId);points.set(e.pointerId,e);
  if(points.size===2&&picked_){const [a,b]=[...points.values()];if(!drag?.moved)record();pinch={d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),size:sizeOf(picked_)};drag=null;return;}
  const p=point(e),it=items().find(i=>inside(p,i.box()));
  if(it){stop();choose(it);const at_=position(it);drag={it,dx:at_.x-p.x/c.width,dy:at_.y-p.y/c.height,x:e.clientX,y:e.clientY,moved:false};}
  else{picked_=null;drag={it:null,x:e.clientX,y:e.clientY,moved:false};}
};
c.onpointermove=e=>{
  if(!points.has(e.pointerId)){c.style.cursor=items().some(i=>inside(point(e),i.box()))?'move':'pointer';return;}
  points.set(e.pointerId,e);
  if(pinch&&points.size===2){const [a,b]=[...points.values()];resize(picked_,pinch.size*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.d);return;}
  if(!drag||!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
  if(drag.it){if(!drag.moved)record();const p=point(e);move(drag.it,p.x/c.width+drag.dx,p.y/c.height+drag.dy);}
  drag.moved=true;
};
c.onpointerup=c.onpointercancel=e=>{
  points.delete(e.pointerId);
  if(pinch){if(!points.size){pinch=null;render();}return;}
  if(!drag)return;const {it,moved}=drag;drag=null;
  if(e.type==='pointercancel')return;
  if(moved){render();return;}
  if(!it){toggle();return;}
  if(Date.now()-lastTap<350&&it.type!=='layer')rename(it);
  lastTap=Date.now();
};
c.addEventListener('wheel',e=>{if(!picked_||$('ui').disabled)return;e.preventDefault();record();resize(picked_,sizeOf(picked_)*(e.deltaY<0?1.08:1/1.08));render();},{passive:false});
// Double-tap text to edit it in place
function rename(it){
  const input=mk('<input class="form-control" id="inline" aria-label="Edit text">');
  input.value=it.type==='cap'?$('cap').value:it.obj.text;$('stage').append(input);input.focus();
  input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')input.blur();if(e.key==='Escape'){input.value='';input.blur();}};
  input.onblur=()=>{const v=input.value.trim();input.remove();if(!v)return;
    if(it.type==='cap')$('cap').value=v;else{record();it.obj.text=v;render();}};
}
$('cpos').addEventListener('change',()=>{capBox.y=null;});
// Selection outline is a separate element so it never appears in the export
(function outline(){
  requestAnimationFrame(outline);
  const T=total();line.style.left=30+lane()*(T?now()/T:0)+'px';
  if(playing===true){const x=line.offsetLeft;if(x<scroll.scrollLeft||x>scroll.scrollLeft+scroll.clientWidth-40)scroll.scrollLeft=x-40;}
  const it=picked_&&items().find(i=>i.obj===picked_.obj);
  window.current=it;sel_.hidden=!it||playing===true||$('ui').disabled;if(sel_.hidden)return;
  const b=it.box(),v=view(),st=$('stage').getBoundingClientRect();
  Object.assign(sel_.style,{left:v.left-st.left+(b.x-b.w/2)*v.s+'px',top:v.top-st.top+(b.y-b.h/2)*v.s+'px',width:b.w*v.s+'px',height:b.h*v.s+'px'});
})();
$('msg').textContent='Tap the preview to play. Drag text or overlays to move them, pinch or scroll to resize, double-tap text to edit.';
render();
})();
