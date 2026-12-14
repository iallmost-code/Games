// Little Learners: trace letters and numbers with a finger, and make music with an animal band.
// Made for the youngest player: huge buttons, no reading needed to play, nothing can go wrong.
(function(){'use strict';
// ---- stroke shapes, in a 100 x 100 box (y goes down)
const L=(x1,y1,x2,y2)=>{const n=Math.max(2,Math.ceil(Math.hypot(x2-x1,y2-y1)/3)),o=[];for(let i=0;i<=n;i++)o.push([x1+(x2-x1)*i/n,y1+(y2-y1)*i/n]);return o;};
const A=(cx,cy,rx,ry,a0,a1)=>{const n=Math.max(4,Math.ceil(Math.abs(a1-a0)/6)),o=[];for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*Math.PI/180;o.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*ry]);}return o;};
const P=(...parts)=>parts.flat();
const SHAPES={
 A:[L(50,8,18,92),L(50,8,82,92),L(30,62,70,62)],
 B:[L(25,8,25,92),P(L(25,8,55,8),A(55,29,19,21,-90,90),L(55,50,25,50)),P(L(25,50,58,50),A(58,71,21,21,-90,90),L(58,92,25,92))],
 C:[A(56,50,32,42,-40,-320)],
 D:[L(25,8,25,92),P(L(25,8,42,8),A(42,50,34,42,-90,90),L(42,92,25,92))],
 E:[L(25,8,25,92),L(25,8,74,8),L(25,50,64,50),L(25,92,74,92)],
 F:[L(25,8,25,92),L(25,8,74,8),L(25,50,64,50)],
 G:[A(54,50,32,42,-40,-360),L(86,50,60,50)],
 H:[L(22,8,22,92),L(78,8,78,92),L(22,50,78,50)],
 I:[L(50,8,50,92),L(30,8,70,8),L(30,92,70,92)],
 J:[P(L(66,8,66,66),A(46,66,20,26,0,180))],
 K:[L(25,8,25,92),L(76,8,25,56),L(42,42,78,92)],
 L:[P(L(25,8,25,92),L(25,92,76,92))],
 M:[P(L(16,92,16,8),L(16,8,50,62),L(50,62,84,8),L(84,8,84,92))],
 N:[P(L(22,92,22,8),L(22,8,78,92),L(78,92,78,8))],
 O:[A(50,50,32,42,-90,270)],
 P:[L(25,8,25,92),P(L(25,8,55,8),A(55,29,21,21,-90,90),L(55,50,25,50))],
 Q:[A(50,48,32,40,-90,270),L(58,70,84,96)],
 R:[L(25,8,25,92),P(L(25,8,55,8),A(55,29,21,21,-90,90),L(55,50,25,50)),L(45,50,78,92)],
 S:[P(A(50,29,24,21,-15,-270),A(50,71,26,21,-90,165))],
 T:[L(14,8,86,8),L(50,8,50,92)],
 U:[P(L(22,8,22,62),A(50,62,28,30,180,0),L(78,62,78,8))],
 V:[P(L(16,8,50,92),L(50,92,84,8))],
 W:[P(L(10,8,29,92),L(29,92,50,34),L(50,34,71,92),L(71,92,90,8))],
 X:[L(20,8,80,92),L(80,8,20,92)],
 Y:[P(L(20,8,50,50),L(50,50,50,92)),L(80,8,50,50)],
 Z:[P(L(20,8,80,8),L(80,8,20,92),L(20,92,80,92))],
 0:[A(50,50,28,42,-90,270)],
 1:[P(L(34,22,52,8),L(52,8,52,92)),L(32,92,72,92)],
 2:[P(A(50,32,26,24,-165,0),L(76,32,22,92),L(22,92,80,92))],
 3:[P(A(48,29,24,21,-160,90),A(48,71,27,21,-90,160))],
 4:[P(L(62,92,62,8),L(62,8,18,66),L(18,66,84,66))],
 5:[P(L(74,8,30,8),L(30,8,28,46)),A(50,66,27,26,-125,150)],
 6:[P(A(70,52,44,44,-100,-180),A(50,68,26,24,180,540))],
 7:[P(L(20,8,80,8),L(80,8,40,92))],
 8:[P(A(50,29,22,21,90,-270),A(50,71,26,21,-90,270))],
 9:[A(50,32,25,24,0,360),L(75,32,70,92)],
};
const WORDS={A:['🍎','Apple'],B:['🐝','Bee'],C:['🐱','Cat'],D:['🐶','Dog'],E:['🥚','Egg'],F:['🐸','Frog'],G:['🍇','Grapes'],H:['🐴','Horse'],I:['🍦','Ice cream'],J:['🧃','Juice'],K:['🪁','Kite'],L:['🦁','Lion'],M:['🌙','Moon'],N:['🪺','Nest'],O:['🐙','Octopus'],P:['🐧','Penguin'],Q:['👑','Queen'],R:['🌈','Rainbow'],S:['⭐','Star'],T:['🐢','Turtle'],U:['☂️','Umbrella'],V:['🎻','Violin'],W:['🐳','Whale'],X:['🎄','X-mas tree'],Y:['🧶','Yarn'],Z:['🦓','Zebra']};
const NUMS=['🍓','🐞','🐟','🌸','⭐','🍪','🎈','🐥','🍎','🦋'];
const LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),DIGITS='0123456789'.split('');
const INK=['#ff5f8f','#7c5cff','#2fbf71','#ff9b45','#3d8fe6','#e2b51f'];

