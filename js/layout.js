// Tool bar layout: one set of controls at a time. Moves existing elements, so their behaviour is unchanged.
(()=>{
const drawer=$('fx'),head=drawer.querySelector('h2');
const tools=[
  ['media','🎞','Media',['files','over']],
  ['clip','✂','Clip',['props']],
  ['layer','🖼','Overlay',['lprops']],
  ['text','T','Text',['cap','t_add','cc']],
  ['audio','♫','Audio',['song','mvol','m_q','nr']],
  ['color','🎨','Colour',['cv_mids']],
  ['export','⬆','Settings',['ar']]];
const section=id=>$(id).closest('details')||$(id).closest('label');
const rail=mk('<nav id="rail" aria-label="Tools"></nav>');
function open(tool){
  for(const n of drawer.querySelectorAll(':scope>[data-tool]'))n.classList.toggle('show',n.dataset.tool===tool);
  for(const b of rail.children){const on=b.dataset.id===tool;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on);if(on)head.textContent=b.dataset.name;}
}
for(const [id,icon,name,ids] of tools){
  for(const n of new Set(ids.map(section))){n.dataset.tool=id;if(n.matches('details'))n.open=true;drawer.append(n);}
  const b=mk(`<button type="button" data-id="${id}" data-name="${name}"><i aria-hidden="true">${icon}</i>${name}</button>`);b.onclick=()=>open(id);rail.append(b);
}
$('prj').remove();$('ui').prepend(rail);
// Playback controls belong under the preview
$('mon').querySelector('.bar').before($('seek'));
// Selecting something on the timeline opens its controls
$('tl').addEventListener('click',()=>open('clip'),true);
$('v2').addEventListener('click',()=>open('layer'),true);
open('media');
})();
