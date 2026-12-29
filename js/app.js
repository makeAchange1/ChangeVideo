const $=id=>document.getElementById(id),c=$('c'),g=c.getContext('2d'),media=[],music=new Audio();
let capBox={x:.5,y:null,size:1},lut=null,titles=[],lm=[],layers=[],ls=0,bus,gate,an,eq,hp,lp,cp;
const snap=()=>JSON.stringify({clips,layers,titles,capBox}),load=j=>({clips,layers,titles,capBox={x:.5,y:null,size:1}}=JSON.parse(j));
let picked=new Set([0]),clips=[],sel=0,cur=0,playing=false,past=[],future=[],ac,out,mg,rec,token=0;
music.loop=true;
const len=k=>(k.out-k.in)/k.speed,total=()=>clips.reduce((s,k)=>s+len(k),0),before=i=>clips.slice(0,i).reduce((s,k)=>s+len(k),0);
let fake=null,busyFast=false;
const el=()=>fake||media[clips[cur].m].el;
const now=()=>clips.length?before(cur)+Math.max(0,Math.min(len(clips[cur]),(el().currentTime-clips[cur].in)/clips[cur].speed)):0;
const fields=[['in','Start',0,1e6,.1],['out','End',0,1e6,.1],['speed','Speed',.25,4,.25],['vol','Volume',0,2,.1],['fade','Fade (sec)',0,3,.1],['bright','Brightness %',0,200,5],['contrast','Contrast %',0,200,5],['sat','Saturation %',0,200,5],['rot','Rotate°',0,270,90],['flip','Mirror (0/1)',0,1,1]];
for(const [key,name,min,max,step] of fields){
  const l=document.createElement('label');const r=max<1e6;l.innerHTML=`${name} <output></output><input class="${r?'form-range':'form-control form-control-sm'}" type="${r?'range':'number'}" id="p_${key}" min="${min}" max="${max}" step="${step}">`;
  l.oninput=e=>{if(r)l.querySelector('output').value=e.target.value;};$('props').append(l);
  l.querySelector('input').onchange=e=>{const k=clips[sel];if(!k)return;let n=Math.min(max,Math.max(min,+e.target.value||0));
    edit(()=>picked.forEach(i=>{const c=clips[i];let x=n;
      if(key==='in')x=Math.min(x,c.out-.1);if(key==='out')x=Math.max(c.in+.1,Math.min(x,media[c.m].el.duration));if(key==='rot')x=Math.round(x/90)*90;
      c[key]=x;}),true);};
}
const LK=['start','dur','scale','op','blend','mask','msize','feather','inv'];
for(const k of LK)$('l_'+k).onchange=e=>edit(()=>{const v=e.target.value;layers[ls][k]=k==='blend'||k==='mask'?v:+v;if(layers[ls].keys&&(k==='scale'||k==='op'))keyChange(layers[ls],{[k]:+v});},true);
$('l_del').onclick=()=>edit(()=>{layers.splice(ls,1);ls=0;},true);
$('over').onchange=async e=>{
  for(const f of [...e.target.files]){const img=f.type.startsWith('image/'),m=document.createElement(img?'img':'video');m.playsInline=true;m.src=URL.createObjectURL(f);
    try{await new Promise((ok,no)=>{m[img?'onload':'onloadeddata']=ok;m.onerror=no;});}catch{$('msg').textContent=`Cannot open ${f.name}.`;continue;}
    const src={el:m,name:f.name,img,file:f};if(ac&&!img)src.gain=node(m,bus);lm.push(src);
    edit(()=>{layers.push({s:lm.length-1,start:+now().toFixed(1),dur:img?5:Math.min(600,+m.duration.toFixed(1)),x:.5,y:.5,scale:40,op:100,blend:'source-over',mask:'none',msize:80,feather:0,inv:0});ls=layers.length-1;},true);}
  e.target.value='';
};
const off=document.createElement('canvas'),og=off.getContext('2d');
function overlays(t){
  lm.forEach((m,n)=>{const l=layers.find(x=>x.s===n),on=l&&t>=l.start&&t<l.start+l.dur,v=m.el;
    if(m.gain){m.gain.gain.value=on&&!l.mute?l.vol??1:0;m.gain.panner.pan.value=l?.pan||0;}
    if(!m.img){if(on&&playing===true){if(v.paused)v.play();}else v.pause();
      if(on&&!v.seeking&&Math.abs(v.currentTime-((l.off||0)+(t-l.start)*(l.rate||1)))>.3)v.currentTime=(l.off||0)+(t-l.start)*(l.rate||1);if(l)v.playbackRate=l.rate||1;}
    if(!on||m.audio||l.hide)return;
    const a=at(l,t);
    const cr=l.crop||[0,0,0,0],src=window.prepared?prepared(l,v):l.bg?cutout(v):v,W=src.videoWidth||src.naturalWidth||src.width,H=src.videoHeight||src.naturalHeight||src.height,sw=W*(1-cr[0]-cr[2]),sh=H*(1-cr[1]-cr[3]);
    const w=c.width*a.scale/100,h=w*sh/sw,x=a.x*c.width,y=a.y*c.height;
    if(off.width!==c.width||off.height!==c.height){off.width=c.width;off.height=c.height;}
    og.globalCompositeOperation='source-over';og.filter='none';og.clearRect(0,0,off.width,off.height);og.save();og.translate(x,y);og.rotate((l.rot||0)*Math.PI/180);og.scale(l.flip?-1:1,1);if(W)og.drawImage(src,cr[0]*W,cr[1]*H,sw,sh,-w/2,-h/2,w,h);og.restore();if(l.col)dropColour(l.col,l.tol||60,l.soft||0);
    if(l.key)keyOut();if(l.spill)despill();
    if(l.mask!=='none'){const mw=w*l.msize/100,mh=h*l.msize/100;og.globalCompositeOperation=l.inv?'destination-out':'destination-in';og.filter=`blur(${l.feather}px)`;og.beginPath();
      l.mask==='rect'?og.rect(x-mw/2,y-mh/2,mw,mh):og.ellipse(x,y,mw/2,mh/2,0,0,7);og.fill();}
    g.globalAlpha=a.op/100;g.globalCompositeOperation=l.blend;g.drawImage(off,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  });
}
let drag=false;
c.onpointerdown=e=>{if(layers[ls]&&!$('ui').disabled){stop();past.push(snap());future=[];drag=true;c.setPointerCapture(e.pointerId);}};
c.onpointermove=e=>{if(!drag)return;const r=c.getBoundingClientRect();layers[ls].x=(e.clientX-r.left)/r.width;layers[ls].y=(e.clientY-r.top)/r.height;if(layers[ls].keys)keyChange(layers[ls],{x:layers[ls].x,y:layers[ls].y});};
c.onpointerup=c.onpointercancel=()=>drag=false;
function render(){
  $('tl').replaceChildren(...clips.map((k,i)=>{const b=document.createElement('button');b.textContent=`${media[k.m].name} (${len(k).toFixed(1)}s)`;b.style.width=`${len(k)/total()*100}%`;b.className='btn btn-sm '+(picked.has(i)?'btn-warning':'btn-secondary');b.onclick=e=>{stop();
    if((e.ctrlKey||e.metaKey||e.shiftKey||window.multi)&&!(picked.has(i)&&picked.size===1)){picked.has(i)?picked.delete(i):picked.add(i);sel=picked.has(i)?i:[...picked][0];}
    else{sel=i;picked=new Set([i]);}seek(before(sel));render();};b.draggable=true;b.ondragstart=e=>e.dataTransfer.setData('clip',i);
    b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();const from=e.dataTransfer.getData('clip');if(from===''||+from===i)return;edit(()=>{clips.splice(i,0,...clips.splice(+from,1));sel=i;});};return b;}));
  $('seek').max=total();
  $('v2').replaceChildren(...layers.map((l,i)=>{const b=document.createElement('button');b.textContent=lm[l.s].name;b.style.left=`${l.start/(total()||1)*100}%`;b.style.width=`${l.dur/(total()||1)*100}%`;b.className=i===ls?'on':'';b.onclick=()=>{ls=i;$('lprops').closest('details').open=true;render();};return b;}));
  $('lprops').disabled=!layers[ls];if(layers[ls])for(const k of LK)$('l_'+k).value=layers[ls][k];$('props').disabled=!clips[sel];
  if(clips[sel])for(const [key] of fields){const i=$('p_'+key);i.value=+clips[sel][key].toFixed(2);i.parentNode.querySelector('output').value=i.type==='range'?i.value:'';}
  $('empty').hidden=!!clips.length;
  $('count').textContent=picked.size>1?`${picked.size} clips selected`:'Selected clip';
}
function stop(){token++;playing=false;media.forEach(m=>m.el.pause());lm.forEach(m=>m.img||m.el.pause());music.pause();if(rec&&rec.state!=='inactive')rec.stop();}
function seek(t){if(!clips.length)return;media.forEach(m=>m.el.pause());let i=0;while(i<clips.length-1&&t>=before(i+1))i++;cur=i;el().currentTime=clips[i].in+(t-before(i))*clips[i].speed;music.currentTime=music.duration?t%music.duration:0;}
function edit(fn,keep){const t=now();stop();past.push(snap());future=[];fn();sel=Math.max(0,Math.min(sel,clips.length-1));cur=0;if(!keep)picked=new Set([sel]);seek(Math.min(t,total()));render();}
function travel(from,to){if(!from.length)return;stop();to.push(snap());load(from.pop());ls=0;sel=cur=0;picked=new Set([0]);seek(0);render();}
function audio(){
  if(ac)return;ac=new AudioContext({sampleRate:48000});out=ac.createMediaStreamDestination();
  const f=(type,hz)=>{const n=ac.createBiquadFilter();n.type=type;n.frequency.value=hz;return n;};
  bus=ac.createGain();hp=f('highpass',10);lp=f('lowpass',22000);eq=[f('lowshelf',200),f('peaking',1000),f('highshelf',4000)];an=ac.createAnalyser();gate=ac.createGain();cp=ac.createDynamicsCompressor();
  [bus,hp,lp,...eq,an,gate,cp].reduce((a,b)=>(a.connect(b),b));cp.connect(ac.destination);cp.connect(out);
  mg=node(music,ac.destination);mg.panner.connect(out);media.forEach(m=>m.gain=node(m.el,bus));lm.forEach(m=>{if(!m.img)m.gain=node(m.el,bus);});
}
function node(e,to){const n=ac.createGain(),p=ac.createStereoPanner();ac.createMediaElementSource(e).connect(n);n.connect(p);p.connect(to);n.panner=p;return n;}
const samples=new Float32Array(2048);
function fx(){
  if(!ac)return;const nr=$('nr').checked;hp.frequency.value=nr?100:10;lp.frequency.value=nr?9000:22000;
  ['bass','mid','treble'].forEach((id,i)=>eq[i].gain.value=+$(id).value);
  an.getFloatTimeDomainData(samples);const rms=Math.sqrt(samples.reduce((a,v)=>a+v*v,0)/samples.length);
  if(window.duckLevel)mg.gain.value*=duckLevel(rms);
  gate.gain.setTargetAtTime(nr&&rms<+$('gate').value?.1:1,ac.currentTime,.05);
  cp.threshold.value=$('comp').checked?-24:0;cp.ratio.value=$('comp').checked?4:1;
}
async function start(i){
  const t=++token,k=clips[i];cur=i;const v=el();
  if(rec&&rec.state==='recording')rec.pause();
  if(Math.abs(v.currentTime-k.in)>.05&&(playing==='next'||v.currentTime>=k.out-.05))v.currentTime=k.in;
  if(v.seeking)await new Promise(r=>v.addEventListener('seeked',r,{once:true}));
  if(t!==token)return;
  v.playbackRate=k.speed;await v.play();if(t!==token)return v.pause();
  playing=true;if(music.src)music.play();if(rec&&rec.state==='paused')rec.resume();
}
async function toggle(){
  if(playing){stop();return;}if(!clips.length)return;audio();await ac.resume();
  if(now()>=total()-.1)seek(0);playing=true;start(cur);
}
function draw(){requestAnimationFrame(draw);if(!busyFast)compose();}
function compose(){
  const label=playing?'❚❚ Pause':'▶ Play';if($('play').textContent!==label)$('play').textContent=label;
  g.filter='none';g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  const k=clips[cur];if(!k)return;const v=el(),pos=(v.currentTime-k.in)/k.speed;
  const fade=k.fade?Math.max(0,Math.min(1,pos/k.fade,(len(k)-pos)/k.fade)):1;
  if(ac){media[k.m].gain.gain.value=capBox.v1mute?0:k.vol*fade*(capBox.v1vol??100)/100;media[k.m].gain.panner.pan.value=(capBox.v1pan||0)/100;mg.panner.pan.value=(capBox.mpan||0)/100;mg.gain.value=+$('mvol').value;}
  const side=k.rot%180,cr=k.crop||[0,0,0,0],vw=v.videoWidth*(1-cr[0]-cr[2]),vh=v.videoHeight*(1-cr[1]-cr[3]),s=Math[k.fill?'max':'min'](c.width/(side?vh:vw),c.height/(side?vw:vh));
  g.save();g.translate(c.width/2,c.height/2);g.scale(k.flip?-1:1,1);g.rotate((k.rot+(k.angle||0))*Math.PI/180);g.scale((k.zoom||100)/100,(k.zoom||100)/100);g.globalAlpha=fade;
  if(k.bright!==100||k.contrast!==100||k.sat!==100)g.filter=`brightness(${k.bright}%) contrast(${k.contrast}%) saturate(${k.sat}%)`;
  if(s&&isFinite(s)&&!capBox.v1hide)g.drawImage(v,cr[0]*v.videoWidth,cr[1]*v.videoHeight,vw,vh,-vw*s/2+(window.followShift&&!k.rot?followShift(k,v.currentTime,vw*s,vh*s)[0]:0),-vh*s/2+(window.followShift&&!k.rot?followShift(k,v.currentTime,vw*s,vh*s)[1]:0),vw*s,vh*s);
  g.restore();
  grade();if(window.effects)effects();if(window.clipMask)clipMask();trans();overlays(now());drawTitles();fx();
  if(window.drawCaption)drawCaption();else{
  g.font=`bold ${c.height/18*capBox.size}px sans-serif`;g.textAlign='center';g.lineWidth=4;g.strokeStyle='#000';g.fillStyle='#fff';
  const cx=c.width*capBox.x,cy=c.height*(capBox.y??+$('cpos').value);g.strokeText($('cap').value,cx,cy);g.fillText($('cap').value,cx,cy);
  }
  if(!v.seeking){$('seek').value=now();$('time').textContent=`${now().toFixed(1)} / ${total().toFixed(1)}s`;}
  if(playing===true&&!v.paused&&(v.currentTime>=k.out-.03)||playing===true&&v.ended){
    v.pause();if(cur<clips.length-1){playing='next';start(cur+1);}else stop();}
}
async function add(list){
  const added=[];
  for(const f of list){const v=document.createElement('video');v.playsInline=true;v.preload='auto';v.src=URL.createObjectURL(f);
    try{await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=no;});}catch{$('msg').textContent=`Cannot open ${f.name}. Try an MP4.`;continue;}
    const m={el:v,name:f.name,file:f};if(ac)m.gain=node(v,bus);media.push(m);
    added.push({m:media.length-1,in:0,out:v.duration,speed:1,vol:1,fade:0,bright:100,contrast:100,sat:100,rot:0,flip:0});}
  if(added.length)edit(()=>clips.push(...added));
}
$('files').onchange=async e=>{await add([...e.target.files]);e.target.value='';};
const stage=$('stage');
stage.ondragover=e=>{e.preventDefault();stage.classList.add('over');};stage.ondragleave=()=>stage.classList.remove('over');
stage.ondrop=e=>{e.preventDefault();stage.classList.remove('over');if(!$('ui').disabled)add([...e.dataTransfer.files].filter(f=>f.type.startsWith('video/')));};
$('song').onchange=e=>{if(e.target.files[0]){stop();music.src=URL.createObjectURL(e.target.files[0]);$('a1').textContent=e.target.files[0].name;}};
$('play').onclick=toggle;
$('seek').oninput=e=>{const t=+e.target.value;stop();seek(t);};
$('split').onclick=()=>{const k=clips[cur];if(!k)return;const at=el().currentTime;if(at-k.in<.1||k.out-at<.1)return;
  edit(()=>{clips.splice(cur,1,{...k,out:at},{...k,in:at});sel=cur+1;});};
