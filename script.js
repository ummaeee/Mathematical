const W=755,H=970,COUNT=24;
// true = 01.png is frontmost; false = 24.png is frontmost.
const FIRST_IS_FRONT=true;
const canvas=document.querySelector('#scene'),ctx=canvas.getContext('2d'),range=document.querySelector('#range'),value=document.querySelector('#value'),status=document.querySelector('#status');
const layers=Array(COUNT).fill(null);let mode='vertical';
function analyze(img, horizontal=false){const c=document.createElement('canvas');const W=horizontal?970:755,H=horizontal?755:970;c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});if(horizontal){g.setTransform(0,1,1,0,0,0);g.drawImage(img,0,0,H,W)}else g.drawImage(img,0,0,W,H);const p=g.getImageData(0,0,W,H).data;let left=W,right=-1,top=H,bottom=-1;const cols=Array.from({length:W},()=>({t:H,b:-1,r:0,g:0,bl:0,a:0}));for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,a=p[i+3]/255;if(a<.04)continue;const q=cols[x];q.t=Math.min(q.t,y);q.b=Math.max(q.b,y);q.r+=p[i]*a;q.g+=p[i+1]*a;q.bl+=p[i+2]*a;q.a+=a;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}return right<0?null:{left,right:right+1,top,bottom:bottom+1,cols,p,W,H};}
function strip(l,n){const w=l.right-l.left,h=l.bottom-l.top,cx=l.left+w/2,cy=l.top+h/2,k=Math.log(n)/Math.log(100);const displayW=w;for(let j=0;j<n;j++){const a=l.left+j*w/n,b=l.left+(j+1)*w/n;let t=0,bot=0,weight=0,r=0,g=0,bl=0,alpha=0;for(let x=Math.floor(a);x<Math.ceil(b);x++){const q=l.cols[x];if(!q||!q.a)continue;const f=Math.max(0,Math.min(b,x+1)-Math.max(a,x));t+=q.t*f;bot+=(q.b+1)*f;weight+=f;r+=q.r*f;g+=q.g*f;bl+=q.bl*f;alpha+=q.a*f}if(!weight)continue;const y=l.top*(1-k)+(t/weight)*k,end=l.bottom*(1-k)+(bot/weight)*k;ctx.fillStyle=`rgb(${Math.round(r/alpha)},${Math.round(g/alpha)},${Math.round(bl/alpha)})`;const x0=cx-displayW/2+j*displayW/n,x1=cx-displayW/2+(j+1)*displayW/n;ctx.fillRect(Math.round(x0),y,Math.max(1,Math.round(x1)-Math.round(x0)),end-y)}}
// Grid: n subdivisions along each axis, one mean color per occupied cell.
function grid(l,n){const w=l.right-l.left,h=l.bottom-l.top,cx=l.left+w/2,cy=l.top+h/2,dw=w,dh=h;
for(let j=0;j<n;j++)for(let i=0;i<n;i++){let r=0,g=0,b=0,a=0;const x0=l.left+i*w/n,x1=l.left+(i+1)*w/n,y0=l.top+j*h/n,y1=l.top+(j+1)*h/n;
for(let y=Math.floor(y0);y<Math.ceil(y1);y++)for(let x=Math.floor(x0);x<Math.ceil(x1);x++){const q=(y*W+x)*4,f=l.p[q+3]/255*Math.max(0,Math.min(x+1,x1)-Math.max(x,x0))*Math.max(0,Math.min(y+1,y1)-Math.max(y,y0));if(f<.000001)continue;a+=f;r+=l.p[q]*f;g+=l.p[q+1]*f;b+=l.p[q+2]*f;}if(!a)continue;ctx.fillStyle=`rgb(${Math.round(r/a)},${Math.round(g/a)},${Math.round(b/a)})`;ctx.fillRect(cx-dw/2+i*dw/n,cy-dh/2+j*dh/n,dw/n+.02,dh/n+.02);}}
// Hierarchical grouping: merge nearest groups by normalized position and color.
let hierarchy=null;
function buildHierarchy(){
 const groups=layers.flatMap((layer,i)=>{if(!layer)return [];const l=layer.v;let r=0,g=0,b=0,a=0;for(const q of l.cols){r+=q.r;g+=q.g;b+=q.bl;a+=q.a}return [{left:l.left,right:l.right,top:l.top,bottom:l.bottom,r,g,b,a,order:i,cx:(l.left+l.right)/2,cy:(l.top+l.bottom)/2}];});
 const stages=new Map();if(!groups.length)return stages;
 const distance=(a,b)=>((a.cx-b.cx)/W)**2+((a.cy-b.cy)/H)**2+0.35*(['r','g','b'].reduce((s,k)=>s+((a[k]/a.a-b[k]/b.a)/255)**2,0));
 while(groups.length){stages.set(groups.length,groups.slice());if(groups.length===1)break;let ai=0,bi=1,best=Infinity;for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){const d=distance(groups[i],groups[j]);if(d<best){best=d;ai=i;bi=j}}const a=groups[ai],b=groups[bi],mass=a.a+b.a;const m={left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom),r:a.r+b.r,g:a.g+b.g,b:a.b+b.b,a:mass,cx:(a.cx*a.a+b.cx*b.a)/mass,cy:(a.cy*a.a+b.cy*b.a)/mass,order:FIRST_IS_FRONT?Math.min(a.order,b.order):Math.max(a.order,b.order)};groups.splice(bi,1);groups.splice(ai,1,m);}
 return stages;
}
const bg=document.querySelector('#pattern'),bgCtx=bg.getContext('2d');
let patternPosition=1,patternFrame=0,patternStyle=null;
function drawPattern(n){
 const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,1.5),pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(bg.width!==pw||bg.height!==ph){bg.width=pw;bg.height=ph;patternStyle=null;}
 if(!patternStyle){const css=getComputedStyle(bg);patternStyle={color:css.color,width:parseFloat(css.getPropertyValue('--pattern-width'))||0.6};}
 const g=bgCtx;g.setTransform(pw/w,0,0,ph/h,0,0);g.clearRect(0,0,w,h);g.strokeStyle=patternStyle.color;g.lineWidth=patternStyle.width;g.beginPath();
 for(let i=1;i<n;i++){if(mode!=='horizontal'){g.moveTo(i*w/n,0);g.lineTo(i*w/n,h)}if(mode!=='vertical'){g.moveTo(0,i*h/n);g.lineTo(w,i*h/n)}}g.stroke();
}
function schedulePattern(){if(!patternFrame)patternFrame=requestAnimationFrame(()=>{patternFrame=0;drawPattern(patternPosition)});}
window.addEventListener('dialposition',e=>{patternPosition=e.detail;schedulePattern()});
window.addEventListener('resize',()=>{patternStyle=null;schedulePattern()});
function draw(){const n=+range.value;value.textContent=String(n);schedulePattern();ctx.clearRect(0,0,W,H);if(n<=24){if(!hierarchy)hierarchy=buildHierarchy();const count=Math.min(n,loaded);const groups=hierarchy.get(count);if(!groups)return;for(const g of [...groups].sort((a,b)=>FIRST_IS_FRONT?b.order-a.order:a.order-b.order)){ctx.fillStyle=`rgb(${Math.round(g.r/g.a)},${Math.round(g.g/g.a)},${Math.round(g.b/g.a)})`;if(n===1)ctx.fillRect(0,0,W,H);else ctx.fillRect(g.left,g.top,g.right-g.left,g.bottom-g.top)}return;}const m=Math.round(1+(n-24)*99/76);for(const layer of (FIRST_IS_FRONT?[...layers].reverse():layers)){if(!layer)continue;if(mode==='grid')grid(layer.v,m);else if(mode==='horizontal'){ctx.save();ctx.transform(0,1,1,0,0,0);strip(layer.h,m);ctx.restore()}else strip(layer.v,m);}}
let pending=false;function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;draw()})}}
range.addEventListener('input',schedule);document.querySelectorAll('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{mode=btn.dataset.mode;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));schedule()}));
document.querySelector('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){status.textContent='Fullscreen unavailable'}});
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
   layers[i]={v,h};loaded++;hierarchy=null;schedule();return;
  }catch(e){reason=e.message;console.warn(path,e);if(reason!=='file not found')break;}
 }
 failures.push(`${num}: ${reason}`);
}
async function loadAll(){status.textContent='Loading images…';for(let i=0;i<COUNT;i++){await loadLayer(i);finished++;status.textContent=`${loaded}/${COUNT} images loaded`;}
 status.textContent=loaded===COUNT?'':`${loaded}/${COUNT} images loaded\n${failures.slice(0,3).join('\n')}${location.protocol==='file:'?'\nOpen with Live Server (HTTP).':''}`;schedule();}
window.addEventListener("resize",schedule);draw();loadAll();

// Separate SVG assets for each button state.
function syncIcons(){
 document.querySelectorAll('[data-mode]').forEach(b=>{b.querySelector('img').src=`icons/${b.dataset.mode}-${b.getAttribute('aria-pressed')==='true'?'on':'off'}.svg`;});
 const full=document.querySelector('#fullscreen'),active=!!document.fullscreenElement;
 full.setAttribute('aria-pressed',String(active));full.querySelector('img').src=`icons/fullscreen-${active?'on':'off'}.svg`;
}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',syncIcons));
document.addEventListener('fullscreenchange',syncIcons);syncIcons();
