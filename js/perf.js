// Touch reordering, multi-select and a lighter editing preview
(()=>{
const tl=$('tl'),touch=matchMedia('(pointer:coarse)').matches;
let from=null,to=null,timer,held=false,x0,y0;
const index=n=>{const b=n?.closest?.('#tl>button');return b?[...tl.children].indexOf(b):null;};
const reset=()=>{clearTimeout(timer);[...tl.children].forEach(b=>b.style.outline='');from=to=null;};
tl.addEventListener('pointerdown',e=>{
  held=false;if(e.pointerType==='mouse'||e.target.tagName==='SPAN')return;
  reset();from=index(e.target);x0=e.clientX;y0=e.clientY;
  timer=setTimeout(()=>{if(from===null)return;held=true;tl.children[from].style.outline='3px dashed #ffc107';navigator.vibrate?.(30);$('msg').textContent='Slide to a new position, then lift your finger.';},350);
});
addEventListener('pointermove',e=>{
  if(from===null)return;
  if(!held){if(Math.hypot(e.clientX-x0,e.clientY-y0)>10)reset();return;}
  const i=index(document.elementFromPoint(e.clientX,e.clientY));
  [...tl.children].forEach((b,n)=>{if(n!==from)b.style.outline=n===i?'3px solid #fff':'';});to=i;
});
addEventListener('pointerup',()=>{
  const a=from,b=to,moved=held;reset();
  if(moved&&a!==null&&b!==null&&a!==b)edit(()=>{clips.splice(b,0,...clips.splice(a,1));sel=b;});
});
addEventListener('pointercancel',reset);
tl.addEventListener('touchmove',e=>{if(held)e.preventDefault();},{passive:false});
tl.addEventListener('click',e=>{if(held){held=false;e.stopPropagation();e.preventDefault();}},true);
tl.addEventListener('contextmenu',e=>e.preventDefault());
tl.style.cssText+=';user-select:none;-webkit-user-select:none;-webkit-touch-callout:none';

const multi=mk('<button class="btn btn-sm btn-outline-light" aria-pressed="false">☑ Multi-select</button>');
$('all').after(multi);
multi.onclick=()=>{window.multi=!window.multi;multi.classList.toggle('active',window.multi);multi.setAttribute('aria-pressed',window.multi);};

const inner=render;
render=function(){inner();if(touch)[...tl.children].forEach(b=>b.draggable=false);};

// Preview at reduced size while editing; export at the chosen resolution
const fit=full=>{const a=+$('ar').value,r=full?+$('res').value:Math.min(+$('res').value,touch?480:720);
  const w=Math.round(r*Math.max(1,a)/2)*2,h=Math.round(r*Math.max(1,1/a)/2)*2;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}};
size=()=>fit(false);$('ar').onchange=$('res').onchange=size;
document.querySelector('header').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&/export/i.test(b.textContent)&&!$('ui').disabled&&clips.length)fit(true);},true);
new MutationObserver(()=>{if(!$('ui').disabled)fit(false);}).observe($('ui'),{attributeFilter:['disabled']});
size();render();
})();
