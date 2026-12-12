(function(root){'use strict';
const bounded=(random,n)=>Math.max(0,Math.min(n-1,Math.floor(random()*n)));
function makeRow(index,random=Math.random,distance=0){
 const guided=index<3,lane=guided?0:bounded(random,3)-1,kind=guided?['barrier','gate','demon'][index]:['barrier','gate','demon'][bounded(random,3)];
 const blocked=[lane];if(!guided&&distance>320&&index%4===0)blocked.push([-1,0,1].filter(l=>l!==lane)[bounded(random,2)]);
 const safe=[-1,0,1].filter(l=>!blocked.includes(l)),noteLane=safe[bounded(random,safe.length)],row=blocked.map(l=>({kind,lane:l,z:72,done:false}));
 for(let i=0;i<4;i++)row.push({kind:'note',lane:noteLane,z:66+i*3.3,done:false});return row;
}
class DashRun{
 constructor(random=Math.random){this.random=random;this.status='menu';this.items=[];this.events=[];this.distance=0;this.notes=0;this.hearts=3;this.lane=0;this.xLane=0;this.jumpLeft=0;this.slideLeft=0;this.shield=0;this.recovery=0;this.endless=false;this.nextRow=40;this.rows=1;this.elapsed=0;this.charge=0;}
 start({endless=false}={}){this.status='run';this.items=[14,20,26].map(z=>({kind:'note',lane:0,z,done:false}));this.items.push({kind:'barrier',lane:0,z:60,done:false});this.events=[];this.distance=0;this.notes=0;this.hearts=3;this.lane=0;this.xLane=0;this.jumpLeft=0;this.slideLeft=0;this.shield=0;this.recovery=0;this.endless=endless;this.nextRow=40;this.rows=1;this.elapsed=0;this.charge=0;}
 speed(){return 14+Math.min(8,this.distance/180);}
 move(direction){if(this.status==='run')this.lane=Math.max(-1,Math.min(1,this.lane+direction));}
 jump(){if(this.status==='run'&&this.jumpLeft<=0&&this.slideLeft<=0){this.jumpLeft=.96;this.events.push({type:'jump'});}}
 slide(){if(this.status==='run'&&this.jumpLeft<=0&&this.slideLeft<=0){this.slideLeft=.95;this.events.push({type:'slide'});}}
 jumpHeight(){return this.jumpLeft>0?Math.sin((1-this.jumpLeft/.96)*Math.PI)*2.4:0;}
 pause(){if(this.status==='run')this.status='paused';}
 resume(){if(this.status==='paused')this.status='run';}
 tick(delta){if(this.status!=='run'||!Number.isFinite(delta)||delta<=0)return;this.events=[];let remaining=Math.min(delta,5);while(remaining>0&&this.status==='run'){const dt=Math.min(remaining,.025);remaining-=dt;this.step(dt);}}
 step(dt){this.elapsed+=dt;const speed=this.speed(),travel=speed*dt;this.distance+=travel;this.xLane+=(this.lane-this.xLane)*Math.min(1,dt*18);this.jumpLeft=Math.max(0,this.jumpLeft-dt);this.slideLeft=Math.max(0,this.slideLeft-dt);this.shield=Math.max(0,this.shield-dt);this.recovery=Math.max(0,this.recovery-dt);
  if(this.distance>=this.nextRow){this.items.push(...makeRow(this.rows++,this.random,this.distance));this.nextRow+=30;}
  for(const item of this.items){const before=item.z;item.z-=travel;if(!item.done&&before>=0&&item.z<=0){item.done=true;if(Math.abs(this.xLane-item.lane)<.53){if(item.kind==='note'){this.notes++;this.charge++;this.events.push({type:'note',lane:item.lane});if(this.charge>=10){this.charge=0;this.shield=6;this.events.push({type:'shield'});}}else if(this.shield>0){item.cleared=true;this.events.push({type:'clear',lane:item.lane});}else if(this.recovery<=0){const safe=item.kind==='barrier'&&this.jumpLeft>.08||item.kind==='gate'&&this.slideLeft>0;if(safe)this.events.push({type:'dodge',lane:item.lane});else{item.hit=true;this.hearts--;this.recovery=2.8;this.events.push({type:'hit',lane:item.lane});if(this.hearts<=0){this.hearts=0;this.status='over';this.events.push({type:'over'});break;}}}}}}
  this.items=this.items.filter(item=>item.z>-9);if(this.status==='run'&&!this.endless&&this.distance>=600){this.distance=600;this.status='won';this.events.push({type:'won'});}
 }
}
root.NeonDashRules={DashRun,makeRow};if(typeof module!=='undefined')module.exports={DashRun,makeRow};
})(typeof window!=='undefined'?window:globalThis);
