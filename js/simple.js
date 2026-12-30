// Simple layout: one category of controls at a time, a short timeline bar, and a slide-up panel on phones
(()=>{
const drawer=$('fx'),rail=$('rail');
const names={media:'Media',clip:'Edit',layer:'Overlay',text:'Text',audio:'Audio',color:'Filters',export:'Project'};
for(const b of rail.children){const n=names[b.dataset.id];b.dataset.name=n;b.lastChild.textContent=n;}
// The smallest element that holds a control together with its caption
const unit=id=>{const n=$(id);return n?n.closest('label')||n:null;};
const parent=id=>$(id)?.parentNode,near=(id,sel)=>$(id)?.closest(sel);
const overlayBox=unit('o_rot').parentNode,presets=overlayBox.firstElementChild;
const PLAN={
  media:[['Import',[unit('files'),unit('over'),parent('logo_add')]],['Stock',[near('st_go','details')]],['Stickers',[parent('shapes')]]],
  clip:[['Basic',['p_in','p_out','p_speed','p_vol','p_fade']],['Transition',['tr','tr_dur']],
    ['Crop',['v_c0','v_c1','v_c2','v_c3','v_fill','v_all','p_rot','p_flip','c_angle','c_zoom']],
    ['Magic',['freeze','reverse','ramp','reframe','reframe_off','scenes','silence','sil_db','detach']],
    ['Effects',['fx_temp','fx_tint','fx_expo','fx_blur','fx_sharp','fx_vig','fx_grain','fx_pix','fx_glitch']],
    ['Mask',['k_mask','k_msize','k_mfeather','k_manim','k_minv']],['Keyframes',['ck_add','ck_clear','ck_info']],
    ['Text edit',['words_go','words_um','words_cut','words']],
    ['Advanced',['slip_b','slip_f','slide_b','slide_f','grp','ungrp','v_hide','v_mute','v_lock','sh_preset','sh_code','sh_apply']]],
  layer:[['Position',[presets,'l_scale','o_rot','l_op',parent('s_l')]],['Cutout',[parent('b_erase'),'b_size','o_auto','o_bg',parent('o_col'),'o_tol','o_soft','key','l_spill']],
    ['Crop & mask',['o_c0','o_c1','o_c2','o_c3','l_mask','l_msize','l_feather','l_inv','l_blend']],['Timing',['l_start','l_dur','k_add','k_clear','l_ease']],
    ['More',['l_hide','l_mute','l_lock','logo_save','l_del']]],
  text:[['Caption',['cap','c_anim','cpos']],['Titles',['t_text','t_dur','t_anim','t_add','t_list']],['Style',['font','tcol','ecol','fontfile']],['Auto captions',['cc_lang','cc','srt','vtt']]],
  audio:[['Music',['song','mvol',near('m_q','details')]],['Voice',[parent('tts_go'),'micsel']],['Clean up',['nr','ai','gate','comp','limit','duck']],
    ['Sound FX',['bass','mid','treble','rev','pitch']],['Mixer',['v1vol','v1pan','mpan','lvol','lpan']]],
  color:[['Adjust',['p_bright','p_contrast','p_sat']],['Curves & LUT',['cv_shadows','cv_mids','cv_highs','lutfile','lut_off']],
    ['Colour wheels',[parent('w_reset')&&near('w_lift','figure').parentNode,'w_reset','h_band','h_hue','h_sat','h_lit']],['Layers',['a_add','a_del','a_start','a_dur','a_bright','a_contrast','a_sat','a_hue','a_blur']]],
  export:[['Export',['ar','res','fps','fmt','br','codec','asfmt','as_go']],['Projects',[parent('pname'),parent('plist'),'pexport','pimport','store_info']],
    ['Templates',[parent('tp_name'),parent('tp_list'),'tp_export','tp_import']],['Shortcuts',[...document.querySelectorAll('[data-key]')].map(n=>n.parentNode)]]
};
// Clip and overlay controls stay inside their fieldsets so they are disabled when nothing is selected
const HOST={clip:$('props'),layer:$('lprops')};
for(const [tool,groups] of Object.entries(PLAN)){
  const old=[...drawer.querySelectorAll(`:scope>[data-tool=${tool}]`)];
  const box=mk(`<div data-tool="${tool}"><div class="chips" role="tablist"></div></div>`),host=HOST[tool]||box,chips=box.firstChild;
  drawer.append(box);if(HOST[tool])box.append(host);
  const add=(name,items)=>{
    const panel=mk('<div class="grp"></div>');
    for(const it of items){const n=typeof it==='string'?unit(it):it;if(n)panel.append(n);}
    if(!panel.children.length)return;
    const chip=mk(`<button type="button" role="tab">${name}</button>`);
    chip.onclick=()=>{for(const c_ of chips.children)c_.classList.toggle('on',c_===chip);for(const p of box.querySelectorAll('.grp'))p.classList.toggle('on',p===panel);drawer.scrollTop=0;};
    chips.append(chip);host.append(panel);
  };
  for(const [name,items] of groups)add(name,items);
  // anything not listed above is still reachable
  const left=old.flatMap(o=>[...o.querySelectorAll('input,select,button,textarea')]).filter(n=>!box.contains(n)&&!n.closest('.grp'));
  if(left.length)add('Other',left.map(n=>n.closest('label')||n));
  old.forEach(o=>{if(!box.contains(o))o.remove();});chips.firstChild?.click();
}
$('lprops').addEventListener('click',overlayBox.onclick);
// drop headings and wrappers left empty after the controls moved
for(const host of Object.values(HOST))for(const n of [...host.children])if(!n.matches('.grp,legend,[id]')&&!n.querySelector('[id]'))n.remove();

// ---- Short timeline bar ----
const bar=$('time-panel').querySelector('.bar'),extra=mk('<div id="extra" hidden></div>');
const addBtn=mk('<button type="button" class="btn btn-sm btn-primary">＋ Add</button>'),more=mk('<button type="button" class="btn btn-sm btn-outline-light" aria-expanded="false">⋯ More</button>');
addBtn.onclick=()=>$('files').click();more.onclick=()=>{extra.hidden=!extra.hidden;more.setAttribute('aria-expanded',!extra.hidden);more.classList.toggle('active',!extra.hidden);};
const main=['split','del','dup'].map($);const rest=[...bar.children].filter(n=>!main.includes(n));
bar.prepend(addBtn,...main);bar.append(more);extra.append(...rest);bar.after(extra);
main[0].innerHTML='✂ Split';main[1].innerHTML='🗑 Delete';main[2].innerHTML='⧉ Copy';
$('empty').textContent='＋ Add your videos';

// ---- Phones: the panel slides up over the bottom and can be closed ----
const close=mk('<button type="button" id="sheet_close" aria-label="Close panel">✓ Done</button>');drawer.prepend(close);
const sheet=open=>document.body.classList.toggle('sheet-open',open);close.onclick=()=>sheet(false);
let last='';rail.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!e.isTrusted)return;
  const same=b.dataset.id===last&&document.body.classList.contains('sheet-open');last=b.dataset.id;sheet(!same);},true);
new MutationObserver(()=>{if(drawer.classList.contains('tour-on'))sheet(true);}).observe(drawer,{attributeFilter:['class']});
document.querySelector('#rail .active')?.click();window.relabel?.();
})();
