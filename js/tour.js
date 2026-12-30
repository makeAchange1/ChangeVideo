// First-visit guided tour. Remembered in localStorage, so no cookies are needed.
(()=>{
const steps=[
  [null,'Welcome to ChangeVideo','Make a video in three steps: add, edit, export. Your videos stay on your device.'],
  ['#mon','1. Add and preview','Tap “Add your videos”. Play here, drag text or stickers to move them, and undo any mistake.'],
  ['#time-panel','2. Cut on the timeline','Split, delete and copy clips. Drag a clip to reorder it or its edges to trim. “More” has zoom, markers and voiceover.'],
  ['#rail','Tools','Pick Media, Edit, Overlay, Text, Audio, Filters or Project. Then choose a category at the top of the panel.'],
  ['header','3. Export','Press Export, wait for it to finish, then press Download video. Guide replays this tour.']];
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
