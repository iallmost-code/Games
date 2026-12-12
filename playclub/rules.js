(function(root){
'use strict';
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
class Run{
 constructor(mode){this.mode=mode;this.score=0;this.won=false;this.open=[];this.matched=[];this.locked=false;this.deck=shuffle([0,1,2,3,0,1,2,3]);this.direction=Math.floor(Math.random()*4);this.target=Math.floor(Math.random()*9);this.pieces=shuffle([0,1,2,3,4,5]);if(this.pieces.every((v,i)=>v===i))this.pieces.reverse();this.first=-1;this.colors=shuffle(Array.from({length:12},(_,i)=>i%4));this.popped=[];if(mode==='color')this.target=this.colors[0];}
 setMemory(count=8){if(![8,12,16,24].includes(count))throw new Error('Choose 8, 12, 16 or 24 cards');this.deck=shuffle(Array.from({length:count},(_,i)=>i%(count/2)));this.open=[];this.matched=[];this.locked=false;this.score=0;this.won=false;}
 isComplete(){if(this.mode==='memory')return this.deck.length>0&&this.open.length===0&&!this.locked&&new Set(this.matched).size===this.deck.length&&this.deck.every((_,i)=>this.matched.includes(i));if(this.mode==='puzzle')return this.pieces.length>0&&this.first===-1&&this.pieces.every((v,i)=>v===i);return this.won;}
 flip(i){if(this.won||this.locked||i<0||i>=this.deck.length||this.matched.includes(i)||this.open.includes(i))return'ignore';this.open.push(i);if(this.open.length===1)return'first';if(this.deck[this.open[0]]===this.deck[this.open[1]]){this.matched.push(...this.open);this.open=[];this.score=this.matched.length/2;this.won=this.isComplete();return'match';}this.locked=true;return'miss';}
 hide(){this.open=[];this.locked=false;}
 dance(i){if(this.won||i!==this.direction)return false;this.score++;this.won=this.score===8;this.direction=(this.direction+1+Math.floor(Math.random()*3))%4;return true;}
 catchNote(){if(this.won)return;this.score++;this.won=this.score>=10;}
 setPuzzle(count=6){if(![4,6,9,12,16].includes(count))throw new Error('Choose 4, 6, 9, 12 or 16 pieces');const order=shuffle(Array.from({length:count},(_,i)=>i)),shift=1+Math.floor(Math.random()*(count-1));this.pieces=Array(count);order.forEach((pos,i)=>{this.pieces[pos]=order[(i+shift)%count];});this.first=-1;this.score=0;this.won=false;}
 piece(i){if(this.won||i<0||i>=this.pieces.length)return;if(this.first===i)this.first=-1;else if(this.first<0)this.first=i;else{[this.pieces[this.first],this.pieces[i]]=[this.pieces[i],this.pieces[this.first]];this.first=-1;this.score=this.pieces.filter((v,j)=>v===j).length;this.won=this.isComplete();}}
 bonk(i){if(this.won||i!==this.target)return false;this.score++;this.won=this.score===10;this.target=(this.target+1+Math.floor(Math.random()*8))%9;return true;}
 pop(i){if(this.won||i<0||i>11||this.popped.includes(i)||this.colors[i]!==this.target)return false;this.popped.push(i);this.score++;this.won=this.score===12;if(!this.won){const rest=this.colors.filter((_,j)=>!this.popped.includes(j));this.target=rest[Math.floor(Math.random()*rest.length)];}return true;}
}
root.PlayclubRules={Run,shuffle};if(typeof module!=='undefined')module.exports={Run,shuffle};
})(typeof window!=='undefined'?window:globalThis);
