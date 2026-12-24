// Music search: openly licensed tracks from the Openverse API (commercial use and editing allowed)
(()=>{
const box=mk('<details open><summary>Find music by name</summary><div class="input-group input-group-sm mb-1"><input class="form-control" id="m_q" placeholder="Song, mood or artist" aria-label="Music search"><button class="btn btn-primary" id="m_go">Search</button></div><div id="m_links" class="small mb-1"></div><div id="m_list"></div></details>');
$('prj').append(box);
const say=t=>$('msg').textContent=t;
async function search(){
  const q=$('m_q').value.trim();if(!q)return;
  const e=encodeURIComponent(q);
  $('m_links').innerHTML=`Listen only: <a target="_blank" rel="noopener" href="https://open.spotify.com/search/${e}">Spotify</a> | <a target="_blank" rel="noopener" href="https://music.youtube.com/search?q=${e}">YouTube Music</a>`;
  $('m_list').textContent='Searching…';$('m_go').disabled=true;
  try{
    const r=await fetch(`https://api.openverse.org/v1/audio/?q=${e}&license_type=commercial,modification&page_size=10`);
    if(!r.ok)throw Error(r.status===429?'Search limit reached. Try again later.':'Search failed.');
    const {results}=await r.json();
    $('m_list').replaceChildren(...results.map(card));
    if(!results.length)$('m_list').textContent='No free tracks found. Try another word.';
  }catch(err){$('m_list').textContent=err.message;}
  finally{$('m_go').disabled=false;}
}
function card(t){
  const d=mk('<div class="border rounded p-2 mb-1"><div></div><small class="text-secondary d-block"></small><audio controls preload="none" class="w-100"></audio><button class="btn btn-sm btn-outline-warning">Use and download</button> <a class="small" target="_blank" rel="noopener">Source</a></div>');
  d.children[0].textContent=t.title||'Untitled';
  d.children[1].textContent=`${t.creator||'Unknown'}, CC ${t.license.toUpperCase()}`;
  d.querySelector('audio').src=t.url;
  if(/^https?:/.test(t.foreign_landing_url))d.querySelector('a').href=t.foreign_landing_url;
  d.querySelector('button').onclick=e=>use(t,e.target);
  return d;
}
async function use(t,button){
  button.disabled=true;say('Downloading the track…');
  try{
    const r=await fetch(t.url);if(!r.ok)throw Error();
    const blob=await r.blob(),name=`${(t.title||'music').replace(/[^\p{L}\p{N} _-]/gu,'')}.${t.filetype||'mp3'}`;
    stop();song=new File([blob],name,{type:blob.type||'audio/mpeg'});
    music.src=URL.createObjectURL(song);$('a1').textContent=name;
    const a=document.createElement('a');a.href=URL.createObjectURL(song);a.download=name;a.click();
    say(`Added to A1. Credit it in your video description: ${t.attribution||t.title+' by '+t.creator}`);
  }catch{say('This site blocks direct download. Press Source, download it there, then add it with the Music button.');}
  finally{button.disabled=false;}
}
$('m_go').onclick=search;$('m_q').onkeydown=e=>{if(e.key==='Enter')search();};
})();
