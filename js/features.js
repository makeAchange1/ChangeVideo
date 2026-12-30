// Auto-save, transitions, titles, drag-to-trim, zoom and green screen
const mk=h=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild;};
$('props').append(mk('<label>Transition in<select class="form-select form-select-sm" id="tr"><option value="">None</option><option value="cross">Crossfade</option><option value="wipe">Wipe</option><option value="slide">Slide</option></select></label>'));
$('tr').onchange=e=>edit(()=>picked.forEach(i=>clips[i].tr=e.target.value),true);
$('lprops').prepend(mk('<label><input type="checkbox" id="key"> Green screen</label>'));
$('key').onchange=e=>edit(()=>layers[ls].key=e.target.checked,true);
$('fx').append(mk('<details><summary>Timed titles</summary><input class="form-control form-control-sm" id="t_text" placeholder="Title or subtitle"><label>Seconds<input class="form-control form-control-sm" type="number" id="t_dur" value="3" min="0.5" step="0.5"></label><button class="btn btn-sm btn-primary" id="t_add">Add at playhead</button><div id="t_list"></div></details>'));
$('t_add').onclick=()=>{const text=$('t_text').value.trim();if(text)edit(()=>titles.push({text,start:now(),dur:Math.max(.5,+$('t_dur').value||3)}),true);};
$('time-panel').style.overflowX='auto';
$('time-panel').querySelector('.bar').append(mk('<label>Zoom <input type="range" id="zoom" min="1" max="10" step="0.5" value="1"></label>'),mk('<button class="btn btn-sm btn-outline-light" id="fresh">New project</button>'));
$('zoom').oninput=e=>document.querySelectorAll('.track,#seek').forEach(n=>n.style.width=e.target.value*100+'%');

// Transitions blend the last frame of the previous clip into the next one
const last=document.createElement('canvas'),held=document.createElement('canvas');let shown=0;
const copy=(to,from)=>{to.width=from.width;to.height=from.height;to.getContext('2d').drawImage(from,0,0);};
function trans(){
  const k=clips[cur],p=(el().currentTime-k.in)/k.speed/Math.min(.8,len(k));
  if(cur!==shown){copy(held,last);shown=cur;}
  if(k.tr&&cur>0&&p>=0&&p<1&&held.width){
    g.save();
    if(k.tr==='cross'){g.globalAlpha=1-p;g.drawImage(held,0,0,c.width,c.height);}
    else if(k.tr==='slide')g.drawImage(held,-p*c.width,0,c.width,c.height);
    else{g.beginPath();g.rect(p*c.width,0,c.width,c.height);g.clip();g.drawImage(held,0,0,c.width,c.height);}
    g.restore();
  }else if(!el().seeking)copy(last,c);
}
function keyOut(){
  const d=og.getImageData(0,0,off.width,off.height),a=d.data;
  for(let i=0;i<a.length;i+=4)if(a[i+1]>90&&a[i+1]>a[i]*1.4&&a[i+1]>a[i+2]*1.4)a[i+3]=0;
  og.putImageData(d,0,0);
}
function drawTitles(){
  const t=now();g.font=`bold ${c.height/16}px sans-serif`;g.textAlign='center';g.lineWidth=4;g.strokeStyle='#000';g.fillStyle='#fff';
  for(const x of titles)if(t>=x.start&&t<x.start+x.dur){g.font=`bold ${c.height/16*(x.size??1)}px sans-serif`;const px=c.width*(x.x??.5),py=c.height*(x.y??.8);g.strokeText(x.text,px,py);g.fillText(x.text,px,py);}
}
function trim(e,i,side){
  e.preventDefault();e.stopPropagation();e.target.parentNode.draggable=false;stop();
  const k=clips[i],x=e.clientX,orig=k[side],pps=$('tl').clientWidth/total(),before_=snap(),head=cur===i?el().currentTime:-1e9,max=media[k.m].el.duration;
  const move=ev=>{let v=Math.round((orig+(ev.clientX-x)/pps*k.speed)*10)/10;
    if(cur===i&&Math.abs(v-head)*pps/k.speed<10)v=head;
    k[side]=side==='in'?Math.max(0,Math.min(v,k.out-.1)):Math.min(max,Math.max(v,k.in+.1));$('msg').textContent=`${side==='in'?'Start':'End'}: ${k[side].toFixed(1)}s`;};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
    if(k[side]!==orig){past.push(before_);future=[];}seek(before(i));render();};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
}
const baseRender=render;
render=function(){
  baseRender();
  [...$('tl').children].forEach((b,i)=>{b.style.position='relative';
    for(const [side,edge] of [['in','left'],['out','right']]){const h=mk('<span></span>');h.style.cssText=`position:absolute;top:0;bottom:0;${edge}:0;width:8px;background:#fff8;cursor:ew-resize;touch-action:none`;
      h.onpointerdown=e=>trim(e,i,side);h.onclick=e=>e.stopPropagation();b.append(h);}});
  if(clips[sel])$('tr').value=clips[sel].tr||'';
  $('key').checked=!!layers[ls]?.key;
  $('t_list').replaceChildren(...titles.map((x,i)=>{const b=mk('<button class="btn btn-sm btn-outline-danger w-100 mt-1"></button>');b.textContent=`✕ ${x.start.toFixed(1)}s  ${x.text}`;b.onclick=()=>edit(()=>titles.splice(i,1),true);return b;}));
};

