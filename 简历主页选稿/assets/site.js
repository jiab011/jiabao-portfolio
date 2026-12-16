(() => {
'use strict';
const type=document.body.className;
const search=new URLSearchParams(location.search);
const en=search.get('lang')==='en', t=(cn,us)=>en?us:cn;
document.documentElement.lang=t('zh-CN','en');
document.title=t('李佳宝 · 三维视觉与人工智能','Jiabao Li · 3D Vision & AI');
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const paths={
 upRight:'M5 19 19 5M5 5h14v14', down:'M12 4v16m-7-7 7 7 7-7', arrow:'M4 12h16m-7-7 7 7-7 7',
 up:'M12 20V4m-7 7 7-7 7 7', left:'m14.5 5-7 7 7 7',right:'m9.5 5 7 7-7 7',close:'m6 6 12 12M18 6 6 18',
 plus:'M12 5v14m-7-7h14', minus:'M5 12h14',expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5', 
 resume:'M14 2.8H6a2 2 0 0 0-2 2v14.4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9L14 2.8ZM14 3v6h6m-12 4h8m-8 4h6',
 rotate:'M17.2 7.4C20.1 8.2 22 9.8 22 12c0 2.8-4.5 5-10 5S2 14.8 2 12c0-2.6 4-4.8 9-5m-3-3 3.5 3L8 10m7.5 10L12 17l3.5-3',
 reset:'M3 11a9 9 0 1 1 2 6M3 5v6h6',
 pause:'M9 5v14m6-14v14', play:'M6 4l13 8-13 8Z',
 print:'M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6ZM17 11.5h1',
 world:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c5.7 5.5 5.7 14.5 0 20C6.3 16.5 6.3 7.5 12 2Z',
 menu:'M4 8h16M4 16h16',
 medallion:'M18.5 9a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Zm-10.7 5L6 22l6-3 6 3-1.8-8M10 9l1.5 1.5L14.5 7',
 cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
 school:'m1 9 11-6 11 6-11 6L1 9Zm4 2v6c4 4 10 4 14 0v-6m3-1v7',
 people:'M15.5 8A3.5 3.5 0 1 1 8.5 8a3.5 3.5 0 1 1 7 0ZM5 21a7 7 0 0 1 14 0M4 5a3.5 3.5 0 0 0 0 6.5m16-6.5a3.5 3.5 0 0 1 0 6.5M1 19a6 6 0 0 1 4-5m18 5a6 6 0 0 0-4-5',
 code:'m7 6-6 6 6 6M17 6l6 6-6 6M14 4l-4 16'
};
function icon(k){
 if(k==='gh')return '<svg class="icon" aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.34.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.19 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8Z"/></svg>';
 if(k==='in') return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.7 1h18.6Q23 1 23 2.7v18.6q0 1.7-1.7 1.7H2.7Q1 23 1 21.3V2.7Q1 1 2.7 1ZM4.5 9H8v10.5H4.5ZM6.25 3.8a1.97 1.97 0 1 0 .01 3.94 1.97 1.97 0 1 0-.01-3.94ZM10.1 9v10.5h3.4v-5.2c0-1.45.27-2.8 2-2.8 1.64 0 1.72 1.46 1.72 2.88v5.12h3.42v-5.78c0-2.85-.67-5.02-3.92-5.02-1.55 0-2.75.78-3.35 1.86V9Z"/></svg>';
 return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+paths[k]+'"/></svg>'
}
const G='https://github.com/jiab011',L='https://www.linkedin.com/in/jabli-153841454';
const external=(href,label,body,cls='')=>'<a class="'+cls+'" href="'+href+'" title="'+label+'" aria-label="'+label+'" target="_blank" rel="noopener noreferrer">'+body+'</a>';
const button=(attr,k,label,cls='circle')=>'<button type="button" class="'+cls+'" '+attr+' title="'+label+'" aria-label="'+label+'">'+icon(k)+'</button>';
const links='<div class="social">'+external(G,'GitHub',icon('gh'))+external(L,'LinkedIn',icon('in'))+'</div>';
const name=t('李佳宝','Jiabao Li'), other=t('Jiabao Li','李佳宝');
const field=t('三维点云分割与骨架提取','3D point cloud segmentation and skeleton extraction');
const school=t('河北农业大学','Hebei Agricultural University');
const degree=t('2027 届硕士','M.S. candidate, 2027');
const ai=t('人工智能方向','Artificial Intelligence');
const work=t('人工智能算法研发','AI algorithm development');
const availability='<span class="available"><i></i>'+t('正在寻找 AI 算法研发岗位','Open to AI algorithm R&D roles')+'</span>';
const introLine=school+'<span class="softdot">·</span>'+ai+'<span class="softdot">·</span>'+degree;
const printName=t('简历摘要','Résumé');
const cvButton='<button class="nav-cv" data-cv>'+t('查看简历','Résumé')+icon('upRight')+'</button>';
const researchBtn=`<a class="profile-trigger" href="#research" data-glass-host data-discover>
 <canvas aria-hidden="true" class="optical-layer"></canvas>
 <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5.7 6.7c0-2.9 2-4 4.6-2.55l9.1 5.35c2.25 1.3 2.25 3.7 0 5l-9.1 5.35c-2.6 1.45-4.6.35-4.6-2.55z"/></svg>
 <span>${t('更多地了解他','More about Jiabao')}</span></a>`;
const roles=[
 ['school',school+' · '+t('信息科学与技术学院','College of Information Science & Technology'),t('人工智能方向硕士研究生，研究三维点云分割与骨架提取。','Graduate research in AI, with a focus on 3D point cloud segmentation and tree skeletons.'),t('2027 届','Class of 2027')],
 ['people',t('院研究生会执行主席','Executive Chair, College Graduate Student Union'),t('统筹学院研究生会工作，协调师生沟通与学生活动。','Coordinated the graduate student union, student events and communication with faculty.'),'2025.09 – 2026.09'],
 ['code',t('软件开发与个人项目','Software development'),t('有开发实习经历。个人项目可在 GitHub 主页查看。','I have completed a software development internship. My projects are on my GitHub profile.'),external(G,'GitHub','GitHub '+icon('upRight'),'inline-link')]
];
const papers=[
 {key:'01',date:'2026.08',journal:t('农业机械学报','Transactions of the Chinese Society for Agricultural Machinery'),
 title:t('融合几何先验与多阶段级联的树木点云枝干精细分割','Fine-Grained Trunk–Branch Segmentation of Tree Point Clouds by Fusing Geometric Priors with a Multi-Stage Cascade'),
 authors:t('任力生、<b>李佳宝</b>、崔世泽、王泽宇、王芳','Lisheng Ren, <b>Jiabao Li</b>, Shize Cui, Zeyu Wang, Fang Wang'),
 text:t('叶片会遮住树枝。我们先分离树叶，再利用曲率和线性度区分树干与树枝，尽量保留树冠外缘的细枝。','Leaves obscure fine branches. We first separate foliage, then use curvature and linearity to distinguish the trunk from branches, preserving fine structures at the canopy edge.')},
 {key:'02',date:'2026.03',journal:t('中国农机化学报','Journal of Chinese Agricultural Mechanization'),
 title:t('融合层次聚类与自适应轮廓提取的树木骨架提取研究','Research on Tree Skeleton Reconstruction Combining Hierarchical Clustering and Adaptive Contour Extraction'),
 authors:t('高源、<b>李佳宝</b>、王芳、任力生','Yuan Gao, <b>Jiabao Li</b>, Fang Wang, Lisheng Ren'),
 text:t('用层次聚类和自适应轮廓提取，从密集点云中提取树木骨架，用中心线描述枝干走向与分叉关系。','We combine hierarchical clustering with adaptive contour extraction to represent the direction of each branch and the topology of the tree as a network of centerlines.')}
];
const honors=[
 ['scholarship',t('2025年一等学业奖学金','First-Class Academic Scholarship (2025)'),t('河北农业大学 · 2024–2025 学年','Hebei Agricultural University · 2024–25'),'2025.12'],
 ['ai',t('数智新技艺赛道一等奖','First Prize, Digital Innovation'),t('第六届河北农业大学大学生网络文化节 · 团队作品《智育链·AI 思政精准赋能平台》','6th University Internet Culture Festival · Team project on AI-assisted education'),'2025.12'],
 ['graduate',t('优秀研究生','Outstanding Graduate Student'),t('河北农业大学 · 2024–2025 学年','Hebei Agricultural University · 2024–25'),'2025.12'],
 ['practice',t('社会实践优秀个人','Outstanding Community Service'),t('河北农业大学 · 暑期社会实践','Summer community service · Hebei Agricultural University'),'2025.10'],
 ['service',t('团务工作先进个人','Outstanding Youth League Service'),t('共青团河北农业大学委员会','Youth League Committee, Hebei Agricultural University'),'2025.12']
];
const sections=[['top',t('个人简介','About')],['research',t('研究成果','Research')],['awards',t('荣誉奖项','Honors')],['experience',t('个人经历','Experience')]];
const gallery=type==='A'?window.createGallery({t,button,icon,honors}):null;
if(gallery){
 sections.splice(1,0,['life',gallery.lifeTitle]);
 sections.splice(3,2,['campus',t('校园工作','Campus')],['internships',t('实习工作','Internships')],['awards',t('荣誉奖项','Honors')]);
}
const content=gallery?window.portfolioContent({papers,icon,t,lightbox}):null;
const header=`<header><div class="wrap topbar">
 <a class="brand" href="#top"><img src="assets/mark.svg" width="32" height="32" alt="">Jiabao Li</a>
 <nav aria-label="${t('主导航','Main navigation')}">${sections.map(([id,label])=>'<a href="#'+id+'">'+label+'</a>').join('')}</nav>
 <div class="actions"><a class="lang" aria-label="${t('Switch to English','切换到中文')}" href="?${en?'lang=zh':'lang=en'}">${icon('world')}${t('EN','中文')}</a>${cvButton}${gallery?'<button type="button" id="access">'+t('登录','Log in')+'</button>':''}${button('id="mobile-menu" aria-expanded="false"','menu',t('导航','Navigation'),'mobile-toggle')}</div>
 </div></header>`;
const shuffleButton=gallery?`<button type="button" class="shuffle-tree" data-shuffle><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.8 5-4m4-5c1.1-1.7 2.2-3 4-3h3m-3-3 3 3-3 3"/></svg>${t('随机一棵','Random tree')}</button>`:'';
const sampleNames=t(['树叶','树枝','树干'],['Leaf','Branch','Trunk']);
const modeNames=t(['原始点云','三类分割','仅看枝干'],['Raw','Classes','Wood']);
const spinLabel=t('自动旋转','Auto-rotate'),expandLabel=t('放大并切换树木样本','Expand and browse trees');
const dragTip=t('拖动旋转，双击复位','Drag to rotate, double click to reset');
const expandButton=button('data-expand','expand',expandLabel,'circle expand');
const legend=`<span class="legend">${sampleNames.map((s,i)=>'<span data-part="'+i+'"><i></i>'+s+'</span>').join('')}</span><span class="ramp" hidden>${t('原始点云','Raw point cloud')}<i></i></span>`;
function viewer(){
 return `<section class="viewer" aria-label="${t('交互式树木点云','Interactive tree point cloud')}">
 <div class="viewer-top"><div><span class="viewer-title">${t('树木点云分割','Tree segmentation')}</span><div class="small-legend">${legend}</div></div>${expandButton}</div>
 <div class="plot"><i class="contact-shadow"></i>
 <canvas class="point-canvas" tabindex="0" aria-label="${t('三维树木点云，拖动或使用方向键旋转，Home 复位','3D tree. Drag or use the arrow keys to rotate. Home to reset.')}" title="${dragTip}"></canvas>
 ${type==='A'?'<svg aria-hidden="true" class="annotations"></svg>':''}
 </div>
 <div class="stage-ctrl">
  ${button('data-spin aria-pressed="false"','rotate',spinLabel,'circle spin')}
  <div class="segment" role="group" aria-label="${t('着色方式','Display mode')}">${modeNames.map((m,i)=>'<button type="button" data-mode="'+i+'" aria-pressed="'+(i===1)+'">'+m+'</button>').join('')}</div>
  ${expandButton}
 </div>
 <div class="scene-text" aria-live="polite"></div>
 </section>`
}
const picker=`<div class="picker">${button('data-swap="-1"','left',t('上一棵','Previous tree'))}<span data-id></span>${button('data-swap="1"','right',t('下一棵','Next tree'))}</div>`;
const photo='<img class="portrait" alt="'+name+'" src="assets/portrait.png">';
function heroA(){return `<section class="hero hero-a" id="top"><div class="wrap hero-grid">
 <div class="intro"><div class="profile-lockup"><span class="headshot"><img src="assets/headshot.jpg" alt="${t('李佳宝证件照','Portrait of Jiabao Li')}" width="320" height="320" fetchpriority="high"></span>
 <h1>${name}</h1></div><h2>${field}</h2><p class="affil">${introLine}</p>
 <div class="intro-links">${researchBtn}${links}</div></div>
 <div class="stage">${viewer()}</div></div></section>`}
function heroB(){return `<section class="hero hero-b" id="top">
 <div class="woods" role="presentation"></div>
 <div class="poster-title"><h1>${name}</h1><p>${field}</p></div>
 <div class="stage">${viewer()}</div>
 <div class="wrap poster-foot">
 <div class="poster-note"><strong>${school} · ${degree}</strong>${availability}</div>
 <div class="poster-sample">${picker}<div class="small-legend">${legend}</div></div>
 </div></section>`}
function heroC(){return `<section class="hero hero-c wrap" id="top">
 <article class="profile tile"><div class="identity">${photo}<div><h1>${name}</h1><p>${other}</p></div></div>
 <h2>${field}</h2><p class="affil">${introLine}</p>
 <div class="intro-links">${availability}${links}</div></article>
 <div class="stage tile">${viewer()}</div>
 <a class="tile performance" href="#research">
 <div class="t-head">${t('整树分割','Whole-tree segmentation')}${icon('upRight')}</div>
 <strong>87.2<small>%</small></strong>
 <span>mIoU</span>
 <svg class="point-waves" viewBox="0 0 260 71" preserveAspectRatio="none" aria-hidden="true">${Array.from({length:14},(_,i)=>'<path d="M-4 '+(40+i*3)+' C 68 '+(60+i*3)+' 120 '+(7+i*4)+' 171 '+(21+i*4)+' S 241 '+(30+i*3)+' 270 '+(1+i*4)+'" opacity="'+(.92-i*.038)+'"/>').join('')}</svg></a>
 <button class="tile prize" data-award="0"><span class="t-head">${t('荣誉奖项','Honors')}${icon('upRight')}</span><strong>${t(honors[0][1],'First-Class Scholarship')}</strong><span class="pile">${[2,4,0].map(n=>'<img src="assets/'+honors[n][0]+'.jpg" alt="">').join('')}</span></button>
 </section>`}

const kpi='<div class="metric"><b>87.2%</b><span>'+t('整树分割 mIoU','Whole-tree mIoU')+'</span></div>';
const detailsText=t('论文详情','Paper details');
const awardTitle=t('荣誉奖项','Honors');
const accepted=t('已录用','Accepted');
const stats=t('2 篇已录用，1 篇在审','2 accepted, 1 under review');
const pubHead=t('研究成果','Research');
function pub(p,i){
 return `<button class="paper" data-paper="${i}">
 <span class="paper-art" aria-hidden="true"><img loading="lazy" src="assets/${type==='B'?['whole','night'][i]:['scan','wood'][i]}.webp" alt=""></span>
 <span class="paper-main"><span class="journal">${p.journal}<span class="softdot">·</span>${accepted}</span>
 <strong>${p.title}</strong><span class="authors">${p.authors}</span></span>
 <span class="paper-detail">${icon(type==='C'?'right':'plus')}</span>
 </button>`
}
function research(){if(content)return content.research();return `<section class="research content-section" id="research"><div class="wrap">
 <div class="section-title"><h2>${pubHead}</h2><span>${stats}</span></div>
 ${type==='B'?`<div class="research-intro"><div><h3>${t('从树叶到细枝','From foliage to fine branches')}</h3><p>${papers[0].text}</p></div>
 <div class="results">${kpi}<div class="metric"><b>83.0%</b><span>${t('树枝 IoU','Branch IoU')}</span></div></div></div>`:''}
 <div class="pub-list">${papers.map(pub).join('')}</div>
 </div></section>`}
function awards(){
 if(gallery)return gallery.awards();
 return `<section class="awards content-section" id="awards"><div class="wrap">
 <div class="section-title"><h2>${awardTitle}</h2>
 ${type!=='C'?'<div class="scroll-btns">'+button('data-scroll="-1"','left',t('向前浏览','Scroll back'))+button('data-scroll="1"','right',t('向后浏览','Scroll forward'))+'</div>':''}</div>
 <div class="honor-list" tabindex="0" aria-label="${awardTitle}">${honors.map(([key,label,source,date],n)=>`
 <button class="honor" data-award="${n}"><span class="cert-wrap"><img loading="lazy" src="assets/${key}.jpg" alt=""></span><span class="honor-info"><strong>${label}</strong><span>${source}</span></span><span class="cert-open">${icon(type==='C'?'right':'expand')}</span></button>`).join('')}</div>
 </div></section>`}
function experience(){if(content)return content.experience();return `<section class="experience content-section" id="experience"><div class="wrap">
 <div class="section-title"><h2>${t('个人经历','Experience')}</h2></div>
 <div class="roles">${roles.map(([k,role,desc,date])=>`<div class="role"><span class="role-icon">${icon(k)}</span><div><h3>${role}</h3><p>${desc}</p></div><div class="when">${date}</div></div>`).join('')}</div></div></section>`}
function footer(){return `<footer><div class="wrap">
 <div class="footer-name"><strong>${name}</strong><span>${t('求职方向 · 人工智能算法研发','Seeking roles in AI algorithm development')}</span></div>
 <div class="footer-links">${external(G,'GitHub',icon('gh')+' GitHub')}${external(L,'LinkedIn',icon('in')+' LinkedIn')}${cvButton}</div>
 <a href="#top" class="circle" aria-label="${t('回到顶部','Back to top')}">${icon('up')}</a></div></footer>`}
function cvContent(){
 return `<article class="cv"><div class="cv-head"><div><h1>${name} <small>${other}</small></h1>
 <p>${t('求职方向','Seeking')} · ${work}</p></div>
 <div class="cv-links">${external(G,'GitHub','github.com/jiab011')}${external(L,'LinkedIn','linkedin.com/in/jabli-153841454')}</div></div>
 ${content?content.cv():`<h2>${t('教育背景','Education')}</h2>
 <div class="cv-row"><h3>${roles[0][1]}</h3><em>${degree}</em></div>
 <p>${ai} · ${field}</p>
 <h2>${pubHead}<small>${stats}</small></h2>
 ${papers.map((p,i)=>`<h3>${p.title}</h3><p class="meta">${p.journal} · ${accepted} ${p.date} · ${t('第二作者','Second author')}</p>
 <p>${i===0?t('以 PointNet++ 为基础，将曲率和线性度引入两阶段分割。在 29 棵测试树上，整树 mIoU 为 87.2%，比基线高 6.4 个百分点。','A two-stage PointNet++ model with curvature and linearity achieved 87.2% mIoU on 29 test trees, 6.4 percentage points above the baseline.'):p.text}</p>`).join('')}
 <h2>${t('实践经历','Experience')}</h2>
 ${roles.slice(1).map(([,r,d,dt])=>`<div class="cv-row"><h3>${r}</h3><em>${dt}</em></div><p>${d}</p>`).join('')}
 `}
 <h2>${gallery?t('代表性荣誉','Selected honors')+gallery.cvLink:awardTitle}</h2>
 ${(gallery?gallery.featured:honors).slice(0,4).map(([,label,source,date])=>`<div class="cv-row cv-award"><p><b>${label}</b> · ${source}</p><em>${date}</em></div>`).join('')}
 </article>`
}
const closeLabel=t('关闭','Close');
const topDialog=(label,aux='')=>'<div class="dialog-top"><strong>'+label+'</strong>'+aux+button('data-close','close',closeLabel)+'</div>';
const shell=`<dialog id="detail"><div class="inner"></div></dialog>
<dialog id="lab" aria-label="${t('点云浏览器','Point cloud viewer')}">
 ${topDialog(t('三维点云','3D viewer'),picker)}
 <div class="showcase"></div><div class="lab-foot">
 <div class="data-note"><strong data-size></strong><span>${t('样本来自公开 TLS 数据，原始点云以灰度展示，分割颜色对应论文标注类别。','Public TLS samples. Raw points appear in grayscale. Class colors follow the study annotations.')}</span></div>
 <div class="lab-tools">${shuffleButton}${button('data-zoom=".8"','minus',t('缩小','Zoom out'))}${button('data-zoom="1.25"','plus',t('放大','Zoom in'))}${button('data-reset','reset',t('重置视角','Reset view'))}</div>
 </div>
 </dialog>`;
document.body.innerHTML=header+'<main>'+({A:heroA,B:heroB,C:heroC}[type])()+(gallery?gallery.photos():'')+research()+(gallery?experience()+awards():awards()+experience())+'</main>'+footer()+shell;
const stage=$('.stage'), view=$('.viewer'), detail=$('#detail'), lab=$('#lab');
const chosen={A:'OC-017',B:'DRO-034',C:'OC-007'}[type];
const loadMessage=t('当前样本未能加载，请切换样本','Sample unavailable. Please switch trees.');
function refresh(id){
 $$('.picker [data-id]').forEach(el=>el.textContent=id);
 const info=window.treeInfo[id],cnt=n=>n.toLocaleString('en-US');
 $('[data-size]').textContent=t('源文件 '+cnt(info.total)+' 点，网页采样 '+cnt(info.count)+' 点',cnt(info.total)+' source points, '+cnt(info.count)+' sampled for display');
 $('.scene-text').textContent='';
}
let playback;
const tree=Trees.mount(view,{
 id:chosen,dark:type==='B',labels:sampleNames,mode:gallery?0:1,autoplay:!!gallery,
 advance:dt=>playback?.advance(dt),
 change:refresh,error:()=>$('.scene-text').textContent=loadMessage,
 onSpin(on){if(playback){playback.spin(on);return}const b=$('[data-spin]');b.innerHTML=icon(on?'pause':'rotate');b.setAttribute('aria-pressed',String(on));b.title=on?t('暂停旋转','Pause rotation'):spinLabel;b.setAttribute('aria-label',b.title)}
});
refresh(chosen);
if(gallery){
 playback=window.cloudPlayback({view,tree,mode,icon,button:$('[data-spin]'),labels:[t('自动播放','Play sequence'),t('暂停播放','Pause sequence')]});
 mode(tree.mode,true);
}
function mode(n,fromPlayer=false){
 $$('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.mode===n)));
 playback?.select(n);
 $$('.legend').forEach(el=>el.hidden=n===0);
 $$('.ramp').forEach(el=>el.hidden=n!==0);
 $$('[data-part="0"]').forEach(el=>el.hidden=n===2);
 tree.switchMode(n,fromPlayer)
}
function swap(dir){
 const m=tree.models,i=m.indexOf(tree.id);
 tree.choose(m[(i+dir+m.length)%m.length])
}
function lock(){document.documentElement.classList.toggle('locked',!!$('dialog[open]'))}
function lightbox(label,content,aux='',cls=''){
 detail.className=cls;detail.setAttribute('aria-label',label);
 $('.inner').innerHTML=topDialog(label,aux)+content;
 if(!detail.open)detail.showModal();
 lock();detail.scrollTop=0;
}
function openCV(){lightbox(printName,cvContent(),'<button class="primary small" data-print>'+icon('print')+t('打印 / 保存 PDF','Print / save PDF')+'</button>','resume-dialog')}
let currentCert=0;
function cert(n){
 currentCert=(n+honors.length)%honors.length;
 const [key,label,source,date]=honors[currentCert];
 lightbox(awardTitle,`<div class="lightbox"><img src="assets/${key}.jpg" alt="${label}">
 <div class="cert-desc"><h3>${label}</h3><p>${source} · ${date}</p></div></div>`,
 '<div class="picker">'+button('data-step="-1"','left',t('上一张','Previous certificate'))+'<span>'+(currentCert+1)+' / '+honors.length+'</span>'+button('data-step="1"','right',t('下一张','Next certificate'))+'</div>','cert-dialog')
}
function openPaper(n){
 const p=papers[n];
 const summary=n===0?`<div class="test-metrics">${kpi}<div class="metric"><b>88.4%</b><span>${t('树干 IoU','Trunk IoU')}</span></div><div class="metric"><b>83.0%</b><span>${t('树枝 IoU','Branch IoU')}</span></div></div>
 <p>${t('数据集共 148 棵树，按单木划分为 104 棵训练、15 棵验证和 29 棵测试。完整模型在测试集上的三类平均交并比（mIoU）为 87.2%，PointNet++ 基线为 80.8%。','The dataset contains 148 individual trees. We used 104 for training, 15 for validation and 29 for testing. Mean intersection over union across the three classes was 87.2% on the test set, compared with 80.8% for PointNet++.')}</p>
 <button data-lab class="primary small">${t('查看标注样本','Explore annotations')}${icon('expand')}</button>`:'';
 if(content)return content.open(n,summary);
 lightbox(detailsText,`<div class="article"><span class="journal">${p.journal} · ${accepted} ${p.date}</span><h2>${p.title}</h2><p class="authors">${p.authors}</p><p>${p.text}</p>${summary}</div>`,'','paper-dialog')
}
function expand(){
 if(detail.open)detail.close();
 if(lab.open)return;
 $('.showcase').append(view);view.classList.add('expanded');
 lab.showModal();lock();tree.render()
}
lab.addEventListener('close',()=>{
 stage.append(view);view.classList.remove('expanded');tree.zoomBy(.01);lock();
 $('.stage .expand').getClientRects().length && $('.stage .expand').focus({preventScroll:true});
});
detail.addEventListener('close',lock);
for(const el of [detail,lab])el.addEventListener('click',e=>{
 if(e.target!==el)return;
 const r=el.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()
});
function menu(on){
 $('header').classList.toggle('open',on);
 $('#mobile-menu').setAttribute('aria-expanded',String(on));
 $('#mobile-menu').innerHTML=icon(on?'close':'menu')
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a');
 if(el?.id==='mobile-menu'){menu(!$('header').classList.contains('open'));return}
 if($('header').classList.contains('open'))menu(false);
 if(!el)return;
 const d=el.dataset;
 if('close' in d)el.closest('dialog').close();
 if('expand' in d || 'lab' in d)expand();
 if('spin' in d)tree.spin(!tree.auto);
 if('reset' in d)tree.reset();
 if('swap' in d)swap(+d.swap);
 if('shuffle' in d)swap(1+Math.floor(Math.random()*(tree.models.length-1)));
 if('zoom' in d)tree.zoomBy(+d.zoom);
 if('mode' in d)mode(+d.mode);
 if('cv' in d)openCV();
 if('print' in d)window.print();
 if('award' in d&&!gallery)cert(+d.award);
 if('step' in d&&!gallery){cert(currentCert+Number(d.step));detail.querySelector('[data-step="'+d.step+'"]').focus()}
 if('paper' in d)openPaper(+d.paper);
 if('scroll' in d){
  const list=$('.honor-list');
  list.scrollBy({left:Number(d.scroll)*($('.honor').offsetWidth+parseFloat(getComputedStyle(list).columnGap)),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('header.open'))menu(false);
 if(!gallery && detail.open && detail.classList.contains('cert-dialog') && ['ArrowLeft','ArrowRight'].includes(e.key))cert(currentCert+(e.key==='ArrowLeft'?-1:1))
});
function scroller(){
 const l=$('.honor-list');
 if(type==='C'||gallery)return;
 $('[data-scroll="-1"]').disabled=l.scrollLeft<2;
 $('[data-scroll="1"]').disabled=l.scrollLeft+l.clientWidth>=l.scrollWidth-2
}
const menuLinks=$$('nav a');
const publicIds=sections.map(([id])=>id);
const deep=new Set(['research','campus','internships','awards']);
const publicKey=hash=>gallery&&hash==='#experience'?'campus':hash?.slice(1);
function mark(){
 if(document.body.classList.contains('tracking'))return;
 const visible=publicIds.filter(id=>!document.getElementById(id).hidden);
 let active=visible[0];
 for(const id of visible){
  const y=document.getElementById(id).getBoundingClientRect().top;
  if(y>=132)continue;
  // Desktop columns share a baseline. Keep the link chosen by the reader active.
  if(id==='internships'&&Math.abs($('#campus').getBoundingClientRect().top-y)<1&&location.hash!=='#internships')continue;
  active=id
 }
 if(scrollY>1&&scrollY+innerHeight>=document.documentElement.scrollHeight-3)active=visible.at(-1);
 menuLinks.forEach(a=>a.hash==='#'+active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
 $('header').classList.toggle('scrolled',scrollY>6)
}
function showPublic(hash,scroll=true){
 const key=publicKey(hash),dest=publicIds.includes(key)?key:'top';
 const details=deep.has(dest);
 document.body.dataset.page=details?'details':'intro';
 for(const id of publicIds)document.getElementById(id).hidden=deep.has(id)!==details;
 $('#experience').hidden=!details;
 $('footer').hidden=!details;
 const lang=$('.lang');
 lang.href=lang.getAttribute('href').split('#')[0]+(dest==='top'?'':'#'+dest);
 if(scroll){
  if(dest==='top'||dest==='research')scrollTo({top:0,behavior:'instant'});
  else document.getElementById(dest).scrollIntoView({block:'start',behavior:'instant'});
 }
 mark();
 if(!details)tree.render()
}
function openPublic(hash,focus=false){
 if(location.hash!==hash)history.pushState(null,'',hash);
 showPublic(hash);
 if(focus){
  const title=$(hash+' h2')||$(hash+' h1');
  if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
 }
}
function profileRoutes(){
 const trigger=$('[data-discover]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 showPublic(location.hash);
 try{window.mountProfileButton(trigger.querySelector('canvas'))}catch(error){console.warn('Glass button unavailable.',error)}
 const api=window.profileWave;
 if(api&&!reduced.matches)api.warmSweep(trigger,'center');
 function fallback(change){
  if(reduced.matches||!trigger.animate){change();return}
  const rect=trigger.getBoundingClientRect(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  const r=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  const el=document.createElement('div');el.className='sweep-fallback';
  const circle=n=>'circle('+n+'px at '+x+'px '+y+'px)';
  document.body.append(el);
  const burst=el.animate([{clipPath:circle(0),opacity:.36},{clipPath:circle(r),opacity:1}],{duration:530,fill:'both',easing:'cubic-bezier(.46,.02,.43,.96)'});
  burst.finished.then(()=>{change();return el.animate([{opacity:1},{opacity:0}],{duration:390,fill:'forwards'}).finished}).finally(()=>el.remove())
 }
 let turning=false;
 function discover(){
  if(turning)return;
  turning=true;
  const initial=location.hash;
  function change(){
   if(!turning)return;
   turning=false;
   if(location.hash===initial&&!document.body.classList.contains('tracking'))openPublic('#research',true)
  }
  if(!reduced.matches&&api){
   const load=Promise.allSettled($$('#research img,#archive .honor:not([hidden]) img').map(img=>{img.loading='eager';return img.decode()}));
   const work=Promise.race([load,new Promise(r=>setTimeout(r,180))]);
   try{if(api.sweepPage({...api.sweepFrom(trigger,'center'),work,change})){
    setTimeout(change,3000);return
   }}catch(error){console.warn('Sweep unavailable.',error)}
  }
  fallback(change)
 }
 document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(!link||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!publicIds.includes(link.hash.slice(1)))return;
  e.preventDefault();
  if(link===trigger)discover();
  else openPublic(link.hash,e.detail===0)
 });
 addEventListener('hashchange',()=>{
  if(!location.hash||publicIds.includes(publicKey(location.hash)))showPublic(location.hash)
 });
}
addEventListener('scroll',mark,{passive:true});
if(gallery){
 profileRoutes();
 gallery.bind({lightbox,detail,openPublic});
 window.jbAccount=window.startAccount({t,icon,button,lightbox,detail,menu,tree,lock,showPublic});
}else{
 if(type==='B'){
  $('.honor-list').addEventListener('scroll',scroller,{passive:true});
  new ResizeObserver(scroller).observe($('.honor-list'))
 }
 mark();
 if(location.hash&&publicIds.includes(location.hash.slice(1)))$(location.hash).scrollIntoView({behavior:'instant'})
}
})();
