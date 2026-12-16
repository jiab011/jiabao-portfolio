/* Captured sample coordinates. Positions are normalized for the viewport, with
   the source leaf / branch / trunk annotations and a lighting coefficient. */
(() => {
 'use strict';
 const data = new Map(), pending = new Map();
 const home = {
  'OC-017':[2.18,-.465,.046,.027], 'DRO-034':[1.16,-.50,.229,-.02],
  'OC-007':[2.55,-.50,.081,-.062], 'OC-013':[.58,-.245,-.148,-.14],
  'RC-206':[.94,-.50,-.014,-.01], 'OC-032':[.37,-.315,-.102,.008],
  'RC-196':[.11,-.35,.043,-.077], 'RC-197':[.16,-.50,.087,-.059]
 };
 const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
 const info=window.treeInfo, TAU=Math.PI*2;
 const models=Object.keys(home);
 window.receiveTree=(id,str)=>{
  const bytes=atob(str), arr=new Uint8Array(bytes.length);
  for(let i=0;i<bytes.length;i++) arr[i]=bytes.charCodeAt(i);
  const v=new Uint16Array(arr.buffer);
  const pts=new Float32Array(v.length/3*5);
  for(let i=0,j=0;i<v.length;i+=3,j+=5){
   pts[j]=(v[i]>>2)/8192-1;
   pts[j+1]=(v[i+1]>>4)/2048-1;
   pts[j+2]=(v[i+2]>>3)/4096-1;
   pts[j+3]=v[i]&3;
   pts[j+4]=((v[i+1]&15)+16*(v[i+2]&7))/127;
  }
  data.set(id,pts);
 };
 function load(id) {
  if(data.has(id))return Promise.resolve(data.get(id));
  if(!models.includes(id))return Promise.reject(new Error('Unknown specimen'));
  if(!pending.has(id)){
   pending.set(id,new Promise((ok,no)=>{
    const s=document.createElement('script');
    s.src='assets/'+id+'.js';
    s.onload=()=>{s.remove();pending.delete(id);data.has(id)?ok(data.get(id)):no(new Error(id))};
    s.onerror=()=>{s.remove();pending.delete(id);no(new Error(id))};
    document.head.append(s);
   }));
  }
  return pending.get(id)
 }
 const vs=`
 precision highp float;
 attribute vec3 pos;
 attribute vec2 attr;
 uniform vec4 turn;
 uniform vec4 scaleOffset;
 uniform vec4 settings;
 uniform vec4 spec;
 varying vec4 color;
 void main(){
  float kind=attr.x;
  float light=attr.y;
  float mode=settings.x;
  float night=settings.y;
  float sz=settings.z;
  float leaves=settings.w;
  if(pos.z<spec.x-.009 || (kind<.5 && leaves<.001)){
    gl_Position=vec4(3.,3.,3.,1.);
    gl_PointSize=1.;
    color=vec4(0.);
    return;
  }
  float x=dot(pos.xy,vec2(turn.x,-turn.y));
  float d=dot(pos.xy,turn.yx);
  float y=pos.z*turn.z+d*turn.w;
  float depth=d*turn.z-pos.z*turn.w;
  float t=clamp((pos.z-spec.x)/(.5-spec.x),0.,1.);
  gl_Position=vec4(vec2(x,y)*scaleOffset.xy+scaleOffset.zw,depth,1.);
  float nearZ=clamp(.53-depth*1.21,0.,1.);
  float sparkle=fract(dot(pos,vec3(147.23,54.53,851.47)));
  float w=clamp(.16+light*.57+nearZ*.17+sparkle*.14,0.,1.);
  vec3 rgb;
  float opacity=1.;
  float radius=1.;
  if(kind<.5){
    float f=clamp((t-.48)*1.35+light*.43+sparkle*.15-.18,0.,1.);
    vec3 bottom=mix(vec3(.0,.34,.32),vec3(.015,.32,.42),night);
    vec3 mid=mix(vec3(.015,.695,.50),vec3(.02,.88,.76),night);
    vec3 top=mix(vec3(.52,.82,.165),vec3(.76,1.,.64),night);
    rgb=mix(mix(bottom,mid,smoothstep(.0,.55,f)),top,smoothstep(.55,1.05,f));
    opacity=(.34+.55*w)*leaves;
    radius=(.7+.62*sparkle)*(.84+nearZ*.27)*(.2+.8*leaves);
  }else if(kind<1.5){
    rgb=mix(mix(vec3(.025,.14,.54),vec3(.10,.27,.94),night),mix(vec3(.07,.62,1.),vec3(.32,.85,1.),night),w);
    opacity=.74+.26*w;
    radius=.94+.40*sparkle;
  }else{
    rgb=mix(mix(vec3(.44,.135,.035),vec3(.72,.21,.055),night),mix(vec3(1.,.57,.15),vec3(1.,.85,.43),night),w);
    opacity=.87+.13*w;
    radius=.80+.38*sparkle;
  }
  if(night>.5) {
    rgb=rgb*(.74+.51*nearZ)+vec3(.055,.09,.11)*light;
    opacity*=.78+.22*light;
  }else{
    rgb=mix(rgb,vec3(.94,.98,1.),.34*pow(1.-nearZ,2.));
  }
  // In raw view the points are silver, with depth and per-point illumination only.
  float silver=clamp(.18+.47*light+.18*nearZ+.11*sparkle+night*.15,.20,.97);
  rgb=mix(vec3(silver),rgb,clamp(mode,0.,1.));
  gl_PointSize=max(1.05,sz*radius*(.90+nearZ*.22));
  color=vec4(rgb,opacity);
 }
 `;
 const fs=`
 precision mediump float;
 varying vec4 color;
 void main(){
   vec2 d=gl_PointCoord-.5;
   float r=dot(d,d);
   if(r>.25)discard;
   float alpha=1.-smoothstep(.10,.25,r);
   gl_FragColor=vec4(color.rgb,color.a*alpha);
 }`;
 function renderer(canvas) {
  let g=null,program,buf,uniform;
  function init(){
   try{g=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true})}catch{}
   if(!g)return;
   function shader(type,source){
    const s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s);
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
    return s
   }
   program=g.createProgram();
   g.attachShader(program,shader(g.VERTEX_SHADER,vs));
   g.attachShader(program,shader(g.FRAGMENT_SHADER,fs));
   g.linkProgram(program);
   if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
   g.useProgram(program);buf=g.createBuffer();
   g.bindBuffer(g.ARRAY_BUFFER,buf);
   for(const [name,n,start] of [['pos',3,0],['attr',2,12]]){
    const loc=g.getAttribLocation(program,name);
    g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,n,g.FLOAT,false,20,start);
   }
   uniform=Object.fromEntries(['turn','scaleOffset','settings','spec'].map(n=>[n,g.getUniformLocation(program,n)]));
   g.enable(g.BLEND);
   g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
   g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.clearColor(0,0,0,0);
  }
  let source,ctx;
  init();
  if(!g)ctx=canvas.getContext('2d');
  function upload(pts){
   source=pts;
   if(g)g.bufferData(g.ARRAY_BUFFER,pts,g.STATIC_DRAW);
  }
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{init();if(source)upload(source);canvas.dispatchEvent(new Event('redraw'))});
  function draw(f){
   const {width:W,height:H}=canvas;
   if(!source || !W || !H)return;
   if(g){
    if(g.isContextLost())return;
    g.viewport(0,0,W,H);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    g.uniform4f(uniform.turn,f.c,f.s,f.u,f.v);
    g.uniform4f(uniform.scaleOffset,2*f.scale/W,2*f.scale/H,2*f.x/W-1,1-2*f.y/H);
    g.uniform4f(uniform.settings,f.mode,+f.dark,f.size,f.leaves);
    g.uniform4f(uniform.spec,f.floor,0,0,0);g.drawArrays(g.POINTS,0,source.length/5);
   }else{
    ctx.clearRect(0,0,W,H);
    paint2d(ctx,source,f);
   }
  }
  return {draw,upload,accelerated:!!g}
 }
 const day=['#008562','#049974','#11b88c','#39bc79','#7dc548','#0c55e7','#166ae9','#238bff','#36a4ff','#4ab3ff','#854320','#bc571e','#ce641d','#ea7d24','#fa9d42'];
 const night=['#006585','#00a4b1','#00d7c2','#27efbf','#9cfdaf','#3c6fff','#2984ff','#239bff','#66ceff','#95e8ff','#ca6320','#ed9037','#ffa648','#ffcc66','#ffee99'];
 const silver=Array.from({length:256},(_,i)=>'rgb('+i+','+i+','+i+')');
 // Cache 32 shades per class for a gradual transition even on the Canvas 2D path.
 function mixedPalette(colors,t){
  return colors.map(hex=>{
   const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
   return Array.from({length:32},(_,j)=>'rgb('+rgb.map(channel=>Math.round(channel*t+j*(255/31)*(1-t))).join(',')+')')
  })
 }
 function paint2d(ctx,pts,f,extra={}){
  const colors=f.dark?night:day;
  const mix=f.mode>0&&f.mode<1?mixedPalette(colors,f.mode):null;
  const {x,y,c,s,u,v,scale,size,leaves}=f;
  const {opacity=1,step=1,flat=null}=extra;
  for(let i=0;i<pts.length;i+=5*step){
   const a=pts[i],b=pts[i+1],z=pts[i+2],k=pts[i+3],l=pts[i+4];
   if(z<f.floor-.009 || (!k && !leaves))continue;
   const depth=a*s+b*c,light=clamp(l*.6+.23-depth*.63+.4*z);
   const r=size*(k?.92:.77)*(.75+l*.5);
   ctx.globalAlpha=(k?.92:(.44+.4*light)*leaves)*opacity;
   const grey=clamp(.24+.47*l+.18*clamp(.53-depth*1.21)+(f.dark?.15:0),.20,.97);
   const shade=k*5+Math.min(4,Math.floor(light*5));
   ctx.fillStyle=flat || (mix?mix[shade][Math.round(31*grey)]:f.mode===0?silver[Math.round(255*grey)]:colors[shade]);
   ctx.fillRect(x+(a*c-b*s)*scale,y-(z*u+depth*v)*scale,r,r);
  }
  ctx.globalAlpha=1;
 }
 function frame(id,W,H,dpr,angle,tilt,mode,dark,zoom=1,dx=0,dy=0){
  const [a,floor,baseX,baseY]=home[id];
  const c=Math.cos(angle),s=Math.sin(angle),u=Math.cos(tilt),v=Math.sin(tilt);
  const scale=zoom*Math.min(H*.938/(.5-floor),W*.96/(info[id].width+.035));
  const x=W*.5+dx*dpr,y=H*.49+((.5+floor)*.5)*scale+dy*dpr;
  const base=[(x+(baseX*c-baseY*s)*scale)/dpr,(y-(floor*u+(baseX*s+baseY*c)*v)*scale)/dpr];
  const px=Math.max(1.13,Math.min(2.5,1.7*Math.pow(scale/dpr/500,.60)))*Math.pow(90000/info[id].count,.29);
  return {x,y,c,s,u,v,base,scale,floor,mode,dark,leaves:clamp(2-mode),size:dpr*px*(dark?1.11:1)};
 }
 function annotations(id,pts,f,w,h,dpr,labels){
  if(f.mode!==1||w<435 || h<348)return '';
  const {x,y,c,s,u,v,scale}=f;
  const best=[1e8,1e8,1e8], points=[];
  const dir=[1,-1,1];
  const target=[[.71,.165],[.34,.39],[.55,.75]];
  for(let i=0;i<pts.length;i+=35){
   const k=pts[i+3],a=pts[i],b=pts[i+1],z=pts[i+2],d=a*s+b*c;
   const xx=(x+(a*c-b*s)*scale)/dpr, yy=(y-(z*u+d*v)*scale)/dpr;
   const cost=Math.pow(xx/w-target[k][0],2)*.64+Math.pow(yy/h-target[k][1],2)+d*.0028;
   if(cost<best[k]){points[k]=[xx,yy];best[k]=cost}
  }
  return points.map(([xx,yy],i)=>{
   const side=dir[i],x2=side===1?w-60:60,y2=clamp(yy+[-38,32,20][i],18,h-18);
   const elbow=xx+(x2-xx)*.46;
   const points=[xx,yy,elbow,y2,x2,y2].map(x=>x.toFixed(1)).join(' ');
   return '<g><polyline points="'+points+'" stroke="#9299a3" opacity=".72" stroke-width="1" fill="none"/><circle cx="'+xx+'" cy="'+yy+'" r="4.1" fill="'+['#0ba977','#1674ff','#d27022'][i]+'" stroke="white" stroke-width="1.5"/><text fill="#555960" font-size="13" text-anchor="'+(side===1?'start':'end')+'" x="'+(x2+side*8)+'" y="'+(y2+4)+'">'+labels[i]+'</text></g>'
  }).join('');
 }
 function mount(container,options){
  const canvas=container.querySelector('.point-canvas'),shadow=container.querySelector('.contact-shadow'), callouts=container.querySelector('.annotations');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const engine=renderer(canvas);
  let id,pts,target=options.id,mode=options.mode??1,activeMode=mode,angle,tilt,zoom=1,dx=0,dy=0,dpr=1;
  let anim,auto=!!options.autoplay&&!reduced.matches,visible=true,labels=options.labels;
  // Keep the play button's intent independent of gestures, dialogs and tab visibility.
  const holds=new Set();
  let wake=0,resumeAt=0;
  const dark=options.dark;
  function render(){
   if(!pts)return;
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   dpr=Math.min(2.5,Math.max(engine.accelerated?1.8:1,devicePixelRatio));
   const W=Math.round(w*dpr),H=Math.round(h*dpr);
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
   const f=frame(id,W,H,dpr,angle,tilt,mode,dark,zoom,dx,dy);
   engine.draw(f);
   if(shadow){
    shadow.style.left=f.base[0]+'px';shadow.style.top=f.base[1]+'px';
    shadow.style.width=(f.scale/dpr*(dark?.74:.46))+'px';
    shadow.style.opacity=clamp(1-Math.abs(tilt)*1.4).toString();
   }
   if(callouts)callouts.innerHTML=container.classList.contains('expanded')||zoom!==1?'':annotations(id,pts,f,w,h,dpr,labels);
  }
  function reset(){
   if(!options.autoplay){auto=false;options.onSpin?.(false)}
   schedule();
   angle=home[id][0]; tilt=.045; zoom=1;dx=dy=0;render();
  }
  function choose(next){
   target=next;
   return load(next).then(points=>{
    if(next!==target)return;
    pts=points;id=next;engine.upload(points);
    reset();container.dataset.loaded=id;
    options.change?.(id);
   }).catch(e=>{console.error(e);options.error?.()});
  }
  function switchMode(next,instant=false){
   activeMode=next;
   cancelAnimationFrame(anim);
   if(instant){mode=next;return}
   if(options.autoplay)settle();
   if(reduced.matches || !engine.accelerated){mode=next;render();return}
   // Transition via the semantic colors so branch isolation never reassigns a label.
   const start=performance.now(),old=mode;
   const tick=now=>{
    const t=clamp((now-start)/(playing()?1140:570));
    mode=t===1?next:old+(next-old)*t*t*(3-2*t);
    render();if(t<1)anim=requestAnimationFrame(tick)
   };
   anim=requestAnimationFrame(tick);
  }
  let x0=0,y0=0,drag=null,raf,last;
  function playing(){
   return auto&&visible&&!document.hidden&&!holds.size&&performance.now()>=resumeAt
  }
  function schedule(){
   cancelAnimationFrame(raf);clearTimeout(wake);
   if(!auto||!visible||document.hidden||holds.size||!pts)return;
   const wait=resumeAt-performance.now();
   if(wait>0){wake=setTimeout(schedule,wait+1);return}
   last=performance.now();raf=requestAnimationFrame(loop)
  }
  function hold(reason){
   if(!options.autoplay){spin(false);return}
   holds.add(reason);schedule()
  }
  function settle(delay=650){
   if(!auto)return;
   resumeAt=Math.max(resumeAt,performance.now()+delay);
   schedule()
  }
  function release(reason,delay){
   if(holds.delete(reason))settle(delay)
  }
  function loop(now){
   if(!playing())return;
   if(now-last>28){
    const dt=Math.min(85,now-last);last=now;
    angle+=(callouts ? .000123 : .00030)*dt;
    const progress=options.advance?.(dt);
    if(Number.isFinite(progress))mode=progress;
    render()
   }
   raf=requestAnimationFrame(loop)
  }
  function spin(on){
   auto=on;resumeAt=0;options.onSpin?.(auto);schedule();
   if(!on)render()
  }
  const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule()});
  io.observe(canvas);
  document.addEventListener('visibilitychange',schedule);
  function zoomBy(factor){
   zoom=clamp(zoom*factor,1,3.5);if(zoom===1){dx=0;dy=0}
   render()
  }
  canvas.addEventListener('pointerdown',e=>{
   if(!id||drag!==null)return;
   hold('canvas');drag=e.pointerId;x0=e.clientX;y0=e.clientY;canvas.setPointerCapture(drag);
   container.classList.add('moving')
  });
  canvas.addEventListener('pointermove',e=>{
   if(drag!==e.pointerId)return;
   if(zoom>1&&!e.shiftKey){
    dx=clamp(dx+e.clientX-x0,-(zoom-1)*canvas.clientWidth*.5,(zoom-1)*canvas.clientWidth*.5);
    dy=clamp(dy+e.clientY-y0,-(zoom-1)*canvas.clientHeight*.5,(zoom-1)*canvas.clientHeight*.5)
   }else{
    angle+=(e.clientX-x0)*.009;
    tilt=clamp(tilt+(e.clientY-y0)*.004,-.68,.75)
   }
   x0=e.clientX;y0=e.clientY; render();
  });
  for(const event of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(event,e=>{
   if(drag===e.pointerId){drag=null;container.classList.remove('moving');release('canvas',420);render()}
  });
  canvas.addEventListener('keydown',e=>{
   if(!id)return;
   if(e.key==='Home'){e.preventDefault();reset();return}
   if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
   e.preventDefault();if(options.autoplay)settle(420);else spin(false);
   if(e.key==='ArrowLeft')angle-=.15;
   if(e.key==='ArrowRight')angle+=.15;
   if(e.key==='ArrowDown')tilt=Math.min(tilt+.09,.75);
   if(e.key==='ArrowUp')tilt=Math.max(tilt-.09,-.68);
   render()
  });
  canvas.addEventListener('dblclick',reset);
  canvas.addEventListener('redraw',render);
  canvas.addEventListener('wheel',e=>{
   if(!container.classList.contains('expanded') || e.ctrlKey)return;
   e.preventDefault();zoomBy(e.deltaY>0?.88:1.14)
  },{passive:false});
  new ResizeObserver(render).observe(canvas);
  choose(target);
  // Keep the committed radio option separate from the live position of the lens.
  function turnBy(radians,preview){
   if(!pts||!Number.isFinite(radians))return;
   if(Number.isFinite(preview)){
    cancelAnimationFrame(anim);
    mode=clamp(preview,0,2)
   }
   angle+=radians;render()
  }
  return {choose,reset,switchMode,spin,hold,release,zoomBy,render,turnBy,models,get playing(){return playing()},get id(){return target},get auto(){return auto},get mode(){return activeMode},setLabels(l){labels=l;render()}};
 }
 window.Trees={models,load,home,frame,mount,paint2d,renderer};
})();
