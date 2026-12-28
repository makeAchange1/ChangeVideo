// Friendlier UI: one Export button, pop-up messages, tooltips and a clear empty state
(()=>{
$('exp').hidden=true;
const msg=$('msg');let timer;msg.className='toast-msg';
const show=()=>{msg.classList.add('on');clearTimeout(timer);if(!busyFast&&!rec)timer=setTimeout(()=>msg.classList.remove('on'),6000);};
new MutationObserver(show).observe(msg,{childList:true,characterData:true,subtree:true});show();
msg.onclick=()=>msg.classList.remove('on');
const tips={split:'Cut the clip at the playhead (S)',del:'Delete selected clips (Delete)',left:'Move clip earlier',right:'Move clip later',dup:'Copy the selected clip',all:'Select every clip',undo:'Undo',redo:'Redo',voice:'Record your voice from the playhead',fresh:'Erase this project and start again'};
for(const [id,t] of Object.entries(tips))$(id).title=t;
const needs=['split','del','left','right','dup','all','voice','play'];
const inner=render;render=function(){inner();const none=!clips.length;for(const id of needs)$(id).disabled=none;};
render();
})();
