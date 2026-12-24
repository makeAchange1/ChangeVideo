// First-visit guided tour. Remembered in localStorage, so no cookies are needed.
(()=>{
const steps=[
  [null,'Welcome to ChangeVideo','This short tour shows what each area does. Your videos stay on your device.'],
  ['#rail','Tool bar','Pick a tool to see only its controls: Media, Clip, Overlay, Text, Audio, Colour and Settings. Start with Media to import videos.'],
  ['#mon','Program monitor','Preview your edit, play or pause, undo and redo. Drag a selected overlay here to move it. Keys: Space or K plays, J and L jump 5 seconds.'],
  ['#time-panel','Timeline: editing','Split, delete, move, duplicate and select several clips. Drag clips to reorder them and drag their edges to trim, with snapping to the playhead. Zoom in for detail.'],
  ['#time-panel','Timeline: tracks and saving','V2 holds overlays, V1 shows clips with waveforms and A1 shows music. Record a voiceover from the playhead. Your work auto-saves in this browser; New project erases it.'],
  ['#fx','Clip and overlay controls','Set clip trim, speed, volume, fades, colour, rotation and transitions. Overlays have timing, opacity, blend, masks, green screen and keyframes.'],
  ['#fx','Sound, text and colour','Use noise reduction, tone controls and the compressor. Add a caption, timed titles or English auto-captions, and grade with curves or a .cube LUT.'],
  ['header','Export','Press Fast export, or Export video if your browser does not support it, then press Download video. The Guide button replays this tour.']];
const block=document.createElement('div'),card=document.createElement('div');
block.className='tour-block';card.className='tour-card';card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-labelledby','tour-title');
card.innerHTML='<h5 id="tour-title"></h5><p></p><div class="d-flex gap-2 align-items-center"><small class="me-auto"></small><button class="btn btn-sm btn-link" data-a="skip">Skip</button><button class="btn btn-sm btn-outline-light" data-a="back">Back</button><button class="btn btn-sm btn-warning" data-a="next"></button></div>';
const q=s=>card.querySelector(s);let n=0,target;
function show(){
  target?.classList.remove('tour-on');
  const [sel,title,text]=steps[n];target=sel&&document.querySelector(sel);
  target?.classList.add('tour-on');target?.scrollIntoView({block:'nearest'});
  card.classList.toggle('top',sel==='#time-panel');
  q('h5').textContent=title;q('p').textContent=text;q('small').textContent=`${n+1} of ${steps.length}`;
  q('[data-a=back]').disabled=!n;q('[data-a=next]').textContent=n===steps.length-1?'Finish':'Next';q('[data-a=next]').focus();
}
function end(){target?.classList.remove('tour-on');block.remove();card.remove();try{localStorage.setItem('cv-tour','done');}catch{}}
function start(){n=0;document.body.append(block,card);show();}
card.onclick=e=>{const a=e.target.dataset.a;if(a==='skip'||a==='next'&&n===steps.length-1)end();else if(a){n+=a==='next'?1:-1;show();}};
card.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')end();};
const b=document.createElement('button');b.className='btn btn-sm btn-outline-light';b.textContent='? Guide';b.onclick=start;
document.querySelector('header .me-auto').after(b);
let seen;try{seen=localStorage.getItem('cv-tour');}catch{}
if(!seen)start();
})();