$('del').onclick=()=>{if(clips[sel])edit(()=>{clips=clips.filter((_,i)=>!picked.has(i));});};
$('dup').onclick=()=>{if(clips[sel])edit(()=>{clips.splice(sel+1,0,{...clips[sel]});sel++;});};
$('all').onclick=()=>{picked=new Set(clips.map((_,i)=>i));render();};
const move=d=>{const j=sel+d;if(clips[sel]&&clips[j])edit(()=>{[clips[sel],clips[j]]=[clips[j],clips[sel]];sel=j;});};
$('left').onclick=()=>move(-1);$('right').onclick=()=>move(1);
$('undo').onclick=()=>travel(past,future);$('redo').onclick=()=>travel(future,past);
let size=()=>{const a=+$('ar').value,r=+$('res').value;c.width=Math.round(r*Math.max(1,a)/2)*2;c.height=Math.round(r*Math.max(1,1/a)/2)*2;};
$('ar').onchange=$('res').onchange=size;size();
for(const t of ['video/mp4','video/webm'])if(window.MediaRecorder&&MediaRecorder.isTypeSupported(t))$('fmt').add(new Option(t.split('/')[1].toUpperCase(),t));
$('exp').onclick=async()=>{
  if(!clips.length||rec)return;stop();audio();await ac.resume();seek(0);
  const type=$('fmt').value,chunks=[],r=new MediaRecorder(new MediaStream([...c.captureStream(+$('fps').value).getTracks(),...out.stream.getTracks()]),{mimeType:type});
  r.ondataavailable=e=>chunks.push(e.data);
  r.onstop=()=>{rec=null;$('ui').disabled=false;$('dl').href=URL.createObjectURL(new Blob(chunks,{type}));$('dl').download='edited.'+type.split('/')[1];$('dl').hidden=false;$('msg').textContent='Export finished.';};
  rec=r;$('ui').disabled=true;$('dl').hidden=true;$('msg').textContent='Exporting in real time. Keep this tab open and visible.';
  r.start();playing='next';start(0);
};
onkeydown=e=>{if($('ui').disabled||e.ctrlKey||e.metaKey||/INPUT|SELECT|BUTTON/.test(e.target.tagName))return;
  const key=e.key.toLowerCase();
  if(key===' '||key==='k'){e.preventDefault();toggle();}else if(key==='s')$('split').click();else if(key==='delete')$('del').click();
  else if(key==='j'||key==='l'){const t=now()+(key==='j'?-5:5);stop();seek(Math.max(0,Math.min(total(),t)));}};
render();draw();
function dropColour(hex,tol,soft){
  const d=og.getImageData(0,0,off.width,off.height),a=d.data,n=parseInt(hex.slice(1),16),r=n>>16,gr=n>>8&255,b=n&255,t=tol*tol;
  for(let i=0;i<a.length;i+=4){if(!a[i+3])continue;const d2=(a[i]-r)**2+(a[i+1]-gr)**2+(a[i+2]-b)**2;if(d2<t)a[i+3]=0;else if(soft&&d2<(tol+soft)**2)a[i+3]*=(Math.sqrt(d2)-tol)/soft;}
  og.putImageData(d,0,0);
}
