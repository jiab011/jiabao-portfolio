(() => {
 'use strict';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=(n,max)=>Math.max(0,Math.min(n,max));
 // Rounded lens with an optical gradient across the rim. Blur-only fallback on other engines.
 const maps=new Map();
 function lensMap(w,h){
  if(!('SVGFEImageElement' in window)||!CSS.supports('backdrop-filter','url("#refraction")')||w<1||h<1)return '';
  const width=Math.round(w),height=Math.round(h),id='rim-'+width+'x'+height;
  if(maps.has(id))return maps.get(id);
  if(maps.size>=42)return '';
  const c=document.createElement('canvas'); c.width=width;c.height=height;
  const ctx=c.getContext('2d'),buf=ctx.createImageData(width,height),r=height*.5;
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4){
   const a=x+.5-Math.max(r,Math.min(width-r,x+.5)),b=y+.5-r;
   const l=Math.hypot(a,b),edge=clamp((r-l)/Math.min(10,r),1);
   const gain=Math.sin((1-edge)*Math.PI/2)*104/Math.max(.5,l);
   buf.data[k]=128-a*gain;buf.data[k+1]=128-b*gain;buf.data[k+3]=255;
  }
  ctx.putImageData(buf,0,0);
  document.body.insertAdjacentHTML('beforeend',`<svg aria-hidden="true" style="position:fixed;width:0;height:0;overflow:hidden"><defs>
   <filter id="${id}" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
    <feImage href="${c.toDataURL()}" result="texture" width="100%" height="100%" preserveAspectRatio="none"/>
    <feDisplacementMap in="SourceGraphic" in2="texture" scale="13" xChannelSelector="R" yChannelSelector="G"/>
   </filter></defs></svg>`);
  const url='url("#'+id+'")';maps.set(id,url);return url;
 }
 // Follow the selected tab. Use geometry so bilingual labels and mobile widths both fit.
 window.liquidTabs=group=>{
  if(!group||group.classList.contains('liquid-tabs'))return;
  group.classList.add('liquid-tabs');
  const lens=document.createElement('span');lens.className='moving-lens';lens.ariaHidden='true';group.prepend(lens);
  let prev=null;
  function layout(){
   const active=group.querySelector('button[aria-pressed="true"]');
   if(!active||!active.offsetWidth)return;
   const x=active.offsetLeft,w=active.offsetWidth,h=active.offsetHeight;
   lens.style.top=active.offsetTop+'px';lens.style.width=w+'px';lens.style.height=h+'px';
   lens.style.transform='translateX('+x+'px)';
   const map=lensMap(w,h);if(map)lens.style.setProperty('--refraction',map);
   if(prev&&prev.x!==x&&!reduced.matches){
    const d=x-prev.x,scale=Math.min(1.29,1+Math.abs(d)/w*.16);
    const frame=(f,s)=>({transform:'translateX('+(prev.x+d*f)+'px) scale('+s+','+(2-s)+')'});
    lens.animate([frame(0,1),{...frame(.37,scale),offset:.38},{...frame(1.035,.967),offset:.81},frame(1,1)],{duration:group.classList.contains('segment')?970:515,easing:'cubic-bezier(.32,.04,.23,1)'})
   }
   prev={x}
  }
  const observer=new MutationObserver(layout);
  observer.observe(group,{attributes:true,attributeFilter:['aria-pressed'],subtree:true});
  const ro=new ResizeObserver(layout);ro.observe(group);group.querySelectorAll('button').forEach(b=>ro.observe(b));layout();
  let firstX=0,firstY=0;
  group.addEventListener('touchstart',e=>{firstX=e.touches[0].clientX;firstY=e.touches[0].clientY},{passive:true});
  group.addEventListener('touchend',e=>{
   const dx=e.changedTouches[0].clientX-firstX;
   if(Math.abs(dx)<26||Math.abs(dx)<Math.abs(e.changedTouches[0].clientY-firstY))return;
   const btns=[...group.querySelectorAll('button')],i=btns.findIndex(b=>b.ariaPressed==='true');
   btns[clamp(i+Math.sign(dx),btns.length-1)]?.click()
  },{passive:true})
 };
 // One dom node per photo. Wrap out of view, never duplicate a link or restart at a seam.
 window.momentStream=(rail,icon,labels)=>{
  const frame=rail.parentElement,pad=document.querySelector('[data-rail="'+rail.id+'"]');
  const slider=pad.querySelector('input'),dots=[...pad.querySelectorAll('.rail-dots i')],play=pad.querySelector('[data-stream]');
  const cards=Array.from(rail.children),length=cards.length,mod=x=>((x%length)+length)%length;
  let running=!reduced.matches,inView=false,overlaid=false,focused=false,held=false;
  let phase=0,pitch=0,margin=2,lastIndex,lastNumber=-1,raf=0,time=0,idleUntil=0,wake=0;
  let drag=null,block=false,tween=null;
  slider.max=String(length-1);
  function draw(){
   if(!pitch)return;
   const first=Math.floor(phase);
   if(first!==lastIndex){
    lastIndex=first;
    for(let i=0;i<length;i++){
     const place=mod(i-first+margin)-margin;
     cards[i].style.transform='translate3d('+(place*pitch)+'px,0,0)'
    }
   }
   // Sub-pixel travel at constant speed, independent of refresh rate.
   rail.style.transform='translate3d('+((first-phase)*pitch)+'px,0,0)';
   const n=mod(Math.round(phase));
   if(n!==lastNumber){
    lastNumber=n;
    const caption=(n+1)+' / '+length;
    slider.setAttribute('aria-valuetext',caption);
    dots.forEach((el,i)=>el.classList.toggle('current',i===n));
    slider.value=String(n);
    cards.forEach((card,i)=>card.classList.toggle('featured-shot',i===n))
   }
  }
  function schedule(){
   cancelAnimationFrame(raf);clearTimeout(wake);time=0;
   if(!inView||document.hidden||overlaid||!pitch||drag||held)return;
   if(!tween){
    if(!running||focused)return;
    const wait=idleUntil-performance.now();
    if(wait>0){wake=setTimeout(schedule,wait+1);return}
   }
   raf=requestAnimationFrame(tick)
  }
  function tick(t){
   const dt=time?Math.max(0,Math.min(t-time,65)):0;time=t;
   if(tween){
    const progress=clamp((t-tween.start)/495,1);
    phase=tween.from+(tween.to-tween.from)*(1-(1-progress)**4);
    if(progress===1){tween=null;draw();schedule();return}
   }else{
    phase-=dt*Math.min(32,pitch*.085)/(1000*pitch);
    if(phase< -length)phase+=length
   }
   draw();raf=requestAnimationFrame(tick)
  }
  function measure(){
   const width=cards[0].getBoundingClientRect().width;
   pitch=width?width+parseFloat(getComputedStyle(rail).columnGap):0;
   if(pitch)margin=Math.min(5,Math.ceil(rail.offsetLeft/pitch)+1);
   lastIndex=undefined;draw();schedule()
  }
  function setPlay(on){
   running=on;
   play.title=labels[+on];play.setAttribute('aria-label',play.title);
   play.setAttribute('aria-pressed',String(on));play.innerHTML=icon(on?'pause':'play');
   if(!on&&pitch&&phase!==Math.round(phase)){go(Math.round(phase));return}
   idleUntil=0;schedule()
  }
  function go(index,animate=true){
   idleUntil=performance.now()+750;
   if(animate&&!reduced.matches)tween={from:phase,to:index,start:performance.now()};
   else{tween=null;phase=index;draw()}
   schedule()
  }
  function absolute(n,animate){
   const base=Math.round(phase),dist=mod(n-base);
   go(base+(dist>length/2?dist-length:dist),animate)
  }
  pad.addEventListener('click',e=>{
   const button=e.target.closest('button');if(!button)return;
   if(button===play)setPlay(!running);
   else if(button.hasAttribute('data-shift'))go(Math.round(tween?.to??phase)+Number(button.dataset.shift))
  });
  slider.addEventListener('pointerdown',()=>{held=true;tween=null;schedule()});
  function release(){if(held){held=false;idleUntil=performance.now()+420;schedule()}}
  addEventListener('pointerup',release);addEventListener('pointercancel',release);
  slider.addEventListener('input',()=>absolute(+slider.value,false));
  frame.addEventListener('dragstart',e=>e.preventDefault());
  frame.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||drag||!pitch)return;
   focused=false;block=false;drag={id:e.pointerId,x:e.clientX,from:phase};tween=null;schedule()
  });
  frame.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=e.clientX-drag.x;
   if(!block&&Math.abs(dx)<6)return;
   if(!block){frame.setPointerCapture(e.pointerId);frame.classList.add('drag-strip');block=true}
   phase=drag.from-dx/pitch;draw()
  });
  function finish(e){
   if(!drag||drag.id!==e.pointerId)return;
   const start=drag.from;drag=null;
   if(!block){schedule();return}
   frame.classList.remove('drag-strip');
   const delta=phase-start;
   const target=Math.abs(delta)>.13&&Math.abs(delta)<.75?Math.round(start)+Math.sign(delta):Math.round(phase);
   go(target);setTimeout(()=>block=false,0)
  }
  addEventListener('pointerup',finish);addEventListener('pointercancel',finish);
  frame.addEventListener('click',e=>{if(block){e.preventDefault();e.stopPropagation()}},true);
  rail.addEventListener('click',e=>{
   if(!e.target.closest('[data-like],[data-photo]'))return;
   focused=false;idleUntil=performance.now()+420;schedule()
  });
  frame.addEventListener('wheel',e=>{
   if(!pitch||e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
   e.preventDefault();go(phase+e.deltaX*(e.deltaMode===1?16:1)/pitch,false)
  },{passive:false});
  // A dialog can restore focus *after* its open attribute was removed. Only an
  // actual navigation key should park the strip on a keyboard-selected card.
  let navigating=false;
  document.addEventListener('keydown',e=>{
   navigating=!overlaid&&(e.key==='Tab'||(rail.contains(e.target)&&['Home','End','ArrowLeft','ArrowRight'].includes(e.key)))
  },true);
  document.addEventListener('pointerdown',()=>{navigating=false},true);
  rail.addEventListener('focusin',e=>{
   if(!navigating||overlaid||drag||!e.target.matches(':focus-visible'))return;
   navigating=false;
   const i=cards.indexOf(e.target.closest('.moment'));if(i<0)return;
   focused=true;absolute(i,false)
  });
  rail.addEventListener('focusout',e=>{if(!rail.contains(e.relatedTarget)){focused=false;schedule()}});
  rail.addEventListener('keydown',e=>{
   if(!['Home','End','ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();
   const n=e.key==='Home'?0:e.key==='End'?length-1:mod(cards.indexOf(e.target.closest('.moment'))+(e.key==='ArrowLeft'?-1:1));
   cards[n].querySelector(e.target.matches('[data-like]')?'[data-like]':'[data-photo]').focus({preventScroll:true})
  });
  new ResizeObserver(measure).observe(rail);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;schedule()}).observe(frame);
  const modal=new MutationObserver(()=>{
   const open=!!document.querySelector('dialog[open]');
   if(overlaid&&!open){
    // Escape and the close button restore focus to the thumbnail, not a new keyboard selection.
    focused=false;idleUntil=performance.now()+320
   }
   overlaid=open;schedule()
  });
  for(const d of document.querySelectorAll('dialog'))modal.observe(d,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',()=>setPlay(!reduced.matches));
  measure();setPlay(running)
 };
 // Role and highlight contract from Liquid Glass UI's GlassLens. Keep labels as real buttons.
 function pointCloudTabs(root,tree,restore){
  const options=[...root.querySelectorAll('[data-mode]')];
  root.setAttribute('role','radiogroup');root.setAttribute('data-glass-host','');root.ariaOrientation='horizontal';
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');canvas.className='optical-layer';root.prepend(canvas);
  const highlight=document.createElement('span');
  highlight.dataset.glassHighlight='';highlight.setAttribute('aria-hidden','true');
  for(const b of options){
   const label=document.createElement('span');
   label.className='mode-name';label.textContent=b.textContent;
   b.replaceChildren(label);b.setAttribute('role','radio')
  }
  let lens=null,drag=null,ignoreClick=false;
  // Convert a local lens centre to the continuous raw / segmented / wood coordinate.
  function position(x,stops){
   const i=x<stops[1]?0:1;
   return i+clamp((x-stops[i])/Math.max(1,stops[i+1]-stops[i]),1)
  }
  function select(n){
   options.forEach((b,i)=>{
    b.setAttribute('aria-checked',String(n===i));b.tabIndex=i===n?0:-1
   });
   if(highlight.parentElement!==options[n]){options[n].prepend(highlight);lens?.sync(true)}
  }
  select(tree.mode);
  try{
   lens=window.mountSegmentLens(root,canvas,(delta,width,x,dragging)=>{
    if(tree.playing)return;
    // Sample the spring's actual position, including the brief lag behind a fast finger.
    const preview=dragging&&drag&&ignoreClick?position(x,drag.stops):undefined;
    tree.turnBy(.73*delta/Math.max(1,width),preview)
   })
  }catch(error){console.warn('Glass renderer unavailable.',error)}
  root.addEventListener('keydown',e=>{
   const i=options.indexOf(e.target);
   if(i<0)return;
   const keys={Home:0,End:options.length-1,ArrowLeft:(i+options.length-1)%options.length,ArrowRight:(i+1)%options.length};
   if(!(e.key in keys))return;
   e.preventDefault();const next=options[keys[e.key]];next.focus({preventScroll:true});next.click()
  });
  root.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||drag||!e.target.closest('button'))return;
   tree.hold('tabs');
   const left=root.getBoundingClientRect().left;
   const stops=options.map(el=>{const r=el.getBoundingClientRect();return r.left+r.width/2-left});
   drag={id:e.pointerId,start:e.clientX,left,stops,prev:position(e.clientX-left,stops),simple:!lens||reduced.matches};
   ignoreClick=false
  },{capture:true});
  addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!ignoreClick){
    if(Math.abs(e.clientX-drag.start)<4)return;
    ignoreClick=true;guide(null)
   }
   if(drag.simple){
    const value=position(e.clientX-drag.left,drag.stops);
    guide(value);tree.turnBy(.73*(value-drag.prev),value);
    drag.prev=value
   }
  });
  function finish(e){
   if(!drag||drag.id!==e.pointerId)return;
   const {simple,prev}=drag;drag=null;
   const cancel=e.type==='pointercancel';
   if(ignoreClick){
    // The optical lens clicks the nearest button on release. If that button is
    // unchanged, or the OS cancels the gesture, it must still restore a whole mode.
    if(simple&&!cancel)options[Math.round(prev)].click();
    else restore()
   }
   tree.release('tabs');
   if(cancel)ignoreClick=false
  }
  addEventListener('pointerup',finish);
  addEventListener('pointercancel',finish);
  // On touch devices implicit capture may otherwise send a second click to the starting option.
  root.addEventListener('click',e=>{
   if(ignoreClick&&e.isTrusted&&e.detail){e.preventDefault();e.stopPropagation();ignoreClick=false}
  },true);
  function guide(value){
   if(lens&&(!reduced.matches||value===null))lens.guide(value);
   if(lens&&!reduced.matches&&value!==null)return;
   // Without accelerated optics, slide a translucent highlight over the same real buttons.
   if(value===null){highlight.style.removeProperty('transform');delete root.dataset.gliding;return}
   const first=options[0],step=options[1].offsetLeft-first.offsetLeft;
   root.dataset.gliding='';
   highlight.style.transform='translateX('+(first.offsetLeft+step*value-highlight.parentElement.offsetLeft)+'px)'
  }
  return {select,guide}
 }
 window.cloudPlayback=({view,tree,mode,button,labels,icon})=>{
  let elapsed=0,progress=null;
  const tabs=pointCloudTabs(view.querySelector('.segment'),tree,()=>mode(tree.mode));
  const overlays=new MutationObserver(()=>{
   // The expanded 3D viewer contains the tree and must remain interactive.
   if(document.querySelector('dialog[open]')&&!view.closest('dialog[open]'))tree.hold('dialog');
   else tree.release('dialog',320)
  });
  for(const dialog of document.querySelectorAll('dialog'))overlays.observe(dialog,{attributes:true,attributeFilter:['open']});
  function select(n){
   elapsed=0;progress=null;
   tabs.select(n);tabs.guide(null)
  }
  function spin(on){
   button.innerHTML=icon(on?'pause':'play');
   button.title=labels[+on];button.setAttribute('aria-label',button.title);button.ariaPressed=String(on)
  }
  // The renderer supplies elapsed *visible* time. Pause holds both the lens and the tree.
  function advance(dt){
   elapsed+=dt;
   const from=tree.mode,to=(from+1)%3;
   const hold=[1650,2900,2150][from],travel=[3350,3050,1720][from];
   if(elapsed>=hold+travel){mode(to,true);return to}
   if(elapsed<=hold||reduced.matches)return;
   const t=(elapsed-hold)/travel;
   progress=from+(to-from)*t*t*(3-2*t);
   tabs.guide(progress);
   return progress
  }
  reduced.addEventListener('change',()=>{
   if(reduced.matches){
    tree.spin(false);
    if(progress!==null)mode(Math.round(progress))
   }
  });
  spin(tree.auto);
  return {spin,advance,select}
 };
})();



/* Liquid Glass UI · https://github.com/bilalgursen/liquid-glass
MIT License

Copyright (c) 2026 Bilal Abdullah Gürşen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(() => {
"use strict";
const {drawDom,drawAround}=(()=>{
// dom-snapshot — paints a DOM subtree into a Canvas2D context at its on-screen position.
//
// A WebGL lens cannot read the page's pixels, so glass that bends the page needs the
// page as a texture. This paints a good-enough picture of it: backgrounds (colours,
// gradients and images, with their size, position and repeat), rounded borders, text,
// inline SVG icons, canvases, images and video (with object-fit), backdrop blur and a mask
// that is one gradient (a fade, a progressive blur's bands).
// Siblings are painted in CSS order: negative z-index, content, positioned, positive z-index.
// It is not a browser renderer: no shadows, conic gradients, other masks, rotation or
// ::before/::after. An image from another origin is requested again with CORS; if its
// server does not allow that it is left out, because a canvas such an image has touched
// can never become a WebGL texture. Used by `material="clear"` glass, by GlassBadge and,
// through `drawAround`, for what every rim mirrors of the page around it.
//
// COPY THIS FILE VERBATIM. MIT — https://github.com/bilalgursen/liquid-glass



/** A box's corners: one length when the four are alike, else each corner's two radii, clockwise from the top left. */


const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft']

/**
 * The corners of a box as the page rounds them. Four corners alike, in px, are one length, as
 * they always were; a box rounded on one side only (a dome, a bowl) or by a share of its size has
 * each corner's own two radii, which the canvas fits to the box as CSS does.
 */
function radiusOf(style                     , w        , h        )         {
  // Four corners alike, each a circle's: the shorthand says so in one read (it is one length then).
  // Anything else, and a browser that gives no shorthand, is read corner by corner as before.
  const all = style.borderRadius
  if (all && !all.includes('%') && !all.includes(' ') && !all.includes('/')) return Math.min(parseFloat(all) || 0, w / 2, h / 2)
  const first = style.borderTopLeftRadius
  if (!first.includes('%') && !first.includes(' ') && first === style.borderTopRightRadius && first === style.borderBottomRightRadius && first === style.borderBottomLeftRadius)
    return Math.min(parseFloat(first) || 0, w / 2, h / 2)
  return CORNERS.map((corner) => {
    const [rx = '0', ry = rx] = style[`border${corner}Radius`].split(' ')
    return { x: Math.max(0, lengthOf(rx, w)), y: Math.max(0, lengthOf(ry, h)) }
  })
}

const isRounded = (radius        ) => (typeof radius === 'number' ? radius > 0 : radius.some((corner) => corner.x > 0 && corner.y > 0))
/** The corners of a box `by` px inside this one. */
const insetRadius = (radius        , by        )         =>
  typeof radius === 'number' ? Math.max(0, radius - by) : radius.map((corner) => ({ x: Math.max(0, corner.x - by), y: Math.max(0, corner.y - by) }))

const isVisibleColor = (color        ) =>
  !!color && color !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(color) && !/\/\s*0\)$/.test(color)

/** Splits on a separator that is not inside parentheses: "a(1, 2), b" → ["a(1, 2)", "b"]. */
function splitTop(text        , separator        ) {
  const parts           = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '(') depth++
    else if (ch === ')') depth--
    else if (ch === separator && depth === 0) {
      parts.push(text.slice(start, i))
      start = i + 1
    }
  }
  parts.push(text.slice(start))
  return parts.map((part) => part.trim()).filter(Boolean)
}

/** "40%" or "12px" of a span. */
const lengthOf = (token        , span        ) => (token.endsWith('%') ? (span * parseFloat(token)) / 100 : parseFloat(token) || 0)

/** One axis of a CSS position ("25%", "12px", "right", "calc(100% - 8px)") inside `free` px of room. */
function along(token                    , free        ) {
  if (!token) return free / 2
  const calc = /^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(token)
  if (calc) return (free * Number(calc[1])) / 100 + (calc[2] === '-' ? -1 : 1) * Number(calc[3])
  if (/^-?[\d.]/.test(token)) return lengthOf(token, free)
  return token === 'left' || token === 'top' ? 0 : token === 'right' || token === 'bottom' ? free : free / 2
}

/** `background-position`, `object-position` and a gradient's `at …` as an offset into the free room. */
function placeOf(position        , freeX        , freeY        )                   {
  let [a, b, c, d] = splitTop(position, ' ')
  // "right 10px bottom 20px": offsets measured from the named edges.
  if (d) return [a === 'right' ? freeX - along(b, freeX) : along(b, freeX), c === 'bottom' ? freeY - along(d, freeY) : along(d, freeY)]
  if (a === 'top' || a === 'bottom' || b === 'left' || b === 'right') [a, b] = [b, a]
  return [along(a, freeX), along(b, freeY)]
}

// ── Sources: loading, and keeping the canvas readable ────────────────────────

const verdicts = new WeakMap                                        ()

/**
 * Is this source safe to draw? One image without CORS (or an SVG, in some browsers)
 * taints the whole canvas and WebGL can then no longer read it, so each source is
 * tried once on a 1×1 canvas first. `key` is whatever makes it a different picture.
 */
function isClean(source          , key = '') {
  const known = verdicts.get(source)
  if (known && known.key === key) return known.ok
  let ok = false
  try {
    const probe = document.createElement('canvas')
    probe.width = probe.height = 1
    const ctx = probe.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(source, 0, 0, 1, 1)
      ctx.getImageData(0, 0, 1, 1)
      ok = true
    }
  } catch {
    // SecurityError: another origin without CORS. InvalidStateError: a broken image.
  }
  verdicts.set(source, { key, ok })
  return ok
}

const waiting = new WeakMap                                   ()

/** True once the image can be drawn. Until then `onStale` is called when it arrives. */
function isLoaded(image                  , onStale             ) {
  if (image.complete) return image.naturalWidth > 0
  if (!onStale) return false
  let callbacks = waiting.get(image)
  if (!callbacks) {
    const pending = (callbacks = new Set())
    waiting.set(image, pending)
    image.addEventListener(
      'load',
      () => {
        waiting.delete(image)
        pending.forEach((notify) => notify())
      },
      { once: true },
    )
  }
  callbacks.add(onStale)
  return false
}

const isSameOrigin = (src        ) => {
  try {
    const url = new URL(src, location.href)
    return url.protocol === 'data:' || url.protocol === 'blob:' || url.origin === location.origin
  } catch {
    return false
  }
}

const copies = new Map                          ()

/** Our own copy of an image by URL: a CSS background, or an <img> the page loaded without CORS. */
function imageCopy(src        ) {
  let image = copies.get(src)
  if (!image) {
    if (copies.size > 200) copies.clear()
    image = new Image()
    if (!isSameOrigin(src)) image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.src = src
    copies.set(src, image)
  }
  return image
}

/** Draws an image or a video frame into its box the way `object-fit` and `object-position` place it. */
function drawFitted(ctx                          , source          , sw        , sh        , box     , radius        , style                     ) {
  const fit = style.objectFit
  let w = box.w
  let h = box.h
  if (fit !== 'fill') {
    const contain = Math.min(box.w / sw, box.h / sh)
    const k = fit === 'cover' ? Math.max(box.w / sw, box.h / sh) : fit === 'none' ? 1 : fit === 'scale-down' ? Math.min(1, contain) : contain
    w = sw * k
    h = sh * k
  }
  const [ox, oy] = placeOf(style.objectPosition, box.w - w, box.h - h)
  const clips = isRounded(radius) || w > box.w + 0.5 || h > box.h + 0.5
  if (clips) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(box.x, box.y, box.w, box.h, radius)
    ctx.clip()
  }
  ctx.drawImage(source, box.x + ox, box.y + oy, w, h)
  if (clips) ctx.restore()
}

const svgCache = new WeakMap                                                   ()
/** Set when this browser treats an SVG image as unreadable: icons are then left out. */
let svgTaints = false

/**
 * Draws an inline SVG as an image. Colours that come from classes are inlined first.
 * Built once per element and rebuilt when the colour, the cache key or the size
 * changes, so an animated SVG keeps its first frame instead of rebuilding every call.
 */
function drawSvg(ctx                          , svg               , color        , box     , onStale                          , cacheKey        ) {
  if (svgTaints) return
  const key = `${color}|${cacheKey}|${Math.round(box.w)}x${Math.round(box.h)}`
  let entry = svgCache.get(svg)
  if (!entry || entry.key !== key) {
    const clone = svg.cloneNode(true)
    const originals = [svg, ...svg.querySelectorAll('*')]
    const clones = [clone, ...clone.querySelectorAll('*')]
    originals.forEach((original, i) => {
      const style = getComputedStyle(original)
      const target = clones[i]
      target.removeAttribute('class')
      target.style.fill = style.fill
      target.style.stroke = style.stroke
      target.style.animation = 'none'
    })
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(box.w))
    clone.setAttribute('height', String(box.h))
    clone.style.color = color
    const image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`
    entry = { key, image }
    svgCache.set(svg, entry)
  }
  if (!isLoaded(entry.image, onStale)) return
  if (isClean(entry.image)) ctx.drawImage(entry.image, box.x, box.y, box.w, box.h)
  else svgTaints = true
}

// ── Backgrounds: gradients and images ────────────────────────────────────────







function parseStops(args          , currentColor        )                {
  const stops         = []
  for (const arg of args) {
    const tokens = splitTop(arg, ' ')
    const positions           = []
    while (tokens.length && /^-?[\d.]+(%|px)$/.test(tokens[tokens.length - 1])) positions.unshift(tokens.pop()          )
    if (!tokens.length) continue // a colour hint (a position alone) is skipped
    const color = tokens.join(' ').replace(/currentcolor/gi, currentColor)
    if (!positions.length) stops.push({ color, at: null, px: false })
    for (const position of positions) stops.push({ color, at: parseFloat(position), px: position.endsWith('px') })
  }
  return stops.length > 1 ? stops : null
}

/** One layer of a computed `background-image`; null for what is not supported (conic gradients, image-set…). */
function parseImage(text        , currentColor        )                         {
  const url = /^url\((['"]?)(.*)\1\)$/.exec(text)
  if (url) return { kind: 'url', src: url[2] }
  const gradient = /^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(text)
  if (!gradient) return null
  const repeating = !!gradient[1]
  const args = splitTop(gradient[3], ',')
  // The first argument is the direction or the shape, unless it is already a colour.
  // "in oklab" (the interpolation space) is dropped: canvas always blends in sRGB.
  const first = args[0] ?? ''
  const head = first.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i, '').trim()
  const spaceOnly = head === '' && first !== ''
  if (gradient[2] === 'linear') {
    let angle = Math.PI
    let corner = ''
    let isDirection = spaceOnly
    if (/^to\s/.test(head)) {
      const v = /top/.test(head) ? 't' : /bottom/.test(head) ? 'b' : ''
      const hz = /left/.test(head) ? 'l' : /right/.test(head) ? 'r' : ''
      if (v && hz) corner = v + hz
      else angle = ({ t: 0, r: Math.PI / 2, b: Math.PI, l: Math.PI * 1.5 }                          )[v || hz] ?? Math.PI
      isDirection = true
    } else if (/^-?[\d.]+(deg|grad|rad|turn)$/.test(head)) {
      const n = parseFloat(head)
      angle = head.endsWith('turn') ? n * Math.PI * 2 : head.endsWith('grad') ? (n * Math.PI) / 200 : head.endsWith('rad') ? n : (n * Math.PI) / 180
      isDirection = true
    }
    const stops = parseStops(isDirection ? args.slice(1) : args, currentColor)
    return stops && { kind: 'linear', repeating, stops, angle, corner }
  }
  const isShape = spaceOnly || /^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(head)
  const [shape = '', at = 'center'] = isShape ? head.split(/\s*\bat\s+/) : []
  const size = shape.match(/-?[\d.]+(px|%)/g) ?? []
  const stops = parseStops(isShape ? args.slice(1) : args, currentColor)
  return (
    stops && {
      kind: 'radial',
      repeating,
      stops,
      circle: /circle/.test(shape) || size.length === 1,
      extent: /(closest|farthest)-(side|corner)/.exec(shape)?.[0] ?? 'farthest-corner',
      size,
      at,
    }
  )
}

const parsed = new Map                                    ()

function imagesOf(style                     ) {
  const value = style.backgroundImage
  const key = /currentcolor/i.test(value) ? `${value}|${style.color}` : value
  let images = parsed.get(key)
  if (!images) {
    if (parsed.size > 300) parsed.clear()
    images = splitTop(value, ',').map((image) => parseImage(image, style.color))
    parsed.set(key, images)
  }
  return images
}

/** A stop's colour at zero alpha. CSS fades in premultiplied colour, canvas does not, so "transparent" has to keep the hue next to it. */
function clearOf(color        ) {
  const legacy = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(color)
  if (legacy) return `rgba(${legacy[1]}, ${legacy[2]}, ${legacy[3]}, 0)`
  const modern = /^([a-z-]+\([^/)]+?)\s*(\/[^)]*)?\)$/.exec(color)
  return modern ? `${modern[1]} / 0)` : color
}

/**
 * Resolves stop positions along a gradient line `length` px long. Returns the part of
 * the line the stops span (`from`..`to`, as fractions of it) and each stop inside that
 * part (0..1). `reach`: how far along the line the box extends (repeats cover it).
 */
function rampOf(stops        , length        , repeating         , reach = 1) {
  const at = stops.map((stop) => (stop.at === null ? null : stop.px ? stop.at / Math.max(length, 1e-6) : stop.at / 100))
  if (at[0] === null) at[0] = 0
  if (at[at.length - 1] === null) at[at.length - 1] = 1
  for (let i = 1; i < at.length; i++) {
    if (at[i] === null) {
      // Stops without a position are spread evenly between their neighbours.
      let j = i
      while (at[j] === null) j++
      const a = at[i - 1]
      const b = Math.max(at[j]          , a)
      for (let k = i; k < j; k++) at[k] = a + ((b - a) * (k - i + 1)) / (j - i + 1)
    }
    at[i] = Math.max(at[i]          , at[i - 1]          )
  }
  let list                     = []
  stops.forEach((stop, i) => {
    const p = at[i]
    const before = stops[i - 1]
    const after = stops[i + 1]
    // A transparent stop becomes its neighbours' colours at zero alpha (see clearOf).
    const fades = !isVisibleColor(stop.color)
    const fromBefore = fades && !!before && isVisibleColor(before.color)
    const toAfter = fades && !!after && isVisibleColor(after.color)
    if (fromBefore) list.push([p, clearOf(before.color)])
    if (toAfter) list.push([p, clearOf(after.color)])
    if (!fromBefore && !toAfter) list.push([p, stop.color])
  })
  let from = list[0][0]
  let to = list[list.length - 1][0]
  const period = to - from
  if (repeating && period > 1e-4) {
    const first = Math.floor(-from / period)
    const count = Math.ceil((reach - from) / period) - first
    if (count > 200) return null
    const one = list
    list = []
    for (let k = first; k < first + count; k++) for (const [p, color] of one) list.push([p + k * period, color])
    from += first * period
    to = from + count * period
  }
  // Stops that all share one position are a hard edge: keep the line a hair long, or canvas paints nothing.
  const span = Math.max(to - from, 0.02 / Math.max(length, 1e-6))
  return { from, to: from + span, stops: list.map(([p, color])                   => [Math.min(1, Math.max(0, (p - from) / span)), color]) }
}

/** Fills (0, 0, w, h) with a CSS gradient. */
function fillGradient(ctx                          , gradient          , w        , h        ) {
  if (gradient.kind === 'linear') {
    let angle = gradient.angle
    if (gradient.corner) {
      // "to top right": the line that puts the two neighbouring corners on the 50 % mark.
      const base = Math.atan2(h, w)
      angle = ({ tr: base, br: Math.PI - base, bl: Math.PI + base, tl: -base }                          )[gradient.corner] ?? base
    }
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    const length = Math.abs(w * sin) + Math.abs(h * cos)
    const ramp = rampOf(gradient.stops, length, gradient.repeating)
    if (!ramp) return
    // The gradient line runs through the centre of the box.
    const x = (t        ) => w / 2 + sin * length * (t - 0.5)
    const y = (t        ) => h / 2 - cos * length * (t - 0.5)
    const fill = ctx.createLinearGradient(x(ramp.from), y(ramp.from), x(ramp.to), y(ramp.to))
    for (const [p, color] of ramp.stops) fill.addColorStop(p, color)
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, w, h)
    return
  }
  const [cx, cy] = placeOf(gradient.at, w, h)
  const dx = [Math.abs(cx), Math.abs(w - cx)]
  const dy = [Math.abs(cy), Math.abs(h - cy)]
  const pick = gradient.extent.startsWith('closest') ? Math.min : Math.max
  let rx = pick(...dx)
  let ry = pick(...dy)
  if (gradient.size.length) {
    rx = lengthOf(gradient.size[0], w)
    ry = gradient.size[1] ? lengthOf(gradient.size[1], h) : rx
  } else if (gradient.circle) rx = ry = gradient.extent.endsWith('corner') ? Math.hypot(rx, ry) : pick(rx, ry)
  else if (gradient.extent.endsWith('corner')) {
    rx *= Math.SQRT2
    ry *= Math.SQRT2
  }
  if (rx < 0.01 || ry < 0.01) return
  const ramp = rampOf(gradient.stops, rx, gradient.repeating, Math.hypot(Math.max(...dx) / rx, Math.max(...dy) / ry))
  if (!ramp) return
  const inner = Math.max(0, rx * ramp.from)
  const fill = ctx.createRadialGradient(0, 0, inner, 0, 0, Math.max(rx * ramp.to, inner + 1e-3))
  for (const [p, color] of ramp.stops) fill.addColorStop(p, color)
  // An ellipse is a circle squeezed along y.
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(1, ry / rx)
  ctx.fillStyle = fill
  ctx.fillRect(-cx, (-cy * rx) / ry, w, (h * rx) / ry)
  ctx.restore()
}

/**
 * Paints an element's `background-image` layers. `area` is the box they are sized and
 * positioned in, `bounds` the part of it worth painting. The caller has clipped to the box.
 */
function paintBackgrounds(ctx                          , style                     , area     , bounds     , onStale             ) {
  const images = imagesOf(style)
  const sizes = splitTop(style.backgroundSize, ',')
  const positions = splitTop(style.backgroundPosition, ',')
  const repeats = splitTop(style.backgroundRepeat, ',')
  // The first layer is the top one: paint from the last.
  for (let n = images.length - 1; n >= 0; n--) {
    const image = images[n]
    if (!image) continue
    let source                          = null
    let tw = area.w
    let th = area.h
    if (image.kind === 'url') {
      source = imageCopy(image.src)
      if (!isLoaded(source, onStale) || !isClean(source)) continue
      tw = source.naturalWidth
      th = source.naturalHeight
    }
    // Tile size: gradients have no size of their own and fill the area.
    const size = sizes[n % sizes.length] ?? 'auto'
    if (size === 'cover' || size === 'contain') {
      const k = (size === 'cover' ? Math.max : Math.min)(area.w / tw, area.h / th)
      tw *= k
      th *= k
    } else {
      const [sw = 'auto', sh = 'auto'] = splitTop(size, ' ')
      const ratio = tw / th
      if (sw !== 'auto') tw = lengthOf(sw, area.w)
      if (sh !== 'auto') th = lengthOf(sh, area.h)
      if (source && sw !== 'auto' && sh === 'auto') th = tw / ratio
      if (source && sw === 'auto' && sh !== 'auto') tw = th * ratio
    }
    if (!(tw >= 0.5 && th >= 0.5)) continue
    const [ox, oy] = placeOf(positions[n % positions.length] ?? '0% 0%', area.w - tw, area.h - th)
    const repeat = repeats[n % repeats.length] ?? 'repeat'
    const [repeatX, repeatY = repeatX] = repeat.split(' ')
    const tilesX = repeat !== 'repeat-y' && repeatX !== 'no-repeat'
    const tilesY = repeat !== 'repeat-x' && repeatY !== 'no-repeat'
    // Only the tiles that reach the visible part.
    const x0 = area.x + ox
    const y0 = area.y + oy
    const i0 = tilesX ? Math.floor((bounds.x - x0) / tw) : 0
    const i1 = tilesX ? Math.floor((bounds.x + bounds.w - x0 - 0.01) / tw) : 0
    const j0 = tilesY ? Math.floor((bounds.y - y0) / th) : 0
    const j1 = tilesY ? Math.floor((bounds.y + bounds.h - y0 - 0.01) / th) : 0
    // A very fine pattern blurs to nothing under glass: not worth hundreds of tiles.
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 400) continue
    try {
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          ctx.save()
          ctx.translate(x0 + i * tw, y0 + j * th)
          if (source) ctx.drawImage(source, 0, 0, tw, th)
          else fillGradient(ctx, image            , tw, th)
          ctx.restore()
        }
      }
    } catch {
      // A colour this browser's canvas cannot parse: the layer is left out
      // (the gradient is built before anything else is saved, so one restore is owed).
      ctx.restore()
    }
  }
}

// ── Text and backdrop blur ───────────────────────────────────────────────────

/** Draws one text node line by line, where the page laid it out and in its own font. */
function drawText(
  ctx                          ,
  node      ,
  style                     ,
  originX        ,
  originY        ,
  lang                    ,
  isVisible                            ,
  range       ,
) {
  const raw = node.textContent ?? ''
  let text = raw.replace(/\s+/g, ' ').trim()
  if (!text) return
  range.selectNodeContents(node)
  const lines = [...range.getClientRects()].filter((rect) => rect.width > 0.5)
  // No line of it shows: its font is not set up and nothing is measured.
  if (!lines.some(isVisible)) return
  // The page shows the transformed text. Upper and lower case follow the page's
  // language (Turkish i → İ); browsers capitalise without it.
  const transform = style.textTransform
  if (transform === 'uppercase') text = text.toLocaleUpperCase(lang)
  else if (transform === 'lowercase') text = text.toLocaleLowerCase(lang)
  else if (transform === 'capitalize') text = text.replace(/(^|\s)(\S)/g, (_, gap        , letter        ) => gap + letter.toUpperCase())
  const rtl = style.direction === 'rtl'
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
  ctx.direction = rtl ? 'rtl' : 'ltr'
  ctx.textAlign = 'left'
  ctx.fillStyle = style.color
  ctx.textBaseline = 'alphabetic'
  const metrics = ctx.measureText('Hgİş')
  const ascent = metrics.fontBoundingBoxAscent
  const descent = metrics.fontBoundingBoxDescent
  const space = ctx.measureText(' ').width
  // Fill each line with as many words as fit (a single line takes them all).
  const words = text.split(' ')
  let next = 0
  lines.forEach((rect, i) => {
    let line = ''
    if (i === lines.length - 1) line = words.slice(next).join(' ')
    else {
      while (next < words.length) {
        const candidate = line ? `${line} ${words[next]}` : words[next]
        if (line && ctx.measureText(candidate).width > rect.width + 1) break
        line = candidate
        next++
      }
    }
    if (!line || !isVisible(rect)) return
    // A leading space takes room only after an inline neighbour (not at the start of a
    // block): then the line box is wider than its words, and the text starts further in.
    const lead = i === 0 && !rtl && /^\s/.test(raw) && rect.width - ctx.measureText(line).width > space * 0.5 ? space : 0
    const baseline = rect.top - originY + (rect.height - (ascent + descent)) / 2 + ascent
    ctx.fillText(line, rect.left - originX + lead, baseline)
  })
}

let scratch

/**
 * Blurs a box of the canvas in place (the counterpart of `backdrop-filter: blur()`).
 * Like CSS, only what is inside the box is blurred and its edge pixels repeat outwards,
 * so content next to a frosted bar does not bleed into it.
 */
function blurBackdrop(ctx                          , box     , radius        , blurPx        ) {
  const matrix = ctx.getTransform()
  const scale = matrix.a
  // (A context may be scaled a hair differently each way: the engine fits a small picture to its canvas.)
  const scaleY = matrix.d
  const left = Math.max(0, Math.floor(box.x * scale + matrix.e))
  const top = Math.max(0, Math.floor(box.y * scaleY + matrix.f))
  const w = Math.min(ctx.canvas.width, Math.ceil((box.x + box.w) * scale + matrix.e)) - left
  const h = Math.min(ctx.canvas.height, Math.ceil((box.y + box.h) * scaleY + matrix.f)) - top
  if (w < 1 || h < 1) return
  const pad = Math.ceil(blurPx * scale * 3)
  scratch ??= document.createElement('canvas')
  scratch.width = w + 2 * pad
  scratch.height = h + 2 * pad
  const copy = scratch.getContext('2d')
  if (!copy) return
  copy.imageSmoothingEnabled = false
  copy.drawImage(ctx.canvas, left, top, w, h, pad, pad, w, h)
  copy.drawImage(scratch, pad, pad, 1, h, 0, pad, pad, h)
  copy.drawImage(scratch, pad + w - 1, pad, 1, h, pad + w, pad, pad, h)
  copy.drawImage(scratch, 0, pad, w + 2 * pad, 1, 0, 0, w + 2 * pad, pad)
  copy.drawImage(scratch, 0, pad + h - 1, w + 2 * pad, 1, 0, pad + h, w + 2 * pad, pad)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(box.x, box.y, box.w, box.h, radius)
  ctx.clip()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.clearRect(left, top, w, h)
  ctx.filter = `blur(${blurPx * scale}px)`
  ctx.drawImage(scratch, left - pad, top - pad)
  ctx.restore()
}

// ── Masks ────────────────────────────────────────────────────────────────────

/**
 * An element's mask when it is one gradient laid over its whole box (`mask-image` with the size,
 * place and repeat it has unless told otherwise): a fade at an edge, a band of a progressive
 * blur. Null for no mask and for every other kind, which is left unseen as before.
 */
function maskOf(style                     , box     )                  {
  const value = style.maskImage || style.webkitMaskImage
  if (!value || value === 'none' || !value.includes('gradient(')) return null
  if (splitTop(value, ',').length !== 1) return null
  const size = style.maskSize || 'auto'
  const place = style.maskPosition || '0% 0%'
  if ((size !== 'auto' && size !== 'auto auto') || !/^(0%|0px) (0%|0px)$/.test(place)) return null
  // A stop written from the far end stays `calc(100% - 12px)` in the computed value: it is
  // worked out here, along the width for a gradient that runs sideways and the height otherwise.
  const sideways = /gradient\(\s*(to\s+(left|right)\s*,|(90|270|-90)deg)/.test(value)
  const span = sideways ? box.w : box.h
  const text = value.replace(/calc\(\s*(-?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)/g, (_, share, sign, px) => `${(span * Number(share)) / 100 + (sign === '-' ? -1 : 1) * Number(px)}px`)
  if (text.includes('calc(')) return null
  const image = parseImage(text, style.color)
  return image && image.kind !== 'url' ? image : null
}

/** Two canvases for each mask inside another: what was there before the element, and the element. */
const maskScratch                                           = []
let maskDepth = 0

/**
 * Paints an element through its mask: what `paint` draws shows as much as the mask says, and what
 * was there before it shows through the rest. As on the page, nothing of the element shows
 * outside its box. The two are weighed pixel by pixel (before × (1 − mask) + after × mask), so a
 * backdrop blur under a mask blurs only where its mask lets it.
 */
function paintMasked(ctx                          , box     , mask          , paint            ) {
  const matrix = ctx.getTransform()
  const left = Math.max(0, Math.floor(box.x * matrix.a + matrix.e))
  const top = Math.max(0, Math.floor(box.y * matrix.d + matrix.f))
  const w = Math.min(ctx.canvas.width, Math.ceil((box.x + box.w) * matrix.a + matrix.e)) - left
  const h = Math.min(ctx.canvas.height, Math.ceil((box.y + box.h) * matrix.d + matrix.f)) - top
  if (w < 1 || h < 1) return
  const pair = (maskScratch[maskDepth] ??= [document.createElement('canvas'), document.createElement('canvas')])
  const contexts = pair.map((canvas) => {
    canvas.width = w
    canvas.height = h
    return canvas.getContext('2d')
  })
  const [before, after] = contexts
  if (!before || !after) return void paint()
  before.drawImage(ctx.canvas, left, top, w, h, 0, 0, w, h)
  ctx.save()
  ctx.beginPath()
  ctx.rect(box.x, box.y, box.w, box.h)
  ctx.clip()
  maskDepth++
  try {
    paint()
  } finally {
    maskDepth--
    ctx.restore()
  }
  after.drawImage(ctx.canvas, left, top, w, h, 0, 0, w, h)
  try {
    // The mask's own alpha is what counts (`mask-mode: alpha`, as a gradient's is read).
    for (const [side, mode] of [
      [before, 'destination-out'],
      [after, 'destination-in'],
    ]         ) {
      side.globalCompositeOperation = mode
      side.setTransform(matrix.a, 0, 0, matrix.d, matrix.e - left + box.x * matrix.a, matrix.f - top + box.y * matrix.d)
      fillGradient(side, mask, box.w, box.h)
      side.setTransform(1, 0, 0, 1, 0, 0)
      side.globalCompositeOperation = 'source-over'
    }
  } catch {
    // A mask this browser's canvas cannot draw: the element stays as it was painted, unmasked.
    return
  }
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  ctx.clearRect(left, top, w, h)
  ctx.drawImage(pair[0], left, top)
  ctx.globalCompositeOperation = 'lighter'
  ctx.drawImage(pair[1], left, top)
  ctx.restore()
}

// ── The walk ─────────────────────────────────────────────────────────────────

/**
 * Where a child paints among its siblings (CSS 2.1 appendix E, per parent):
 * 0 negative z-index, 1 content in the flow, 2 positioned and stacking boxes, 3 positive z-index.
 */
function layerOf(style                     , inFlexOrGrid         )                             {
  const positioned = style.position !== 'static'
  const z = (positioned || inFlexOrGrid) && style.zIndex !== 'auto' ? parseInt(style.zIndex, 10) || 0 : 0
  if (z) return [z < 0 ? 0 : 3, z]
  const stacks =
    positioned ||
    style.opacity !== '1' ||
    style.transform !== 'none' ||
    style.filter !== 'none' ||
    style.isolation === 'isolate' ||
    (style.backdropFilter || 'none') !== 'none'
  return [stacks ? 2 : 1, 0]
}





























/**
 * Paints `root` and everything inside it into `ctx`. The context must already be
 * scaled so that one unit is one CSS px. Boxes that clip their overflow clip their
 * children; fixed and sticky elements are painted last, on top.
 */
/** A computed `clip-path` of the `inset()` or `path()` kind as a canvas path; anything else is not clipped. */
function clipShape(value        , box     )                {
  if (!value || value === 'none') return null
  const path = /^path\((?:[a-z-]+\s*,\s*)?["'](.*)["']\)$/s.exec(value)
  if (path) {
    const shape = new Path2D()
    shape.addPath(new Path2D(path[1]), new DOMMatrix().translate(box.x, box.y))
    return shape
  }
  const inset = /^inset\((.*)\)$/s.exec(value)
  if (!inset) return null
  const [sides, round = ''] = inset[1].split(/\s+round\s+/)
  const length = (token        , of        ) => (token.endsWith('%') ? (parseFloat(token) / 100) * of : parseFloat(token) || 0)
  const t = sides.trim().split(/\s+/)
  const top = length(t[0], box.h)
  const right = length(t[1] ?? t[0], box.w)
  const bottom = length(t[2] ?? t[0], box.h)
  const left = length(t[3] ?? t[1] ?? t[0], box.w)
  const w = Math.max(0, box.w - left - right)
  const h = Math.max(0, box.h - top - bottom)
  const shape = new Path2D()
  shape.roundRect(box.x + left, box.y + top, w, h, Math.min(round ? length(round.trim().split(/\s+/)[0], Math.min(w, h)) : 0, w / 2, h / 2))
  return shape
}


const SIDES = ['Top', 'Right', 'Bottom', 'Left']
/** The point as far past `p` as `q` is before it. */
const past = (p       , q       )        => [2 * p[0] - q[0], 2 * p[1] - q[1]]

/** Screen-reader-only text (a 1 px square) and empty boxes: never painted. */
const isEmpty = (rect         ) => rect.width <= 0 || rect.height <= 0 || (rect.width <= 1 && rect.height <= 1)

let locale
/** The page's language as a locale, worked out once for each value of `lang`. */
function localeOf(lang        ) {
  if (locale?.of === lang) return locale.is
  let is
  try {
    is = Intl.getCanonicalLocales(lang)[0]
  } catch {
    // Not a language tag: the default locale's rules apply.
  }
  locale = { of: lang, is }
  return is
}

function drawDom(ctx                          , root         , options                    ) {
  const { origin, region, pinnedIn, skip, onStale, cacheKey = document.documentElement.className, found } = options
  const originX = origin.left
  const originY = origin.top
  const deferred                                          = []
  const intersects = (rect         ) =>
    !region || (rect.right > region.left && rect.left < region.right && rect.bottom > region.top && rect.top < region.bottom)
  const lang = localeOf(document.documentElement.lang)
  const range = document.createRange()

  const walk = (element         , parentOpacity        , isDeferred = false, style = getComputedStyle(element), measured          ) => {
    if (skip?.(element)) return
    // (Each of these is read once: a computed value is worked out again on every read.)
    const display = style.display
    if (display === 'none' || style.visibility === 'hidden') return
    const opacity = parentOpacity * Number(style.opacity)
    if (opacity < 0.01) return
    const position = isDeferred || element === root ? '' : style.position
    if (position === 'fixed' || position === 'sticky') {
      deferred.push({ element, opacity: parentOpacity })
      found?.pinned.push(element)
      return
    }
    const drawChildren = () => {
      const inFlexOrGrid = /flex|grid/.test(display)
      const children                                                                                                          = []
      // What `content-visibility: hidden` or a closed <details> keeps out of sight still has its boxes:
      // none of it is painted (of a closed <details>, only its summary shows).
      if (style.contentVisibility === 'hidden') return
      const summary = element instanceof HTMLDetailsElement && !element.open ? element.querySelector(':scope > summary') : undefined
      for (const node of element.childNodes) {
        if (summary !== undefined && node !== summary) continue
        if (!(node instanceof Element)) {
          children.push({ node, childStyle: null, layer: 1, z: 0 })
          continue
        }
        const childStyle = getComputedStyle(node)
        // Most siblings on the way down to the region lie outside it, and nothing of such a box is
        // painted (see `walk`): it is left out here, before its place among its siblings is worked
        // out, which takes most of what is read of an element. Kept whatever its box: an element
        // pinned to the viewport (it is met again at the end, and reported in `found`) and one
        // without a box of its own (`display: contents`).
        let rect
        const position = childStyle.position
        if (position !== 'fixed' && position !== 'sticky' && childStyle.display !== 'contents') {
          rect = node.getBoundingClientRect()
          if (isEmpty(rect) || !intersects(rect)) continue
        }
        const [layer, z] = layerOf(childStyle, inFlexOrGrid)
        children.push({ node, childStyle, layer, z, rect })
      }
      // The sort is stable: within a layer, document order.
      children.sort((a, b) => a.layer - b.layer || a.z - b.z)
      for (const { node, childStyle, rect } of children) {
        if (childStyle) walk(node           , opacity, false, childStyle, rect)
        else if (node.nodeType === Node.TEXT_NODE) {
          ctx.globalAlpha = opacity
          drawText(ctx, node        , style, originX, originY, lang, intersects, range)
        }
      }
    }
    if (display === 'contents') {
      drawChildren()
      return
    }
    // (Nothing on the page moves during a walk: a box measured among its siblings is still right.)
    const rect = measured ?? element.getBoundingClientRect()
    // Screen-reader-only text (a 1 px square) and empty boxes are not painted, a hairline is;
    // nothing outside the region is visited.
    if (isEmpty(rect) || !intersects(rect)) return
    if (found) {
      if (isDeferred) found.touched = true
      else if (!found.loose) {
        // A transform from a stylesheet stays put (a centred box); one written inline is a script's, and may follow the scroll.
        const inline = (element               ).style
        found.loose =
          style.animationName !== 'none' ||
          (style.backgroundImage !== 'none' && style.backgroundAttachment.includes('fixed')) ||
          (!!inline && !!(inline.transform || inline.translate || inline.rotate || inline.scale))
      }
    }
    const box      = { x: rect.left - originX, y: rect.top - originY, w: rect.width, h: rect.height }
    // A `clip-path` (inset or path) cuts the box and everything inside it, as on screen.
    const shape = clipShape(style.clipPath, box)
    if (shape) {
      ctx.save()
      ctx.clip(shape)
    }
    try {
      // A mask that is one gradient weighs the element against what is under it.
      const mask = maskOf(style, box)
      if (mask) paintMasked(ctx, box, mask, () => paintBox(element, style, rect, box, opacity, drawChildren))
      else paintBox(element, style, rect, box, opacity, drawChildren)
    } finally {
      if (shape) ctx.restore()
    }
  }
  const paintBox = (element         , style                     , rect         , box     , opacity        , drawChildren            ) => {
    // The corners are read when something is first drawn to them: most boxes on the way down to
    // the region have no fill, no border and nothing to cut, and their corners were read for nothing.
    let corners
    const rounded = () => (corners ??= radiusOf(style, rect.width, rect.height))
    // Frosted veil (backdrop-filter: blur): blur what is already painted beneath it first,
    // otherwise text behind a translucent veil shows up sharp in the glass.
    const backdropBlur = /blur\(([\d.]+)px\)/.exec(style.backdropFilter)
    if (backdropBlur) blurBackdrop(ctx, box, rounded(), Number(backdropBlur[1]))
    ctx.globalAlpha = opacity
    // `background-clip: text` paints the background inside the letters only: no box.
    const hasBox = style.backgroundClip !== 'text'
    const fill = hasBox ? style.backgroundColor : ''
    if (hasBox && isVisibleColor(fill)) {
      ctx.beginPath()
      ctx.roundRect(box.x, box.y, box.w, box.h, rounded())
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (hasBox && style.backgroundImage !== 'none') {
      // The part of the box inside the region: only the tiles that reach it are painted.
      const bounds = { ...box }
      if (region) {
        bounds.x = Math.max(box.x, region.left - originX)
        bounds.y = Math.max(box.y, region.top - originY)
        bounds.w = Math.min(box.x + box.w, region.right - originX) - bounds.x
        bounds.h = Math.min(box.y + box.h, region.bottom - originY) - bounds.y
      }
      // A fixed background is laid out in the viewport, whatever the element's box.
      const area      = style.backgroundAttachment.includes('fixed') ? { x: -originX, y: -originY, w: innerWidth, h: innerHeight } : box
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(box.x, box.y, box.w, box.h, rounded())
      ctx.clip()
      paintBackgrounds(ctx, style, area, bounds, onStale)
      ctx.restore()
    }
    // Each side has its own width, style and colour: a divider is a box with one side.
    // (Most boxes have no border: one read of the four widths together says so.)
    if (style.borderWidth !== '0px') {
      const sides = SIDES.map((side) => ({ width: parseFloat(style[`border${side}Width`]) || 0, line: style[`border${side}Style`], color: style[`border${side}Color`] }))
      const [top, right, bottom, left] = sides.map((side) => side.width)
      const even = sides.every((side) => side.width === top && side.line === sides[0].line && side.color === sides[0].color)
      // The corners of the box and of what its border surrounds, clockwise from the top left.
      const outer          = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]]
      const inner          = [[box.x + left, box.y + top], [box.x + box.w - right, box.y + top], [box.x + box.w - right, box.y + box.h - bottom], [box.x + left, box.y + box.h - bottom]]
      sides.forEach(({ width, line, color }, i) => {
        // Sides that are all alike are one outline, drawn once.
        if (!(width > 0) || line === 'none' || !isVisibleColor(color) || (even && i > 0)) return
        ctx.save()
        ctx.beginPath()
        if (even) ctx.roundRect(box.x + width / 2, box.y + width / 2, box.w - width, box.h - width, insetRadius(rounded(), width / 2))
        else {
          // A side of its own is a line down the middle of its band, longer than the band, cut where
          // the band ends: on a mitre where it meets a neighbour, square where it has none. The cut is
          // the band stretched to three times its depth, so that it takes nothing off the line's long edges.
          const [a, b, c, d] = [outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]]
          if (isRounded(rounded())) {
            ctx.roundRect(box.x, box.y, box.w, box.h, rounded())
            ctx.clip()
            ctx.beginPath()
          }
          for (const [x, y] of [past(a, d), past(b, c), past(c, b), past(d, a)]) ctx.lineTo(x, y)
          ctx.clip()
          ctx.beginPath()
          const from        = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2]
          const to        = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]
          ctx.moveTo(...past(from, to))
          ctx.lineTo(...past(to, from))
        }
        ctx.lineWidth = width
        ctx.strokeStyle = color
        ctx.setLineDash(line === 'dashed' ? [4, 3] : [])
        ctx.stroke()
        ctx.restore()
      })
    }
    if (element instanceof SVGSVGElement) {
      drawSvg(ctx, element, style.color, box, onStale, cacheKey)
      return
    }
    if (element instanceof HTMLCanvasElement) {
      if (element.width && element.height && isClean(element)) ctx.drawImage(element, box.x, box.y, box.w, box.h)
      return
    }
    if (element instanceof HTMLImageElement) {
      const src = element.currentSrc || element.src
      if (!src) return
      // The element itself when the canvas stays readable, otherwise our own CORS copy.
      const image = element.complete && element.naturalWidth && isClean(element, src) ? element : imageCopy(src)
      if (isLoaded(image, onStale) && isClean(image, src)) drawFitted(ctx, image, image.naturalWidth, image.naturalHeight, box, rounded(), style)
      return
    }
    if (element instanceof HTMLVideoElement) {
      // The current frame; `live` glass follows the playback.
      if (element.readyState >= 2 && element.videoWidth && isClean(element, element.currentSrc)) drawFitted(ctx, element, element.videoWidth, element.videoHeight, box, rounded(), style)
      return
    }
    const clips = element !== root && style.overflow !== 'visible' && element !== document.body && element !== document.documentElement
    if (clips) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(box.x, box.y, box.w, box.h, rounded())
      ctx.clip()
    }
    drawChildren()
    if (clips) ctx.restore()
  }
  walk(root, 1)
  for (let i = 0; i < deferred.length; i++) {
    if (pinnedIn) {
      const rect = deferred[i].element.getBoundingClientRect()
      if (!(rect.right > pinnedIn.left && rect.left < pinnedIn.right && rect.bottom > pinnedIn.top && rect.top < pinnedIn.bottom)) continue
    }
    walk(deferred[i].element, deferred[i].opacity, true)
  }
  ctx.globalAlpha = 1
}

/**
 * Paints what surrounds a box of the viewport, `reach` px past it on every side, with the box's
 * top-left on the context's origin: what a glass rim mirrors (`GlassLens.reflection`).
 */
function drawAround(
  ctx                          ,
  root         ,
  box                                                              ,
  reach        ,
  options                                              ,
) {
  drawDom(ctx, root, {
    ...options,
    origin: box,
    region: { left: box.left - reach, top: box.top - reach, right: box.left + box.width + reach, bottom: box.top + box.height + reach },
  })
}

return {drawDom,drawAround};
})();
const {SPRINGS,clamp,getGlassEngine,lerp,stepSpring,surfaceColorOf,BUD,DESIGN_HEIGHT,PULL,TEMPO_CSS,cohesionSoftness,mixRgb,rgbCss,smooth,onGlassTempo,tempoOf}=(()=>{
// Liquid Glass engine — one shared WebGL2 context that draws every glass surface on the
// page and copies each result into the surface's own 2D <canvas>, so a page full of
// glass never hits the browser's WebGL context limit.
//
// Zero dependencies. A GLSL lens with tinted glass, a 1 px border, a frosted resting
// state, an opt-in gooey droplet and an opt-in frosted blur (cards). The rim mirrors what
// surrounds the glass: a colourful neighbour shows on the side that faces it.
//
// Cost model: the loop runs only while a spring moves, a surface is dirty or the
// cursor light changes; at rest it stops completely. Off-screen surfaces are not
// drawn, and neither is a frame that would come out exactly as the one on the canvas:
// nothing is asked of the GPU for it, and a frame that is drawn sends only what changed.
// `prefers-reduced-motion` freezes every spring at its target.
// If WebGL2 is missing or the context is lost, every surface falls back to plain CSS.
//
// COPY THIS FILE VERBATIM. Do not rewrite or "simplify" the shader: the look comes
// from the exact constants below. MIT — https://github.com/bilalgursen/liquid-glass




/** One frame of one glass shape. Lengths in CSS px; origin = the canvas's top-left. */







































































































































































































































































































/** Damped spring. `omega` = speed (rad/s), `zeta` = damping ratio (< 1 bounces). Returns true while moving. */

function stepSpring(s        , target        , { omega, zeta }                                 , dt        ) {
  const d = s.x - target
  if (zeta > 0.9995) {
    const b = s.v + omega * d
    const e = Math.exp(-omega * dt)
    s.x = target + (d + b * dt) * e
    s.v = (s.v - omega * b * dt) * e
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta)
    const b = (s.v + zeta * omega * d) / wd
    const e = Math.exp(-zeta * omega * dt)
    const cos = Math.cos(wd * dt)
    const sin = Math.sin(wd * dt)
    const x = (d * cos + b * sin) * e
    s.x = target + x
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x
  }
  // Thresholds scale with the target so pixel springs do not idle on an invisible tail.
  const scale = Math.max(1, Math.abs(target))
  const settled = Math.abs(s.x - target) < 5e-4 * scale && Math.abs(s.v) < 0.005 * scale
  if (settled) {
    s.x = target
    s.v = 0
  }
  return !settled
}

/**
 * The light of a press. The rule, kept here and applied by the engine:
 *
 * - A button is lit by GLOW: a press lets light in where it lands, the light holds a moment and
 *   fades as it spreads. A view says `button: true` and the engine does the rest (Button, Action
 *   Button and Button Group, through GlassLayer). The control of a surface that opens (GlassPopup)
 *   is a button too and brings the same light itself (`glow` on its lens), because there it goes
 *   on to open the surface.
 * - A surface is lit by LIGHT alone: a soft white light where the press lands, for as long as it
 *   is held. Every glass that is not a button is a surface: a card, a menu or a list that has
 *   opened, a lens, a thumb, a badge. Nothing asks for it; `pointerLight: false` on a lens opts out.
 * - A surface that holds choices also lights up around a choice pressed in it, with GLOW's
 *   `select` values: a wide, soft light that stays inside the glass. A choice is an option, a
 *   menu item, or anything marked `data-glass-item` or `data-glass-pick`. The engine does it for
 *   every surface (a menu, a submenu, a card with rows); the lists of a Select, a Dropdown Menu
 *   and a Popover bring the same light themselves (theirs leaves with the surface) and say
 *   `choices: false`.
 * - A button takes LIGHT too, beneath its GLOW. No light follows the pointer, and a pointer that
 *   only rests on the glass lights nothing.
 * - A button that swells by itself at the end of something (GlassLayer's `pulse`: an action that
 *   has succeeded) takes the same GLOW at its centre, as if pressed there once: the swell is a
 *   press nobody made, and it is lit as one. So is the thumb of a slide that has ended in a
 *   success. A surface that lands by itself (a lens arriving on an option, an accordion's item
 *   that opens) takes the soft light of a choice at its centre. The engine does all of it
 *   (`light`); a component says when it has landed, and never draws the light.
 *
 * A new component follows the rule by saying what it is: it never draws a light of its own.
 *
 * GLOW: a press lets light into the glass where it lands. The light paints nothing: it brightens what
 * is already there, keeping its colour (luminance L becomes L^(1 / (1 + amount)) at the centre,
 * so black stays black and white stays white). These are
 * the values for wider controls; GLOW_SMALL, below, holds the same set for small ones.
 */
const GLOW = {
  /** One press, at the centre of the light. Presses that land before the last has faded add up, to `stack` presses at most. */
  amount: 3.55,
  stack: 3,
  /**
   * A choice made inside an open surface: this much of a press, and a light of its own size. It
   * is a wide, soft light around the choice (`selectReach` at first, `selectSpread` more as it
   * fades, both × the control's height) and it leaves as the surface starts back in.
   */
  select: 0.45,
  selectReach: 1.6,
  selectSpread: 1.2,
  /** A choice's light is gone once the surface is this far back in (0–1 of the way open; higher = it leaves sooner). */
  selectLeave: 0.5,
  /** The light's reach at first, and how much further it spreads as it fades (both × the control's height). */
  reach: 1.65,
  spread: 3,
  /** It stays for at least this long (seconds), comes up at `riseSpeed`, fades at `fadeSpeed` and spreads at `spreadSpeed` (springs: higher = faster). */
  hold: 0.2,
  riseSpeed: 60,
  fadeSpeed: 5.5,
  spreadSpeed: 5,
  /**
   * The press that opens a surface: its light grows with the surface until it covers it whole
   * (its reach ends at `cover` × the surface's diagonal). It lets go once the surface is this
   * far open (0–1) and fades at `coverFadeSpeed`: a flash, not a wash.
   */
  cover: 0.9,
  coverUntil: 0.1,
  coverFadeSpeed: 10,
  /** How much of the light spills past an open surface's edge (0 = none). */
  halo: 0.35,
}
/**
 * What the rim mirrors of the page around the glass. Each point of the rim looks outwards and
 * takes the colour of what it faces, where that differs from the surface the glass sits on: an
 * orange button above a control shows as an orange edge along its top. Only clear glass
 * mirrors: glass in its own colour (tinted, or a lens frosted over at rest) shows nothing.
 * These values are the look.
 */
const MIRROR = {
  /**
   * How much of a neighbour shows on the rim's line (1 at most: the line is the rim light's own,
   * as thin as the one that leans towards the cursor), and in the band that begins inside it.
   */
  line: 1,
  band: 0.7,
  /**
   * How deep that band goes: this × the glass's shorter half (or its reach, on taller glass).
   * The rim's edge looks `reach` far; the look shortens with depth and ends here, so a
   * neighbour's picture fills the band where it is near and thins out where the rim turns
   * away from it: a crescent on a round glass.
   */
  depth: 0.58,
  /** How fast the picture fades from the rim inwards, an exponent (1 = evenly, higher = it keeps closer to the rim). */
  fall: 1,
  /** How soft the picture is: the patch each point gathers, × the reach (0 = a sharp mirror). */
  soft: 1,
  /** How much more than its plain difference from the surface a neighbour counts. */
  gain: 1.8,
  /** How much a darker neighbour dims the rim (× the above; 0 = not at all). */
  dim: 0.65,
  /**
   * Glass that lies on a picture (a photo, a coloured block) mirrors what differs from that
   * picture, not from the page: what is under it shows through and is no neighbour, so the tint
   * covers the glass to its edge. The picture counts from this much difference from the page's
   * surface (0–1; below it, it is a neighbour's colour reaching in), and in full from `underFull`.
   */
  under: 0.08,
  underFull: 0.24,
  /** How far the rim's edge looks: this × the glass's height, between `reachMin` and `reachMax` px. */
  reach: 0.55,
  reachMin: 24,
  reachMax: 96,
  /** What a point gathers along its look: shares from its near part, from further out and from its far end. */
  near: 0.25,
  mid: 0.35,
  far: 0.4,
  /** The rim light's far side: its brightness (× the lit side's), and how much of the surroundings' colour it takes (0 = always white). */
  bounce: 0.6,
  tint: 1,
  /**
   * A new picture of the surroundings does not take the old one's place at once: the rim goes
   * over to it in this long (ms), slowly out of the old colours and slowly into the new ones, as
   * a breath (0 = at once). The two pictures are mixed into the one the glass reads, a few
   * thousand texels: the glass itself reads no more than before. A picture that shows what the
   * last one showed starts nothing.
   */
  fade: 600,
}

/**
 * The same light on a small control: a single icon, or a label of about five letters (up to
 * roughly twice as wide as it is tall, as in GOOEY). In between the two sets are blended. The
 * light stays close to the press there, comes up slower and holds until the surface is half open.
 */
const GLOW_SMALL              = { ...GLOW, reach: 0.7, spread: 0.7, riseSpeed: 24, coverUntil: 0.5 }

/**
 * The light of a glass lit once by itself and briefly (`light(view, { brief: true })`): the Tabs
 * lens as it lands, a Slide to Confirm thumb that has ended in success. It peaks at once, holds
 * barely and fades fast; these replace GLOW's timing for that one light, whatever the glass's size.
 */
const GLOW_BRIEF = { hold: 0.05, riseSpeed: 90, fadeSpeed: 11, spreadSpeed: 10 }

/** The light on a morphing control (Popover): GLOW's, staying longer and adding up a little further. */
const MORPH_GLOW              = { ...GLOW, stack: 3.5, hold: 0.5 }
const MORPH_GLOW_SMALL              = { ...GLOW_SMALL, stack: MORPH_GLOW.stack, hold: MORPH_GLOW.hold }

/**
 * LIGHT, the light every glass takes under a press and the only one a surface takes (the rule is
 * above GLOW): glass lit from within, beginning where the press landed. A press (any
 * pointer, or Space / Enter on the focused control) brings it up, and it stays at that point of
 * the glass for as long as the press is held, wherever the pointer goes; let go, it sinks back.
 * It follows nothing, and a pointer that only rests on the glass lights nothing. It is white laid over the
 * glass: strongest at that point, falling off evenly to nothing at its radius, and it never
 * leaves the glass. Every glass takes it: the kit's controls, and a surface that opens
 * (GlassPopup), on top of its own light (GLOW). A lens that says `pointerLight: false` does not,
 * and `on: false` turns it off everywhere. The light and its numbers are those of Glass HQ's liquid-glass 0.0.2 (MIT,
 * https://github.com/Glass-HQ/liquid-glass). Read on every frame: do not tune them casually.
 */
const LIGHT = {
  on: true,
  /** How white the glass is under the pointer at full light (0–1): on a light page, and on a dark one. */
  strength: 0.3,
  strengthDark: 0.16,
  /** How much of the full light a press brings. */
  press: 1,
  /** The light's radius: `size ×` the glass's longer side, between `sizeMin` and `sizeMax` px. */
  size: 0.9,
  sizeMin: 36,
  sizeMax: 180,
  /** A press comes up in about `rise` seconds, overshooting a little (`riseBounce`: 0 = none), and sinks back in `fade` seconds, without bounce. */
  rise: 0.24,
  riseBounce: 0.2,
  fade: 0.42,
}

/** Every spring the kit uses. Hover width/height bounce out of phase: the glass wobbles like a drop. */
const SPRINGS = {
  press: { omega: 16, zeta: 0.6 },
  hoverX: { omega: 17, zeta: 0.42 },
  hoverY: { omega: 12, zeta: 0.34 },
  /** A droplet separating from the body: slow, one small overshoot. */
  dropletOut: { omega: 5, zeta: 0.72 },
  /** The droplet melting back in (pointer leaves or presses). */
  dropletIn: { omega: 13, zeta: 0.7 },
  /** A row of droplets budding off (BUD): the body pulling back, a droplet on its way out, and all of it going back in. */
  budBody: { omega: 9, zeta: 0.6 },
  budOut: { omega: 10.8, zeta: 0.75 },
  budIn: { omega: 31.46, zeta: 1 },
  /** A lens sliding to the newly selected option. */
  slide: { omega: 14, zeta: 0.75 },
  /** A dragged lens following the finger. */
  drag: { omega: 40, zeta: 0.999 },
}

/**
 * Glass that a held pointer pulls after itself: press it, drag away, and it follows a little way
 * through a rubber band, stretches along the pull and thins across it, then swings back like gel
 * when let go. It is for buttons: the engine does it for glass whose view says `pull: true`
 * (GlassLayer does, so Button, Action Button and Button Group; `pull={false}` there keeps one in
 * its place), the innermost one under the press, by moving and stretching its host (CSS
 * `translate` and `scale`, content included). The control of a surface that opens (GlassPopup:
 * Select, Dropdown Menu, Popover, Menu) is a button too while it is shut, and opens when the press
 * is let go on it. No other glass is pulled, and `on: false` here turns it off everywhere. The motion and its numbers are those of Glass HQ's liquid-glass 0.0.2 (MIT,
 * https://github.com/Glass-HQ/liquid-glass). Read on every frame: do not tune them casually.
 */
const PULL = {
  on: true,
  /**
   * Glass whose longer side is at most this (px) is small: it follows the pointer from the point
   * it was pressed at. Larger glass moves only once the pointer is past its edge, by how far past.
   */
  smallUntil: 72,
  /** The furthest the pull moves small glass, px: `smallReach + smallReachPerPx × its longer side`. */
  smallReach: 4,
  smallReachPerPx: 0.15,
  /** The same for larger glass, `reachMax` at most. */
  reach: 3,
  reachPerPx: 0.04,
  reachMax: 10,
  /** How fast the band stiffens: 0.55 is a scroll view's. */
  resistance: 0.55,
  /** Following the pointer takes `follow + followPerPx × the longer side` seconds, without bounce (larger glass is heavier). */
  follow: 0.18,
  followPerPx: 5e-4,
  /** Let go: back to rest in about `release` seconds, overshooting like gel (`releaseBounce`: 0 = none, towards 1 = more). */
  release: 0.5,
  releaseBounce: 0.42,
  /**
   * The stretch along one axis: `stretch × the pull ÷ the glass's size that way`, plus
   * `stretchPerSpeed ×` the pull's own speed and `stretchPerDrift ×` the speed the glass's place
   * on the page moves at (px/s). Small glass stretches by `smallStretchMax` at most, larger by
   * `stretchMax`. Across, the glass thins by the square root of the stretch.
   */
  stretch: 0.5,
  stretchPerSpeed: 7e-5,
  stretchPerDrift: 5e-5,
  smallStretchMax: 0.2,
  stretchMax: 0.12,
  /** The drift speed is smoothed in at this rate while held, and dies out at `driftOut` (per second). */
  driftIn: 12,
  driftOut: 10,
}

/**
 * Cohesion: the glass of two buttons that come near each other melts into one body, as two drops
 * of liquid do. Within reach the sides that face each other lean out, nearer still a bridge forms
 * between them, and it thins and lets go as they part, whatever brings them together: a pull, a
 * swell, the layout. It is for buttons: the engine does it for glass whose view says
 * `button: true` (GlassLayer's, so Button, Action Button and Button Group). A surface (a card, a
 * menu, a lens) never melts, and a button never melts into glass it sits inside. Each canvas
 * draws its own side of the bridge, up to the line where the two glasses are as near, and across
 * the bridge they share their looks (bevel, bend, tint, shadow), so the line does not show (one
 * over the other, each casts its own shadow whole instead: the upper one's falls across the line). Joined,
 * the light of a press on one runs on into the other (`light` says how much of it), as far as it
 * reaches (GLOW and LIGHT, measured from where the press landed). The shape is a smooth union of
 * the glasses' distance fields, the fusion of Liquid Glass Studio (MIT,
 * https://github.com/iyinchao/liquid-glass-studio). `on: false` turns it off everywhere. Read on
 * every frame: do not tune them casually.
 */
const COHESION = {
  on: true,
  /**
   * How soft the bridge is: `reach ×` the shorter glass's height, between `reachMin` and
   * `reachMax` px. Two glasses begin to melt once the gap between them is under this (it eases in
   * until the gap is half of it), and join into one once the gap is under half of it.
   */
  reach: 1.2,
  reachMin: 2,
  reachMax: 6,
  /**
   * How much of the light of a press on one glass runs on into a glass it has melted into, once
   * the bridge between them has some body (0 = none: each keeps its own light; 1 = all of it, as
   * one body). Short of that, the light crosses only where the two meet.
   */
  light: 0.07,
  /** That light fades as it goes into the other glass, as a reflection would: it is down to a third this far from where the two meet (× that glass's half height). */
  lightFade: 1,
}

/** The bridge's softness between glass of this height (px) and glass as tall or taller (COHESION); 0 while it is off. */
function cohesionSoftness(height        ) {
  if (!COHESION.on) return 0
  return Math.min(Math.max(COHESION.reach * height, COHESION.reachMin), Math.max(COHESION.reachMin, COHESION.reachMax))
}

/**
 * Budding: a row of droplets let out of a body's end as one chain (GlassLayer with more than one
 * `data-glass-drop`; GlassSearch's layers). The body pulls back, and its end leaves the first
 * droplet behind where that one belongs: it swells there and pinches off. The others come out
 * of the first one's far side as one small string, and grow as they spread to their places,
 * letting go of each other on the way. Going back in is one quick motion (SPRINGS.budIn). Each
 * droplet's own element rides with it (GlassLayer writes where it is and how far out). These
 * values are the look: do not tune them casually.
 */
const BUD = {
  /**
   * The body has pulled back for this long (seconds) before the first droplet shows. The others
   * follow it together, `lead` later, each of them `stagger` after the one before: the first is
   * out and free of the body while the rest are still a small cluster at its end.
   */
  wait: 0.117,
  lead: 0.05,
  stagger: 0.02,
  /** Where the others start from: this share of the way from the first droplet's place to their own (0 = all out of the first, 1 = each in its place). */
  from: 0.5,
  /** A droplet's size as it comes out (× its own). It is full size this far along its way (0–1), each one after the first that much later. */
  seed: 0.35,
  grown: 0.55,
  grownStep: 0.05,
  /** The furthest a droplet swings past its place (× its way there). The canvas keeps room for it. */
  overshoot: 0.06,
  /** The bridge between a droplet and what it buds from: its softness at most, × the glass's height at rest. */
  softness: 0.26,
}

/**
 * Presses the kit sends itself: GlassPopup keeps a press that would open its surface and hands it
 * on when it is let go. Such a press is no pointer holding the glass: nothing is pulled or lit by
 * it, and no release follows it. Whoever dispatches one adds it here first.
 */
const HANDED_ON = new WeakSet       ()

/**
 * The kit's two tempos. `default`: every motion at the time it was made with. `quick`: the same
 * motions in less time, after Emil Kowalski's rules for interface motion: a list or a menu that opens
 * is in place within 2% by 250 ms and gone by 200 (closing a little faster than opening), a
 * disclosure by 300, a label that changes by 250. Only the time changes, never the shape. The page's tempo is `setGlassTempo`'s
 * (it also marks <html data-glass-tempo>); a component's `tempo` prop overrides it for that one.
 */

/** What `quick` plays the motions at. Popups: × their pace. Menu: its spring times (seconds). */
const QUICK = {
  /** The stretch (Select, Dropdown Menu): 2.12 × as fast opening (in place by 250 ms), 1.12 × closing (gone by 200 ms). */
  stretch: { open: 2.12, close: 1.12 },
  /** The morph (Popover, Dropdown Menu `over`): the way down included, in place by 250 ms; back in by 200 ms. */
  morph: { open: 3.4, close: 2.08 },
  /** The growing menu (Menu): MENU.open and MENU.close in place of Glass HQ's 0.42 and 0.32. */
  menu: { open: 0.4, close: 0.27 },
}
let tempoNow             = 'default'
const tempoListeners = new Set            ()
/** The page's tempo. */
const glassTempo = () => tempoNow
/** Sets the page's tempo, for every component that has no `tempo` of its own. */
function setGlassTempo(tempo            ) {
  tempoNow = tempo
  if (typeof document !== 'undefined') {
    if (tempo === 'quick') document.documentElement.dataset.glassTempo = 'quick'
    else delete document.documentElement.dataset.glassTempo
  }
  tempoListeners.forEach((l) => l())
}
/** Told whenever the page's tempo changes (for React: useGlassTempo in glass-layer.tsx). */
function onGlassTempo(listener            ) {
  tempoListeners.add(listener)
  return () => void tempoListeners.delete(listener)
}
/** A component's tempo: its own `tempo` prop, else the page's. */
const tempoOf = (own             ) => own ?? tempoNow
/**
 * The CSS times `quick` changes, as custom properties: a label or an icon that changes (GlassSwap,
 * Action Button's letters, a popup control's label). The nearest `data-glass-tempo` decides, so a
 * component's own `tempo` wins over the page's.
 */
const TEMPO_CSS = `[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`

/** A rubber band: a short pull follows almost one to one, a long one nears `limit` and never reaches it. */
function rubberBand(offset        , limit        , resistance = 0.55) {
  if (!(limit > 0)) return 0
  return Math.sign(offset) * limit * (1 - 1 / ((Math.abs(offset) * resistance) / limit + 1))
}

/**
 * The gooey popup: a surface (a list, a menu, a popover) that swells out of its anchor as one
 * body of glass, holds on by a neck that thins and snaps, and plays the same motion backwards to
 * close. Used by GlassPopup (`glass-popup.tsx`). These values are the look: do not tune them casually.
 */
const GOOEY = {
  /** How heavy the two halves are. Heavier glass is thrown less by a jolt and swings back slower. */
  weight: 6,
  /** The panel opening: speed, and damping (below 1 it overshoots as it lands). */
  openSpeed: 11,
  openDamping: 1,
  /** Closing replays the opening backwards, at closeSpeed / openSpeed × its pace (equal = the same pace). */
  closeSpeed: 26,
  /** The panel lets go of the trigger once it is this far open (0–1). */
  detachAt: 0.1,
  /** How fast the neck thins once it lets go (lower = a slower snap). */
  snapSpeed: 5.6,
  /** Bridge softness in px at full strength, and how far the panel leans back towards the trigger. */
  neckSoftness: 50,
  neckPull: 11,
  /** The jolt when the neck snaps: its strength, how fast it swings, how soon it dies out (higher = sooner). */
  kick: 6,
  recoilSpeed: 4,
  recoilDamping: 1,
  /** How far each half is thrown by a jolt, and how far the trigger sags while attached (px). */
  triggerJolt: 0,
  panelJolt: 0,
  triggerSag: 6,
  /** The list: how far open the panel is when the first option appears (0–1), the delay between options and each one's fade (seconds). */
  itemsAt: 0.85,
  itemsGap: 0.06,
  itemsFade: 0.22,
  /**
   * Small controls only: a single icon, or a label of about five letters (up to roughly twice as
   * wide as they are tall). The bridge is as wide as the whole control there, so it gets its own
   * softness in px (in place of neckSoftness), a fade of that softness towards the control's far
   * edge (0–1, and how far in it recovers, × the height) and a neck no thinner than this × the
   * height, at first and once it has gathered. Wider controls keep the values above.
   */
  smallNeckSoftness: 14,
  smallEdgeFade: 1,
  smallEdgeReach: 0.5,
  smallNeck: 0.6,
  smallNeckWide: 1.2,
}

/**
 * The morphing popup: a control that becomes its surface. The surface (Card's glass, as in the
 * gooey popup) comes out over the control itself: round all the way, a little past its own box,
 * then settled, while the control lets go of its label and its glass gives way to the card. The
 * surface's content comes into focus inside it as it grows. Closing is a calmer motion of its
 * own: the content goes first and the surface slides back into the control, slowing as it lands. Used by GlassPopup with `opening: 'morph'` (`glass-popup.tsx`). These values are the
 * look: do not tune them casually.
 */
const MORPH = {
  /** The side that grows the most: its speed, and damping (below 1 it lands past the surface and comes back). */
  openSpeed: 30,
  openDamping: 1,
  /** The other side follows on a slower spring with more bounce. */
  crossSpeed: 16,
  crossDamping: 0.58,
  /**
   * While the first side runs ahead of the other, the glass is this much thinner across (× how
   * far ahead, 0–1); as the other catches up and passes it, as much wider.
   */
  pinch: 0,
  /** Corners, frost and the content's focus follow at this speed, without a bounce. */
  calmSpeed: 12,
  /** Closing replays the opening backwards, at this × its pace. */
  closePace: 1.7,
  /** The control's label is gone once the surface is this far out (0–1). */
  labelOut: 0.02,
  /** The content fades in with the calm follow, and is fully visible once that is this far (0–1). */
  contentFade: 0.75,
  /** How soft the label gets as it goes, and the content as it starts (a blur, CSS px). */
  labelBlur: 0,
  contentBlur: 5.5,
  /** How much of the surface's growth the content takes: 1 = it is as small as the glass is, 0 = full size from the start, only cut to the glass. */
  zoom: 1,
  /**
   * Not gooey: the surface and the control are two shapes laid over each other, with a clean
   * edge where they meet. `gooey: 1` melts them there instead, by `softness` CSS px.
   */
  gooey: 0,
  softness: 40,
  /** How the surface starts, in the control's middle: 0 = a circle as tall as the control, 1 = the control's own box. */
  seed: 1,
  /** It stays round all the way until the calm follow is this far (0–1); its own corners come after. */
  cornersFrom: 0.3,
  /**
   * Its weight. At the press the control is thrown down (`kick`: how hard; `throw`: how far a
   * throw of 1 carries it, CSS px) and swings back at `swingSpeed`, dying out by `swingDamping`
   * (below 1 it swings to and fro). Heavier glass is thrown less and swings slower.
   */
  weight: 8,
  kick: 8,
  swingSpeed: 17.5,
  swingDamping: 0.6,
  throw: 80,
  /** The surface comes out this long after the press (seconds): the control is thrown first. */
  openDelay: 0.1,
  /**
   * The surface's way into place: as it grows it is carried up to `drop` CSS px above its place
   * (negative: below), and comes down `dropDelay` seconds after the press on a soft spring
   * (`dropSpeed`; `dropDamping` 1 = no bounce). 0 px = it grows where it is.
   */
  drop: 60,
  dropDelay: 0.2,
  dropSpeed: 9,
  dropDamping: 1,
  /** Asked to close, the surface stays as it is this long (seconds) before it goes back in. */
  closeDelay: 0,
  /**
   * `closeSoft: 1`: closing is a motion of its own (`0`: the opening played backwards). The
   * surface goes back into the control on one spring with no bounce (`closeSpeed`), slowing as it
   * lands, and the control stays still: it is not thrown, does not swell and does not light up. The content
   * does not wait for the glass: it is gone `closeFade` seconds after the close begins. A choice's
   * light comes into the control with the surface and narrows to `closeGlowReach` (× the control's
   * height) as it does, so it does not flood the control. `closeKick`:
   * with the opening played backwards, how much of the throw the control takes once the surface
   * is back in (× `kick`; 0 = it stays still).
   */
  closeSoft: 1,
  closeSpeed: 14,
  closeFade: 0.12,
  closeGlowReach: 1,
  closeKick: 1,
  /** The control's own glass (clear, lit) gives way to the card's between these two points of the calm follow (0–1). */
  frostFrom: 0,
  frostTo: 0.05,
}

/**
 * The growing popup: a control whose glass becomes its menu. The control's own outline is thrown
 * towards where the menu lies (below, above or beside it) and swells into it as it goes: the edge
 * that leads runs on one spring and the size on another, on each of the two axes, so the edge on
 * the control's side is carried along behind the body before it comes back to its place, and the
 * glass lands past the menu and settles. On the way it is a pill, round all the way, and takes
 * the menu's own corners once it is there. The control's label goes at once and its clear glass gives
 * way to the card's early on; the menu's content comes into focus
 * under the glass a little larger than it is, from the edge by the control, and settles to its
 * size. Closing, every spring runs back as one: the shape shrinks into the control, box to box.
 * A close that is interrupted carries on from where it is, at the speed it has. It takes no light
 * from a press (GLOW is not used here). Used by GlassPopup with `opening: 'grow'`
 * (`glass-popup.tsx`). The opening is the context menu of iOS 26, measured frame by frame on a
 * screen recording (the box of the glass, its corners and the size of the content on every frame
 * of five openings) and played over this menu's own time; the springs below are the fits. The
 * growing shape itself, and what lies on it, came with Glass HQ's liquid-glass 0.0.2 (MIT,
 * https://github.com/Glass-HQ/liquid-glass). These values are the look: do not tune them casually.
 */
const MENU = {
  /**
   * The pace of the opening, a spring's period in seconds (`open`) and its bounce: what lies on
   * the glass follows it (the label, the content, the frost, the corners). 0.94 settles in about
   * 0.59 s, as Popover's shape does.
   */
  open: 0.94,
  openBounce: 0.18,
  /** Closing: one spring for everything. 0.56 settles in about 0.42 s, as Popover's closing does. */
  close: 0.56,
  closeBounce: 0.1,
  /**
   * The shape, opening, along the way to the menu: the edge that leads (`reach`, a period in
   * seconds, and how far past the menu it lands, `reachBounce`) and the size (`size`,
   * `sizeBounce`). The size is there first and the edge lands past its place, so the whole body
   * is thrown past the menu and comes back.
   */
  reach: 0.43,
  reachBounce: 0.47,
  size: 0.33,
  sizeBounce: 0,
  /** The same across it: slower, and only a little past the menu. */
  reachAcross: 0.54,
  reachAcrossBounce: 0.28,
  sizeAcross: 0.58,
  sizeAcrossBounce: 0.2,
  /**
   * On the way the corners stay round: no tighter than `round` × the shape's shorter side (0.5: a
   * pill), until the pace is `roundFrom` of the way (0–1), easing to the menu's own corners by `roundUntil`.
   */
  round: 0.5,
  roundFrom: 0.55,
  roundUntil: 0.85,
  /** The control's label goes between these two points of the way (0–1), softening by `labelBlur` CSS px. */
  labelFrom: 0.01,
  labelTo: 0.12,
  labelBlur: 3,
  /** The menu's content shows between these two points, coming out of a blur of `contentBlur` CSS px (0 = none: the cheapest). */
  contentFrom: 0.3,
  contentTo: 0.7,
  /** Closing, the content does not wait for the glass: it is gone this long (seconds) after the close begins. */
  closeFade: 0.12,
  contentBlur: 8,
  /**
   * The content shows larger than it is by `contentZoom` (0.2: a fifth), from the edge by the
   * control, and is its own size by the end of the way; it starts to settle `contentZoomFrom` of the way along.
   */
  contentZoom: 0.22,
  contentZoomFrom: 0.45,
  /** The control's glass (clear, lit) gives way to the card's between these two points. */
  frostFrom: 0,
  frostTo: 0.3,
}

const lerp =(a        , b        , t        ) => a + (b - a) * t
const clamp = (v        , a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (a        , b        , v        ) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mixRgb = (a     , b     , t        )      => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const rgbCss = (c     ) => `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`

const isVisibleColor = (c        ) => !!c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c)

/** The colour an element sits on: the first ancestor with a painted background. */
function surfaceColorOf(el                )         {
  for (let a = el; a; a = a.parentElement) {
    const c = getComputedStyle(a).backgroundColor
    if (isVisibleColor(c)) return c
  }
  return getComputedStyle(document.documentElement).colorScheme.includes('dark') ? 'black' : 'white'
}

/** The lens is designed 120 units tall; every optic below is in those units. */
const DESIGN_HEIGHT = 120

/** The shader's uniforms for a row of droplets (GlassLens.droplets): four at most. */
const DROP_NAMES = ['uDrops[0]', 'uDrops[1]', 'uDrops[2]', 'uDrops[3]']

const VERTEX = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`

// Two pictures of the surroundings mixed into the one the glass reads (MIRROR.fade). uMix: where
// the old picture lies from the new one, in its own widths and heights, and how much of the new one.
const MIX = `#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize, uCenter, uHalf, uLightDir, uRoom;
uniform float uUnit, uDevicePx, uRadius, uBevel, uBodyX, uBand, uFieldRadius;
// The body's four corners, where they differ (GlassLens.corners): top left, top right, bottom
// right, bottom left. uCorners is their radius, uFieldCorners the radius the bend follows at each
// (as uRadius and uFieldRadius, which all four equal on every other glass).
uniform vec4 uCorners, uFieldCorners;
uniform vec3 uDrop;
// More droplets (GlassLens.droplets), four at most: centre, radius, bridge softness.
uniform vec4 uDrops[4];
uniform float uDropCount;
uniform vec4 uBlob;
uniform vec2 uBlobShape, uBlobNeck, uBlobFade;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uRimWidth, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset, uShadowFlush;
uniform float uLightMix, uEdgeClear;
uniform vec3 uSurface, uColor, uBorder;
uniform float uBorderWidth, uBorderAlpha;
// An outline (GlassLens.outline): its colour and opacity, and its width.
uniform vec4 uOutline;
uniform float uOutlineWidth;
uniform sampler2D uBack, uFront;
uniform float uTextured, uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift, uFrost, uFrostBlur, uFrostMix;
uniform float uFrostEdge, uSaturation, uBendCurve, uEdgeBand;
uniform vec2 uRadial;
uniform vec4 uBezel;
uniform float uBezelShine;
uniform vec4 uGlow;
uniform vec2 uGlowHalo;
uniform float uGlowBlob;
uniform vec4 uLight;
uniform vec4 uBlobMat;
uniform vec4 uBlobLine;
uniform vec4 uBlobLook;
// The frost of large glass, worked out beforehand at a fraction of the size (FROST_PASS in the
// engine). uFrostPass.x: 0 = no such picture, the frost is worked out here as ever; 1 = this draw
// is that picture; 2 = this draw reads it. Then how many pixels one of its texels covers each
// way, and 1 / (that x the picture's size), to find a pixel in it.
uniform sampler2D uFrostPic;
uniform vec4 uFrostPass;
// How many halvings smaller the picture of the page was painted (BACK_SKIP in the engine): its
// mip levels are read that many lower.
uniform float uBackSkip;
uniform float uCssPx;
uniform sampler2D uAround;
uniform vec4 uAroundBox;
uniform float uAroundScale, uReach;
uniform vec4 uMirror, uSeen;
uniform vec2 uBounce;
uniform float uFall, uSoft;
uniform vec2 uUnder;
// The glass this one melts into (COHESION), up to four, in this glass's design units. uNear: centre
// (from the lens centre) and half size. uNearShape: corner radius, the radius its bend follows (as
// uFieldRadius), the bridge's softness, bevel. What the two share across the bridge: uNearTint
// (tint colour and how much of it covers clear glass, or the colour of tinted glass), uNearLine
// (rim line colour and opacity), uNearLook (bend, 1 = clear, rim line width, cursor light angle),
// uNearShade (shadow, its softness and offset, its design unit in this glass's), uNearMirror (as
// uMirror.z, uReach and uSoft, and how much it mirrors, × this glass's) and the light of a press,
// uNearGlow and uNearLight (as uGlow and uLight).
// uNearPair: 1 = that glass's canvas lies over this one's; how joined the two are (0 = apart, 1 =
// the bridge between them has some body: the light of a press on either fills both).
uniform float uNearCount;
uniform vec4 uNear[4], uNearShape[4], uNearTint[4], uNearLine[4], uNearLook[4], uNearShade[4], uNearMirror[4], uNearGlow[4], uNearLight[4];
uniform vec2 uNearPair[4];
// How far the light of a press runs into the glass it reaches before it has faded (× its half height).
uniform float uNearFade;
out vec4 outColor;

// design units -> texture uv (textures are uploaded flipped: top row at v = 1)
vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  vec4 c = textureLod(uBack, st, max(lod - uBackSkip, 0.0));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// What surrounds the glass (GlassLens.reflection), at a point of the canvas in design units and
// blurred over spread. Where the picture is empty, or there is none, it is the surface colour.
vec3 around(vec2 d, float spread) {
  vec2 st = clamp((d - uAroundBox.xy) / uAroundBox.zw, vec2(0.002), vec2(0.998));
  vec4 c = textureLod(uAround, vec2(st.x, 1.0 - st.y), log2(max(spread * uAroundScale, 1.0)));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// Frosted glass: the backdrop under a gaussian blur of deviation sigma (design units),
// gathered from 32 taps on a golden-angle spiral out to 2.5 deviations. Each tap reads a
// mip about as wide as the gap between taps, so the frost stays smooth while the backdrop moves.
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
// The sharp bend: the backdrop at p pushed by bend, its colours split slightly.
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// The body: a rounded box with a radius of its own in each corner. (The four distances agree
// where the quadrants meet: away from a corner, a rounded box does not depend on its radius.)
float bodyRect(vec2 p, vec4 r) {
  return roundRect(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z));
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
// The glass shape: a pill body, smoothly unioned with a separating droplet.
float bodyShape(vec2 p) {
  float body = bodyRect(p - vec2(uBodyX, 0.0), uCorners);
  if (uDrop.y > 0.0) {
    float d = length(p - vec2(uDrop.x, 0.0)) - uDrop.y;
    float k = max(uDrop.z, 1e-3);
    float h = clamp(0.5 + 0.5 * (d - body) / k, 0.0, 1.0);
    body = mix(d, body, h) - k * h * (1.0 - h);
  }
  // A row of droplets: each melts into the body and the droplets before it, so they leave as a chain.
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uDropCount) break;
    body = melt(length(p - uDrops[i].xy) - uDrops[i].z, body, max(uDrops[i].w, 1e-3));
  }
  return body;
}
// ...and with the optional second box (uBlobShape.y = its bridge softness, 0 = none).
float blobSoft(vec2 p) {
  float k = uBlobShape.y;
  if (uBlobNeck.y > 0.0) {
    float n = (p.x - uBlobNeck.x) / uBlobNeck.y;
    // A peaked falloff: as the softness drops, the bridge thins into a thread before it breaks.
    k *= exp(0.2 - sqrt(n * n + 0.04));
  }
  // On a small body the bridge belongs to the side that faces the second box: towards the far
  // edge the softness fades out (uBlobFade: how much, and how far in), or it raises a ridge there.
  if (uBlobFade.x > 0.0) {
    float back = smoothstep(-uHalf.y, -uHalf.y + 2.0 * uHalf.y * max(uBlobFade.y, 0.01), p.y * sign(uBlob.y));
    k *= mix(1.0, back, uBlobFade.x);
  }
  return max(k, 1e-3);
}
// The glass's own shape: the body, its droplet and its blob.
float selfShape(vec2 p) {
  float s = bodyShape(p);
  if (uBlobShape.y <= 0.0) return s;
  return melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), s, blobSoft(p));
}
// A glass this one melts into (COHESION): a rounded box.
float nearBox(int i, vec2 p) {
  return roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
}
// The shape: its own, melted into every glass within reach.
float shape(vec2 p) {
  float s = selfShape(p);
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    s = melt(nearBox(i, p), s, max(uNearShape[i].z, 1e-3));
  }
  return s;
}
// What casts the drop shadow: the body alone once a blob has a glass of its own.
float caster(vec2 p) {
  return uBlobShape.y > 0.0 && uBlobLine.z > 0.5 ? bodyShape(p) : shape(p);
}
// The body with corners at least as round as the bend is deep (see uBand in main).
float field(vec2 p) {
  float f = bodyRect(p - vec2(uBodyX, 0.0), uFieldCorners);
  if (uBlobShape.y > 0.0) f = melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), f, blobSoft(p));
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    f = melt(roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].y), f, max(uNearShape[i].z, 1e-3));
  }
  return f;
}
// The reference darkens linear colour; on sRGB values the same factor is k^(1/2.2).
float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}
// Radial bend (the SVG card's): towards the centre, strongest at the rim, fading over the
// half size. uRadial is the full bend per axis (design units); uEdgeBand / 0.35 = bendDepth.
float radialRatio(float d) {
  return clamp(1.0 - abs(d) / (min(uHalf.x, uHalf.y) * uEdgeBand / 0.35), 0.0, 1.0);
}
// d = shape(q): the caller has it already.
vec2 radialBend(vec2 q, float d) {
  vec2 c = q - vec2(uBodyX, 0.0);
  float k = pow(radialRatio(d), uBendCurve) * smoothstep(1.5 * uCssPx, -0.5 * uCssPx, d);
  return -c / max(length(c), 1e-4) * k * uRadial;
}
// Frost after the bend: every tap is bent on its own, and taps outside the glass are left
// out (the SVG filter saw nothing beyond the card), so the rim keeps its colour.
vec3 frostedRadial(vec2 q, float dq, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    vec2 t = q + r * vec2(cos(a), sin(a));
    // One shape per tap: it masks the tap and bends it.
    float dt = shape(t);
    float w = exp(-0.5 * r * r / (sigma * sigma)) * step(dt, 0.0);
    sum += backdrop(toUv(uCenter + t + radialBend(t, dt)), lod) * w;
    total += w;
  }
  return total > 1e-4 ? sum / total : backdrop(toUv(uCenter + q + radialBend(q, dq)), lod);
}
// How much of the frost this deep in the glass is read from the picture (0 = worked out here).
// Within four of the picture's texels of the rim it is worked out in full: it changes too fast
// there for a smaller picture. The picture fades in over the inner half of that band.
float frostDeep(float d) {
  if (uFrostPass.x < 1.5) return 0.0;
  float band = 4.0 * uFrostPass.y * uDevicePx;
  return 1.0 - smoothstep(-band, -0.5 * band, d);
}
vec3 frostPicture() {
  return texture(uFrostPic, gl_FragCoord.xy * uFrostPass.zw).rgb;
}

void main() {
  // The frost's own pass draws one texel for every uFrostPass.y pixels each way, and a little
  // past the rim, so that a pixel on the rim finds its neighbours in the picture.
  bool pre = uFrostPass.x > 0.5 && uFrostPass.x < 1.5;
  vec2 fc = pre ? gl_FragCoord.xy * uFrostPass.y : gl_FragCoord.xy;
  float frostReach = pre ? 1.0 + 2.0 * uFrostPass.y * uDevicePx : 1.0;
  vec2 px = vec2(fc.x, uSize.y - fc.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);

  // Melted into other glass (COHESION), both canvases draw one body: each its own side of the line
  // where the two glasses are as near (side: how much nearer the nearest neighbour is here). What
  // the look depends on is shared across the bridge: a neighbour takes r / (1 + Σ r) of it, none
  // deep in this glass, half on that line, all of it deep in its own glass. Both canvases work out
  // the same values on the line, so it does not show. Without neighbours, each is this glass's own.
  float side = -1.0;
  float share = 1.0;
  float mine = dist;
  float nearTotal = 1.0;
  float nearT[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float nearD[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float scale = 1.0;
  float bevel = uBevel;
  float refract = uRefract;
  float blurShift = uBlurShift;
  float shadowAmount = uShadow;
  float shadowSoft = uShadowSoft;
  float shadowOffset = uShadowOffset;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;
  float ly = local.y;
  vec2 lightDir = uLightDir;
  vec3 lineColor = uBorder;
  float lineAlpha = step(1e-4, uBorderWidth) * uBorderAlpha;
  float lineWidth = uBorderWidth;
  vec3 mirrorShape = vec3(uMirror.z, uReach, uSoft);
  float glowNear = 0.0;
  float lightNear = 0.0;
  float ownLight = 1.0;
  if (uNearCount > 0.0) {
    mine = selfShape(local);
    float nearest = 1e9;
    float sumScale = 1.0;
    float sumBevel = uBevel;
    float sumRefract = uRefract;
    vec3 sumShadow = vec3(uShadow, uShadowSoft, uShadowOffset);
    vec3 sumPlace = vec3(ny, nx, ly);
    vec2 sumDir = uLightDir;
    vec3 sumLine = uBorder * lineAlpha;
    float sumAlpha = lineAlpha;
    float sumWidth = uBorderWidth * lineAlpha;
    vec3 sumMirror = mirrorShape;
    float apartAll = 0.0;
    float glowJoined = 0.0;
    float lightJoined = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float d = nearBox(i, local);
      nearD[i] = d;
      nearest = min(nearest, d);
      // How far this point has gone over to the neighbour: 0 to 1 across the bridge's softness.
      float t = clamp(0.5 + (mine - d) / max(uNearShape[i].z, 1e-3), 0.0, 1.0);
      nearT[i] = t;
      float r = t / max(1.0 - t, 1e-4);
      nearTotal += r;
      vec4 n = uNear[i];
      sumScale += r * uNearShade[i].w;
      sumBevel += r * uNearShape[i].w;
      sumRefract += r * uNearLook[i].x;
      sumShadow += r * uNearShade[i].xyz;
      sumPlace += r * vec3((local.y - n.y) / n.w, (local.x - n.x) / n.z, local.y - n.y);
      sumDir += r * vec2(cos(uNearLook[i].w), sin(uNearLook[i].w));
      float a = uNearLine[i].w;
      sumLine += r * a * uNearLine[i].rgb;
      sumAlpha += r * a;
      sumWidth += r * a * uNearLook[i].z;
      sumMirror += r * uNearMirror[i].xyz;
      // The light of a press on either glass: shared like the rest while they are apart, and all of
      // it everywhere once they are joined, so it runs on through the whole body.
      // ...fading as it goes deeper into this glass from the line between them, as a reflection would.
      float join = uNearPair[i].y * exp(-max(d - mine, 0.0) / max(uHalf.y * uNearFade, 0.5));
      float apart = r * (1.0 - join);
      apartAll += apart;
      vec2 gd = (local - uNearGlow[i].xy) / max(uNearGlow[i].z, 1.0);
      float glow = uNearGlow[i].w * exp(-dot(gd, gd));
      float light = uNearLight[i].w * max(1.0 - length(local - uNearLight[i].xy) / max(uNearLight[i].z, 1e-3), 0.0);
      glowNear += apart * glow;
      lightNear += apart * light;
      glowJoined += join * glow;
      lightJoined += join * light;
    }
    side = mine - nearest;
    share = clamp(0.5 - side / (4.0 * uDevicePx), 0.0, 1.0);
    // Lengths built into the look (in design units) follow the shared design unit.
    scale = sumScale / nearTotal;
    bevel = sumBevel / nearTotal;
    refract = sumRefract / nearTotal;
    blurShift = uBlurShift + log2(max(scale, 1e-3));
    shadowAmount = sumShadow.x / nearTotal;
    shadowSoft = sumShadow.y / nearTotal;
    shadowOffset = sumShadow.z / nearTotal;
    ny = sumPlace.x / nearTotal;
    nx = sumPlace.y / nearTotal;
    ly = sumPlace.z / nearTotal;
    if (dot(sumDir, sumDir) > 1e-6) lightDir = normalize(sumDir);
    lineAlpha = sumAlpha / nearTotal;
    if (sumAlpha > 1e-4) {
      lineColor = sumLine / sumAlpha;
      lineWidth = sumWidth / sumAlpha;
    }
    mirrorShape = sumMirror / nearTotal;
    glowNear = glowNear / nearTotal + glowJoined;
    lightNear = lightNear / nearTotal + lightJoined;
    ownLight = 1.0 - apartAll / nearTotal;
  }

  // Drop shadow: tight + ambient, kept near the glass, faded before the canvas edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  // (uShadowFlush: the shadow is whole from the edge on, with no lighter band between it and the glass.)
  float outside = mix(smoothstep(-4.0 * scale, 14.0 * scale, dist), 1.0, uShadowFlush);
  float near = 1.0 - smoothstep(-6.0 * scale, shadowSoft, caster(local - vec2(0.0, shadowOffset)));
  float far = 1.0 - smoothstep(-10.0 * scale, shadowSoft * 1.5, caster(local - vec2(0.0, shadowOffset * 1.6)));
  // (uRoom: what the canvas keeps at its sides and top for the glass alone. The shadow ends before it.)
  float border = min(min(px.x - uRoom.x, px.y - uRoom.y), min(uSize.x - px.x - uRoom.x, uSize.y - px.y));
  float sh = clamp((near + far) * shadowAmount * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
  // One glass over the other, the upper one's shadow falls across the line between the two, onto
  // the lower one's side, and the shared place (ny) there says "above my middle: no shadow": the
  // shadow would stop at the line. So stacked glasses each cast their own shadow whole, on both
  // sides of the line, as two that have not melted do (see share below). stacked: 0 for glasses
  // side by side, where nothing of this is done, to 1 for one right over the other.
  float stacked = 0.0;
  if (uNearCount > 0.0) {
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      vec4 n = uNear[i];
      float gapX = abs(n.x - uBodyX) - uHalf.x - n.z;
      float gapY = abs(n.y) - uHalf.y - n.w;
      stacked = max(stacked, smoothstep(0.0, 1.0, (gapY - gapX) / max(min(uHalf.y, n.w), 1e-3)));
    }
    if (stacked > 0.0) {
      bool alone = uBlobShape.y > 0.0 && uBlobLine.z > 0.5;
      vec2 nearAt = local - vec2(0.0, uShadowOffset);
      vec2 farAt = local - vec2(0.0, uShadowOffset * 1.6);
      float ownNear = 1.0 - smoothstep(-6.0, uShadowSoft, alone ? bodyShape(nearAt) : selfShape(nearAt));
      float ownFar = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, alone ? bodyShape(farAt) : selfShape(farAt));
      float ownFade = smoothstep(-0.1, 0.9, local.y / uHalf.y) * 0.92 + 0.08;
      float ownOutside = mix(smoothstep(-4.0, 14.0, mine), 1.0, uShadowFlush);
      float own = clamp((ownNear + ownFar) * uShadow * ownFade * ownOutside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
      sh = mix(sh, own, stacked);
    }
  }
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  // Glow (see below): its strength here. It stays inside the glass unless a halo is asked for
  // (uGlowHalo: 1 = around the body, 2 = around the blob; and how much).
  float glowAt = 0.0;
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    glowAt = uGlow.w * exp(-dot(gd, gd));
    if (uGlowHalo.x > 0.5) {
      // Past that edge it brightens the page the same way: the page's own colour at its
      // brightest, laid over just thick enough to lift the surface colour to L^(1 / (1 + halo)).
      float edgeDist = uGlowHalo.x > 1.5 ? roundRect(local - uBlob.xy, uBlob.zw, uBlobShape.x) : bodyRect(local - vec2(uBodyX, 0.0), uCorners);
      float halo = glowAt * uGlowHalo.y * exp(-max(edgeDist, 0.0) / 28.0) * smoothstep(0.0, 14.0, border);
      float pageL = max(dot(uSurface, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      float pageMax = max(max(uSurface.r, uSurface.g), uSurface.b);
      float cover = clamp((pow(pageL, 1.0 / (1.0 + halo)) / pageL - 1.0) * pageMax / max(1.0 - pageMax, 1e-3), 0.0, 1.0);
      outsideCol = vec4(uSurface / max(pageMax, 1e-3) * cover, cover + outsideCol.a * (1.0 - cover));
    }
  }

  // Outside the glass the shadow (and the halo) is the whole pixel: about half of every canvas
  // stops here, before the bevel, the bend and the light are worked out.
  float aa = max(fwidth(dist), 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  // Past the line, the neighbour's own canvas draws the body: here only this glass's share of the
  // shadow the two cast together. Along the line the two canvases cross-fade over a few px: the
  // one beneath draws its glass a little past the line, and the one above fades in over it, so
  // what little the two pictures differ by (each blurs its own picture of the page) does not show
  // as a line. cover: how much of the glass this canvas draws here.
  float cover = 1.0;
  if (uNearCount > 0.0) {
    // (Stacked, each casts its own shadow on both sides: see stacked above.)
    outsideCol *= stacked > 0.0 ? mix(share, 1.0, stacked) : share;
    float fade = 4.0 * uCssPx;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float s = mine - nearD[i];
      if (uNearPair[i].x > 0.5) cover *= step(s, fade + 2.0 * uDevicePx);
      else cover *= smoothstep(fade, -fade, s);
    }
    if (cover <= 0.0 && !pre) {
      outColor = outsideCol * (1.0 - mask);
      return;
    }
  }
  if (mask <= 0.0 && !pre) {
    outColor = outsideCol;
    return;
  }

  // The lighting belongs to the body. A melted blob takes none of it (no reflection, inner
  // shading, rim light or caustic): its face stays flat, and the light fades out where it begins.
  float lit = 1.0;
  if (uBlobShape.y > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, bodyRect(local - vec2(uBodyX, 0.0), uCorners));
  // A blob with a glass of its own: its tint, frost and bend take over where the light leaves.
  float own = (1.0 - lit) * uBlobLine.z;
  float frostCover = mix(uFrost, uBlobMat.x, own);
  float frostBlur = mix(uFrostBlur, uBlobMat.y, own);
  float bendCurve = mix(uBendCurve, uBlobMat.z, own);
  float edgeBand = mix(uEdgeBand, uBlobMat.w, own);

  // Surface normal from the bevel height field.
  float e = 1.25 * scale;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0 * scale, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * edgeBand, -dist);
  vec2 dir = normalize(vec2(shape(local + vec2(e, 0.0)) - dist, shape(local + vec2(0.0, e)) - dist) + 1e-6);

  vec3 glass;
  if (uTextured > 0.5 && uBezel.x > 0.0) {
    // Bezel bend (Glisse's optics, MIT). uBezel: the bevel's width, the pull at the very edge
    // (design units), the zoom, and how far apart the colours are read along the pull.
    // The way in from the rim turns smoothly round each corner: that of a shape whose corners
    // are at least as round as the bevel is wide (the field; see uFieldRadius).
    float fd = field(local);
    vec2 way = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
    float x = clamp(-dist / uBezel.x, 0.0, 1.0);
    float pull = uBezel.y * (1.0 - sqrt((2.0 - x) * x));
    vec2 middle = uCenter + vec2(uBodyX, 0.0);
    vec2 base = middle + (local - vec2(uBodyX, 0.0)) / uBezel.z - way * pull;
    vec2 spread = way * pull * uBezel.w;
    // (Read apart by under a fifth of a device px, the colours are one reading.)
    bool split = dot(spread, spread) * uUnit * uUnit >= 0.04;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted: each colour gathers its own patch, where the weight of its readings lies.
      // (Deep in large glass it is read from the frost's own picture, as on every other bend.)
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) {
        vec3 here = split
          ? vec3(frosted(base + spread * 0.7778, frostBlur).r, frosted(base, frostBlur).g, frosted(base - spread * 0.7778, frostBlur).b)
          : frosted(base, frostBlur);
        frost = mix(here, frost, deep);
      }
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = frost;
    } else if (split) {
      // Seven readings along the bend: red weighted to the far end, blue to the near, green
      // between, each as soft as the readings are apart, so the colours run into each other.
      float wide = max(log2(max(length(spread) * uUnit / 3.0, 1.0)), 0.0);
      vec3 a = backdrop(toUv(base + spread), wide);
      vec3 b = backdrop(toUv(base + spread * 0.6667), wide);
      vec3 c = backdrop(toUv(base + spread * 0.3333), wide);
      vec3 d = backdrop(toUv(base), wide);
      vec3 f = backdrop(toUv(base - spread * 0.3333), wide);
      vec3 g = backdrop(toUv(base - spread * 0.6667), wide);
      vec3 k = backdrop(toUv(base - spread), wide);
      glass = vec3(
        (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
        (b.g * 0.3333 + c.g * 0.6667 + d.g + f.g * 0.6667 + g.g * 0.3333) / 3.0,
        (f.b * 0.3333 + g.b * 0.6667 + k.b) * 0.5);
    } else {
      glass = backdrop(toUv(base), 0.0);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5 && (uRadial.x > 0.0 || uRadial.y > 0.0)) {
    // Radial bend, then frost: the old SVG card's rim.
    float ratio = radialRatio(dist);
    float sharpLod = max(uBlurShift, 0.0);
    if (uFrostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frostedRadial(local, dist, uFrostBlur * mix(1.0, uFrostEdge, pow(ratio, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod), frost, uFrostMix) : frost;
    } else {
      glass = bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5) {
    // Refraction: magnify the middle, bend inwards at the rim, split colours slightly.
    // A lens with square corners (uBand > 0) bends deeper than its corner radius. The
    // bend then follows a shape whose corners are at least that round: on the real
    // shape its direction would break along the diagonals. Mask and light keep the real shape.
    float bendEdge = edge;
    vec2 bendDir = dir;
    if (uBand > 0.0) {
      float fd = field(local);
      bendDir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
      bendEdge = 1.0 - smoothstep(0.0, uBand, -fd);
    }
    vec2 magnified = local / (uMag * h + 1.0);
    vec2 bend = -bendDir * refract * pow(bendEdge, bendCurve);
    float split = uDisp * 0.35 * (1.0 - own);
    float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + blurShift, 0.0);
    vec2 at = uCenter + magnified;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted (inside the glass only: outside, nothing of it shows). The frost hides the
      // colour split, so one bent point is enough; uFrostMix lets the sharp bend show through.
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frosted(at + bend, frostBlur * mix(1.0, uFrostEdge, pow(bendEdge, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(at, bend, split, lod), frost, uFrostMix) : frost;
    } else {
      glass = bent(at, bend, split, lod);
    }
    // Vibrancy: what shows through, more (or less) saturated; a blob's own glass has its own.
    float vivid = mix(uSaturation, uBlobLook.w, own);
    if (vivid != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, vivid), 0.0);
  } else {
    // Tinted glass: its own colour in the middle, thinning towards the rim.
    glass = mix(uSurface, uColor, 1.0 - edge * uEdgeClear);
  }

  // (The frost's own pass ends here: where there is no frost, its picture is empty.)
  if (pre) {
    outColor = vec4(0.0);
    return;
  }

  // Top reflection.
  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  vec3 topDim = dim(1.0 - vec3(1.0, 1.0, 0.72) * top);
  glass *= topDim;
  vec3 seenThrough = glass;

  // Frosted resting state: a still lens is the flat highlight colour.
  glass = mix(glass, mix(uColor, uBlobLook.rgb, own), frostCover * step(0.5, uTextured));
  // Melted into a neighbour (COHESION), the glass turns into that one's tint or colour across the
  // bridge. Clear glass beside tinted turns all the way by the line, for the tinted side cannot
  // draw what lies behind: that one keeps its own look, and the clear side meets it there.
  float mirrorShare = 1.0;
  if (uNearCount > 0.0) {
    vec3 sumLook = glass;
    float sumW = 1.0;
    float sumMirrors = 1.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      bool clearNear = uNearLook[i].y > 0.5;
      float t = clearNear == (uTextured > 0.5) ? nearT[i] : (clearNear ? 0.0 : min(1.0, 2.0 * nearT[i]));
      float w = t / max(1.0 - t, 1e-4);
      vec3 look = clearNear ? mix(seenThrough, uNearTint[i].rgb, uNearTint[i].a) : mix(uSurface, uNearTint[i].rgb, 1.0 - edge * uEdgeClear) * topDim;
      sumLook += w * look;
      sumW += w;
      sumMirrors += w * uNearMirror[i].w;
    }
    glass = sumLook / sumW;
    // What it mirrors is shared the same way: towards tinted glass, which mirrors nothing, it fades
    // out. Each canvas mirrors its own picture of the surroundings, so the mirror fades out across
    // the bridge too, to nothing on the line: the middle of one body mirrors nothing anyway.
    mirrorShare = sumMirrors / sumW;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      mirrorShare *= 1.0 - 4.0 * nearT[i] * (1.0 - nearT[i]);
    }
  }

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  // Rim light + fresnel; leans a little towards the cursor when there is one.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, scale) * uRimWidth;
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(ly / (30.0 * scale)) * (ly / (30.0 * scale)));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55;
  float lightCos = dot(dir, lightDir);
  float facing = clamp(lightCos, 0.0, 1.0);
  float away = clamp(-lightCos, 0.0, 1.0);
  float aimed = facing * facing * 0.9 + away * away * 0.55;
  float lean = uLightMix * 0.4;
  float rimDir = mix(studio, aimed, lean);
  float front = mix(right, facing, lean);
  float back = mix(left, away, lean);
  // What this point of the glass mirrors. The bevel is a curved mirror: its very edge looks far
  // out, the way the rim faces there, and the look shortens with depth, down to nothing at the
  // band's inner end (uMirror.z). So a neighbour's picture is squeezed into the rim, deepest
  // where it is nearest and thinner as the rim turns away from it: a crescent on a round glass,
  // on a pill a band that tapers round the ends. Each point gathers a soft patch of the
  // surroundings (uSoft wide) at three places along its look, so the picture has no hard edge.
  // What the glass lies on is gathered the same way on the rim's inner side, as far in as the
  // look goes out (no further than the glass's shorter half): the mirror shows what differs from
  // that, so a picture the glass lies on is not taken for a neighbour. It counts once it differs
  // from the page's surface by more than a neighbour's colour can reach in through those soft
  // patches (uUnder: from where, and where in full): on a plain page it is the surface itself.
  float into = clamp(-dist / mirrorShape.x, 0.0, 1.0);
  float look = mirrorShape.y * (1.0 - into);
  vec2 rimAt = uCenter + local - dir * dist;
  vec2 across = vec2(-dir.y, dir.x) * mirrorShape.z * 0.7;
  bool mirrors = uMirror.x + uMirror.y > 0.0 && into < 1.0;
  float inside = min(uHalf.x, uHalf.y);
  vec3 seen = vec3(0.0);
  vec3 under = mirrors ? vec3(0.0) : uSurface;
  for (int i = 0; i < 3; i++) {
    float ahead = look * (0.4 + 0.3 * float(i));
    vec2 at = rimAt + dir * ahead;
    seen += (around(at, mirrorShape.z) * 0.4 + around(at + across, mirrorShape.z) * 0.3 + around(at - across, mirrorShape.z) * 0.3) * uSeen[i];
    if (mirrors) {
      vec2 below = rimAt - dir * min(ahead, inside);
      under += (around(below, mirrorShape.z) * 0.4 + around(below + across, mirrorShape.z) * 0.3 + around(below - across, mirrorShape.z) * 0.3) * uSeen[i];
    }
  }
  vec3 lies = abs(under - uSurface);
  under = mix(uSurface, under, smoothstep(uUnder.x, uUnder.y, max(max(lies.r, lies.g), lies.b)));
  // The light is white where it lands; the far side and the bottom are lit by what bounces back
  // from the surroundings, and take their colour (white from anything dark or grey).
  float seenMax = max(max(seen.r, seen.g), seen.b);
  vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * uBounce.y);
  vec3 rimCol = mix(vec3(1.0), bounce, down * 0.6);
  rimCol = mix(rimCol, bounce * uBounce.x, back * 0.85);
  glass += rimCol * (rimLine * rimDir * uRim + fresnel * front * uFresnel * step(0.001, uRim)) * lit;

  // Reflection: the rim mirrors what differs from what the glass lies on (the page's surface, or
  // the picture under it). A neighbour of another colour shows on the rim that faces it; a darker
  // one dims it a little. What lies under the glass itself shows through it and is mirrored
  // nowhere: the tint covers the glass to its edge.
  // (uMirror: on the line, in the band inside it, that band's depth, the dimming. uSeen.w: the gain.)
  // much: how far what is seen differs from what is under; hue: that difference at full strength.
  vec3 differs = (seen - under) * uSeen.w;
  float much = max(max(abs(differs.r), abs(differs.g)), abs(differs.b));
  vec3 hue = differs / max(much, 1e-4);
  much = min(much, 1.0);
  // On the rim it is the rim light's own line, no thicker; the band begins inside that line.
  float band = pow(1.0 - into, uFall) * uMirror.y * smoothstep(0.0, rimW * 1.8, -dist);
  float mirror = min(lit * max(rimLine * uMirror.x, band), 1.0) * much * mirrorShare;
  // What it lacks of the colour under the glass is taken out of the glass; then the glass is
  // lifted towards the neighbour's colour: dark glass mirrors it on any page.
  glass *= 1.0 - max(-hue, 0.0) * mirror * uMirror.w;
  glass += max(clamp(under + hue, 0.0, 1.0) - glass, 0.0) * mirror;

  // Glow: light let in at one point, fading smoothly with distance. It brightens whatever glass
  // is near, evenly from the middle to the rim, a melted blob included (the halo is above),
  // unless the light is kept to the body (uGlowBlob: how much of it the blob takes).
  // Melted, the light of a press on a neighbour runs on into this side of the bridge.
  float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float glowHere = glowAt * mix(uGlowBlob, 1.0, lit);
  if (uNearCount > 0.0) glowHere = glowHere * ownLight + glowNear;
  glass *= pow(glassL, 1.0 / (1.0 + glowHere)) / glassL;

  // Pointer light (LIGHT): white laid over the glass, strongest where the press landed and falling
  // off evenly to nothing at its radius. (uLight: its centre, its radius, how white.)
  float white = uLight.w > 0.0 ? uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0) : 0.0;
  if (uNearCount > 0.0) white = white * ownLight + lightNear;
  if (white > 0.0) glass = mix(glass, vec3(1.0), min(white, 1.0));

  // Caustic: warm light gathering inside the bottom edge.
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  // Bordered body (outline buttons): a flat line just inside the edge.
  glass = mix(glass, lineColor, smoothstep(-lineWidth - aa, -lineWidth + aa, dist) * lineAlpha);
  // An outline on the very edge, over that line: what is left of the line shows just inside it.
  if (uOutlineWidth > 0.0) glass = mix(glass, uOutline.rgb, smoothstep(-uOutlineWidth - aa, -uOutlineWidth + aa, dist) * uOutline.a);
  // The light on a bezel's rim (Glisse's, as iOS draws it): a line brightest at the very edge
  // and gone 1.22px in, slightly bowed. A light from the upper left lights the left side and the
  // top, its echo the right side and the bottom; it fades out over the corners between and is a
  // little wider on the two it faces.
  if (uBezelShine > 0.0) {
    float toLight = abs(dir.x + dir.y);
    float along = max(-dist, 0.0) / (1.22 * uCssPx * sqrt(max(1.0, toLight)));
    if (along < 1.0) glass = mix(glass, vec3(1.0), uBezelShine * pow(min(1.0, toLight), 1.5) * (1.0 - pow(along, 1.5)));
  }
  // ...and the line of a blob with its own glass, in its own shade.
  glass = mix(glass, vec3(uBlobLine.w), smoothstep(-uBlobLine.x - aa, -uBlobLine.x + aa, dist) * uBlobLine.y * own);
  vec4 col = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask * cover);
  // Front layer (selected labels) sits on the frosted pill and fades as the lens clears.
  vec4 fg = texture(uFront, gl_FragCoord.xy / uSize) * mask * cover * uFrost * step(0.5, uTextured);
  outColor = fg + col * (1.0 - fg.a);
}
`

function createEngine()                     {
  const glCanvas = document.createElement('canvas')
  const gl = glCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return null
  const compile = (type        , src        ) => {
    const s = gl.createShader(type)
    if (!s) return null
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return s
  }
  const vs = compile(gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  if (!vs || !fs || !program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  // A shader's own status is asked for only when linking fails: every such question waits for
  // the GPU, and a program that linked has answered it.
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    for (const s of [vs, fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('[liquid-glass] shader failed to compile', gl.getShaderInfoLog(s))
    return null
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const attr = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(attr)
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0)

  // Shared canvases for textured lenses: what lies beneath, and what rides on top.
  // Each view keeps its own pair of textures, so a frame that only moves the light re-uses them.
  const layer = () => {
    const canvas = document.createElement('canvas')
    return { canvas, ctx: canvas.getContext('2d') }
  }
  const filters = (mipmapped         ) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  }
  const texture = (mipmapped         ) => {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    filters(mipmapped)
    if (mipmapped) gl.generateMipmap(gl.TEXTURE_2D)
    return tex
  }
  /** A picture on the GPU, and the size its storage was made for (0 = none yet). */

  /** A part of a picture, in its px, the top row first. */

  /** The part to upload, copied out of its canvas pixel for pixel (see `upload`). */
  const strip = layer()
  /** Binds a picture on the texture unit that is active, with storage for this size: true when that storage is new (and empty). */
  const room = (to         , w        , h        , mipmapped         ) => {
    if (to.tex && to.w === w && to.h === h) {
      gl.bindTexture(gl.TEXTURE_2D, to.tex)
      return false
    }
    if (to.tex) gl.deleteTexture(to.tex)
    to.tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, to.tex)
    filters(mipmapped)
    gl.texStorage2D(gl.TEXTURE_2D, mipmapped ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h)
    to.w = w
    to.h = h
    return true
  }
  /**
   * Puts a canvas into a picture, on the texture unit that is active. Its storage is made once
   * for a size (with every mip level, where the picture is seen blurred) and a canvas of that size
   * is then written into it in place: asking for a new image on every upload makes the GPU give
   * the texture new storage each time.
   * With `part`, only that part of the canvas is written, once the storage is there: the part it
   * wrote is returned, null for all of it. (The part is copied into a canvas of its own size and
   * that one is uploaded: browsers do not agree on which part of a canvas a sub-rectangle upload
   * takes once it is flipped, as these are.)
   */
  const upload = (to         , from                   , mipmapped         , part              )              => {
    const w = from.width
    const h = from.height
    if (room(to, w, h, mipmapped)) part = null
    if (part && strip.ctx) {
      // The canvas it is copied into only grows (a canvas given a new size is made anew): a part
      // smaller than it is widened to its size, more of the picture and never less.
      const sw = Math.min(w, Math.max(strip.canvas.width, part.w))
      const sh = Math.min(h, Math.max(strip.canvas.height, part.h))
      if (strip.canvas.width !== sw || strip.canvas.height !== sh) {
        strip.canvas.width = sw
        strip.canvas.height = sh
      }
      part = { x: Math.min(part.x, w - sw), y: Math.min(part.y, h - sh), w: sw, h: sh }
      const c = strip.ctx
      c.globalCompositeOperation = 'copy'
      c.imageSmoothingEnabled = false
      c.drawImage(from, part.x, part.y, part.w, part.h, 0, 0, part.w, part.h)
      // Flipped, the part's bottom row lands as many rows up as there are beneath it.
      gl.texSubImage2D(gl.TEXTURE_2D, 0, part.x, h - part.y - part.h, gl.RGBA, gl.UNSIGNED_BYTE, strip.canvas)
    } else {
      part = null
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from)
    }
    if (mipmapped) gl.generateMipmap(gl.TEXTURE_2D)
    return part ?? null
  }
  const back = layer()
  const front = layer()
  if (!back.ctx || !front.ctx) return null
  // The pair is kept per size, for the sizes last drawn: one pair sized to every view in turn was
  // given a new backing store for each of them, on every frame. The front canvas is made when a
  // painter first asks for one.


  const LAYER_SIZES = 12
  const layersOf = new Map                ()
  let layerUse = 0
  const sized = (w        , h        ) => {
    const l = layer()
    l.canvas.width = w
    l.canvas.height = h
    return l
  }
  const layersFor = (w        , h        , fw        , fh        ) => {
    const key = `${w}x${h}|${fw}x${fh}`
    let l = layersOf.get(key)
    if (!l) {
      if (layersOf.size >= LAYER_SIZES) {
        // The size drawn longest ago gives its canvases back.
        let oldest = ''
        let least = Infinity
        for (const [k, o] of layersOf) if (o.used < least) [oldest, least] = [k, o.used]
        const gone = layersOf.get(oldest)
        for (const o of gone ? [gone.back, gone.front] : []) if (o) o.canvas.width = o.canvas.height = 0
        layersOf.delete(oldest)
      }
      layersOf.set(key, (l = { back: sized(w, h), front: null, used: 0 }))
    }
    if (fw && !l.front) l.front = sized(fw, fh)
    l.used = ++layerUse
    return l
  }
  /**
   * Glass frosted all over shows nothing of the page sharper than its frost: every reading of the
   * page is at mip level log2(0.8 × the frost's softness in device px) − 0.5 or above (frosted in
   * FRAGMENT). The levels beneath that are never read. So the page is painted that many halvings
   * smaller to begin with, `most` at most, and the shader reads it that many levels lower
   * (uBackSkip): a quarter or a sixteenth of the pixels to paint, upload and build mipmaps from,
   * on every frame of live glass. Glass that shows the page sharp anywhere (no frost, a frost
   * mixed with the sharp bend, a blob with a glass of its own) keeps the full picture.
   */
  const BACK_SKIP = { most: 2 }
  const backSkipOf = (m           , dpr        ) => {
    const r = m.refraction
    if (!r || m.blob?.material || clamp(r.blurMix ?? 1) < 1) return 0
    const soft = Math.max(0, r.blur ?? 0) * Math.min(1, Math.max(0.05, m.tune?.frostEdge ?? 1)) * dpr
    return soft > 0 ? clamp(Math.floor(Math.log2(soft * 0.8) - 0.5), 0, BACK_SKIP.most) : 0
  }
  /** `held`: what of the page's picture its texture holds (refraction.part), null = all of it. */

  const painted = new Map                    ()
  // A third, small one for what surrounds a lens (its reflection), and each view's own texture of it:
  // where the picture was taken (the canvas's box then, CSS px) and how far past it it reaches.
  const around = layer()
  if (!around.ctx) return null
  /**
   * `busy`: a picture is due (or was taken) while something on the page moved or was lit: it is taken once all is still.
   * `pic` is the picture the glass reads. While the rim goes over to a new one (MIRROR.fade) it is
   * two pictures mixed: `was`, what it held when that began, and `next`, the new one. `since`:
   * when it began (0 = it is not under way), `over`: how long it takes (ms), `even`: at an even
   * pace (`live` glass, whose pictures follow one another) and not as a breath, `dx`, `dy`:
   * where `was` lies from the new picture, in its widths and heights. `glance`: the last picture
   * taken, very small, to tell whether the next one shows anything new.
   */




















  /** The pictures of the surroundings taken on this frame. */
  const pictured             = []
  const mirrored = new Map                     ()
  /** Texels per CSS px of that picture: it is only ever seen blurred. */
  const AROUND_SCALE = 0.5
  /** The views whose picture of the surroundings is going over to a new one: each is drawn on every frame until it has. */
  const turning = new Set           ()
  /**
   * A picture at a glance: a quarter of its size each way, which is still finer than the glass
   * ever sees it (the rim reads it blurred over its reach). Two pictures alike at a glance, to
   * within `GLANCE_APART` levels of 255, show the same on the rim: the new one starts no fade.
   * The canvas only grows, and is read on the CPU (it is never drawn on the GPU).
   */
  const GLANCE = 0.25
  const GLANCE_APART = 2
  const glance = document.createElement('canvas')
  const glanceCtx = glance.getContext('2d', { willReadFrequently: true })
  const glanceOf = (from                   ) => {
    if (!glanceCtx) return null
    const w = Math.max(1, Math.round(from.width * GLANCE))
    const h = Math.max(1, Math.round(from.height * GLANCE))
    if (glance.width < w || glance.height < h) {
      glance.width = Math.max(glance.width, w)
      glance.height = Math.max(glance.height, h)
    }
    glanceCtx.globalCompositeOperation = 'copy'
    glanceCtx.imageSmoothingQuality = 'high'
    // ('copy' clears the whole canvas first: what is read is this picture alone.)
    glanceCtx.drawImage(from, 0, 0, from.width, from.height, 0, 0, w, h)
    return glanceCtx.getImageData(0, 0, w, h).data
  }
  const unlike = (a                   , b                   ) => {
    if (a.length !== b.length) return true
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > GLANCE_APART) return true
    return false
  }
  /**
   * What mixes two pictures of the surroundings into a third (MIX), made when glass first takes
   * such a picture: a program of a few lines and the framebuffer it draws through. null = it could not be
   * made, and a new picture takes the old one's place at once, as it did.
   */
  let mixer
  const mixerOf = () => {
    if (mixer !== undefined) return mixer
    mixer = null
    const shader = compile(gl.FRAGMENT_SHADER, MIX)
    const mixing = gl.createProgram()
    const fbo = gl.createFramebuffer()
    if (!shader || !mixing || !fbo) return null
    gl.attachShader(mixing, vs)
    gl.attachShader(mixing, shader)
    // The one triangle both programs draw is read from the same place.
    gl.bindAttribLocation(mixing, attr, 'a')
    gl.linkProgram(mixing)
    if (!gl.getProgramParameter(mixing, gl.LINK_STATUS)) return null
    gl.useProgram(mixing)
    gl.uniform1i(gl.getUniformLocation(mixing, 'uWas'), 4)
    gl.uniform1i(gl.getUniformLocation(mixing, 'uNext'), 5)
    gl.useProgram(program)
    return (mixer = { program: mixing, at: gl.getUniformLocation(mixing, 'uMix'), fbo, sure: false })
  }
  /** A fade that has run its time: the new picture is the one the glass reads. */
  const settle = (a          ) => {
    ;[a.pic, a.next] = [a.next, a.pic]
    a.since = 0
  }
  /**
   * Draws the picture the glass reads as its two mixed, `share` of the new one in it, and leaves
   * it bound on the texture unit of the surroundings. The pictures are a few thousand texels:
   * this is the whole cost of a frame of the fade, whatever the size of the glass.
   */
  const mix = (a          , share        , devW        , devH        ) => {
    const m = mixerOf()
    if (!m) return settle(a)
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D, a.was.tex)
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D, a.next.tex)
    gl.activeTexture(gl.TEXTURE2)
    room(a.pic, a.w, a.h, true)
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.pic.tex, 0)
    // Asked once: the answer waits for the GPU, and a picture of this kind can always be drawn into.
    if (!m.sure) {
      m.sure = true
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        mixer = null
        return settle(a)
      }
    }
    gl.viewport(0, 0, a.w, a.h)
    gl.useProgram(m.program)
    gl.uniform4f(m.at, a.dx, a.dy, share, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.useProgram(program)
    gl.viewport(0, 0, devW, devH)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  /** It is taken again this often, at most (ms). */
  const AROUND_EVERY = 400
  /**
   * While something on the page moves or is lit, a picture already taken is kept, at most this long
   * (ms), and taken again once all is still: taken half way, it would keep a neighbour lit by a
   * press after its light has gone (until something took it again). `live` glass does not wait.
   */
  const AROUND_WAIT = 2000
  /** Something on the page moved or was lit on the last frame, or so far on this one. */
  let busy = false
  let ranLast = false
  // What a lens without layers samples (and ignores): a texture unit is never left empty.
  const blank = { back: texture(true), front: texture(false) }
  // (The frost's picture has a texture unit of its own, never left empty either.)
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D, blank.front)
  gl.activeTexture(gl.TEXTURE0)
  /** The page behind a still lens is read again this often while only the light moves (ms). */
  const REPAINT_EVERY = 120
  /**
   * While only the light moves, that is for what the pointer changes on the page (a hover under it,
   * and the hover it leaves behind): glass the pointer is not near reads nothing new, so it keeps the
   * picture it has. Near is within this much of the glass's canvas (CSS px), or there this recently
   * (ms: a hover's way out, once the pointer has gone).
   */
  const POINTER_NEAR = { reach: 48, after: 600 }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  gl.uniform1i(gl.getUniformLocation(program, 'uBack'), 0)
  gl.uniform1i(gl.getUniformLocation(program, 'uFront'), 1)
  gl.uniform1i(gl.getUniformLocation(program, 'uAround'), 2)
  /**
   * The frost's own pass. Frost is 32 readings of the page for every pixel of the glass, most of
   * what the GPU does for a frosted card. From `area` device px of glass up, and where the frost
   * is at least `sigma` device px soft, it is first worked out into a picture a fraction of the
   * size: one texel for every (its softness ÷ `texel`) px each way, `most` at most, since a frost
   * that soft has nothing finer to show. The glass then reads that picture, except along its rim
   * (frostDeep in FRAGMENT). Smaller glass gains nothing from a second pass and keeps the one.
   * Measured on the same cards drawn both ways, the two pictures differ by 5 levels in 255 at
   * most, and by more than 1 on fewer than one pixel in a thousand. A blob with a glass of its own (a surface that opens)
   * frosts by a different amount at every point, and keeps the one pass too.
   */
  const FROST_PASS = { area: 150_000, sigma: 5, texel: 2.5, most: 3 }
  gl.uniform1i(gl.getUniformLocation(program, 'uFrostPic'), 3)
  const frostPassAt = gl.getUniformLocation(program, 'uFrostPass')
  /** What uFrostPass.x holds now. */
  let frostPassHeld = 0
  const frostPic = { tex: null                       , fbo: null                           , w: 0, h: 0, broken: false }
  /** Makes room in the frost's picture for w × h texels (it only grows). False where this GPU cannot draw into it. */
  const frostRoom = (w        , h        ) => {
    if (frostPic.broken) return false
    if (frostPic.tex && frostPic.w >= w && frostPic.h >= h) return true
    const tw = Math.max(frostPic.w, w)
    const th = Math.max(frostPic.h, h)
    if (frostPic.tex) gl.deleteTexture(frostPic.tex)
    frostPic.tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D, frostPic.tex)
    filters(false)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, tw, th)
    frostPic.fbo ??= gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, frostPic.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, frostPic.tex, 0)
    // Asked once for each size the picture grows to: the answer waits for the GPU.
    frostPic.broken = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    frostPic.w = tw
    frostPic.h = th
    return !frostPic.broken
  }
  const locations = new Map                                     ()
  const u = (name        ) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
    return locations.get(name) ?? null
  }
  // Every uniform of a frame goes through `set`, which keeps the values: a view whose frame
  // would come out exactly as the one already on its canvas is not drawn again, and nothing is
  // asked of the GPU for it. A frame that is drawn sends them with `send`: only those that differ
  // from what the program (one for every view) already holds.
  const sent           = []
  const names           = []
  const sizes           = []
  const set = (name        , a        , b         , c         , d         ) => {
    names.push(name)
    sizes.push(b === undefined ? 1 : c === undefined ? 2 : d === undefined ? 3 : 4)
    sent.push(a, b ?? 0, c ?? 0, d ?? 0)
  }
  const held = new Map                                          ()
  const send = () => {
    for (let i = 0; i < names.length; i++) {
      const at = i * 4
      const a = sent[at]
      const b = sent[at + 1]
      const c = sent[at + 2]
      const d = sent[at + 3]
      let h = held.get(names[i])
      if (h && h[0] === a && h[1] === b && h[2] === c && h[3] === d) continue
      if (!h) held.set(names[i], (h = [a, b, c, d]))
      else [h[0], h[1], h[2], h[3]] = [a, b, c, d]
      const to = u(names[i])
      if (sizes[i] === 1) gl.uniform1f(to, a)
      else if (sizes[i] === 2) gl.uniform2f(to, a, b)
      else if (sizes[i] === 3) gl.uniform3f(to, a, b, c)
      else gl.uniform4f(to, a, b, c, d)
    }
  }
  /** What a view's canvas shows now: its uniforms (empty = nothing usable) and its CSS box. */
  const shown = new WeakMap                                            ()

  const views = new Set           ()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let dead = false

  // Colour resolving: paint any CSS colour into a 1×1 canvas and read it back.
  const probeCanvas = document.createElement('canvas')
  probeCanvas.width = probeCanvas.height = 1
  const probe = probeCanvas.getContext('2d', { willReadFrequently: true })
  // A colour that means the same on every page and in every theme is resolved once: a scroll
  // or a hover asks for the same few again and again, and asking touches the DOM.
  const ABSOLUTE = /^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i
  const resolved = new Map              ()
  const resolveColor = (css        )       => {
    if (!probe) return [1, 1, 1, 1]
    const fixed = ABSOLUTE.test(css) && !/currentcolor/i.test(css)
    const known = fixed ? resolved.get(css) : undefined
    if (known) return [known[0], known[1], known[2], known[3]]
    const span = document.createElement('span')
    span.style.color = css
    // Measured on <body>, never inside a host whose children are observed.
    document.body.appendChild(span)
    const computed = getComputedStyle(span).color
    span.remove()
    probe.clearRect(0, 0, 1, 1)
    probe.fillStyle = computed
    probe.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data
    if (fixed) {
      if (resolved.size > 400) resolved.clear()
      resolved.set(css, [r / 255, g / 255, b / 255, a / 255])
    }
    return [r / 255, g / 255, b / 255, a / 255]
  }

  // Cursor light: shared, fades in on the first mouse move, out when the pointer leaves.
  const pointer = { x: 0, y: 0, active: false, moved: false, mix: 0 }

  // Pointer light (LIGHT). `beam` is the pointer that lights: where it is, what it is over
  // and which pointer is held (`id`, -1 = none).
  // Each lit view keeps its own light: how bright (a spring), where on the glass, and why.
  const beam = { x: 0, y: 0, over: null                      , id: -1 }




















  const lights = new Map                ()
  let relit = false
  const hostOf = (v           ) => v.canvas.parentElement
  /** The pointer is on this glass: inside its body, and on its host (not on something lying over it). */
  const onBlob = (s     ) => !!s.blob && Math.abs(beam.x - (s.sx - s.bodyX + s.blob.x)) <= s.blob.hx && Math.abs(beam.y - (s.sy + s.blob.y)) <= s.blob.hy
  const under = (v           , s     ) => {
    if ((Math.abs(beam.x - s.sx) > s.hx || Math.abs(beam.y - s.sy) > s.hy) && !onBlob(s)) return false
    if (s.free) return true
    const host = hostOf(v)
    return !!host && beam.over instanceof Node && host.contains(beam.over) && !host.matches(':disabled, [data-disabled], [aria-disabled="true"]')
  }
  /** A press belongs to the innermost glass under it: a button on a card lights up, the card does not. */
  const innermost = (v           ) => {
    const host = hostOf(v)
    for (const [other, s] of lights) {
      const inner = hostOf(other)
      if (other !== v && !s.free && other.visible && host && inner && inner !== host && host.contains(inner) && under(other, s)) return false
    }
    return true
  }
  /** Advances a view's light; true while it still changes. */
  const stepLight = (v           , dt        , still         ) => {
    const s = lights.get(v)
    if (!s) return false
    const held = s.press || s.key
    const target = LIGHT.on && held ? LIGHT.press : 0
    if (still) {
      const changed = s.glow.x !== target
      s.glow.x = target
      s.glow.v = 0
      return changed
    }
    return stepSpring(s.glow, target, held ? { omega: (2 * Math.PI) / Math.max(LIGHT.rise, 0.01), zeta: clamp(1 - LIGHT.riseBounce, 0.05, 1) } : { omega: (2 * Math.PI) / Math.max(LIGHT.fade, 0.01), zeta: 1 }, dt)
  }

  // The flash of a press on a button (GLOW): the rule above GLOW, applied. A view that says
  // `button: true` is lit where a press lands on it (or at its centre, by Space / Enter): the
  // light comes up, holds for as long as the press does (`hold` at least) and fades as it
  // spreads. Each button keeps its own: how bright, how far it has spread, where it landed (from
  // the host's centre, px), how long it still holds, how many presses' worth is asked for, how
  // small the glass is (which set of values it takes), its height, and what holds it.
  // A surface keeps one too, for a choice pressed in it (`choice`): the same light with GLOW's
  // `select` values, measured in the choice's own height.

  /** What counts as a choice inside a surface. */
  const CHOICES = ':is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])'
  const flashes = new Map                  ()
  const flashTune = (small        , brief = false)              => {
    if (brief) return { ...flashTune(small), ...GLOW_BRIEF }
    if (small <= 0) return GLOW
    if (small >= 1) return GLOW_SMALL
    const mixed = { ...GLOW }
    for (const name of Object.keys(mixed)                         ) mixed[name] = lerp(GLOW[name], GLOW_SMALL[name], small)
    return mixed
  }
  /**
   * Light on this glass at this point (viewport px), or at its centre. Presses that land before
   * the last has faded add up. `choice`: the element chosen inside a surface, whose light it is.
   */
  const flash = (v           , x         , y         , choice              , on              , halo = false, brief = false) => {
    const host = hostOf(v)
    if (!host) return null
    let f = flashes.get(v)
    if (!f) flashes.set(v, (f = { glow: { x: 0, v: 0 }, spread: { x: 0, v: 0 }, x: 0, y: 0, hold: 0, level: 0, small: 0, height: 0, by: -1, key: false, choice: false, halo: false, brief: false }))
    const r = host.getBoundingClientRect()
    // A light that is still bright keeps spreading from where it is: only a fresh one starts small.
    if (f.glow.x < 0.08) f.spread.x = f.spread.v = 0
    f.x = x === undefined ? 0 : clamp(x - (r.left + r.width / 2), -r.width / 2, r.width / 2)
    f.y = y === undefined ? 0 : clamp(y - (r.top + r.height / 2), -r.height / 2, r.height / 2)
    f.choice = !!choice
    f.halo = halo
    f.brief = brief
    // (`on`: what the light is measured on, when that is not the host: a thumb in its track.)
    f.height = (choice ?? on ?? host).offsetHeight
    // (A surface takes the wide set of values, whatever its own shape.)
    f.small = choice ? 0 : 1 - smooth(2, 2.4, (on ?? host).offsetWidth / Math.max(f.height, 1))
    const tune = flashTune(f.small, f.brief)
    f.level = Math.min(Math.max(f.glow.x, 0) + (choice ? tune.select : 1), tune.stack)
    f.hold = tune.hold
    wake()
    return f
  }
  /** Advances a button's flash; true while it still changes. */
  const stepFlash = (v           , dt        , still         ) => {
    const f = flashes.get(v)
    if (!f) return false
    if (still) {
      const changed = f.glow.x !== 0
      f.glow.x = f.glow.v = f.spread.x = f.spread.v = f.hold = 0
      return changed
    }
    const lit = f.by !== -1 || f.key || f.hold > 0
    const holding = f.hold > 0
    f.hold = Math.max(0, f.hold - dt)
    const tune = flashTune(f.small, f.brief)
    const a = stepSpring(f.glow, lit ? f.level : 0, { omega: lit ? tune.riseSpeed : tune.fadeSpeed, zeta: 1 }, dt)
    const b = stepSpring(f.spread, lit || f.glow.x > 0.004 ? 1 : 0, { omega: tune.spreadSpeed, zeta: 1 }, dt)
    // A press held still changes nothing: the loop rests until the hold runs out or the press ends.
    return holding || a || (b && f.glow.x > 0.004)
  }
  /** The flash as a lens's `glow`, for a lens that brings none of its own. (The canvas is scaled with the host: the light is measured on the page, so it is divided by that scale.) */
  const flashOf = (v           )                    => {
    const f = flashes.get(v)
    if (!f || f.glow.x <= 0.004) return undefined
    const tune = flashTune(f.small, f.brief)
    const k = Math.max(0.5, v.grow ?? 1)
    const far = clamp(f.spread.x)
    const reach = f.choice ? tune.selectReach + tune.selectSpread * far : tune.reach + tune.spread * far
    // (A thumb's light spills past its edge, as an open surface's does: white glass has nothing left to brighten in itself.)
    return { x: f.x / k, y: f.y / k, r: f.height * reach, amount: Math.max(0, f.glow.x) * tune.amount, blob: 1, halo: f.halo ? { around: 'body', amount: tune.halo } : undefined }
  }

  // Pull (PULL): glass a held pointer drags after itself, where the view asks for it (buttons).
  // One pointer holds one glass, the innermost under the press. The engine moves its host (CSS `translate`) and stretches it (CSS
  // `scale`, times the view's own `grow`), and lets go when the pointer does.















  const pulls = new Map                   ()
  const pulledOf = (v           ) => {
    let p = pulls.get(v)
    if (!p) pulls.set(v, (p = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, by: null, driftX: 0, driftY: 0, own: null, moved: '', scaled: '' }))
    return p
  }
  /** The centre of the glass on screen where it rests, without the pull. */
  const restOf = (host             , p        ) => {
    const r = host.getBoundingClientRect()
    return { x: r.left + r.width / 2 - p.x.x, y: r.top + r.height / 2 - p.y.x }
  }
  const letGo = (v           , p        ) => {
    p.by = null
    v.held = false
  }
  /** Advances a view's pull and writes its host's `translate` and `scale`; true while it still moves. */
  const stepPull = (v           , dt        , still         ) => {
    const p = pulls.get(v)
    if (!p && v.grow === undefined) return false
    const host = hostOf(v)
    if (!host) return false
    const s = p ?? pulledOf(v)
    if (s.by && (v.pull !== true || !PULL.on)) letGo(v, s)
    let sx = 1
    let sy = 1
    let moving = false
    if (still) {
      s.x.x = s.x.v = s.y.x = s.y.v = s.driftX = s.driftY = 0
    } else if (s.by || s.x.x !== 0 || s.y.x !== 0 || s.x.v !== 0 || s.y.v !== 0 || s.driftX !== 0 || s.driftY !== 0) {
      const w = Math.max(host.offsetWidth, 1)
      const h = Math.max(host.offsetHeight, 1)
      const size = Math.max(w, h)
      const small = size <= PULL.smallUntil
      let tx = 0
      let ty = 0
      const by = s.by
      if (by) {
        const at = restOf(host, s)
        // Small glass: how far the pointer has gone since the press. Larger: how far past the edge it is.
        const dx = small ? by.nowX - by.x - (at.x - by.cx) : by.nowX - clamp(by.nowX, at.x - w / 2, at.x + w / 2)
        const dy = small ? by.nowY - by.y - (at.y - by.cy) : by.nowY - clamp(by.nowY, at.y - h / 2, at.y + h / 2)
        const limit = small ? PULL.smallReach + PULL.smallReachPerPx * size : Math.min(PULL.reachMax, PULL.reach + PULL.reachPerPx * size)
        tx = rubberBand(dx, limit, PULL.resistance)
        ty = rubberBand(dy, limit, PULL.resistance)
        if (dt > 0) {
          s.driftX += ((at.x - by.lastX) / dt - s.driftX) * Math.min(1, dt * PULL.driftIn)
          s.driftY += ((at.y - by.lastY) / dt - s.driftY) * Math.min(1, dt * PULL.driftIn)
        }
        by.lastX = at.x
        by.lastY = at.y
      } else {
        s.driftX = Math.abs(s.driftX) < 1 ? 0 : s.driftX * Math.exp(-dt * PULL.driftOut)
        s.driftY = Math.abs(s.driftY) < 1 ? 0 : s.driftY * Math.exp(-dt * PULL.driftOut)
      }
      const spring = by ? { omega: (2 * Math.PI) / (PULL.follow + PULL.followPerPx * by.size), zeta: 1 } : { omega: (2 * Math.PI) / PULL.release, zeta: 1 - PULL.releaseBounce }
      const mx = stepSpring(s.x, tx, spring, dt)
      const my = stepSpring(s.y, ty, spring, dt)
      const most = small ? PULL.smallStretchMax : PULL.stretchMax
      const along = (pull        , length        , drift        ) =>
        Math.min(most, (PULL.stretch * Math.abs(pull.x)) / length + PULL.stretchPerSpeed * Math.abs(pull.v) + PULL.stretchPerDrift * Math.abs(drift))
      const kx = along(s.x, w, s.driftX)
      const ky = along(s.y, h, s.driftY)
      sx = (1 + kx) / Math.sqrt(1 + ky)
      sy = (1 + ky) / Math.sqrt(1 + kx)
      moving = !!by || mx || my || s.driftX !== 0 || s.driftY !== 0
    }
    const on = Math.abs(s.x.x) > 0.01 || Math.abs(s.y.x) > 0.01
    const px = `${s.x.x.toFixed(3)}px`
    const py = `${s.y.x.toFixed(3)}px`
    const moved = !on ? '' : s.own ? `calc(${s.own[0]} + ${px}) calc(${s.own[1] ?? '0px'} + ${py})` : `${px} ${py}`
    const grow = v.grow ?? 1
    const even = Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4
    const scaled = even ? (grow === 1 ? '' : grow.toFixed(4)) : `${(grow * sx).toFixed(5)} ${(grow * sy).toFixed(5)}`
    // The frame that brings the host to rest is still drawn: a view that draws the pull itself (see `pulled`) must see it end.
    if (moved !== s.moved || scaled !== s.scaled) moving = true
    if (moved !== s.moved) host.style.translate = s.moved = moved
    if (scaled !== s.scaled) host.style.scale = s.scaled = scaled
    const at = v.pulled ?? (v.pulled = { x: 0, y: 0, sx: 1, sy: 1 })
    at.x = on ? s.x.x : 0
    at.y = on ? s.y.x : 0
    at.sx = even ? 1 : sx
    at.sy = even ? 1 : sy
    return moving
  }

  /** The way the cursor light comes from for a lens (uLightDir, as an angle), and how much the rim leans to it (uLightMix). */
  const aimOf = (m           ) => {
    const dx = pointer.x - m.screenX
    const dy = pointer.y - m.screenY
    const d = Math.hypot(dx, dy)
    // The light turns in half-degree steps (one step is less than a level of rim light on an
    // 8-bit screen), and stays put while it is off: a cursor moving far away, or over glass
    // without cursor light, leaves the frame as it is.
    const mix = m.cursorLight ? pointer.mix : 0
    const aim = mix > 0 && d > 0.5 ? (Math.round(Math.atan2(dy, dx) * (360 / Math.PI)) * Math.PI) / 360 : -Math.PI / 2
    return { aim, mix }
  }
  /** A glass's light of a press (LIGHT) as its shader takes it (uLight): centre and radius (canvas px, from the lens centre) and how white; null while it is out. */
  const shineOf = (lit     , m           )                                          => {
    const shine = LIGHT.on && m.pointerLight !== false ? clamp(lit.glow.x) : 0
    if (shine <= 0) return null
    const pageL = 0.2126 * m.surface[0] + 0.7152 * m.surface[1] + 0.0722 * m.surface[2]
    // (A press on a surface beside the control takes the surface's size, not the control's.)
    const side = lit.onBlob && lit.blob ? Math.max(lit.blob.hx, lit.blob.hy) : Math.max(m.hx, m.hy)
    const span = clamp(LIGHT.size * 2 * side, LIGHT.sizeMin, Math.max(LIGHT.sizeMin, LIGHT.sizeMax))
    return [lit.x, lit.y, span, shine * clamp(lerp(LIGHT.strengthDark, LIGHT.strength, smooth(0.25, 0.6, pageL)))]
  }

  // Cohesion (COHESION): buttons near each other melt into one body. On a frame that changes a
  // button, every button on screen is measured as it is (its body on the page, and what its look
  // depends on), and each takes the ones within reach, nearest first, four at most. `nears` holds
  // what its shader is given for them (uNear… in FRAGMENT): NEAR_VALUES numbers (nine vec4) for each.



















  const NEAR = 4
  const NEAR_NAMES = Array.from({ length: NEAR }, (_, i) =>
    ['uNear', 'uNearShape', 'uNearTint', 'uNearLine', 'uNearLook', 'uNearShade', 'uNearMirror', 'uNearGlow', 'uNearLight'].map((name) => `${name}[${i}]`),
  )
  const NEAR_PAIR = Array.from({ length: NEAR }, (_, i) => `uNearPair[${i}]`)
  /** Per neighbour: its vec4s, then whether its canvas lies over this one's and how joined the two are. */
  const NEAR_VALUES = NEAR_NAMES[0].length * 4 + 2
  /** How much a lens mirrors of its surroundings (see `mirror` in `draw`): only clear glass does. */
  const mirrorOf = (m           ) => (m.refraction ? m.strength * Math.max(0, m.tune?.mirror ?? 1) * clamp((1 - m.refraction.frost) / 0.4) : 0)
  /** How far into the glass the mirrored band goes, how far the rim looks, and how soft the picture is (CSS px; see uMirror.z, uReach and uSoft). */
  const mirrorShapeOf = (m           ) => {
    const reached = m.reflection ? clamp(m.reflection.height * MIRROR.reach, MIRROR.reachMin, Math.max(MIRROR.reachMin, MIRROR.reachMax)) : 0
    const deep = Math.max(0.01, MIRROR.depth) * Math.max(1, Math.min(m.hx, m.hy, reached || Infinity))
    return { deep, reach: mirrorOf(m) > 0 && m.reflection ? reached : 0, soft: Math.max(0, MIRROR.soft) * reached }
  }
  const nears = new Map                     ()
  /** The buttons that were on screen when they were last measured: one that comes or goes changes its neighbours. */
  let shownButtons = new Set           ()
  let meltsChanged = false
  const measure = (v           , m                              )              => {
    const host = hostOf(v)
    if (!host || !m || m.width < 2 || m.height < 2) return null
    const g = m.scale && m.scale > 0 ? m.scale : 1
    const radius = Math.max(0, Math.min(m.radius, m.hx - 0.5, m.hy - 0.5))
    const band = m.refraction ? (m.band ?? 0) * m.unit : 0
    return {
      v,
      m,
      host,
      g,
      sx: m.screenX,
      sy: m.screenY,
      x: m.screenX + m.bodyX * g,
      y: m.screenY,
      hx: Math.max(m.hx, 0.5 * m.unit) * g,
      hy: Math.max(m.hy, 0.5 * m.unit) * g,
      r: radius * g,
      fr: Math.min(Math.max(radius, band), Math.max(0, Math.min(m.hx, m.hy) - 0.5)) * g,
      rest: DESIGN_HEIGHT * m.unit * g,
      du: m.unit * g,
    }
  }
  /** A host's own z-index (0 when it has none): read for the glasses that melt only, two a pair. */
  const stackOf = (host         ) => Number.parseInt(getComputedStyle(host).zIndex) || 0
  /**
   * What glass `a` takes for its neighbour `b` (see uNear… in FRAGMENT), in a's design units, at
   * bridge softness `k` (screen px), the two `join`ed this much (0 = apart, 1 = one body for the light).
   */
  const nearValues = (a      , b      , k        , join        , out          ) => {
    const to = 1 / a.du
    const m = b.m
    const r = m.refraction
    const width = m.border ? Math.max(0, m.borderWidth ?? 1) : 0
    const line = m.border ?? m.color
    out.push((b.x - a.sx) * to, (b.y - a.sy) * to, b.hx * to, b.hy * to)
    out.push(b.r * to, b.fr * to, Math.max(k * to, 1e-3), Math.max(m.bevel, 2) * b.du * to)
    out.push(m.color[0], m.color[1], m.color[2], r ? clamp(r.frost) : 0)
    out.push(line[0], line[1], line[2], width > 0 ? clamp(m.borderAlpha ?? 1) : 0)
    out.push((r?.refract ?? 0) * b.du * to, r ? 1 : 0, width * b.g * to, aimOf(m).aim)
    out.push(m.shadow * m.strength, m.shadowSoftness * b.du * to, m.shadowOffset * b.du * to, b.du * to)
    const shapeB = mirrorShapeOf(m)
    const mine = mirrorOf(a.m)
    out.push(shapeB.deep * b.g * to, shapeB.reach * b.g * to, shapeB.soft * b.g * to, mine > 0 ? mirrorOf(m) / mine : 0)
    // Its light of a press, where it is on screen.
    const glow = m.glow ?? flashOf(b.v)
    if (glow) out.push((b.sx + glow.x * b.g - a.sx) * to, (b.sy + glow.y * b.g - a.sy) * to, glow.r * b.g * to, Math.max(0, glow.amount))
    else out.push(0, 0, 1, 0)
    const lit = lights.get(b.v)
    const light = lit ? shineOf(lit, m) : null
    if (light) out.push((b.sx + light[0] * b.g - a.sx) * to, (b.sy + light[1] * b.g - a.sy) * to, light[2] * b.g * to, light[3])
    else out.push(0, 0, 1, 0)
    // Glass later on the page is painted over glass before it, unless a z-index of theirs says otherwise.
    const [under, over] = [stackOf(a.host), stackOf(b.host)]
    out.push((under !== over ? over > under : a.host.compareDocumentPosition(b.host) & Node.DOCUMENT_POSITION_FOLLOWING) ? 1 : 0, join)
  }
  /**
   * Measures every button on screen and works out each one's neighbours. `lensOf` holds the lenses
   * already read this frame; any other is read now. Returns the views whose neighbours (as their
   * shaders take them) changed, and those whose `near` changed, which must paint what lies behind again.
   */
  const cohere = (lensOf                                  ) => {
    const pool         = []
    const showing = new Set           ()
    for (const v of views) {
      if (v.button !== true || !v.visible) continue
      showing.add(v)
      let m = lensOf.get(v)
      if (m === undefined) lensOf.set(v, (m = v.lens(false)))
      const at = measure(v, m)
      if (at) pool.push(at)
    }
    shownButtons = showing
    const changed = new Set           ()
    const regrouped = new Set           ()
    const melted = new Set           ()
    for (const a of pool) {
      const found                                                      = []
      for (const b of pool) {
        if (b === a || a.host.contains(b.host) || b.host.contains(a.host)) continue
        const soft = cohesionSoftness(Math.min(a.rest, b.rest))
        if (soft <= 0) continue
        const gap = Math.max(Math.abs(b.x - a.x) - a.hx - b.hx, Math.abs(b.y - a.y) - a.hy - b.hy)
        // The bridge eases in as they near each other: none at `soft` apart, all of it at half that.
        const k = soft * (1 - smooth(0.5, 1, gap / soft))
        // Joined from the moment the bridge forms (half of `soft` apart), fully once it has some body
        // (a quarter of `soft` apart); for the light, by as much as COHESION.light lets it run on.
        if (k > 0.05) found.push({ b, gap, k, join: (1 - smooth(soft / 4, soft / 2, gap)) * clamp(COHESION.light) })
      }
      found.sort((p, q) => p.gap - q.gap)
      const values           = []
      const hosts            = []
      for (const { b, k, join } of found.slice(0, NEAR)) {
        nearValues(a, b, k, join, values)
        hosts.push(b.host)
      }
      const was = nears.get(a.v)
      if ((was?.length ?? 0) !== values.length || values.some((x, i) => x !== was [i])) changed.add(a.v)
      if (values.length) {
        nears.set(a.v, values)
        melted.add(a.v)
      } else nears.delete(a.v)
      const before = a.v.near ?? []
      if (before.length !== hosts.length || hosts.some((h) => !before.includes(h))) {
        a.v.near = hosts.length ? hosts : undefined
        regrouped.add(a.v)
      }
    }
    // A button that has left the screen (or the page) melts into nothing any more.
    for (const v of [...nears.keys()]) {
      if (melted.has(v)) continue
      nears.delete(v)
      changed.add(v)
    }
    return { changed, regrouped }
  }

  /**
   * Where glass with `refraction.part` reads its picture of the page, in device px of its canvas:
   * null where that is not bounded (see `part`), or is most of the canvas anyway.
   * The shader reads the page (`bent` in FRAGMENT) only where the glass covers the pixel, within
   * under 1.5 CSS px of its edge, at `uCenter + local / (uMag·h + 1)`, pushed `refract·(1 + 0.35
   * uDisp)` design units at most, and down the mip levels to max(blurCenter, blurEdge) +
   * uBlurShift: a reading of level k and its neighbours come from within 2^(k+2) px of level 0,
   * on canvases of odd sizes too. The part is rounded out to PART.grain px, so that the canvas it
   * is copied into (which only grows) reaches its size in a few steps.
   */
  const PART = { grain: 32, most: 0.85 }
  const partOf = (v           , m           , dpr        , devW        , devH        , skip        )              => {
    const r = m.refraction
    if (!r?.part || skip || (r.blur ?? 0) > 0 || (r.radial ?? 0) > 0 || (r.bezel && r.bezel.depth > 0) || r.magnify <= -1) return null
    if (m.blob || (m.droplet && m.droplet.r > 0) || m.droplets?.length) return null
    if (v.button === true && COHESION.on && nears.get(v)?.length) return null
    const unit = m.unit
    const s = r.magnify >= 0 ? 1 : 1 / (1 + r.magnify)
    const hx = Math.max(m.hx, unit / 2) + 2
    const hy = Math.max(m.hy, unit / 2) + 2
    const push = Math.abs(r.refract) * (1 + 0.35 * Math.abs(r.dispersion)) * unit
    const lod = Math.max(r.blurCenter, r.blurEdge) + Math.log2(Math.max((unit * dpr) / 2.27, 1e-3))
    const reach = 2 ** (Math.ceil(Math.max(lod, 0)) + 2) + 4
    // (A reading past the canvas is one of its edge.)
    const span = (lo        , hi        , size        ) => {
      const from = Math.max(0, Math.floor(clamp(lo * dpr, 0, size) - reach))
      const to = Math.min(size, Math.ceil(clamp(hi * dpr, 0, size) + reach))
      const length = Math.min(size, Math.ceil((to - from) / PART.grain) * PART.grain)
      return [Math.max(0, Math.min(from, size - length)), length]
    }
    const [x, w] = span(m.cx + Math.min(0, s * (m.bodyX - hx)) - push, m.cx + Math.max(0, s * (m.bodyX + hx)) + push, devW)
    const [y, h] = span(m.cy - s * hy - push, m.cy + s * hy + push, devH)
    return w * h < PART.most * devW * devH ? { x, y, w, h } : null
  }
  /** The texture holds all of what the glass reads (a part of the picture, or all of it). */
  const holds = (held             , part             ) =>
    !held || (!!part && held.x <= part.x && held.y <= part.y && held.x + held.w >= part.x + part.w && held.y + held.h >= part.y + part.h)

  /**
   * Where a frame of the glass is anything but empty, in device px of its canvas (the top row
   * first): the body and the shadow it casts. Null: all of the canvas, or most of it anyway.
   * Past the body's edge (under two device px of it, where the edge is smoothed) the shader writes
   * the shadow alone, and the shadow is nothing where the body is further off than it reaches: its
   * near part ends `shadowSoftness` design units from the body moved down by `shadowOffset`, its
   * far part 1.5 × that from the body moved down by 1.6 × that (`near` and `far` in FRAGMENT; a
   * rounded box is never nearer than the box around it). So only that much of the canvas is asked
   * of the GPU and copied out: on a canvas much larger than its glass (a thumb that travels along
   * a track) the rest was worked out pixel by pixel to come out empty.
   * Not bounded this way: a halo (light past the edge), a blob or droplets (more than the body),
   * glass melted into another.
   */
  const SHOWN = { pad: 3, most: 0.85 }

  const shownOf = (m           , dpr        , devW        , devH        , melted        , halo         )               => {
    if (melted || halo || m.blob || (m.droplet && m.droplet.r > 0) || m.droplets?.length) return null
    const unit = m.unit
    // (Design units, as the shader has them: uHalf, uShadowSoft, uShadowOffset.)
    const hx = Math.max(m.hx / unit, 0.5)
    const hy = Math.max(m.hy / unit, 0.5)
    let side = hx
    let up = hy
    let down = hy
    if (m.shadow * m.strength > 0) {
      const soft = m.shadowSoftness
      const off = m.shadowOffset
      if (!(soft > 0) || !Number.isFinite(off)) return null
      side = hx + 1.5 * soft
      up = hy + Math.max(0, soft - off, 1.5 * soft - 1.6 * off)
      down = hy + Math.max(0, soft + off, 1.5 * soft + 1.6 * off)
    }
    const k = unit * dpr
    const cx = (m.cx + m.bodyX) / unit
    const cy = m.cy / unit
    const x0 = Math.max(0, Math.floor((cx - side) * k) - SHOWN.pad)
    const x1 = Math.min(devW, Math.ceil((cx + side) * k) + SHOWN.pad)
    const y0 = Math.max(0, Math.floor((cy - up) * k) - SHOWN.pad)
    const y1 = Math.min(devH, Math.ceil((cy + down) * k) + SHOWN.pad)
    if (!(x1 > x0 && y1 > y0)) return null
    return (x1 - x0) * (y1 - y0) < SHOWN.most * devW * devH ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null
  }

  /**
   * `kept`: nothing asked for this frame but a picture of the surroundings on its way to the next: the page's picture is kept, whatever its age.
   * `lightOnly`: only the light moved; the page's picture is kept too while the pointer is not near (POINTER_NEAR).
   */
  const draw = (v           , refresh         , repaint         , read                   , kept = false, lightOnly = false) => {
    const m = read !== undefined ? read : v.lens(refresh)
    let on = shown.get(v)
    if (!on) shown.set(v, (on = { sent: [], box: '' }))
    if (!m || m.width < 2 || m.height < 2) {
      v.ctx.clearRect(0, 0, v.canvas.width, v.canvas.height)
      on.sent.length = 0
      return
    }
    // The canvas's box is written only when it changes.
    const box = `${m.left}|${m.top}|${m.width}|${m.height}`
    if (box !== on.box) {
      on.box = box
      const st = v.canvas.style
      st.left = `${m.left}px`
      st.top = `${m.top}px`
      st.width = `${m.width}px`
      st.height = `${m.height}px`
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const devW = Math.max(2, Math.round(m.width * dpr))
    const devH = Math.max(2, Math.round(m.height * dpr))
    if (v.canvas.width !== devW || v.canvas.height !== devH) {
      v.canvas.width = devW
      v.canvas.height = devH
      on.sent.length = 0
    }

    // Nothing is asked of the GPU until this frame is known to differ from the one on the canvas:
    // the layers are painted here, on plain 2D canvases, and put into their textures at the end.
    const unit = m.unit
    const r = m.refraction
    /** The layers are the ones this view was last drawn with. */
    let fresh = true
    let p
    /** The layers painted on this frame, to upload. */
    let layers
    // A painter that takes only `back` has no front layer: none is cleared or uploaded.
    const fronted = !!r && r.paint.length > 1
    const skip = backSkipOf(m, dpr)
    /** What of the page's picture the glass reads (`refraction.part`): null = all of it. */
    const part = r?.part ? partOf(v, m, dpr, devW, devH, skip) : null
    if (r) {
      p = painted.get(v)
      if (!p) painted.set(v, (p = { back: { tex: null, w: 0, h: 0 }, front: { tex: null, w: 0, h: 0 }, w: 0, h: 0, skip: 0, at: 0, held: null, near: -Infinity }))
      const now = performance.now()
      const sized = p.w === devW && p.h === devH && p.skip === skip
      // (A texture that holds only a part of the picture is painted again once the glass reads past it.)
      const held = holds(p.held, part)
      if (pointer.active && Math.abs(pointer.x - m.screenX) <= m.width / 2 + POINTER_NEAR.reach && Math.abs(pointer.y - m.screenY) <= m.height / 2 + POINTER_NEAR.reach) p.near = now
      const away = lightOnly && now - p.near > POINTER_NEAR.after
      fresh = !repaint && sized && held && (kept || away || now - p.at < REPAINT_EVERY)
      if (!fresh) {
        // The page's picture, smaller where the frost never reads it at full size (BACK_SKIP),
        // and fitted to its canvas, so that it covers the glass's canvas exactly as before.
        const bw = skip ? Math.max(2, Math.ceil(devW / 2 ** skip)) : devW
        const bh = skip ? Math.max(2, Math.ceil(devH / 2 ** skip)) : devH
        const l = layersFor(bw, bh, fronted ? devW : 0, fronted ? devH : 0)
        l.back.ctx .setTransform(1, 0, 0, 1, 0, 0)
        l.back.ctx .clearRect(0, 0, bw, bh)
        if (skip) l.back.ctx .setTransform(bw / m.width, 0, 0, bh / m.height, 0, 0)
        else l.back.ctx .setTransform(dpr, 0, 0, dpr, 0, 0)
        if (fronted && l.front) {
          l.front.ctx .setTransform(1, 0, 0, 1, 0, 0)
          l.front.ctx .clearRect(0, 0, devW, devH)
          l.front.ctx .setTransform(dpr, 0, 0, dpr, 0, 0)
        }
        // A painter that says nothing changed keeps the textures it already has.
        fresh = r.paint(l.back.ctx , (l.front ?? front).ctx ) === false && sized && held
        if (!fresh) {
          layers = l
          p.w = devW
          p.h = devH
          p.skip = skip
          p.at = now
        }
      }
    }
    sent.length = names.length = sizes.length = 0
    // The surroundings, for the reflection. The picture is taken when it is first needed, and
    // again when sizes and colours are re-read or the canvas changes size, AROUND_EVERY apart at
    // most (a change that comes sooner waits its turn). A scroll takes none: what surrounds the
    // glass rides along. Until then the picture stays where it was taken, even if the canvas has
    // moved since.
    // Only clear glass mirrors: in full while its own colour covers it no more than a clear
    // button's tint does (0.6), less as the cover grows, and not at all once the glass is its
    // own colour (tinted glass, a lens frosted over at rest, a control painted in its fill).
    // Unlit glass mirrors nothing either. Glass that mirrors nothing takes no picture.
    // (Unlit is a strength of 1e-4, never 0: the shadow is divided by it. A mirror that faint is
    // under a thousandth of a level on screen, and its picture was a walk of the page for nothing.)
    const clear = r ? clamp((1 - r.frost) / 0.4) : 0
    const mirror = m.strength * Math.max(0, m.tune?.mirror ?? 1) * clear
    const f = mirror > 1e-3 ? m.reflection : undefined
    if (refresh && m.reflection && !f) {
      const idle = mirrored.get(v)
      if (idle) idle.due = true
    }
    /** A picture of the surroundings taken on this frame, to upload. */
    let picture
    /** That picture shows something new: the rim goes over to it from this frame on (MIRROR.fade). */
    let begun = false
    /** The surroundings this view has, and how much of the new picture is in them on this frame (-1 = all of it, as ever). */
    let seen
    let share = -1
    if (f) {
      let a = mirrored.get(v)
      if (!a) {
        // What mixes two pictures is made with the first picture, as the glass comes in, and
        // not on the frame a neighbour first changes colour.
        if (MIRROR.fade > 0) mixerOf()
        mirrored.set(
          v,
          (a = {
            pic: { tex: null, w: 0, h: 0 },
            was: { tex: null, w: 0, h: 0 },
            next: { tex: null, w: 0, h: 0 },
            since: 0,
            over: 0,
            even: false,
            dx: 0,
            dy: 0,
            glance: null,
            w: 0,
            h: 0,
            at: 0,
            left: 0,
            top: 0,
            reach: 0,
            due: true,
            timer: 0,
            busy: false,
          }),
        )
      }
      seen = a
      const taken = a
      const reach = clamp(f.height * MIRROR.reach, MIRROR.reachMin, Math.max(MIRROR.reachMin, MIRROR.reachMax))
      const aw = Math.max(2, Math.ceil((m.width + 2 * reach) * AROUND_SCALE))
      const ah = Math.max(2, Math.ceil((m.height + 2 * reach) * AROUND_SCALE))
      const now = performance.now()
      if (refresh || (f.live && repaint) || a.w !== aw || a.h !== ah || a.reach !== reach) a.due = true
      if (a.due && a.w && v.around === 'moving' && !f.live) {
        // What surrounds it is still changing (see `around` on GlassView): the picture it has is
        // kept until that rests, and the one who said so says when.
      } else if (a.due && a.w && busy && !f.live && now - a.at < AROUND_WAIT) {
        // It waits for all to be still (see AROUND_WAIT): the picture it has is kept meanwhile.
        a.busy = true
      } else if (a.due && a.w && now - a.at < AROUND_EVERY) {
        if (!a.timer)
          a.timer = window.setTimeout(
            () => {
              taken.timer = 0
              if (mirrored.get(v) !== taken) return
              v.repaint = true
              wake()
            },
            AROUND_EVERY - (now - a.at),
          )
      } else if (a.due) {
        a.due = false
        if (around.canvas.width !== aw || around.canvas.height !== ah) {
          around.canvas.width = aw
          around.canvas.height = ah
        }
        const c = around.ctx
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.clearRect(0, 0, aw, ah)
        c.setTransform(AROUND_SCALE, 0, 0, AROUND_SCALE, reach * AROUND_SCALE, reach * AROUND_SCALE)
        f.paint(c, reach)
        picture = a
        // A picture of the same place that shows something new does not take the old one's place
        // at once (MIRROR.fade). One taken during a fade is where that fade now ends: the rim
        // goes on from what it shows on this frame. `live` glass takes one picture after another,
        // and goes from each to the next at an even pace, in the time between two.
        if (a.since && now - a.since >= a.over) settle(a)
        const over = Math.max(0, f.live ? Math.min(MIRROR.fade, AROUND_EVERY) : MIRROR.fade)
        const same = a.pic.tex !== null && a.w === aw && a.h === ah && a.reach === reach
        const glanced = over > 0 ? glanceOf(around.canvas) : null
        if (same && glanced && a.glance && unlike(glanced, a.glance) && mixerOf()) {
          begun = true
          a.since = now
          a.over = over
          a.even = !!f.live
          a.dx = ((m.left - a.left) * AROUND_SCALE) / aw
          a.dy = (-(m.top - a.top) * AROUND_SCALE) / ah
        } else if (!same) a.since = 0
        a.glance = glanced
        a.w = aw
        a.h = ah
        a.at = now
        a.left = m.left
        a.top = m.top
        a.reach = reach
        pictured.push(a)
        fresh = false
      }
      // On its way to a new picture: this frame is drawn, and the next one too.
      if (a.since) {
        fresh = false
        const t = (now - a.since) / a.over
        share = t >= 1 ? 1 : a.even ? t : 0.5 - 0.5 * Math.cos(Math.PI * t)
        if (t < 1) turning.add(v)
      }
      set('uAroundBox', (a.left - m.left - a.reach) / unit, (a.top - m.top - a.reach) / unit, a.w / AROUND_SCALE / unit, a.h / AROUND_SCALE / unit)
      set('uAroundScale', AROUND_SCALE * unit)
      set('uReach', reach / unit)
    } else {
      set('uAroundBox', 0, 0, 1, 1)
      set('uAroundScale', 1)
      set('uReach', 0)
    }
    set('uTextured', r ? 1 : 0)
    set('uRefract', r?.refract ?? 0)
    set('uMag', r?.magnify ?? 0)
    set('uDisp', r?.dispersion ?? 0)
    set('uBlurCenter', r?.blurCenter ?? 0)
    set('uBlurEdge', r?.blurEdge ?? 0)
    // Blur level follows screen density (reference: 2.27 device px per design unit).
    set('uBlurShift', Math.log2(Math.max((unit * dpr) / 2.27, 1e-3)))
    set('uFrost', r?.frost ?? 0)
    set('uBackSkip', skip)
    set('uFrostBlur', Math.max(0, r?.blur ?? 0) / unit)
    set('uFrostMix', clamp(r?.blurMix ?? 1))
    // Radial bend: a share of the viewport per axis, as the SVG card's map was.
    const radial = Math.max(0, r?.radial ?? 0)
    set('uRadial', (radial * window.innerWidth) / unit, (radial * window.innerHeight) / unit)
    // Bezel bend: the bevel's width and the pull at the edge, in design units.
    const bezel = r?.bezel && r.bezel.depth > 0 ? r.bezel : undefined
    set('uBezel', bezel ? bezel.depth / unit : 0, bezel ? bezel.bend / unit : 0, bezel ? clamp(bezel.zoom ?? 1, 0.25, 8) : 1, bezel ? Math.max(0, bezel.split ?? 0) : 0)
    set('uBezelShine', bezel ? clamp(bezel.shine ?? 0) : 0)
    set('uCssPx', 1 / unit)
    set('uSize', devW, devH)
    set('uRoom', Math.max(0, m.room?.x ?? 0) * dpr, Math.max(0, m.room?.top ?? 0) * dpr)
    set('uUnit', unit * dpr)
    set('uDevicePx', 1 / (unit * dpr))
    set('uCenter', m.cx / unit, m.cy / unit)
    set('uHalf', Math.max(m.hx / unit, 0.5), Math.max(m.hy / unit, 0.5))
    const radius = Math.max(0, Math.min(m.radius, m.hx - 0.5, m.hy - 0.5) / unit)
    set('uRadius', radius)
    // (A bezel turns its way in round corners at least as round as it is wide.)
    const band = r ? (bezel ? bezel.depth / unit : (m.band ?? 0)) : 0
    set('uBand', band)
    const field = (corner        ) => Math.min(Math.max(corner, band), Math.max(0, (Math.min(m.hx, m.hy) - 0.5) / unit))
    set('uFieldRadius', field(radius))
    // Each corner's own radius, where the lens gives one; the body's radius in all four otherwise.
    const [tl, tr, br, bl] = m.corners ? m.corners.map((corner) => Math.max(0, Math.min(corner, m.hx - 0.5, m.hy - 0.5) / unit)) : [radius, radius, radius, radius]
    set('uCorners', tl, tr, br, bl)
    set('uFieldCorners', field(tl), field(tr), field(br), field(bl))
    set('uBodyX', m.bodyX / unit)
    set('uDrop', (m.droplet?.x ?? 0) / unit, (m.droplet?.r ?? 0) / unit, (m.droplet?.k ?? 0) / unit)
    const drops = m.droplets
    const dropCount = drops ? Math.min(DROP_NAMES.length, drops.length) : 0
    set('uDropCount', dropCount)
    for (let i = 0; i < dropCount; i++) set(DROP_NAMES[i], drops [i].x / unit, drops [i].y / unit, drops [i].r / unit, drops [i].k / unit)
    const blob = m.blob
    set('uBlob', (blob?.x ?? 0) / unit, (blob?.y ?? 0) / unit, (blob?.hx ?? 0) / unit, (blob?.hy ?? 0) / unit)
    set('uBlobShape', (blob?.r ?? 0) / unit, (blob?.k ?? 0) / unit)
    set('uBlobNeck', (blob?.neck?.x ?? 0) / unit, (blob?.neck?.w ?? 0) / unit)
    set('uBlobFade', blob?.fade?.amount ?? 0, blob?.fade?.reach ?? 0.5)
    const mat = blob?.material
    set('uBlobMat', clamp(mat?.frost ?? 0), Math.max(0, mat?.blur ?? 0) / unit, Math.max(0.05, mat?.bendCurve ?? 1.6), 0.35 * Math.max(0.05, mat?.bendDepth ?? 1))
    set('uBlobLine', Math.max(0, mat?.borderWidth ?? 0) / unit, clamp(mat?.borderAlpha ?? 0), mat ? 1 : 0, clamp(mat?.borderShade ?? 1))
    // (Without a colour or a saturation of its own, the blob's glass has the body's.)
    const look = mat?.color ?? m.color
    set('uBlobLook', look[0], look[1], look[2], Math.max(0, mat?.saturation ?? m.tune?.saturation ?? 1))
    set('uBevel', Math.max(m.bevel, 2))
    const k = m.tune ?? {}
    set('uRim', 0.55 * m.strength * (k.rim ?? 1))
    set('uCaustic', 0.08 * m.strength * (k.caustic ?? 1))
    set('uInner', 0.1 * m.strength * (k.inner ?? 1))
    set('uTopRefl', 0.3 * m.strength * (k.reflection ?? 1))
    set('uTopBase', 0.02 * m.strength * (k.reflection ?? 1))
    set('uRimWidth', Math.max(0.05, k.rimWidth ?? 1))
    set('uFresnel', 0.02 * (k.fresnel ?? 1))
    // The band is as deep as a share of the glass's shorter half, and of its reach on glass taller than that.
    const reached = m.reflection ? clamp(m.reflection.height * MIRROR.reach, MIRROR.reachMin, Math.max(MIRROR.reachMin, MIRROR.reachMax)) : 0
    const deep = (Math.max(0.01, MIRROR.depth) * Math.max(1, Math.min(m.hx, m.hy, reached || Infinity))) / unit
    set('uMirror', clamp(MIRROR.line) * mirror, MIRROR.band * mirror, deep, clamp(MIRROR.dim))
    set('uSoft', (Math.max(0, MIRROR.soft) * reached) / unit)
    const shares = Math.max(MIRROR.near + MIRROR.mid + MIRROR.far, 1e-3)
    set('uSeen', MIRROR.near / shares, MIRROR.mid / shares, MIRROR.far / shares, Math.max(0, MIRROR.gain))
    // The far side of the rim light takes the surroundings' colour on clear glass only.
    set('uBounce', Math.max(0, MIRROR.bounce), clamp(MIRROR.tint) * clear)
    set('uFall', Math.max(0.05, MIRROR.fall))
    set('uUnder', Math.max(0, MIRROR.under), Math.max(MIRROR.under + 1e-3, MIRROR.underFull))
    set('uBendCurve', Math.max(0.05, k.bendCurve ?? 1.6))
    set('uEdgeBand', 0.35 * Math.max(0.05, k.bendDepth ?? 1))
    set('uSaturation', Math.max(0, k.saturation ?? 1))
    set('uFrostEdge', Math.max(0.05, k.frostEdge ?? 1))
    set('uShadow', m.shadow * m.strength)
    set('uShadowSoft', m.shadowSoftness)
    set('uShadowOffset', m.shadowOffset)
    set('uShadowFlush', m.shadowFlush ? 1 : 0)
    set('uSurface', ...m.surface)
    set('uColor', ...m.color)
    set('uEdgeClear', m.edgeClear)
    set('uBorder', ...(m.border ?? m.color))
    // Under an outline the border line is as much wider as the outline covers of it.
    const outlined = m.outline && m.outline.alpha > 0 ? Math.max(0, m.outline.width) : 0
    set('uBorderWidth', m.border ? (Math.max(0, m.borderWidth ?? 1) + outlined) / unit : 0)
    set('uOutline', ...(m.outline?.color ?? m.color), outlined ? clamp(m.outline .alpha) : 0)
    set('uOutlineWidth', outlined / unit)
    set('uBorderAlpha', clamp(m.borderAlpha ?? 1))
    const { aim, mix: lightMix } = aimOf(m)
    set('uLightDir', Math.cos(aim), Math.sin(aim))
    set('uLightMix', lightMix)
    const glow = m.glow ?? flashOf(v)
    set('uGlow', (glow?.x ?? 0) / unit, (glow?.y ?? 0) / unit, (glow?.r ?? 0) / unit, Math.max(0, glow?.amount ?? 0))
    set('uGlowHalo', glow?.halo ? (glow.halo.around === 'blob' && blob ? 2 : 1) : 0, clamp(glow?.halo?.amount ?? 0))
    set('uGlowBlob', clamp(glow?.blob ?? 1))
    // Pointer light: what the pointer is doing to this glass is worked out here, where the
    // glass's place on screen is fresh; the light itself is advanced once a frame (stepLight).
    let lit = lights.get(v)
    // A glass that continues another takes that one's light (see `lightOf`), measured from here.
    const shared = m.lightOf && m.lightOf !== v ? lights.get(m.lightOf) : undefined
    if (shared) {
      lit = { ...shared, x: shared.x + shared.sx - shared.bodyX - m.screenX, y: shared.y + shared.sy - m.screenY }
    } else if (LIGHT.on && m.pointerLight !== false) {
      if (!lit) {
        const host = hostOf(v)
        lit = { glow: { x: 0, v: 0 }, x: 0, y: 0, press: false, key: false, free: !!host && getComputedStyle(host).pointerEvents === 'none', sx: 0, sy: 0, hx: 0, hy: 0, bodyX: 0, blob: null, onBlob: false }
        lights.set(v, lit)
      }
      lit.sx = m.screenX + m.bodyX
      lit.sy = m.screenY
      lit.hx = m.hx
      lit.hy = m.hy
      lit.bodyX = m.bodyX
      lit.blob = blob ? { x: blob.x, y: blob.y, hx: blob.hx, hy: blob.hy } : null
      // A held pointer lights the glass it is on, or comes onto (a lens arriving under it), until it lets go.
      // The light stays at the point of the glass it began at: it does not follow the pointer.
      const press = lit.press || (beam.id !== -1 && under(v, lit) && innermost(v))
      if (press !== lit.press) {
        relit = true
        if (press) {
          lit.x = beam.x - m.screenX
          lit.y = beam.y - m.screenY
          lit.onBlob = onBlob(lit) && (Math.abs(beam.x - lit.sx) > lit.hx || Math.abs(beam.y - lit.sy) > lit.hy)
        }
      }
      lit.press = press
    }
    const light = lit ? shineOf(lit, m) : null
    if (light) set('uLight', light[0] / unit, light[1] / unit, light[2] / unit, light[3])
    else set('uLight', 0, 0, 1, 0)
    // The glass it melts into (COHESION), as its shader takes them (see uNear in FRAGMENT).
    const near = v.button === true && COHESION.on ? nears.get(v) : undefined
    const count = near ? Math.min(NEAR, near.length / NEAR_VALUES) : 0
    set('uNearCount', count)
    if (count) set('uNearFade', Math.max(0.01, COHESION.lightFade))
    for (let i = 0; i < count; i++) {
      const names = NEAR_NAMES[i]
      for (let j = 0; j < names.length; j++) {
        const at = i * NEAR_VALUES + j * 4
        set(names[j], near [at], near [at + 1], near [at + 2], near [at + 3])
      }
      set(NEAR_PAIR[i], near [i * NEAR_VALUES + NEAR_VALUES - 2], near [i * NEAR_VALUES + NEAR_VALUES - 1])
    }
    // The same layers and the same uniforms as the frame on the canvas: nothing to draw.
    if (fresh && on.sent.length === sent.length && sent.every((value, i) => value === on.sent[i])) return
    on.sent = sent.slice()
    // The shared GL canvas only grows; each view is drawn into its bottom-left corner.
    if (glCanvas.width < devW || glCanvas.height < devH) {
      glCanvas.width = Math.max(glCanvas.width, devW)
      glCanvas.height = Math.max(glCanvas.height, devH)
    }
    gl.viewport(0, 0, devW, devH)
    // What lies beneath, what rides on top and what surrounds the glass: the pictures taken on
    // this frame are uploaded, the others are the ones this view already has.
    gl.activeTexture(gl.TEXTURE0)
    if (p && layers) p.held = upload(p.back, layers.back.canvas, true, part)
    else gl.bindTexture(gl.TEXTURE_2D, p?.back.tex ?? blank.back)
    gl.activeTexture(gl.TEXTURE1)
    if (p && layers?.front && fronted) upload(p.front, layers.front.canvas, false)
    else gl.bindTexture(gl.TEXTURE_2D, (fronted && p?.front.tex) || blank.front)
    // A new picture of the surroundings that shows what the last one did takes its place; one
    // that shows something new is mixed into what the glass reads, a little more on every frame.
    if (picture && begun) {
      // What the glass read until now is where the fade starts from.
      ;[picture.pic, picture.was] = [picture.was, picture.pic]
      gl.activeTexture(gl.TEXTURE5)
      upload(picture.next, around.canvas, true)
    } else if (picture) {
      gl.activeTexture(picture.since ? gl.TEXTURE5 : gl.TEXTURE2)
      upload(picture.since ? picture.next : picture.pic, around.canvas, true)
    }
    if (seen?.since) {
      if (share >= 1) settle(seen)
      else mix(seen, share, devW, devH)
    }
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, seen?.pic.tex || blank.back)
    send()
    // The frost's own pass (FROST_PASS): on large, softly frosted glass the frost is drawn first,
    // into a smaller picture that the glass then reads.
    const sigma = r && !blob?.material ? Math.max(0, r.blur ?? 0) * Math.min(1, Math.max(0.05, k.frostEdge ?? 1)) * dpr : 0
    const texel = sigma >= FROST_PASS.sigma && 4 * m.hx * m.hy * dpr * dpr >= FROST_PASS.area ? Math.min(FROST_PASS.most, Math.floor(sigma / FROST_PASS.texel)) : 0
    const fw = texel >= 2 ? Math.ceil(devW / texel) + 1 : 0
    const fh = texel >= 2 ? Math.ceil(devH / texel) + 1 : 0
    if (texel >= 2 && frostRoom(fw, fh)) {
      const sx = 1 / (texel * frostPic.w)
      const sy = 1 / (texel * frostPic.h)
      // The picture is not bound while it is drawn into.
      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D, blank.front)
      gl.bindFramebuffer(gl.FRAMEBUFFER, frostPic.fbo)
      // Nothing of what it held is kept: a GPU that draws in tiles need not load it back.
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0])
      gl.viewport(0, 0, fw, fh)
      gl.uniform4f(frostPassAt, 1, texel, sx, sy)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, devW, devH)
      gl.bindTexture(gl.TEXTURE_2D, frostPic.tex)
      gl.uniform4f(frostPassAt, 2, texel, sx, sy)
      frostPassHeld = 2
    } else if (frostPassHeld) {
      gl.uniform4f(frostPassAt, 0, 1, 0, 0)
      frostPassHeld = 0
    }
    // Only where this frame is anything but empty (see `shownOf`): the rest of the canvas is cleared.
    const only = shownOf(m, dpr, devW, devH, count, !!glow?.halo)
    if (only) {
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(only.x, devH - only.y - only.h, only.w, only.h)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    v.ctx.clearRect(0, 0, devW, devH)
    if (only) {
      gl.disable(gl.SCISSOR_TEST)
      v.ctx.drawImage(glCanvas, only.x, glCanvas.height - devH + only.y, only.w, only.h, only.x, only.y, only.w, only.h)
    } else v.ctx.drawImage(glCanvas, 0, glCanvas.height - devH, devW, devH, 0, 0, devW, devH)
    v.drawn?.()
  }

  /** Motion handed over from outside (see `drive` on GlassEngine): stepped first on every frame, until it rests. */
  const drivers = new Set                         ()
  const stepDrivers = (dt        ) => {
    let moving = false
    for (const step of [...drivers]) {
      if (step(dt)) moving = true
      else drivers.delete(step)
    }
    return moving
  }
  // Without the engine (its context is lost) that motion goes on, on frames of its own: nothing
  // draws, but the hosts still have to get where they were going.
  let coasting = false
  let coastedAt = 0
  const coast = (now        ) => {
    const dt = coastedAt ? Math.min((now - coastedAt) / 1000, 1 / 30) : 1 / 60
    coastedAt = now
    coasting = stepDrivers(dt)
    if (coasting) requestAnimationFrame(coast)
    else coastedAt = 0
  }
  const startCoast = () => {
    if (coasting || !drivers.size) return
    coasting = true
    requestAnimationFrame(coast)
  }

  let raf = 0
  let last = 0
  const frame = (now        ) => {
    raf = 0
    if (dead) return
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60
    last = now
    const still = reduced.matches
    const target = pointer.active && !still ? 1 : 0
    const before = pointer.mix
    pointer.mix += (target - pointer.mix) * Math.min(1, dt * 6)
    if (Math.abs(pointer.mix - target) < 0.002) pointer.mix = target
    const relight = pointer.moved || pointer.mix !== before
    pointer.moved = false
    let running = pointer.mix !== target
    busy = ranLast || running
    // Motion from outside the engine first: the glass it moves is measured and drawn after it, on this frame.
    if (stepDrivers(dt)) running = busy = true
    // Buttons melt into each other (COHESION): they are drawn after the rest, once every one has
    // been measured, so each melts into the others as they are on this frame.
    const melting = COHESION.on
    if (!melting && nears.size) {
      for (const v of nears.keys()) {
        v.near = undefined
        v.dirty = true
      }
      nears.clear()
    }
    const due                                                                                            = []
    /** A picture of the surroundings was asked for on this frame (`around`), and other glass waits for the next frame to ask for its own. */
    let walked = false
    let waiting = false
    let regroup = meltsChanged
    meltsChanged = false
    for (const v of views) {
      const stepped = v.step(dt, still)
      // After the view's own springs: its `grow` is this frame's.
      const pulled = stepPull(v, dt, still)
      const moving = stepped || pulled
      // (Both lights of a press: what a surface takes, and a button's flash.)
      const lit = stepLight(v, dt, still)
      const flashing = stepFlash(v, dt, still)
      const glowing = lit || flashing
      if (moving || glowing) running = busy = true
      const melts = melting && v.button === true
      if (melts && v.visible !== shownButtons.has(v)) regroup = true
      // Its picture of the surroundings is on its way to the next (MIRROR.fade): it is drawn on
      // this frame too, and puts itself back for as long as that lasts. (Glass out of sight is
      // not drawn: its fade is over by the time it is seen again.)
      let fading = turning.delete(v)
      if (!v.visible) continue
      const again = v.repaint === true
      // What surrounds it has changed (`around`): its picture of that is due, and the glass is
      // drawn for it as for a fade, with the layers it has. Glass that mirrors nothing has none.
      // One such picture a frame: each is a walk of the page around the glass, and the glasses
      // told on one frame (the buttons beside one list) take theirs a frame apart, which in a
      // fade of MIRROR.fade does not show; all on one frame made that frame late.
      if (v.around === 'changed') {
        const a = mirrored.get(v)
        if (a && walked) waiting = true
        else {
          v.around = undefined
          if (a) walked = fading = a.due = true
        }
      }
      if (moving || glowing || v.dirty || again || relight || fading) {
        // Nothing but that fade: the page's picture is not read again for it.
        const kept = !(moving || glowing || v.dirty || again || relight)
        const refresh = v.dirty
        v.dirty = false
        v.repaint = false
        // Only the light moved: the layers are as they were, so they are not painted again.
        const lightOnly = !(moving || glowing || refresh || again)
        if (melts) due.push({ v, refresh, repaint: moving || refresh || again, kept, lightOnly })
        else draw(v, refresh, moving || refresh || again, undefined, kept, lightOnly)
      }
    }
    if (melting && (due.length || regroup)) {
      const lensOf = new Map                             ()
      for (const d of due) lensOf.set(d.v, d.v.lens(d.refresh))
      const { changed, regrouped } = cohere(lensOf)
      // A button whose neighbours moved is drawn again too; one that melts into other glass now (or
      // no longer) paints what lies behind it again, leaving that glass out (or taking it back in).
      for (const d of due) draw(d.v, d.refresh, d.repaint || regrouped.has(d.v), lensOf.get(d.v), d.kept, d.lightOnly && !changed.has(d.v) && !regrouped.has(d.v))
      for (const v of changed) if (v.visible && !due.some((d) => d.v === v)) draw(v, false, regrouped.has(v), lensOf.get(v))
    }
    // A view may have woken the engine during this frame (a popup that has just gone back in
    // does): the next frame is then already asked for, and asking again would start a second
    // loop beside this one, for as long as anything on the page moves.
    // A draw found the pointer on (or off) some glass: its light starts on the next frame.
    if (relit) running = true
    relit = false
    // Pictures of the surroundings that waited while something moved or was lit (or were taken
    // then, having waited as long as they may) are taken once all is still, at once: the glass
    // that takes one is drawn again on the next frame.
    if (running) for (const a of pictured) a.busy = true
    pictured.length = 0
    ranLast = running
    if (running) wake()
    else {
      if (!raf) last = 0
      let again = false
      for (const [v, a] of mirrored) {
        if (!a.busy) continue
        a.busy = false
        a.due = true
        a.at = 0
        v.repaint = true
        again = true
      }
      if (again) wake()
    }
    // A fade of the surroundings asks for the next frame and for nothing else: it is no motion on
    // the page, and no picture waits for it to end.
    if (turning.size || waiting) wake()
  }
  const wake = () => {
    if (!raf && !dead) raf = requestAnimationFrame(frame)
  }
  const invalidateAll = () => {
    for (const v of views) v.dirty = true
    wake()
  }

  // A box that scrolls within a rim's reach changes what that rim mirrors, under the glass or
  // beside it (a column of slides next to a button), and tells the glass nothing. So the engine
  // listens for every glass that mirrors, whatever it is made of. No picture of the surroundings
  // is taken while the box scrolls, not even one the glass asks for itself (a dot chosen in it):
  // once no scroll has been heard for AROUND_REST the box has come to rest, and every glass
  // beside it takes its picture again, one for the whole scroll (see `around` on GlassView). A
  // box is measured against the glass once, on the first scroll of a run; after that a scroll
  // costs nothing. A page that scrolls takes the glass and its surroundings along, and a box
  // with the glass inside it is its owner's to follow: neither is heard here.
  const AROUND_REST = 120
  const scrolling = { at: 0, timer: 0, boxes: new Set         (), beside: new Set           () }
  const rested = () => {
    const left = AROUND_REST - (performance.now() - scrolling.at)
    if (left > 1) {
      scrolling.timer = window.setTimeout(rested, left)
      return
    }
    scrolling.timer = 0
    scrolling.boxes.clear()
    let any = false
    for (const v of scrolling.beside) {
      if (!views.has(v)) continue
      v.around = 'changed'
      any = true
    }
    scrolling.beside.clear()
    if (any) wake()
  }
  window.addEventListener(
    'scroll',
    (e) => {
      const box = e.target instanceof Element ? e.target : null
      if (!box || !mirrored.size) return
      if (!scrolling.boxes.has(box)) {
        scrolling.boxes.add(box)
        let b
        for (const [v, a] of mirrored) {
          if (!v.visible || !a.w || scrolling.beside.has(v) || box.contains(v.canvas)) continue
          b ??= box.getBoundingClientRect()
          const c = v.canvas.getBoundingClientRect()
          if (!(b.right > c.left - a.reach && b.left < c.right + a.reach && b.bottom > c.top - a.reach && b.top < c.bottom + a.reach)) continue
          scrolling.beside.add(v)
          v.around = 'moving'
        }
      }
      // (The event's own time; the wait runs for the boxes too, so that each is measured again on its next run.)
      scrolling.at = e.timeStamp
      if (!scrolling.timer) scrolling.timer = window.setTimeout(rested, AROUND_REST)
    },
    { passive: true, capture: true },
  )

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
      pointer.moved = true
      wake()
    },
    { passive: true },
  )
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.active = false
    pointer.moved = true
    wake()
  })
  // Pull (PULL): a press holds the innermost glass under it that asks to be pulled, and it is
  // followed over the whole window until it lets go.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!PULL.on || e.button !== 0 || reduced.matches || !(e.target instanceof Node) || HANDED_ON.has(e)) return
      let held                   = null
      let heldHost                     = null
      for (const v of views) {
        const host = hostOf(v)
        if (v.pull !== true || !host || !host.contains(e.target) || host.matches(':disabled, [data-disabled], [aria-disabled="true"]')) continue
        if (pulls.get(v)?.by) return
        if (!heldHost || heldHost.contains(host)) {
          held = v
          heldHost = host
        }
      }
      if (!held || !heldHost) return
      const p = pulledOf(held)
      // The host's own translate is read while the pull's is off it.
      if (!p.moved) {
        const own = getComputedStyle(heldHost).translate
        p.own = !own || own === 'none' ? null : own.split(' ')
      }
      const at = restOf(heldHost, p)
      p.by = { id: e.pointerId, x: e.clientX, y: e.clientY, nowX: e.clientX, nowY: e.clientY, cx: at.x, cy: at.y, lastX: at.x, lastY: at.y, size: Math.max(heldHost.offsetWidth, heldHost.offsetHeight) }
      p.driftX = p.driftY = 0
      held.held = true
      wake()
    },
    { passive: true, capture: true },
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      for (const p of pulls.values()) {
        if (p.by?.id !== e.pointerId) continue
        p.by.nowX = e.clientX
        p.by.nowY = e.clientY
        wake()
      }
    },
    { passive: true, capture: true },
  )
  const unhold = (e              ) => {
    for (const [v, p] of pulls) {
      if (p.by?.id !== e.pointerId) continue
      letGo(v, p)
      wake()
    }
  }
  window.addEventListener('pointerup', unhold, { passive: true, capture: true })
  window.addEventListener('pointercancel', unhold, { passive: true, capture: true })
  // Pointer light (LIGHT): where the lighting pointer is, what it is over and whether it is held.
  // Which glass that lights is decided when each glass is drawn, so every change asks for a frame.
  const lightMoved = () => {
    pointer.moved = true
    wake()
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      // Only the held pointer counts (a lens may come under it): one that moves over the page without pressing asks for nothing.
      if (!LIGHT.on || e.pointerId !== beam.id) return
      beam.x = e.clientX
      beam.y = e.clientY
      beam.over = e.target
      lightMoved()
    },
    { passive: true, capture: true },
  )
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!LIGHT.on || e.button !== 0 || HANDED_ON.has(e)) return
      beam.x = e.clientX
      beam.y = e.clientY
      beam.over = e.target
      beam.id = e.pointerId
      lightMoved()
    },
    { passive: true, capture: true },
  )
  const lift = (e              ) => {
    if (e.pointerId !== beam.id) return
    beam.id = -1
    for (const s of lights.values()) s.press = false
    lightMoved()
  }
  window.addEventListener('pointerup', lift, { passive: true, capture: true })
  window.addEventListener('pointercancel', lift, { passive: true, capture: true })
  // A button's flash (GLOW): a press lights the innermost button under it where it lands, and
  // holds it until that pointer lets go; Space or Enter lights the focused button's centre.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || HANDED_ON.has(e) || !(e.target instanceof Node)) return
      // A choice pressed inside a surface lights that surface around it.
      const choice = e.target instanceof Element ? e.target.closest             (CHOICES) : null
      const chosen = choice && !choice.matches('[data-disabled], [aria-disabled="true"]') ? choice : null
      let hit                   = null
      let hitHost                     = null
      for (const v of views) {
        const host = hostOf(v)
        if (!host || host.matches(':disabled, [data-disabled], [aria-disabled="true"]')) continue
        if (v.button === true ? !(v.pressArea ?? host).contains(e.target) : !chosen || v.choices === false || !v.visible || !host.contains(chosen)) continue
        if (!hitHost || hitHost.contains(host)) {
          hit = v
          hitHost = host
        }
      }
      const f = hit && flash(hit, e.clientX, e.clientY, hit.button === true ? undefined : (chosen ?? undefined))
      if (f) f.by = e.pointerId
    },
    { passive: true, capture: true },
  )
  const unflash = (e              ) => {
    for (const f of flashes.values()) {
      if (f.by !== e.pointerId) continue
      f.by = -1
      wake()
    }
  }
  window.addEventListener('pointerup', unflash, { passive: true, capture: true })
  window.addEventListener('pointercancel', unflash, { passive: true, capture: true })
  const flashKey = (e               ) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    const down = e.type === 'keydown'
    if (down && e.repeat) return
    if (!down) {
      for (const f of flashes.values()) f.key = false
      return wake()
    }
    const focused = document.activeElement
    if (!focused) return
    // On a surface, the key chooses the focused choice: the light starts at its middle.
    const choice = focused.closest             (CHOICES)
    const chosen = choice && !choice.matches('[data-disabled], [aria-disabled="true"]') ? choice : null
    let surface                   = null
    let surfaceHost                     = null
    for (const v of views) {
      const host = hostOf(v)
      if (!host || host.matches(':disabled, [data-disabled], [aria-disabled="true"]')) continue
      if (v.button === true) {
        if (!focused.contains(v.canvas)) continue
        const f = flash(v)
        if (f) f.key = true
      } else if (chosen && v.choices !== false && v.visible && host.contains(chosen) && (!surfaceHost || surfaceHost.contains(host))) {
        surface = v
        surfaceHost = host
      }
    }
    if (surface && chosen) {
      const r = chosen.getBoundingClientRect()
      const f = flash(surface, r.left + r.width / 2, r.top + r.height / 2, chosen)
      if (f) f.key = true
    }
    wake()
  }
  window.addEventListener('keydown', flashKey, true)
  window.addEventListener('keyup', flashKey, true)
  window.addEventListener(
    'focusout',
    () => {
      for (const f of flashes.values()) f.key = false
      wake()
    },
    true,
  )
  // Space or Enter on the focused control lights the middle of its glass while the key is down.
  const key = (e               ) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    const down = e.type === 'keydown'
    if (down && (!LIGHT.on || e.repeat)) return
    const focused = document.activeElement
    for (const [v, s] of lights) {
      const held = down && !s.free && !!focused && focused.contains(v.canvas)
      if (held && !s.key && !s.press) {
        s.x = s.bodyX
        s.y = 0
      }
      s.key = held
    }
    wake()
  }
  window.addEventListener('keydown', key, true)
  window.addEventListener('keyup', key, true)
  window.addEventListener(
    'focusout',
    () => {
      for (const s of lights.values()) s.key = false
      wake()
    },
    true,
  )
  // Theme switches (class="dark", data-theme, color-scheme) re-read every colour.
  new MutationObserver(invalidateAll).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-theme', 'style'],
  })
  new MutationObserver(invalidateAll).observe(document.body, { attributes: true, attributeFilter: ['data-theme'], subtree: true })
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', invalidateAll)
  // A radial bend scales with the viewport.
  window.addEventListener('resize', invalidateAll, { passive: true })
  glCanvas.addEventListener('webglcontextlost', () => {
    dead = true
    for (const v of views) {
      v.lost()
      v.ctx.clearRect(0, 0, v.canvas.width, v.canvas.height)
    }
    // No frame comes after this: the hosts get back what the engine wrote on them.
    for (const [v, p] of pulls) {
      const host = hostOf(v)
      v.held = false
      if (host && p.moved) host.style.translate = ''
      if (host && p.scaled) host.style.scale = ''
    }
    pulls.clear()
    startCoast()
    engine = undefined
  })

  return {
    add: (v) => {
      views.add(v)
      meltsChanged = true
      wake()
    },
    remove: (v) => {
      views.delete(v)
      lights.delete(v)
      flashes.delete(v)
      // The glass that melted into it lets go.
      if (v.button === true) {
        meltsChanged = true
        wake()
      }
      nears.delete(v)
      shownButtons.delete(v)
      v.near = undefined
      const pulled = pulls.get(v)
      if (pulled) {
        pulls.delete(v)
        v.held = false
        const host = hostOf(v)
        if (host && pulled.moved) host.style.translate = ''
        if (host && pulled.scaled) host.style.scale = ''
      }
      const a = mirrored.get(v)
      if (a) {
        mirrored.delete(v)
        turning.delete(v)
        clearTimeout(a.timer)
        gl.deleteTexture(a.pic.tex)
        gl.deleteTexture(a.was.tex)
        gl.deleteTexture(a.next.tex)
      }
      const p = painted.get(v)
      if (!p) return
      painted.delete(v)
      gl.deleteTexture(p.back.tex)
      gl.deleteTexture(p.front.tex)
    },
    wake,
    light: (v, how) => {
      // (Not asked whether it takes presses: a button that has just finished its action takes none, and is the one this is for.)
      if (v.button === true || how?.press) flash(v, undefined, undefined, undefined, how?.on, how?.press === true && v.button !== true, how?.brief)
      else flash(v, undefined, undefined, how?.on ?? hostOf(v) ?? undefined, undefined, false, how?.brief)
    },
    lit: (v) => (flashes.get(v)?.glow.x ?? 0) > 0.004 || (lights.get(v)?.glow.x ?? 0) > 0.004,
    drive: (step) => {
      drivers.add(step)
      if (dead) startCoast()
      else wake()
      return () => void drivers.delete(step)
    },
    resolveColor,
  }
}

let engine

/** The shared engine (created on first use, client only). `null` = no WebGL2: use the CSS look. */
function getGlassEngine()                     {
  if (typeof window === 'undefined') return null
  if (engine === undefined) engine = createEngine()
  return engine
}

return {SPRINGS,clamp,getGlassEngine,lerp,stepSpring,surfaceColorOf,BUD,DESIGN_HEIGHT,PULL,TEMPO_CSS,cohesionSoftness,mixRgb,rgbCss,smooth,onGlassTempo,tempoOf};
})();
// GlassLens and GlassLayer use a local DOM mount instead of React lifecycle hooks.
const {bind}=(()=>{
const OPTION_UNITS = 80
const OPTICS = (OPTION_UNITS * 1.35) / 120
/** The lens swells while it travels: width +12 %, height +35 %. */
const TRAVEL_W = 0.12
const TRAVEL_H = 0.35
/** A press on another option is held this long (ms) before glass appears under it; a quicker click sends the lens travelling. */
const HOLD = 100
/** The click that chooses comes right after the press is let go: this long (ms) without one, and the glass that appeared goes out. */
const GRACE = 80

/** An option's centre and size; `r` = its corner radius in px, null for a pill. */


/** The corner radius of `el` in px (`rounded-lg`, `50%`) on a w × h box. */
function cornerOf(el         , w        , h        ) {
  const v = getComputedStyle(el).borderTopLeftRadius
  return v.endsWith('%') ? (Math.min(w, h) * parseFloat(v)) / 100 : parseFloat(v) || 0
}

const svgCache = new WeakMap                                        ()

function drawSvg(ctx                          , el               , color        , x        , y        , w        , h        , redraw            ) {
  let byColor = svgCache.get(el)
  if (!byColor) svgCache.set(el, (byColor = new Map()))
  let img = byColor.get(color)
  if (!img) {
    const clone = el.cloneNode(true)
    clone.removeAttribute('class')
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(w))
    clone.setAttribute('height', String(h))
    clone.style.color = color
    img = new Image()
    img.onload = redraw
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`
    byColor.set(color, img)
  }
  if (img.complete && img.naturalWidth) ctx.drawImage(img, x, y, w, h)
}

const visible = (c        ) => !!c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c)

/**
 * Paints the container into `back` (everything beneath the lens) and the labels into `front` in
 * the selected colour. `through` is the colour a label has beneath the clear lens.
 */
function paintOptions(
  back                          ,
  front                          ,
  root             ,
  selectedColor        ,
  through                         ,
  redraw            ,
) {
  const o = root.getBoundingClientRect()
  let lang
  try {
    lang = Intl.getCanonicalLocales(document.documentElement.lang)[0]
  } catch {
    // Not a language tag: the default locale's rules apply.
  }
  const walk = (el         ) => {
    if (el instanceof HTMLCanvasElement || el.hasAttribute('data-glass-highlight')) return
    const st = getComputedStyle(el)
    if (st.display === 'none' || st.visibility === 'hidden') return
    const r = el.getBoundingClientRect()
    const x = r.left - o.left
    const y = r.top - o.top
    if (el instanceof SVGSVGElement) {
      if (r.width < 1 || r.height < 1) return
      drawSvg(back, el, through(st.color), x, y, r.width, r.height, redraw)
      drawSvg(front, el, selectedColor, x, y, r.width, r.height, redraw)
      return
    }
    if (st.display !== 'contents' && r.width > 1 && r.height > 1) {
      const radius = Math.min(parseFloat(st.borderTopLeftRadius) || 0, r.width / 2, r.height / 2)
      if (visible(st.backgroundColor)) {
        back.beginPath()
        back.roundRect(x, y, r.width, r.height, radius)
        back.fillStyle = st.backgroundColor
        back.fill()
      }
      const bw = parseFloat(st.borderTopWidth) || 0
      if (bw > 0 && st.borderTopStyle !== 'none' && visible(st.borderTopColor)) {
        back.beginPath()
        back.roundRect(x + bw / 2, y + bw / 2, r.width - bw, r.height - bw, Math.max(0, radius - bw / 2))
        back.lineWidth = bw
        back.strokeStyle = st.borderTopColor
        back.stroke()
      }
    }
    for (const n of el.childNodes) {
      if (n instanceof Element) walk(n)
      else if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) {
        const range = document.createRange()
        range.selectNodeContents(n)
        const m = range.getBoundingClientRect()
        if (m.width < 1) continue
        // Labels are drawn as the page shows them (`uppercase` tabs).
        const raw = n.textContent.trim()
        const text = st.textTransform === 'uppercase' ? raw.toLocaleUpperCase(lang) : st.textTransform === 'lowercase' ? raw.toLocaleLowerCase(lang) : raw
        for (const [ctx, color] of [
          [back, through(st.color)],
          [front, selectedColor],
        ]         ) {
          ctx.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
          ctx.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing
          ctx.textAlign = 'left'
          ctx.textBaseline = 'alphabetic'
          const mt = ctx.measureText(text)
          ctx.fillStyle = color
          ctx.fillText(text, m.left - o.left, m.top - o.top + (m.height - mt.fontBoundingBoxAscent - mt.fontBoundingBoxDescent) / 2 + mt.fontBoundingBoxAscent)
        }
      }
    }
  }
  walk(root)
}


function bind(root, canvas, onTravel){
  const disabled=false, orientation="horizontal";
  const syncRef={current:null};
  const dispose = (()=>{
    const ctx = canvas?.getContext('2d')
    const engine = disabled ? null : getGlassEngine()
    if (!canvas || !root || !ctx || !engine) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

    let target             = null
    let active = false
    let vertical = false
    let guided                = null; let pressed = false
    /** The one pointer a press follows: a second finger on the options changes nothing. */
    let finger = -1
    /** Whether the selection last changed by a key (an arrow): the lens is there at once then, as a key is pressed often. */
    let byKey = false
    /** Drag coordinates along the container; after `appear()`, the cross-axis coordinate stays where the press landed. */
    let dragX                = null
    let dragY                = null
    /** Glass that appeared under a press on another option, apart from the selection: nothing is chosen yet. */
    let apart = false
    /** That glass going out again: the press ended and chose nothing. */
    let leaving = false
    let holdTimer = 0
    let graceTimer = 0
    /** The selected highlight, faded out while the glass is apart from it. */
    let fade                   = null
    let color      = [0, 0, 0]
    let surface      = [1, 1, 1]
    let selectedColor = 'white'
    /** The track the options sit on, as the clear lens shows it. */
    let track      = [1, 1, 1]
    const luminance = (c                   ) => {
      const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    /** How well a colour reads on the track: its contrast with it, 1 to 21. */
    const reads = (css        ) => {
      const c = engine.resolveColor(css)
      const a = luminance([0, 1, 2].map((i) => lerp(track[i], c[i], c[3])))
      const b = luminance(track)
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    }
    // Beneath the clear lens a label takes the selected colour too, so the colour changes at the
    // lens's edge. Not where the label would be lost on the track: there it keeps its own.
    const through = (own        ) => (reads(selectedColor) >= reads(own) ? selectedColor : own)
    const mx         = { x: 0, v: 0 }
    const my         = { x: 0, v: 0 }
    const mw         = { x: 0, v: 0 }
    const mh         = { x: 0, v: 0 }
    /** Corner radius (px) of a rounded-rectangle lens; it travels with the size. */
    const mr         = { x: 0, v: 0 }
    const press         = { x: 0, v: 0 }
    /** The size of glass that appears apart from the selection: it grows out of the press, 0 to 1. */
    const bud         = { x: 1, v: 0 }
    const place = (b     ) => {
      mx.x = b.x
      my.x = b.y
      mw.x = b.w
      mh.x = b.h
      mr.x = b.r ?? Math.min(b.w, b.h) / 2
      mx.v = my.v = mw.v = mh.v = mr.v = 0
    }
    const options = () =>
      [...root.querySelectorAll             ('[role="radio"], [role="tab"]')].map((el) => {
        const a = root.getBoundingClientRect()
        const b = el.getBoundingClientRect()
        return { el, x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height }
      })
    const isColumn = (list                            ) =>
      list.length >= 2 &&
      Math.min(...list.map((o) => o.x + o.w / 2)) > Math.max(...list.map((o) => o.x - o.w / 2)) &&
      Math.max(...list.map((o) => o.y)) - Math.min(...list.map((o) => o.y)) > 0.5
    const syncOrientation = () => {
      if (orientation === 'vertical' || orientation === 'horizontal') vertical = orientation === 'vertical'
      else {
        const attr = root.getAttribute('aria-orientation') ?? root.getAttribute('data-orientation')
        vertical = attr === 'vertical' || attr === 'horizontal' ? attr === 'vertical' : isColumn(options())
      }
      root.style.touchAction = vertical ? 'pan-x' : 'pan-y'
    }
    const clampGoal = (x        , y        , all                            , near                                    , r               )      => {
      if (vertical) {
        const ys = all.map((o) => o.y)
        return { x: near.x, y: clamp(y, Math.min(...ys), Math.max(...ys)), w: near.w, h: near.h, r }
      }
      const xs = all.map((o) => o.x)
      return { x: clamp(x, Math.min(...xs), Math.max(...xs)), y: near.y, w: near.w, h: near.h, r }
    }
    const nearest = (x        , y        , list = options()) => {
      const col = vertical && isColumn(list)
      let best                                            = null
      let d = Infinity
      for (const o of list) {
        const dd = vertical
          ? Math.abs(o.y - y) + (col ? 0 : Math.max(0, Math.abs(o.x - x) - o.w / 2) * 4)
          : Math.abs(o.x - x) + Math.abs(o.y - y) * 4
        if (dd < d) {
          d = dd
          best = o
        }
      }
      return best
    }
    const stop = () => {
      active = false
      press.x = press.v = 0
      apart = leaving = false
      bud.x = 1
      bud.v = 0
      fade?.cancel()
      fade = null
      if (target) place(target)
      delete root.dataset.glassMoving
      delete root.dataset.glassTraveling
      view.dirty = true
      setTimeout(() => {
        const el = root.querySelector('[data-glass-highlight]')?.parentElement
        if (!active && el) selectedColor = getComputedStyle(el).color
      }, 400)
    }
    let wasTraveling = false
    const start = () => {
      if (active || !target) return
      place(target)
      active = true
    }

    const view            = {
      canvas,
      ctx,
      dirty: false,
      visible: false,
      step: (dt, still) => {
        if (!active || !target) return false
        if (still) {
          stop()
          return false
        }
        let goal      = target
        const dragging = dragX !== null || dragY !== null
        if (guided !== null) {
          const all = options()
          const i = Math.min(all.length - 2, Math.floor(guided))
          const left = all[i], right = all[i+1], f = guided - i
          goal = { ...target, x: lerp(left.x, right.x, f), w: lerp(left.w, right.w, f) }
          place(goal)
        } else if (dragging) {
          const all = options()
          const px = dragX ?? mx.x
          const py = dragY ?? my.x
          const near = nearest(px, py, all)
          if (near && all.length) goal = clampGoal(px, py, all, near, target.r)
        } else if (apart) goal = { x: mx.x, y: my.x, w: mw.x, h: mh.x, r: target.r } // Let go, it stays where it appeared.
        const spring = dragging ? SPRINGS.drag : SPRINGS.slide
        const startX = mx.x; const a = stepSpring(mx, goal.x, spring, dt); if (guided === null && (mx.x !== startX || dragging)) onTravel?.(mx.x - startX, goal.w, mx.x, dragging)
        const b = stepSpring(my, goal.y, spring, dt)
        const c = stepSpring(mw, goal.w, spring, dt)
        const d = stepSpring(mh, goal.h, spring, dt)
        const f = goal.r !== null && stepSpring(mr, goal.r, spring, dt)
        // The lens stays clear until it is within 6 % of an option's size along its axis from its target.
        const traveling = !dragging && Math.hypot(mx.x - goal.x, my.x - goal.y) > (vertical ? target.h : target.w) * 0.06
        // A lens that arrives by itself is lit softly as it lands (the engine's rule, above GLOW).
        if (wasTraveling && !traveling && !pressed && !apart && !leaving) engine.light(view, { brief: true })
        wasTraveling = traveling
        // Glass apart from the selection stays clear, on its way out too.
        const open = guided !== null || pressed || traveling || apart
        if (!open || leaving) delete root.dataset.glassTraveling
        else if ('glassMoving' in root.dataset) root.dataset.glassTraveling = ''
        const e = stepSpring(press, guided !== null ? 0.83 : open ? 1 : 0, SPRINGS.press, dt)
        const g = stepSpring(bud, leaving ? 0 : 1, SPRINGS.press, dt)
        if (leaving && bud.x < 0.02) {
          stop()
          return false
        }
        const moving = a || b || c || d || e || f || g
        // The lens has landed, and stays for as long as its light does: handed back to the flat
        // highlight sooner, the rest of the light would go out in one frame.
        if (guided === null && !moving && !pressed && !apart && !engine.lit(view)) stop()
        return moving
      },
      lens: () => {
        if (!active || !target) return null
        // Glass that appears apart from the selection grows out of the press, whole and already
        // clear: the open lens, scaled about its centre.
        const s = clamp(bud.x, 0, 1.15)
        if (s < 0.02) return null
        const p = clamp(press.x, -0.12, 1.15)
        const pc = clamp(press.x)
        const frost = 1 - pc
        const padX = 16
        // Room for the larger of the lens and its target: it may travel between sizes.
        const tall = Math.max(target.h, mh.x)
        const padTop = Math.round(tall * 0.3 + 6)
        const padBottom = Math.round(tall * 1.1 + 8)
        const box = root.getBoundingClientRect()
        // The optics follow the lens's own height, so they scale as it changes size.
        const unit = (mh.x / OPTION_UNITS) * s
        const swell = 1 + TRAVEL_H * p
        const hx = (mw.x / 2) * (1 + TRAVEL_W * p) * s
        const hy = (mh.x / 2) * swell * s
        const bevel = lerp(OPTION_UNITS * 0.42, 62 * OPTICS, pc)
        const pill = target.r === null
        // The highlight's corners, growing with the glass; a pill stays a pill.
        const radius = pill ? 999 : Math.min(mr.x * swell * s, hx, hy)
        return {
          left: -padX,
          top: -padTop,
          width: root.offsetWidth + 2 * padX,
          height: root.offsetHeight + padTop + padBottom,
          unit,
          cx: padX + mx.x,
          cy: padTop + my.x,
          hx,
          hy,
          radius,
          bodyX: 0,
          // Shading deeper than a square corner would meet in diagonal seams: the bevel stays
          // within the corner, and the bend keeps the depth it has on a pill.
          bevel: pill ? bevel : Math.min(bevel, (radius / unit) * 1.2),
          band: pill ? undefined : bevel * 0.35,
          shadow: 0.12 * lerp(0.55, 1, pc),
          shadowSoftness: 34 * OPTICS * lerp(0.6, 1, pc),
          shadowOffset: 22 * OPTICS * lerp(0.5, 1, pc),
          strength: pc,
          color,
          surface,
          edgeClear: 0,
          refraction: {
            paint: (back, front) => {
              back.translate(padX, padTop)
              front.translate(padX, padTop)
              paintOptions(back, front, root, selectedColor, through, () => {
                view.dirty = true
                engine.wake()
              })
            },
            refract: lerp(6, 37, pc) * OPTICS * lerp(0.06, 1, pc),
            magnify: 0.12 * pc,
            dispersion: 0.12 * pc,
            blurCenter: lerp(0.35, 4, frost),
            blurEdge: lerp(2.2, 4, frost),
            frost,
          },
          cursorLight: true,
          pointerLight: true,
          // What the lens's rim mirrors while it travels (clear): the page around the options.
          reflection: {
            height: tall,
            paint: (around, reach) => {
              drawAround(around, document.body, { left: box.left - padX, top: box.top - padTop, width: root.offsetWidth + 2 * padX, height: root.offsetHeight + padTop + padBottom }, reach, {
                skip: (el) => el === canvas || el.hasAttribute('data-glass-skip'),
                onStale: () => {
                  view.dirty = true
                  engine.wake()
                },
              })
            },
          },
          screenX: box.left + mx.x,
          screenY: box.top + my.x,
        }
      },
      // The flat highlight hides only once the lens has drawn its first frame.
      drawn: () => {
        if (!active || 'glassMoving' in root.dataset) return
        root.dataset.glassMoving = ''
        root.dataset.glassTraveling = ''
      },
      lost: () => {
        clearTimeout(holdTimer)
        clearTimeout(graceTimer)
        pressed = false
        finger = -1
        dragX = dragY = null
        stop()
      },
    }

    const measure = ()             => {
      const hl = root.querySelector             ('[data-glass-highlight]')
      const el = hl?.parentElement
      if (!hl || !el) return null
      const a = root.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      if (b.width < 2 || b.height < 2) return null
      const c = engine.resolveColor(getComputedStyle(hl).backgroundColor)
      color = [c[0], c[1], c[2]]
      const s = engine.resolveColor(surfaceColorOf(root.parentElement))
      surface = [s[0], s[1], s[2]]
      const t = engine.resolveColor(getComputedStyle(root).backgroundColor)
      track = [lerp(s[0], t[0], t[3]), lerp(s[1], t[1], t[3]), lerp(s[2], t[2], t[3])]
      const st = getComputedStyle(el)
      if (!active) selectedColor = st.color
      // The corners the highlight shows: its own, or its option's when the option clips it.
      let r = cornerOf(hl, b.width, b.height)
      if (st.overflowX !== 'visible' || st.overflowY !== 'visible') r = Math.max(r, cornerOf(el, b.width, b.height))
      const w = b.width
      const h = b.height
      return { x: b.left - a.left + w / 2, y: b.top - a.top + h / 2, w, h, r: r >= Math.min(w, h) / 2 - 0.5 ? null : r }
    }
    const sync = (slide         ) => {
      const keepColor = selectedColor
      const old = target
      const next = measure()
      const same =
        !!next &&
        !!old &&
        Math.abs(next.x - old.x) < 0.5 &&
        Math.abs(next.y - old.y) < 0.5 &&
        Math.abs(next.w - old.w) < 0.5 &&
        Math.abs(next.h - old.h) < 0.5 &&
        next.r === old.r
      if (same) return
      // Glass that appeared under the press is the selection's lens from here on: it settles.
      if (apart) {
        apart = leaving = false
        clearTimeout(graceTimer)
        fade?.cancel()
        fade = null
      }
      if (!slide || byKey || !next || !old || !view.visible || reduced.matches) {
        target = next
        if (active && !pressed) stop()
        return
      }
      selectedColor = keepColor
      start()
      target = next
      engine.wake()
    }
    syncRef.guide = (value               ) => {
      if (guided === value) return
      guided = value
      if (value !== null) start()
      view.dirty = true
      engine.wake()
    }
    syncRef.current = sync
    sync(false)

    // Press, drag, release. The pointer is not captured: a tap still clicks the option.
    let downX = 0
    let downY = 0
    let moved = false
    const localX = (e              ) => e.clientX - root.getBoundingClientRect().left
    const localY = (e              ) => e.clientY - root.getBoundingClientRect().top
    // Glass appears under a press held on another option: it grows out of the press, already
    // clear, while the selected highlight fades. Nothing is chosen until the press is let go.
    const appear = () => {
      holdTimer = 0
      if (!pressed || active || !target || !view.visible) return
      const all = options()
      if (!all.length) return
      const x = dragX ?? downX
      const y = dragY ?? downY
      const near = nearest(x, y, all)
      if (!near) return
      place(clampGoal(x, y, all, near, target.r))
      bud.x = bud.v = 0
      press.x = 1
      press.v = 0
      apart = active = true
      dragX = x
      dragY = y
      // 140 ms: the highlight is gone, and on the way out back, before the glass has grown or gone.
      const hl = root.querySelector('[data-glass-highlight]')
      fade = hl?.animate([{ opacity: getComputedStyle(hl).opacity }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'both' }) ?? null
      engine.wake()
    }
    // The press chose nothing: the glass goes back into the point it grew from, and the highlight returns.
    const leave = () => {
      graceTimer = 0
      if (!apart || pressed) return
      leaving = true
      fade?.reverse()
      engine.wake()
    }
    const onMove = (e              ) => {
      if (e.pointerId !== finger) return
      const x = localX(e)
      const y = localY(e)
      if (!moved && Math.abs(vertical ? y - downY : x - downX) < 4) return
      moved = true
      if (vertical) dragY = y
      else dragX = x
      // Dragged before it was held long enough: the glass appears now.
      if (holdTimer) {
        clearTimeout(holdTimer)
        appear()
      }
      engine.wake()
    }
    const onUp = (e              ) => {
      if (e.pointerId !== finger) return
      finger = -1
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onUp)
      clearTimeout(holdTimer)
      holdTimer = 0
      pressed = false
      if (moved && (dragX !== null || dragY !== null) && e.type === 'pointerup') {
        const near = nearest(dragX ?? mx.x, dragY ?? my.x)
        if (near && !near.el.querySelector('[data-glass-highlight]')) {
          near.el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
          near.el.click()
        } else apart = false // Dragged back over the selected option, the glass settles on it like any dragged lens.
      }
      // Let go where it appeared: the click that follows chooses the option. A press that is
      // cancelled, or one no click follows, chooses nothing.
      if (apart) {
        if (e.type === 'pointercancel') leave()
        else graceTimer = window.setTimeout(leave, GRACE)
      }
      dragX = dragY = null
      engine.wake()
    }
    const onDown = (e              ) => {
      byKey = false
      if (e.button !== 0 || finger !== -1 || reduced.matches || !target || !view.visible) return
      const option = e.target instanceof Element ? e.target.closest('[role="radio"], [role="tab"]') : null
      if (!option) return
      clearTimeout(holdTimer)
      clearTimeout(graceTimer)
      // A new press ends glass that was on its way out.
      if (leaving) stop()
      syncOrientation()
      pressed = true
      finger = e.pointerId
      moved = false
      downX = localX(e)
      downY = localY(e)
      // The glass opens where the press lands. On the selected option the lens opens in place,
      // at once. On another, a quick click sends the lens travelling as ever; held (HOLD) or
      // dragged, the press has glass appear under it.
      const other = !active && !option.querySelector('[data-glass-highlight]') && !option.matches(':disabled, [aria-disabled="true"], [data-disabled]')
      if (other) holdTimer = window.setTimeout(appear, HOLD)
      else start()
      addEventListener('pointermove', onMove)
      addEventListener('pointerup', onUp)
      addEventListener('pointercancel', onUp)
      engine.wake()
    }
    const onKey = () => {
      byKey = true
    }
    const onDragStart = (e           ) => {
      if (finger !== -1) e.preventDefault()
    }
    root.addEventListener('pointerdown', onDown)
    root.addEventListener('keydown', onKey, { capture: true })
    root.addEventListener('dragstart', onDragStart)
    const touchAction = root.style.touchAction
    syncOrientation()
    const mo = new MutationObserver(() => syncOrientation())
    mo.observe(root, { attributes: true, attributeFilter: ['aria-orientation', 'data-orientation'] })
    const io = new IntersectionObserver(([entry]) => {
      view.visible = entry.isIntersecting
    })
    io.observe(root)
    const ro = new ResizeObserver(() => {
      syncOrientation()
      if (!active) sync(false)
    })
    ro.observe(root)
    engine.add(view)

    return () => {
      engine.remove(view)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      io.disconnect()
      ro.disconnect()
      mo.disconnect()
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('keydown', onKey, { capture: true })
      root.removeEventListener('dragstart', onDragStart)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onUp)
      clearTimeout(holdTimer)
      clearTimeout(graceTimer)
      fade?.cancel()
      root.style.touchAction = touchAction
      syncRef.current = null
      delete root.dataset.glassMoving
      delete root.dataset.glassTraveling
    }

  })();
  if(syncRef.current)return {sync:syncRef.current,guide:syncRef.guide,dispose};
}

return {bind};
})();
const {bindCTA}=(()=>{
const PRESS_SCALE = 1.08
const HOVER_SCALE = 1.04
const HOVER_GROW = 0.08
const MAX_GROW_PX = 6
/** Gap between the separated droplet and the body, as a share of the height. */
const DROPLET_GAP = 0.25
const lightOf = new WeakMap                     ()
/**
 * Lights the glass layer of this host once, at its centre, with no press behind it: for glass
 * that has landed by itself (an item that has opened). A button takes the light of a press, a
 * surface the soft light of a choice (the engine's rule, above GLOW). Nothing where there is no glass.
 */
const lightGlass = (host         ) => lightOf.get(host)?.()

/** A pulse: the glass swells as if hovered and pressed for this long (seconds, unless `pulseHold` says otherwise), then lets go. */
const PULSE = 0.16
/** A droplet melting in: the glass nods once it is this far in (0–1 of the way out). */
const NOD_AT = 0.15
/** Already hovered, its hover swell is at rest: the pulse pushes its width and height instead (per second). */
const PULSE_KICK = { x: 24, y: 20 }
/**
 * During a pulse the content stretches with the glass, each way by this much of what the pulse
 * adds to the glass's swell that way (`--glass-bend`). It comes in and fades at these rates (per second).
 * Held swollen, the content does not stay stretched: it evens out at `even`, and as the glass
 * lets go it follows at `back` (per second).
 */
const PULSE_BEND = { amount: 0.5, in: 30, out: 5, even: 4, back: 12 }

/**
 * Glass with room in its picture of the page (`slack`) that has come to rest away from where
 * the picture was taken takes one where it now is, `after` ms after it was last drawn. A
 * picture of the page is the most a frame of glass can cost, so none is taken while any such
 * glass still moves (a tile that has come to rest waits for the others), and no two glasses
 * take theirs on the same frame: `apart` ms lie between one and the next.
 */
const SETTLE = { after: 120, apart: 50 }
/** When the next of those pictures may be taken, and when glass with room in its picture last moved. */
let settleFrom = 0
let movedAt = 0
/**
 * Asks for a picture of the page once things have come to rest (SETTLE): `take` runs when no
 * glass with room in its picture still moves and no other glass has just taken its own. `hold`
 * is given the timer each time one is set, and 0 once `take` has run: clear it to call the
 * picture off. (GlassPopup's surfaces ask through it too: one queue for the page.)
 */
function whenSettled(hold                         , take            ) {
  const settle = () => {
    const wait = Math.max(settleFrom, movedAt + SETTLE.after) - performance.now()
    if (wait > 0) return hold(window.setTimeout(settle, wait))
    settleFrom = performance.now() + SETTLE.apart
    hold(0)
    take()
  }
  hold(window.setTimeout(settle, SETTLE.after))
}
/**
 * Glass that grows frame by frame (`slack`: an accordion's tile opening) would get a canvas of a
 * new size on every one of those frames: a new backing store, new textures, and a box for the
 * page to lay out again. Its canvas grows by this many px at a time instead, upwards: the rows
 * it has to spare lie above the glass, clear. (Room above the start of a page is never scrolled
 * to, and the glass keeps its place from the canvas's bottom, where its pictures are anchored:
 * it is drawn the same to the pixel.)
 */
const GROW = 24
/**
 * Glass that grows sideways too (room beside it in its picture: an accordion's pill opening into
 * its card) keeps its canvas's width to steps of this many px, the same way: the columns it has
 * to spare lie past the glass's right edge, clear, and the glass keeps its place from the
 * canvas's left. Glass that never changes width has no use for them (`slack.fixedWidth`), and
 * they are in the way where it stands at the edge of a screen: iOS counts what reaches past the
 * right edge of the viewport into the page's width, even from glass that is pinned to it (a
 * toast), and the whole page can then be dragged sideways.
 */
const GROW_WIDE = 128

/** The CSS the glass relies on. Rendered once per page by <GlassStyles /> (React 19 dedupes it). */
const followed = new WeakSet         ()
/**
 * Glass that CSS moves (a button that grows pushes the ones beside it) is told nothing: for as
 * long as anything under `root` moves, every glass host in it is measured at the start of the
 * engine's frame, before the glass draws, and one that changed is told (`glass-measure`), so it
 * is drawn where it is on that same frame. A quarter of a second after the last of them came to
 * rest, the measuring stops. Call it when the move begins.
 */
function followGlass(root         ) {
  const engine = getGlassEngine()
  if (!engine || followed.has(root)) return
  followed.add(root)
  const placed = new Map                 ()
  let still = 0
  engine.drive((dt) => {
    let moved = false
    const hosts = root.querySelectorAll('[data-glass-host]')
    for (const el of root.matches('[data-glass-host]') ? [root, ...hosts] : hosts) {
      const box = el.getBoundingClientRect()
      const at = `${box.left.toFixed(2)}|${box.top.toFixed(2)}|${box.width.toFixed(2)}|${box.height.toFixed(2)}`
      if (at === placed.get(el)) continue
      placed.set(el, at)
      el.dispatchEvent(new Event('glass-measure'))
      moved = true
    }
    still = moved ? 0 : still + dt
    if (still < 0.25 && root.isConnected) return true
    followed.delete(root)
    return false
  })
}

/** Injects GLASS_CSS once (React 19 hoists and dedupes `<style href precedence>`). */

function bindCTA(canvas){
const material="clear", disabled=false, backdrop=null, live=false, roomX=0, roomY=0, fixedWidth=false, except=null, trigger=null, swell=true, pull=true;
const dropletRef={current:"none"},tuneRef={current:{tint:.6,blur:0}},pokeRef={},pulseRef={},pulseHoldRef={},nodRef={};
    const host = canvas?.parentElement
    const ctx = canvas?.getContext('2d')
    const engine = disabled ? null : getGlassEngine()
    if (!canvas || !host || !ctx || !engine) return

    const clear = material === 'clear'
    let w = 0
    let h = 0
    let hasDroplet = false
    /** The host's own corner radius in px; null = a pill. */
    let corner                = null
    /** Its four corners where they differ (top left, top right, bottom right, bottom left), in px; null = all `corner`. */
    let corners                                          = null
    let surface      = [1, 1, 1]
    // Colours come from the host's own CSS (rest, hover, selected…) and cross-fade.
    let color             = [
      [1, 1, 1],
      [1, 1, 1],
    ]
    let border                    = null
    /** Clear glass: opacity of the optional rim line (GlassOptics). */
    let borderAlpha = 1
    /** Clear glass: the optional outline on its very edge (GlassOptics). */
    let outline                                       = null
    /** Clear glass: the tint ended up dark (optics.dark applies). */
    let darkGlass = false
    let colorT = 1
    let unpaintable = false
    let sampled = false
    let pressed = false
    let hovered = false
    let ready = false
    const page = {
      canvas: document.createElement('canvas'),
      ctx: null                                   ,
      key: '',
      at: 0,
      stale: true,
      /** The surface colour the picture was last filled with. */
      fill: '',
      // Where the glass and the page were when the picture was taken, and what the walk found:
      // elements pinned to the viewport, and whether everything else scrolls as one piece.
      size: '',
      lx: 0,
      ly: 0,
      sx: 0,
      sy: 0,
      pinned: []             ,
      /** Those of them the glass touched when the picture was taken, the only ones painted into it, and where, measured from the glass's place then. */
      painted: []             ,
      pins: []                                                                  ,
      rigid: false,
      // A picture with room to spare (`slack`): how much each way (device px), the scale and offset
      // it was drawn at, and the part of the page it holds, measured from where the glass was.
      ex: 0,
      ey: 0,
      a: 1,
      d: 1,
      e: 0,
      f: 0,
      box: { left: 0, top: 0, right: 0, bottom: 0 },
      /** The size of the glass's canvas and the place the picture was read from, the last time it was. */
      read: '',
      /** A scroll asked for the frame being drawn: the page went by as one piece, nothing behind the glass changed. */
      scrolled: false,
      timer: 0,
      /** The glass this one melted into when the picture was taken (COHESION): left out of it. */
      near: undefined                         ,
    }
    const press         = { x: 0, v: 0 }
    const growX         = { x: 0, v: 0 }
    const growY         = { x: 0, v: 0 }
    const scale         = { x: 1, v: 0 }
    const drop         = { x: 0, v: 0 }
    // A row of droplets (more than one `data-glass-drop`): where each one rests, from the host's
    // centre, and its radius; how far the body pulls back for them; one spring each, and the
    // seconds since they were let out (BUD).
    let buds                                                         = []
    /** What each droplet's element was last told (see `ride`). */
    const rode           = []
    // A droplet's own element rides with it: where it is from its place, its size, how far out it is.
    const ride = (i        , dx        , size        , out        ) => {
      const key = `${dx.toFixed(1)}|${size.toFixed(3)}|${out.toFixed(3)}`
      if (rode[i] === key) return
      rode[i] = key
      const style = buds[i].el.style
      style.setProperty('--glass-drop-x', `${dx.toFixed(1)}px`)
      style.setProperty('--glass-drop-size', size.toFixed(3))
      style.setProperty('--glass-drop-out', out.toFixed(3))
    }
    let budPull = 0
    /** A droplet above the host (`data-glass-drop="above"`): how far over the host's top the body reaches while they are one. */
    let budRise = 0
    /** A droplet beside the host (`data-glass-drop="beside"`): how far past the host's side the body reaches while they are one, under zero to the left. */
    let budSide = 0
    let budClock = 0
    const budSprings           = []
    /** How much the droplet is on its way in (0–1), eased: the bridge is held flat then (see the lens). */
    let closing = 0
    // A pulse: seconds of its swell left, and how much the content bends with it (0–1).
    let settle = 0
    /** A nod: seconds left of a hover's swell alone (the droplet splitting off or melting in). */
    let nod = 0
    /** A nod asked for while the droplet is still on its way in: it plays once the two are one body. */
    let nodDue = false
    const playNod = () => {
      nodDue = false
      // Hovered, the hover swell is at rest already: its springs are pushed instead (a pulse's push).
      if (hovered) {
        growX.v += PULSE_KICK.x
        growY.v += PULSE_KICK.y
      } else nod = PULSE
    }
    let bend = 0
    /** The swell the glass is settling at (0–1, eased): the content bends by what is beyond it, so it is even once the glass holds still. */
    let bendFrom = 0
    let bent = ''
    /** What this canvas carries to undo a pull's stretch of the host: its `scale`, and the point it is taken about. */
    let unstretched = ''
    let unstretchedAt = ''
    const setBend = (next        ) => {
      if (bent === next) return
      bent = next
      if (next) host.style.setProperty('--glass-bend', next)
      else host.style.removeProperty('--glass-bend')
    }
    const maxScale = () => 1 + (2 * MAX_GROW_PX) / Math.max(w, 1)
    const view            = {
      canvas,
      ctx,
      dirty: true,
      visible: false,
      // What this glass is, for the light of a press (see GLOW in engine.ts): one that swells is a
      // button and takes the flash of a press; one that holds still (a card) is a surface.
      button: swell,
      // A button is pulled after the pointer that holds it (PULL); glass that holds still (a card) is not.
      pull: pull && swell,
      grow: 1,
      step: (dt, still) => {
        if (still) {
          press.x = growX.x = growY.x = press.v = growX.v = growY.v = 0
          drop.x = hasDroplet && dropletRef.current === 'apart' ? 1 : 0
          drop.v = 0
          for (const b of budSprings) {
            b.x = drop.x
            b.v = 0
          }
          closing = drop.x ? 0 : 1
          bendFrom = hovered ? 1 : 0
          settle = nod = bend = 0
          nodDue = false
          setBend('')
          scale.x = 1
          view.grow = 1
          if (colorT !== 1) view.dirty = true
          colorT = 1
          return false
        }
        const greeting = settle > 0
        settle = Math.max(0, settle - dt)
        const nodding = nod > 0
        nod = Math.max(0, nod - dt)
        const hov = hovered || greeting || nodding ? 1 : 0
        // A pulse swells the glass as a press does, on top of the hover.
        // (A pointer that holds the glass to pull it keeps it pressed outside it too.)
        const down = pressed || (swell && view.held === true) || greeting
        const target = down ? Math.min(PRESS_SCALE, maxScale()) : hov ? Math.min(HOVER_SCALE, maxScale()) : 1
        const a = stepSpring(press, down ? 1 : 0, SPRINGS.press, dt)
        const b = stepSpring(growX, hov, SPRINGS.hoverX, dt)
        const c = stepSpring(growY, hov, SPRINGS.hoverY, dt)
        const d = stepSpring(scale, target, SPRINGS.press, dt)
        const apart = dropletRef.current === 'apart' && view.visible && !pressed
        const row = buds.length > 0
        let e = hasDroplet ? stepSpring(drop, apart ? 1 : 0, row ? (apart ? SPRINGS.budBody : SPRINGS.budIn) : apart ? SPRINGS.dropletOut : SPRINGS.dropletIn, dt) : false
        // The row: the body pulls back first, then the droplets come out, one a moment after the other.
        budClock = row && apart ? budClock + dt : 0
        for (let i = 0; i < buds.length; i++) {
          const out = apart && budClock >= BUD.wait + (i ? BUD.lead + (i - 1) * BUD.stagger : 0)
          if (stepSpring((budSprings[i] ??= { x: 0, v: 0 }), out ? 1 : 0, out ? SPRINGS.budOut : SPRINGS.budIn, dt) || (apart && !out)) e = true
        }
        closing = clamp(closing + (apart ? -1 : 1) * dt * 12)
        if (nodDue && (apart || drop.x < NOD_AT)) playNod()
        // The content follows the glass while the pulse lasts, and lets go as it settles.
        bend = clamp(bend + ((greeting ? 1 : 0) - bend) * Math.min(1, dt * (greeting ? PULSE_BEND.in : PULSE_BEND.out)))
        if (!greeting && bend < 0.004) bend = 0
        bendFrom = clamp(bendFrom + (hov - bendFrom) * Math.min(1, dt * (hov > bendFrom ? PULSE_BEND.even : PULSE_BEND.back)))
        const by = bend * PULSE_BEND.amount * 2 * HOVER_GROW
        setBend(bend ? `${(1 + (by * (growX.x - bendFrom) * h) / Math.max(w, 1)).toFixed(4)} ${(1 + by * (growY.x - bendFrom)).toFixed(4)}` : '')
        // The engine writes the host's scale: this, times the stretch of a pull.
        view.grow = scale.x
        const fading = 1 - colorT > 0.004
        colorT = fading ? colorT + (1 - colorT) * Math.min(1, dt * 14) : 1
        return a || b || c || d || e || greeting || nodding || nodDue || bend > 0 || fading || (clear && live && view.visible)
      },
      lens: (refresh) => {
        if (refresh) {
          w = host.offsetWidth
          h = host.offsetHeight
          // The glass takes the host's corners (`rounded-lg`); round enough is a pill.
          const style = getComputedStyle(host)
          const pxOf = (rounding        ) => (rounding.endsWith('%') ? (Math.min(w, h) * parseFloat(rounding)) / 100 : parseFloat(rounding) || 0)
          const px = pxOf(style.borderTopLeftRadius)
          corner = px >= Math.min(w, h) / 2 - 0.5 ? null : px
          // A host whose corners differ (`rounded-t-2xl`) keeps each its own.
          const four                                   = [px, pxOf(style.borderTopRightRadius), pxOf(style.borderBottomRightRadius), pxOf(style.borderBottomLeftRadius)]
          corners = corner !== null && four.some((r) => Math.abs(r - px) > 0.01) ? four : null
          // The droplet: a direct child marked `data-glass-drop`, laid out by its owner at the end.
          const had = hasDroplet
          const marked = dropletRef.current === 'none' ? [] : ([...host.children].filter((c) => c.hasAttribute('data-glass-drop'))                 )
          hasDroplet = marked.length > 0
          // More than one is a row (BUD): each rests where its own element is laid out, the nearest first.
          // (Or the one that stands outside the host, over it or beside it: a row of one, let out of that end of the body.)
          const lone = marked.length === 1 ? marked[0].dataset.glassDrop : ''
          const over = lone === 'above' || lone === 'beside'
          buds =
            marked.length > 1 || over
              ? marked
                  .map((el) => ({ x: el.offsetLeft + host.clientLeft + el.offsetWidth / 2 - w / 2, y: el.offsetTop + host.clientTop + el.offsetHeight / 2 - h / 2, r: el.offsetWidth / 2, el }))
                  .sort((a, b) => a.x - b.x)
                  .slice(0, 4)
              : []
          // The body ends as far before the first droplet as the droplets are from each other.
          rode.length = 0
          budPull = buds.length > 1 ? Math.max(0, w / 2 - (buds[0].x - buds[0].r - Math.max(0, buds[1].x - buds[1].r - buds[0].x - buds[0].r))) : 0
          budRise = lone === 'above' ? Math.max(0, -h / 2 - (buds[0].y - buds[0].r)) : 0
          budSide = lone !== 'beside' ? 0 : buds[0].x < 0 ? -Math.max(0, -w / 2 - (buds[0].x - buds[0].r)) : Math.max(0, buds[0].x + buds[0].r - w / 2)
          // Springs step before shapes are read: one more frame lets the droplet start moving.
          if (hasDroplet !== had) engine.wake()
          const s = engine.resolveColor(surfaceColorOf(host.parentElement))
          surface = [s[0], s[1], s[2]]
          if (clear) {
            const o = tuneRef.current.optics
            const luminance = 0.2126 * surface[0] + 0.7152 * surface[1] + 0.0722 * surface[2]
            // Yours first; on a dark page, the dark glass's own colour before plain black.
            const custom = o?.tintColor || getComputedStyle(host).getPropertyValue('--glass-tint').trim() || (luminance > 0.5 ? '' : (o?.dark?.tintColor ?? ''))
            const t = custom ? engine.resolveColor(custom) : null
            const tc      = t ? [t[0], t[1], t[2]] : luminance > 0.5 ? [1, 1, 1] : [0, 0, 0]
            // Light or dark glass: lets the host pick a readable text colour (data-[glass-tone=…]:).
            const tone = 0.2126 * tc[0] + 0.7152 * tc[1] + 0.0722 * tc[2] > 0.5 ? 'light' : 'dark'
            if (host.dataset.glassTone !== tone) host.dataset.glassTone = tone
            darkGlass = tone === 'dark'
            color = [tc, tc]
            // An optional line just inside the rim.
            const line = darkGlass ? { ...o, ...o?.dark } : o
            const bc = line?.borderColor && (line.borderAlpha ?? 0) > 0 ? engine.resolveColor(line.borderColor) : null
            border = bc ? [[bc[0], bc[1], bc[2]], [bc[0], bc[1], bc[2]]] : null
            borderAlpha = bc ? clamp((line?.borderAlpha ?? 0) * bc[3]) : 1
            const oc = (line?.outlineAlpha ?? 0) > 0 ? engine.resolveColor(line?.outlineColor || '#000000') : null
            outline = oc ? { color: [oc[0], oc[1], oc[2]], alpha: clamp((line?.outlineAlpha ?? 0) * oc[3]) } : null
            colorT = 1
            sampled = true
          } else {
            // Read the host's own fill and border with the glass briefly lifted.
            const had = 'glassReady' in host.dataset
            const transition = host.style.transition
            host.style.transition = 'none'
            if (had) delete host.dataset.glassReady
            const st = getComputedStyle(host)
            const fill = engine.resolveColor(st.backgroundColor)
            const bw = st.borderTopStyle === 'solid' ? parseFloat(st.borderTopWidth) || 0 : 0
            const bc = engine.resolveColor(st.borderTopColor)
            const cannot = st.backgroundImage !== 'none' || (st.borderTopStyle !== 'solid' && st.borderTopStyle !== 'none')
            if (had) {
              host.dataset.glassReady = ''
              void getComputedStyle(host).backgroundColor
            }
            host.style.transition = transition
            const next = mixRgb(surface, [fill[0], fill[1], fill[2]], fill[3])
            const nextBorder             = bw > 0 && bc[3] > 0.02 ? mixRgb(next, [bc[0], bc[1], bc[2]], bc[3]) : null
            unpaintable = cannot || (fill[3] < 0.02 && !nextBorder)
            const now = sampled ? mixRgb(color[0], color[1], colorT) : next
            const nowBorder = sampled && border ? mixRgb(border[0], border[1], colorT) : (nextBorder ?? next)
            const changed = sampled && (now.some((v, i) => Math.abs(v - next[i]) > 0.004) || !!border !== !!nextBorder)
            color = [now, next]
            border = nextBorder ? [nowBorder, nextBorder] : null
            colorT = changed ? 0 : 1
            sampled = true
            if (changed) engine.wake()
          }
        }
        if (w < 2 || h < 2) return null
        if (unpaintable) {
          if (ready) {
            ready = false
            delete host.dataset.glassReady
          }
          return null
        }
        // The host itself is scaled; the glass inside the canvas is divided by that scale.
        const p = clamp(press.x, -0.12, 1.15)
        const s = Math.max(0.5, scale.x)
        const k = lerp(1, Math.min(PRESS_SCALE, maxScale()), p) / s
        const grow = (h * HOVER_GROW) / s
        const row = buds.length > 0
        const t = hasDroplet ? clamp(drop.x, 0, row ? 1.2 : 1.06) : 0
        const pull = row ? budPull * t : h * (1 + DROPLET_GAP) * t
        // A droplet above: the body's top is this far over the host's (under it, as the spring swings past).
        const rise = budRise * (1 - t)
        // A droplet beside: the same of the body's side, and which side it is.
        const aside = Math.abs(budSide) * (1 - t)
        const sideways = Math.sign(budSide)
        // The glass is shaded for this height: its own, or the one it has at rest (`restHeight`).
        const sh = Math.max(1, tuneRef.current.restHeight ?? h)
        const hy = (h / 2) * k + grow * growY.x
        // Swollen, the droplet's end sits a little off the body's. It joins it as the two
        // become one, or the end would jump when the droplet goes (the spring's last
        // ripple brings it back for a moment).
        const dropX = (w / 2 - h / 2) * k + grow * lerp(growX.x - growY.x, growX.x * 0.5, smooth(0, 0.15, t))
        // The canvas keeps 8px beside the glass and 10px above it, and more whenever the glass
        // swells past that (a push while it is already swollen): its end is never cut off.
        // A row's droplets rest inside the host; the canvas keeps room for the furthest one's swing past its place.
        const swing = row ? Math.ceil((buds[buds.length - 1].x - (w / 2 - budPull)) * BUD.overshoot) + 2 : 0
        const reach = Math.max((w / 2) * k + grow * growX.x, !row && t > 0.001 ? dropX + hy : 0)
        // A pull stretches the host. That stretch is undone on this canvas and drawn by the glass
        // itself: it stays a pill with round ends, as long and as thin as the pull makes it, and
        // bends what really lies behind it (not a picture of it, pulled out of shape with the host).
        const px = view.pulled?.sx ?? 1
        const py = view.pulled?.sy ?? 1
        // Room for the longest a pull can make it, taken once: a canvas that changed size on
        // every frame of a pull would be painted from scratch each time.
        const most = px === 1 && py === 1 ? 0 : Math.max(w, h) <= PULL.smallUntil ? PULL.smallStretchMax : PULL.stretchMax
        // A button also keeps room for its side of a bridge to glass it melts into (COHESION).
        const melt = swell ? Math.ceil(cohesionSoftness(h) / 4) + 3 : 0
        // A drop shadow tuned softer or further than the kit's own (GlassOptics) needs more room
        // below and beside the glass; the kit's own keeps the room it always had.
        const tuned = tuneRef.current.optics
        const cast = (tuned?.shadow ?? 1) > 0
        const softly = (swell ? 34 : 34 * 0.6) * Math.max(0.05, tuned?.shadowSoftness ?? 1) * 1.5
        const below = ((swell ? 22 : 22 * 0.5) * Math.max(0, tuned?.shadowOffset ?? 1) * 1.6 + softly) / DESIGN_HEIGHT
        const beside = cast && (tuned?.shadowSoftness ?? 1) > 1 ? Math.ceil((sh * softly) / DESIGN_HEIGHT) + 8 : 0
        // A bezel (see GlassOptics.bendMode): its bevel's width and the pull at the very edge, in px.
        const bevelWidth = tuned?.bendMode !== 'bezel' ? 0 : tuned.bendDepth === undefined ? Math.min(0.3 * Math.min(w, h), 36) : (clamp(tuned.bendDepth) * Math.min(w, h)) / 2
        const bezel = bevelWidth > 0 ? { depth: bevelWidth, bend: (tuned?.refraction ?? 2) * 0.5 * bevelWidth, zoom: tuned?.zoom, split: 0.2 * Math.max(0, tuned?.dispersion ?? 0.6), shine: tuned?.rimShine } : undefined
        // (One that bends the other way reads the page past its own edge: room for that.)
        const outward = bezel && bezel.bend < 0 ? Math.ceil(-bezel.bend) + 2 : 0
        const besideFor = (stretch        ) => Math.max(8, Math.ceil(reach * (1 + stretch) - w / 2 + 2), melt, swing, beside, outward, budSide ? Math.ceil(Math.abs(budSide)) + 10 : 0)
        const aboveFor = (stretch        ) => Math.max(10, Math.ceil(hy * (1 + stretch) - h / 2 + 2), melt, Math.ceil(beside / 3), outward, budRise ? Math.ceil(budRise) + 10 : 0)
        const padX = besideFor(most)
        const above = aboveFor(most)
        // Below the glass the canvas keeps room for its drop shadow. Glass that casts none (a card:
        // its shadow is CSS) needs no more there than above it, and a canvas that much smaller is
        // that much less to paint, upload, shade and copy on every frame.
        const padBottom = Math.max(!cast ? above : Math.round(sh * Math.max(0.8, below + 0.08) + 4) + (beside ? 8 : 0), outward)
        // Glass that grows keeps its canvas to steps of GROW: the rest of a step is spare room above it.
        const padTop = above + (roomX > 0 || roomY > 0 ? (GROW - ((Math.ceil(h) + above + padBottom) % GROW)) % GROW : 0)
        // The room a pull takes is for the glass alone: the shadow ends where it did before the
        // pull (it fades out before the canvas's edge, and would jump with that edge otherwise).
        const pullRoom = most ? { x: padX - besideFor(0), top: above - aboveFor(0) } : undefined
        // Glass that grows sideways keeps its canvas's width to steps of GROW_WIDE: the rest of a step is spare room past its right edge.
        const spare = roomX > 0 && !fixedWidth ? (GROW_WIDE - ((Math.ceil(w) + 2 * padX) % GROW_WIDE)) % GROW_WIDE : 0
        const origin = `${padX + w / 2}px ${padTop + h / 2}px`
        const undo = px === 1 && py === 1 ? '' : `${(1 / px).toFixed(6)} ${(1 / py).toFixed(6)}`
        if (undo !== unstretched || (undo && origin !== unstretchedAt)) {
          canvas.style.transformOrigin = unstretchedAt = origin
          canvas.style.scale = unstretched = undo
        }
        const rect = host.getBoundingClientRect()
        const pc = clamp(press.x)
        const unit = sh / DESIGN_HEIGHT
        const bevel = lerp(DESIGN_HEIGHT * 0.42, 62, pc)
        // Square corners swell with the glass.
        const radius = corner === null ? 999 : corner * (hy / (h / 2))
        const each = corners ? (corners.map((r) => r * (hy / (h / 2)))                                    ) : undefined
        const { tint, blur, optics: o } = tuneRef.current
        // The engine scales the shadow with the light too; divide it back out, so they tune apart.
        const strength = Math.max(clamp(o?.light ?? 1, 0, 3), 1e-4)
        // The gooey bridge opens as the droplet leaves and closes once it has snapped.
        const bridge = h * 0.34 * py * smooth(0, 0.15, t) * (1 - smooth(0.8, 1, t))
        // On its way in, the droplet ends up inside the body's end, and a bridge that soft would
        // swell that end past the body (it grew, then shrank as the droplet went). There the
        // bridge only fills the dip between the two: the end stays as tall as the rest.
        const dip = Math.hypot(hy * py, (pull * k * px) / 2) - hy * py
        // A row: the first droplet swells where it belongs, as the body's end passes it; the others
        // leave its far side, small, and grow on the way to their own places. Their elements ride along.
        const droplets = !row
          ? undefined
          : buds.flatMap((b, i) => {
              const d = Math.min(budSprings[i]?.x ?? 0, 1 + BUD.overshoot)
              const size = lerp(BUD.seed, 1, smooth(0, Math.min(1, BUD.grown + i * BUD.grownStep), d))
              const x = lerp(lerp(buds[0].x, b.x, clamp(BUD.from)), b.x, d)
              ride(i, x - b.x, size, clamp(d))
              if (d <= 0.001) return []
              const soft = sh * BUD.softness * smooth(0, 0.15, d) * (1 - smooth(0.8, 1, d))
              // On its way in a droplet is let go of sooner: its bridge would swell the body's end.
              return [{ x, y: b.y + rise / 2, r: b.r * size, k: soft * (1 - 0.6 * closing) }]
            })
        return {
          // The canvas is placed against the padding box; the glass is measured on the border box.
          left: -padX - host.clientLeft,
          top: -padTop - host.clientTop,
          width: w + 2 * padX + spare,
          height: h + padTop + padBottom,
          room: pullRoom,
          unit,
          cx: padX + w / 2,
          cy: padTop + h / 2 - rise / 2,
          hx: ((w / 2 - pull / 2) * k + grow * growX.x) * px + aside / 2,
          hy: hy * py + rise / 2,
          radius,
          corners: each,
          bodyX: (-pull / 2) * k * px + (sideways * aside) / 2,
          droplets,
          droplet:
            !row && t > 0.001
              ? {
                  x: dropX * px,
                  r: hy * py,
                  k: lerp(bridge, Math.min(bridge, 4 * dip), closing),
                }
              : undefined,
          // Shading bands deeper than a square corner would meet in diagonal seams: the bevel
          // stays within the corner, and the bend keeps the depth it has on a pill.
          bevel: (corner === null ? bevel : Math.min(bevel, (radius / unit) * 1.2)) * Math.max(0.05, o?.bevel ?? 1),
          band: corner === null || hasDroplet ? undefined : bevel * 0.35 * Math.max(0.05, o?.bendDepth ?? 1),
          shadow: (0.12 * lerp(0.55, 1, pc) * Math.max(0, o?.shadow ?? 1)) / strength,
          shadowSoftness: 34 * lerp(0.6, 1, pc) * Math.max(0.05, o?.shadowSoftness ?? 1),
          shadowOffset: 22 * lerp(0.5, 1, pc) * Math.max(0, o?.shadowOffset ?? 1),
          shadowFlush: o?.shadowFlush,
          strength,
          tune: o && {
            rim: o.rim,
            rimWidth: o.rimWidth,
            fresnel: o.fresnel,
            inner: o.inner,
            reflection: o.reflection,
            caustic: o.caustic,
            mirror: o.mirror,
            bendCurve: o.bendCurve,
            bendDepth: o.bendDepth,
            saturation: o.saturation,
            frostEdge: o.frostEdge,
          },
          color: mixRgb(color[0], color[1], colorT),
          border: border ? mixRgb(border[0], border[1], colorT) : undefined,
          borderAlpha: clear ? borderAlpha : undefined,
          borderWidth: clear ? o?.borderWidth : undefined,
          outline: clear && outline ? { ...outline, width: Math.max(0, o?.outlineWidth ?? 1) } : undefined,
          surface,
          edgeClear: 0.2,
          cursorLight: o?.cursorLight ?? true,
          pointerLight: true,
          // What the rim of clear glass mirrors: the page around it. Tinted glass mirrors nothing.
          reflection: !clear ? undefined : {
            height: sh,
            live,
            paint: (around, reach) => {
              const r = host.getBoundingClientRect()
              const box = { left: r.left + (r.width - w) / 2 - padX, top: r.top + (r.height - h) / 2 - padTop, width: w + 2 * padX + spare, height: h + padTop + padBottom }
              drawAround(around, (backdrop ? host.closest(backdrop) : null) ?? document.body, box, reach, {
                skip: (el) => el === host || el.hasAttribute('data-glass-skip') || (!!except && el.matches(except)),
                onStale: dirty,
              })
            },
          },
          refraction: clear
            ? {
                paint: (back) => {
                  back.translate(padX, padTop)
                  const fill = rgbCss(surface)
                  const recoloured = fill !== page.fill
                  page.fill = fill
                  back.fillStyle = fill
                  back.fillRect(-padX, -padTop, w + 2 * padX + spare, h + padTop + padBottom)
                  const root = (backdrop ? host.closest(backdrop) : null) ?? document.body
                  const r = host.getBoundingClientRect()
                  const lx = r.left + (r.width - w) / 2
                  const ly = r.top + (r.height - h) / 2
                  const target = back.canvas
                  const key = `${target.width}:${target.height}:${Math.round(lx * 2)}:${Math.round(ly * 2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`
                  const now = performance.now()
                  if (!page.ctx) page.ctx = page.canvas.getContext('2d')
                  const region = { left: lx - padX, top: ly - padTop, right: lx + w + padX, bottom: ly + h + padBottom }
                  // How far the glass has gone over the page since the picture was taken.
                  const dx = lx - page.lx + scrollX - page.sx
                  const dy = ly - page.ly + scrollY - page.sy
                  // Scrolling with the page, the glass keeps the same page behind it: the picture it has
                  // is still right. Not when something in it moves by itself, or is pinned to the
                  // viewport (a sticky header) and is in what the glass reads: in the page as it is
                  // now, or in the picture, where it was painted when that was taken.
                  // Without a scroll since, what is pinned is as still as the rest of the page: the
                  // picture is only short of a pinned element the glass has come to since (it holds
                  // those the glass touched when it was taken, and no other).
                  const touching = page.pinned.filter((el) => {
                    const b = el.getBoundingClientRect()
                    return b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom
                  })
                  const still =
                    scrollX === page.sx && scrollY === page.sy
                      ? touching.every((el) => page.painted.includes(el))
                      : page.rigid && !touching.length && !page.pins.some((b) => b.right > dx - padX && b.left < dx + w + padX && b.bottom > dy - padTop && b.top < dy + h + padBottom)
                  const rides = !live && still && page.size === `${target.width}:${target.height}` && Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05
                  // A picture taken with room to spare (`slack`) still holds the page behind glass that
                  // has moved or grown since, as long as all the glass reads lies inside it: the same
                  // picture is read from where the glass now is. Under the same terms as a scroll.
                  // The page is still (that is what `slack` says), so the picture's age is not held
                  // against it: glass asked to draw again where it already was reads the one it has.
                  const at = back.getTransform()
                  const moved = key !== page.key
                  // (A twentieth of a px either way, as a scroll is given: glass with no room one way has not moved that way.)
                  const holds =
                    !live &&
                    page.ex + page.ey > 0 &&
                    still &&
                    at.a === page.a &&
                    at.d === page.d &&
                    dx - padX > page.box.left - 0.05 &&
                    dy - padTop > page.box.top - 0.05 &&
                    dx + w + padX < page.box.right + 0.05 &&
                    dy + h + padBottom < page.box.bottom + 0.05
                  const byScroll = page.scrolled
                  page.scrolled = false
                  // Glass this one melts into (COHESION) is the same body now: the picture leaves it out.
                  if (page.near !== view.near) {
                    page.near = view.near
                    page.stale = true
                  }
                  // The page is re-painted when the glass moves over it, and at most every 120 ms otherwise.
                  // `live` reads it again every frame at 60 Hz, and every second or third frame on a faster display.
                  // Not while the page scrolls and the glass rides along (`carried`): nothing behind it
                  // changes then, and a picture every 120 ms of a scroll is a hitch every 120 ms on a
                  // phone. It takes one once the scroll has ended instead, for what the scroll brought in.
                  // (Glass inside its picture takes the next one where it comes to rest, or at once
                  // when the colour of the page itself has changed: a theme.)
                  const aged = now - page.at > (live ? 12 : 120)
                  const carried = rides && byScroll
                  const again = !!page.ctx && (page.stale || (holds ? recoloured : (moved && !rides) || (aged && !carried)))
                  clearTimeout(page.timer)
                  page.timer = 0
                  if (page.ctx && again) {
                    page.stale = false
                    page.key = key
                    page.at = now
                    page.size = `${target.width}:${target.height}`
                    page.lx = lx
                    page.ly = ly
                    page.sx = scrollX
                    page.sy = scrollY
                    const rx = live ? 0 : roomX
                    const ry = live ? 0 : roomY
                    const ex = Math.round(rx * at.a)
                    const ey = Math.round(ry * at.d)
                    page.ex = ex
                    page.ey = ey
                    page.a = at.a
                    page.d = at.d
                    page.e = at.e
                    page.f = at.f
                    page.box = { left: -padX - rx, top: -padTop - ry, right: w + padX + rx, bottom: h + padBottom + ry }
                    const reach = { left: region.left - rx, top: region.top - ry, right: region.right + rx, bottom: region.bottom + ry }
                    if (page.canvas.width !== target.width + 2 * ex || page.canvas.height !== target.height + 2 * ey) {
                      page.canvas.width = target.width + 2 * ex
                      page.canvas.height = target.height + 2 * ey
                    }
                    const pc2 = page.ctx
                    pc2.setTransform(1, 0, 0, 1, 0, 0)
                    pc2.clearRect(0, 0, page.canvas.width, page.canvas.height)
                    pc2.setTransform(at.a, at.b, at.c, at.d, at.e + ex, at.f + ey)
                    const found = { pinned: []             , touched: false, loose: false }
                    drawDom(pc2, root, {
                      origin: { left: lx, top: ly },
                      region: reach,
                      // (What is pinned to the viewport is pictured where the glass itself is, not in the room around it.)
                      pinnedIn: region,
                      skip: (el) => el === host || el.hasAttribute('data-glass-skip') || !!view.near?.includes(el) || (!!except && el.matches(except)),
                      onStale: () => {
                        page.stale = true
                        view.dirty = true
                        engine.wake()
                      },
                      found,
                    })
                    page.pinned = found.pinned
                    page.rigid = !found.loose
                    page.painted = []
                    page.pins = []
                    for (const el of found.touched ? found.pinned : []) {
                      const b = el.getBoundingClientRect()
                      if (!(b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom)) continue
                      page.painted.push(el)
                      page.pins.push({ left: b.left - lx, top: b.top - ly, right: b.right - lx, bottom: b.bottom - ly })
                    }
                  }
                  back.save()
                  back.setTransform(1, 0, 0, 1, 0, 0)
                  // Whole device pixels: the picture is not resampled on the way.
                  const kept = holds && !again
                  const ox = kept ? -Math.round(page.ex + page.a * dx + page.e - at.e) : -page.ex
                  const oy = kept ? -Math.round(page.ey + page.d * dy + page.f - at.f) : -page.ey
                  back.drawImage(page.canvas, ox, oy)
                  back.restore()
                  // Away from where the picture was taken, or asked to draw again with one that has
                  // aged: once the glass has been still for a moment it takes a picture of its own,
                  // where it rests. One glass at a time (SETTLE). A scroll is no reason for glass with
                  // room in its picture (the page is still by its own word); other glass that a scroll
                  // carried along takes one picture after it.
                  if (kept ? !rides || (!byScroll && now - page.at > SETTLE.after) : carried && aged && !again) {
                    whenSettled(
                      (timer) => (page.timer = timer),
                      () => {
                        page.stale = true
                        view.repaint = true
                        engine.wake()
                      },
                    )
                  }
                  // The same picture of the page, read from the same place as last time: the engine keeps its texture.
                  const read = `${target.width}:${target.height}:${ox}:${oy}`
                  const shifted = read !== page.read
                  page.read = read
                  if (kept && shifted) movedAt = now
                  return again || recoloured || shifted
                },
                refract: lerp(44, 37, pc) * Math.max(0, o?.refraction ?? 1),
                magnify: Math.max(0, o?.magnify ?? 0),
                dispersion: Math.max(0, o?.dispersion ?? 0.12),
                blurCenter: Math.max(0, o?.clearBlur ?? 0.35),
                blurEdge: Math.max(0, o?.clearBlurEdge ?? 2.2),
                frost: clamp(darkGlass ? (o?.dark?.tint ?? tint) : tint),
                blur,
                blurMix: o?.frostMix,
                radial: o?.bendMode === 'radial' ? 0.065 * Math.max(0, o?.refraction ?? 1) : undefined,
                bezel,
              }
            : undefined,
          screenX: rect.left + rect.width / 2,
          screenY: rect.top + rect.height / 2,
          // The host's scale on screen (its own and its ancestors'), without a pull's stretch, which the canvas undoes.
          scale: rect.width / Math.max(w * px, 1e-3),
        }
      },
      drawn: () => {
        if (ready) return
        ready = true
        host.dataset.glassReady = ''
      },
      lost: () => {
        delete host.dataset.glassReady
        view.grow = 1
      },
    }

    const isDisabled = () => host.matches(":disabled, [aria-disabled='true']")
    const dirty = () => {
      view.dirty = true
      engine.wake()
    }
    pokeRef.current = dirty
    // The nod: a hover's swell alone, for PULSE seconds. A droplet melting in swells once it is
    // in: pushed while it is still out, its end would stick out past the body's.
    nodRef.current = () => {
      if (!swell || host.matches(':disabled')) return
      if (hasDroplet && dropletRef.current === 'merged' && drop.x >= NOD_AT) nodDue = true
      else playNod()
      dirty()
    }
    // The pulse (see `pulse`): the glass swells as under a hover and a press at once, and lets
    // go. Hovered, its hover swell is at rest already: those springs are pushed, so it wobbles.
    pulseRef.current = () => {
      if (!swell || host.matches(':disabled')) return
      if (hovered) {
        growX.v += PULSE_KICK.x
        growY.v += PULSE_KICK.y
      }
      settle = Math.max(0, pulseHoldRef.current ?? PULSE)
      // A button is lit as it swells, as by a press at its centre (the engine's rule, above GLOW).
      engine.light(view)
      dirty()
    }
    // (See `lightGlass`.)
    lightOf.set(host, () => {
      engine.light(view)
      dirty()
    })
    const unlit = () => lightOf.delete(host)
    const onDown = () => {
      if (!swell || isDisabled()) return
      pressed = true
      engine.wake()
    }
    const onUp = () => {
      pressed = false
      engine.wake()
    }
    const onEnter = (e              ) => {
      if (!swell || e.pointerType !== 'mouse' || isDisabled()) return
      hovered = true
      dirty()
    }
    const onLeave = () => {
      pressed = false
      hovered = false
      dirty()
    }
    const target              = (trigger ? host.closest             (trigger) : null) ?? host
    if (target !== host) view.pressArea = target
    target.addEventListener('pointerdown', onDown)
    target.addEventListener('pointerup', onUp)
    target.addEventListener('pointercancel', onUp)
    target.addEventListener('pointerenter', onEnter)
    target.addEventListener('pointerleave', onLeave)
    const io = new IntersectionObserver(([entry]) => {
      view.visible = entry.isIntersecting
      dirty()
    })
    io.observe(host)
    const ro = new ResizeObserver(dirty)
    ro.observe(host)
    // The host's owner resized it by hand and says so (see the top of this file).
    host.addEventListener('glass-measure', dirty)
    // Content changes (label, selected state) re-check the droplet and colours.
    const mo = new MutationObserver(dirty)
    mo.observe(host, {
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'disabled', 'aria-pressed', 'aria-checked', 'aria-selected', 'aria-expanded', 'data-state'],
    })
    // A scroll never changes the glass: sizes and colours are not read again. When it is the page
    // that scrolls, the glass and what lies behind it go by together (`scrolled`). A box that
    // scrolls with the glass inside it is another matter: the glass has moved in the window and
    // the page around that box has not, so the picture is taken again (one with room to spare,
    // read from where the glass now is, would show the page sliding the wrong way). A box that
    // scrolls under the glass is read as the page behind still glass is, and one that scrolls
    // elsewhere on the page is nothing to the glass: it draws nothing. (What the rim mirrors of a
    // box that scrolls beside it is the engine's to take again: see `around` on GlassView.)
    const onScroll = (e       ) => {
      const box = e.target instanceof Element ? e.target : null
      if (!box) page.scrolled = true
      else if (box.contains(host)) page.stale = true
      else {
        const a = box.getBoundingClientRect()
        const b = canvas.getBoundingClientRect()
        if (!(a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom)) return
      }
      view.repaint = true
      engine.wake()
    }
    if (clear) addEventListener('scroll', onScroll, { passive: true, capture: true })
    engine.add(view)

    return () => {
      engine.remove(view)
      clearTimeout(page.timer)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      io.disconnect()
      ro.disconnect()
      host.removeEventListener('glass-measure', dirty)
      mo.disconnect()
      removeEventListener('scroll', onScroll, { capture: true })
      target.removeEventListener('pointerdown', onDown)
      target.removeEventListener('pointerup', onUp)
      target.removeEventListener('pointercancel', onUp)
      target.removeEventListener('pointerenter', onEnter)
      target.removeEventListener('pointerleave', onLeave)
      delete host.dataset.glassReady
      delete host.dataset.glassTone
      host.style.removeProperty('--glass-bend')
      for (const b of buds) for (const name of ['--glass-drop-x', '--glass-drop-size', '--glass-drop-out']) b.el.style.removeProperty(name)
      canvas.style.scale = ''
      pokeRef.current = null
      pulseRef.current = null
      nodRef.current = null
      unlit()
    }

}

return {bindCTA};
})();
window.mountSegmentLens=bind;window.mountProfileButton=bindCTA;
const {GATHER,leanPage,warmLean,gatherPage}=(()=>{
// glass-gather — the page leans in towards a point, lets go, and a ripple runs out of it.
//
// What arrives on a page nobody pressed (a toast) is met by the page itself: for a third of a
// second the page around the place it lands is drawn in towards that place, softening in a ring
// around it; then it lets go, and one crest runs outwards and leaves the page flat again.
//
//   const stop = gatherPage({ x, y })   // a point of the viewport, CSS px
//   stop?.()                            // the page is let go at once (the picture has gone stale)
//
// A page that is waiting on something it was asked for (a route that is loading) leans in for as
// long as that takes, and its caller keeps the time: `leanPage` is the lean alone, and the ripple
// only when its caller runs one.
//
// Ported from GlimmScope, the page effect of glimm (glimm.dev, MIT, Noman Ijaz). Taken from it,
// with its numbers:
//   · the gather: every point reads the page further out, `d × gather × 0.16 × e^(−dist / 0.45 span)`,
//     so what is around the point is drawn in towards it and the point itself stays where it is;
//   · the haze: a ring of blur around the point (16 readings on a golden-angle spiral, at the mip
//     level that fits their radius), none on the point itself;
//   · the ripple: a crest that pushes the page on by 22 px and a trough 2.6 widths behind it that
//     pulls it back by 8, a blur heaviest just behind the crest, and a hairline of colour either
//     side of it;
//   · the curves: the lean comes as ease(p) × p, it lets go as (1 − t / 220 ms)², the crest runs
//     as 1 − (1 − k)^2.4 and fades as (1 − k)^1.2.
// What is different, and why:
//   · glimm moves the page itself, drawn into a canvas by the browser (HTML-in-Canvas, Chrome 157
//     and later). This moves a picture of it, painted by dom-snapshot, which every browser with
//     WebGL2 can do. The picture is of the field alone and is taken once, when the lean begins
//     (again every 120 ms only while something in it moves by itself);
//   · a painting of the page is not the page: it has no shadows and its text is set by a canvas.
//     So the field shows only where it moves the page by a fifth of a pixel or more, and is
//     clear everywhere else and before and after: the page under it is never swapped for it;
//   · glimm's crest is a band that crosses a box with the new view behind it. Nothing changes
//     behind this one: it is a ring that leaves the point, and it carries no colour of its own
//     (glass in this kit draws no light of its own, and neither does what comes with it);
//   · the lean lasts 360 ms, not 620: a toast must not be kept waiting.
// It runs on the engine's frame (`engine.drive`), in one WebGL2 context of its own, made on the
// first gather. Nothing happens under reduced motion, or without WebGL2.
// COPY THIS FILE VERBATIM. MIT — https://github.com/bilalgursen/liquid-glass


/**
 * The lean and the ripple. `span` is the length the field is measured by, in CSS px (glimm: the
 * shorter side of its box): the lean is strongest 0.45 × span from the point and the field ends
 * `reach` × span from it, where the page is no longer moved. `in` is how long the page leans in,
 * `release` how long it takes to let go, `run` how long the crest takes to reach the end of the
 * field (all ms). `peek` is where the crest starts, as a share of the reach, and `tight` how
 * narrow it is (its half-width is half the reach over the root of it).
 * How hard the page moves: `pull` is the share of its distance from the point a place is read
 * further out by, at the point itself, and `falloff` the share of the span over which that fades
 * to 1/e; `haze` is the blur of the ring around the point (a toast asks for a wider one of its
 * own, `haze` in the options), `crest` and `trough` how far the
 * ripple pushes the page on and pulls it back, `wake` the blur behind the crest and `split` how
 * far apart the colours are read at it (all CSS px on a span of 600 or more, less on a shorter one).
 * Read as each gather begins (the times on every frame), so /toast-lab can tune them.
 */
const GATHER = {
  span: 420,
  reach: 1.15,
  in: 360,
  release: 220,
  run: 1100,
  ramp: 140,
  ringIn: 120,
  peek: 0.08,
  tight: 28,
  pull: 0.16,
  falloff: 0.45,
  haze: 16,
  crest: 22,
  trough: 8,
  wake: 14,
  split: 2,
}

/**
 * A field with something in it that moves by itself (a marquee, an animation that is running) is
 * pictured again this often while the page is held (ms), as often as glass reads a page again
 * behind it: the picture would otherwise stand still over what moves under it. A field that is
 * still is pictured once: a picture of the page is the most a frame can cost.
 */
const RETAKE = 120

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  vUV.y = 1.0 - vUV.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

// (No backticks in here, not even in a comment: this is a template string.)
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uPage;
uniform vec2  uRes;     // the field, CSS px
uniform float uDpr;
uniform vec2  uO;       // the point, CSS px from the field's top left
uniform float uSpan;    // the length the lean is measured by, CSS px
uniform float uReach;   // where the field ends, CSS px from the point
uniform float uScale;   // 0..1, how hard the page moves, by the span
uniform float uGather;  // 0..1, pull towards the point (a lean its caller drives: up to 2)
uniform float uHaze;    // 0..1, how much the gather softens
uniform float uFront;   // the crest, CSS px from the point
uniform float uWidth;   // crest half-width, CSS px
uniform float uRing;    // 0..1, ripple strength (fades as it travels)
uniform vec2  uLean;    // the pull at the point, and the share of the span it fades over
uniform vec4  uWave;    // the haze, the crest, the trough and the wake, CSS px
uniform float uSplit;   // how far apart the colours are read at the crest, CSS px
uniform vec4  uKeep;    // what is left as it is: its centre and its half size, CSS px (no size: nothing is)
uniform float uKeepR;   // its corner radius, CSS px
uniform float uKeepSoft; // how far in from its edge the picture fades out, CSS px (0: at the edge)

vec4 page(vec2 p, float lod) {
  return textureLod(uPage, clamp(p / uRes, vec2(0.0), vec2(1.0)), lod);
}

vec4 soft(vec2 p, float r) {
  if (r < 0.4) return page(p, 0.0);
  float lod = max(0.0, log2(r * uDpr / 5.0));
  vec4 acc = page(p, lod);
  for (int i = 1; i < 16; i++) {
    float fi = float(i);
    float a = fi * 2.39996;
    acc += page(p + vec2(cos(a), sin(a)) * sqrt(fi / 16.0) * r, lod);
  }
  return acc / 16.0;
}

void main() {
  vec2 px = vUV * uRes;
  vec2 d = px - uO;
  float dist = length(d);
  vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
  // The field ends where nothing is moved any more: past it the page itself shows.
  float within = 1.0 - smoothstep(0.6 * uReach, uReach, dist);

  // Gather: read further out near the point, so the page there is drawn in towards it. The
  // softening rings it: the point is where something is about to stand, and the blur comes in around it.
  float near = exp(-dist / (uLean.y * uSpan));
  vec2 move = d * uGather * uLean.x * near;
  float blur = uHaze * uWave.x * uScale * near * near * smoothstep(48.0, 48.0 + 0.22 * uSpan, dist);

  // The crest pushes the page on as it passes and a weaker trough behind it pulls back, so the
  // surface ripples and springs flat. It runs out of the point, every way alike.
  float u = (dist - uFront) / uWidth;
  float crest = exp(-u * u);
  float trough = exp(-pow(abs((u + 2.6) / 1.4), 2.0));
  move -= dir * (crest * uWave.y - trough * uWave.z) * uRing * uScale;
  // Heaviest just behind the crest, easing out ahead of it and over a longer run behind.
  blur += uWave.w * uScale * uRing * exp(-pow(abs((u * 0.5 + 0.2) / 0.9), 2.0));

  move *= within;
  blur *= within;

  // The picture shows only where it differs from the page under it.
  float shown = smoothstep(0.2, 1.2, length(move) + blur);
  // What was pressed is left as it is, live: the page leans in around it.
  if (uKeep.z > 0.0) {
    vec2 q = abs(px - uKeep.xy) - uKeep.zw + uKeepR;
    // (A box of room around what was pressed lets the picture go softly, over its room: light
    // that reaches past the glass, a lit thumb's halo, fades there and is not cut off on a line.)
    shown *= smoothstep(-0.5 - uKeepSoft, 0.5, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uKeepR);
  }
  // Where it does not show, the picture is not read at all. (Only this: the lines above stay as
  // they are written. Keeping the ripple's own lines for when a ripple runs would spare three
  // exponentials a pixel, and the compiler then rounds one value in two million another way.)
  if (shown <= 0.0) {
    outColor = vec4(0.0);
    return;
  }

  vec2 sp = px + move;
  vec4 col = soft(sp, blur);

  // A hairline of colour either side of the crest, as soft as the page around it.
  float split = crest * uRing * uSplit * uScale * within;
  if (split > 0.3) {
    float lod = max(0.0, log2(blur * uDpr / 5.0));
    col.r = page(sp + dir * split, lod).r;
    col.b = page(sp - dir * split, lod).b;
  }

  outColor = vec4(col.rgb * shown, shown);
}`

/**
 * How far from the point a lean can show at all (CSS px): 0 when it shows nowhere, `reach` when
 * that is not known to be less. The picture is drawn only where it moves the page by a fifth of
 * a pixel or more (`shown` in FRAGMENT), and without a ripple a place `dist` from the point is
 * moved by `dist × a × e^(−dist / l)` and softened by `b × e^(−2 dist / l)` at most, and not
 * softened at all within 48 px of the point (`a`: the gather times its pull, `b`: the haze in px,
 * `l`: the length the lean fades over). Both fall from `l` on, so past the distance where their
 * sum is under a fifth of a pixel nothing shows, and the GPU is not asked for it: a lean that has
 * only begun (a slide that has just been taken) costs no frame of the whole field.
 */
const SHOWS = 0.19
function shownWithin(a        , b        , l        , reach        )         {
  const most = (dist        ) => dist * a * Math.exp(-dist / l) + b * Math.exp((-2 * dist) / l)
  // Nowhere: the pull is strongest `l` from the point, the haze where it begins.
  if ((a * l) / Math.E + b * Math.exp(-96 / l) < SHOWS) return 0
  if (most(reach) >= SHOWS) return reach
  let lo = Math.min(l, reach)
  if (most(lo) < SHOWS) return lo
  let hi = reach
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (most(mid) >= SHOWS) lo = mid
    else hi = mid
  }
  return hi
}













let field

/** The one field of the page: its canvas, its context and its program, made on the first gather. `null`: no WebGL2. */
function fieldOf()               {
  if (field !== undefined) return field
  field = null
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  const picture = document.createElement('canvas')
  const ctx = picture.getContext('2d')
  if (!gl || !ctx) return null
  const compile = (type        , source        ) => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
  }
  const vs = compile(gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  if (!vs || !fs || !program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    for (const s of [vs, fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('[liquid-glass] gather shader failed to compile', gl.getShaderInfoLog(s))
    return null
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const attr = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(attr)
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0)
  gl.uniform1i(gl.getUniformLocation(program, 'uPage'), 0)
  const at              = {}
  for (const name of ['uRes', 'uDpr', 'uO', 'uSpan', 'uReach', 'uScale', 'uGather', 'uHaze', 'uFront', 'uWidth', 'uRing', 'uLean', 'uWave', 'uSplit', 'uKeep', 'uKeepR', 'uKeepSoft']) at[name] = gl.getUniformLocation(program, name)
  // Over the page and under everything that opens over it; it takes no press, and no glass pictures it.
  canvas.setAttribute('aria-hidden', 'true')
  canvas.setAttribute('data-glass-skip', '')
  canvas.setAttribute('data-glass-gather', '')
  canvas.style.cssText = 'position:fixed;z-index:2147482999;pointer-events:none;margin:0'
  // A context the GPU took back draws nothing, and gets no second try.
  canvas.addEventListener('webglcontextlost', () => {
    running?.end()
    field = null
  })
  field = { canvas, gl, at, tex: null, tw: 0, th: 0, picture, ctx }
  return field
}


/** The gather that is on the page now. */
let running             = null

const ease = (t        ) => t * t * (3 - 2 * t)





















/** Where the page is, one frame of it: how far in, how soft the ring around the point is, where the crest is (CSS px from the point) and how strong. */


/**
 * The field over the page, for one run: `frame` says where the page is `t` ms in (`from` is how
 * far in the run before this one had it, `reach` where the field ends), and `null` when it has
 * finished. `fixed` says the picture is not to be taken again. One run at a time: a second one
 * takes over from the first. `null` when nothing was started (reduced motion, no WebGL2, a hidden page).
 */
function play(
  point                          ,
  options               ,
  frame                                                          ,
  fixed                ,
)                                                        {
  if (!canGather()) return null
  const engine = getGlassEngine()
  const f = fieldOf()
  if (!engine || !f) return null
  const { canvas, gl, at, picture, ctx } = f

  const span = Math.max(120, options.span ?? GATHER.span)
  const reach = span * GATHER.reach
  // The field: as far as the page is moved, and no further than the viewport.
  const left = Math.max(0, Math.floor(point.x - reach))
  const top = Math.max(0, Math.ceil(options.above ?? 0), Math.floor(point.y - reach))
  const right = Math.min(innerWidth, Math.ceil(point.x + reach))
  const bottom = Math.min(innerHeight, Math.ceil(point.y + reach))
  const w = right - left
  const h = bottom - top
  if (w < 8 || h < 8) return null
  const dpr = Math.min(2, devicePixelRatio || 1)

  // The page takes over from where the last gather had it.
  const from = running?.gather ?? 0
  running?.end()

  // A picture of the page, the field alone, as it is now.
  const skip = (el         ) => el.hasAttribute('data-glass-skip') || !!options.skip?.(el)
  /** An icon or an image was not ready when the picture was taken, and has loaded since. */
  let stale = false
  const take = () => {
    stale = false
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = surfaceColorOf(document.body)
    ctx.fillRect(0, 0, w, h)
    drawDom(ctx, document.body, { origin: { left, top }, region: { left, top, right, bottom }, skip, onStale: () => void (stale = true) })
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  // Whether something in the field moves by itself right now: an animation or a transition that
  // is running, on an element that is in the picture and reaches the field.
  const moving = () =>
    document.getAnimations().some((animation) => {
      if (animation.playState !== 'running') return false
      const target = (animation.effect                         )?.target
      if (!target) return false
      for (let el                 = target; el; el = el.parentElement) if (skip(el)) return false
      const box = target.getBoundingClientRect()
      return box.width > 0 && box.height > 0 && box.right > left && box.left < right && box.bottom > top && box.top < bottom
    })
  picture.width = Math.round(w * dpr)
  picture.height = Math.round(h * dpr)
  canvas.width = picture.width
  canvas.height = picture.height
  canvas.style.left = `${left}px`
  canvas.style.top = `${top}px`
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.activeTexture(gl.TEXTURE0)
  // Storage is made once for a size, with every mip level (the haze reads them), and written in place.
  if (!f.tex || f.tw !== picture.width || f.th !== picture.height) {
    if (f.tex) gl.deleteTexture(f.tex)
    f.tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, f.tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(picture.width, picture.height))) + 1, gl.RGBA8, picture.width, picture.height)
    f.tw = picture.width
    f.th = picture.height
  } else gl.bindTexture(gl.TEXTURE_2D, f.tex)
  take()
  let takenAt = performance.now()

  const scale = clamp(span / 600, 0.25, 1)
  const width = (0.5 * reach) / Math.sqrt(GATHER.tight)
  gl.uniform2f(at.uRes, w, h)
  gl.uniform1f(at.uDpr, dpr)
  gl.uniform2f(at.uO, point.x - left, point.y - top)
  gl.uniform1f(at.uSpan, span)
  gl.uniform1f(at.uReach, reach)
  gl.uniform1f(at.uScale, scale)
  gl.uniform1f(at.uWidth, width)
  // (Kept as they were sent: what the field can show is worked out from them, see `shownWithin`.)
  const pull = GATHER.pull
  const fades = GATHER.falloff * span
  const hazePx = (options.haze ?? GATHER.haze) * scale
  gl.uniform2f(at.uLean, pull, GATHER.falloff)
  gl.uniform4f(at.uWave, options.haze ?? GATHER.haze, GATHER.crest, GATHER.trough, GATHER.wake)
  gl.uniform1f(at.uSplit, GATHER.split)
  // What is left as it is, is followed for as long as the picture is taken: a button that was
  // pressed changes its size as its label does (GlassActionButton), and the page must not cover it.
  const keepRadius = options.keep ? parseFloat(getComputedStyle(options.keep).borderTopLeftRadius) || 0 : 0
  const keepSoft = Math.max(0, options.soft ?? 0)
  let keptAt = ''
  const keepWhere = () => {
    const kept = options.keep?.getBoundingClientRect()
    const where = kept ? `${kept.left},${kept.top},${kept.width},${kept.height}` : ''
    if (!kept || where === keptAt) return
    keptAt = where
    gl.uniform4f(at.uKeep, kept.left + kept.width / 2 - left, kept.top + kept.height / 2 - top, kept.width / 2, kept.height / 2)
    gl.uniform1f(at.uKeepR, Math.min(kept.width / 2, kept.height / 2, keepRadius))
    // Its room is as much smaller as it is drawn smaller (a slide that goes in with the page).
    const drawn = options.keep instanceof HTMLElement && options.keep.offsetWidth ? kept.width / options.keep.offsetWidth : 1
    gl.uniform1f(at.uKeepSoft, keepSoft * drawn)
  }
  gl.uniform4f(at.uKeep, 0, 0, 0, 0)
  gl.uniform1f(at.uKeepR, 0)
  gl.uniform1f(at.uKeepSoft, 0)
  keepWhere()

  // On the clock, not on the engine's count of frames (which never takes a frame for longer than
  // a thirtieth of a second): what arrives is timed by CSS, and the two keep step on a slow frame.
  const began = performance.now()
  let ended = false
  let release = () => {}
  const end = () => {
    if (ended) return
    ended = true
    release()
    removeEventListener('scroll', scrolled, { capture: true })
    removeEventListener('resize', end)
    canvas.remove()
    if (running === run) running = null
  }
  // (Once the picture is fixed the page under it is changing, and may scroll as it does: its caller ends it.)
  const scrolled = () => {
    if (!fixed?.()) end()
  }
  const run      = { end, gather: from }
  running = run
  /** The canvas is clear: nothing has been drawn into it since it was cleared. */
  let blank = true

  const step = () => {
    if (ended) return false
    const now = performance.now()
    if (!fixed?.()) {
      // What was missing from the picture has loaded (an icon drawn for the first time): it is taken again.
      if (stale) take()
      // Something in the field moves by itself: the picture is taken again, RETAKE ms apart.
      else if (now - takenAt >= RETAKE) {
        takenAt = now
        if (moving()) take()
      }
    }
    if (options.keep?.isConnected && !fixed?.()) keepWhere()
    const page = frame(now - began, from, reach)
    if (!page) {
      end()
      return false
    }
    run.gather = page.gather
    // How far out of the point this frame can show anything: all of the field while a ripple runs.
    const far = page.ring > 0 ? reach : shownWithin(Math.abs(page.gather) * pull, Math.abs(page.haze) * hazePx, fades, reach)
    if (far <= 0) {
      // Nothing of it shows: the canvas is cleared once, and left alone until something does.
      if (!blank) {
        blank = true
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
      return true
    }
    blank = false
    gl.uniform1f(at.uGather, page.gather)
    gl.uniform1f(at.uHaze, page.haze)
    gl.uniform1f(at.uFront, page.front)
    gl.uniform1f(at.uRing, page.ring)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    // Only as far as it shows (a px to spare): past that every pixel would come out empty.
    const x0 = Math.max(0, Math.floor((point.x - left - far - 1) * dpr))
    const x1 = Math.min(canvas.width, Math.ceil((point.x - left + far + 1) * dpr))
    const y0 = Math.max(0, Math.floor((point.y - top - far - 1) * dpr))
    const y1 = Math.min(canvas.height, Math.ceil((point.y - top + far + 1) * dpr))
    const part = x1 - x0 < canvas.width || y1 - y0 < canvas.height
    if (part) {
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(x0, canvas.height - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0))
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (part) gl.disable(gl.SCISSOR_TEST)
    return true
  }
  // The picture is of the page where it was: a scroll or a new size ends it.
  addEventListener('scroll', scrolled, { capture: true, passive: true })
  addEventListener('resize', end)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  document.body.appendChild(canvas)
  release = engine.drive(step)
  return { end, canvas }
}

/** Whether the page can be gathered here and now: not under reduced motion, not on a hidden page, and with WebGL2. */
function canGather() {
  if (typeof window === 'undefined' || document.hidden) return false
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return !!getGlassEngine() && !!fieldOf()
}

/**
 * Gathers the page towards a point of the viewport (CSS px), then lets it go. One gather at a
 * time: a second one takes over from the first where the first had the page. Returns what ends
 * it at once, or `null` when nothing was started (reduced motion, no WebGL2, a hidden page).
 */
function gatherPage(point                          , options                = {})                      {
  /** How far in the page was when it was let go. */
  let top0 = 1
  const run = play(point, options, (t, from, reach) => {
    if (t < GATHER.in) {
      const pull = t / GATHER.in
      top0 = from + (1 - from) * ease(pull) * pull
      return { gather: top0, haze: top0, front: 0, ring: 0 }
    }
    const since = t - GATHER.in
    const k = clamp(since / GATHER.run)
    if (k >= 1) return null
    const gather = top0 * Math.max(0, 1 - since / GATHER.release) ** 2
    const front = (GATHER.peek + (1 - GATHER.peek) * (1 - (1 - k) ** 2.4)) * reach
    const ring = (1 - k) ** 1.2 * ease(clamp(since / GATHER.ramp)) * ease(clamp(since / GATHER.ringIn))
    return { gather, haze: gather, front, ring }
  })
  return run && run.end
}

/**
 * What a lean makes the first time it is asked for, made ahead of it while nothing moves: the
 * field's context and program, the storage of its picture, and one picture of the page (which
 * also reads the page's fonts and icons for the first time). Nothing is put on the page: the
 * field is taken away again in the same task. A lean that begins later takes its own picture as
 * always: this one is thrown away. Nothing happens while a gather is on the page.
 */
function warmLean(point                          , options                = {})       {
  if (running) return
  play(point, options, () => null)?.end()
}

/** The furthest a lean goes: twice the gather's own. Past 1 the page is drawn in harder than a gather draws it (a blow, before it is let go). */
const DEEPEST = 2




















/**
 * The lean alone, for as long as its caller says and as far: for a page that waits on something
 * it was asked for, where the caller keeps the time (on the engine's frame, as this draws there).
 * No ripple follows it unless its caller runs one (`ripple`). It starts flat, and ends on a scroll
 * or a new size as a gather does.
 */
function leanPage(point                          , options                = {})                  {
  let gather = 0
  let haze = 0
  let front = 0
  let ring = 0
  let fixed = false
  const run = play(
    point,
    options,
    (_t, _from, reach) => ({ gather, haze, front: front * reach, ring }),
    () => fixed,
  )
  return (
    run && {
      lean: (to, soft = to) => {
        gather = clamp(to, 0, DEEPEST)
        haze = clamp(soft)
      },
      ripple: (along, strength) => {
        front = clamp(along)
        ring = clamp(strength, 0, DEEPEST)
      },
      still: () => void (fixed = true),
      end: run.end,
      canvas: run.canvas,
    }
  )
}

return {GATHER,leanPage,warmLean,gatherPage};
})();
window.gatherNotification=gatherPage;
const {COVER_ZONE,defaultStyle,duration,lightStyle,makeParticles,newFront,particleAt,rimLumps,waveFront,LUMPS,oklab}=(()=>{
// glass-wave-model — the timeline of the wave that Sweep turns a page behind: where its front, its colour, its edges and its particles are at each moment.
//
// Not ours: taken whole from Distortion Waves 0.1.0 by Jakub Antalik (libraries.dev/waves),
// github.com/Jakubantalik/Libraries.dev, packages/distortion-waves/src/model.ts, as of 10 December 2026 (2ac798e: the look for a light surface). Only the formatting is changed.
// It is driven by glass-sweep.ts (a page that turns behind the wave).
// COPY THIS FILE VERBATIM, this notice included.
//
// MIT License. Copyright (c) 2026 Jakub Antalik.
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
// associated documentation files (the "Software"), to deal in the Software without restriction,
// including without limitation the rights to use, copy, modify, merge, publish, distribute,
// sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions: The above copyright notice and this
// permission notice shall be included in all copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
// NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
// NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
// DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

/* Distortion waves — the timeline, ported line for line from DistortionWavesKit
   (packages/distortion-waves/ports/ios/DistortionWavesKit: WaveFront.swift,
   WaveParticles.swift, WaveRim.swift, DistortionWaveStyle.swift). Everything on
   screen is a pure function of one progress number, so the React component and
   the SwiftUI library move alike. Lengths are in points (CSS pixels on the
   web), times in seconds. */














const PALETTES                               = {
  colorful: {
    colors: [
      [255, 201, 21],
      [126, 196, 255],
      [180, 40, 230],
      [235, 100, 160],
      [255, 176, 122],
      [154, 160, 255],
      [127, 217, 238],
    ],
    ahead: [255, 122, 182],
    behind: [90, 190, 255],
  },
  green: {
    colors: [
      [53, 186, 0],
      [140, 235, 90],
      [0, 196, 110],
      [190, 250, 130],
      [40, 160, 60],
      [110, 225, 160],
      [90, 210, 40],
    ],
    ahead: [196, 255, 120],
    behind: [0, 150, 70],
  },
  ocean: {
    colors: [
      [40, 120, 255],
      [90, 200, 255],
      [20, 80, 200],
      [120, 230, 240],
      [60, 150, 255],
      [150, 180, 255],
      [0, 180, 220],
    ],
    ahead: [150, 230, 255],
    behind: [30, 70, 220],
  },
  sunset: {
    colors: [
      [255, 140, 60],
      [255, 90, 120],
      [255, 200, 80],
      [240, 70, 90],
      [255, 170, 120],
      [220, 90, 200],
      [255, 120, 80],
    ],
    ahead: [255, 220, 120],
    behind: [200, 60, 160],
  },
  mono: {
    colors: [
      [240, 240, 245],
      [200, 205, 215],
      [255, 255, 255],
      [170, 175, 190],
      [225, 228, 235],
      [190, 195, 205],
      [245, 245, 250],
    ],
    ahead: [255, 255, 255],
    behind: [160, 165, 180],
  },
}

const mix = (a     , b     , t        )      => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** One colour, lighter ahead of the front and deeper behind it (DistortionWavePalette.single). */
function singlePalette(c     )          {
  return {
    colors: [c, mix(c, [255, 255, 255], 0.25), c, mix(c, [0, 0, 0], 0.15)],
    ahead: mix(c, [255, 255, 255], 0.45),
    behind: mix(c, [0, 0, 0], 0.3),
  }
}

/** The surface the wave is drawn on. On a light one the wave keeps to the
    look the showcase's light components were tuned to: see `lightStyle`. */


/** The palettes on a light surface: the same hues less their pale tints. On
    white the pale greens and blues, and the lighter fringe riding ahead of the
    front, read as a milky ring rather than as colour, so the fringe ahead is
    the palette's own mid colour. Mono, near-white for a dark screen, is mid
    greys, lighter ahead of the front and deeper behind it. */
const LIGHT_PALETTES                               = {
  colorful: {
    colors: [
      [255, 186, 0],
      [70, 160, 255],
      [180, 40, 230],
      [235, 90, 150],
      [255, 140, 80],
      [120, 110, 255],
      [40, 190, 220],
    ],
    ahead: [235, 90, 150],
    behind: [70, 160, 255],
  },
  green: {
    colors: [
      [53, 186, 0],
      [40, 160, 60],
      [0, 196, 110],
      [90, 210, 40],
      [0, 150, 70],
      [60, 200, 120],
      [70, 180, 20],
    ],
    ahead: [53, 186, 0],
    behind: [0, 150, 70],
  },
  ocean: {
    colors: [
      [40, 120, 255],
      [20, 80, 200],
      [60, 150, 255],
      [0, 140, 220],
      [30, 70, 220],
      [90, 130, 255],
      [0, 160, 230],
    ],
    ahead: [60, 150, 255],
    behind: [30, 70, 220],
  },
  sunset: {
    colors: [
      [255, 140, 60],
      [255, 90, 120],
      [240, 150, 40],
      [240, 70, 90],
      [255, 120, 80],
      [220, 90, 200],
      [235, 100, 60],
    ],
    ahead: [255, 140, 60],
    behind: [200, 60, 160],
  },
  mono: {
    colors: [
      [150, 154, 162],
      [120, 124, 134],
      [175, 178, 186],
      [105, 109, 118],
      [140, 144, 152],
      [165, 168, 176],
      [128, 132, 140],
    ],
    ahead: [175, 178, 186],
    behind: [100, 104, 112],
  },
}

/** One colour for a light surface: no pale tint ahead of the front. */
function lightSinglePalette(c     )          {
  return {
    colors: [c, mix(c, [255, 255, 255], 0.1), c, mix(c, [0, 0, 0], 0.15)],
    ahead: c,
    behind: mix(c, [0, 0, 0], 0.3),
  }
}

/** A palette's light-surface version: a built-in palette's own light one; any
    other palette as it is. */
function lightPalette(p         )          {
  for (const name in PALETTES) if (PALETTES[name               ] === p) return LIGHT_PALETTES[name               ]
  return p
}

/** How the wave changes on a light surface. Its colour is 40% fainter (the
    front, the edges, the edge line and the glow gathering at the source); the
    lens's blur is about a third, and its trail behind the front half as long,
    since blurred dark text on white turns to a grey fog where on a dark screen
    it hardly shows. Mono has no edge line there. The shaders draw the edge line
    and the particles near-black instead of white and leave out the near-white
    core behind the front (`FrameOptions.light`). */
const LIGHT = { colour: 0.6, blur: 0.35, trail: 0.5 }

/** The style for a light surface (see `LIGHT`), with its palette's light
    version. Applied over everything else, so a style tuned on one surface
    keeps its proportions on the other. */
function lightStyle(s           )            {
  const o = { ...s }
  o.strength *= LIGHT.colour
  o.rimStrength *= LIGHT.colour
  o.hairlineOpacity *= LIGHT.colour
  o.gatherGlow *= LIGHT.colour
  o.blur *= LIGHT.blur
  o.blurBehind *= LIGHT.trail
  if (s.palette === PALETTES.mono || s.palette === LIGHT_PALETTES.mono) o.hairlineOpacity = 0
  o.palette = lightPalette(s.palette)
  return o
}

function hexToRgb(hex        )      {
  const v = parseInt(hex.replace('#', ''), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

function rgbToHex(c     )         {
  return (
    '#' +
    c
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  )
}




























































/** The tuned defaults for a type, as DistortionWaveStyle(type:). */
function defaultStyle(type          )            {
  const base            = {
    type,
    anticipation: 0.5,
    travel: 2.28,
    launchGap: 0,
    linger: -0.35,
    rimFade: 3.03,
    returnSpeed: 1.45,
    pull: 24,
    inhale: 56,
    gatherGlow: 0.33,
    gatherDots: 1,
    amplitude: 34,
    lensWidth: 150,
    aberration: 0.78,
    swell: 22,
    blur: 18,
    blurAhead: 90,
    blurBehind: 240,
    lead: 130,
    tail: 300,
    strength: 0.92,
    rimWidth: 14,
    rimUnevenness: 1,
    rimStrength: 0.82,
    rimSoftness: 343,
    cornerRadius: 62,
    rimPulse: 0.6,
    hairlineWidth: 1.5,
    hairlineOpacity: 0.9,
    hairlineWhite: 0.95,
    hairlineLinger: 0.47,
    hairlineFade: 3,
    orientation: 0.5,
    particleCount: 64,
    particleSize: 1.8,
    particleReach: 150,
    particleFlight: 30,
    particleGap: 24,
    particleLife: 2.19,
    particleSpread: 1,
    palette: PALETTES.colorful,
  }
  if (type !== 'center') return base
  return {
    ...base,
    anticipation: 0.25,
    travel: 3.43,
    rimFade: 2.51,
    hairlineLinger: 0.96,
    strength: 0.6,
    rimStrength: 0.6,
    aberration: 0,
    gatherGlow: 0,
    gatherDots: 0,
    particleCount: 89,
    particleLife: 3.93,
    particleSpread: 0.64,
    palette: PALETTES.green,
    cornerRadius: 48,
    pull: 14.4,
    inhale: 33.6,
    amplitude: 20.4,
    lensWidth: 90,
    swell: 13.2,
    blur: 10.8,
    blurAhead: 54,
    blurBehind: 144,
    lead: 78,
    tail: 180,
    rimSoftness: 205.8,
    particleReach: 90,
    particleFlight: 18,
    particleGap: 11,
  }
}

/** Seconds for the whole of it, by when the swell has settled, the edges have
    cleared and the last dot has faded. */
function duration(s           )         {
  return s.anticipation + Math.max(s.travel * 0.6, s.linger + s.rimFade, s.linger + s.hairlineLinger + s.hairlineFade, s.particleLife)
}

/** CSS cubic-bezier(), solved by halving as the Swift easing does. */
function bezierEase(x1        , y1        , x2        , y2        ) {
  const b = (s        , a        , c        ) => {
    const r = 1 - s
    return 3 * r * r * s * a + 3 * r * s * s * c + s * s * s
  }
  return (x        ) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 24; i++) {
      const s = (lo + hi) / 2
      if (b(s, x1, x2) < x) lo = s
      else hi = s
    }
    return b((lo + hi) / 2, y1, y2)
  }
}

const EASING = bezierEase(0.22, 1, 0.36, 1)

/* The last front curve asked for, kept so frames make nothing new. */
let curve = [0.22, 1, 0.36, 1]
let curveFn = EASING

/** The front's travel curve: the style's own, or the default. */
function frontEasing(s           ) {
  const a = s.easeX1 ?? 0.22
  const b = s.easeY1 ?? 1
  const c = s.easeX2 ?? 0.36
  const d = s.easeY2 ?? 1
  if (a === 0.22 && b === 1 && c === 0.36 && d === 1) return EASING
  if (a !== curve[0] || b !== curve[1] || c !== curve[2] || d !== curve[3]) {
    curve = [a, b, c, d]
    curveFn = bezierEase(Math.min(Math.max(a, 0), 1), b, Math.min(Math.max(c, 0), 1), d)
  }
  return curveFn
}
const RIM_EASING = bezierEase(0.42, 0, 0.58, 1)

const smooth = (a        , b        , x        ) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}







































/** A front to hand to `waveFront` as `out`, and keep for the next frame. */
function newFront()        {
  return {
    ox: 0,
    oy: 0,
    tilt: 0,
    spine: 0,
    radius: 0,
    moved: 0,
    squash: 1,
    time: 0,
    energy: 0,
    swell: 0,
    width: 0,
    height: 0,
    gravity: 0,
    glow: 0,
    clearRadius: 0,
    hairClearRadius: 0,
    rim: 0,
    sparkle: 0,
    flying: 0,
    launched: false,
    hasCleared: false,
    ring: false,
    sideways: false,
    hold: 0,
  }
}

const COVER_ZONE = 60
const ARC_SQUASH = 1.4
const RELEASE = 0.22
const GATHERED_GLOW = 0.5
const OVERSHOOT = 100
const MAX_TILT = 0.45
const SETTLE_START = 0.2
const SETTLE_END = 0.55

/** Where the wave is at `progress`, 0–1 of its duration (WaveFront.init).
    Give `out` to have it filled in rather than a new front made: a frame
    loop keeps one, and leaves the collector nothing to pick up. */
function waveFront(progress        , source      , width        , height        , style           , focus               , out        )        {
  const dur = duration(style)
  const t = Math.min(Math.max(progress, 0), 1) * dur
  const sinceLaunch = t - style.anticipation
  const gathered = smooth(0, Math.max(style.anticipation, 0.001), t)
  const x = Math.min(Math.max(sinceLaunch / style.travel, 0), 1)
  const moved = frontEasing(style)(x)

  const ring = style.type === 'center'
  const sideways = style.type === 'horizontal'
  const fullSquash = ring ? 1 : ARC_SQUASH
  const midX = source.x + source.w / 2
  const midY = source.y + source.h / 2
  const startRadius = Math.min(source.w, source.h) / 2
  const length = sideways ? source.h : source.w
  const startSpine = ring ? 0 : Math.max(0, length / 2 - startRadius)
  const turned = sideways ? Math.PI / 2 : 0
  const ax = Math.cos(turned)
  const ay = Math.sin(turned)

  let lean = 0
  if (!ring && focus) {
    const off = sideways ? focus.y - midY : focus.x - midX
    lean = Math.min(Math.max(off / Math.max(length / 2, 1), -1), 1)
  }
  const fullShift = ((lean * length) / 2) * style.orientation
  const fullLean = lean * style.orientation * MAX_TILT
  const fullTilt = turned + fullLean
  const opening = smooth(0, 0.45, moved)

  const cs = Math.cos(fullTilt)
  const sn = Math.sin(fullTilt)
  let reach = 0
  // The four corners of the area.
  for (let i = 0; i < 4; i++) {
    const dx = (i & 1 ? width : 0) - midX - fullShift * ax
    const dy = (i & 2 ? height : 0) - midY - fullShift * ay
    reach = Math.max(reach, Math.hypot((cs * dx + sn * dy) * fullSquash, -sn * dx + cs * dy))
  }
  const crossed = reach + (style.swell + COVER_ZONE) * fullSquash
  const settling = 1 - smooth(SETTLE_START, SETTLE_END, x)
  const launchRadius = startRadius + Math.max(style.launchGap, 0)
  const radius = sinceLaunch < 0 ? launchRadius + style.inhale * (1 - gathered) : launchRadius + (crossed + OVERSHOOT - launchRadius) * moved
  const gatheredGlow = Math.min(GATHERED_GLOW * Math.max(style.gatherGlow, 0), 1)
  const clearStart = startRadius - style.rimSoftness
  const clearEnd = reach + (style.rimSoftness + style.swell) * fullSquash
  const f = out ?? newFront()
  // The lean toward the press is in place as the front leaves the source: it
  // turns in over the first tenth of the move, not while the front opens.
  const facing = smooth(0, 0.1, moved)
  f.ox = midX + fullShift * facing * ax
  f.oy = midY + fullShift * facing * ay
  f.tilt = turned + fullLean * facing
  f.spine = startSpine * (1 - opening)
  f.radius = radius
  f.moved = moved
  f.squash = 1 + (fullSquash - 1) * smooth(0, 0.5, moved)
  f.time = t
  f.energy = smooth(0, 0.05, x) * settling
  f.swell = style.swell * smooth(0, 0.3, moved)
  f.width = width
  f.height = height
  f.gravity = style.pull * gathered * (1 - smooth(0, RELEASE, sinceLaunch))
  f.glow = sinceLaunch < 0 ? gatheredGlow * gathered : (gatheredGlow + (1 - gatheredGlow) * smooth(0, 0.07, x)) * settling
  f.clearRadius = clearStart + (clearEnd - clearStart) * RIM_EASING((sinceLaunch - style.linger) / Math.max(style.rimFade, 0.01))
  f.hairClearRadius = clearStart + (clearEnd - clearStart) * RIM_EASING((sinceLaunch - style.linger - style.hairlineLinger) / Math.max(style.hairlineFade, 0.01))
  f.rim = style.rimStrength * smooth(0, 0.1, x) * (1 - smooth(0.9, 1, t / dur))
  f.sparkle = smooth(0, Math.max(style.anticipation, 0.001) * 0.35, t)
  f.flying = Math.max(sinceLaunch, 0)
  f.launched = sinceLaunch > 0
  f.hasCleared = radius > crossed
  f.ring = ring
  f.sideways = sideways
  f.hold = ring ? startRadius : 0
  return f
}

/** The lumps on the edges (WaveRim.lumps): centre, length and depth of each,
    flattened, worked out once a frame. */
const LUMPS = 7
const LUMP_BUFFER = new Float32Array(LUMPS * 3)
const lumpHash = (i        , a        , b        ) => {
  const v = Math.sin(i * a + b) * 43758.5453
  return v - Math.floor(v)
}
/** Fills and returns a shared buffer: read it before the next call. */
function rimLumps(time        , width        , height        , cornerRadius        , pulse        )               {
  const ex = Math.max(width / 2 - cornerRadius, 0)
  const ey = Math.max(height / 2 - cornerRadius, 0)
  const perimeter = 4 * (ex + ey + 0.5 * Math.PI * cornerRadius)
  const out = LUMP_BUFFER
  for (let i = 0; i < LUMPS; i++) {
    const a = lumpHash(i, 12.9898, 1.3)
    const b = lumpHash(i, 78.233, 4.1)
    const c = lumpHash(i, 39.425, 2.7)
    const centre = (perimeter * (i + 0.35 * a)) / LUMPS + time * (-22 + 44 * b) * (1 + 2 * pulse)
    const length = (perimeter / LUMPS) * (0.2 + 0.25 * c)
    const breath = (0.25 + 0.3 * pulse) * Math.sin(time * (1.1 + 1.2 * a) * (1 + pulse) + i * 2.4)
    out[i * 3] = centre
    out[i * 3 + 1] = length
    out[i * 3 + 2] = (0.2 + 2.6 * b) * (1 + breath)
  }
  return out
}

/* ── Particles (WaveParticle) ─────────────────────────────────── */

const FAN = 0.22
const BOW = 0.3
const pHash = (i        , n        , salt        ) => {
  const v = Math.sin(i * 12.9898 + n * 78.233 + salt * 37.719) * 43758.5453
  return v - Math.floor(v)
}


















function makeParticles(style           )             {
  const out             = []
  for (let k = 0; k < Math.round(style.particleCount); k++) {
    const i = k + 1
    const scatter = (step        ) => (i * step) % 1
    const small = scatter(0.5497004779)
    out.push({
      index: i,
      column: (scatter(0.7548776662) * 2 - 1) * 0.92,
      heading: scatter(0.7548776662) * 2 * Math.PI,
      pace: 0.35 + 0.72 * Math.sqrt(scatter(0.8191725134)),
      drift: 15 + 50 * scatter(0.6710436067),
      sway: 3 + 11 * scatter(0.4142135624),
      swayRate: 2.5 + 3.5 * scatter(0.7320508076),
      twinkleRate: 8 + 12 * scatter(0.2360679775),
      phase: scatter(0.6180339887) * 2 * Math.PI,
      life: style.particleLife * (0.4 + 0.6 * scatter(0.6457513111)),
      size: style.particleSize * (0.55 + 0.45 * small * small),
      brightness: 0.3 + 0.7 * scatter(0.6055512755),
      hop: 0.16 + 0.14 * scatter(0.1231056256),
      hopOffset: scatter(0.472135955),
    })
  }
  return out
}

/** A particle's place and opacity. */






/** A particle's place and opacity at this point of the wave. Give `out` to
    have it filled in rather than a new spot made for every particle. */
function particleAt(p          , front       , source      , style           , out       = { x: 0, y: 0, a: 0 })       {
  const twinkle = 0.5 + 0.5 * Math.sin(front.time * p.twinkleRate + p.phase)
  const glint = p.brightness * (0.7 + 0.3 * twinkle)
  const spread = Math.min(Math.max(style.particleSpread, 0), 1)
  const midX = source.x + source.w / 2
  const midY = source.y + source.h / 2
  if (!front.launched) {
    const hops = front.time / p.hop + p.hopOffset
    const count = Math.floor(hops)
    const along = hops - count
    const hopping = smooth(0, 0.25, along) * (1 - smooth(0.55, 1, along))
    const ending = 1 - smooth(style.anticipation * 0.75, style.anticipation, front.time)
    const a = front.sparkle * hopping * ending * glint * style.gatherDots
    if (front.ring) {
      const angle = pHash(p.index, count, 1) * 2 * Math.PI
      const nearest = Math.min(source.w, source.h) / 2 + style.particleGap + style.particleFlight
      const away = nearest + Math.max(style.particleReach - nearest, 0) * pHash(p.index, count, 2)
      const d = away - style.particleFlight * along * along
      out.x = midX + Math.cos(angle) * d
      out.y = midY + Math.sin(angle) * d
      out.a = a
      return out
    }
    const half = (front.sideways ? source.h : source.w) / 2
    const face = (front.sideways ? source.w : source.h) / 2
    const x = (pHash(p.index, count, 1) * 2 - 1) * (half + 24)
    const nearest = style.particleGap + style.particleFlight
    const away = nearest + Math.max(style.particleReach - nearest, 0) * pHash(p.index, count, 2)
    const corner = Math.min(source.w, source.h) / 2
    // From `far` off the source's face to the face itself: `x` along its
    // long side, kept off the rounded ends where it lands.
    const far = face + away
    const landing = Math.min(Math.max(x, -half + corner), half - corner)
    const startX = front.sideways ? midX + far : midX + x
    const startY = front.sideways ? midY + x : midY - far
    const dx = (front.sideways ? midX + face : midX + landing) - startX
    const dy = (front.sideways ? midY + landing : midY - face) - startY
    const len = Math.max(Math.hypot(dx, dy), 1)
    const travelled = style.particleFlight * along * along
    out.x = startX + (dx / len) * travelled
    out.y = startY + (dy / len) * travelled
    out.a = a
    return out
  }
  const burning = 1 - smooth(p.life * 0.55, p.life, front.flying)
  const a = burning * glint
  const swaying = p.sway * Math.sin(p.swayRate * front.flying + p.phase) * Math.min(front.flying / 0.25, 1)
  if (front.ring) {
    const edge = Math.min(source.w, source.h) / 2
    const d = edge + ((front.radius - edge) * p.pace + p.drift * front.flying) * spread
    const dx = Math.cos(p.heading)
    const dy = Math.sin(p.heading)
    out.x = front.ox + dx * d - dy * swaying
    out.y = front.oy + dy * d + dx * swaying
    out.a = a
    return out
  }
  const start = Math.min(source.w, source.h) / 2
  const widening = 1 + FAN * front.moved * p.pace * spread
  const xx = ((p.column * (front.sideways ? source.h : source.w)) / 2) * widening + swaying
  const h = (start + (front.radius - start) * p.pace * spread) * (1 - BOW * p.column * p.column) + p.drift * front.flying * spread
  const cs = Math.cos(front.tilt)
  const sn = Math.sin(front.tilt)
  out.x = front.ox + cs * xx + sn * h
  out.y = front.oy + sn * xx - cs * h
  out.a = a
  return out
}

/* ── Colour ───────────────────────────────────────────────────── */

function oklab(c     )                           {
  const lin = (v        ) => {
    const x = v / 255
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
  }
  const [r, g, b] = [lin(c[0]), lin(c[1]), lin(c[2])]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

return {COVER_ZONE,defaultStyle,duration,lightStyle,makeParticles,newFront,particleAt,rimLumps,waveFront,LUMPS,oklab};
})();
const {WaveRenderer}=(()=>{
// glass-wave-renderer — the WebGL2 renderer of the wave that Sweep turns a page behind: the lens, the progressive blur, the colour on the front and on the edges, the particles.
//
// Not ours: taken whole from Distortion Waves 0.1.0 by Jakub Antalik (libraries.dev/waves),
// github.com/Jakubantalik/Libraries.dev, packages/distortion-waves/src/renderer.ts, as of 10 December 2026 (2ac798e: the look for a light surface). Changed: the formatting, one option of ours, `release` (uRelease in the shader, marked there), and three squares that go through abs() first (pow() of a negative base is undefined in GLSL; the value is the same).
// It is driven by glass-sweep.ts (a page that turns behind the wave).
// COPY THIS FILE VERBATIM, this notice included.
//
// MIT License. Copyright (c) 2026 Jakub Antalik.
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
// associated documentation files (the "Software"), to deal in the Software without restriction,
// including without limitation the rights to use, copy, modify, merge, publish, distribute,
// sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions: The above copyright notice and this
// permission notice shall be included in all copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
// NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
// NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
// DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

/* Distortion waves — the WebGL2 renderer. The SwiftUI library's three shaders
   (waveLens, waveBlurMask, waveBand in DistortionWaveShaders.metal) become one
   pass here: each pixel works out the field once, samples the screen through
   the lens with its progressive blur, and lays the colour on top. The dots are
   a second, tiny pass.

   The screen's blurred copies are made only when it changes — downsampled and
   blurred on the GPU, into textures kept from frame to frame — so most frames
   are a single draw over the canvas.

   Two ways to use it:

   - Opaque (the default): the canvas is the whole picture, as the phone
     preview on libraries.dev draws it.
   - Over a page (`alpha: true`): the canvas lies over live DOM and only
     covers the pixels the wave is changing — where the lens moves or blurs
     them, and where the revealed screen shows. Everywhere else it stays
     clear, so the page underneath is the real thing, sharp and interactive,
     and the colour is laid straight over it. */


const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

/* Separable gaussian, one axis per pass; the input is already downsampled. */
const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
out vec4 outColor;
void main() {
  float r = ceil(uSigma * 3.0);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (float i = -48.0; i <= 48.0; i += 1.0) {
    if (abs(i) > r) continue;
    float w = exp(-0.5 * i * i / (uSigma * uSigma));
    acc += texture(uTex, vUv + uStep * i) * w;
    wsum += w;
  }
  outColor = acc / wsum;
}`

/* Plain copy, for the downsample (bilinear from a mipmapped source). */
const COPY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`

const MAIN_FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uC2;
uniform sampler2D uR0;
uniform sampler2D uR1;
uniform sampler2D uR2;
uniform int uContent;
uniform int uRevealed;
uniform int uLens;
uniform int uLive;
uniform int uSame;
uniform int uRound;
uniform float uFloor;
uniform float uRelease;
uniform float uAmplitude;
uniform float uLensWidth;
uniform float uAberration;
uniform float uBlur;
uniform float uBlurAhead;
uniform float uBlurBehind;
uniform float uNear;
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead;
uniform vec3 uBehind;
uniform float uLead;
uniform float uTail;
uniform float uStrength;
uniform float uRimWidth;
uniform float uRimSoftness;
uniform float uCorner;
uniform float uUneven;
uniform float uPulse;
uniform float uHairW;
uniform float uHairO;
uniform float uHairWhite;
uniform float uLight;
uniform vec3 uLumps[${LUMPS}];
out vec4 outColor;

const float coverZone = ${COVER_ZONE.toFixed(1)};
const float PI = 3.14159265;

struct Field { float d; vec2 n; vec2 q; vec2 raw; float g; };

float heldAt(vec2 p) {
  if (uF[16] <= 0.0) return 1.0;
  return smoothstep(uF[16] * 0.9, uF[16] * 1.8, length(p - vec2(uF[0], uF[1])));
}

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  vec2 n = grad / g;
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.n = vec2(cs * n.x - sn * n.y, sn * n.x + cs * n.y);
  o.q = q;
  o.raw = raw;
  o.g = g;
  return o;
}

/* The progressive blur, as the stacked blurred copies: near over sharp, far
   over that, each taking over where the last ends.

   Every read names its level. These calls sit inside branches that differ
   from one pixel to the next, where the derivatives a plain texture() picks
   its mip level from are undefined: along each branch's boundary it would
   read a far smaller level, and draw the boundary as a thin dotted line. */
vec3 side(sampler2D a, sampler2D b, sampler2D c, vec2 s, float tn, float tf) {
  vec2 uv = clamp(s, vec2(0.5), uSize - 0.5) / uSize;
  vec3 col = textureLod(a, uv, 0.0).rgb;
  if (tn > 0.0) col = mix(col, textureLod(b, uv, 0.0).rgb, tn);
  if (tf > 0.0) col = mix(col, textureLod(c, uv, 0.0).rgb, tf);
  return col;
}

const vec3 spectrum[5] = vec3[5](
  vec3(0.571, 0.0, 0.0), vec3(0.343, 0.206, 0.0), vec3(0.086, 0.588, 0.086), vec3(0.0, 0.206, 0.343), vec3(0.0, 0.0, 0.571)
);

vec3 lensed(int which, vec2 s, vec2 split, float tn, float tf) {
  if (dot(split, split) < 0.0625) {
    return which == 0 ? side(uC0, uC1, uC2, s, tn, tf) : side(uR0, uR1, uR2, s, tn, tf);
  }
  vec3 o = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float along = float(i) / 4.0 * 2.0 - 1.0;
    vec3 c = which == 0 ? side(uC0, uC1, uC2, s + split * along, tn, tf) : side(uR0, uR1, uR2, s + split * along, tn, tf);
    o += c * spectrum[i];
  }
  return o;
}

float continuousRectSDF(vec2 p, vec2 halfSize, float radius) {
  float a = min(radius * 1.528665, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - a);
  if (q.x <= 0.0 || q.y <= 0.0) return max(abs(p.x) - halfSize.x, abs(p.y) - halfSize.y);
  const float n = 3.26;
  vec2 u = q / a;
  float norm = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  vec2 gg = pow(u / max(norm, 1e-4), vec2(n - 1.0));
  return (norm - 1.0) * a / max(length(gg), 1e-3);
}

/* The area's edge: the continuous corners of an iOS screen, or the circular
   ones CSS draws. */
float edgeSDF(vec2 p, vec2 halfSize, float radius) {
  if (uRound == 0) return continuousRectSDF(p, halfSize, radius);
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0);
  float ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r;
  float P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < ${LUMPS}; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);

  if (uLive == 0) {
    outColor = vec4(uRevealed == 1 ? textureLod(uR0, p / uSize, 0.0).rgb : textureLod(uC0, p / uSize, 0.0).rgb, 1.0);
    return;
  }

  Field w = fieldAt(p);
  float energy = uF[6], gravity = uF[10];
  float held = heldAt(p);

  // ─── The two screens, through the swell (waveLens) ───
  vec2 s = p;
  vec2 split = vec2(0.0);
  if (uLens == 1) {
    float u = w.d / (uLensWidth * (w.d > 0.0 ? 0.85 : 1.5));
    float lift = exp(-u * u);
    float r = max(length(w.raw), 1.0);
    vec2 swollen = w.n * energy * uAmplitude * lift * held;
    vec2 inward = w.raw / r;
    s = p - swollen + inward * gravity * exp(-r / 900.0) * held;
    split = (swollen - inward * gravity * exp(-r / 240.0) * held) * uAberration;
  }
  // The progressive blur, read where the pixel is (waveBlurMask).
  float bu = w.d / (w.d > 0.0 ? uBlurAhead : uBlurBehind);
  float radius = energy * uBlur * exp(-bu * bu) * held;
  float tn = clamp(radius / max(uNear, 1e-3), 0.0, 1.0);
  tn = tn * tn * (3.0 - 2.0 * tn);
  float tf = clamp((radius - uNear) / max(uBlur - uNear, 1e-3), 0.0, 1.0);
  tf = tf * tf * (3.0 - 2.0 * tf);

  float cover = 1.0;
  if (uContent == 1 && uF[17] > 0.5) cover = smoothstep(-coverZone, coverZone, w.d);
  if (uContent == 0) cover = 0.0;

  // How much of this pixel the canvas owns. All of it when opaque; over a
  // page, only what the wave changes: where the lens moves, splits or blurs
  // the screen, and where the revealed screen has taken over from the
  // content the page is still showing. Each reaches 1 well before its
  // effect can be seen, so the hand-over to the page has no seam.
  float own = uFloor;
  if (own < 1.0) {
    float moved = max(smoothstep(0.03, 0.4, length(s - p)), smoothstep(0.03, 0.4, length(split)));
    own = max(own, max(moved, smoothstep(0.0, 0.6, radius)));
    // (Ours, for a whole page: behind the front the page itself is the revealed screen already, so
    // the canvas lets go of it uRelease points behind the front. 0: it keeps all of it, as the package does.)
    float kept = uRelease > 0.0 ? smoothstep(-uRelease - 40.0, -uRelease, w.d) : 1.0;
    if (uSame == 0 && uContent == 1) own = max(own, (1.0 - smoothstep(0.9, 1.0, cover)) * kept);
  }

  vec3 col = vec3(0.0);
  if (own > 0.0) {
    if (uSame == 1) {
      col = lensed(0, s, split, tn, tf);
    } else {
      bool showRevealed = uRevealed == 1 && w.d <= coverZone + 6.0 && cover < 1.0;
      if (showRevealed) col = lensed(1, s, split, tn, tf);
      if (cover > 0.0) col = mix(col, lensed(0, s, split, tn, tf), cover);
    }
  }

  // ─── The colour (waveBand) ───
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-edgeSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  if (glow <= 0.0 && !nearEdge) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  bool ring = uF[15] > 0.5;
  float turn = atan(w.q.y, w.q.x);
  float along = w.q.x * 0.0068;
  float lobes = ring
    ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
    : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
  float bandA = 0.0;
  if (glow > 0.0 && d < uLead) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0)) * held;
  }
  float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
  float rimA = 0.0;
  float hairA = 0.0;
  float shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO
        * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness))
        * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }
  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  lab = mix(lab, uAhead, 0.5 * exp(-pow(abs((d - 30.0) / 50.0), 2.0)));
  lab = mix(lab, uBehind, 0.5 * exp(-pow(abs((d + 84.0) / 72.0), 2.0)));
  lab.yz *= 1.22;
  // the near-white core just behind the front: a glow on a dark screen, a milky ring on a light one
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * (1.0 - uLight) * exp(-pow(abs((d + 8.0) / 26.0), 2.0)));
  vec3 rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
  rimLab.yz *= 1.1;
  lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    // the edge line leans to white on a dark surface, to near-black on a light one
    vec3 hair = mix(oklabToSRGB(rimLab), mix(vec3(1.0), vec3(0.05), uLight), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }
  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  // The colour over the screens, as the band view over the transition —
  // premultiplied, so it lies as well over the page where the canvas is clear.
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(col * own * (1.0 - over) + clamp(rgb + noise, 0.0, 1.0) * over, 1.0 - (1.0 - own) * (1.0 - over));
}`

const DOT_VERT = `#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`
/* aDot.z packs opacity (fraction) and size in pt (integer part / 10). */
const DOT_FRAG = `#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
uniform float uLight;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  // white particles on a dark surface, near-black on a light one
  outColor = vec4(mix(vec3(1.0), vec3(0.05), uLight) * a * cov, a * cov);
}`

function compile(gl                        , type        , src        ) {
  const sh = gl.createShader(type)
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`${type === gl.VERTEX_SHADER ? 'vertex' : 'fragment'} shader: ${gl.isContextLost() ? 'context lost' : gl.getShaderInfoLog(sh)}`)
  }
  return sh
}

function program(gl                        , vs        , fs        ) {
  const p = gl.createProgram()
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs))
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs))
  gl.bindAttribLocation(p, 0, 'aPos')
  gl.bindAttribLocation(p, 0, 'aDot')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link')
  const cache = new Map                                     ()
  const loc = (name        ) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name))
    return cache.get(name)
  }
  return { p, loc }
}








/** One screen: sharp, and its near and far blurred copies. */








/** The samplers of the two screens: sharp, near blur and far blur of each. */
const SCREEN_UNIFORMS = ['uC0', 'uC1', 'uC2', 'uR0', 'uR1', 'uR2']












/** Which of the two screens a picture is for. */

























/** Near copy's blur radius, pt, as the SwiftUI stage's. */
const NEAR = 7

/** A picture's size in its own pixels. */
function pixelSize(source                )                           {
  const s = source
  return {
    w: s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 1,
    h: s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 1,
  }
}

class WaveRenderer {
          gl
          quad
          dots
          main
          blur
          copy
          dot
          screens                                    = { content: null, revealed: null }
          blank                      = null
          sizePt = { w: 1, h: 1 }
          farBlur = -1
  /* Reused every frame, so a wave allocates nothing as it plays. */
          field = new Float32Array(19)
          dotsSize = 0
          pal = new Float32Array(27)
          palKey          = null
          ahead = new Float32Array(3)
          behind = new Float32Array(3)
          alpha
           ok

  constructor(
    canvas                   ,
    options                  = {},
  ) {
    this.canvas = canvas
    this.alpha = !!options.alpha
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      premultipliedAlpha: true,
      alpha: this.alpha,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    })
    this.ok = !!gl
    this.gl = gl
    if (!gl) {
      this.quad = this.dots = null
      this.main = this.blur = this.copy = this.dot = null
      return
    }
    this.main = program(gl, VERT, MAIN_FRAG)
    this.blur = program(gl, VERT, BLUR_FRAG)
    this.copy = program(gl, VERT, COPY_FRAG)
    this.dot = program(gl, DOT_VERT, DOT_FRAG)
    this.quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    this.dots = gl.createBuffer()
  }

  /** True once the browser has taken the context away; make a new renderer
      on the canvas when `webglcontextrestored` fires. */
  get lost()          {
    return !this.ok || this.gl.isContextLost()
  }

  /** The largest picture a screen can hold, per side, in pixels. */
  get maxTextureSize()         {
    return this.ok ? (this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE)          ) : 0
  }

  /** Whether a screen has been given for this slot. */
  has(which            )          {
    return !!this.screens[which]
  }

          texture(w        , h        , source                 , mip = false)               {
    const gl = this.gl
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (mip) gl.generateMipmap(gl.TEXTURE_2D)
    return tex
  }

          target(w        , h        )         {
    const gl = this.gl
    const tex = this.texture(w, h)
    const fb = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { tex, fb, w, h }
  }

          drop(t               ) {
    if (!t) return
    this.gl.deleteTexture(t.tex)
    this.gl.deleteFramebuffer(t.fb)
  }

          quadDraw(prog                            ) {
    const gl = this.gl
    gl.useProgram(prog.p)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** A blurred copy of `sharp` into `into` (made, or remade at a new size):
      downsampled so the kernel stays short, then blurred along x and y.
      `sigmaPt` is the blur radius in points. */
          blurred(sharp              , w        , h        , sigmaPt        , into               )         {
    const gl = this.gl
    const pxPerPt = w / this.sizePt.w
    const sigmaPx = sigmaPt * pxPerPt
    const f = Math.max(1, Math.round(sigmaPx / 5))
    const dw = Math.max(1, Math.round(w / f))
    const dh = Math.max(1, Math.round(h / f))
    let small = into
    if (!small || small.w !== dw || small.h !== dh) {
      this.drop(small)
      small = this.target(dw, dh)
    }
    const tmp = this.scratch(dw, dh)
    gl.viewport(0, 0, dw, dh)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sharp)
    gl.useProgram(this.copy.p)
    gl.uniform1i(this.copy.loc('uTex'), 0)
    gl.uniform1f(this.copy.loc('uLod'), Math.log2(f))
    this.quadDraw(this.copy)
    const sigma = sigmaPx / f
    gl.useProgram(this.blur.p)
    gl.uniform1i(this.blur.loc('uTex'), 0)
    gl.uniform1f(this.blur.loc('uSigma'), Math.max(sigma, 0.01))
    gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb)
    gl.bindTexture(gl.TEXTURE_2D, small.tex)
    gl.uniform2f(this.blur.loc('uStep'), 1 / dw, 0)
    this.quadDraw(this.blur)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb)
    gl.bindTexture(gl.TEXTURE_2D, tmp.tex)
    gl.uniform2f(this.blur.loc('uStep'), 0, 1 / dh)
    this.quadDraw(this.blur)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return small
  }

  /** A scratch target per size, kept for the next blur. */
          scratches = new Map                ()
          scratch(w        , h        ) {
    const key = `${w}x${h}`
    let t = this.scratches.get(key)
    if (!t) {
      t = this.target(w, h)
      this.scratches.set(key, t)
    }
    return t
  }

  /** A screen — any picture WebGL can read, drawn at the backing resolution —
      with its blurred copies. `widthPt` × `heightPt` is the wave's area.

      With only the content given, both sides of the wave show it, as both
      sides of the app's wave show the same morphing view; give the revealed
      screen too and the wave carries one into the other. Called again while
      a screen changes: the textures are refilled in place. */
  setScreen(source                , widthPt        , heightPt        , blurPt        , which             = 'content') {
    if (!this.ok) return
    const gl = this.gl
    const { w, h } = pixelSize(source)
    this.sizePt.w = widthPt
    this.sizePt.h = heightPt
    let s = this.screens[which]
    if (s && (s.w !== w || s.h !== h)) {
      this.dropScreen(s)
      s = null
    }
    if (!s) {
      s = { sharp: this.texture(w, h, source, true), near: null, far: null, w, h }
    } else {
      gl.bindTexture(gl.TEXTURE_2D, s.sharp)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    s.near = this.blurred(s.sharp, s.w, s.h, NEAR, s.near)
    s.far = this.blurred(s.sharp, s.w, s.h, Math.max(blurPt, NEAR), s.far)
    this.screens[which] = s
    this.farBlur = blurPt
  }

  /** The wave's area in points, where no screen has said it: a renderer
      over a page can draw the colour alone. */
  setSize(widthPt        , heightPt        ) {
    this.sizePt.w = Math.max(widthPt, 1)
    this.sizePt.h = Math.max(heightPt, 1)
  }

  /** Lets a screen go: the revealed one, to go back to one screen on both
      sides, or the content, to draw the colour alone. */
  clearScreen(which            ) {
    if (!this.ok) return
    this.dropScreen(this.screens[which])
    this.screens[which] = null
  }

          dropScreen(s               ) {
    if (!s) return
    this.gl.deleteTexture(s.sharp)
    this.drop(s.near)
    this.drop(s.far)
  }

  /** Writes `source` over part of a screen, its top left corner at pixel
      (x, y): a part of the element that changes while the wave is out, such
      as a canvas animating under it. Call `reblur` once the frame's patches
      are in, so the blurred copies carry them too. */
  patchScreen(which            , source                , x        , y        ) {
    if (!this.ok) return
    const s = this.screens[which]
    if (!s) return
    const { w, h } = pixelSize(source)
    if (x < 0 || y < 0 || x + w > s.w || y + h > s.h) return
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, s.sharp)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  /** Remakes a screen's blurred copies from its sharp one, after patches. */
  reblur(which            ) {
    if (!this.ok) return
    const s = this.screens[which]
    if (!s) return
    s.near = this.blurred(s.sharp, s.w, s.h, NEAR, s.near)
    s.far = this.blurred(s.sharp, s.w, s.h, Math.max(this.farBlur, NEAR), s.far)
  }

  /** Remake the far copies when the style's blur radius moves. */
  setBlur(blurPt        ) {
    if (!this.ok || blurPt === this.farBlur) return
    this.farBlur = blurPt
    for (const s of [this.screens.content, this.screens.revealed]) {
      if (s) s.far = this.blurred(s.sharp, s.w, s.h, Math.max(blurPt, NEAR), s.far)
    }
  }

  /** Empties the canvas: over a page, the page alone shows. */
  clear() {
    if (!this.ok) return
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  /** A single clear texel, bound where a screen is missing. */
          blankTexture()               {
    if (!this.blank) {
      const gl = this.gl
      this.blank = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, this.blank)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    }
    return this.blank
  }

  /** One frame. `front` null draws the content at rest — or, over a page,
      nothing: the page is the picture.

      Without a content screen an opaque renderer has nothing to draw; one
      over a page draws the colour, the rim and the dots alone. */
  render(front              , style           , lumps              , dots                  , options               = {}) {
    if (!this.ok) return
    const content = this.screens.content
    if (!content && !this.alpha) return
    if (!front && this.alpha) {
      this.clear()
      return
    }
    const revealed = options.same ? content : (this.screens.revealed ?? content)
    const gl = this.gl
    const pw = this.canvas.width
    const ph = this.canvas.height
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, pw, ph)
    gl.disable(gl.BLEND)
    const m = this.main
    gl.useProgram(m.p)
    const blank = content ? null : this.blankTexture()
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? content : revealed
      const t = !s ? blank  : i % 3 === 0 ? s.sharp : i % 3 === 1 ? s.near .tex : s.far .tex
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.uniform1i(m.loc(SCREEN_UNIFORMS[i]), i)
    }
    gl.uniform2f(m.loc('uSize'), this.sizePt.w, this.sizePt.h)
    gl.uniform2f(m.loc('uPx'), pw, ph)
    const live = !!front
    gl.uniform1i(m.loc('uLive'), live ? 1 : 0)
    if (!front) {
      gl.uniform1i(m.loc('uRevealed'), 0)
      this.quadDraw(m)
      return
    }
    const gain = content ? Math.min(Math.max(options.gain ?? 1, 0), 1) : 0
    const energy = front.energy * gain
    const gravity = front.gravity * gain
    const f = this.field
    f[0] = front.ox
    f[1] = front.oy
    f[2] = front.spine
    f[3] = front.radius
    f[4] = front.squash
    f[5] = front.time
    f[6] = energy
    f[7] = front.swell
    f[8] = front.width
    f[9] = front.height
    f[10] = gravity
    f[11] = front.glow
    f[12] = front.clearRadius
    f[13] = front.rim
    f[14] = front.tilt
    f[15] = front.ring ? 1 : 0
    f[16] = front.hold
    f[17] = front.launched ? 1 : 0
    f[18] = front.hairClearRadius
    gl.uniform1fv(m.loc('uF'), f)
    const acting = energy > 0
    gl.uniform1i(m.loc('uContent'), front.hasCleared ? 0 : 1)
    gl.uniform1i(m.loc('uRevealed'), front.launched ? 1 : 0)
    gl.uniform1i(m.loc('uLens'), acting || gravity > 0 ? 1 : 0)
    gl.uniform1i(m.loc('uSame'), options.same || revealed === content ? 1 : 0)
    gl.uniform1i(m.loc('uRound'), options.round ? 1 : 0)
    gl.uniform1f(m.loc('uFloor'), Math.min(Math.max(options.floor ?? (this.alpha ? 0 : 1), 0), 1))
    gl.uniform1f(m.loc('uRelease'), Math.max(options.release ?? 0, 0))
    gl.uniform1f(m.loc('uAmplitude'), style.amplitude)
    gl.uniform1f(m.loc('uLensWidth'), style.lensWidth)
    gl.uniform1f(m.loc('uAberration'), style.aberration)
    gl.uniform1f(m.loc('uBlur'), acting ? Math.max(style.blur, NEAR) : 0)
    gl.uniform1f(m.loc('uBlurAhead'), style.blurAhead)
    gl.uniform1f(m.loc('uBlurBehind'), style.blurBehind)
    gl.uniform1f(m.loc('uNear'), NEAR)
    const colors = Math.min(style.palette.colors.length, 9)
    if (this.palKey !== style.palette) {
      this.palKey = style.palette
      for (let i = 0; i < colors; i++) this.pal.set(oklab(style.palette.colors[i]), i * 3)
      this.ahead.set(oklab(style.palette.ahead))
      this.behind.set(oklab(style.palette.behind))
    }
    gl.uniform3fv(m.loc('uPal'), this.pal)
    gl.uniform1i(m.loc('uPalCount'), Math.max(colors, 1))
    gl.uniform3fv(m.loc('uAhead'), this.ahead)
    gl.uniform3fv(m.loc('uBehind'), this.behind)
    gl.uniform1f(m.loc('uLead'), style.lead)
    gl.uniform1f(m.loc('uTail'), style.tail)
    gl.uniform1f(m.loc('uStrength'), style.strength)
    gl.uniform1f(m.loc('uRimWidth'), style.rimWidth)
    gl.uniform1f(m.loc('uRimSoftness'), style.rimSoftness)
    gl.uniform1f(m.loc('uCorner'), style.cornerRadius)
    gl.uniform1f(m.loc('uUneven'), style.rimUnevenness)
    gl.uniform1f(m.loc('uPulse'), style.rimPulse)
    gl.uniform1f(m.loc('uHairW'), style.hairlineWidth)
    gl.uniform1f(m.loc('uHairO'), style.hairlineOpacity)
    gl.uniform1f(m.loc('uHairWhite'), style.hairlineWhite)
    gl.uniform1f(m.loc('uLight'), options.light ? 1 : 0)
    gl.uniform3fv(m.loc('uLumps'), lumps)
    this.quadDraw(m)

    if (dots && dots.count > 0) {
      const d = this.dot
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(d.p)
      gl.uniform2f(d.loc('uSize'), this.sizePt.w, this.sizePt.h)
      const scale = pw / this.sizePt.w
      gl.uniform1f(d.loc('uScale'), scale)
      gl.uniform1f(d.loc('uLight'), options.light ? 1 : 0)
      // Big enough for the largest dot, with a pixel to spare for its edge.
      gl.uniform1f(d.loc('uPoint'), Math.ceil((style.particleSize + 1) * scale) + 2)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dots)
      // Sized once for every dot, then refilled in place.
      if (this.dotsSize < dots.data.length) {
        gl.bufferData(gl.ARRAY_BUFFER, dots.data.byteLength, gl.DYNAMIC_DRAW)
        this.dotsSize = dots.data.length
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots.data, 0, dots.count * 3)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
      gl.drawArrays(gl.POINTS, 0, dots.count)
      gl.disable(gl.BLEND)
    }
  }

  /** Draws a frame nobody sees. A driver puts off the last of the work on a
      program until it first draws with it, and that would otherwise land in
      the first frame of the first wave. Call it with the screens in, at
      rest: the canvas is left clear. */
  prime(front       , style           , lumps              , dots                  , options               = {}) {
    if (!this.ok) return
    const gl = this.gl
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(0, 0, 1, 1)
    this.render(front, style, lumps, dots, options)
    gl.disable(gl.SCISSOR_TEST)
    this.clear()
  }

  /* Frees the textures and programs, but keeps the context: React's strict
     mode mounts the same canvas again straight after, and a lost context
     would not come back. The canvas going away frees it. */
  dispose() {
    if (!this.ok) return
    const gl = this.gl
    this.dropScreen(this.screens.content)
    this.dropScreen(this.screens.revealed)
    this.screens = { content: null, revealed: null }
    if (this.blank) gl.deleteTexture(this.blank)
    this.blank = null
    for (const t of this.scratches.values()) this.drop(t)
    this.scratches.clear()
    for (const p of [this.main, this.blur, this.copy, this.dot]) gl.deleteProgram(p.p)
    gl.deleteBuffer(this.quad)
    gl.deleteBuffer(this.dots)
  }
}

return {WaveRenderer};
})();
const {sweepPage,sweepFrom,warmSweep}=(()=>{
// glass-sweep — a page turns behind a wave of colour.
//
// For the one moment a page is asked for something and becomes another (a slide that opens the
// next step, a button that signs in): when the work is done a wave of colour gathers where it
// will leave from, drawing the page a little towards it, and crosses the screen, bending and
// blurring the page as it passes, and the new page is there behind it. It is a moment, not a
// habit: one place in an app, not every link.
//
// What crosses the screen is Jakub Antalik's Distortion Waves, written up above `waveOf` below,
// and its way in is his too (see AT_ONCE). Where there is no WebGL2 a band plays in its place:
// glimm's band, which came first and is described from here on, with a way in of its own: the
// page leans in while the work runs and is struck further in when it is done. The wave keeps
// that lean and that blow only for a page a slide has already pulled in (`pullPage`). Neither is
// a choice a caller makes; `from`, `colors` and everything a caller passes are the same.
//
//   sweepPage({ ...sweepFrom(button), work, change })   // false: nothing plays, turn the page yourself
//   sweepPage({ ...sweepFrom(button), work, change, from: 'left', colors: ['#18c8ff', '#2f6bff', '#5b3dff', '#19e0c4'] })
//   const stop = pullPage(slider)                       // a slide: the page leans in as it is pulled
//   sweepPage({ ...sweepFrom(button), work, change, tune: { gather: 620, soft: 1.2 } })   // a turn with numbers of its own
//
// `work` is what the page waits on (a route that loads, a request) and `change` what turns it (a
// navigation, a state update flushed at once). `from` is where the band comes from and `colors`
// four colours of your own, from the back of the band's wake to its front (deep, vivid, light,
// pale); both default to `SWEEP`'s. `tune` is any of `SWEEP`'s numbers, for
// that call alone.
//
// Ported from glimm (glimm.dev, MIT, Noman Ijaz): the "Upgrade to Pro" demo on its front page, the
// one captioned "Click button". Taken from it, with its numbers:
//   · the band (FS in its core/shader.ts): a Gaussian crest, exp(−d² × 28), whose ends trail its
//     middle by 0.12 of the screen, coloured by a cosine palette read across a made-up slope of the
//     crest, with a short wake and a faint halo; the demo's palette (cyan, blue, indigo, purple);
//   · the reveal (playMaskedSweep): the View Transitions API holds a picture of the old page in
//     front of the new one, the browser's own cross-fade is turned off, and the old picture is cut
//     to what is still ahead of the band, on a polygon that follows the band's front. The band is
//     a layer of the transition of its own, so it keeps being drawn. A press, a scroll or a key
//     ends the transition at once, and the press goes on to what was under it;
//   · the timing (GlimmScope): while the work runs the page leans in to 0.32 of the way over
//     620 ms and the band peeks in at the top; when the work is done the lean snaps in fully
//     (440 ms for the whole way); then the page is let go over 220 ms as the band runs, 2700 ms
//     to the end of its travel, along 1 − (1 − k)^2.4, fading as (1 − k)^1.2.
// What is different, and why:
//   · the lean. glimm bends the page itself, drawn into a canvas by the browser (HTML-in-Canvas,
//     Chrome 157 and later). This leans a picture of it, `leanPage` of the kit, which every
//     browser with WebGL2 can do. The slide is left out of it and stays live: it is glass, and
//     glass is in no picture of the page;
//   · glimm's ripple under the band (the page pushed on as the crest passes) is not here: the two
//     pages are the transition's own pictures, and a picture the browser holds cannot be bent.
//     What the lean's own picture can do is done instead, so that the page does not stand still
//     between the slide and the band: it goes on leaning in while it waits (`hold`), is struck
//     further in when the work is done (`strike`, in a share of `snap`), and as the band comes a
//     crest leaves the slide through the old page (`ripple`): the kit's own ripple, the one a
//     toast lands with, on this file's clock;
//   · the band crosses a whole screen, so the shader has lost its span and its feather. Where it
//     comes from is `SWEEP.from`: a side of the screen, or the place that was pressed, which it
//     leaves as a ring, from under what was pressed: the band is drawn around that one and it
//     stays in front, a layer of the transition of its own, until the ring has left it behind. Its colours can be four of your own (`SWEEP.colors`) in place of the
//     palette, and it can leave its colour on the edges of the screen where it has passed
//     (`SWEEP.edge`). The ring and the edges are after the "Center" wave of libraries.dev/waves
//     (Jakub Antalik), from recording it frame by frame and measuring the frames: a thin pale
//     line at the front, the brightest colour right behind it, a wake that deepens and thins out
//     towards where it came from, a faint dark haze ahead, specks of light in the wake, and on
//     the edges a colour that arrives pale, turns vivid, deepens and goes (`SWEEP.wake`, `line`,
//     `dots`). None of its code is here, and its lens, which bends and blurs the page along the
//     ring, is not either, for the reason above. All of it is tried out in /sweep-lab;
//   · the transition ends as soon as the band's front has left the screen (glimm holds it until
//     the band has faded), so the new page takes presses a second sooner. The lean ends with it,
//     however far in the page still is: it is a picture of the old page, and nothing of that page
//     is on the screen by then;
//   · the numbers (`SWEEP`) have been tuned by hand in /sweep-lab since: a page that leans in all
//     the way and is let go slowly, and a wider, brighter band whose ends trail further.
//   · glimm's "Toggle the theme" demo is the same scope with `anticipate`: no work to wait on, the
//     page leans in all the way, softening as it goes, and the band comes up to full strength
//     with it. Here that is a `hold` no less than `strike` (nothing is left for a blow). Two
//     more things of glimm's page shader are numbers here, off by default, for a turn like that
//     one: its dissolve (old and new meet over 1.2 half-widths of the band either side of the
//     crest, not on a line: `SWEEP.soft`), which here is a mask on the transition's old picture,
//     a small picture of the band's own curve moved with the band, since a clip cannot be soft;
//     and its dim (the page away from the point darkens by 0.09 while it gathers:
//     `SWEEP.dusk`), which the band's canvas draws;
//   · where glimm lets go of the band's width past the end of its curve at once (`step`), this
//     does it over a quarter of the screen: a band centred on something near a side of a tall
//     screen changed its width along a line;
//   · glimm leans the page in towards what was pressed, whichever way its band comes. `sweepFrom`
//     gives the place the band comes from instead (on a side, the place of that side in line with
//     the control; for a ring, the control), so that the bend and the light are one thing. A
//     caller that wants glimm's own gives `at` itself, as this site's theme switch does;
//   · the lean begins with the slide (`pullPage`), which is ours: glimm's demo is a button, and
//     its page leans in only once it has been pressed. Here the page is drawn in as the thumb is
//     pulled, `SWEEP.drag` of the way by the end of the track, and goes back with the thumb when
//     it is let go early; the sweep takes the lean from where the slide left it. The slide is
//     read from outside, by its `aria-valuenow`: the kit is not touched.
// It runs on the engine's frame, and brings its own CSS (the view transition's pictures are
// placed by hand; see SWEEP_CSS). Nothing plays under reduced motion, without WebGL, or in a
// browser without view transitions: the caller turns the page as it did before.
// COPY THIS FILE VERBATIM. MIT — https://github.com/bilalgursen/liquid-glass


/**
 * The turn. Times in ms: `gather` is how long the page takes to lean in while the work runs (and
 * the least the work is given), `snap` how long the rest of the way takes once it is done (the
 * whole way: less from where the lean already is), `release` how long the page takes to let go
 * (the old page, that is: what is left of the lean goes with it once the band has crossed),
 * `run` how long the band travels, `ramp` how long it takes to come up to strength. `hold` is how
 * far in the page leans while it waits and `strike` how far in the blow takes it once the work is
 * done (1 is as far as a slide pulls the page at most; up to 2 is further in), `sink` how far what
 * was pressed goes in with the page once its sweep has begun (0: it is left as it is, the page
 * leaning in around it; 1: it shrinks towards the point as the page beside it does; a slide's pull
 * before the sweep is never touched), `beat` how long the blow waits once the work is done (ms; 0:
 * it lands at once): what was pressed shows its success in that time, its swell and its light, and
 * the blow lands as the light fades (the page takes that much longer to lean in, so it never stands
 * still), and `peek` how far
 * along its travel the band waits. The blow lands as the band leaves: a crest runs out of the
 * slide through the old page, `ripple` strong (0: none; 1: a toast's own) and `rippleRun` ms to
 * the end of the lean's field. The band: `tight` is how narrow it is (higher is narrower), `curve` how far its ends
 * trail its middle (a share of the screen's height), `alpha` its strength at the crest,
 * `brightness` its colour on a light page and `dim` on a dark one, `swell` the highlights on the
 * crest. `palette` is a + b × cos(2π(c × t + d)), a triplet each. `from` is where the band comes
 * from: a side of the screen, or `center`, a ring that opens from the place that was pressed.
 * `colors` is four colours of your own (hex) in place of the palette; `null` keeps the palette. A
 * band given colours is a front with a wake (`wake`), and reads them from the back of the wake to
 * its front: deep, vivid, light, pale. `edge` is how far in from the edges of the screen the band leaves its colour
 * where it has passed (CSS px; 0: it leaves none). `tones` is how far the colours run across the
 * band's own width and along it (round a ring), so that it shows several of them at once
 * (0: the band is the colour of where it is on the screen, as glimm's is). `soft` is how wide the
 * old page runs into the new one under a band from a side, in half-widths of the band either side
 * of its crest (0: the old page is cut along the crest; glimm's own dissolve is 1.2), and `dusk`
 * how much the rest of the page darkens while it leans in, least at the point (0 to 1; glimm's is
 * 0.09). `wake` turns a band with `colors`
 * into a front with a wake, and is how long the wake is (CSS px; 0: that band is a crest too, as
 * above, its four colours run into one another); the palette's band is a crest whatever it is.
 * `line` is how thick the pale line at the front is (CSS px) and `dots` how many specks of
 * light the wake carries (0 to 1). With a wake, `tones` is how uneven its length is, and `linger`
 * how long the colour stays on an edge: until the front is that many screens past it.
 * While the slide is pulled (`pullPage`): `drag` is how far in the page has leaned by the end of
 * the track (0 to 1; 0: it waits for the slide to end), `dragCurve` how the lean follows the thumb
 * (1: with it, higher: late, lower: early) and `dragHaze` how soft the ring around the point is
 * by then (0 to 1). `warm` is how long after `pullPage` is called what the lean and the sweep make
 * the first time is made ahead (ms; 0: as they are first needed, in the middle of the first pull).
 * `look` is what crosses the screen once the page has been struck: `wave`. (`band` is the band
 * that plays where there is no WebGL2, which all of the numbers above about a band belong to; it
 * is not offered as a look, and is kept only for a turn that is drawn as glimm's own, such as a
 * theme switch.) `wave` is the wave's own numbers, over the defaults of
 * its type (a ring for `center`, a front for a side; see glass-wave-model.ts), and `letGo` how long
 * the page takes to let go of its lean as the wave leaves (ms).
 */

const FROM              = ['top', 'bottom', 'left', 'right', 'center']
/** What crosses the screen once the page has been struck: the wave. `band` is the band that plays where there is no WebGL2, not a look to choose. */

/** Any of the wave's own numbers (`glass-wave-model.ts`), over the defaults of its type. Lengths are in points: they grow with the screen. */


const SWEEP = {
  look: 'wave'             ,
  wave: {}             ,
  letGo: 240,
  from: 'top'             ,
  colors: null                            ,
  edge: 0,
  tones: 1,
  soft: 0,
  dusk: 0,
  wake: 600,
  line: 30,
  dots: 0.5,
  linger: 0.5,
  drag: 0.2,
  dragCurve: 3,
  dragHaze: 1,
  warm: 3000,
  gather: 1500,
  hold: 1.35,
  strike: 1.8,
  sink: 0,
  beat: 0,
  snap: 700,
  ripple: 1,
  rippleRun: 900,
  release: 1200,
  run: 1700,
  ramp: 140,
  peek: 0.08,
  tight: 15,
  curve: 0.4,
  alpha: 1.1,
  brightness: 1.8,
  dim: 1.8,
  swell: 0.3,
  palette: {
    a: [0.3868, 0.4775, 0.9051],
    b: [0.3987, 0.2431, 0.0931],
    c: [0.5, 0.5, 0.5],
    d: [0.4333, 0.0268, 0.7671],
  },
}

/**
 * The view transition's pictures, placed by hand: the browser's cross-fade is off, the old page
 * stays in front of the new one (the sweep cuts it to what is ahead of the band), and the lean
 * and the band are layers of their own that keep being drawn. What a ring comes out from under
 * (`data-sweep-kept`, for as long as the turn lasts) is a layer over the band: as it is on the
 * new page when it is still there, and as a picture of what it was when it is not. The pictures
 * stay up until the sweep ends the transition, and take no press. All of it holds only while a sweep is on the
 * screen (`html[data-sweep]`). Added to the page once, on the first sweep. The page's own
 * view transition names are held off by `unname` (`data-sweep-unnamed`), not by a rule on every element.
 */
const SWEEP_CSS = `
html[data-sweep] { view-transition-name: root !important; }
html[data-sweep] [data-sweep-unnamed] { view-transition-name: none !important; }
html[data-sweep] [data-glass-gather] { view-transition-name: sweep-lean !important; }
html[data-sweep] [data-sweep-band] { view-transition-name: sweep-band !important; }
html[data-sweep] [data-sweep-kept] { view-transition-name: sweep-keep !important; }
@keyframes sweep-hold { from { opacity: 1; } to { opacity: 1; } }
html[data-sweep]::view-transition { pointer-events: none; }
html[data-sweep]::view-transition-group(*) { animation: sweep-hold 86400s linear both; }
html[data-sweep]::view-transition-image-pair(*) { isolation: auto; }
html[data-sweep]::view-transition-old(*),
html[data-sweep]::view-transition-new(*) { animation: none; mix-blend-mode: normal; opacity: 1; }
html[data-sweep]::view-transition-old(root) { z-index: 2; }
html[data-sweep]::view-transition-new(root) { z-index: 1; }
html[data-sweep]::view-transition-group(sweep-lean) { z-index: 2147483645; }
html[data-sweep]::view-transition-group(sweep-band) { z-index: 2147483646; }
html[data-sweep]::view-transition-group(sweep-keep) { z-index: 2147483647; }
html[data-sweep]::view-transition-old(sweep-lean),
html[data-sweep]::view-transition-old(sweep-band),
html[data-sweep]::view-transition-old(sweep-keep) { display: none; }
html[data-sweep]::view-transition-old(sweep-keep):only-child { display: block; }
`

/** How long the new page may take to be there inside the transition (ms): the browser paints nothing while it waits. */
const FREEZE = 200
/** What ends the transition at once: the page under it is wanted. */
const INPUT = ['pointerdown', 'wheel', 'keydown']

const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`

// (No backticks in here, not even in a comment: this is a template string.)
const FRAGMENT = `
precision mediump float;
uniform vec2  uRes;
uniform float uTime;
uniform float uProgress;    // 0..1 along the travel
uniform float uAlpha;
uniform float uTight;
uniform vec2  uTravel;      // where the crest starts and ends, in screens from the side it leaves
uniform float uFrom;        // 0 top, 1 bottom, 2 left, 3 right, 4 a ring from uOrigin
uniform vec2  uOrigin;      // where the ring opens, in pixels from the top left corner
uniform float uEdge;        // how far in from the edges its colour is left, in pixels (0: none)
uniform float uWake;        // how long the wake behind the front is, in pixels (0: a crest)
uniform float uLine;        // how thick the pale line at the front is, in pixels
uniform float uDots;        // how many specks of light the wake carries, 0..1
uniform float uDpr;
uniform float uLinger;      // how far past an edge the front is when its colour has gone, in screens
uniform vec4  uUnder;       // what a ring comes out from under: its centre and half size, in pixels (no size: nothing)
uniform float uUnderR;      // its corner radius, in pixels
uniform float uUnderA;      // 0..1, how much of it is still kept clear of the band
uniform float uDusk;        // 0..1, how much the page away from uOrigin darkens (while it leans in)
uniform float uTones;       // how far the colours run across the band and along it
uniform float uStops;       // 1: four colours of its own, 0: the palette
uniform vec3  uC0;
uniform vec3  uC1;
uniform vec3  uC2;
uniform vec3  uC3;
uniform float uHue;
uniform float uBrightness;
uniform float uSwell;
uniform float uCurve;       // how far the ends trail the middle, in screen heights
uniform float uCenter;      // where the curve centres, 0..1 across
uniform vec3  uPalA;
uniform vec3  uPalB;
uniform vec3  uPalC;
uniform vec3  uPalD;

#define PI 3.14159265359

vec3 pal(float t) {
  if (uStops < 0.5) return uPalA + uPalB * cos(2.0 * PI * (uPalC * t + uPalD));
  // Four colours in a ring, each run into the next.
  float f = fract(t) * 4.0;
  float k = smoothstep(0.0, 1.0, fract(f));
  if (f < 1.0) return mix(uC0, uC1, k);
  if (f < 2.0) return mix(uC1, uC2, k);
  if (f < 3.0) return mix(uC2, uC3, k);
  return mix(uC3, uC0, k);
}

// The page under the band darkens a little while it leans in, least at the point it leans towards.
vec4 dusked(vec4 c) {
  if (uDusk <= 0.0) return c;
  vec2 at = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float near = exp(-distance(at, uOrigin) / (0.45 * min(uRes.x, uRes.y)));
  return vec4(c.rgb, c.a + (1.0 - c.a) * uDusk * (1.0 - near));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 s = vec2(uv.x, 1.0 - uv.y);   // from the top left corner
  // What a ring comes out from under is left clear: the band is drawn around it, not over it.
  float clear = 1.0;
  if (uUnder.z > 0.0) {
    vec2 q = abs(s * uRes - uUnder.xy) - uUnder.zw + uUnderR;
    float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uUnderR;
    clear = mix(1.0, smoothstep(-0.5 * uDpr, 0.5 * uDpr, edge), uUnderA);
  }
  float pos = uTravel.x + uProgress * (uTravel.y - uTravel.x);
  float cross = s.x;
  float unit = uRes.y;   // what d is measured in, in pixels
  float d;
  if (uFrom > 3.5) {
    // A ring: how far out from where it opened, in screen heights.
    d = distance(s * uRes, uOrigin) / uRes.y - pos;
  } else {
    // A band: away from the side it leaves, down the screen from the top.
    bool sideways = uFrom > 1.5;
    float axis = sideways ? s.x : s.y;
    if (sideways) cross = s.y;
    if (mod(uFrom, 2.0) > 0.5) axis = 1.0 - axis;
    float shape = sideways ? uRes.x / uRes.y : uRes.y / uRes.x;
    if (sideways) unit = uRes.x;

    // The ends trail the middle on a parabola.
    float c = (cross - uCenter) / 0.5;
    float cc = clamp(c, -1.0, 1.0);
    d = axis - pos + uCurve * cc * cc;
    // Measured square to the band, not along its travel: its slanted ends would come out thinner.
    // Past the end of the curve (a band centred on something near a side of the screen runs
    // straight from there on) the measure is let go over a quarter of the screen, not at once:
    // the band would change its width along a line.
    float bend = 2.0 * uCurve * cc / 0.5 * (1.0 - smoothstep(1.0, 1.5, abs(c))) * shape;
    d /= sqrt(1.0 + bend * bend);
  }
  if (uWake > 0.5 && uStops > 0.5) {
    // A front with a wake. From the front back: a pale line, the light colour, the vivid one,
    // then the deep one thinning out; ahead of it, a faint dark haze.
    float far = d * unit;
    vec2 at = s * uRes;
    float turn = uFrom > 3.5 ? atan(at.y - uOrigin.y, at.x - uOrigin.x) / (2.0 * PI) : cross;
    float uneven = 1.0 + uTones * (sin(turn * 2.0 * PI * 3.0 + uTime * 0.6) * 0.18 + sin(turn * 2.0 * PI * 7.0 - uTime * 0.4) * 0.08);
    float b = max(-far, 0.0) / (uWake * uneven);
    float a = max(far, 0.0) / (uWake * 0.3);
    vec3 wakeCol = b < 0.07 ? mix(uC3, uC2, b / 0.07) : b < 0.22 ? mix(uC2, uC1, (b - 0.07) / 0.15) : mix(uC1, uC0, clamp((b - 0.22) / 0.4, 0.0, 1.0));
    float wakeA = step(far, 0.0) * min(0.9 * exp(-b * 4.5) + 0.35 * (1.0 - smoothstep(0.35, 1.0, b)), 1.0);
    float hazeA = step(0.0, far) * 0.45 * exp(-a * a * 1.6);
    vec3 rgb = uC0 * 0.45 * hazeA + wakeCol * wakeA;
    float alpha = hazeA + wakeA;

    // Specks of light in the wake, each in a cell of its own, coming and going.
    vec2 cell = floor(at / (16.0 * uDpr));
    float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    vec2 spot = (cell + 0.2 + 0.6 * vec2(fract(h * 17.0), fract(h * 71.0))) * 16.0 * uDpr;
    float speck = step(1.0 - uDots * 0.35, h) * (1.0 - smoothstep(0.5 * uDpr, 1.5 * uDpr, distance(at, spot)));
    speck *= (0.5 + 0.5 * sin(uTime * 3.0 + h * 40.0)) * step(far, 0.0) * (1.0 - smoothstep(0.1, 1.0, b));
    rgb = rgb * (1.0 - speck) + vec3(speck);
    alpha = alpha * (1.0 - speck) + speck;

    // The colour it leaves on the edges of the screen: pale as it arrives, then vivid, then deep, then gone.
    float behindIt = max(-d, 0.0);
    float inset = min(min(at.x, uRes.x - at.x), min(at.y, uRes.y - at.y)) / max(uEdge, 1.0);
    float age = clamp(behindIt / uLinger, 0.0, 1.0);
    vec3 rimCol = age < 0.12 ? mix(uC3, uC2, age / 0.12) : age < 0.4 ? mix(uC2, uC1, (age - 0.12) / 0.28) : mix(uC1, uC0, (age - 0.4) / 0.6);
    rimCol = mix(rimCol, uC0, clamp(inset * 0.6, 0.0, 1.0));
    float rimA = exp(-inset * inset) * smoothstep(0.0, 0.04, behindIt) * (1.0 - smoothstep(0.55, 1.0, age)) * step(0.5, uEdge);
    rgb = rgb * (1.0 - rimA) + rimCol * rimA;
    alpha = alpha * (1.0 - rimA) + rimA;

    // The line at the front, over all of it.
    float line = 0.85 * exp(-far * far / (uLine * uLine));
    rgb = rgb * (1.0 - line) + mix(uC3, vec3(1.0), 0.6) * line;
    alpha = alpha * (1.0 - line) + line;

    float k = min(uAlpha, 1.0);
    gl_FragColor = dusked(vec4(rgb * uBrightness * k, alpha * k) * clear);
    return;
  }

  float band = exp(-d * d * uTight);

  // The slope of the crest, as if it stood up from the page: the colours turn with it.
  float slope = -2.0 * d * uTight * band;
  vec3 N = normalize(vec3(0.0, -slope * 0.18, 1.0));

  // A short, faint wake behind the crest, and a halo while it is mid-screen.
  float behind = max(-d, 0.0);
  float trail = smoothstep(0.0, 0.08, behind) * (1.0 - smoothstep(0.12, 0.65, behind)) * 0.10;
  float halo = exp(-d * d * 2.5) * 0.05 * 4.0 * uProgress * (1.0 - uProgress);
  // The colour it leaves on the edges of the screen, where it has passed.
  vec2 px = s * uRes;
  float inset = min(min(px.x, uRes.x - px.x), min(px.y, uRes.y - px.y)) / max(uEdge, 1.0);
  float rim = exp(-inset * inset) * smoothstep(0.0, 0.12, behind) * step(0.5, uEdge);
  float intensity = clamp(max(band, trail) + halo * (1.0 - band) + rim, 0.0, 1.0);

  float ripple = sin(cross * 12.0 + uv.y * 3.0 + uTime * 0.40) * 0.015;
  float t = N.y * 0.08 + uv.y * 0.90 + cross * 0.16 + ripple + uHue + uTime * 0.04;
  // Several tones at once: the colours run across the band, front to back, and drift along it.
  float along = uFrom > 3.5 ? atan(s.y * uRes.y - uOrigin.y, s.x * uRes.x - uOrigin.x) / (2.0 * PI) : cross;
  t += uTones * (d * 2.4 + sin(along * 2.0 * PI * 2.0 + uTime * 0.30) * 0.14 + sin(along * 2.0 * PI * 5.0 - uTime * 0.22) * 0.06);
  // Neighbouring hues run into one another instead of standing in lanes (less so with tones on: they would run into one).
  float near = mix(0.18, 0.05, clamp(uTones, 0.0, 1.0));
  vec3 col = (pal(t) * 0.50 + pal(t - near) * 0.25 + pal(t + near) * 0.25) * uBrightness;

  vec3 H = normalize(normalize(vec3(0.35, 0.55, 0.9)) + vec3(0.0, 0.0, 1.0));
  float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 80.0);

  // Weaker as it comes on and as it leaves the screen.
  float entry = mix(0.2, 1.0, 4.0 * uProgress * (1.0 - uProgress));
  float bodyA = intensity * uAlpha * entry;
  float high = band * uAlpha * entry * uSwell;
  vec3 emit = (col * fresnel * 0.55 + vec3(spec) * 1.1) * high;
  gl_FragColor = dusked(vec4(col * bodyA + emit, min(bodyA + (fresnel * 0.4 + spec * 0.9) * high, 1.0)) * clear);
}`









let band

/** The one band of the site: its canvas, its context and its program, made on the first sweep. `null`: no WebGL. */
function bandOf()              {
  if (band !== undefined) return band
  band = null
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false })
  if (!gl) return null
  const compile = (type        , source        ) => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
  }
  const vs = compile(gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  if (!vs || !fs || !program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[sweep] the band shader failed to compile', gl.getShaderInfoLog(fs))
    return null
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const attr = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(attr)
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0)
  const at             = {}
  for (const name of ['uRes', 'uTime', 'uProgress', 'uAlpha', 'uTight', 'uTravel', 'uHue', 'uBrightness', 'uSwell', 'uCurve', 'uCenter', 'uFrom', 'uOrigin', 'uEdge', 'uWake', 'uLine', 'uDots', 'uDpr', 'uLinger', 'uUnder', 'uUnderR', 'uUnderA', 'uDusk', 'uTones', 'uStops', 'uC0', 'uC1', 'uC2', 'uC3', 'uPalA', 'uPalB', 'uPalC', 'uPalD']) at[name] = gl.getUniformLocation(program, name)
  // Over the whole screen and over everything; it takes no press, and no glass pictures it.
  canvas.setAttribute('aria-hidden', 'true')
  canvas.setAttribute('data-glass-skip', '')
  canvas.setAttribute('data-sweep-band', '')
  canvas.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0'
  // A context the GPU took back is made again on the next sweep.
  canvas.addEventListener('webglcontextlost', () => {
    canvas.remove()
    band = undefined
  })
  bringCss()
  band = { canvas, gl, at, hue: Math.random() * 0.4, born: performance.now() }
  return band
}

/** The sweep's own CSS, added to the page once. */
function bringCss() {
  if (document.querySelector('style[data-sweep-css]')) return
  const css = document.createElement('style')
  css.setAttribute('data-sweep-css', '')
  css.textContent = SWEEP_CSS
  document.head.appendChild(css)
}

/**
 * The page's own view transition names, held off while a sweep turns it, so that the page is one
 * picture: the elements that carry a name are found by their style and marked, and the sweep's CSS
 * takes the name off them; `marked` gathers them, the old page's and then the new one's, for
 * `rename`. (A rule on every element did the same at a cost to every element's style, the new
 * page's too, worked out while the browser holds the screen still to put it up.) What is inside an
 * element that is not displayed is not looked at: none of it is in the transition, whatever its
 * name, and the browser has no style for it, so asking for one made it work out every element's
 * there, one by one (a docs sidebar hidden on a phone), inside the frame the screen stands still in.
 */
function unname(marked              ) {
  const walk = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT)
  let el = walk.nextNode()
  while (el) {
    let shown = true
    if (!marked.has(el) && !el.hasAttribute('data-glass-gather') && !el.hasAttribute('data-sweep-band')) {
      const style = getComputedStyle(el)
      const name = style.getPropertyValue('view-transition-name')
      if (name && name !== 'none') {
        el.setAttribute('data-sweep-unnamed', '')
        marked.add(el)
      }
      shown = style.display !== 'none'
    }
    el = (shown ? walk.nextNode() : past(walk))
  }
}
/** The next element after the walk's one and all that is inside it, or null at the end. */
function past(walk            ) {
  do {
    if (walk.nextSibling()) return walk.currentNode
  } while (walk.parentNode())
  return null
}
function rename(marked              ) {
  for (const el of marked) el.removeAttribute('data-sweep-unnamed')
  marked.clear()
}

// ── The wave ─────────────────────────────────────────────────────────────────
//
// What crosses the screen once the page has been struck (`SWEEP.look`, `wave`): Jakub Antalik's Distortion Waves (libraries.dev/waves, MIT). Its timeline
// and its shader are his files, taken whole (glass-wave-model.ts, glass-wave-renderer.ts): a front
// that bends and blurs the page as it passes, colour on the front and left on the edges of the
// screen, and particles thrown out ahead. What is written here is what a whole page needs that a
// card of his package does not:
//   · his package shows its second view from a picture until the front has left, then swaps. A
//     page is turned inside a view transition instead, as the band's is: the browser holds the old
//     page over the new one, and that picture is cut along a line a little behind the front,
//     every frame. So the new page is the page itself, live, right behind the wave, and the old
//     one the browser's own picture ahead of it; the wave's canvas owns only what it bends, blurs
//     or colours in between (`release` of the renderer is ours, for that);
//   · the two pictures the lens reads are taken with the kit's `drawDom`, the old page before the
//     transition and the new one inside it, each in the task it is asked in;
//   · his wave draws the screen in towards its source before it leaves (`pull`, `inhale`). Here the
//     page has already leaned in and been struck (`leanPage`), so the wave leaves at once and the
//     lean lets go as it does (`SWEEP.letGo`);
//   · a band `from` a side: his wave goes up from the bottom or across from the left. From the top
//     or the right it is the same wave in a mirror: the pictures are taken mirrored and the canvas
//     is turned over.


let wave

/** The screen the wave was tuned on: a point is as many CSS px as this screen is larger. */
const PHONE = 393 * 852
/** The most pixels a picture of the page is taken at. */
const MOST = 9_000_000
/**
 * The wave gathers first, as his does (`anticipation`): the page is drawn towards where it will
 * leave from (what was pressed, for a ring; an edge of the screen, where light gathers and
 * particles run in), and then it leaves. Only a ring that a slide has pulled the page in for
 * (`pullPage`) leaves at once: that page has leaned in and been struck already.
 */
const AT_ONCE            = { anticipation: 0, pull: 0, inhale: 0, gatherGlow: 0, gatherDots: 0 }

/** The wave's canvas, its renderer and its two pictures of the page, made on the first sweep. `null`: no WebGL2. */
function waveOf()              {
  if (wave !== undefined) return wave
  wave = null
  const canvas = document.createElement('canvas')
  const renderer = new WaveRenderer(canvas, { alpha: true })
  if (!renderer.ok) return null
  canvas.setAttribute('aria-hidden', 'true')
  canvas.setAttribute('data-glass-skip', '')
  canvas.setAttribute('data-sweep-band', '')
  canvas.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0'
  // Text drawn in a canvas takes its smoothing from the canvas's place in the document: one that
  // is not in it draws every letter heavier than the page does. So the pictures lie, unseen, in the page.
  const picture = () => {
    const made = document.createElement('canvas')
    made.setAttribute('aria-hidden', 'true')
    made.setAttribute('data-glass-skip', '')
    made.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none'
    return made
  }
  const made       = { canvas, renderer, pictures: [picture(), picture()], cut: null }
  // A context the GPU took back is made again on the next sweep.
  canvas.addEventListener('webglcontextlost', () => {
    canvas.remove()
    for (const p of made.pictures) p.remove()
    wave = undefined
  })
  bringCss()
  // Where the old page is cut, written every frame: the old page's picture, and the lean's, which is a picture of it too.
  try {
    const css = document.createElement('style')
    css.setAttribute('data-sweep-cut', '')
    document.head.appendChild(css)
    const sheet = css.sheet
    if (sheet) {
      sheet.insertRule('html[data-sweep]::view-transition-old(root) {}', 0)
      sheet.insertRule('html[data-sweep]::view-transition-new(sweep-lean) {}', 1)
      made.cut = [sheet.cssRules[0]                , sheet.cssRules[1]                ]
    }
  } catch {}
  wave = made
  return made
}

const rgb255 = (hex        )      => {
  const [r, g, b] = rgb(hex)
  return [r * 255, g * 255, b * 255]
}
const blend = (a     , b     , t        )      => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/**
 * The wave's colours. Four of your own are read as the band read them (deep, vivid, light, pale):
 * the wave runs through them, the pale one rides ahead of the front and the deep one trails it.
 * Without them, the kit's palette, read at seven places.
 */
function paletteOf(colors                          , pal                           )          {
  if (colors) {
    const [deep, vivid, light, pale] = [0, 1, 2, 3].map((i) => rgb255(colors[i % colors.length]))
    return { colors: [vivid, light, deep, pale, vivid, blend(light, pale, 0.5), blend(vivid, deep, 0.5)], ahead: pale, behind: deep }
  }
  const at = (t        )      => [0, 1, 2].map((i) => clamp(pal.a[i] + pal.b[i] * Math.cos(2 * Math.PI * (pal.c[i] * t + pal.d[i]))) * 255)
  return { colors: [0, 1, 2, 3, 4, 5, 6].map((i) => at(i / 7)), ahead: blend(at(0.2), [255, 255, 255], 0.45), behind: blend(at(0.7), [0, 0, 0], 0.3) }
}

let swatch                                  = null
/**
 * Whether a colour is a light surface: Distortion Waves' own rule (onLightSurface in its
 * capture.ts). The colour is read off a canvas of one pixel that is never in the page: nothing
 * in the DOM is touched as a turn begins.
 */
function onLight(css        )          {
  if (!swatch) {
    const made = document.createElement('canvas')
    made.width = made.height = 1
    swatch = made.getContext('2d', { willReadFrequently: true })
  }
  if (!swatch) return false
  swatch.clearRect(0, 0, 1, 1)
  swatch.fillStyle = css
  swatch.fillRect(0, 0, 1, 1)
  const [r, g, b] = swatch.getImageData(0, 0, 1, 1).data
  const lin = (x        ) => ((x /= 255) <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.3
}











/** The page turns behind the wave: the lean and the blow are the band's own, to the number; what crosses the screen after them is the wave. */
function turnBehindWave({ point, keep, under, span, above, work, change, S, from, colors, taken, engine, w }          ) {
  playing = true
  // What was pressed takes no second press until the page has turned. (It gets the focus back if it had it.)
  const pressed = keep instanceof HTMLElement ? keep : null
  const focused = pressed?.contains(document.activeElement) ? (document.activeElement               ) : null
  if (pressed) pressed.inert = true
  const giveBack = () => {
    if (!pressed || !pressed.inert) return
    pressed.inert = false
    if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true })
  }
  const { canvas, renderer, pictures } = w
  const root = document.documentElement
  const W = innerWidth
  const H = innerHeight

  // (A lean that a scroll ended on the way has left the page: the sweep starts one of its own, flat.)
  const held = taken?.lean.canvas.isConnected ? taken : null
  // The wave brings its own way in (it gathers: see AT_ONCE), a ring as a front from an edge: the
  // page is not leaned in or struck first, in a picture of its own, and nothing waits for a lean.
  // Only a page a slide has already pulled in keeps its lean, and is struck from there.
  const plain = !held
  let lean                  = held ? held.lean : plain ? null : leanAround(point, span, keep, above)
  const leanFrom = held?.gather ?? 0
  const hazeFrom = held?.haze ?? 0
  const sunk = sinking(keep, point, S.sink, leanFrom)
  /** The work is done: the blow waits a beat (`SWEEP.beat`), for the success to show on what was pressed. */
  const after = () => (S.beat > 0 ? wait(S.beat) : undefined)

  // The wave of this turn. His goes up from the bottom or across from the left: from the top or
  // the right it is that one in a mirror (see `take` and the canvas's transform).
  const ring = from === 'center'
  const type           = ring ? 'center' : from === 'left' || from === 'right' ? 'horizontal' : 'vertical'
  const flipX = from === 'right'
  const flipY = from === 'top'
  const k = clamp(Math.sqrt((W * H) / PHONE), 0.6, 2.2)
  const vw = W / k
  const vh = H / k
  const base = defaultStyle(type)
  const into = base
  for (const [key, v] of Object.entries({ ...(ring && !plain ? AT_ONCE : null), ...S.wave })) if (typeof v === 'number' && Number.isFinite(v)) into[key] = v
  base.palette = paletteOf(colors, S.palette)
  base.cornerRadius = 0
  // The hairline and the particles grow with the square root of the scale: a screen twice the size wants a firmer line, not one twice as thick.
  base.hairlineWidth /= Math.sqrt(k)
  base.particleSize /= Math.sqrt(k)
  // On a light page the wave takes his look for a light surface (lightStyle, and uLight in the
  // shader), by his rule: the luminance of the page's own colour, read as the wave leaves.
  const light = onLight(surfaceColorOf(document.body))
  const style = light ? lightStyle(base) : base
  const total = duration(style)
  const particles = makeParticles(style)
  const dots            = { data: new Float32Array(particles.length * 3), count: 0 }
  const front = newFront()
  const spot = { x: 0, y: 0, a: 0 }

  // Where it leaves from, in the wave's own (mirrored) screen: a ring from under what was pressed,
  // a front from the edge of the screen, in line with the point the page leaned towards.
  const over = ring && under?.isConnected ? under.getBoundingClientRect() : null
  const px = flipX ? W - point.x : point.x
  const py = flipY ? H - point.y : point.y
  let css
  if (ring) css = over && over.width > 0 ? { x: over.left, y: over.top, w: over.width, h: over.height } : { x: px - 29 * k, y: py - 29 * k, w: 58 * k, h: 58 * k }
  else if (type === 'horizontal') {
    // From a side it leaves along the whole of that edge, top to bottom.
    const long = H - 48 * k
    css = { x: -20 * k, y: (H - long) / 2, w: 40 * k, h: long }
  } else {
    // From the top or the bottom too: the whole of that edge, side to side.
    const long = W - 48 * k
    css = { x: (W - long) / 2, y: H - 20 * k, w: long, h: 40 * k }
  }
  const src       = { x: css.x / k, y: css.y / k, w: css.w / k, h: css.h / k }

  // The pictures the lens reads: the viewport, as the page is in it now.
  const bs = Math.min(2, devicePixelRatio || 1, Math.sqrt(MOST / (W * H)))
  const PW = Math.max(1, Math.round(W * bs))
  const PH = Math.max(1, Math.round(H * bs))
  const skip = (el         ) => el.hasAttribute('data-glass-skip') || el === keep
  const take = (which       , slot                        ) => {
    const picture = pictures[which]
    if (!picture.isConnected) document.body.appendChild(picture)
    if (picture.width !== PW || picture.height !== PH) {
      picture.width = PW
      picture.height = PH
    }
    const ctx = picture.getContext('2d')
    if (!ctx) return false
    ctx.setTransform(flipX ? -bs : bs, 0, 0, flipY ? -bs : bs, flipX ? PW : 0, flipY ? PH : 0)
    ctx.globalAlpha = 1
    ctx.fillStyle = surfaceColorOf(document.body)
    ctx.fillRect(0, 0, W, H)
    drawDom(ctx, document.body, { origin: { left: 0, top: 0 }, region: { left: 0, top: 0, right: W, bottom: H }, skip })
    renderer.setScreen(picture, vw, vh, style.blur, slot)
    return true
  }
  canvas.width = PW
  canvas.height = PH
  // As large as the window, scrollbars included (see the band).
  canvas.style.width = `${W}px`
  canvas.style.height = `${H}px`
  canvas.style.transform = flipX || flipY ? `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})` : ''
  renderer.clear()

  /** What is still ahead of the wave, as a polygon of the screen (moved by dx, dy for a layer that is not at its corner): the screen, with a hole a little behind the front. */
  const ahead = (dx = 0, dy = 0) => {
    const l = front.radius - COVER_ZONE
    if (l <= 0) return 'none'
    const points           = []
    const add = (x        , y        ) => points.push(`${(x - dx).toFixed(1)}px ${(y - dy).toFixed(1)}px`)
    for (const [x, y] of [[-0.02, -0.02], [1.02, -0.02], [1.02, 1.02], [-0.02, 1.02], [-0.02, -0.02]]) add(x * W, y * H)
    const cs = Math.cos(front.tilt)
    const sn = Math.sin(front.tilt)
    for (let i = 0; i <= 56; i++) {
      const turn = (i / 56) * Math.PI * 2
      // The front's own shape: a circle, or one drawn out along the edge it left (its spine) and squashed.
      const qx = ((Math.cos(turn) >= 0 ? front.spine : -front.spine) + l * Math.cos(turn)) / front.squash
      const qy = l * Math.sin(turn)
      const x = (front.ox + cs * qx - sn * qy) * k
      const y = (front.oy + sn * qx + cs * qy) * k
      add(flipX ? W - x : x, flipY ? H - y : y)
    }
    return `polygon(evenodd, ${points.join(', ')})`
  }
  /** How far behind the front the canvas keeps the new page's picture: past where the old page is cut, however the front is bent. */
  const release = COVER_ZONE + style.swell + 12

  /** waiting: the work runs · snap: it is done, the lean goes all the way in · turn: the browser is swapping the pages · run: the wave crosses. */
  let phase                                      = 'waiting'
  const began = performance.now()
  let readyAt = 0
  let snapFrom = 0
  let runAt = 0
  let breakFrom = 1
  let now = { gather: leanFrom, haze: hazeFrom }
  /** Both pages are in the wave: the old one ahead of the front, the new one behind it. Not so: the wave bends the page that is there. */
  let two = false

  let transition                        = null
  let keptFade                   = null
  /** What carries a view transition name of its own, on either page (`unname`). */
  const unnamed = new Set         ()
  const uncut = () => {
    for (const rule of w.cut ?? []) rule.style.clipPath = ''
  }
  /** The old page goes, and the lean with it: only the transition's cut keeps the new page clear of them. From here on the wave bends the new page alone. */
  const leave = () => {
    const early = !!transition && !front.hasCleared
    transition?.skipTransition()
    lean?.end()
    lean = null
    giveBack()
    if (early && two) {
      two = false
      take(1, 'content')
    }
  }
  const release_ = (event       ) => {
    leave()
    if (event instanceof PointerEvent && event.isPrimary && event.button === 0) handOn(event)
  }
  const settle = () => {
    transition = null
    keptFade?.cancel()
    keptFade = null
    uncut()
    for (const type of INPUT) removeEventListener(type, release_, true)
    root.removeAttribute('data-sweep')
    rename(unnamed)
    keep?.removeAttribute('data-sweep-kept')
    // (Ended by the browser itself while the wave ran: the old page has gone all the same.)
    if (phase === 'run') leave()
  }
  const run = () => {
    runAt = performance.now()
    breakFrom = now.gather
    phase = 'run'
  }
  /** The wave over the page that is there, with no old page to carry: the new one took too long, or the browser gave no transition. */
  const alone = (changed                  ) =>
    changed.catch(() => {}).then(() => {
      leave()
      two = false
      take(0, 'content')
      requestAnimationFrame(run)
    })
  const turn = () => {
    phase = 'turn'
    // The page under the lean is about to be another page: its picture stays as it is.
    lean?.still()
    take(0, 'content')
    document.body.appendChild(canvas)
    unname(unnamed)
    root.setAttribute('data-sweep', '')
    // What a ring comes out from under is a layer of its own, over the wave.
    if (over) keep?.setAttribute('data-sweep-kept', '')
    let changed                   = Promise.resolve()
    let late = false
    const vt = document.startViewTransition(async () => {
      changed = Promise.resolve().then(change)
      late = !(await Promise.race([changed.then(() => true, () => true), wait(FREEZE).then(() => false)]))
      // The new page is there, under the browser's picture of the old one: its own picture is taken now.
      if (!late) {
        two = take(1, 'revealed')
        unname(unnamed)
      }
    })
    transition = vt
    vt.finished.catch(() => {}).then(settle)
    vt.ready.then(
      () => {
        if (late) {
          vt.skipTransition()
          void alone(changed)
          return
        }
        // What the ring came out from under goes once the ring has left it behind (the picture
        // of it, that is: a new page that still has it shows it as it is).
        if (over) {
          try {
            keptFade = root.animate({ opacity: [1, 0] }, { duration: 1000, fill: 'both', easing: 'linear', pseudoElement: '::view-transition-old(sweep-keep)' })
            keptFade.pause()
          } catch {}
        }
        for (const type of INPUT) addEventListener(type, release_, { capture: true, passive: true })
        run()
      },
      () => void alone(changed),
    )
  }

  const finish = () => {
    lean?.end()
    lean = null
    sunk.end()
    transition?.skipTransition()
    uncut()
    if (!renderer.lost) renderer.clear()
    canvas.remove()
    playing = false
    giveBack()
  }
  // (The page is given the time it takes to lean in, however soon the work is done.)
  Promise.all([work, wait(plain ? 0 : S.gather)]).then(after).then(
    () => {
      readyAt = performance.now()
      snapFrom = now.gather
      phase = 'snap'
    },
    // The work failed: the page is let go and nothing turns.
    finish,
  )

  /** The farthest corner of what the ring came out from under, from the ring's middle (CSS px). */
  const farthest = over ? Math.max(...[over.left, over.right].flatMap((x) => [over.top, over.bottom].map((y) => Math.hypot(x - (over.left + over.width / 2), y - (over.top + over.height / 2))))) : 0

  engine.drive(() => {
    if (!playing) return false
    const time = performance.now()
    let { gather, haze } = now
    if (plain && phase === 'snap') {
      turn()
      return true
    }
    if (plain && phase === 'waiting') return true
    if (phase === 'waiting' || phase === 'snap') {
      // (Over the beat as well: the page must not stand still while the blow waits.)
      const pull = clamp((time - began) / (S.gather + S.beat))
      // The page goes on leaning in after the slide has ended, from where the slide left it on
      // to `hold`, faster as it goes; a slide that took it further keeps it there.
      gather = leanFrom + Math.max(0, S.hold - leanFrom) * ease(pull) * pull
      haze = hazeFrom
      if (phase === 'snap') {
        // The blow: the rest of the way in to `strike`, in a share of `snap` (less from where the lean already is).
        const top = Math.max(S.strike, snapFrom)
        const length = top > 0 ? S.snap * (1 - snapFrom / top) : 0
        const blow = length > 0 ? clamp((time - readyAt) / length) : 1
        gather = snapFrom + (top - snapFrom) * land(blow)
        haze = hazeFrom + (1 - hazeFrom) * ease(blow)
        if (blow >= 1) {
          now = { gather, haze }
          lean?.lean(gather, haze)
          sunk.to(gather)
          turn()
          return true
        }
      }
    } else if (phase === 'run') {
      if (renderer.lost) {
        finish()
        return false
      }
      const since = time - runAt
      const p = clamp(since / (total * 1000))
      // The wave leaves and the page is let go: what the blow drew in springs back as the front opens.
      // (A ring out of a slide leaves at once: its `anticipation` is 0. A wave that gathers first has no lean to let go.)
      const go = Math.max(0, 1 - Math.max(0, since - style.anticipation * 1000) / Math.max(1, S.letGo)) ** 2
      gather = breakFrom * go
      haze = Math.min(1, breakFrom) * go
      if (p >= 1) {
        finish()
        return false
      }
      waveFront(p, src, vw, vh, style, null, front)
      if (transition) {
        // Nothing of the old page is left on the screen: the transition ends, and the lean with it.
        if (front.hasCleared) leave()
        else if (w.cut) {
          w.cut[0].style.clipPath = ahead()
          const box = lean?.canvas.getBoundingClientRect()
          w.cut[1].style.clipPath = box ? ahead(box.left, box.top) : ''
        }
        if (keptFade) keptFade.currentTime = ease(clamp((front.radius * k - farthest - 24) / (0.3 * H))) * 1000
      }
      let count = 0
      for (const particle of particles) {
        particleAt(particle, front, src, style, spot)
        if (spot.a <= 0.002) continue
        dots.data[count * 3] = spot.x
        dots.data[count * 3 + 1] = spot.y
        dots.data[count * 3 + 2] = Math.floor(particle.size * 10) + Math.min(spot.a, 0.999)
        count++
      }
      dots.count = count
      renderer.setSize(vw, vh)
      renderer.setBlur(style.blur)
      renderer.render(front, style, rimLumps(p * total, vw, vh, 0, style.rimPulse), dots, { floor: 0, gain: 1, round: true, same: !two, light, release: two ? release : 0 })
    }
    now = { gather, haze }
    lean?.lean(gather, haze)
    sunk.to(gather)
    return true
  })
  return true
}

const ease = (t        ) => t * t * (3 - 2 * t)
/** A blow: fastest as it starts, slowing as it lands. */
const land = (t        ) => 1 - (1 - t) ** 3
/** A hex colour as the shader takes it. */
const rgb = (hex        ) => {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16) || 0
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
const wait = (ms        ) => new Promise      ((done) => setTimeout(done, ms))

/** A press that ended the transition landed on its pictures: it is handed on to what was under it. */
function handOn(press              ) {
  const onClick = (event            ) => {
    stop()
    if (event.target !== document.documentElement) return
    const target = document.elementFromPoint(press.clientX, press.clientY)
    if (!(target instanceof HTMLElement) || target === document.documentElement) return
    event.stopImmediatePropagation()
    target.closest             ('a[href], button, input, select, textarea, summary, [tabindex]')?.focus({ preventScroll: true })
    target.click()
  }
  const timer = setTimeout(() => stop(), 1500)
  const stop = () => {
    clearTimeout(timer)
    removeEventListener('click', onClick, true)
  }
  addEventListener('click', onClick, true)
}

/**
 * A veil for the old page: clear behind the band's crest, whole ahead of it, and running from one
 * to the other over `zone` either side of the crest, along the band's own curve (its ends trail
 * its middle by `lag`). It is a picture, laid over a layer of the view transition as its mask and
 * moved with the band: a mask can be soft, which a clip cannot. `length` is how long it is along
 * the travel and `crest` where the middle of the band's crest is in it (CSS px); it is as wide as
 * the screen. Drawn small, and stretched: nothing in it is sharp. `null` where it cannot be made.
 */
function veilOf({ zone, along, lag, center, sideways, far }                                                                                               ) {
  /** CSS px to one of its own, along the travel, and how many it has across. */
  const coarse = 4
  const across = 96
  const crest = lag + zone
  // (Past the ramp it is whole for a screen and a half: wherever the band is, it reaches the far side.)
  const rows = Math.ceil((crest + zone + 1.5 * along) / coarse)
  const length = rows * coarse
  const canvas = document.createElement('canvas')
  canvas.width = sideways ? rows : across
  canvas.height = sideways ? across : rows
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const picture = ctx.createImageData(canvas.width, canvas.height)
  for (let i = 0; i < across; i++) {
    const cc = clamp(((i + 0.5) / across - center) / 0.5, -1, 1)
    const front = crest - lag * cc * cc
    for (let j = 0; j < rows; j++) {
      const t = clamp(((j + 0.5) * coarse - front + zone) / (2 * zone))
      const row = far ? rows - 1 - j : j
      picture.data[(sideways ? i * canvas.width + row : row * canvas.width + i) * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t))
    }
  }
  ctx.putImageData(picture, 0, 0)
  const url = canvas.toDataURL('image/png')
  // Read once now, so that it is there when the transition asks for it (a mask that has not
  // been read yet hides its layer). Kept for as long as the turn has it.
  const read = new Image()
  read.src = url
  read.decode?.().catch(() => {})
  return { url, length, crest, read }
}

let playing = false

/** Whether a sweep can play here and now: not on a hidden page, not under reduced motion, and with view transitions. */
const canSweep = () => typeof document !== 'undefined' && !document.hidden && typeof document.startViewTransition === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The page's lean towards a point, around what was pressed. That one is left as it is, live, and
 * is not in the picture of the page either: nothing of it is read (the page is read further out
 * from a point inside it), and what turns inside it (the slide's spinner runs all the time,
 * unseen) would have the picture taken again every 120 ms.
 */
const leanAround = (at                          , span                    , keep                     , above         ) =>
  leanPage(at, { span: span ?? Math.min(innerWidth, innerHeight), keep, soft: roomOf(keep), above, skip: keep && ((element) => element === keep) })

/**
 * The room a box marked `data-sweep-keep` leaves around its control: its narrowest padding, in
 * CSS px. The picture of the leaning page fades out over it, from the box's edge inwards, so the
 * light a thumb that ended in success casts past its edge (its halo reaches some 70 px) fades
 * with it: a box cannot always be that roomy (a line of text stands right above the slide), and
 * the picture's edge would cut the light off on a line, plain on a dark page. The control itself
 * (no box) has no room, and its picture ends at its edge as before.
 */
const roomOf = (keep                     ) => {
  if (!keep?.hasAttribute('data-sweep-keep')) return 0
  const style = getComputedStyle(keep)
  return Math.max(0, Math.min(parseFloat(style.paddingTop), parseFloat(style.paddingRight), parseFloat(style.paddingBottom), parseFloat(style.paddingLeft)) || 0)
}

/**
 * What was pressed goes in with the page (`SWEEP.sink`): it is left out of the page's picture, so
 * the lean cannot draw it in, and it is scaled towards the point instead, by as much as the page
 * at the point is (read `GATHER.pull` of its distance further out for a lean of 1). Only what the
 * sweep adds to the lean counts: where a slide's pull left the page (`from`) it is as it was.
 */
function sinking(keep                     , point                          , sink        , from        ) {
  const el = sink > 0 && keep instanceof HTMLElement ? keep : null
  if (!el) return { to: (_gather        ) => {}, end: () => {} }
  const box = el.getBoundingClientRect()
  const was = { origin: el.style.transformOrigin, transform: el.style.transform }
  el.style.transformOrigin = `${point.x - box.left}px ${point.y - box.top}px`
  return {
    to: (gather        ) => void (el.style.transform = `scale(${(1 / (1 + sink * GATHER.pull * Math.max(0, gather - from))).toFixed(4)})`),
    end: () => {
      el.style.transformOrigin = was.origin
      el.style.transform = was.transform
    },
  }
}

/** The lean a slide has the page in before its sweep: how far in, and how soft. `sweepPage` takes it from there. */

let pulled                = null







































/**
 * Turns the page behind a band. `false` when nothing plays (reduced motion, no WebGL, no view
 * transitions, a hidden page, or a sweep already on the screen): `change` is not called then.
 */
function sweepPage({ at: point, keep, under = keep, span, above, tune, work, change, ...own }              )          {
  /** The numbers of this turn: `SWEEP`'s, with what this call brings of its own. */
  const S = { ...SWEEP, ...tune }
  const from = own.from ?? S.from
  const given = own.colors !== undefined ? own.colors : S.colors
  // A slide may have the page leaning already: that lean is this sweep's from here on.
  const taken = pulled
  pulled = null
  const engine = canSweep() && !playing ? getGlassEngine() : null
  // The wave, where it can be drawn (WebGL2); the band where it cannot.
  const w = engine && S.look === 'wave' ? waveOf() : null
  if (engine && w) return turnBehindWave({ point, keep, under, span, above, work, change, S, from, colors: given?.length ? given : null, taken, engine, w })
  const b = engine && bandOf()
  if (!engine || !b) {
    taken?.lean.end()
    return false
  }
  playing = true
  // What was pressed takes no second press until the turn is over. (It gets the focus back if it had it.)
  const pressed = keep instanceof HTMLElement ? keep : null
  const focused = pressed?.contains(document.activeElement) ? (document.activeElement               ) : null
  if (pressed) pressed.inert = true
  const { canvas, gl, at } = b
  const root = document.documentElement
  const W = innerWidth
  const H = innerHeight
  const dpr = Math.min(2, devicePixelRatio || 1)

  // (A lean that a scroll ended on the way has left the page: the sweep starts one of its own, flat.)
  const held = taken?.lean.canvas.isConnected ? taken : null
  let lean                  = held ? held.lean : leanAround(point, span, keep, above)
  const leanFrom = held?.gather ?? 0
  const hazeFrom = held?.haze ?? 0
  const sunk = sinking(keep, point, S.sink, leanFrom)
  /** The work is done: the blow waits a beat (`SWEEP.beat`), for the success to show on what was pressed. */
  const after = () => (S.beat > 0 ? wait(S.beat) : undefined)

  // Where the band comes from. A band is measured along the side it crosses (top and bottom: the
  // screen's height, left and right: its width), a ring in screen heights out from the point.
  const colors = given?.length ? given : null
  const ring = from === 'center'
  const sideways = from === 'left' || from === 'right'
  const far = from === 'bottom' || from === 'right'
  /** How long the band is still seen behind its crest: until its edge is under a hundredth. */
  const waked = S.wake > 0 && !!colors
  // (With a wake it goes on until the colour on the last edge has gone: that colour ages by how far behind the front it is.)
  const linger = Math.max(0.2, S.linger)
  const tail = waked ? linger : Math.max(0.2, Math.sqrt(4.6 / S.tight))
  /** The farthest corner of the screen from the point, in screen heights. */
  const reach = Math.hypot(Math.max(point.x, W - point.x), Math.max(point.y, H - point.y)) / H
  // The crest's travel: a band starts off the screen and goes on past the other side, its
  // trailing ends with it; a ring opens from nothing and goes on past the farthest corner.
  const travel = ring ? { start: 0, end: reach + tail } : { start: -0.2, end: 1 + tail + S.curve }
  const center = clamp(sideways ? point.y / H : point.x / W)
  /** A place of the screen, from how far across the band it is and how far along its travel. */
  const place = (across        , along        )                   => {
    const a = far ? 1 - along : along
    return sideways ? [a * W, across * H] : [across * W, a * H]
  }
  /** What is still ahead of the band at `k` of its travel, as a polygon of the screen (moved by dx, dy for a layer that is not at its corner). */
  const ahead = (k        , dx = 0, dy = 0) => {
    const pos = travel.start + (travel.end - travel.start) * k
    const points           = []
    const add = (x        , y        ) => points.push(`${(x - dx).toFixed(1)}px ${(y - dy).toFixed(1)}px`)
    if (ring) {
      // The screen with a hole in it: its corners, then round the ring.
      const corners = [[-0.02, -0.02], [1.02, -0.02], [1.02, 1.02], [-0.02, 1.02], [-0.02, -0.02]]
      for (const [x, y] of corners) add(x * W, y * H)
      for (let i = 0; i <= 48; i++) {
        const turn = (i / 48) * Math.PI * 2
        add(point.x + Math.cos(turn) * pos * H, point.y + Math.sin(turn) * pos * H)
      }
      return `polygon(evenodd, ${points.join(', ')})`
    }
    for (let i = 0; i <= 32; i++) {
      const u = -0.02 + (1.04 * i) / 32
      const cc = clamp((u - center) / 0.5, -1, 1)
      add(...place(u, pos - S.curve * cc * cc))
    }
    add(...place(1.02, pos + 3))
    add(...place(-0.02, pos + 3))
    return `polygon(${points.join(', ')})`
  }
  /**
   * The old page runs into the new one under the band (`soft`): this far either side of the
   * crest, in CSS px. glimm's own: 1.2 half-widths of the band, a half-width being half the
   * travel over the root of `tight`. A band from a side only: a ring cuts.
   */
  const along = sideways ? W : H
  const zone = ring ? 0 : (Math.max(0, S.soft) * 0.5 * along) / Math.sqrt(S.tight)
  const veil = zone > 0 ? veilOf({ zone, along, lag: S.curve * along, center, sideways, far }) : null
  /** The band's front has left the screen from here on: nothing of the old page is left. */
  const gone = ((ring ? reach : 1 + S.curve + zone / along) - travel.start) / (travel.end - travel.start)

  canvas.width = Math.round(W * dpr)
  canvas.height = Math.round(H * dpr)
  // As large as the window, scrollbars included (`100%` of a fixed box leaves a classic scrollbar
  // out): a band squeezed into less would stand a few pixels off everything measured on the page.
  canvas.style.width = `${W}px`
  canvas.style.height = `${H}px`
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.uniform2f(at.uRes, canvas.width, canvas.height)
  gl.uniform1f(at.uTight, S.tight)
  gl.uniform2f(at.uTravel, travel.start, travel.end)
  gl.uniform1f(at.uHue, b.hue)
  gl.uniform1f(at.uBrightness, root.getAttribute('data-theme') === 'dark' ? S.dim : S.brightness)
  gl.uniform1f(at.uSwell, S.swell)
  gl.uniform1f(at.uCurve, S.curve)
  gl.uniform1f(at.uCenter, center)
  gl.uniform1f(at.uFrom, FROM.indexOf(from))
  gl.uniform2f(at.uOrigin, point.x * dpr, point.y * dpr)
  gl.uniform1f(at.uEdge, S.edge * dpr)
  gl.uniform1f(at.uTones, S.tones)
  gl.uniform1f(at.uWake, S.wake * dpr)
  gl.uniform1f(at.uLine, Math.max(0.5, S.line) * dpr)
  gl.uniform1f(at.uDots, S.dots)
  gl.uniform1f(at.uDpr, dpr)
  gl.uniform1f(at.uLinger, linger)
  // A ring comes out from under what was pressed. That one is kept clear of the band until the
  // ring's front is well past it: from `passed[0]` to `passed[1]` of the travel, it goes.
  const over = ring && under ? under.getBoundingClientRect() : null
  /** Where it is now: the page that comes may have it at another size (a button with another label). Gone, it is kept clear where it was. */
  const clear = () => {
    const box = under?.isConnected ? under.getBoundingClientRect() : null
    if (!under || !box || box.width <= 0) return
    const corner = Math.min(box.width / 2, box.height / 2, parseFloat(getComputedStyle(under).borderTopLeftRadius) || 0)
    gl.uniform4f(at.uUnder, (box.left + box.width / 2) * dpr, (box.top + box.height / 2) * dpr, (box.width / 2) * dpr, (box.height / 2) * dpr)
    gl.uniform1f(at.uUnderR, corner * dpr)
  }
  gl.uniform4f(at.uUnder, 0, 0, 0, 0)
  if (over) clear()
  const farthest = over ? Math.max(Math.hypot(over.left - point.x, over.top - point.y), Math.hypot(over.right - point.x, over.top - point.y), Math.hypot(over.left - point.x, over.bottom - point.y), Math.hypot(over.right - point.x, over.bottom - point.y)) : 0
  const passed = [(farthest + 24) / (travel.end * H), (farthest + 24) / (travel.end * H) + 0.3 / travel.end].map((v) => clamp(v, 0, 0.98))
  const kept = (progress        ) => 1 - ease(clamp((progress - passed[0]) / Math.max(0.001, passed[1] - passed[0])))
  gl.uniform1f(at.uStops, colors ? 1 : 0)
  if (colors) for (let i = 0; i < 4; i++) gl.uniform3f(at[`uC${i}`], ...rgb(colors[i % colors.length]))
  const { a, b: pb, c, d } = S.palette
  gl.uniform3f(at.uPalA, a[0], a[1], a[2])
  gl.uniform3f(at.uPalB, pb[0], pb[1], pb[2])
  gl.uniform3f(at.uPalC, c[0], c[1], c[2])
  gl.uniform3f(at.uPalD, d[0], d[1], d[2])
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  document.body.appendChild(canvas)

  /**
   * The page goes all the way in while it waits (`hold` is no less than `strike`: glimm's
   * `anticipate`). Nothing is left for a blow, so the ring softens and the band comes up to its
   * strength with the lean itself, not with the blow.
   */
  const whole = S.hold >= S.strike
  /** waiting: the work runs · snap: it is done, the lean goes all the way in · turn: the browser is swapping the pages · run: the band crosses. */
  let phase                                      = 'waiting'
  const began = performance.now()
  let readyAt = 0
  let snapFrom = 0
  let runAt = 0
  let rampFrom = 1
  let breakFrom = 1
  let now = { gather: leanFrom, haze: hazeFrom, progress: 0, strength: 0 }

  let transition                        = null
  let clips              = []
  /** What carries a view transition name of its own, on either page (`unname`). */
  const unnamed = new Set         ()
  /**
   * The old page goes, and the lean with it, however far in the page still is: the lean is a
   * picture of the old page, and only the transition's cut keeps the new page clear of it. (A page
   * let go slowly, over longer than the band takes to cross, stood over the new one until it was flat.)
   */
  const leave = () => {
    transition?.skipTransition()
    lean?.end()
    lean = null
  }
  const release = (event       ) => {
    leave()
    if (event instanceof PointerEvent && event.isPrimary && event.button === 0) handOn(event)
  }
  /** The transition is over: its pictures have gone, and the page is the page again. */
  const settle = () => {
    transition = null
    for (const clip of clips) clip.cancel()
    clips = []
    for (const type of INPUT) removeEventListener(type, release, true)
    root.removeAttribute('data-sweep')
    rename(unnamed)
    keep?.removeAttribute('data-sweep-kept')
    // (Ended by the browser itself while the band ran: the old page has gone all the same.)
    if (phase === 'run') leave()
  }
  const run = () => {
    runAt = performance.now()
    rampFrom = now.strength
    breakFrom = now.gather
    phase = 'run'
  }
  /** The pages are swapped inside a view transition, and the band runs once its pictures are up. */
  const turn = () => {
    phase = 'turn'
    // The page under the lean is about to be another page: its picture stays as it is.
    lean?.still()
    unname(unnamed)
    root.setAttribute('data-sweep', '')
    // What a ring comes out from under is a layer of its own, over the band.
    if (over) keep?.setAttribute('data-sweep-kept', '')
    let changed                   = Promise.resolve()
    let late = false
    const vt = document.startViewTransition(async () => {
      changed = Promise.resolve().then(change)
      late = !(await Promise.race([changed.then(() => true, () => true), wait(FREEZE).then(() => false)]))
      if (!late) unname(unnamed)
    })
    transition = vt
    vt.finished.catch(() => {}).then(settle)
    vt.ready.then(
      () => {
        // A page that took too long is not waited for under a still picture: the band runs over it
        // once it is there, with no pictures to cut, so the lean goes as the page comes.
        if (late) {
          vt.skipTransition()
          changed.catch(() => {}).then(() => {
            leave()
            requestAnimationFrame(run)
          })
          return
        }
        const clip = (pseudoElement        , dx = 0, dy = 0) => {
          try {
            const animation = root.animate({ clipPath: [ahead(0, dx, dy), ahead(1, dx, dy)] }, { duration: 1000, fill: 'both', easing: 'linear', pseudoElement })
            animation.pause()
            clips.push(animation)
          } catch {}
        }
        /** The same, as a dissolve: the veil lies over the layer and travels with the band. */
        const fade = (pseudoElement        , dx = 0, dy = 0) => {
          if (!veil) return false
          try {
            // Where the veil's first row is along the travel (CSS px from the side the band leaves), and from that, where its corner is.
            const corner = (k        ) => {
              const a0 = (travel.start + (travel.end - travel.start) * k) * along - veil.crest
              const from0 = far ? along - a0 - veil.length : a0
              return sideways ? `${(from0 - dx).toFixed(1)}px ${-dy}px` : `${-dx}px ${(from0 - dy).toFixed(1)}px`
            }
            const size = sideways ? `${veil.length}px ${H}px` : `${W}px ${veil.length}px`
            const image = `url("${veil.url}")`
            const animation = root.animate(
              { maskImage: [image, image], maskSize: [size, size], maskRepeat: ['no-repeat', 'no-repeat'], maskPosition: [corner(0), corner(1)] },
              { duration: 1000, fill: 'both', easing: 'linear', pseudoElement },
            )
            animation.pause()
            clips.push(animation)
            return true
          } catch {
            return false
          }
        }
        const cut = (pseudoElement        , dx = 0, dy = 0) => void (fade(pseudoElement, dx, dy) || clip(pseudoElement, dx, dy))
        cut('::view-transition-old(root)')
        // The lean is a picture of the old page too, and is cut where the old page is.
        const box = lean?.canvas.getBoundingClientRect()
        if (box) cut('::view-transition-new(sweep-lean)', box.left, box.top)
        // What the ring came out from under goes once the ring has left it behind (the picture
        // of it, that is: a new page that still has it shows it as it is).
        if (over) {
          try {
            const fade = root.animate({ opacity: [1, 1, 0, 0], offset: [0, passed[0], passed[1], 1] }, { duration: 1000, fill: 'both', easing: 'linear', pseudoElement: '::view-transition-old(sweep-keep)' })
            fade.pause()
            clips.push(fade)
          } catch {}
        }
        for (const type of INPUT) addEventListener(type, release, { capture: true, passive: true })
        run()
      },
      // No transition after all (the browser skipped it): the band still runs, over the new page.
      () =>
        changed.catch(() => {}).then(() => {
          leave()
          run()
        }),
    )
  }

  const finish = () => {
    lean?.end()
    lean = null
    sunk.end()
    transition?.skipTransition()
    canvas.remove()
    playing = false
    if (pressed) {
      pressed.inert = false
      if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true })
    }
  }
  // (The page is given the time it takes to lean in, however soon the work is done.)
  Promise.all([work, wait(S.gather)]).then(after).then(
    () => {
      readyAt = performance.now()
      snapFrom = now.gather
      phase = 'snap'
    },
    // The work failed: the page is let go and nothing turns.
    finish,
  )

  engine.drive(() => {
    if (!playing) return false
    const time = performance.now()
    let { gather, haze, progress, strength } = now
    /** The crest that leaves the slide: how far out it is, as a share of the lean's field, and how strong. */
    let crest = { along: 0, ring: 0 }
    if (phase === 'waiting' || phase === 'snap') {
      // (Over the beat as well: the page must not stand still while the blow waits.)
      const pull = clamp((time - began) / (S.gather + S.beat))
      // The page goes on leaning in after the slide has ended, from where the slide left it on
      // to `hold`, faster as it goes; a slide that took it further keeps it there.
      gather = leanFrom + Math.max(0, S.hold - leanFrom) * ease(pull) * pull
      haze = whole ? Math.max(hazeFrom, Math.min(1, gather)) : hazeFrom
      strength = (whole ? 1 : 0.55) * ease(pull)
      progress = S.peek * ease(pull)
      if (phase === 'snap') {
        // The blow: the rest of the way in to `strike`, in a share of `snap` (less from where the lean already is).
        const top = Math.max(S.strike, snapFrom)
        const length = top > 0 ? S.snap * (1 - snapFrom / top) : 0
        const k = length > 0 ? clamp((time - readyAt) / length) : 1
        gather = snapFrom + (top - snapFrom) * land(k)
        haze = hazeFrom + (1 - hazeFrom) * ease(k)
        strength = Math.max(strength, ease(k))
        if (k >= 1) turn()
      }
    } else if (phase === 'run') {
      const since = time - runAt
      const k = clamp(since / S.run)
      const go = Math.max(0, 1 - since / S.release) ** 2
      gather = breakFrom * go
      haze = Math.min(1, breakFrom) * go
      // The blow lands: a crest leaves the slide as the page is let go, on a gather's own curves.
      const r = S.rippleRun > 0 ? clamp(since / S.rippleRun) : 1
      crest = { along: GATHER.peek + (1 - GATHER.peek) * (1 - (1 - r) ** 2.4), ring: S.ripple * (1 - r) ** 1.2 * ease(clamp(since / S.ramp)) }
      progress = S.peek + (1 - S.peek) * (1 - (1 - k) ** 2.4)
      // A crest fades all the way along; a front with a wake stays whole while it crosses, and goes at the end.
      strength = (waked ? 1 - ease(clamp((k - 0.7) / 0.3)) : (1 - k) ** 1.2) * (rampFrom + (1 - rampFrom) * ease(clamp(since / S.ramp)))
      // (A page that has been let go keeps its lean, flat, for as long as the transition is up:
      // the lean is one of its layers, and a layer taken out of the page ends the whole transition
      // there and then.)
      for (const clip of clips) clip.currentTime = clamp(progress) * 1000
      // Nothing of the old page is left on the screen: the transition ends, and the lean with it.
      if (transition && progress >= gone) leave()
      if (k >= 1) {
        finish()
        return false
      }
    }
    now = { gather, haze, progress, strength }
    lean?.lean(gather, haze)
    sunk.to(gather)
    lean?.ripple(crest.along, crest.ring)
    gl.uniform1f(at.uTime, (time - b.born) / 1000)
    gl.uniform1f(at.uProgress, progress)
    gl.uniform1f(at.uAlpha, clamp(strength * S.alpha, 0, 1.5))
    gl.uniform1f(at.uUnderA, phase === 'run' ? kept(progress) : 1)
    gl.uniform1f(at.uDusk, clamp(S.dusk) * clamp(gather))
    if (over) clear()
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return true
  })
  return true
}

/**
 * What a sweep from a control is given: the point the page leans in towards, what is left as it
 * is, and how far the lean reaches. The page leans in towards where the band comes from, so that
 * the bend and the light are one thing: for a band from a side, the place on that side of the
 * screen in line with the control (the band's middle, the first of it to come, is in line with it
 * too); for a ring, the control's middle, or the far end of a slide's track, where the slide
 * ended. A ring comes out from under the control itself, or from under a slide's thumb: its track
 * has drawn in around the thumb by then, and a band kept clear of where the track was would show
 * its shape. What is left as it is, is the control, or the box around it marked
 * `data-sweep-keep`: glass reaches past its host (a held thumb's shadow falls under the track),
 * and the picture of the page, which lies over everything, would cut it off at the host's edge.
 * The lean stays under anything above the control that is marked `data-sweep-above` (a band from
 * the top is leaned towards from under it, and a ring's reach stops short of it): what runs by
 * itself up there (a marquee) would stand still in a picture, and have it taken again and again.
 * `from` is where the band will come from, when it is not `SWEEP.from`.
 */
function sweepFrom(control         , from            = SWEEP.from)                                                                          {
  const box = control.getBoundingClientRect()
  const ended = from === 'center' && control.matches('[role="slider"]')
  const middle = { x: ended ? box.right - box.height / 2 : box.left + box.width / 2, y: box.top + box.height / 2 }
  let above = 0
  for (const marked of document.querySelectorAll('[data-sweep-above]')) above = Math.max(above, marked.getBoundingClientRect().bottom)
  /** The line the lean stays under: the bottom of what is marked above the control. */
  const over = above < middle.y ? above : 0
  const at = from === 'top' ? { x: middle.x, y: over } : from === 'bottom' ? { x: middle.x, y: innerHeight } : from === 'left' ? { x: 0, y: middle.y } : from === 'right' ? { x: innerWidth, y: middle.y } : middle
  // (A ring's lean ends short of that line. A side's is as wide as the screen is short, and is cut at the line.)
  const reach = from === 'center' && above < middle.y ? (middle.y - above) / GATHER.reach : Infinity
  const under = (ended && control.querySelector('[data-glass-slide="disc"]')) || control
  return { at, keep: control.closest('[data-sweep-keep]') ?? control, under, span: Math.min(innerWidth, innerHeight, reach), above: over, from }
}

/**
 * What a sweep makes the first time it plays, made ahead of it while the page is idle: the lean's
 * context, program and first picture of the page, and the wave's four programs (the band's one,
 * where the band is the look). Made as they are first needed they are made in the middle of the
 * gesture, a shader at a time, on frames in which the thumb is moving: the first pull of a slide
 * then stops twice, once as the thumb leaves and once as it arrives. `control` is what will be
 * pressed (the lean is warmed around it as `sweepFrom` gives it), `from` as `pullPage` takes it.
 * One step per idle period, so a press is never kept waiting for more than one. Returns what
 * stops it. `pullPage` calls it, `SWEEP.warm` ms after it is called itself (0: never).
 */
function warmSweep(control          , from            = SWEEP.from)             {
  if (typeof window === 'undefined') return () => {}
  let timer = 0
  let idle = 0
  let stopped = false
  const steps                 = [
    () => {
      if (!control?.isConnected) return
      const { at, keep, span, above } = sweepFrom(control, from)
      warmLean(at, { span: span ?? Math.min(innerWidth, innerHeight), keep, soft: roomOf(keep), above, skip: keep && ((element) => element === keep) })
    },
    () => void (SWEEP.look === 'wave' && waveOf() ? null : bandOf()),
  ]
  const next = () => {
    if (stopped) return
    // (Not under a sweep, a lean or a hidden page: those have, or need, what this would make.)
    const step = !playing && !pulled && canSweep() && getGlassEngine() ? steps.shift() : undefined
    if (!step) return
    try {
      step()
    } catch {}
    if (steps.length) later()
  }
  const later = () => {
    if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(next, { timeout: 2000 })
    else timer = window.setTimeout(next, 120)
  }
  later()
  return () => {
    stopped = true
    window.clearTimeout(timer)
    if (idle && typeof cancelIdleCallback === 'function') cancelIdleCallback(idle)
  }
}

/**
 * The page leans in as a slide is pulled, before its sweep: `SWEEP.drag` of the way by the end of
 * the track, back with the thumb when it is let go early. The `sweepPage` that the slide's
 * `onConfirm` calls takes the lean from where the slide left it. `slider` is the slide itself
 * (`role="slider"`): how far along it is, is read from its `aria-valuenow`. `from` is where the
 * band will come from, when it is not `SWEEP.from`. Returns what stops it. Nothing leans where no
 * sweep would play. What the lean and the sweep make the first time is made ahead, once the page
 * has been there for `SWEEP.warm` ms (see `warmSweep`): a press before that makes it as it goes.
 */
function pullPage(slider         , from            = SWEEP.from)             {
  /** A finger or a key is down on the slide. */
  let down = false
  let watching = false
  let mine                = null
  let rest = () => {}
  let unwarm = () => {}
  const warming = typeof window !== 'undefined' && SWEEP.warm > 0 ? window.setTimeout(() => void (unwarm = warmSweep(slider, from)), SWEEP.warm) : 0
  const cool = () => {
    window.clearTimeout(warming)
    unwarm()
  }
  const drop = () => {
    if (mine && pulled === mine) {
      pulled = null
      mine.lean.end()
    }
    mine = null
  }
  const step = () => {
    // The sweep has taken the lean: it is no longer this one's to move.
    if (mine && pulled !== mine) mine = null
    else {
      const along = clamp(Number(slider.getAttribute('aria-valuenow')) / 100 || 0)
      // The picture of the page is taken as the thumb first moves, not on the press.
      if (!mine && along > 0 && SWEEP.drag > 0) {
        const { at, keep, span, above } = sweepFrom(slider, from)
        const lean = leanAround(at, span, keep, above)
        if (lean) mine = pulled = { lean, gather: 0, haze: 0 }
        else down = false
      }
      // Let go and back at the start, or ended on the way by a scroll: the page is the page again.
      if (mine && ((along <= 0 && !down) || !mine.lean.canvas.isConnected)) {
        drop()
        down = false
      }
      if (mine) {
        const k = along ** Math.max(0.05, SWEEP.dragCurve)
        mine.gather = SWEEP.drag * k
        mine.haze = SWEEP.dragHaze * k
        mine.lean.lean(mine.gather, mine.haze)
        return true
      }
      if (down) return true
    }
    return (watching = false)
  }
  const press = () => {
    down = true
    cool()
    if (watching || !canSweep() || playing) return
    const engine = getGlassEngine()
    if (!engine) return
    watching = true
    rest = engine.drive(step)
  }
  const lift = () => void (down = false)
  const on = ['pointerdown', 'keydown']
  const off = ['pointerup', 'pointercancel', 'keyup', 'blur']
  for (const type of on) slider.addEventListener(type, press)
  for (const type of off) slider.addEventListener(type, lift)
  return () => {
    for (const type of on) slider.removeEventListener(type, press)
    for (const type of off) slider.removeEventListener(type, lift)
    cool()
    rest()
    drop()
  }
}

return {sweepPage,sweepFrom,warmSweep};
})();
window.profileWave={sweepPage,sweepFrom,warmSweep};
})();
