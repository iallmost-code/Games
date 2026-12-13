// Opens the 3D games inside this page instead of going to a new page,
// so full screen stays on. The game's Back button sends a message to close it.
(function(){'use strict';
let frame=null,onClose=null;
function close(){if(!frame)return;frame.remove();frame=null;document.body.classList.remove('p3d-open');const cb=onClose;onClose=null;try{window.focus();}catch{}cb&&cb();}
addEventListener('message',e=>{if(!frame||e.source!==frame.contentWindow||e.origin!==location.origin)return;if(e.data&&e.data.playclub==='close')close();});
window.openPlay3D=function(id,cb){
 if(frame)close();
 onClose=cb||null;
 frame=document.createElement('iframe');frame.className='p3d-frame';frame.title='Play Club 3D game';
 frame.setAttribute('allow','fullscreen; autoplay');frame.setAttribute('allowfullscreen','');
 frame.src='play3d/?game='+encodeURIComponent(id)+'&embed=1';
 document.body.append(frame);document.body.classList.add('p3d-open');
 frame.addEventListener('load',()=>{try{frame.contentWindow.focus();}catch{}});frame.focus();
};
window.closePlay3D=close;
})();
