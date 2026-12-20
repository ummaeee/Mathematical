const W=755,H=970,COUNT=24;
// true = 01.png is frontmost; false = 24.png is frontmost.
const FIRST_IS_FRONT=true;
const canvas=document.querySelector('#scene'),ctx=canvas.getContext('2d'),range=document.querySelector('#range'),value=document.querySelector('#value'),status=document.querySelector('#status');
const layers=Array(COUNT).fill(null);let mode='vertical', expression='image';
// Mode entrance animation settings (only when the expression/direction changes).
// All durations are milliseconds; n itself and the subdivision algorithm are unchanged.
const MODE_MOTION_MS=900;
const MODE_FADE_OUT_MS=200;
const SELECTOR_FADE_DISTANCE=.8; // fade out over 0.8 selector steps
const IMAGE_REVEAL_BARS=24;
const IMAGE_REVEAL_GRID_COLUMNS=12;
const IMAGE_REVEAL_GRID_ROWS=15;
let modeTransition=null;
const motionClamp=t=>Math.max(0,Math.min(1,t));
const motionEase=t=>{t=motionClamp(t);return t*t*(3-2*t);};
function startModeTransition(){
 modeTransition=expression==='point'||MODE_MOTION_MS<=0
  ?null:{start:null,n:expression==='graph'?0:1};
}
function currentMotion(n){
 if(!modeTransition)return 1;
 if(n!==modeTransition.n){modeTransition=null;return 1;}
 if(modeTransition.start===null)modeTransition.start=performance.now();
 const progress=motionClamp((performance.now()-modeTransition.start)/MODE_MOTION_MS);
 if(progress>=1)modeTransition=null;
 else schedule();
 return motionEase(progress);
}
// Reveal full-size subdivisions with staggered opacity, not scale.
// Shared integer pixel boundaries make adjacent cells meet exactly.
function revealImage(rect,progress){
 const [x,y,w,h]=rect;
 if(progress>=1){ctx.fillRect(x,y,w,h);return;}
 const bars=Math.max(1,Math.round(IMAGE_REVEAL_BARS));
 const opacity=(rank,delay,span)=>motionEase((progress-delay*rank)/span);
 ctx.save();
 if(mode==='grid'){
  const cols=Math.max(1,Math.round(IMAGE_REVEAL_GRID_COLUMNS)),rows=Math.max(1,Math.round(IMAGE_REVEAL_GRID_ROWS));
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const rank=(i+j)/Math.max(1,cols+rows-2),t=opacity(rank,.55,.45);
   if(t<=0)continue;
   const a=Math.round(x+i*w/cols),b=Math.round(x+(i+1)*w/cols),c=Math.round(y+j*h/rows),d=Math.round(y+(j+1)*h/rows);
   ctx.globalAlpha=t;ctx.fillRect(a,c,b-a,d-c);
  }
 }else{
  const vertical=mode==='vertical';
  for(let i=0;i<bars;i++){
   const t=opacity(i/Math.max(1,bars-1),.55,.45);if(t<=0)continue;
   ctx.globalAlpha=t;
   if(vertical){const a=Math.round(x+i*w/bars),b=Math.round(x+(i+1)*w/bars);ctx.fillRect(a,y,b-a,h);}
   else{const a=Math.round(y+i*h/bars),b=Math.round(y+(i+1)*h/bars);ctx.fillRect(x,a,w,b-a);}
  }
 }
 ctx.restore();ctx.globalAlpha=1;
}
// Trace a single rectangle clockwise from its top-left corner, measured
// by true path length so the outline moves at a consistent speed.
function revealLine(rect,style,progress){
 const [x,y,w,h]=rect,points=[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]];
 let remaining=2*(w+h)*progress;
 if(remaining<=0)return;
 ctx.save();ctx.strokeStyle=style.ink;ctx.lineWidth=style.line;ctx.lineJoin='round';ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(...points[0]);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(length<=0)continue;
  const t=Math.min(1,remaining/length);
  ctx.lineTo(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
  remaining-=length;if(remaining<=0)break;
 }
 ctx.stroke();ctx.restore();
}

