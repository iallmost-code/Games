(function(root){'use strict';
const catalog=[
 {id:'spot',title:'Difference Detective',tag:'LOOK CLOSELY',desc:'Find what changed in two pictures.',icon:'magnify',scene:0},
 {id:'pattern',title:'Pattern Parade',tag:'THINK & DISCOVER',desc:'Choose what comes next.',icon:'flower',scene:2},
 {id:'maze',title:'Tiger Trails',tag:'A LITTLE ADVENTURE',desc:'Help the tiger find the picnic.',icon:'paw',scene:1},
 {id:'echo',title:'Echo Band',tag:'MUSIC & MEMORY',desc:'Watch the lights. Play them back.',icon:'note',scene:0},
 {id:'sort',title:'Picnic Sort',tag:'SORT & MATCH',desc:'Pack each treasure in its basket.',icon:'basket',scene:3},
 {id:'connect',title:'Star Connect',tag:'MAKE SOMETHING',desc:'Join the stars to reveal a picture.',icon:'star',scene:3},
 {id:'count',title:'Bubble Count',tag:'NUMBERS AT PLAY',desc:'Choose just the right number.',icon:'bubble',scene:1},
 {id:'shadow',title:'Shadow Studio',tag:'SHAPES & SILHOUETTES',desc:'Find the shape behind the shadow.',icon:'moon',scene:2},
 {id:'tower',title:'Rainbow Tower',tag:'BUILD & EXPLORE',desc:'Stack from biggest to smallest.',icon:'tower',scene:2},
 {id:'mix',title:'Color Kitchen',tag:'A SPLASH OF MAGIC',desc:'Mix two colors into something new.',icon:'paint',scene:3}
];
const shapes=['star','heart','moon','flower','note','diamond'];
const int=(r,n)=>Math.min(n-1,Math.max(0,Math.floor(r()*n)));
function shuffled(a,r){a=[...a];for(let i=a.length-1;i>0;i--){const j=int(r,i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function pathTo(edges,start,goal){const q=[start],prev=new Map([[start,null]]);for(let i=0;i<q.length;i++){const at=q[i];if(at===goal){const path=[];for(let p=at;p!==null;p=prev.get(p))path.unshift(p);return path;}for(const n of edges[at]||[])if(!prev.has(n)){prev.set(n,at);q.push(n);}}return [];}
function maze(r){const cols=7,rows=5,edges=Array.from({length:cols*rows},()=>[]),stack=[0],seen=new Set(stack);while(stack.length){const at=stack[stack.length-1],x=at%cols,y=Math.floor(at/cols),next=shuffled([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b])=>a>=0&&a<cols&&b>=0&&b<rows).map(([a,b])=>b*cols+a).filter(n=>!seen.has(n)),r);if(!next.length){stack.pop();continue;}const n=next[0];edges[at].push(n);edges[n].push(at);seen.add(n);stack.push(n);}return{cols,rows,edges,goal:cols*rows-1};}
const constellations=[[[12,64],[25,23],[42,50],[58,15],[73,50],[88,28],[91,78]],[[20,36],[35,18],[50,38],[65,18],[80,36],[76,61],[50,86],[24,61]],[[12,74],[12,30],[30,52],[50,16],[70,52],[88,30],[88,74]]];
function makeData(id,round,r){
 if(id==='spot'){const left=shuffled(shapes.concat(['star','flower']),r),changed=shuffled([0,1,2,3,4,5,6,7],r).slice(0,3+round),right=left.map((v,i)=>changed.includes(i)?shapes[(shapes.indexOf(v)+1+int(r,5))%6]:v);return{left,right,changed,scene:int(r,4)};}
 if(id==='pattern'){const base=shuffled(shapes,r).slice(0,2+round),sequence=Array.from({length:6},(_,i)=>base[i%base.length]),answer=base[6%base.length];return{sequence,answer,choices:shuffled([answer,...shuffled(shapes.filter(v=>v!==answer),r).slice(0,2)],r)};}
 if(id==='maze')return maze(r);
 if(id==='echo')return{sequence:Array.from({length:3+round},()=>int(r,4))};
 if(id==='sort')return{items:shuffled(Array.from({length:9},(_,i)=>['star','flower','note'][i%3]),r),targets:['star','flower','note']};
 if(id==='connect')return{points:constellations[(round+int(r,3))%3]};
 if(id==='count')return{target:4+round+int(r,2),count:12};
 if(id==='shadow'){const answer=shapes[int(r,6)];return{answer,choices:shuffled([answer,...shuffled(shapes.filter(v=>v!==answer),r).slice(0,2)],r)};}
 if(id==='tower'){const order=[5,4,3,2,1];return{order,choices:shuffled(order,r)};}
 if(id==='mix')return [{recipe:['red','yellow'],answer:'orange'},{recipe:['blue','yellow'],answer:'green'},{recipe:['red','blue'],answer:'purple'}][round];
 throw Error('Unknown game: '+id);
}
class Session{
 constructor(id,random=Math.random){if(!catalog.some(g=>g.id===id))throw Error('Unknown game');this.id=id;this.random=random;this.round=0;this.status='playing';this.fresh();}
 fresh(){this.data=makeData(this.id,this.round,this.random);this.picked=new Set();this.cursor=0;this.position=0;this.trail=[0];}
 isComplete(){return this.status==='roundDone'||this.status==='won';}
 input(v){if(this.status!=='playing')return false;const d=this.data;let ok=false,done=false;
  if(this.id==='spot'&&d.changed.includes(v)&&!this.picked.has(v)){this.picked.add(v);ok=true;done=this.picked.size===d.changed.length;}
  if(['pattern','shadow'].includes(this.id)){ok=v===d.answer;done=ok;}
  if(this.id==='maze'&&d.edges[this.position].includes(v)){this.position=v;this.trail.push(v);ok=true;done=v===d.goal;}
  if(this.id==='echo'&&Number.isInteger(v)&&v>=0&&v<4){ok=v===d.sequence[this.cursor];this.cursor=ok?this.cursor+1:0;done=this.cursor===d.sequence.length;}
  if(this.id==='sort'&&v&&Number.isInteger(v.item)&&v.item>=0&&v.item<d.items.length&&!this.picked.has(v.item)&&d.items[v.item]===v.target){this.picked.add(v.item);ok=true;done=this.picked.size===d.items.length;}
  if(this.id==='connect'&&v===this.cursor){ok=true;this.cursor++;done=this.cursor===d.points.length;}
  if(this.id==='count'){if(Number.isInteger(v)&&v>=0&&v<d.count){this.picked.has(v)?this.picked.delete(v):this.picked.add(v);ok=true;}if(v==='check'){ok=this.picked.size===d.target;done=ok;}}
  if(this.id==='tower'&&v===d.order[this.cursor]){this.picked.add(v);this.cursor++;ok=true;done=this.cursor===d.order.length;}
  if(this.id==='mix'){if(['red','yellow','blue'].includes(v)){if(this.picked.has(v)){this.picked.delete(v);ok=true;}else if(this.picked.size<2){this.picked.add(v);ok=true;}}if(v==='check'){ok=this.picked.size===2&&d.recipe.every(x=>this.picked.has(x));done=ok;}}
  if(done)this.status='roundDone';return ok;
 }
 next(){if(this.status!=='roundDone')return false;this.round++;if(this.round>=3){this.status='won';return true;}this.status='playing';this.fresh();return true;}
 hint(){const d=this.data;if(this.id==='spot')return d.changed.find(i=>!this.picked.has(i));if(['pattern','shadow'].includes(this.id))return d.answer;if(this.id==='maze')return pathTo(d.edges,this.position,d.goal)[1];if(this.id==='echo')return d.sequence[this.cursor];if(this.id==='sort'){const item=d.items.findIndex((_,i)=>!this.picked.has(i));return{item,target:d.items[item]};}if(this.id==='connect')return this.cursor;if(this.id==='count')return this.picked.size<d.target?Array.from({length:d.count},(_,i)=>i).find(i=>!this.picked.has(i)):[...this.picked][0];if(this.id==='tower')return d.order[this.cursor];if(this.id==='mix')return d.recipe.find(v=>!this.picked.has(v))||'check';}
}
const api={catalog,Session,pathTo,makeData};root.WonderRules=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
