// Text animations and extra transitions
(()=>{
const ANIMS={'':'None',fade:'Fade',up:'Slide up',down:'Drop in',left:'Slide from left',right:'Slide from right',zoom:'Zoom in',pop:'Pop',bounce:'Bounce',spin:'Spin in',type:'Typewriter',wave:'Wave'};
const options=o=>Object.entries(o).map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
const select=(id,label,o)=>`<label>${label}<select class="form-select form-select-sm" id="${id}">${options(o)}</select></label>`;
const clamp=v=>Math.min(1,Math.max(0,v));
function draw(text,x,y,size,anim,age,left){
  g.save();g.font=`bold ${size}px ${capBox.font||'sans-serif'}`;g.textAlign='center';g.lineWidth=4;g.strokeStyle=capBox.edge||'#000';g.fillStyle=capBox.color||'#fff';
  const p=clamp(age/.6),e=1-(1-p)**3,W=c.width;let s=1,r=0,dx=0,dy=0,shown=text;
  if(anim){g.globalAlpha=clamp(left/.4)*(anim==='type'||anim==='wave'?1:clamp(age/.3));
    if(anim==='up')dy=(1-e)*size*2;if(anim==='down')dy=-(1-e)*y;
    if(anim==='left')dx=-(1-e)*W;if(anim==='right')dx=(1-e)*W;
    if(anim==='zoom')s=.2+.8*e;if(anim==='pop')s=p<.7?p/.7*1.25:1.25-(p-.7)/.3*.25;
    if(anim==='bounce')dy=-Math.abs(Math.cos(p*Math.PI*2.5))*(1-p)*size*3;
    if(anim==='spin'){r=(1-e)*Math.PI*2;s=e;}
    if(anim==='type')shown=text.slice(0,Math.floor(age*18));}
  g.translate(x+dx,y+dy);g.rotate(r);g.scale(s||.01,s||.01);
  if(anim==='wave'){g.textAlign='left';let at_=-g.measureText(text).width/2;
    [...text].forEach((ch,i)=>{const h=Math.sin(age*6+i*.6)*size*.15;g.strokeText(ch,at_,h);g.fillText(ch,at_,h);at_+=g.measureText(ch).width;});}
  else{if(anim==='type'){g.textAlign='left';dx=-g.measureText(text).width/2;}else dx=0;g.strokeText(shown,dx,0);g.fillText(shown,dx,0);}
  g.restore();
}
window.drawTitles=function(){const t=now();for(const o of titles)if(t>=o.start&&t<o.start+o.dur)draw(o.text,c.width*(o.x??.5),c.height*(o.y??.8),c.height/16*(o.size??1),o.anim,t-o.start,o.start+o.dur-t);};
window.drawCaption=()=>{const t=now();if($('cap').value)draw($('cap').value,c.width*capBox.x,c.height*(capBox.y??+$('cpos').value),c.height/18*capBox.size,capBox.anim,t,total()-t);};
$('t_add').before(mk(select('t_anim','Title animation',ANIMS)));
$('cap').after(mk(select('c_anim','Caption animation',ANIMS)));
// The title selected on the preview changes alone; otherwise all titles change
$('t_anim').onchange=e=>{const one=window.current?.type==='title'?window.current.obj:null;edit(()=>titles.forEach(o=>{if(!one||o===one)o.anim=e.target.value;}),true);};
$('c_anim').onchange=e=>edit(()=>capBox.anim=e.target.value,true);
const add=$('t_add').onclick;$('t_add').onclick=()=>{add();const o=titles.at(-1);if(o){o.anim=$('t_anim').value;render();}};

// ---- Transitions ----
const TR={black:'Dip to black',white:'Dip to white',slideR:'Slide right',slideU:'Slide up',slideD:'Slide down',push:'Push',zoomIn:'Zoom in',zoomOut:'Zoom out',spin:'Spin',circle:'Circle open',diamond:'Diamond open',clock:'Clock wipe',wipeUp:'Wipe up',blinds:'Blinds',blur:'Blur',glitch:'Glitch',pixel:'Pixelate'};
$('tr').insertAdjacentHTML('beforeend',options(TR));
$('tr').parentNode.after(mk('<label>Transition length<input type="range" class="form-range" id="tr_dur" min="0.2" max="2" step="0.1" value="0.8"></label>'));
$('tr_dur').onchange=e=>edit(()=>picked.forEach(i=>clips[i].trd=+e.target.value),true);
const old=document.createElement('canvas'),prev=document.createElement('canvas'),next=document.createElement('canvas'),tiny=document.createElement('canvas');let shown=0;
const copy=(to,from,w=from.width,h=from.height)=>{if(to.width!==w||to.height!==h){to.width=w;to.height=h;}const x=to.getContext('2d');x.clearRect(0,0,w,h);x.drawImage(from,0,0,w,h);};
window.trans=function(){
  const k=clips[cur],p=(el().currentTime-k.in)/k.speed/Math.min(k.trd||.8,len(k));
  if(cur!==shown){copy(old,prev);shown=cur;}
  if(old.width)window.liveOld?.(old);
  if(!k.tr||!cur||p<0||p>=1||!old.width){if(!el().seeking)copy(prev,c);return;}
  const W=c.width,H=c.height,R=Math.hypot(W,H)/2,q=1-p,put=(img,x=0,y=0)=>g.drawImage(img,x,y,W,H);
  const zoom=(s,a,r=0)=>{g.globalAlpha=a;g.translate(W/2,H/2);g.rotate(r);g.scale(s,s);g.drawImage(old,-W/2,-H/2,W,H);};
  const clip=path=>{g.beginPath();g.rect(0,0,W,H);path();g.clip('evenodd');put(old);};
  g.save();
  switch(k.tr){
    case 'cross':g.globalAlpha=q;put(old);break;
    case 'black':case 'white':if(p<.5)put(old);g.globalAlpha=1-Math.abs(p*2-1);g.fillStyle=k.tr;g.fillRect(0,0,W,H);break;
    case 'slide':put(old,-p*W);break;case 'slideR':put(old,p*W);break;
    case 'slideU':put(old,0,-p*H);break;case 'slideD':put(old,0,p*H);break;
    case 'push':copy(next,c);put(old,-p*W);put(next,q*W);break;
    case 'zoomIn':zoom(1+p,q);break;case 'zoomOut':zoom(q,q);break;case 'spin':zoom(q,1,p*Math.PI*2);break;
    case 'circle':clip(()=>{g.moveTo(W/2+p*R,H/2);g.arc(W/2,H/2,p*R,0,7);});break;
    case 'diamond':clip(()=>{const d=p*(W+H)/2;g.moveTo(W/2,H/2-d);g.lineTo(W/2+d,H/2);g.lineTo(W/2,H/2+d);g.lineTo(W/2-d,H/2);g.closePath();});break;
    case 'clock':g.beginPath();g.moveTo(W/2,H/2);g.arc(W/2,H/2,R,-Math.PI/2+p*Math.PI*2,Math.PI*1.5);g.clip();put(old);break;
    case 'wipe':g.beginPath();g.rect(p*W,0,W,H);g.clip();put(old);break;
    case 'wipeUp':g.beginPath();g.rect(0,0,W,q*H);g.clip();put(old);break;
    case 'blinds':g.beginPath();for(let i=0;i<10;i++)g.rect(0,i*H/10,W,q*H/10);g.clip();put(old);break;
    case 'blur':g.globalAlpha=q;g.filter=`blur(${p*24}px)`;put(old);break;
    case 'glitch':if(p<.75)for(let i=0;i<14;i++){const h=old.height/14,dx=Math.sin(i*91+Math.floor(p*20)*47)*W*.12;g.drawImage(old,0,i*h,old.width,h,dx,i*H/14,W,H/14+1);}break;
    case 'pixel':{const f=Math.max(6,Math.round(120*Math.abs(p-.5)));if(p<.5)copy(tiny,old,f,Math.ceil(f*H/W));else copy(tiny,c,f,Math.ceil(f*H/W));g.imageSmoothingEnabled=false;put(tiny);break;}
  }
  g.restore();
};
const before_=render;render=function(){before_();const k=clips[sel];if(k){$('tr').value=k.tr||'';$('tr_dur').value=k.trd||.8;}$('c_anim').value=capBox.anim||'';};
render();
})();
