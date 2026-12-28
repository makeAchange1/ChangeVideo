// Track controls, markers, frame step, clip transform, effects, split screen, subtitles and export options
(()=>{
const range=(id,n,min,max,v)=>`<label>${n}<input type="range" class="form-range" id="${id}" min="${min}" max="${max}" value="${v}"></label>`;
const check=(id,n)=>`<label class="d-inline-block me-2"><input type="checkbox" id="${id}"> ${n}</label>`;
const btn=(id,t)=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" id="${id}">${t}</button>`;
const sel_=(id,n,o)=>`<label>${n}<select class="form-select form-select-sm" id="${id}">${o.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
const clipEdit=fn=>edit(()=>picked.forEach(i=>fn(clips[i])),true),layerEdit=fn=>edit(()=>fn(layers[ls]),true);

// Clip: free rotation, scale and effects
const FX={temp:['Temperature',-100,100],tint:['Tint',-100,100],expo:['Exposure',-100,100],blur:['Blur',0,100],sharp:['Sharpen',0,100],vig:['Vignette',0,100],grain:['Grain',0,100],pix:['Pixelate',0,100],glitch:['Glitch',0,100]};
$('props').append(mk(`<div>${range('c_angle','Free rotation',-180,180,0)}${range('c_zoom','Scale',10,300,100)}<b>Effects</b>${Object.entries(FX).map(([k,[n,a,b]])=>range('fx_'+k,n,a,b,0)).join('')}<b>V1 track</b><div>${check('v_hide','Hide')}${check('v_mute','Mute')}${check('v_lock','Lock')}</div></div>`));
$('c_angle').onchange=e=>clipEdit(k=>k.angle=+e.target.value);$('c_zoom').onchange=e=>clipEdit(k=>k.zoom=+e.target.value);
for(const n in FX)$('fx_'+n).onchange=e=>clipEdit(k=>k.fx={...k.fx,[n]:+e.target.value});
for(const n of ['hide','mute','lock'])$('v_'+n).onchange=e=>edit(()=>capBox={...capBox,['v1'+n]:e.target.checked},true);

const tmp=document.createElement('canvas'),tg=tmp.getContext('2d');
window.effects=()=>{
  const f=clips[cur].fx;if(!f||!Object.values(f).some(Boolean))return;const W=c.width,H=c.height;
  const snapshot=(w,h)=>{tmp.width=w;tmp.height=h;tg.drawImage(c,0,0,w,h);};
  g.save();
  if(f.blur){snapshot(W,H);g.filter=`blur(${f.blur/100*H/30}px)`;g.drawImage(tmp,0,0);g.filter='none';}
  if(f.pix){const n=Math.max(1,f.pix/100*H/20);snapshot(Math.ceil(W/n),Math.ceil(H/n));g.imageSmoothingEnabled=false;g.drawImage(tmp,0,0,W,H);g.imageSmoothingEnabled=true;}
  if(f.glitch){snapshot(W,H);const t=Math.floor(now()*12);for(let i=0;i<12;i++)if((i*7+t)%3===0)g.drawImage(tmp,0,i*H/12,W,H/12,Math.sin(i*91+t*47)*f.glitch/100*W*.1,i*H/12,W,H/12);}
  if(f.temp||f.tint||f.expo||f.grain||f.sharp){
    const img=g.getImageData(0,0,W,H),d=img.data,src=f.sharp?d.slice():null,m=2**((f.expo||0)/100),t=(f.temp||0)*.4,n=(f.tint||0)*.4,a=(f.sharp||0)/100,row=W*4;
    for(let i=0;i<d.length;i+=4){
      const noise=f.grain?(Math.random()-.5)*f.grain:0,edge=src&&i>row&&i<d.length-row;
      for(let j=0;j<3;j++){let v=d[i+j];if(edge)v+=a*(4*v-src[i+j-4]-src[i+j+4]-src[i+j-row]-src[i+j+row]);d[i+j]=v*m+(j===0?t:j===2?-t:-n)+noise;}
    }
    g.putImageData(img,0,0);
  }
  if(f.vig){const r=Math.hypot(W,H)/2,gr=g.createRadialGradient(W/2,H/2,r*.35,W/2,H/2,r);gr.addColorStop(0,'#0000');gr.addColorStop(1,`rgba(0,0,0,${f.vig/100})`);g.fillStyle=gr;g.fillRect(0,0,W,H);}
  g.restore();
};

// Overlay: track controls, split screen, spill and keyframe easing
$('lprops').append(mk(`<div><b>Layer track</b><div>${check('l_hide','Hide')}${check('l_mute','Mute')}${check('l_lock','Lock')}</div><b>Split screen</b><div>${btn('s_l','Left half')}${btn('s_r','Right half')}${btn('s_t','Top half')}${btn('s_b','Bottom half')}</div>${check('l_spill','Reduce green spill')}${sel_('l_ease','Keyframe easing',[['','Linear'],['in','Ease in'],['out','Ease out'],['both','Ease in and out']])}</div>`));
for(const n of ['hide','mute','lock','spill'])$('l_'+n).onchange=e=>layerEdit(l=>l[n]=e.target.checked);
$('l_ease').onchange=e=>layerEdit(l=>l.ease=e.target.value);
for(const side of ['l','r','t','b'])$('s_'+side).onclick=()=>layerEdit(l=>{
  const v=lm[l.s].el,r=(v.videoWidth||v.naturalWidth)/(v.videoHeight||v.naturalHeight),wide=side==='t'||side==='b',target=(wide?c.width*2:c.width/2)/c.height,cr=[0,0,0,0];
  if(r>target)cr[0]=cr[2]=(1-target/r)/2;else cr[1]=cr[3]=(1-r/target)/2;
  Object.assign(l,{crop:cr,scale:wide?100:50,rot:0,keys:undefined,x:side==='l'?.25:side==='r'?.75:.5,y:side==='t'?.25:side==='b'?.75:.5});});
window.despill=()=>{const d=og.getImageData(0,0,off.width,off.height),a=d.data;for(let i=0;i<a.length;i+=4){const m=Math.max(a[i],a[i+2]);if(a[i+1]>m)a[i+1]=m;}og.putImageData(d,0,0);};

// Locks
for(const id of ['split','del','left','right','dup'])$(id).addEventListener('click',e=>{if(capBox.v1lock){e.stopImmediatePropagation();$('msg').textContent='V1 is locked.';}},true);
const locked=$(`tl`);locked.addEventListener('pointerdown',e=>{if(capBox.v1lock){e.stopPropagation();e.preventDefault();}},true);

// Markers, frame step and zoom to fit
const bar=$('time-panel').querySelector('.bar'),flags=mk('<div id="flags"></div>');$('inner').append(flags);
bar.append(mk(btn('mark','⚑ Marker')),mk(btn('fit_','Fit timeline')));
$('mark').onclick=()=>{const t=+now().toFixed(2);edit(()=>capBox={...capBox,marks:[...(capBox.marks||[]),t]},true);};
$('fit_').onclick=()=>{$('zoom').value=1;$('zoom').dispatchEvent(new Event('input'));};
const step=d=>{stop();seek(Math.max(0,Math.min(total(),now()+d/$('fps').value)));};
$('play').before(mk(btn('f_back','⏮ Frame')));$('play').after(mk(btn('f_next','Frame ⏭')));
$('f_back').onclick=()=>step(-1);$('f_next').onclick=()=>step(1);

// Subtitles
$('t_add').closest('details').append(mk(`<div>${btn('srt','Download SRT')}${btn('vtt','Download VTT')}</div>`));
const save=(name,text)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();};
const stamp=(t,sep)=>new Date(t*1000).toISOString().slice(11,23).replace('.',sep);
const subs=sep=>[...titles].sort((a,b)=>a.start-b.start).map((t,i)=>`${i+1}\n${stamp(t.start,sep)} --> ${stamp(t.start+t.dur,sep)}\n${t.text}\n`).join('\n');
$('srt').onclick=()=>save('subtitles.srt',subs(','));$('vtt').onclick=()=>save('subtitles.vtt','WEBVTT\n\n'+subs('.'));

// Export options and microphone
$('res').add(new Option('2160 (4K)','2160'));
$('ar').closest('details').append(mk(`<div>${sel_('br','Bitrate (Export)',[['','Automatic'],['4','4 Mbps'],['8','8 Mbps'],['16','16 Mbps'],['40','40 Mbps']])}${sel_('codec','Codec (Export)',[['','Automatic'],['avc','H.264'],['vp9','VP9'],['vp8','VP8'],['av1','AV1']])}</div>`));
$('song').closest('label').before(mk(sel_('micsel','Microphone',[['','Default microphone']])));
const mics=async()=>{const list=await navigator.mediaDevices?.enumerateDevices()||[];$('micsel').length=1;list.filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default').forEach((d,i)=>$('micsel').add(new Option(d.label||'Microphone '+(i+1),d.deviceId)));};
mics();$('micsel').onfocus=mics;
const record=$('voice').onclick;let counting=false,recording=false;
$('voice').onclick=async()=>{
  if(counting)return;
  if($('voice').textContent.includes('Stop'))return record();
  counting=true;for(let n=3;n;n--){$('voice').textContent='Recording in '+n;await new Promise(r=>setTimeout(r,1000));}
  counting=false;await record();
};

const before_=render;render=function(){
  before_();const k=clips[sel],l=layers[ls];
  if(k){$('c_angle').value=k.angle||0;$('c_zoom').value=k.zoom||100;for(const n in FX)$('fx_'+n).value=k.fx?.[n]||0;}
  for(const n of ['hide','mute','lock'])$('v_'+n).checked=!!capBox['v1'+n];
  if(l){for(const n of ['hide','mute','lock','spill'])$('l_'+n).checked=!!l[n];$('l_ease').value=l.ease||'';}
  flags.replaceChildren(...(capBox.marks||[]).map((t,i)=>{const b=mk('<button type="button" title="Marker: click to jump, double-click to remove">⚑</button>');b.style.left=`calc(30px + (100% - 30px) * ${t/(total()||1)})`;
    let timer;b.onclick=()=>{clearTimeout(timer);timer=setTimeout(()=>{stop();seek(t);},250);};b.ondblclick=()=>{clearTimeout(timer);edit(()=>capBox={...capBox,marks:capBox.marks.filter((_,n)=>n!==i)},true);};return b;}));
};
render();
})();