// Auto-save to this browser (IndexedDB)
const SET=['cap','cpos','ar','res','fps','mvol'];let song=null,saved='';
$('song').addEventListener('change',e=>{song=e.target.files[0]||song;});
const db=new Promise((ok,no)=>{const r=indexedDB.open('changevideo',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
const tx=async(mode,fn)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('p',mode),r=fn(t.objectStore('p'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error);});};
const element=(file,tag)=>new Promise((ok,no)=>{const n=document.createElement(tag);n.playsInline=true;n[tag==='img'?'onload':'onloadeddata']=()=>ok(n);n.onerror=no;n.src=URL.createObjectURL(file);});
async function save(){
  const settings=SET.map(i=>$(i).value),state=snap(),sig=state+settings+media.length+lm.length+(song?.name||'');
  if(rec||sig===saved)return;
  try{await tx('readwrite',s=>s.put({past:past.slice(-50),future:future.slice(-50),state,settings,song,lut,media:media.map(m=>m.file),lm:lm.map(m=>m.file)},'now'));saved=sig;}
  catch{$('msg').textContent='Auto-save failed. The browser may be out of storage space.';}
}
async function restore(){
  const p=await tx('readonly',s=>s.get('now'));if(!p)return;
  for(const f of p.media)media.push({el:await element(f,'video'),name:f.name,file:f});
  for(const f of p.lm){const img=f.type.startsWith('image/');lm.push({el:await element(f,img?'img':'video'),name:f.name,file:f,img,audio:f.type.startsWith('audio/')});}
  SET.forEach((id,i)=>$(id).value=p.settings[i]);size();
  if(p.song){song=p.song;music.src=URL.createObjectURL(song);$('a1').textContent=song.name;}
  lut=p.lut||null;past=p.past||[];future=p.future||[];load(p.state);sel=cur=0;picked=new Set([0]);seek(0);render();$('msg').textContent='Your last project was restored.';
}
$('fresh').onclick=async e=>{const b=e.target;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Click again to erase';return;}
  clearInterval(timer);await tx('readwrite',s=>s.delete('now'));location.reload();};
let timer;$('ui').disabled=true;render();
window.restored=restore().then(()=>{timer=setInterval(save,3000);}).catch(()=>{$('msg').textContent='Could not restore the saved project, so auto-save is off. Use New project to reset.';}).finally(()=>$('ui').disabled=false);
