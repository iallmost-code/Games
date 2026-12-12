(function(root){'use strict';
// Coloring-page fill engine.
// The line art becomes a "wall" mask: every dark pixel, thickened by a couple
// of pixels so tiny breaks in a line don't let paint leak out. A fill floods the
// open space behind those walls, then creeps back up to the real line so no
// white rim is left between the color and the outline.
const LINE=150,CORE=70,SEAL=2,CREEP=4;
function grow(src,w,h,r){// square dilation, done as two 1-D passes
  const tmp=new Uint8Array(w*h),out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){const o=y*w;let run=-1e9;for(let x=0;x<w;x++){if(src[o+x])run=x;tmp[o+x]=x-run<=r?1:0;}run=1e9;for(let x=w-1;x>=0;x--){if(src[o+x])run=x;if(run-x<=r)tmp[o+x]=1;}}
  for(let x=0;x<w;x++){let run=-1e9;for(let y=0;y<h;y++){if(tmp[y*w+x])run=y;out[y*w+x]=y-run<=r?1:0;}run=1e9;for(let y=h-1;y>=0;y--){if(tmp[y*w+x])run=y;if(run-y<=r)out[y*w+x]=1;}}
  return out;
}
function makeMask(pixels,w,h){
  const line=new Uint8Array(w*h),core=new Uint8Array(w*h);
  for(let n=0,i=0;n<w*h;n++,i+=4){const l=(pixels[i]*3+pixels[i+1]*4+pixels[i+2])>>3;if(l<LINE)line[n]=1;if(l<CORE)core[n]=1;}
  return {w,h,wall:grow(line,w,h,SEAL),core,mark:new Uint16Array(w*h),gen:0,stack:new Int32Array(w*h),next:new Int32Array(w*h),front:new Int32Array(w*h)};
}
// Nearest open pixel to (x,y) within r, so a tap that lands on a line still colors.
function snap(mask,x,y,r=16){
  if(mask.label)return snapRegion(mask,x,y,r);
  const {w,h,wall}=mask;x=Math.round(x);y=Math.round(y);
  if(x>=0&&y>=0&&x<w&&y<h&&!wall[y*w+x])return [x,y];
  let best=null,bd=1e9;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const px=x+dx,py=y+dy,d=dx*dx+dy*dy;if(d<bd&&d<=r*r&&px>=0&&py>=0&&px<w&&py<h&&!wall[py*w+px]){bd=d;best=[px,py];}}
  return best;
}
function hexRGB(c){return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16));}
// Flood the region at (x,y) in an RGBA buffer the size of the mask. Returns pixels colored.
function flood(pixels,w,h,x,y,color,mask){
  if(mask.label)return fillRegion(pixels,w,h,x,y,color,mask);
  const p=snap(mask,x,y);if(!p)return 0;
  const {wall,core,mark,stack}=mask,[R,G,B]=hexRGB(color),last=w*(h-1);
  if(mask.gen>65530){mark.fill(0);mask.gen=0;}
  const g=++mask.gen,edge=++mask.gen;
  let sp=0,fp=0,count=0,front=mask.front,next=mask.next;const start=p[1]*w+p[0];stack[sp++]=start;mark[start]=g;
  while(sp){const n=stack[--sp],i=n*4;pixels[i]=R;pixels[i+1]=G;pixels[i+2]=B;pixels[i+3]=255;count++;const x0=n%w;
    for(let k=0;k<4;k++){let m;if(k===0){if(x0===0)continue;m=n-1;}else if(k===1){if(x0===w-1)continue;m=n+1;}else if(k===2){if(n<w)continue;m=n-w;}else{if(n>=last)continue;m=n+w;}
      const s=mark[m];if(s===g||s===edge)continue;if(wall[m]){mark[m]=edge;front[fp++]=m;}else{mark[m]=g;stack[sp++]=m;}}}
  // Creep from the filled area toward the real line, never through its dark core.
  for(let step=0;step<CREEP&&fp;step++){let np=0;
    for(let j=0;j<fp;j++){const n=front[j];if(core[n])continue;const i=n*4;pixels[i]=R;pixels[i+1]=G;pixels[i+2]=B;pixels[i+3]=255;count++;const x0=n%w;
      for(let k=0;k<4;k++){let m;if(k===0){if(x0===0)continue;m=n-1;}else if(k===1){if(x0===w-1)continue;m=n+1;}else if(k===2){if(n<w)continue;m=n-w;}else{if(n>=last)continue;m=n+w;}
        const s=mark[m];if(s===g||s===edge)continue;mark[m]=edge;next[np++]=m;}}
    const t=front;front=next;next=t;fp=np;}
  return count;
}
// Region maps: each page ships a map where every space has its own number
// (gaps in the line art were closed when the map was made), so a fill can
// never spill into a neighbouring space or the background.
function makeRegions(region,pixels,w,h){
  const label=new Uint16Array(w*h),core=new Uint8Array(w*h);let max=0;
  for(let n=0,i=0;n<w*h;n++,i+=4){const L=(Math.round(region[i]/17)<<8)|(Math.round(region[i+1]/17)<<4)|Math.round(region[i+2]/17);label[n]=L;if(L>max)max=L;const l=(pixels[i]*3+pixels[i+1]*4+pixels[i+2])>>3;if(l<CORE)core[n]=1;}
  const box=new Int32Array((max+1)*4);for(let L=0;L<=max;L++){box[L*4]=w;box[L*4+1]=h;box[L*4+2]=-1;box[L*4+3]=-1;}
  for(let y=0,n=0;y<h;y++)for(let x=0;x<w;x++,n++){const b=label[n]*4;if(x<box[b])box[b]=x;if(y<box[b+1])box[b+1]=y;if(x>box[b+2])box[b+2]=x;if(y>box[b+3])box[b+3]=y;}
  return {w,h,label,core,box,regions:max,mark:new Uint16Array(w*h),gen:0,next:new Int32Array(w*h),front:new Int32Array(w*h)};
}
function snapRegion(mask,x,y,r=16){
  const {w,h,label}=mask;x=Math.round(x);y=Math.round(y);
  if(x>=0&&y>=0&&x<w&&y<h&&label[y*w+x])return [x,y];
  let best=null,bd=1e9;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const px=x+dx,py=y+dy,d=dx*dx+dy*dy;if(d<bd&&d<=r*r&&px>=0&&py>=0&&px<w&&py<h&&label[py*w+px]){bd=d;best=[px,py];}}
  return best;
}
function fillRegion(pixels,w,h,x,y,color,mask){
  const p=snapRegion(mask,x,y);if(!p)return 0;
  const {label,core,mark,box}=mask,[R,G,B]=hexRGB(color),L=label[p[1]*w+p[0]],last=w*(h-1);
  if(mask.gen>65530){mark.fill(0);mask.gen=0;}
  const edge=++mask.gen;let front=mask.front,next=mask.next,fp=0,count=0;
  const x0=box[L*4],y0=box[L*4+1],x1=box[L*4+2],y1=box[L*4+3];
  for(let yy=y0;yy<=y1;yy++){let n=yy*w+x0;for(let xx=x0;xx<=x1;xx++,n++){if(label[n]!==L)continue;const i=n*4;pixels[i]=R;pixels[i+1]=G;pixels[i+2]=B;pixels[i+3]=255;count++;
    if(xx>0&&!label[n-1]&&mark[n-1]!==edge){mark[n-1]=edge;front[fp++]=n-1;}
    if(xx<w-1&&!label[n+1]&&mark[n+1]!==edge){mark[n+1]=edge;front[fp++]=n+1;}
    if(n>=w&&!label[n-w]&&mark[n-w]!==edge){mark[n-w]=edge;front[fp++]=n-w;}
    if(n<last&&!label[n+w]&&mark[n+w]!==edge){mark[n+w]=edge;front[fp++]=n+w;}}}
  // Creep over the thin strip of line edge and gap-joins next to the space, never into another space.
  for(let step=0;step<CREEP&&fp;step++){let np=0;
    for(let j=0;j<fp;j++){const n=front[j];if(core[n])continue;const i=n*4;pixels[i]=R;pixels[i+1]=G;pixels[i+2]=B;pixels[i+3]=255;count++;const xn=n%w;
      for(let k=0;k<4;k++){let m;if(k===0){if(xn===0)continue;m=n-1;}else if(k===1){if(xn===w-1)continue;m=n+1;}else if(k===2){if(n<w)continue;m=n-w;}else{if(n>=last)continue;m=n+w;}
        if(label[m]||mark[m]===edge)continue;mark[m]=edge;next[np++]=m;}}
    const t=front;front=next;next=t;fp=np;}
  return count;
}
function colorAt(pixels,w,x,y){const i=(Math.round(y)*w+Math.round(x))*4;return '#'+[0,1,2].map(k=>pixels[i+k].toString(16).padStart(2,'0')).join('');}
const api={makeMask,makeRegions,flood,snap,colorAt};root.ColorFill=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