window.createLittleRoom=function(options){
 const root=document.createElement('section');root.className='lil-root';options.parent.append(root);
 let actx=null,cleanup=[];const muted=()=>options.getMuted&&options.getMuted();
 const el=(tag,cls,parent=root,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;parent.append(n);return n;};
 const btn=(html,cls,parent,fn)=>{const b=el('button',cls,parent);b.type='button';b.innerHTML=html;b.onclick=fn;return b;};
 function ac(){
  // play as media so an iPhone's silent switch does not hush the music
  try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback';}catch{}
  if(!actx||actx.state==='closed'){try{actx=new(window.AudioContext||window.webkitAudioContext)();const b=actx.createBuffer(1,1,22050),s=actx.createBufferSource();s.buffer=b;s.connect(actx.destination);s.start(0);}catch{}}
  // phones pause (or "interrupt") sound when the app was in the background: wake it up again
  if(actx&&actx.state!=='running')try{actx.resume();}catch{}
  return actx;}
 function say(text){if(muted())return;try{const u=new SpeechSynthesisUtterance(text);u.rate=0.85;u.pitch=1.2;speechSynthesis.cancel();speechSynthesis.speak(u);}catch{}}
 function chime(notes=[523,659,784,1047]){if(muted()||!ac())return;const t=actx.currentTime;notes.forEach((f,i)=>{const o=actx.createOscillator(),g=actx.createGain();o.type='triangle';o.frequency.value=f;o.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(0.0001,t+i*0.1);g.gain.exponentialRampToValueAtTime(0.15,t+i*0.1+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+i*0.1+0.35);o.start(t+i*0.1);o.stop(t+i*0.1+0.4);});}
 function stopAll(){cleanup.forEach(f=>f());cleanup=[];try{speechSynthesis.cancel();}catch{}}
 function top(title,back){root.replaceChildren();const h=el('div','lil-top');btn('◀ '+(back?'Little Learners':'Home'),'lil-back',h,()=>{stopAll();back?menu():options.onHome();});el('strong','',h,title);
  if(options.setMuted){const s=btn('','lil-back lil-sound',h,()=>{options.setMuted(!muted());show();if(!muted()){ac();chime([660,880]);}});const show=()=>{s.textContent=muted()?'🔇 Sound off':'🔊 Sound on';s.setAttribute('aria-label',muted()?'Sound is off. Tap to turn it on':'Sound is on. Tap to turn it off');};show();}
  return h;}

 // ---- the menu: three huge picture buttons
 function menu(){
  top('LITTLE LEARNERS');
  el('h1','lil-title',root,'What do you want to do?');
  const row=el('div','lil-menu');
  for(const [img,name,fn,cls] of [['little_abc','Trace letters',()=>trace(LETTERS,0),'abc'],['little_123','Trace numbers',()=>trace(DIGITS,0),'num'],['little_band','Animal band',band,'band']]){
   const b=btn(`<img src="assets/littles/${img}.webp" alt=""><span>${name}</span>`,'lil-big '+cls,row,()=>{chime([660,880]);fn();});
   b.onpointerenter=()=>{};
  }
 }

 // ---- tracing
 function trace(list,index){
  stopAll();const ch=list[index],isNum=/\d/.test(ch);
  const h=top(isNum?'TRACE NUMBERS':'TRACE LETTERS',true);
  const wrap=el('div','lil-trace');
  const cv=el('canvas','lil-canvas',wrap);cv.width=600;cv.height=600;const g=cv.getContext('2d');
  const side=el('div','lil-side',wrap);
  const pic=el('div','lil-pic',side);
  const word=el('div','lil-word',side);
  const nav=el('div','lil-nav',side);
  btn('◀','lil-arrow',nav,()=>trace(list,(index+list.length-1)%list.length));
  btn('↺','lil-arrow',nav,()=>trace(list,index));
  btn('▶','lil-arrow',nav,()=>trace(list,(index+1)%list.length));
  const strip=el('div','lil-strip',root);
  list.forEach((c,i)=>btn(c,'lil-chip'+(i===index?' on':''),strip,()=>trace(list,i)));
  // show what it is
  if(isNum){const n=+ch;pic.textContent=n?NUMS[n].repeat(n):'🫙';pic.classList.toggle('many',n>3);word.textContent=n===0?'zero':['','one','two','three','four','five','six','seven','eight','nine'][n];}
  else{pic.textContent=WORDS[ch][0];word.textContent=ch+' is for '+WORDS[ch][1];}
  setTimeout(()=>say(isNum?ch:ch),250);
  const S=5.2,OX=40,OY=40,strokes=SHAPES[ch].map(pts=>({pts:pts.map(([x,y])=>[OX+x*S,OY+y*S]),hit:new Array(pts.length).fill(false),done:false}));
  const ink=INK[index%INK.length];let lines=[],cur=null,finished=false,t0=performance.now();
  function draw(now){
   g.clearRect(0,0,600,600);
   g.fillStyle='#fffaf3';g.beginPath();g.roundRect(0,0,600,600,40);g.fill();
   g.lineCap='round';g.lineJoin='round';
   // the shape to follow: wide and soft, with a dotted middle
   for(const s of strokes){g.strokeStyle=s.done?'#d9f5e6':'#ece6f6';g.lineWidth=64;g.beginPath();s.pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}
   g.setLineDash([2,18]);g.strokeStyle='#b8acd6';g.lineWidth=8;for(const s of strokes){if(s.done)continue;g.beginPath();s.pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}g.setLineDash([]);
   // what they drew
   g.strokeStyle=ink;g.lineWidth=30;for(const l of lines){g.beginPath();l.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}
   // a bouncing start dot on the next stroke
   const next=strokes.find(s=>!s.done);
   if(next&&!finished){const k=next.hit.findIndex(v=>!v),[x,y]=next.pts[Math.max(0,k)];const r=20+Math.sin(now/180)*5;g.fillStyle='#2fbf71';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle='#fff';g.font='bold 22px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('★',x,y+1);
    // an arrow showing which way to go
    const j=Math.min(next.pts.length-1,Math.max(0,k)+4),[ax,ay]=next.pts[j];if(j!==Math.max(0,k)){const a=Math.atan2(ay-y,ax-x);g.strokeStyle='#2fbf71';g.lineWidth=6;g.beginPath();g.moveTo(x+Math.cos(a)*30,y+Math.sin(a)*30);g.lineTo(x+Math.cos(a)*52,y+Math.sin(a)*52);g.stroke();g.beginPath();g.moveTo(x+Math.cos(a)*56,y+Math.sin(a)*56);g.lineTo(x+Math.cos(a+2.5)*14+Math.cos(a)*56,y+Math.sin(a+2.5)*14+Math.sin(a)*56);g.lineTo(x+Math.cos(a-2.5)*14+Math.cos(a)*56,y+Math.sin(a-2.5)*14+Math.sin(a)*56);g.closePath();g.fillStyle='#2fbf71';g.fill();}}
   if(finished){const k=Math.min(1,(now-finished)/600);g.save();g.globalAlpha=k;g.font='bold 90px system-ui';g.textAlign='center';g.fillText('🌟',300,300+Math.sin(now/200)*10);g.restore();}
  }
  let raf=0;const loop=now=>{draw(now);raf=requestAnimationFrame(loop);};raf=requestAnimationFrame(loop);cleanup.push(()=>cancelAnimationFrame(raf));
  const pos=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width*600,(e.clientY-r.top)/r.height*600];};
  function touch(x,y){
   // the next unfinished stroke gets the credit (any part of it, either way round)
   for(const s of strokes){if(s.done)continue;
    let any=false;s.pts.forEach(([px,py],i)=>{if(Math.hypot(px-x,py-y)<46){s.hit[i]=true;any=true;}});
    const share=s.hit.filter(Boolean).length/s.hit.length;
    if(share>0.86){s.done=true;s.hit.fill(true);tone(523+strokes.filter(z=>z.done).length*120);}
    if(any)break;}
   if(!finished&&strokes.every(s=>s.done)){finished=performance.now();chime();setTimeout(()=>say(isNum?ch+'!':ch+' is for '+WORDS[ch][1]),300);burst();setTimeout(()=>{if(root.contains(cv))trace(list,(index+1)%list.length);},2600);}
  }
  function tone(f){if(muted()||!ac())return;const o=actx.createOscillator(),gg=actx.createGain(),t=actx.currentTime;o.type='sine';o.frequency.value=f;o.connect(gg);gg.connect(actx.destination);gg.gain.setValueAtTime(0.12,t);gg.gain.exponentialRampToValueAtTime(0.0001,t+0.25);o.start(t);o.stop(t+0.3);}
  function burst(){for(let i=0;i<14;i++){const s=el('i','lil-spark',wrap,['⭐','✨','💖','🎉'][i%4]);s.style.left=(150+Math.random()*300)+'px';s.style.top=(150+Math.random()*300)+'px';s.style.setProperty('--dx',(Math.random()*240-120)+'px');s.style.setProperty('--dy',(-Math.random()*200-40)+'px');setTimeout(()=>s.remove(),1400);}}
  cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);const p=pos(e);cur=[p];lines.push(cur);touch(...p);};
  cv.onpointermove=e=>{if(!cur)return;const p=pos(e);cur.push(p);touch(...p);};
  cv.onpointerup=cv.onpointercancel=()=>{cur=null;};
  return {strokes,touch};
 }

 // ---- the animal band
 const BAND=[['cow','Moo',196,'sawtooth'],['sheep','Baa',220,'triangle'],['horse','Neigh',247,'square'],['puppy','Woof',262,'square'],['bunny','Hop',294,'sine'],['frog','Ribbit',330,'square'],['chick','Peep',392,'sine'],['grump','Bonk',440,'triangle']];
 const SONG=[0,0,4,4,5,5,4,3,3,2,2,1,1,0];// a simple up-and-down tune, played on the animals
 function band(){
  stopAll();top('ANIMAL BAND',true);
  el('h1','lil-title small',root,'Tap an animal to make music!');
  const grid=el('div','lil-band');const pads=[];
  const playPad=(i,len=0.35)=>{const [k,,f,type]=BAND[i],b=pads[i];b.classList.remove('hop');void b.offsetWidth;b.classList.add('hop');
   const n=el('i','lil-note',b,['♪','♫','♬'][Math.floor(Math.random()*3)]);setTimeout(()=>n.remove(),900);
   if(muted()||!ac())return;const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain(),lp=actx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2200;
   o.type=type;o.frequency.setValueAtTime(f*2,t);if(k==='frog'){o.frequency.setValueAtTime(f*1.5,t);o.frequency.exponentialRampToValueAtTime(f*2.2,t+0.12);}if(k==='cow'){o.frequency.setValueAtTime(f*1.8,t);o.frequency.linearRampToValueAtTime(f*2,t+0.2);}
   const v=actx.createOscillator(),vg=actx.createGain();v.frequency.value=k==='sheep'?7:5;vg.gain.value=k==='sheep'?14:4;v.connect(vg);vg.connect(o.frequency);v.start(t);v.stop(t+len+0.1);
   o.connect(lp);lp.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(type==='square'||type==='sawtooth'?0.13:0.3,t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+len);o.start(t);o.stop(t+len+0.05);};
  BAND.forEach(([k,sound],i)=>{const b=btn(`<img src="assets/littles/band_${k}.webp" alt=""><span>${sound}!</span>`,'lil-pad',grid,()=>{playPad(i);if(game)game.press(i);});b.setAttribute('aria-label',k+' says '+sound);pads.push(b);});
  const row=el('div','lil-row');let timers=[];const clear=()=>{timers.forEach(clearTimeout);timers=[];pads.forEach(p=>p.classList.remove('glow'));};cleanup.push(clear);
  btn('🎵 Play a song','lil-btn',row,()=>{clear();game=null;SONG.forEach((n,i)=>timers.push(setTimeout(()=>{pads.forEach(p=>p.classList.remove('glow'));pads[n].classList.add('glow');playPad(n,0.45);},i*450)));timers.push(setTimeout(clear,SONG.length*450+200));});
  let game=null;const msg=el('div','lil-msg',row,'');
  btn('🙈 Copy me!','lil-btn',row,()=>{clear();game={seq:[Math.floor(Math.random()*8),Math.floor(Math.random()*8)],at:0,listen:false,press(i){if(!this.listen)return;if(i===this.seq[this.at]){this.at++;if(this.at===this.seq.length){this.listen=false;msg.textContent='🎉 Yes! '+this.seq.length+' in a row!';chime();this.seq.push(Math.floor(Math.random()*8));timers.push(setTimeout(()=>show(),1500));}}else{this.listen=false;msg.textContent='Oops! Watch again 👀';timers.push(setTimeout(()=>show(),1300));}}};show();});
  function show(){if(!game)return;game.at=0;msg.textContent='Watch and listen…';game.seq.forEach((n,i)=>timers.push(setTimeout(()=>{pads.forEach(p=>p.classList.remove('glow'));pads[n].classList.add('glow');playPad(n);},i*650+300)));timers.push(setTimeout(()=>{pads.forEach(p=>p.classList.remove('glow'));game.listen=true;msg.textContent='Your turn!';},game.seq.length*650+400));}
 }
 menu();
 return {destroy(){stopAll();root.remove();},trace,band,menu,get root(){return root;}};
};
})();
