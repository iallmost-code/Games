(function(root){'use strict';class StickerScene{
 constructor(){this.items=[];this.history=[];this.selected=null;this.next=1;}
 checkpoint(){this.history.push(JSON.stringify(this.items));if(this.history.length>40)this.history.shift();}
 add(type){if(this.items.length>=24)return null;this.checkpoint();const i=this.items.length,item={id:this.next++,type,x:120+(i%3)*150,y:125+(Math.floor(i/3)%2)*140,size:['rumi','mira','zoey','tiger'].includes(type)?120:72,angle:0};this.items.push(item);this.selected=item.id;return item;}
 move(id,x,y){const s=this.items.find(i=>i.id===id);if(!s)return;const r=Math.ceil(s.size*.71);s.x=Math.max(r,Math.min(550-r,x));s.y=Math.max(r,Math.min(390-r,y));}
 nudge(dx,dy,begin=true){const s=this.items.find(i=>i.id===this.selected);if(!s)return;if(begin)this.checkpoint();this.move(s.id,s.x+dx,s.y+dy);}
 resize(factor){const s=this.items.find(i=>i.id===this.selected);if(!s)return;this.checkpoint();s.size=Math.max(45,Math.min(170,s.size*factor));this.move(s.id,s.x,s.y);}
 turn(){const s=this.items.find(i=>i.id===this.selected);if(!s)return;this.checkpoint();s.angle=(s.angle+15)%360;this.move(s.id,s.x,s.y);}
 remove(){if(this.selected===null)return;this.checkpoint();this.items=this.items.filter(i=>i.id!==this.selected);this.selected=this.items.at(-1)?.id??null;}
 clear(){this.checkpoint();this.items=[];this.selected=null;}
 undo(){if(!this.history.length)return;this.items=JSON.parse(this.history.pop());this.selected=this.items.at(-1)?.id??null;}
}root.StickerScene=StickerScene;if(typeof module!=='undefined')module.exports={StickerScene};})(typeof window!=='undefined'?window:globalThis);
