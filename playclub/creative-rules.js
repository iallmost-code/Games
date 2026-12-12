(function(root){'use strict';
const catalog=[{id:'jelly',title:'Jellyfish Picnic',desc:'Catch a meadow full of jellyfish.',world:'ocean',icon:'jelly'},{id:'dig',title:'Dino Dig',desc:'Brush the sand. Discover a fossil.',world:'dino',icon:'dino'},{id:'space',title:'Space Post',desc:'Fly special deliveries to the planets.',world:'space',icon:'rocket'},{id:'bake',title:'Cupcake Bakery',desc:'Make a cupcake your very own way.',world:'bakery',icon:'cupcake'},{id:'pet',title:'Cozy Pet Care',desc:'Help a little friend feel happy.',world:'garden',icon:'cat'},{id:'garden',title:'Pocket Garden',desc:'Plant, water, and watch it bloom.',world:'garden',icon:'flower'},{id:'coloring',title:'Coloring Book',desc:'Twenty-four colorful adventures await.',world:'ocean',icon:'palette'},{id:'painting',title:'Paint Studio',desc:'Brush, stamp, and make your own art.',world:'bakery',icon:'brush'}];
const baking={base:['vanilla','strawberry','chocolate'],frosting:['pink','mint','lemon'],topping:['berries','stars','sprinkles']};
class PlaySession{
 constructor(id,random=Math.random){if(!catalog.slice(0,6).some(g=>g.id===id))throw Error('Unknown game');this.id=id;this.done=false;this.collected=new Set();this.coverage=new Set();this.phase='dig';this.scratches=[];this.fossil=['shell','bone','leaf'][Math.min(2,Math.floor(random()*3))];this.route=['moon','ring','earth'].sort(()=>random()-.5);this.cursor=0;this.cake={};this.pots=Array.from({length:6},()=>({stage:0,flower:'daisy'}));}
 scratch(x,y){if(this.id!=='dig'||this.done||this.phase!=='dig'||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>900||y<0||y>500)return false;if(this.scratches.length<3000)this.scratches.push([x,y]);for(let row=0;row<7;row++)for(let col=0;col<12;col++){const px=(col+.5)*75,py=(row+.5)*500/7;if(Math.hypot(px-x,py-y)<58)this.coverage.add(row*12+col);}if(this.coverage.size>=48)this.phase='identify';return true;}
 act(v){if(this.done)return false;let ok=false;
  if(this.id==='jelly'&&Number.isInteger(v)&&v>=0&&v<8&&!this.collected.has(v)){this.collected.add(v);ok=true;this.done=this.collected.size===8;}
  if(this.id==='dig'&&this.phase==='identify'&&v===this.fossil){ok=true;this.done=true;}
  if(this.id==='space'&&v===this.route[this.cursor]){this.cursor++;ok=true;this.done=this.cursor===this.route.length;}
  if(this.id==='bake'){if(v&&baking[v.slot]?.includes(v.value)){this.cake[v.slot]=v.value;ok=true;}if(v==='finish'&&Object.keys(this.cake).length===3){ok=true;this.done=true;}}
  if(this.id==='pet'&&['feed','wash','brush','play'].includes(v)&&!this.collected.has(v)){this.collected.add(v);ok=true;this.done=this.collected.size===4;}
  if(this.id==='garden'&&v&&Number.isInteger(v.pot)&&v.pot>=0&&v.pot<6){const p=this.pots[v.pot];if(v.tool==='seed'&&p.stage===0&&['daisy','tulip','sunflower'].includes(v.flower)){p.stage=1;p.flower=v.flower;ok=true;}else if(v.tool==='water'&&p.stage>0&&p.stage<3){p.stage++;ok=true;}this.done=this.pots.every(p=>p.stage===3);}
  return ok;
 }
}
const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v),num=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
function valid(action){if(!action||typeof action!=='object')return null;const a=JSON.parse(JSON.stringify(action));if(a.type==='fill'&&/^[a-z0-9_-]{1,80}$/i.test(a.region)&&hex(a.color))return{type:'fill',region:a.region,color:a.color};if(a.type==='stroke'&&['brush','rainbow','eraser'].includes(a.tool)&&hex(a.color)&&num(a.size,80)&&a.size>=2&&Array.isArray(a.points)&&a.points.length>0&&a.points.length<=2400&&a.points.every(p=>Array.isArray(p)&&p.length===2&&num(p[0],900)&&num(p[1],540)))return a;if(a.type==='stamp'&&['star','heart','flower','bubble','fish'].includes(a.name)&&num(a.x,900)&&num(a.y,540)&&num(a.size,120)&&a.size>=10&&hex(a.color))return a;return null;}
class ArtDraft{
 constructor(){this.actions=[];this.past=[];this.future=[];}
 snapshot(){this.past.push([...this.actions]);if(this.past.length>40)this.past.shift();this.future=[];}
 commit(a){const action=valid(a);if(!action||this.actions.length>=1500)return false;this.snapshot();this.actions.push(action);return true;}
 undo(){if(!this.past.length)return false;this.future.push([...this.actions]);this.actions=this.past.pop();return true;}
 redo(){if(!this.future.length)return false;this.past.push([...this.actions]);this.actions=this.future.pop();return true;}
 clear(){if(!this.actions.length)return false;this.snapshot();this.actions=[];return true;}
 serialize(){return{v:1,actions:this.actions};}
 static from(data){const draft=new ArtDraft();if(data&&Array.isArray(data.actions))draft.actions=data.actions.slice(0,1500).map(valid).filter(Boolean);return draft;}
}
const api={catalog,PlaySession,ArtDraft,baking};root.CreativeRules=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
