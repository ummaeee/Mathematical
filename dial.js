(() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const ui = document.querySelector('#dial-ui');
  const range = document.querySelector('#range');
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const css = name => parseFloat(getComputedStyle(root).getPropertyValue(name));
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const rad = deg => deg * Math.PI / 180;
  function node(tag, attrs, parent) {
    const el = document.createElementNS(SVG,tag);
    for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if(parent) parent.append(el);
    return el;
  }
  function attrs(el, o){for(const [k,v] of Object.entries(o))el.setAttribute(k,v);}
  const expressions = ['Image','Graph','Line','Point'];
  let directions = ['vertical','horizontal','grid'];
  let selectedExpression = 0, selectedDirection = 0;
  let geo;
  // Numeric dial: preserve the previous friction and wheel feel.
  const NUMBER_HIT_WIDTH = 140, NUMBER_SPACE_HEIGHT = 260;
  const friction = .94, wheelImpulse = .006, maxVelocity = .16, stopVelocity = .0007;
  let number = 1, numberMin = 1, numberVelocity=0, numberFrame=0, lastNumberFrame=0, numberDrag=null;
  const ticks = Array.from({length:101},(_,i)=>node('line',{class:i%10===0?'major':'minor'},$('ticks')));
  // Selector dials: short inertia followed by a damped spring snap.
  // Larger snapTime = slower settling; larger throwDistance = more release inertia.
  const snapTime = 0.15, throwDistance = 85, wheelThreshold = 27, wheelInterval = 130;
  function createSelector(hit, group, items, commit, isExpression) {
    const state={pos:0,target:0,velocity:0,frame:0,drag:null,selected:0,items,els:[],last:0,wheelSum:0,wheelTime:-Infinity};
    function rebuild(){
      group.replaceChildren();
      state.els=state.items.map(name=>{
        const g=node('g',{},group);
        if(isExpression){const t=node('text',{},g);t.textContent=name;return {g,t};}
        const img=node('image',{},g);
        return {g,img,name};
      });
    }
    function paint(){
      if(!geo)return;
      const {s,cx,cy,r}=geo;
      const radius=r+(isExpression?geo.expressionOffset:geo.directionOffset);
      const step=isExpression?geo.expressionStep:geo.directionStep;
      state.els.forEach(({g,t,img,name},i)=>{
        const d=i-state.pos, theta=d*step, dist=Math.abs(d);
        const p=polar(radius,theta);
        const falloff=Math.exp(-(isExpression?geo.expressionFade:geo.directionFade)*dist*dist);
        g.setAttribute('transform',`translate(${p.x} ${p.y}) rotate(${-theta})`);
        g.setAttribute('opacity',String(falloff));
        g.setAttribute('visibility',Math.abs(theta)>82?'hidden':'visible');
        if(t){t.style.fontSize=(geo.expressionMin+(geo.expressionSize-geo.expressionMin)*falloff)+'px';}
        if(img){
          const size=geo.directionMin+(geo.directionSize-geo.directionMin)*falloff;
          attrs(img,{x:-size/2,y:-size/2,width:size,height:size});
          const asset=`icons/${name}-${i===Math.round(state.pos)?'on':'off'}.svg`;
          if(img.getAttribute('href')!==asset)img.setAttribute('href',asset);
        }
      });
      window.setMathematicalSelectorMotion?.(isExpression?'expression':'direction',Math.abs(state.selected-state.pos));
    }
    function stop(){cancelAnimationFrame(state.frame);state.frame=0;state.velocity=0;}
    function snap(target, initialVelocity=0){
      stop();state.target=clamp(Math.round(target),0,state.items.length-1);
      state.velocity=initialVelocity;state.last=performance.now();
      function frame(now){
        const dt=Math.min(0.033,Math.max(0,(now-state.last)/1000));state.last=now;
        // Critically damped spring, integrated with small substeps.
        let remain=dt;const omega=2/snapTime;
        while(remain>0){const h=Math.min(.008,remain);state.velocity+=((state.target-state.pos)*omega*omega-2*omega*state.velocity)*h;state.pos+=state.velocity*h;remain-=h;}
        if(state.pos<=0){state.pos=0;if(state.velocity<0)state.velocity=0;}
        if(state.pos>=state.items.length-1){state.pos=state.items.length-1;if(state.velocity>0)state.velocity=0;}
        paint();
        if(Math.abs(state.target-state.pos)<.001&&Math.abs(state.velocity)<.025){
          state.pos=state.target;state.frame=0;state.velocity=0;paint();
          const next=state.target;
          if(next!==state.selected){state.selected=next;commit(next);}
          aria();return;
        }
        state.frame=requestAnimationFrame(frame);
      }
      state.frame=requestAnimationFrame(frame);
    }
    function aria(){attrs(hit,{'aria-valuemin':0,'aria-valuemax':state.items.length-1,'aria-valuenow':state.selected,'aria-valuetext':state.items[state.selected]});}
    function setItems(items, index){
      stop();state.drag=null;state.wheelSum=0;state.items=items;
      state.pos=state.selected=state.target=clamp(index,0,items.length-1);
      rebuild();paint();aria();
    }
    hit.addEventListener('wheel',e=>{
      e.preventDefault();if(state.drag)return;
      const now=performance.now(),dy=wheelDelta(e);
      if(now-state.wheelTime>250)state.wheelSum=0;
      if(Math.sign(dy)!==Math.sign(state.wheelSum))state.wheelSum=0;
      state.wheelSum+=dy;
      if(Math.abs(state.wheelSum)<wheelThreshold||now-state.wheelTime<wheelInterval)return;
      const dir=Math.sign(state.wheelSum);state.wheelSum=0;state.wheelTime=now;
      snap((state.frame?state.target:Math.round(state.pos))+dir);
    },{passive:false});
    hit.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;stop();state.drag={id:e.pointerId,a:angle(e),t:performance.now(),v:0};hit.setPointerCapture(e.pointerId);hit.focus({preventScroll:true});
    });
    hit.addEventListener('pointermove',e=>{
      if(!state.drag||e.pointerId!==state.drag.id)return;
      const d=state.drag,a=angle(e),now=performance.now();
      const change=angleDelta(a,d.a)/rad(isExpression?geo.expressionStep:geo.directionStep);
      d.v=.25*d.v+.75*change/Math.max(8,now-d.t);d.t=now;d.a=a;
      state.pos=clamp(state.pos+change,0,state.items.length-1);paint();
    });
    hit.addEventListener('pointerup',e=>{
      if(!state.drag||e.pointerId!==state.drag.id)return;
      const d=state.drag;state.drag=null;
      const v=performance.now()-d.t>100?0:d.v;
      snap(state.pos+clamp(v*throwDistance,-0.65,0.65),clamp(v*1000,-5,5));
    });
    for(const type of ['lostpointercapture','pointercancel'])hit.addEventListener(type,()=>{if(state.drag){state.drag=null;snap(state.pos);}});
    hit.addEventListener('keydown',e=>{
      const d={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key];
      if(d!==undefined){e.preventDefault();snap(state.target+d);}
      else if(e.key==='Home'||e.key==='End'){e.preventDefault();snap(e.key==='Home'?0:state.items.length-1);}
    });
    rebuild();aria();
    return {paint,setItems};
  }
  function polar(r,deg){const a=rad(deg);return{x:geo.cx-r*Math.cos(a),y:geo.cy+r*Math.sin(a)};}
  function arc(r,a,b){const p=polar(r,a),q=polar(r,b);return `M${p.x} ${p.y} A${r} ${r} 0 0 0 ${q.x} ${q.y}`;}
  function angle(e){return Math.atan2(geo.cx-e.clientX,e.clientY-geo.cy)-Math.PI/2;}
  function angleDelta(a,b){let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d< -Math.PI)d+=2*Math.PI;return -d;}
  // angle() increases as the pointer moves upward on the visible left arc.
  // Dragging content up moves the selected index forward.
  function wheelDelta(e){return e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);}
  function setNumber(v){
    number=clamp(v,numberMin,100);const n=Math.round(number);
    window.dispatchEvent(new CustomEvent('dialposition',{detail:number}));
    if(+range.value!==n){range.value=n;range.dispatchEvent(new Event('input'));}
    $('value').textContent=n;
    attrs($('number-hit'),{'aria-valuemin':numberMin,'aria-valuenow':n});
    paintNumber();
  }
  function paintNumber(){
    if(!geo)return;
    const {r,s}=geo,inset=geo.tickInset,outer=r-inset;
    ticks.forEach((line,i)=>{
      // Numbers increase toward the top, as in the earlier dial.
      const offset=(number-i)*360/(100-numberMin);
      if(i<numberMin||Math.abs(offset)>90){line.setAttribute('visibility','hidden');return;}
      line.setAttribute('visibility','visible');
      const p=polar(outer,offset),q=polar(outer-(i%10===0?geo.majorLength:geo.tickLength),offset);
      attrs(line,{x1:p.x,y1:p.y,x2:q.x,y2:q.y});
    });
  }
  function stopNumber(){cancelAnimationFrame(numberFrame);numberFrame=0;numberVelocity=0;}
  function coastNumber(){
    if(numberFrame)return;lastNumberFrame=performance.now();
    function frame(now){
      numberFrame=0;const dt=Math.min(40,now-lastNumberFrame);lastNumberFrame=now;
      setNumber(number+numberVelocity*dt);
      numberVelocity*=Math.pow(friction,dt/16.67);
      if(number<=numberMin||number>=100||Math.abs(numberVelocity)<stopVelocity){stopNumber();setNumber(Math.round(number));return;}
      numberFrame=requestAnimationFrame(frame);
    }
    numberFrame=requestAnimationFrame(frame);
  }
  function resetNumber(){
    stopNumber();numberDrag=null;numberMin=selectedExpression===1||selectedExpression===3?0:1;
    range.min=numberMin;setNumber(numberMin);
  }
  function commitSelection(){
    window.setMathematicalMode(expressions[selectedExpression].toLowerCase(),directions[selectedDirection]);
    resetNumber();
  }
  const expressionDial=createSelector($('expression-hit'),$('expression-items'),expressions,index=>{
    selectedExpression=index;
    directions=index===0?['vertical','horizontal','grid']:['vertical','horizontal'];
    if(selectedDirection>=directions.length)selectedDirection=0;
    directionDial.setItems(directions,selectedDirection);
    commitSelection();
  },true);
  const directionDial=createSelector($('direction-hit'),$('direction-items'),directions,index=>{
    selectedDirection=index;commitSelection();
  },false);
  for(const hit of [$('number-hit'),$('number-space')]){
    hit.addEventListener('wheel',e=>{
      e.preventDefault();if(numberDrag)return;
      const dy=wheelDelta(e);
      numberVelocity=clamp(numberVelocity+dy/35*wheelImpulse,-maxVelocity,maxVelocity);
      setNumber(number+dy/70);coastNumber();
    },{passive:false});
    hit.addEventListener('pointerdown',e=>{if(e.button!==0)return;stopNumber();numberDrag={id:e.pointerId,a:angle(e),t:performance.now()};hit.setPointerCapture(e.pointerId);$('number-hit').focus({preventScroll:true});});
    hit.addEventListener('pointermove',e=>{
      if(!numberDrag||numberDrag.id!==e.pointerId)return;
      const d=numberDrag,a=angle(e),now=performance.now(),delta=-angleDelta(a,d.a)*(100-numberMin)/(2*Math.PI);
      numberVelocity=clamp(numberVelocity*.25+delta/Math.max(8,now-d.t)*.75,-maxVelocity,maxVelocity);
      d.a=a;d.t=now;setNumber(number+delta);
    });
    hit.addEventListener('pointerup',e=>{if(!numberDrag||numberDrag.id!==e.pointerId)return;const stale=performance.now()-numberDrag.t>100;numberDrag=null;if(stale||Math.abs(numberVelocity)<stopVelocity){stopNumber();setNumber(Math.round(number));}else coastNumber();});
    for(const event of ['pointercancel','lostpointercapture'])hit.addEventListener(event,()=>{if(numberDrag){numberDrag=null;stopNumber();setNumber(Math.round(number));}});
  }
  $('number-hit').addEventListener('keydown',e=>{
    const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key];
    if(d!==undefined){e.preventDefault();stopNumber();setNumber(Math.round(number)+d);}
    else if(e.key==='Home'||e.key==='End'){e.preventDefault();stopNumber();setNumber(e.key==='Home'?numberMin:100);}
  });
  function resize(){
    const w=innerWidth,h=innerHeight,s=Math.min(w/1920,h/1080);
    const px=(name,fallback=0)=>{let a=css(name);return Number.isFinite(a)?a:fallback;};
    const scaled=(name,fallback=0)=>s*px(name,fallback);
    const artX=w-1920*s+scaled('--dial-shift-x'),artY=(h-1080*s)/2+scaled('--dial-shift-y');
    const left=artX+1411*s, r=scaled('--dial-radius',672),cy=artY+540*s,cx=left+r;
    geo={s,cx,cy,r,expressionOffset:scaled('--expression-offset'),directionOffset:scaled('--direction-offset'),expressionStep:px('--expression-step'),directionStep:px('--direction-step'),expressionSize:scaled('--expression-size'),expressionMin:scaled('--expression-min-size'),expressionFade:px('--expression-fade'),directionSize:scaled('--direction-size'),directionMin:scaled('--direction-min-size'),directionFade:px('--direction-fade'),tickInset:px('--tick-inset'),tickLength:px('--tick-length'),majorLength:px('--major-length')};
    ui.setAttribute('viewBox',`0 0 ${w} ${h}`);
    attrs($('dial-art'),{x:artX,y:artY,width:1920*s,height:1080*s});
    attrs($('art-clip-rect'),{x:artX+1400*s,y:artY,width:520*s,height:1080*s});
    const bandR=r+geo.directionOffset,bandGap=px('--band-gap');
    for(const [id,a,b] of [['band-upper',-90,-bandGap],['band-lower',bandGap,90]])attrs($(id),{d:arc(bandR,a,b),'stroke-width':scaled('--band-width')});
    const gradient=$('bandGradient');attrs(gradient,{gradientUnits:'userSpaceOnUse',x1:0,x2:0,y1:Math.max(0,cy-540*s),y2:Math.min(h,cy+540*s)});
    const stops=gradient.querySelectorAll('stop');stops[1].setAttribute('stop-color',getComputedStyle(root).getPropertyValue('--band-color').trim());stops[2].setAttribute('stop-color',getComputedStyle(root).getPropertyValue('--band-color').trim());
    const directionX=polar(bandR,0).x,mark=scaled('--marker-size'),gap=scaled('--marker-gap');
    $('direction-markers').replaceChildren();
    for(const side of [-1,1]){const x=directionX+side*gap;node('path',{d:`M${x-side*mark/2} ${cy} L${x+side*mark/2} ${cy-mark/2} L${x+side*mark/2} ${cy+mark/2} Z`},$('direction-markers'));}
    // Hit zones do not cover the other two wheels.
    attrs($('expression-hit'),{d:arc(r+geo.expressionOffset+50*s,-90,90),'stroke-width':130*s});
    attrs($('direction-hit'),{d:arc(bandR,-90,90),'stroke-width':78*s});
    attrs($('number-hit'),{d:arc(r-geo.tickInset-geo.majorLength/2,-90,90),'stroke-width':NUMBER_HIT_WIDTH*s});
    attrs($('value'),{x:left+scaled('--value-offset'),y:cy});
    attrs($('number-space'),{x:left+50*s,y:cy-NUMBER_SPACE_HEIGHT*s/2,width:Math.max(0,w-left-50*s),height:NUMBER_SPACE_HEIGHT*s});
    const fadeEnd=left-geo.expressionOffset-scaled('--artwork-fade-padding');
    root.style.setProperty('--fade-start',Math.max(0,fadeEnd-scaled('--artwork-fade-width'))+'px');
    root.style.setProperty('--fade-span',scaled('--artwork-fade-width')+'px');
    expressionDial.paint();directionDial.paint();paintNumber();
  }
  window.addEventListener('resize',resize);
  resize();setNumber(1);
})();
