// The server alone grants access. Keep only the current view in memory.
window.startAccount=({t,icon,button,lightbox,detail,menu,tree,showPublic})=>{

 const $=(s,scope=document)=>scope.querySelector(s);
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const local=location.protocol==='file:',access=$('#access'),body=document.body;
 const blank=()=>({owner:false,papers:[]});
 const label=t('我的投递记录','Applications'),login=t('登录','Log in'),signOut=t('退出','Log out');
 const now=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,16);
 const stamp=s=>s.replace('T',' ').replaceAll('-','.');
 const appHash='#applications';
 const path=location.pathname+location.search;
 const invite=/^#activate=([\w-]{43})$/.exec(location.hash)?.[1];
 const startLogin=location.hash==='#login';
 if(invite||startLogin)history.replaceState(null,'',path);
 const ledger=document.createElement('section');
 ledger.id='ledger';ledger.hidden=true;ledger.setAttribute('aria-label',label);
 $('footer').before(ledger);
 let state=blank(),records=[],timer,serial=0,loadId=0,resumeTree=false,filter='all',query='';
 let channel;
 if(!local&&'BroadcastChannel' in window)channel=new BroadcastChannel('jb-auth');
 const errors={
  credentials:t('密码不正确，请重试。','Incorrect password. Please try again.'),
  login:t('登录已过期，请重新登录。','Session expired. Please log in again.'),
  invite:t('设密链接已失效。如果已设置密码，请直接登录。','This link is no longer valid. If you already set a password, log in.'),
  length:t('密码长度须为 12 至 128 位。','Use 12 to 128 characters.'),
  later:t('尝试次数过多，请稍后重试。','Too many attempts. Please try again later.'),
  conflict:t('内容已在别处更新，请刷新后再编辑。','Changed elsewhere. Reload before editing.'),
  invalid:t('请检查必填项、时间和网址。','Check required fields, dates and URLs.'),
  csrf:t('登录状态有变化，请刷新页面。','Session changed. Please reload.'),
  size:t('文件过大，PDF 上限为 32 MB。','PDF files must be 32 MB or smaller.'),
  pdf:t('请上传有效的 PDF 文件。','Please choose a valid PDF file.')
 };
 const message=e=>errors[e.message]||t('暂时无法连接个人主页服务，请确认服务已启动，再重试。','Cannot reach the site service. Please try again.');
 async function api(route,method='GET',payload,version){
  const headers={};
  if(method!=='GET'){
   headers['X-JB-Request']='1';
   if(state.csrf)headers['X-JB-CSRF']=state.csrf;
   if(version)headers['If-Match']=String(version);
   if(payload instanceof File)headers['Content-Type']='application/pdf';
   else if(payload!==undefined){headers['Content-Type']='application/json';payload=JSON.stringify(payload)}
  }
  const res=await fetch('/api/'+route,{method,headers,body:payload,mode:'same-origin',cache:'no-store',credentials:'same-origin',redirect:'error'});
  const data=await res.json();
  if(!res.ok){
   if(data.error==='login'&&state.owner){apply(blank());credentials(false,errors.login)}
   throw Error(data.error)
  }
  return data
 }
 function apply(next){
  serial++;const wasOwner=state.owner;
  clearTimeout(timer);state=next;
  refreshPaperLinks();
  access.textContent=state.owner?signOut:login;
  body.classList.toggle('is-owner',state.owner);
  if(state.owner){
   if(!$('#records-link')){
    const link=document.createElement('button');
    link.id='records-link';link.textContent=label;link.onclick=()=>{menu(false);if(ledger.hidden){history.pushState(null,'',appHash);enter()}};
    $('nav').append(link);
   }
   timer=setTimeout(verify,Math.max(1000,state.expires-Date.now()+200));
  }else{
   $('#records-link')?.remove();
   if(wasOwner&&detail.matches('.editor-dialog,.paper-dialog')&&detail.open)detail.close();
   if(!ledger.hidden)leave();
   if(location.hash===appHash)history.replaceState(null,'',path);
   records=[];query='';filter='all';loadId++;ledger.replaceChildren()
  }
  const box=$('#paper-access');if(box&&detail.open)paper(Number(box.dataset.id))
 }
 async function verify(){
  const request=serial;
  try{
   const s=await api('session');if(request!==serial)return;
   if(!s.owner&&state.owner){apply(s);return}
   if(s.owner||!state.owner)apply(s)
  }catch{if(request===serial&&state.owner)apply(blank())}
 }
 function credentials(setup=false,note=''){
  if(local){
   lightbox(login,`<div class="auth-body"><h2>${t('打开本机主页','Open local site')}</h2><p>${t('登录和投递记录需要本机服务。请运行「个人主页服务」里的「启动主页.cmd」，再点击下方按钮。首次使用请先打开 private 文件夹中的「首次设密.html」。','Run 启动主页.cmd in 个人主页服务, then open the local site. For first use, open private/首次设密.html to set your password.')}</p>
   <a class="primary" href="http://127.0.0.1:4371/#login">${t('前往登录','Continue to login')} ${icon('upRight')}</a></div>`,'','auth-dialog');return
  }
  const title=setup?t('设置登录密码','Set a password'):t('个人登录','Owner login');
  lightbox(title,`<form class="auth-body" id="sign-in">
    <img src="assets/headshot.jpg" alt=""><h2>${setup?t('首次设置','First sign-in'):'Jiabao Li'}</h2>
    <p>${setup?t('请设置 12 至 128 位的密码，完成后此链接将失效。','Use 12–128 characters. This link can only be used once.'):t('仅供主页本人使用','Only the site owner can sign in')}</p>
    <input type="text" hidden value="Jiabao Li" autocomplete="username">
    <label>${t('密码','Password')}<input type="password" required name="password" minlength="12" maxlength="128" autocomplete="${setup?'new':'current'}-password"></label>
    ${setup?`<label>${t('确认密码','Confirm password')}<input type="password" required name="confirm" minlength="12" maxlength="128" autocomplete="new-password"></label>`:''}
    <div class="form-error" role="alert">${escape(note)}</div>
    <button class="primary" type="submit">${setup?t('设密并登录','Set password and sign in'):login}${icon('arrow')}</button>
   </form>`,'','auth-dialog');
  const form=$('#sign-in'),err=$('.form-error',form),submit=$('button',form);
  form.elements.password.focus({preventScroll:true});
  form.onsubmit=async e=>{
   e.preventDefault();const password=form.elements.password.value;
   if(setup&&form.elements.confirm.value!==password){err.textContent=t('两次输入的密码不一致。','Passwords do not match.');return}
   submit.disabled=true;err.textContent='';
   try{
    const s=await api(setup?'activate':'login','POST',setup?{password,invite}:{password});
    apply(s);channel?.postMessage('check');
    if(detail.open&&form.isConnected){detail.close();history.pushState(null,'',appHash);enter()}
   }catch(e){err.textContent=message(e);submit.disabled=false}
  }
 }
 access.onclick=async()=>{
  if(!state.owner){credentials();return}
  access.disabled=true;
  try{await api('logout','POST');apply(blank());channel?.postMessage('out')}
  catch(e){if(state.owner){apply(blank());alert(t('已隐藏记录，但未确认服务器退出。请关闭浏览器并在服务恢复后重新退出。','Records hidden. Sign-out was not confirmed. Please retry once the service is back.'))}}
  finally{access.disabled=false}
 };
 detail.addEventListener('close',()=>{
  if(!detail.open&&detail.matches('.auth-dialog,.editor-dialog,.paper-dialog'))$('.inner',detail).replaceChildren()
 });
 // The file preview lives two directories below the supplied desktop originals.
 // The HTTP site only uses documents available in the current server session.
 const originals=["融合几何先验与多阶段级联的树木点云枝干精细分割.pdf","融合层次聚类与自适应轮廓提取的树木骨架提取研究.pdf","HSC-GeoNet.pdf"];
 function paperURL(n){
  if(local)return '../papers/'+encodeURIComponent(originals[n-1]);
  return state.papers.some(p=>p.id===n)?'/api/papers/'+n:''
 }
 function refreshPaperLinks(){
  document.querySelectorAll('[data-pdf]').forEach(link=>{
   const href=paperURL(Number(link.dataset.pdf));
   if(href)link.setAttribute('href',href);else link.removeAttribute('href');
   link.hidden=!href
  })
 }
 if(local)refreshPaperLinks();
 function paper(n){
  const box=$('#paper-access');
  if(!box||Number(box.dataset.id)!==n)return;
  const doc=state.papers.find(p=>p.id===n),published=doc?.published===1,href=paperURL(n);
  box.innerHTML=`<div class="doc-row">
   ${href?`<a class="primary small" target="_blank" rel="noopener noreferrer" href="${href}">${t('阅读原文','Read paper')} · PDF ${icon('upRight')}</a>`:`<span>${t('论文全文暂未公开','Full text not yet public')}</span>`}
   ${state.owner?`<input type="file" hidden accept="application/pdf,.pdf"><button data-upload>${doc?t('替换 PDF','Replace PDF'):t('上传 PDF','Upload PDF')}</button>
    ${doc?`<button data-publish>${published?t('取消公开','Make private'):t('公开原文','Make public')}</button><button class="discard" data-remove>${t('移除','Remove')}</button>`:''}`:''}
  </div>${state.owner?`<small>${published?t('所有访客均可阅读。替换后会恢复为私密。','Public. Replacing the PDF will make it private.'):t('仅本人可见。上传上限 32 MB，需单独确认公开。','Private until shared. PDF limit 32 MB.')}</small><div class="form-error" role="alert"></div>`:''}`;
  if(!state.owner)return;
  const input=$('input',box),err=$('.form-error',box);
  async function change(method,payload){
   box.querySelectorAll('button').forEach(b=>b.disabled=true);err.textContent='';
   const csrf=state.csrf;
   try{const next=await api('papers/'+n,method,payload,doc?.version);if(state.csrf===csrf)apply(next)}
   catch(e){err.textContent=message(e);box.querySelectorAll('button').forEach(b=>b.disabled=false)}
  }
  $('[data-upload]',box).onclick=()=>input.click();
  input.onchange=()=>{
   const f=input.files[0];input.value='';if(!f)return;
   if(f.size>32*1024*1024){err.textContent=errors.size;return}
   if(doc&&!confirm(t('替换现有原文？新版上传后仅本人可见。','Replace the existing paper? The new file will be private.')))return;
   change('PUT',f)
  };
  if(doc){
   $('[data-publish]',box).onclick=()=>{
    if(published||confirm(t('确认已获得全文公开许可，并允许所有访客阅读和下载此 PDF？','Do you have permission to share this file and want all visitors to read and download it?')))change('PATCH',{published:!published})
   };
   $('[data-remove]',box).onclick=()=>{if(confirm(t('从主页服务移除此 PDF？','Remove this PDF from the site?')))change('DELETE')}
  }
 }
 const stages={sent:t('已投递','Applied'),review:t('简历筛选','Screening'),exam:t('笔试','Test'),first:t('一面','Round 1'),second:t('二面','Round 2'),final:t('终面','Final round'),offer:t('收到录用通知','Offer'),other:t('其他','Other')};
 const statuses={active:t('进行中','In progress'),closed:t('已结束','Closed')};
 const results={'':t('未标注','Unspecified'),accepted:t('已录用','Accepted'),rejected:t('未通过','Rejected'),withdrawn:t('主动放弃','Withdrew'),other:t('其他','Other')};
 const milestones={examAt:t('笔试','Test'),firstAt:t('一面','Round 1'),secondAt:t('二面','Round 2'),finalAt:t('终面','Final round'),followAt:t('下次跟进','Follow-up')};
 const add=t('新增投递','Add application'),back=t('返回主页','Back to profile');
 function schedule(item){
  if(item.status!=='active')return [];
  const time=now();
  return [...Object.entries(milestones).map(([key,label])=>({at:item[key],label})),...item.extra].filter(m=>m.at&&m.at>=time).sort((a,b)=>a.at.localeCompare(b.at))
 }
 async function refresh(){
  const id=++loadId;
  try{
   const data=await api('applications');
   if(id!==loadId||!state.owner||ledger.hidden)return;
   records=data.items.sort((a,b)=>b.appliedAt.localeCompare(a.appliedAt));render();
  }catch(e){
   if(id===loadId&&!ledger.hidden){
    $('#results').innerHTML=`<div class="ledger-empty"><p>${message(e)}</p><button id="retry" class="primary small">${t('重试','Retry')}</button></div>`;
    $('#retry').onclick=refresh
   }
  }
 }
 function render(){
  const upcoming=records.flatMap(r=>schedule(r).map(m=>({...m,company:r.company,id:r.id}))).sort((a,b)=>a.at.localeCompare(b.at))[0];
  const next=$('#next-action');
  next.hidden=!upcoming;
  if(upcoming){
   next.innerHTML=`<span>${t('最近安排','Coming up')}</span><b>${escape(upcoming.company)} · ${escape(upcoming.label)}</b><time>${stamp(upcoming.at)}</time>${icon('right')}`;
   next.onclick=()=>edit(records.find(r=>r.id===upcoming.id))
  }else next.replaceChildren();
  ledger.querySelectorAll('[data-filter]').forEach(b=>{
   const value=b.dataset.filter;
   b.setAttribute('aria-pressed',String(value===filter));
   $('span',b).textContent=records.filter(r=>value==='all'||value===r.status).length
  });
  const q=query.trim().toLowerCase();
  const visible=records.filter(r=>(filter==='all'||filter===r.status)&&[r.company,r.role,r.city,r.source].join(' ').toLowerCase().includes(q));
  const table=$('#results');
  if(!visible.length){
   table.innerHTML=`<div class="ledger-empty"><span>${icon('resume')}</span><h2>${records.length?t('没有符合条件的记录','No matching applications'):t('还没有投递记录','No applications yet')}</h2>
    <p>${records.length?t('换一个关键词或状态试试。','Try another search or status.'):t('先记下单位、岗位和投递时间，笔试与面试安排可以稍后补充。','Start with the employer, role and application date. Add interviews and tests later.')}</p>
    ${!records.length?`<button class="primary small" data-new>${icon('plus')}${t('记录第一份投递','Add the first application')}</button>`:''}</div>`;return
  }
  table.innerHTML=`<div class="record-head"><span>${t('单位与岗位','Employer & role')}</span><span>${t('投递时间','Applied')}</span><span>${t('当前进度','Stage')}</span><span>${t('下一步','Next step')}</span></div>`+visible.map(r=>{
   const n=schedule(r)[0],done=r.status==='closed';
   return `<button class="record" data-record="${r.id}"><span><strong>${escape(r.company)}</strong><small>${escape(r.role)}${r.city?' · '+escape(r.city):''}</small></span>
   <time>${stamp(r.appliedAt)}</time>
   <span><b class="status ${r.status}">${statuses[r.status]}</b><small>${done&&r.result?results[r.result]:stages[r.stage]}</small></span>
   <span>${n?escape(n.label)+'<small>'+stamp(n.at)+'</small>':done?'—':t('待安排','To schedule')}</span>${icon('right')}</button>`
  }).join('')
 }
 function enter(){
  if(!state.owner||!ledger.hidden)return;
  resumeTree=tree.auto;tree.spin(false);
  ledger.hidden=false;body.classList.add('tracking');menu(false);$('#records-link').setAttribute('aria-current','page');
  $('.lang').href=$('.lang').getAttribute('href').split('#')[0]+appHash;
  ledger.innerHTML=`<div class="wrap">
   <button id="back-home">${icon('left')}${back}</button>
   <div class="ledger-title"><h1 tabindex="-1">${label}</h1><button class="primary" data-new>${icon('plus')}${add}</button></div>
   <button id="next-action" hidden></button>
   <div class="ledger-bar">
    <div class="record-tabs" role="group" aria-label="${t('投递状态','Status')}">${Object.entries({all:t('全部','All'),...statuses}).map(([k,v])=>`<button data-filter="${k}" aria-pressed="${filter===k}">${v}<span>0</span></button>`).join('')}</div>
    <label class="lookup"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>
     <input type="search" autocomplete="off" value="${escape(query)}" aria-label="${t('搜索投递','Search applications')}" placeholder="${t('搜索单位、岗位或城市','Search employers, roles, cities')}"></label>
   </div>
   <div id="results" aria-live="polite"><div class="ledger-empty">${t('正在读取…','Loading…')}</div></div>
   <p class="ledger-note">${t('仅本人可见 · 所有时间均为北京时间','Private · All times are in Beijing time (UTC+8)')}</p></div>`;
  window.liquidTabs($('.record-tabs'));
  $('#back-home').onclick=()=>{history.pushState(null,'',path);leave()};
  $('.lookup input').oninput=e=>{query=e.target.value;render()};
  ledger.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.filter){filter=b.dataset.filter;render()}
   if('new' in b.dataset)edit();
   if(b.dataset.record)edit(records.find(r=>r.id===b.dataset.record))
  };
  scrollTo({top:0,behavior:'instant'});$('h1',ledger).focus({preventScroll:true});refresh()
 }
 function leave(anchor){
  if(ledger.hidden)return;
  if(detail.open)detail.close();
  loadId++;ledger.hidden=true;body.classList.remove('tracking');ledger.replaceChildren();records=[];
  $('#records-link')?.removeAttribute('aria-current');
  $('.lang').href=$('.lang').getAttribute('href').split('#')[0];
  showPublic(anchor||'#top');
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('main').animate([{opacity:.35,transform:'translateX(-35px)'},{opacity:1,transform:'none'}],{duration:425,easing:'cubic-bezier(.2,.7,.2,1)'});
  tree.render();if(resumeTree)tree.spin(true);dispatchEvent(new Event('scroll'))
 }
 $('header').addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(ledger.hidden||!link||e.ctrlKey||e.metaKey)return;
  e.preventDefault();const anchor=link.getAttribute('href');history.pushState(null,'',anchor);leave(anchor)
 });
 addEventListener('hashchange',()=>{
  if(location.hash==='#login'){
   history.replaceState(null,'',path);
   if(state.owner){history.replaceState(null,'',appHash);enter()}else credentials();
  }else if(location.hash===appHash&&state.owner)enter();else if(location.hash!==appHash)leave(location.hash)
 });
 function edit(existing){
  const r=existing||{appliedAt:now(),status:'active',stage:'sent',result:'',extra:[]};
  const field=(name,label,type='text',required=false,max=180)=>`<label>${label}${required?' *':''}<input name="${name}" type="${type}" maxlength="${max}" ${required?'required':''} value="${escape(r[name])}"></label>`;
  const area=(name,label)=>`<label>${label}<textarea rows="4" name="${name}" maxlength="12000">${escape(r[name])}</textarea></label>`;
  const select=(name,label,options)=>`<label>${label}<select name="${name}">${Object.entries(options).map(([k,v])=>`<option value="${k}" ${r[name]===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
  const extra=(m={})=>`<div class="extra-date"><label>${t('环节名称','Step')}<input maxlength="90" required value="${escape(m.label)}" placeholder="${t('例如，体检','e.g. Onboarding')}"></label><label>${t('时间','Date and time')}<input type="datetime-local" required value="${escape(m.at)}"></label>${button('data-drop','minus',t('移除环节','Remove step'))}</div>`;
  lightbox(existing?t('编辑投递','Edit application'):add,`<form class="editor" autocomplete="off">
   <div class="edit-grid">
    ${field('company',t('单位','Employer'),'text',true,160)}${field('role',t('岗位','Position'),'text',true,160)}
    ${field('appliedAt',t('投递时间（北京时间）','Applied (UTC+8)'),'datetime-local',true)}${field('city',t('工作地点','Location'))}
    ${select('status',t('状态','Status'),statuses)}${select('stage',t('招聘阶段','Stage'),stages)}
    ${select('result',t('最终结果','Outcome'),results)}
   </div>
   <h3>${t('岗位信息','Job details')}</h3>
   <div class="edit-grid">${area('duties',t('岗位职责','Responsibilities'))}${area('requirements',t('岗位要求','Requirements'))}</div>
   <h3>${t('笔试与面试','Tests & interviews')} <small>${t('北京时间','UTC+8')}</small></h3>
   <div class="edit-grid">${Object.entries(milestones).map(([key,value])=>field(key,value+t('时间',' date'),'datetime-local')).join('')}</div>
   <div id="extra-dates">${r.extra.map(extra).join('')}</div>
   <button type="button" id="extra-add">${icon('plus')}${t('添加其他环节','Add another step')}</button>
   <h3>${t('投递渠道与备注','Details & notes')}</h3>
   <div class="edit-grid">${field('source',t('投递渠道','Source'))}${field('contact',t('联系人及联系方式','Contact'))}</div>
   ${field('url',t('岗位链接','Posting URL'),'url',false,1500)}
   ${area('notes',t('备注','Notes'))}
   <div class="editor-foot"><div class="form-error" role="alert"></div>
    ${existing?`<button type="button" class="discard" id="delete-app">${t('删除记录','Delete')}</button>`:''}
    <button type="button" data-close>${t('取消','Cancel')}</button>
    <button type="submit" class="primary small">${t('保存','Save')}</button>
   </div></form>`,'','editor-dialog');
  const form=$('.editor',detail),err=$('.form-error',form),more=$('#extra-add'),dates=$('#extra-dates');
  const toggle=()=>form.elements.result.parentElement.hidden=form.elements.status.value!=='closed';
  toggle();form.elements.status.onchange=toggle;
  const limit=()=>more.hidden=dates.children.length>=20;
  more.onclick=()=>{dates.insertAdjacentHTML('beforeend',extra());$('input',dates.lastElementChild).focus();limit()};limit();
  dates.onclick=e=>{const b=e.target.closest('[data-drop]');if(b){b.closest('.extra-date').remove();limit()}};
  async function save(del){
   const data=Object.fromEntries(new FormData(form));
   data.extra=[...dates.children].map(row=>{const [label,at]=row.querySelectorAll('input');return {label:label.value,at:at.value}});
   err.textContent='';
   const csrf=state.csrf;
   form.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{
    await api('applications'+(existing?'/'+r.id:''),del?'DELETE':existing?'PUT':'POST',del?undefined:data,r.version);
    if(state.csrf!==csrf||ledger.hidden)return;
    if(detail.open&&form.isConnected)detail.close();
    if(!del){filter='all';query='';$('.lookup input').value=''}
    await refresh()
   }catch(e){err.textContent=message(e);form.querySelectorAll('button').forEach(b=>b.disabled=false)}
  }
  form.onsubmit=e=>{e.preventDefault();save(false)};
  if(existing)$('#delete-app').onclick=()=>{if(confirm(t('永久删除这条投递记录？','Permanently delete this application?')))save(true)};
  if(!existing)form.elements.company.focus({preventScroll:true})
 }
 if(!local){
  if(channel)channel.onmessage=e=>{if(e.data==='out')apply(blank());else verify()};
  addEventListener('pageshow',e=>{if(e.persisted)verify()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state.owner)verify()});
  setInterval(()=>{if(!document.hidden&&!ledger.hidden&&state.owner&&$('#results .record'))render()},60000);
  verify().then(()=>{
   if(invite&&!state.owner)credentials(true);
   else if(startLogin&&!state.owner)credentials();
   else if(state.owner&&(startLogin||location.hash===appHash))enter()
  })
 }
 return {paper}
};

