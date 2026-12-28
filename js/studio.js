// Keyframes, HSL and colour wheels, gradient masks, shaders, adjustment layers, slip/slide, grouping, templates, more export formats
(()=>{
const range=(id,n,min,max,v,st=1)=>`<label>${n}<input type="range" class="form-range" id="${id}" min="${min}" max="${max}" step="${st}" value="${v}"></label>`;
const btn=(id,t)=>`<button type="button" class="btn btn-sm btn-outline-light me-1 mb-1" id="${id}">${t}</button>`;
const list=(id,n,o)=>`<label>${n}<select class="form-select form-select-sm" id="${id}">${o.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
const each=fn=>edit(()=>picked.forEach(i=>fn(clips[i])),true),say=t=>$('msg').textContent=t;
const panel=(tool,title,html)=>$('fx').append(mk(`<details data-tool="${tool}" open><summary>${title}</summary>${html}</details>`));
const clipPanel=$('props');

// ---- Keyframes on main clips: rotation, scale, volume and effects ----
const FXK=['temp','tint','expo','blur','sharp','vig','grain','pix','glitch'];
const read=k=>({angle:k.angle||0,zoom:k.zoom||100,vol:k.vol,...Object.fromEntries(FXK.map(n=>['fx_'+n,k.fx?.[n]||0]))});
function valueAt(k,t){
  const K=k.keys,i=K.findIndex(q=>q.t>t);if(i===0)return K[0];if(i<0)return K.at(-1);
  const a=K[i-1],b=K[i],p=(t-a.t)/(b.t-a.t),o={};for(const n in a)o[n]=a[n]+(b[n]-a[n])*p;return o;
}
const applied=(k,t)=>{const v=valueAt(k,t);return {...k,angle:v.angle,zoom:v.zoom,vol:v.vol,fx:Object.fromEntries(FXK.map(n=>[n,v['fx_'+n]]))};};
const clipTime=()=>Math.round(Math.max(0,now()-before(sel))*10)/10;
function upsert(k,t,change){const base=k.keys?.length?valueAt(k,t):read(k);k.keys=[...(k.keys||[]).filter(q=>q.t!==t),{...base,...change,t}].sort((a,b)=>a.t-b.t);}
// Once a clip has keyframes, moving a control writes a keyframe at the playhead
const baseEdit=edit;
edit=(fn,keep)=>{const t=clips[sel]?clipTime():0;return baseEdit(()=>{
  const k=clips[sel],was=k?.keys&&read(k);fn();
  if(was&&clips[sel]===k){const is=read(k),change={};for(const n in is)if(is[n]!==was[n])change[n]=is[n];if(Object.keys(change).length)upsert(k,t,change);}
},keep);};
clipPanel.append(mk(`<div><b>Clip keyframes</b><div>${btn('ck_add','◆ Add keyframe')}${btn('ck_clear','Clear')}</div><small id="ck_info"></small></div>`));
$('ck_add').onclick=()=>{const t=clipTime();edit(()=>upsert(clips[sel],t,read(clips[sel])),true);};
$('ck_clear').onclick=()=>edit(()=>delete clips[sel].keys,true);
const baseCompose=compose;
compose=function(){const i=cur,k=clips[i];if(!k?.keys?.length)return baseCompose();
  const view_=applied(k,Math.max(0,(el().currentTime-k.in)/k.speed));clips[i]=view_;try{baseCompose();}finally{if(clips[i]===view_)clips[i]=k;}};

// ---- HSL secondary and colour wheels ----
const BANDS=[['','Choose a colour'],['0','Reds'],['30','Oranges'],['60','Yellows'],['120','Greens'],['180','Cyans'],['240','Blues'],['300','Magentas']];
panel('color','HSL and colour wheels',`${list('h_band','Colour range',BANDS)}${range('h_hue','Hue shift',-180,180,0)}${range('h_sat','Saturation',-100,100,0)}${range('h_lit','Lightness',-100,100,0)}
<div class="d-flex gap-2 justify-content-between">${['lift','gamma','gain'].map(n=>`<figure class="m-0 text-center"><canvas id="w_${n}" class="wheel" width="80" height="80"></canvas><figcaption>${n[0].toUpperCase()+n.slice(1)}</figcaption></figure>`).join('')}</div>${btn('w_reset','Reset wheels')}`);
for(const [id,key] of [['h_hue','h'],['h_sat','s'],['h_lit','l']])$(id).onchange=e=>{const band=$('h_band').value;if(!band){say('Choose a colour range first.');return;}
  each(k=>k.hsl={...k.hsl,[band]:{...k.hsl?.[band],[key]:+e.target.value}});};
$('h_band').onchange=()=>render();
function wheel(n){
  const w=$('w_'+n),x=w.getContext('2d'),p=clips[sel]?.wheels?.[n]||[0,0];x.clearRect(0,0,80,80);
  const gr=x.createConicGradient(0,40,40);['#f00','#ff0','#0f0','#0ff','#00f','#f0f','#f00'].forEach((col,i)=>gr.addColorStop(i/6,col));
  x.fillStyle=gr;x.beginPath();x.arc(40,40,38,0,7);x.fill();
  const fade=x.createRadialGradient(40,40,0,40,40,38);fade.addColorStop(0,'#888');fade.addColorStop(1,'#8880');x.fillStyle=fade;x.fill();
  x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.arc(40+p[0]*36,40+p[1]*36,5,0,7);x.stroke();
}
for(const n of ['lift','gamma','gain'])$('w_'+n).onclick=e=>{const r=e.target.getBoundingClientRect();let a=(e.clientX-r.left)/r.width*2-1,b=(e.clientY-r.top)/r.height*2-1;const m=Math.max(1,Math.hypot(a,b));each(k=>k.wheels={...k.wheels,[n]:[a/m,b/m]});};
$('w_reset').onclick=()=>each(k=>delete k.wheels);
// RGB offsets (-1..1) for a point on the wheel
const tintOf=p=>{if(!p)return [0,0,0];const a=Math.atan2(p[1],p[0]),m=Math.hypot(p[0],p[1]);return [0,2,4].map(j=>Math.cos(a-j*Math.PI/3)*m);};
function colour(k){
  const bands=Object.entries(k.hsl||{}).filter(([,v])=>v.h||v.s||v.l),W=k.wheels;if(!bands.length&&!W)return;
  const img=g.getImageData(0,0,c.width,c.height),d=img.data;let lut_;
  if(W){const lift=tintOf(W.lift),gam=tintOf(W.gamma),gain=tintOf(W.gain);lut_=[0,1,2].map(j=>Uint8ClampedArray.from({length:256},(_,v)=>{let q=v/255;q=q*(1+gain[j]*.4)+lift[j]*.25*(1-q);return 255*Math.max(0,q)**(1/(1+gam[j]*.6));}));}
  for(let i=0;i<d.length;i+=4){
    let r=d[i],gg=d[i+1],b=d[i+2];
    if(bands.length){
      const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),C=mx-mn;
      if(C>10){
        let h=(mx===r?((gg-b)/C+6)%6:mx===gg?(b-r)/C+2:(r-gg)/C+4)*60,L=(mx+mn)/510,S=C/255/(1-Math.abs(2*L-1)||1);
        for(const [centre,v] of bands){const dist=Math.abs((h-centre+540)%360-180),wt=Math.max(0,1-dist/45);if(!wt)continue;h=(h+(v.h||0)*wt+360)%360;S=Math.min(1,Math.max(0,S*(1+(v.s||0)/100*wt)));L=Math.min(1,Math.max(0,L+(v.l||0)/200*wt));}
        const a=S*Math.min(L,1-L),f=n=>{const q=(n+h/30)%12;return 255*(L-a*Math.max(-1,Math.min(q-3,9-q,1)));};r=f(0);gg=f(8);b=f(4);
      }
    }
    if(lut_){r=lut_[0][r|0];gg=lut_[1][gg|0];b=lut_[2][b|0];}
    d[i]=r;d[i+1]=gg;d[i+2]=b;
  }
  g.putImageData(img,0,0);
}

// ---- Custom WebGL shaders ----
const SHADERS={'':'',
  VHS:'float o=sin(uv.y*300.+time*20.)*.003; vec3 c=vec3(texture2D(img,uv+vec2(.006+o,0.)).r, texture2D(img,uv+o).g, texture2D(img,uv-vec2(.006-o,0.)).b); gl_FragColor=vec4(c*(.92+.08*sin(uv.y*700.)),1.);',
  Ripple:'vec2 p=uv+vec2(sin(uv.y*30.+time*4.)*.01,cos(uv.x*30.+time*4.)*.01); gl_FragColor=texture2D(img,p);',
  Bloom:'vec3 s=vec3(0.); for(int i=-3;i<=3;i++) for(int j=-3;j<=3;j++) s+=max(texture2D(img,uv+vec2(i,j)*.004).rgb-.6,0.); gl_FragColor=vec4(texture2D(img,uv).rgb+s/20.,1.);',
  Negative:'gl_FragColor=vec4(1.-texture2D(img,uv).rgb,1.);',
  Mirror:'gl_FragColor=texture2D(img,vec2(uv.x<.5?uv.x:1.-uv.x,uv.y));'};
clipPanel.append(mk(`<div><b>Custom shader</b>${list('sh_preset','Preset',Object.keys(SHADERS).map(n=>[n,n||'None']))}<textarea class="form-control form-control-sm font-monospace" id="sh_code" rows="4" aria-label="Fragment shader code" placeholder="gl_FragColor=texture2D(img,uv);"></textarea><small>Inputs: uv, time, img</small><div>${btn('sh_apply','Apply shader')}</div></div>`));
const glc=document.createElement('canvas'),gl=glc.getContext('webgl'),programs=new Map();
function program(code){
  if(programs.has(code))return programs.get(code);
  const make=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return gl.getShaderParameter(s,gl.COMPILE_STATUS)?s:null;};
  const v=make(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x+1.,1.-p.y)/2.;gl_Position=vec4(p,0,1);}'),f=make(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 uv;uniform sampler2D img;uniform float time;void main(){'+code+'}');
  let pr=null;if(v&&f){pr=gl.createProgram();gl.attachShader(pr,v);gl.attachShader(pr,f);gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))pr=null;}
  programs.set(code,pr);return pr;
}
function shade(k){
  if(!k.shader||!gl)return;const pr=program(k.shader);if(!pr)return;
  if(glc.width!==c.width||glc.height!==c.height){glc.width=c.width;glc.height=c.height;gl.viewport(0,0,c.width,c.height);}
  gl.useProgram(pr);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STREAM_DRAW);
  const at_=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(at_);gl.vertexAttribPointer(at_,2,gl.FLOAT,false,0,0);
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.uniform1f(gl.getUniformLocation(pr,'time'),now());gl.drawArrays(gl.TRIANGLES,0,3);
  g.drawImage(glc,0,0);gl.deleteTexture(tex);gl.deleteBuffer(buf);
}
$('sh_preset').onchange=e=>$('sh_code').value=SHADERS[e.target.value];
$('sh_apply').onclick=()=>{const code=$('sh_code').value.trim();if(code&&!program(code)){say('The shader has an error. Check the code.');return;}each(k=>k.shader=code);say(code?'Shader applied.':'Shader removed.');};
const baseEffects=window.effects;
window.effects=()=>{const k=clips[cur];colour(k);baseEffects();shade(k);};

// ---- Gradient and animated masks ----
$('k_mask').add(new Option('Linear gradient','linear'));$('k_mask').add(new Option('Radial gradient','radial'));
$('k_minv').closest('label').before(mk(list('k_manim','Mask animation',[['','None'],['grow','Grow'],['shrink','Shrink'],['sweep','Sweep across']])));
$('k_manim').onchange=e=>each(k=>k.manim=e.target.value);
window.clipMask=()=>{
  const k=clips[cur];if(!k.mask)return;const W=c.width,H=c.height,p=Math.min(1,Math.max(0,(el().currentTime-k.in)/(k.out-k.in)));
  const s=(k.msize||80)/100*(k.manim==='grow'?.2+1.3*p:k.manim==='shrink'?1.5-1.3*p:1),dx=k.manim==='sweep'?(p-.5)*W:0,cx=W/2+dx;
  g.save();g.globalCompositeOperation=k.minv?'destination-out':'destination-in';g.filter=`blur(${(k.mfeather||0)*H/1000}px)`;g.beginPath();
  if(k.mask==='linear'||k.mask==='radial'){
    const gr=k.mask==='linear'?g.createLinearGradient(dx,0,dx+W*Math.max(.02,s),0):g.createRadialGradient(cx,H/2,0,cx,H/2,Math.hypot(W,H)/2*Math.max(.02,s));
    gr.addColorStop(0,'#000f');gr.addColorStop(1,'#0000');g.fillStyle=gr;g.fillRect(0,0,W,H);
  }else{k.mask==='rect'?g.rect(cx-W*s/2,H*(1-s)/2,W*s,H*s):g.ellipse(cx,H/2,W*s/2,H*s/2,0,0,7);g.fill();}
  g.filter='none';g.globalCompositeOperation='destination-over';g.fillStyle='#000';g.fillRect(0,0,W,H);g.restore();
};

// ---- Adjustment layers: change everything beneath them for a set time ----
let adj=0;const AD=[['bright','Brightness',0,200,100],['contrast','Contrast',0,200,100],['sat','Saturation',0,200,100],['hue','Hue',-180,180,0],['blur','Blur',0,20,0]];
panel('color','Adjustment layers',`${btn('a_add','Add at playhead')}${btn('a_del','Remove')}${range('a_start','Start (sec)',0,600,0,.1)}${range('a_dur','Duration (sec)',.5,600,5,.1)}${AD.map(([k,n,a,b,v])=>range('a_'+k,n,a,b,v)).join('')}`);
const change=fn=>edit(()=>{const a=[...(capBox.adj||[])];fn(a);capBox={...capBox,adj:a};},true);
$('a_add').onclick=()=>{const t=+now().toFixed(1);change(a=>{a.push({start:t,dur:5,bright:100,contrast:100,sat:100,hue:0,blur:0});adj=a.length-1;});};
$('a_del').onclick=()=>change(a=>{a.splice(adj,1);adj=0;});
for(const k of ['start','dur',...AD.map(a=>a[0])])$('a_'+k).onchange=e=>change(a=>{if(a[adj])a[adj]={...a[adj],[k]:+e.target.value};});
const copy=document.createElement('canvas'),baseTitles=window.drawTitles;
window.drawTitles=()=>{const t=now();for(const a of capBox.adj||[])if(t>=a.start&&t<a.start+a.dur){
  copy.width=c.width;copy.height=c.height;copy.getContext('2d').drawImage(c,0,0);
  g.save();g.filter=`brightness(${a.bright}%) contrast(${a.contrast}%) saturate(${a.sat}%) hue-rotate(${a.hue}deg) blur(${a.blur*c.height/720}px)`;g.drawImage(copy,0,0);g.restore();}
  baseTitles();};

// ---- Slip, slide and grouping ----
clipPanel.append(mk(`<div><b>Slip and slide (0.2 s steps)</b><div>${btn('slip_b','Slip ◀')}${btn('slip_f','Slip ▶')}${btn('slide_b','Slide ◀')}${btn('slide_f','Slide ▶')}</div><div>${btn('grp','Group selected')}${btn('ungrp','Ungroup')}</div></div>`));
// Slip changes which part of the source is shown; the clip keeps its place and length
const slip=d=>{const k=clips[sel],max=media[k.m].el.duration,step=Math.min(Math.max(d,-k.in),max-k.out);if(Math.abs(step)<.01){say('No more footage to slip.');return;}edit(()=>{k.in+=step;k.out+=step;},true);};
// Slide moves the clip; its neighbours grow or shrink so the total length stays the same
const slide=d=>{const a=clips[sel-1],b=clips[sel+1];if(!a||!b){say('Slide needs a clip on both sides.');return;}
  const na=a.out+d*a.speed,nb=b.in+d*b.speed;if(na>media[a.m].el.duration+.01||na<a.in+.1||nb<0||nb>b.out-.1){say('Not enough footage to slide further.');return;}
  edit(()=>{a.out=na;b.in=nb;},true);};
$('slip_b').onclick=()=>slip(-.2);$('slip_f').onclick=()=>slip(.2);$('slide_b').onclick=()=>slide(-.2);$('slide_f').onclick=()=>slide(.2);
$('grp').onclick=()=>{if(picked.size<2){say('Select two or more clips first (Multi-select).');return;}const id=Date.now();each(k=>k.group=id);say('Grouped.');};
$('ungrp').onclick=()=>{each(k=>delete k.group);say('Ungrouped.');};
const wholeGroup=()=>{const id=clips[sel]?.group;if(id){clips.forEach((k,i)=>{if(k.group===id)picked.add(i);});render();}};
$('tl').addEventListener('click',wholeGroup);
for(const [id,d] of [['left',-1],['right',1]])$(id).addEventListener('click',e=>{
  const gid=clips[sel]?.group;if(!gid)return;e.stopImmediatePropagation();
  const idx=clips.map((k,i)=>k.group===gid?i:-1).filter(i=>i>=0),to=d<0?idx[0]-1:idx.at(-1)+1;if(!clips[to])return;
  edit(()=>{const block=clips.filter(k=>k.group===gid),other=clips[to],rest=clips.filter(k=>k.group!==gid),j=rest.indexOf(other)+(d>0?1:0);rest.splice(j,0,...block);clips=rest;sel=j;picked=new Set(block.map((_,n)=>j+n));},true);
},true);

// ---- Templates and brand kits ----
panel('export','Templates and brand kits',`<div class="input-group input-group-sm mb-1"><input class="form-control" id="tp_name" placeholder="Template name"><button class="btn btn-outline-light" id="tp_save">Save</button></div>
<div class="input-group input-group-sm mb-1"><select class="form-select" id="tp_list" aria-label="Templates"></select><button class="btn btn-outline-light" id="tp_apply">Apply</button></div>${btn('tp_export','Download template')}<label>Import a template<input class="form-control form-control-sm" type="file" id="tp_import" accept=".json"></label>`);
const STYLE=['font','color','edge','anim'],LOOK=['bright','contrast','sat','cv','fx','hsl','wheels','shader','tr','trd'];
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!==undefined).map(k=>[k,o[k]]));
const tpls=async()=>{const all=await tx('readonly',s=>s.getAllKeys());$('tp_list').replaceChildren(...all.filter(k=>k.startsWith('t:')).map(k=>new Option(k.slice(2),k)));};tpls();
const keep=async(name,t)=>{await tx('readwrite',s=>s.put(t,'t:'+name));await tpls();$('tp_list').value='t:'+name;};
$('tp_save').onclick=async()=>{const n=$('tp_name').value.trim();if(!n){say('Type a template name first.');return;}
  await keep(n,{name:n,style:pick(capBox,STYLE),look:pick(clips[sel],LOOK),out:Object.fromEntries(['ar','res','fps'].map(i=>[i,$(i).value]))});say('Template saved.');};
$('tp_apply').onclick=async()=>{if(!$('tp_list').value)return;const t=await tx('readonly',s=>s.get($('tp_list').value));
  for(const i in t.out)$(i).value=t.out[i];size();edit(()=>{capBox={...capBox,...t.style};clips.forEach(k=>Object.assign(k,structuredClone(t.look)));},true);say('Template applied to all clips.');};
$('tp_export').onclick=async()=>{if(!$('tp_list').value)return;const t=await tx('readonly',s=>s.get($('tp_list').value)),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(t)],{type:'application/json'}));a.download=t.name+'.json';a.click();};
$('tp_import').onchange=async e=>{try{const t=JSON.parse(await e.target.files[0].text());if(!t.name||!t.look)throw 0;await keep(t.name,t);say('Template imported.');}catch{say('That is not a valid template file.');}};

// ---- MOV, GIF, MP3 and WAV ----
panel('export','Other formats',`${list('asfmt','Format',[['mov','MOV video'],['gif','GIF animation'],['mp3','MP3 audio'],['wav','WAV audio']])}${btn('as_go','Export as…')}`);
const offer=(blob,name)=>{$('dl').href=URL.createObjectURL(blob);$('dl').download=name;$('dl').hidden=false;say(name+' is ready. Press Download video.');};
const pcm=a=>{const ch=[0,1].map(n=>{const f=a.getChannelData(Math.min(n,a.numberOfChannels-1));return Int16Array.from(f,v=>Math.max(-1,Math.min(1,v))*32767);});return ch;};
function wav([l,r]){
  const out_=new DataView(new ArrayBuffer(44+l.length*4)),s=(o,t)=>[...t].forEach((ch,i)=>out_.setUint8(o+i,ch.charCodeAt(0)));
  s(0,'RIFF');out_.setUint32(4,36+l.length*4,true);s(8,'WAVEfmt ');[[16,16,4],[20,1,2],[22,2,2],[24,48000,4],[28,192000,4],[32,4,2],[34,16,2],[40,l.length*4,4]].forEach(([o,v,n])=>n===4?out_.setUint32(o,v,true):out_.setUint16(o,v,true));s(36,'data');
  for(let i=0;i<l.length;i++){out_.setInt16(44+i*4,l[i],true);out_.setInt16(46+i*4,r[i],true);}
  return new Blob([out_],{type:'audio/wav'});
}
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s);});
async function mp3([l,r]){
  if(!window.lamejs)await script('vendor/lamejs/lamejs.js');
  const enc=new lamejs.Mp3Encoder(2,48000,192),parts=[];
  for(let i=0;i<l.length;i+=1152)parts.push(enc.encodeBuffer(l.subarray(i,i+1152),r.subarray(i,i+1152)));
  parts.push(enc.flush());return new Blob(parts,{type:'audio/mpeg'});
}
// GIF is made from a finished video export: 10 frames a second, at most 480 px wide
async function toGif(blob){
  const {GIFEncoder,quantize,applyPalette}=await import(new URL('vendor/gifenc/gifenc.js',location.href).href),M=Mediabunny;
  const input=new M.Input({source:new M.BlobSource(blob),formats:M.ALL_FORMATS}),track=await input.getPrimaryVideoTrack(),dur=await input.computeDuration();
  const w=Math.min(480,c.width),h=Math.round(c.height*w/c.width),sink=new M.CanvasSink(track,{width:w,height:h,fit:'fill'}),gif_=GIFEncoder(),times=[];
  for(let t=0;t<dur;t+=.1)times.push(t);
  for await(const f of sink.canvasesAtTimestamps(times)){if(!f)continue;const d=f.canvas.getContext('2d').getImageData(0,0,w,h).data,palette=quantize(d,256);gif_.writeFrame(applyPalette(d,palette),w,h,{palette,delay:100});}
  gif_.finish();return new Blob([gif_.bytes()],{type:'image/gif'});
}
$('as_go').onclick=async()=>{
  if(!clips.length)return;const f=$('asfmt').value;$('dl').hidden=true;stop();$('as_go').disabled=true;
  try{
    if(f==='wav'||f==='mp3'){say('Mixing audio…');const data=pcm(await mixAudio());offer(f==='wav'?wav(data):await mp3(data),'edited.'+f);}
    else{
      window.wantMov=f==='mov';await fastExport();window.wantMov=false;
      if($('dl').hidden)return;
      if(f==='gif'){say('Making the GIF…');offer(await toGif(await(await fetch($('dl').href)).blob()),'edited.gif');}
    }
  }catch(e){console.warn(e);say('Could not export '+f.toUpperCase()+'.');}
  finally{window.wantMov=false;$('as_go').disabled=false;}
};

const before_=render;render=function(){
  before_();const k=clips[sel];
  if(k){
    const h=k.hsl?.[$('h_band').value]||{};$('h_hue').value=h.h||0;$('h_sat').value=h.s||0;$('h_lit').value=h.l||0;
    $('k_manim').value=k.manim||'';$('sh_code').value=k.shader??$('sh_code').value;$('ck_info').textContent=k.keys?.length?`${k.keys.length} keyframe(s). Move a control to add one at the playhead.`:'';
  }
  ['lift','gamma','gain'].forEach(wheel);
  const a=(capBox.adj||[])[adj];if(a)for(const n of ['start','dur',...AD.map(x=>x[0])])$('a_'+n).value=a[n];
  $('inner').querySelectorAll('.adj').forEach(n=>n.remove());
  if(capBox.adj?.length){const row=mk('<div class="track adj"><i>FX</i><div class="lane"></div></div>'),T=total()||1;
    capBox.adj.forEach((x,i)=>{const b=mk(`<button type="button">Adjust ${i+1}</button>`);b.style.cssText=`position:absolute;left:${x.start/T*100}%;width:${x.dur/T*100}%;background:#2e7d6b`;b.className=i===adj?'on':'';b.onclick=()=>{adj=i;render();document.querySelector('#rail [data-id=color]').click();};row.lastChild.append(b);});
    $('inner').append(row);}
  window.relabel?.();
};
render();
})();
