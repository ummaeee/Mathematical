(()=>{
 const dial=document.querySelector('#dial'), svg=document.querySelector('#dial-svg'), rim=document.querySelector('#rim'), ticks=document.querySelector('#ticks'), range=document.querySelector('#range');
 const NS='http://www.w3.org/2000/svg', lines=[];let position=1,drag=null;
 // Inertia settings: velocity is measured in divisions per millisecond.
 const friction=0.94, wheelImpulse=0.006, maxVelocity=0.16, stopVelocity=0.0007;
 let velocity=0, frame=0, lastFrame=0;
 function stop(){cancelAnimationFrame(frame);frame=0;velocity=0;}
 function coast(){if(frame)return;lastFrame=performance.now();frame=requestAnimationFrame(step);}
 function step(now){frame=0;const dt=Math.min(40,now-lastFrame);lastFrame=now;set(position+velocity*dt);velocity*=Math.pow(friction,dt/16.67);if(position<=1||position>=100||Math.abs(velocity)<stopVelocity){stop();set(Math.round(position));return;}frame=requestAnimationFrame(step);}
 function limit(v){return Math.max(-maxVelocity,Math.min(maxVelocity,v));}
 // A finite, unwrapped 360-degree scale. Only ticks on the visible left arc are rendered.
 for(let i=1;i<=100;i++){const line=document.createElementNS(NS,'line');line.setAttribute('class',i%10===0?'major':'minor');ticks.append(line);lines.push(line)}
 function length(name){const probe=document.createElement('div');probe.style.cssText=`position:fixed;visibility:hidden;width:var(${name});`;document.body.append(probe);const v=probe.getBoundingClientRect().width;probe.remove();return v}
 let geo;
 function resize(){const left=length('--dial-left'),r=length('--dial-radius');geo={cx:left+r,cy:innerHeight/2,r,inset:length('--tick-inset'),minor:27,major:45};svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);rim.setAttribute('cx',geo.cx);rim.setAttribute('cy',geo.cy);rim.setAttribute('r',r);render()}
 function render(){if(!geo)return;const {cx,cy,r,inset,minor,major}=geo;lines.forEach((line,j)=>{const i=j+1,offset=(i-position)*360/99; // do not wrap endpoints
 if(Math.abs(offset)>90){line.setAttribute('visibility','hidden');return}line.setAttribute('visibility','visible');const a=Math.PI+offset*Math.PI/180,outer=r-inset,inner=outer-(i%10===0?major:minor);line.setAttribute('x1',cx+outer*Math.cos(a));line.setAttribute('y1',cy+outer*Math.sin(a));line.setAttribute('x2',cx+inner*Math.cos(a));line.setAttribute('y2',cy+inner*Math.sin(a))});dial.setAttribute('aria-valuenow',String(Math.round(position)))}
 function set(v){position=Math.max(1,Math.min(100,v));window.dispatchEvent(new CustomEvent('dialposition',{detail:position}));const n=Math.round(position);if(+range.value!==n){range.value=n;range.dispatchEvent(new Event('input'))}render()}
 dial.addEventListener('wheel',e=>{e.preventDefault();if(drag)return;const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);velocity=limit(velocity+dy/35*wheelImpulse);set(position+dy/70);coast()},{passive:false});
 function angle(e){return Math.atan2(e.clientY-geo.cy,e.clientX-geo.cx)}
 dial.addEventListener('pointerdown',e=>{if(e.button!==0)return;stop();drag={id:e.pointerId,a:angle(e),time:performance.now()};dial.setPointerCapture(e.pointerId);dial.focus({preventScroll:true})});
 dial.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const a=angle(e),now=performance.now();let d=a-drag.a;if(d>Math.PI)d-=2*Math.PI;if(d< -Math.PI)d+=2*Math.PI;const delta=-d*99/(2*Math.PI);velocity=limit(velocity*.25+delta/Math.max(8,now-drag.time)*.75);drag.a=a;drag.time=now;set(position+delta)});
 dial.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const stale=performance.now()-drag.time>100;drag=null;if(stale||Math.abs(velocity)<stopVelocity){stop();set(Math.round(position))}else coast()});
 for(const event of ['pointercancel','lostpointercapture'])dial.addEventListener(event,()=>{if(!drag)return;drag=null;stop();set(Math.round(position))});
 dial.addEventListener('keydown',e=>{const delta={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key];if(delta!==undefined){e.preventDefault();stop();set(Math.round(position)+delta)}else if(e.key==='Home'||e.key==='End'){e.preventDefault();stop();set(e.key==='Home'?1:100)}});
 window.addEventListener('resize',resize);resize();
})();
