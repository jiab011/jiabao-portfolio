/* A · Personal archive. The two display sizes share the same source page. */
'use strict';
window.createGallery = function createGallery({t,button,icon,honors}){
 const awardTitle=t('荣誉奖项','Honors'),lifeTitle=t('生活瞬间','Beyond research');
 const groupNames=[t('全部','All'),t('学业与竞赛','Academic'),t('校园工作','Leadership'),t('志愿实践','Service')];
 const certs=[
  ['graduate-leader',t('优秀研究生干部','Outstanding Graduate Student Leader'),t('河北农业大学 · 2025–2026 学年','Hebei Agricultural University · 2025–26'),'2026.12',2],
  ['scholarship-latest',t('2026学年一等学业奖学金','First-Class Academic Scholarship (2026)'),t('河北农业大学 · 一等奖学金获奖证明','Hebei Agricultural University · Scholarship confirmation'),'2026.11',1],
  [...honors[0],1],
  [...honors[1],1],
  [...honors[2],1],
  ['project',t('省级精品项目（二等奖）','Second Prize, Hebei Student Projects'),t('河北省高校学生会组织“我为同学做实事”项目交流展示活动 · 研途·学术启航计划，核心成员','Hebei student union service showcase · Core team member, Academic Launch Program'),'2025.10',1],
  ['presidium',t('校研究生会主席团成员聘书','Graduate Student Union Presidium Appointment'),t('共青团河北农业大学委员会 · 聘期 2025.09 – 2026.09','Hebei Agricultural University · Sep 2025 – Sep 2026'),'2025.09',2],
  ['chair',t('院研究生会执行主席聘书','Executive Chair Appointment'),t('河北农业大学信息科学与技术学院研究生会 · 聘期一年','Graduate Student Union, College of Information Science & Technology · One-year term'),'2025.09',2],
  [...honors[3],3],
  ['cadre',t('优秀共青团干部','Outstanding Youth League Officer'),t('河北农业大学 · 2024–2025 学年','Hebei Agricultural University · 2024–25'),'2025.04',2],
  ['baoding-merit',t('保定马拉松优秀志愿者','Outstanding Marathon Volunteer'),t('2025 保定马拉松 · 优秀志愿者荣誉证书','Baoding Marathon · Outstanding Volunteer Award'),'2025.04',3],
  [...honors[4],2],
  ['action',t('“大学生在行动”志愿者','College Students in Action'),t('中国环境科学学会 · 2025 年度“大学生在行动”','Chinese Society for Environmental Sciences · Volunteer certificate'),'2025.11',3],
  ['charity',t('公益未来大学生集训营结营证书','Charity Future Camp Completion'),t('中国乡村发展基金会 · 2025 公益未来大学生集训营','China Foundation for Rural Development · Charity Future University Camp'),'2025.08',3],
  ['baoding',t('保定马拉松志愿服务证书','Baoding Marathon Volunteer Service'),t('2025 保定马拉松 · 赛事志愿服务','Baoding Marathon · Event volunteer'),'2025.04',3],
  ['photography',t('“我与祖国同框”摄影类三等奖','Third Prize in Photography'),t('河北农业大学 · 摄影作品《夜拍橘子洲头与天安门广场》','Hebei Agricultural University · Night views of Orange Isle and Tiananmen Square'),'2024.11',1],
  ['training',t('秋季骨干培训优秀学员','Outstanding Trainee'),t('河北农业大学第 30 届研究生会 · 秋季骨干系统培训工程','30th Graduate Student Union · Fall leadership training program'),'2024.11',2],
  ['xiongan',t('雄安马拉松志愿者证书','Xiong’an Marathon Volunteer'),t('2024 中国人保雄安马拉松 · 赛事志愿服务','2024 PICC Xiong’an Marathon · Event volunteer'),'2024.04',3],
  ['instructor',t('最美军训教官','Outstanding Training Instructor'),t('河北农业大学学生处 · 2019 年军训','Student Affairs Office, Hebei Agricultural University · 2019 student training'),'2019.09',2]
 ];
 const shots=[
  ['closing',t('公益未来集训营 · 结营演讲','Closing speech at Charity Future Camp')],
  ['delegate',t('研究生代表大会','Graduate Student Congress')],
  ['volunteer',t('保定马拉松 · 志愿服务','Volunteering at the Baoding Marathon')],
  ['torch',t('火炬留影','A moment with the torch')],
  ['welcome',t('2025 开学第一课 · 经验分享','Welcoming the 2025 class')],
  ['report',t('“我为同学做实事”项目汇报','Presenting our student service project')],
  ['team',t('公益未来集训营 · 合影','Charity Future Camp group photo')],
  ['keynote',t('2026 开学第一课 · 代表发言','Speaking to the 2026 class')],
  ['workshop',t('公益未来集训营 · 交流分享','Sharing ideas at Charity Future Camp')],
  ['congress',t('学生代表大会 · 会后合影','At the Student Congress')],
  ['seminar',t('主题团日活动','Leading a student group meeting')],
  ['coaching',t('担任军训教官','Working as an instructor')],
  ['guard',t('国旗护卫队 · 退役留念','Farewell to the flag guard team')]
 ];
 const featured=certs.filter(([key])=>['graduate-leader','scholarship-latest','presidium','ai'].includes(key));
 const cvLink='<button type="button" data-all-awards>'+t('查看全部 '+certs.length+' 项','View all '+certs.length)+' '+icon('right')+'</button>';
 const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
 const imgPath=(life,key,small=false)=>'assets/'+(life?'life/':'honors/')+key+(small?'-sm':'')+'.webp';
 const portraitCert=new Set(['project','action','xiongan','baoding','baoding-merit']);
 const heart='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.7C10.7 19.7 2.7 14 2.7 8.5A5.35 5.35 0 0 1 12 5a5.35 5.35 0 0 1 9.3 3.5c0 5.5-8 11.2-9.3 12.2Z"/></svg>';
 function controls(id,label){
  return `<div class="rail-tools" data-rail="${id}">
   ${button('data-stream aria-controls="'+id+'"','pause',t('暂停照片','Pause photos'))}
   ${button('data-shift="-1" aria-controls="'+id+'"','left',t('向左滑动','Previous'))}
   <div class="scrubber">
    <div class="rail-dots" aria-hidden="true">${shots.map(()=>'<i></i>').join('')}</div>
    <input type="range" min="0" max="1" step="1" value="0" aria-label="${label}" aria-controls="${id}">
   </div>
   ${button('data-shift="1" aria-controls="'+id+'"','right',t('向右滑动','Next'))}
  </div>`
 }
 const coverLimit=8;
 const more=open=>open?t('收起','Show less')+icon('minus'):t('查看全部 '+certs.length+' 项','All '+certs.length+' credentials')+icon('plus');
 function awards(){
  return `<section id="awards" class="awards content-section" aria-labelledby="honors-heading"><div class="wrap">
   <div class="section-title">
    <h2 id="honors-heading">${awardTitle}</h2>
    <div class="category-filter" role="group" aria-label="${t('筛选荣誉奖项','Filter honors')}">
     ${groupNames.map((g,i)=>`<button data-group="${i}" aria-pressed="${i===0}" aria-controls="archive">${g}<small>${i?certs.filter(x=>x[4]===i).length:certs.length}</small></button>`).join('')}
    </div>
   </div>
   <div class="honor-list" id="archive">
    ${certs.map(([key,title,detail,date,group],i)=>`<button class="honor" data-award="${i}" aria-label="${title} · ${date}" aria-haspopup="dialog" ${i>=coverLimit?'hidden':''}>
      <span class="cert-wrap ${portraitCert.has(key)?'upright':''}"><img src="${imgPath(false,key,true)}" alt="" loading="lazy" decoding="async"><span class="cert-open">${icon('expand')}</span></span>
      <span class="honor-info"><strong>${title}</strong><span>${date} <i></i> ${groupNames[group]}</span></span>
    </button>`).join('')}
   </div>
   <div class="extend-archive"><button class="archive-more" data-more="awards" aria-controls="archive" aria-expanded="false">${more(false)}</button></div>
  </div></section>`
 }
 function photos(){
  return `<section id="life" class="life content-section" aria-labelledby="life-heading"><div class="wrap">
   <div class="section-title"><h2 id="life-heading">${lifeTitle}</h2><span>${t(shots.length+' 张照片',shots.length+' photos')}</span></div></div>
   <div class="photo-window"><div id="gallery" class="wrap photo-grid" role="group" aria-label="${lifeTitle}">
    ${shots.map(([key,caption],i)=>`<div class="moment ${key}">
     <button type="button" data-photo="${i}" class="photo-open" aria-label="${caption}" aria-haspopup="dialog">
      <img src="${imgPath(true,key,true)}" alt="" loading="eager" decoding="async" draggable="false">
      <span class="photo-caption">${caption}</span><span class="view-photo">${icon('expand')}</span>
     </button>
     <button type="button" data-like="${i}" class="like-photo" aria-label="${t('点赞','Like')} · ${caption}" aria-pressed="false">${heart}</button>
    </div>`).join('')}
   </div></div>${controls('gallery',lifeTitle)}
   <aside class="like-toast" data-glass-skip hidden>
    <span class="toast-mark">${heart}</span>
    <div role="status" aria-live="polite" aria-atomic="true"><strong></strong><p></p></div>
    <button type="button" data-undo-like>${t('撤销','Undo')}</button>
   </aside>
  </section>`
 }
 // Like feedback stays in this page. No account, network request or browser permission.
 function bindLikes(){
  const notice=$('.like-toast'),undo=notice.querySelector('button'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const phrases=[
   [t('感谢您的点赞','Thanks for the like!'),t('请更多地了解我吧。','Get to know me a little better.')],
   [t('谢谢你的鼓励','Thanks for the encouragement!'),t('这张照片，我也很喜欢。','This is one of my favorites, too.')],
   [t('收到一颗心','A little love received'),t('很高兴和你分享这一刻。','I’m glad I could share this moment with you.')],
   [t('谢谢你停下来看看','Thanks for stopping by'),t('还有几段学生时代的故事，等你翻看。','There are more campus memories to explore.')],
   [t('谢谢你的喜欢','Thank you!'),t('看完照片，也欢迎来看看我的研究。','You’re welcome to explore my research, too.')]
  ];
  let index=0,current=null,timer,flight,release;
  function close(){
   clearTimeout(timer);flight?.cancel();release?.();
   release=null;current=null;notice.hidden=true
  }
  function dismissLater(){
   clearTimeout(timer);
   if(notice.matches(':hover')||notice.contains(document.activeElement))return;
   timer=setTimeout(()=>{
    if(motion.matches){close();return}
    flight=notice.animate([{opacity:1},{opacity:0,transform:'translateY(-12px) scale(.96)'}],{duration:210,easing:'ease-in',fill:'forwards'});
    flight.onfinish=close
   },4100)
  }
  function notify(btn){
   close();
   current=btn;
   const [headline,body]=phrases[index++%phrases.length];
   notice.hidden=false;
   const r=notice.getBoundingClientRect();
   if(!motion.matches){
    try{release=window.gatherNotification?.({x:r.left+r.width*.56,y:r.top+r.height*.5},{span:365,haze:21})}
    catch{ /* The notification works without GPU acceleration. */ }
    flight=notice.animate([
     {opacity:0,transform:'translateY(-13px) scale(.8)'},
     {opacity:1,transform:'translateY(2px) scale(1.025)',offset:.64},
     {opacity:1,transform:'translateY(-1px) scale(.996)',offset:.86},
     {opacity:1,transform:'none'}
    ],{delay:release?153:0,duration:520,easing:'cubic-bezier(.21,.72,.34,1)',fill:'backwards'})
   }
   notice.querySelector('strong').textContent=headline;
   notice.querySelector('p').textContent=body;
   dismissLater()
  }
  function set(btn,on){
   btn.setAttribute('aria-pressed',String(on));
   if(!motion.matches)btn.firstElementChild.animate(
    [{transform:'scale(.73)'},{transform:'scale(1.28)',offset:.46},{transform:'scale(1)'}],
    {duration:390,easing:'cubic-bezier(.24,.72,.32,1)'})
  }
  $('#gallery').addEventListener('click',e=>{
   const btn=e.target.closest('[data-like]');if(!btn)return;
   const liked=btn.getAttribute('aria-pressed')!=='true';
   set(btn,liked);
   if(liked)notify(btn);
   else if(btn===current)close()
  });
  undo.addEventListener('click',e=>{
   if(current){set(current,false);if(e.detail===0)current.focus({preventScroll:true})}
   close()
  });
  notice.addEventListener('pointerenter',()=>clearTimeout(timer));
  notice.addEventListener('pointerleave',dismissLater);
  notice.addEventListener('focusin',()=>clearTimeout(timer));
  notice.addEventListener('focusout',()=>queueMicrotask(()=>{if(current)dismissLater()}));
  document.addEventListener('keydown',e=>{if(current&&e.key==='Escape')close()});
  new MutationObserver(()=>{if(current&&($('#life').hidden||document.body.classList.contains('tracking')))close()})
   .observe(document.body,{attributes:true,attributeFilter:['data-page','class']});
 }
 function bind({lightbox,detail,openPublic}){
  bindLikes();
  let filter=0,expanded=false,life=false,position=0,touch=null;
  const allAwards=$$('[data-award]');
  const expandAwards=$('[data-more="awards"]');
  window.momentStream($('#gallery'),icon,[t('播放照片','Play photos'),t('暂停照片','Pause photos')]);
  const indexes=()=>life?shots.map((_,i)=>i):certs.map((_,i)=>i).filter(i=>!filter||certs[i][4]===filter);
  function updateGrid(){
    $$('[data-group]').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.group===filter)));
    allAwards.forEach((btn,i)=>{btn.hidden=filter!==0?certs[i][4]!==filter:!expanded&&i>=coverLimit});
    expandAwards.parentElement.hidden=!!filter;
    expandAwards.setAttribute('aria-expanded',String(expanded));
    expandAwards.innerHTML=more(expanded);
  }
  function show(i){
    const list=indexes();
    position=(i+list.length)%list.length;
    const [key,title,source,date]=(life?shots:certs)[list[position]];
    const label=life?lifeTitle:awardTitle;
    const prev=button('data-step="-1"','left',t('上一张','Previous'));
    const next=button('data-step="1"','right',t('下一张','Next'));
    const nav='<div class="picker">'+prev+'<span aria-live="polite">'+(position+1)+' / '+list.length+'</span>'+next+'</div>';
    const desc=life?'':'<p>'+source+' · '+date+'</p>';
    lightbox(label,`<figure class="gallery-slide">
      <div class="media-frame"><img src="${imgPath(life,key)}" alt="${title}"></div>
      <figcaption class="cert-desc"><h3>${title}</h3>${desc}</figcaption>
    </figure>`,nav,'media-dialog '+(life?'photo-dialog':'cert-dialog'));
  }
  function active(){return detail.open&&detail.classList.contains('media-dialog')}
  function step(by){
    show(position+by);
    detail.querySelector('[data-step="'+by+'"]').focus({preventScroll:true});
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    const d=btn.dataset;
    if('group' in d){
     filter=Number(d.group);expanded=false;
     updateGrid();
    }
    if('allAwards' in d){
     detail.close();filter=0;expanded=true;updateGrid();openPublic('#awards');
     requestAnimationFrame(()=>{$('#awards').scrollIntoView({block:'start'});$('[data-group="0"]').focus({preventScroll:true})});
    }
    if(d.more==='awards'){
     expanded=!expanded;updateGrid();
     if(!expanded)$('#awards').scrollIntoView({block:'start'});
     else if(e.detail===0)allAwards[coverLimit].focus();
    }
    if('award' in d||'photo' in d){
      life='photo' in d;
      show(indexes().indexOf(Number(life?d.photo:d.award)));
    }
    if('step' in d&&active())step(Number(d.step));
  });
  detail.addEventListener('keydown',e=>{
    if(!active()||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();step(e.key==='ArrowLeft'?-1:1);
  });
  detail.addEventListener('touchstart',e=>{
   touch=active()&&e.touches.length===1&&e.target.closest('.media-frame')?e.touches[0]:null;
  },{passive:true});
  detail.addEventListener('touchend',e=>{
   if(!touch||!active())return;
   const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY;
   touch=null;
   if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.6)step(x<0?1:-1);
  },{passive:true});
  detail.addEventListener('touchcancel',()=>{touch=null});
 }
 return {lifeTitle,awards,photos,bind,cvLink,featured};
};
