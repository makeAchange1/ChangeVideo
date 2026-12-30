// Lighter playback with heavy effects, and AI voiceover from text
(()=>{
const say=t=>$('msg').textContent=t;

// ---- While playing, shrink the preview if pixel effects are on. Paused frames and exports stay sharp. ----
const heavy=()=>{const k=clips[cur];return !!k&&(!!lut||(k.cv||[]).some(Boolean)||!!k.hsl||!!k.wheels||Object.values(k.fx||{}).some(Boolean)||layers.some(l=>l.key||l.col));};
let light=false;
const base=compose;
compose=function(){
  const want=playing===true&&!rec&&!busyFast&&heavy();
  if(want&&!light){const f=360/Math.min(c.width,c.height);if(f<1){c.width=Math.round(c.width*f/2)*2;c.height=Math.round(c.height*f/2)*2;light=true;}}
  else if(!want&&light){light=false;if(!rec&&!busyFast)size();}
  base();
};

// ---- AI voiceover (English). SpeechT5 runs in the browser; the model downloads on first use. ----
$('voice').closest('.bar');
$('nr').closest('details').prepend(mk(`<div class="mb-2"><b>AI voiceover (English)</b><textarea class="form-control form-control-sm mb-1" id="tts_text" rows="2" maxlength="600" placeholder="Type what the voice should say"></textarea><button type="button" class="btn btn-sm btn-outline-light" id="tts_go">Create voice at playhead</button></div>`));
let tts;
function wav(samples,rate){
  const v=new DataView(new ArrayBuffer(44+samples.length*2)),s=(o,t)=>[...t].forEach((ch,i)=>v.setUint8(o+i,ch.charCodeAt(0)));
  s(0,'RIFF');v.setUint32(4,36+samples.length*2,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,samples.length*2,true);
  samples.forEach((x,i)=>v.setInt16(44+i*2,Math.max(-1,Math.min(1,x))*32767,true));return new Blob([v],{type:'audio/wav'});
}
window.loadVoice=async()=>{
  const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2');
  const run=await pipeline('text-to-speech','Xenova/speecht5_tts',{dtype:'fp32'});
  return text=>run(text,{speaker_embeddings:'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/speaker_embeddings.bin'});
};
$('tts_go').onclick=async()=>{
  const text=$('tts_text').value.trim();if(!text){say('Type some text first.');return;}
  const start=now();stop();$('tts_go').disabled=true;say('Creating the voice. The first time downloads the model and can take a few minutes.');
  try{
    tts||=await loadVoice();const {audio:data,sampling_rate}=await tts(text);
    const file=new File([wav(data,sampling_rate)],'AI voice',{type:'audio/wav'}),v=document.createElement('video');v.src=URL.createObjectURL(file);
    const src={el:v,name:'AI voice',file,img:false,audio:true};if(ac)src.gain=node(v,bus);lm.push(src);
    edit(()=>{layers.push({s:lm.length-1,start,dur:data.length/sampling_rate,x:.5,y:.5,scale:40,op:100,blend:'source-over',mask:'none',msize:80,feather:0,inv:0});ls=layers.length-1;},true);say('Voice added to the timeline.');
  }catch(e){console.warn(e);say('Could not create the voice: '+e.message);}
  $('tts_go').disabled=false;
};
render();
})();