function analyze(img, horizontal=false){const c=document.createElement('canvas');const W=horizontal?970:755,H=horizontal?755:970;c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});if(horizontal){g.setTransform(0,1,1,0,0,0);g.drawImage(img,0,0,H,W)}else g.drawImage(img,0,0,W,H);const p=g.getImageData(0,0,W,H).data;let left=W,right=-1,top=H,bottom=-1;const cols=Array.from({length:W},()=>({t:H,b:-1,r:0,g:0,bl:0,a:0}));for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,a=p[i+3]/255;if(a<.04)continue;const q=cols[x];q.t=Math.min(q.t,y);q.b=Math.max(q.b,y);q.r+=p[i]*a;q.g+=p[i+1]*a;q.bl+=p[i+2]*a;q.a+=a;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}return right<0?null:{left,right:right+1,top,bottom:bottom+1,cols,p,W,H};}
function strip(l,n){const w=l.right-l.left,h=l.bottom-l.top,cx=l.left+w/2,cy=l.top+h/2,k=Math.log(n)/Math.log(100);const displayW=w;for(let j=0;j<n;j++){const a=l.left+j*w/n,b=l.left+(j+1)*w/n;let t=0,bot=0,weight=0,r=0,g=0,bl=0,alpha=0;for(let x=Math.floor(a);x<Math.ceil(b);x++){const q=l.cols[x];if(!q||!q.a)continue;const f=Math.max(0,Math.min(b,x+1)-Math.max(a,x));t+=q.t*f;bot+=(q.b+1)*f;weight+=f;r+=q.r*f;g+=q.g*f;bl+=q.bl*f;alpha+=q.a*f}if(!weight)continue;const y=l.top*(1-k)+(t/weight)*k,end=l.bottom*(1-k)+(bot/weight)*k;ctx.fillStyle=`rgb(${Math.round(r/alpha)},${Math.round(g/alpha)},${Math.round(bl/alpha)})`;const x0=cx-displayW/2+j*displayW/n,x1=cx-displayW/2+(j+1)*displayW/n;ctx.fillRect(Math.round(x0),y,Math.max(1,Math.round(x1)-Math.round(x0)),end-y)}}
// Grid: n subdivisions along each axis, one mean color per occupied cell.
function grid(l,n){const w=l.right-l.left,h=l.bottom-l.top,cx=l.left+w/2,cy=l.top+h/2,dw=w,dh=h;
for(let j=0;j<n;j++)for(let i=0;i<n;i++){let r=0,g=0,b=0,a=0;const x0=l.left+i*w/n,x1=l.left+(i+1)*w/n,y0=l.top+j*h/n,y1=l.top+(j+1)*h/n;
for(let y=Math.floor(y0);y<Math.ceil(y1);y++)for(let x=Math.floor(x0);x<Math.ceil(x1);x++){const q=(y*W+x)*4,f=l.p[q+3]/255*Math.max(0,Math.min(x+1,x1)-Math.max(x,x0))*Math.max(0,Math.min(y+1,y1)-Math.max(y,y0));if(f<.000001)continue;a+=f;r+=l.p[q]*f;g+=l.p[q+1]*f;b+=l.p[q+2]*f;}if(!a)continue;ctx.fillStyle=`rgb(${Math.round(r/a)},${Math.round(g/a)},${Math.round(b/a)})`;const a0=Math.round(x0),a1=Math.round(x1),b0=Math.round(y0),b1=Math.round(y1);if(a1>a0&&b1>b0)ctx.fillRect(a0,b0,a1-a0,b1-b0);}}
// Hierarchical grouping: merge nearest groups by normalized position and color.
let hierarchy=null;
function buildHierarchy(){
 const groups=layers.flatMap((layer,i)=>{if(!layer)return [];const l=layer.v;let r=0,g=0,b=0,a=0;for(const q of l.cols){r+=q.r;g+=q.g;b+=q.bl;a+=q.a}return [{left:l.left,right:l.right,top:l.top,bottom:l.bottom,r,g,b,a,order:i,cx:(l.left+l.right)/2,cy:(l.top+l.bottom)/2}];});
 const stages=new Map();if(!groups.length)return stages;
 const distance=(a,b)=>((a.cx-b.cx)/W)**2+((a.cy-b.cy)/H)**2+0.35*(['r','g','b'].reduce((s,k)=>s+((a[k]/a.a-b[k]/b.a)/255)**2,0));
 while(groups.length){stages.set(groups.length,groups.slice());if(groups.length===1)break;let ai=0,bi=1,best=Infinity;for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){const d=distance(groups[i],groups[j]);if(d<best){best=d;ai=i;bi=j}}const a=groups[ai],b=groups[bi],mass=a.a+b.a;const m={left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom),r:a.r+b.r,g:a.g+b.g,b:a.b+b.b,a:mass,cx:(a.cx*a.a+b.cx*b.a)/mass,cy:(a.cy*a.a+b.cy*b.a)/mass,order:FIRST_IS_FRONT?Math.min(a.order,b.order):Math.max(a.order,b.order)};groups.splice(bi,1);groups.splice(ai,1,m);}
 return stages;
}
// Continuous profiles from the exact same transparent PNG pixels.
// Interior transparent gaps are interpolated; outside the object, the nearest endpoint is extended.
function makeProfile(l){
 const top=new Float32Array(l.W),bottom=new Float32Array(l.W);
 top.fill(NaN);bottom.fill(NaN);let prev=-1;
 for(let x=0;x<l.W;x++){
  const q=l.cols[x];if(!q.a)continue;
  top[x]=q.t;bottom[x]=q.b+1;
  if(prev<0){for(let j=0;j<x;j++){top[j]=top[x];bottom[j]=bottom[x];}}
  else for(let j=prev+1;j<x;j++){const k=(j-prev)/(x-prev);top[j]=top[prev]+(top[x]-top[prev])*k;bottom[j]=bottom[prev]+(bottom[x]-bottom[prev])*k;}
  prev=x;
 }
 for(let j=prev+1;j<l.W;j++){top[j]=top[prev];bottom[j]=bottom[prev];}
 return {top,bottom};
}
function at(data,x){x=Math.max(0,Math.min(data.length-1,x));const j=Math.floor(x),k=x-j;return data[j]+(data[Math.min(j+1,data.length-1)]-data[j])*k;}
function forLayers(fn){const ordered=FIRST_IS_FRONT?[...layers].reverse():layers;for(const layer of ordered)if(layer)fn(layer);}
const bg=document.querySelector('#pattern'),bgCtx=bg.getContext('2d');
const graphCanvas=document.querySelector('#graph-scene'),graphCtx=graphCanvas.getContext('2d');
const sceneMain=canvas.parentElement;
let patternPosition=1,patternFrame=0,patternStyle=null;
function resizeScreenCanvas(c,g){const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,1.5),pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph;}g.setTransform(pw/w,0,0,ph/h,0,0);return {w,h};}
function drawPattern(n){
 if(pendingMode||expression!=='image')return;
 const {w,h}=resizeScreenCanvas(bg,bgCtx);
 if(!patternStyle){const css=getComputedStyle(bg);patternStyle={color:css.color,width:parseFloat(css.getPropertyValue('--pattern-width'))||0.6};}
 const g=bgCtx;g.clearRect(0,0,w,h);g.strokeStyle=patternStyle.color;g.lineWidth=patternStyle.width;g.beginPath();
 // Fractional dial position keeps the grid spacing continuous during inertia.
 n=Math.max(1,n);
 for(let i=1;i<n;i++){if(mode!=='horizontal'){g.moveTo(i*w/n,0);g.lineTo(i*w/n,h)}if(mode!=='vertical'){g.moveTo(0,i*h/n);g.lineTo(w,i*h/n)}}g.stroke();
}
function schedulePattern(){if(!patternFrame)patternFrame=requestAnimationFrame(()=>{patternFrame=0;drawPattern(patternPosition)});}
window.addEventListener('dialposition',e=>{patternPosition=e.detail;schedulePattern();if(modeTransition&&Math.abs(e.detail-modeTransition.n)>.0001){modeTransition=null;schedule();}});
window.addEventListener('resize',()=>{patternStyle=null;schedulePattern()});
const cssRoot=()=>getComputedStyle(document.documentElement);
let drawingStyle=null;
function getStyle(){
 if(!drawingStyle){const css=cssRoot(),n=(s,d)=>parseFloat(css.getPropertyValue(s))||d;drawingStyle={ink:css.getPropertyValue('--ink').trim()||'#000',white:css.getPropertyValue('--background').trim()||'#fff',line:n('--line-width',1.15),point:n('--point-radius',1.5),curve:n('--graph-curve-width',.85),bar:n('--graph-bar-width',1.7),base:n('--graph-baseline-width',.85),smooth:n('--graph-smooth-radius',16),tail:n('--graph-tail-length',.075),edge:n('--graph-edge-margin',.045)};}
 return drawingStyle;
}
function rectPoints(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];}
function paintOutline(points,style){
 if(points.length<3)return;
 ctx.save();ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();
 // Remove hidden geometry from back layers without painting a colored face.
 ctx.globalCompositeOperation='destination-out';ctx.fill();
 ctx.globalCompositeOperation='source-over';ctx.strokeStyle=style.ink;ctx.fillStyle=style.ink;
 if(expression==='line'){ctx.lineWidth=style.line;ctx.lineJoin='round';ctx.stroke();}
 else {ctx.beginPath();for(const [x,y] of points){ctx.moveTo(x+style.point,y);ctx.arc(x,y,style.point,0,Math.PI*2);}ctx.fill();}
 ctx.restore();
}
function outlinePoints(l,m,horizontal){
 const pts=[],lower=[],w=l.right-l.left,k=Math.log(m)/Math.log(100);
 for(let j=0;j<=m;j++){
  const x=l.left+j*w/m;
  const y=l.top*(1-k)+at(l.profile.top,x-.5)*k;
  const b=l.bottom*(1-k)+at(l.profile.bottom,x-.5)*k;
  pts.push(horizontal?[y,x]:[x,y]);lower.push(horizontal?[b,x]:[x,b]);
 }
 return pts.concat(lower.reverse());
}
// Graph only: smooth the silhouette without changing its position or scale.
// Two box passes produce a soft triangular kernel; interior alpha gaps are
// already interpolated by makeProfile(). Line and Point keep the raw profile.
function smoothGraphProfile(l,radius){
 radius=Math.max(0,Math.round(radius));
 if(l.graphProfile?.radius===radius)return l.graphProfile.data;
 const raw=l.profile.top,low=l.left,high=l.right-1;
 function blur(src,r){
  if(!r)return Float32Array.from(src);
  const dst=new Float32Array(src.length),prefix=new Float64Array(src.length+1);
  for(let i=0;i<src.length;i++)prefix[i+1]=prefix[i]+src[i];
  for(let i=0;i<src.length;i++){
   const c=Math.max(low,Math.min(high,i)),a=c-r,b=c+r;
   const lo=Math.max(low,a),hi=Math.min(high,b);
   const total=prefix[hi+1]-prefix[lo]+Math.max(0,low-a)*src[low]+Math.max(0,b-high)*src[high];
   dst[i]=total/(2*r+1);
  }
  return dst;
 }
 const r=Math.round(radius/2),data=blur(blur(raw,r),r);
 l.graphProfile={radius,data};return data;
}
function drawGraph(n,progress=1){
 const {w,h}=resizeScreenCanvas(graphCanvas,graphCtx),g=graphCtx,s=getStyle();
 g.clearRect(0,0,w,h);
 const horizontal=mode==='horizontal';
 // Measure the same photo rectangle used by Image, Line and Point.
 // It remains in layout (visibility:hidden) while Graph is active.
 const rect=canvas.getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 const u=horizontal?h:w,v=horizontal?w:h;
 const origin=horizontal?rect.top:rect.left;
 const crossOrigin=horizontal?rect.left:rect.top;
 const span=horizontal?rect.height:rect.width;
 const crossSpan=horizontal?rect.width:rect.height;
 const baseline=Math.min(v-1,crossOrigin+crossSpan);
 const axisPixels=horizontal?H:W,crossPixels=horizontal?W:H;
 const sx=span/axisPixels,sy=crossSpan/crossPixels;
 const edgeMargin=span*Math.max(0,s.edge),tailLength=span*Math.max(0,s.tail);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 const available=layers.filter(Boolean).map(layer=>horizontal?layer.h:layer.v);
 if(!available.length)return;
 const sceneLeft=Math.min(...available.map(l=>l.left));
 const sceneRight=Math.max(...available.map(l=>l.right));
 g.save();if(horizontal)g.transform(0,1,1,0,0,0);
 forLayers(layer=>{
  const l=horizontal?layer.h:layer.v;
  const profile=smoothGraphProfile(l,s.smooth);
  const a=origin+l.left*sx,b=origin+l.right*sx;
  const mapped=x=>clamp(crossOrigin+at(profile,clamp((x-origin)/sx-.5,l.left,l.right-1))*sy,crossOrigin,baseline);
  // The actual profile is measured only inside its PNG's occupied span.
  // At the outside edge(s) of the photo the curve may reach the screen edge;
  // internal objects use a short smooth join to the same baseline instead.
  // Baseline segments shared by all curves are drawn just once below.
  const leftEdge=(l.left-sceneLeft)*sx<=edgeMargin;
  const rightEdge=(sceneRight-l.right)*sx<=edgeMargin;
  const left=leftEdge?0:Math.max(0,a-tailLength);
  const right=rightEdge?u:Math.min(u,b+tailLength);
  const yA=mapped(a),yB=mapped(b);
  const curve=x=>{
   if(x<a)return baseline+(yA-baseline)*ease((x-left)/Math.max(.0001,a-left));
   if(x>b)return yB+(baseline-yB)*ease((x-b)/Math.max(.0001,right-b));
   return mapped(x);
  };
  if(n>0&&b>a){
   // Inscribed Riemann rectangles: subdivide the occupied photo span, not
   // the empty screen margins; all bars have the original photo baseline.
   // The largest sampled top coordinate gives the lowest rectangle height,
   // so the outline stays inside the area below the continuous curve.
   const bw=(b-a)/n,bars=[];
   for(let j=0;j<n;j++){
    const x0=a+j*bw,x1=a+(j+1)*bw;
    let top=Math.max(mapped(x0),mapped(x1));
    const lo=Math.max(l.left,Math.ceil((x0-origin)/sx-.5));
    const hi=Math.min(l.right-1,Math.floor((x1-origin)/sx-.5));
    for(let k=lo;k<=hi;k++)top=Math.max(top,crossOrigin+profile[k]*sy);
    top=clamp(top,crossOrigin,baseline);
    if(baseline-top>.01)bars.push({x0,x1,top});
   }
   // White faces occlude lower layers in the original PNG order; no white
   // rectangles are added in the outer connecting zones.
g.fillStyle = 'rgba(255, 255, 255, 0.7)';
g.strokeStyle = '#888888';
g.lineWidth = s.bar;   for(const {x0,x1,top} of bars)g.fillRect(x0,top,x1-x0,baseline-top);
   g.beginPath();
   for(const {x0,x1,top} of bars){
    g.moveTo(x0,baseline);g.lineTo(x0,top);g.lineTo(x1,top);g.lineTo(x1,baseline);
   }
   g.stroke();
  }
  // During a Graph entrance, stagger each curve's start and finish time.
  // Each is traced in its existing geometric coordinates along the graph axis.
  const idx=layers.indexOf(layer);
  const delay=.16*((idx*7)%COUNT)/Math.max(1,COUNT-1);
  const finish=.74+.26*((idx*11)%COUNT)/Math.max(1,COUNT-1);
  const local=progress>=1?1:motionEase((progress-delay)/(finish-delay));
  if(local<=0)return;
  const limit=left+(right-left)*local;
  g.strokeStyle=s.ink;g.lineWidth=s.curve;g.lineJoin='round';g.lineCap='round';
  g.beginPath();g.moveTo(left,curve(left));
  // Sample each interval separately to preserve the exact image boundaries.
  for(const [from,to] of [[left,a],[a,b],[b,right]]){
   if(to<=from)continue;
   const end=Math.min(to,limit);if(end<=from)break;
   const steps=Math.max(1,Math.ceil((to-from)/1.5)),dx=(to-from)/steps;
   // Retain the same samples across all frames to avoid curve flickering.
   const last=Math.min(steps,Math.floor((end-from)/dx));
   for(let j=1;j<=last;j++){const x=from+dx*j;g.lineTo(x,curve(x));}
   if(end<to){g.lineTo(end,curve(end));break;}
   if(last<steps)g.lineTo(to,curve(to));
  }
  g.stroke();
 });
 // The common baseline is traced in the same direction.
 if(progress>0){
  g.strokeStyle=s.ink;g.lineWidth=s.base;g.beginPath();g.moveTo(0,baseline);g.lineTo(u*progress,baseline);g.stroke();
 }
 g.restore();
}
function draw(){
 if(pendingMode)return;
 const n=+range.value;value.textContent=String(n);const progress=currentMotion(n);
 if(expression==='graph'){drawGraph(n,progress);return;}
 if(expression==='image')schedulePattern();
 ctx.clearRect(0,0,W,H);if(expression==='point'&&n===0)return;const style=getStyle();
 if(n<=24){
  if(!hierarchy)hierarchy=buildHierarchy();const count=Math.min(n,loaded),groups=hierarchy.get(count);if(!groups)return;
  for(const g of [...groups].sort((a,b)=>FIRST_IS_FRONT?b.order-a.order:a.order-b.order)){
   const rect=n===1?[0,0,W,H]:[g.left,g.top,g.right-g.left,g.bottom-g.top];
   if(expression==='image'){ctx.fillStyle=`rgb(${Math.round(g.r/g.a)},${Math.round(g.g/g.a)},${Math.round(g.b/g.a)})`;if(n===1&&progress<1)revealImage(rect,progress);else ctx.fillRect(...rect);}
   else if(expression==='line'&&n===1&&progress<1)revealLine(rect,style,progress);
   else paintOutline(rectPoints(...rect),style);
  }return;
 }
 const m=Math.round(1+(n-24)*99/76);
 forLayers(layer=>{
  if(expression!=='image'){const horizontal=mode==='horizontal';paintOutline(outlinePoints(horizontal?layer.h:layer.v,m,horizontal),style);}
  else if(mode==='grid')grid(layer.v,m);
  else if(mode==='horizontal'){ctx.save();ctx.transform(0,1,1,0,0,0);strip(layer.h,m);ctx.restore();}
  else strip(layer.v,m);
 });
}
let pending=false;
function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;draw()});}}
range.addEventListener('input',schedule);
// Selector position drives the same easing on the outgoing artwork. The
// label wheel can move back without changing the selected mode or n.
const selectorOpacity={expression:1,direction:1};
let artworkOpacity=1,pendingMode=null,exitFrame=0;
function setArtworkOpacity(opacity){
 artworkOpacity=motionClamp(opacity);
 for(const el of [sceneMain,bg,graphCanvas])el.style.opacity=String(artworkOpacity);
}
window.setMathematicalSelectorMotion=(kind,distance)=>{
 selectorOpacity[kind]=1-motionEase(distance/Math.max(.01,SELECTOR_FADE_DISTANCE));
 if(!pendingMode)setArtworkOpacity(Math.min(selectorOpacity.expression,selectorOpacity.direction));
};
function applyMode(newExpression,newMode){
 pendingMode=null;
 expression=newExpression;mode=newMode;
 // Clear the outgoing frame before restoring opacity to avoid a flash.
 ctx.clearRect(0,0,W,H);
 bgCtx.clearRect(0,0,bg.width,bg.height);
 graphCtx.clearRect(0,0,graphCanvas.width,graphCanvas.height);
 bg.hidden=expression!=='image';
 sceneMain.style.visibility=expression==='graph'?'hidden':'visible';
 graphCanvas.hidden=expression!=='graph';
 startModeTransition();
 selectorOpacity.expression=selectorOpacity.direction=1;
 setArtworkOpacity(1);
 schedule();schedulePattern();
}
window.setMathematicalMode=(newExpression,newMode)=>{
 if(!pendingMode&&expression===newExpression&&mode===newMode)return;
 cancelAnimationFrame(exitFrame);exitFrame=0;
 modeTransition=null;
 if(artworkOpacity<=.001||MODE_FADE_OUT_MS<=0){
  applyMode(newExpression,newMode);return;
 }
 // For immediate/rapid switches, finish a short timed fade before entering.
 // Freeze the old artwork while the dial resets n for the incoming mode.
 const from=artworkOpacity,start=performance.now();
 const wanted={expression:newExpression,mode:newMode};
 pendingMode=wanted;
 function exit(now){
  if(pendingMode!==wanted)return;
  const t=motionClamp((now-start)/MODE_FADE_OUT_MS);
  setArtworkOpacity(from*(1-motionEase(t)));
  if(t<1){exitFrame=requestAnimationFrame(exit);return;}
  exitFrame=0;applyMode(wanted.expression,wanted.mode);
 }
 exitFrame=requestAnimationFrame(exit);
};
window.addEventListener('resize',()=>{drawingStyle=null;});
const full=document.querySelector('#fullscreen');
full.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){status.textContent='Fullscreen unavailable';}});
document.addEventListener('fullscreenchange',()=>{const active=!!document.fullscreenElement;full.setAttribute('aria-pressed',String(active));full.querySelector('img').src=`icons/fullscreen-${active?'on':'off'}.svg`;});
let loaded=0,finished=0;const failures=[];
async function loadLayer(i){
 const num=String(i+1).padStart(2,'0');
 const names=[`images/${num}.png`,`images/${i+1}.png`,`images/${num}.PNG`,`images/${i+1}.PNG`];
 let reason='file not found';
 for(const path of new Set(names)){
  try{
   const img=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('file not found'));im.src=path;});
   const v=analyze(img),h=analyze(img,true);
   if(!v||!h)throw new Error('transparent image');
   layers[i]={v,h};
   v.profile=makeProfile(v); h.profile=makeProfile(h);loaded++;hierarchy=null;schedule();return;
  }catch(e){reason=e.message;console.warn(path,e);if(reason!=='file not found')break;}
 }
 failures.push(`${num}: ${reason}`);
}
async function loadAll(){status.textContent='Loading images…';for(let i=0;i<COUNT;i++){await loadLayer(i);finished++;status.textContent=`${loaded}/${COUNT} images loaded`;}
 status.textContent=loaded===COUNT?'':`${loaded}/${COUNT} images loaded\n${failures.slice(0,3).join('\n')}${location.protocol==='file:'?'\nOpen with Live Server (HTTP).':''}`;schedule();}
window.addEventListener("resize",schedule);draw();loadAll();

