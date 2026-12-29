// Resume where you left off, preview text animations, and stop sliders changing while scrolling
(()=>{
// ---- Sliders on touchscreens: only a sideways drag changes the value ----
let touch=null;
const isRange=n=>n?.type==='range'&&n.id!=='seek';
addEventListener('touchstart',e=>{const t=e.touches[0];touch=isRange(e.target)&&e.touches.length===1?{el:e.target,x:t.clientX,y:t.clientY,value:e.target.value,mode:''}:null;},{capture:true,passive:true});
addEventListener('touchmove',e=>{
  if(!touch||touch.mode)return;const t=e.touches[0],dx=Math.abs(t.clientX-touch.x),dy=Math.abs(t.clientY-touch.y);
  if(Math.hypot(dx,dy)>8)touch.mode=dx>dy*1.3?'slide':'scroll';
},{capture:true,passive:true});
for(const type of ['input','change'])addEventListener(type,e=>{
  if(touch&&e.target===touch.el&&touch.mode!=='slide'){touch.el.value=touch.value;e.stopImmediatePropagation();}},true);
for(const type of ['touchend','touchcancel'])addEventListener(type,()=>{const g_=touch;if(!g_)return;
  if(g_.mode!=='slide')g_.el.value=g_.value;setTimeout(()=>{if(touch===g_){if(g_.mode!=='slide'){g_.el.value=g_.value;window.relabel?.();}touch=null;}},80);},{capture:true,passive:true});

// ---- Animation preview on the monitor (never exported) ----
let preview=null;
const showing=kind=>preview&&preview.kind===kind&&playing!==true&&!busyFast&&!rec&&performance.now()<preview.until;
const baseTitles=window.drawTitles,baseCaption=window.drawCaption;
// Draws text with the chosen animation by borrowing the normal title renderer
function sample(o){const all=titles,t=now();titles=[{...o,start:t-(performance.now()-preview.from)/1000%1.6,dur:1e4}];try{baseTitles();}finally{titles=all;}}
window.drawTitles=()=>{
  if(!showing('title'))return baseTitles();
  const one=preview.target,list=one?[one]:titles.filter(o=>now()>=o.start&&now()<o.start+o.dur);
  const all=titles;titles=all.filter(o=>!list.includes(o));try{baseTitles();}finally{titles=all;}
  (list.length?list:[{text:$('t_text').value||'Your title',x:.5,y:.6}]).forEach(o=>sample({...o,anim:preview.anim}));
};
window.drawCaption=()=>{
  if(!showing('cap'))return baseCaption();
  sample({text:$('cap').value||'Your caption',x:capBox.x,y:capBox.y??+$('cpos').value,size:capBox.size*16/18,anim:preview.anim});
};
const play=(kind,anim)=>{stop();preview={kind,anim,target:window.current?.type==='title'?window.current.obj:null,from:performance.now(),until:performance.now()+3200};
  $('msg').textContent=clips.length?'Previewing the animation.':'Import a video to preview the animation.';
  if(matchMedia('(max-width:699px)').matches)$('mon').scrollIntoView({block:'start'});};
$('c_anim').addEventListener('change',e=>play('cap',e.target.value));
$('t_anim').addEventListener('change',e=>play('title',e.target.value));

// ---- Resume where you left off ----
const KEY='cv-session';
const VALUES=['bass','mid','treble','gate','rev','pitch','br','codec','t_anim','asfmt','zoom','sil_db','b_size'],BOXES=['nr','comp','limit','duck','ai','v_all'];
let ready=false,timer;
function remember(){
  if(!ready||busyFast||rec)return;
  const data={t:now(),sel,ls,tool:document.querySelector('#rail .active')?.dataset.id,scroll:$('scroll').scrollLeft,
    values:Object.fromEntries(VALUES.map(i=>[i,$(i)?.value])),boxes:Object.fromEntries(BOXES.map(i=>[i,$(i)?.checked]))};
  try{localStorage.setItem(KEY,JSON.stringify(data));}catch{}
}
// Save the project shortly after any change, not only every few seconds
const soon=()=>{if(!ready)return;clearTimeout(timer);timer=setTimeout(()=>{remember();save();},400);};
const baseRender=render;render=function(){baseRender();soon();};
for(const type of ['change','pointerup','keyup','click'])addEventListener(type,soon);
addEventListener('pagehide',()=>{remember();if(ready)save();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){remember();if(ready)save();}});
setInterval(remember,1000);
window.restored.then(()=>{
  let s;try{s=JSON.parse(localStorage.getItem(KEY));}catch{}
  if(s){
    for(const [i,v] of Object.entries(s.values||{}))if($(i)&&v!=null)$(i).value=v;
    for(const [i,v] of Object.entries(s.boxes||{}))if($(i))$(i).checked=!!v;
    $('zoom').dispatchEvent(new Event('input'));
    if(clips.length){sel=Math.min(s.sel||0,clips.length-1);ls=Math.min(s.ls||0,Math.max(0,layers.length-1));picked=new Set([sel]);seek(Math.min(s.t||0,total()));render();$('scroll').scrollLeft=s.scroll||0;}
    if(s.tool)document.querySelector(`#rail [data-id=${s.tool}]`)?.click();
    // audio effects need the audio engine, which browsers only start after a tap
    if($('limit').checked||+$('rev').value||+$('pitch').value||$('ai').checked)addEventListener('pointerdown',()=>$($('ai').checked?'ai':'rev').dispatchEvent(new Event('change')),{once:true});
  }
  ready=true;window.relabel?.();
});
})();
