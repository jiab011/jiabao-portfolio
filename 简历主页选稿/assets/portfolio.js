/* A: résumé content, including the distinctions between accepted and submitted work. */
window.portfolioContent=({papers,icon,t,lightbox})=>{
 const school=t('河北农业大学','Hebei Agricultural University');
 const roles=[
  [
   [t('校研究生会主席团成员','Presidium member'),t('河北农业大学第三十一届研究生会','31st Graduate Student Union, Hebei Agricultural University'),'2025.09 – 2026.09',
    t('协调各校区研究生会工作，管理 80 余人的团队，组织学生代表大会、学生骨干培训、志愿服务和就业活动。','Coordinated graduate student unions across campuses. Led over 80 members in planning the student congress, leadership training, volunteering and career events.')],
   [t('院研究生会执行主席','Executive chair'),t('信息科学与技术学院第二届研究生会','2nd Graduate Student Union, College of Information Science & Technology'),'2025.09 – 2026.09',
    t('带领 35 余名学生骨干，统筹学院活动的筹备、分工与现场执行。','Led over 35 student organizers, coordinating planning, assignments and on-site delivery of college events.')],
   [t('硕士研究生团支书','Graduate class Youth League secretary'),t('信息科学与技术学院 2024 级硕士研究生','2024 graduate cohort, College of Information Science & Technology'),t('2024.06 – 至今','Jun 2024 – Present'),
    t('组织主题团日与理论学习，负责团员推优、智慧团建信息维护和团费收缴。','Organize student meetings and study sessions, coordinate nominations and maintain membership and dues records.')]
  ],[
   [t('电力算法研发实习生','Power systems algorithm R&D intern'),t('保定浪拜迪电气股份有限公司','Baoding Langbaidi Electric Co., Ltd.'),'2026.04 – 2026.11',
    t('参与 LBD-GIC 变压器直流偏磁监测系统预研，用 Python 清洗录波数据、提取时频特征并训练异常检测模型。在仿真环境中验证预警原型，异常识别准确率 93%，推理用时在 20 秒内。','Developed a prototype for LBD-GIC transformer monitoring. Used Python to clean waveform data, extract time-frequency features and train anomaly detectors. Simulation tests yielded 93% accuracy and inference within 20 seconds.')],
   [t('Python 开发实习生','Python Developer Intern'),t('北京如玥星辰科技有限公司','Beijing Ruyue Xingchen Technology Co., Ltd.'),'2025.07 – 2025.09',
    t('开发医学文书质控规则，每月交付 300 余个质控点。结合 RabbitMQ 与大语言模型，实现文书全流程监控和自动告警，系统响应时间缩短至 15 秒内。','Implemented over 300 medical record quality checks per month. Used RabbitMQ and large language models to monitor records and trigger alerts throughout the workflow, bringing response time down to 15 seconds or less.'),
    [t('将医疗质控需求转化为 Python 校验逻辑，维护并优化质控系统。文书质控准确率达 96%，错误漏检率低于 3%。','Translated clinical requirements into Python validation rules and maintained the quality control system. The system achieved 96% accuracy and missed fewer than 3% of errors.'),
     t('系统自动化覆盖 95% 以上的质控场景，每月节省约 600 小时人工工作量，平均无故障运行时间达 1,500 小时。','Automation covered at least 95% of quality control scenarios and saved about 600 hours of manual work per month. Mean time between failures reached 1,500 hours.')]],
   [t('后端开发实习生','Backend Developer Intern'),t('河北雄安拓扬科技有限公司','Hebei Xiong’an Tuoyang Technology Co., Ltd.'),'2024.12 – 2025.05',
    t('参与小程序通信平台的开发与维护，主导个性化推荐算法研发。结合协同过滤与深度学习，根据用户行为动态调整推荐策略，匹配准确率提升 25%，用户交互时长增长 18%。','Developed and maintained a messaging mini-app and led work on its recommendation algorithm. Combined collaborative filtering with deep learning to adapt recommendations to user behavior. Matching accuracy rose 25% and interaction time grew 18%.'),
    [t('使用 Python、Java 和大数据框架开发核心功能，结合 WebSocket 与大语言模型处理实时交互。引入分布式缓存与负载均衡，提升平台并发处理能力。','Built core features with Python, Java and big data frameworks. Used WebSocket and large language models for real-time interactions, and added distributed caching and load balancing to handle more concurrent requests.'),
     t('引入自适应学习机制后，小程序用户活跃度提升 30%，留存率提高 20%。','After the introduction of adaptive recommendations, user activity rose 30% and retention improved 20%.'),
     t('搭建自动化监控与分类系统，数据处理效率提升 40%，错误率降至 0.5% 以下。','Built automated monitoring and classification tools that improved data processing efficiency by 40% and reduced the error rate to below 0.5%.')]],
   [t('房产经纪人 · 兼职实习','Real estate agent · Part-time internship'),t('北京我爱我家房地产经纪有限公司','Beijing 5i5j Real Estate Brokerage Co., Ltd.'),'2021.12 – 2022.03',
    t('新增 110 套有效房源，跟进入户实勘与核验。按预算、通勤和户型整理 200 余组客户的需求，安排看房。','Added 110 verified listings and coordinated inspections. Organized preferences for over 200 client groups by budget, commute and floor plan.')],
   [t('加油操作员、易捷销售顾问 · 兼职实习','Fuel attendant and Easy Joy sales assistant · Part-time internship'),t('北京中国石油化工股份有限公司','Sinopec, Beijing'),'2020.06 – 2020.09',
    t('累计服务超过 1.5 万车次，连续 3 个月超额完成非油品销售目标，班组排名前三。','Served more than 15,000 vehicle visits. Exceeded non-fuel sales targets for three consecutive months, ranking in the top three on the team.')]
  ]
 ];
 const groups=[t('校园工作','Campus leadership'),t('实习工作','Internships')];
 const accepted=t('已录用','Accepted'),review=t('在审','Under review');
 const work=[
  {...papers[0],badge:'EI',state:accepted,art:'scan',short:papers[0].title},
  {...papers[1],badge:t('北大核心','Chinese Core'),state:accepted,art:'wood',short:papers[1].title},
  {title:'HSC-GeoNet: Trunk–Branch–Leaf Segmentation and Structural Trait Validation of Tree TLS Point Clouds Using Hierarchical Soft Cascading and Neighborhood Geometric Attention',
   short:t('HSC-GeoNet · 地面激光扫描点云的干、枝、叶分割与结构性状验证','HSC-GeoNet · Tree TLS segmentation and structural trait validation'),
   authors:'<b>Jiabao Li</b>, Shize Cui, Lisheng Ren, Zhenye Fan, Jiaxin Guan',
   journal:'Remote Sensing',badge:t('SCI 二区','SCI Q2'),state:review,art:'leaf',
   text:t('先把树叶与木质部分分开，再区分主干和树枝。我们用分割结果估算了 40 棵树的胸径和分枝角，平均绝对误差分别为 1.5 厘米和 5.9°。','HSC-GeoNet separates leaves from wood, then distinguishes the trunk from branches. Across 40 trees, the mean absolute errors were 1.5 cm for diameter at breast height and 5.9° for branch angle.')}
 ];
 const tag=p=>p.journal+' · '+p.badge;
 function research(){
  return `<section class="research content-section" id="research"><div class="wrap">
   <div class="section-title"><h2>${t('研究成果','Research')}</h2><span>${t('2 篇已录用，1 篇在审','2 accepted, 1 under review')}</span></div>
   <div class="pub-list">${work.map((p,i)=>`<article class="paper">
    <span class="paper-art"><img loading="lazy" src="assets/${p.art}.webp" alt=""></span>
    <button type="button" class="paper-main" data-paper="${i}" aria-haspopup="dialog">
     <span class="journal">${tag(p)}</span><strong>${p.short}</strong>
    </button>
    <div class="pub-actions">
     <span class="pub-status ${i===2?'review':''}">${p.state}</span>
     <a class="paper-pdf" data-pdf="${i+1}" hidden target="_blank" rel="noopener noreferrer" aria-label="${t('阅读原文','Read full text')} · ${p.short} (PDF)">PDF ${icon('upRight')}</a>
    </div>
    <span class="paper-detail" aria-hidden="true">${icon('plus')}</span>
   </article>`).join('')}</div>
  </div></section>`
 }
 function experience(){
  return `<div class="experience content-section" id="experience"><div class="wrap experience-pair">
   ${roles.map((list,i)=>{
    const id=i?'internships':'campus';
    return `<section id="${id}" aria-labelledby="${id}-title">
     <div class="section-title"><h2 id="${id}-title">${groups[i]}</h2></div>
     <div class="positions">${list.map(([title,org,date,text,details])=>`<article class="position"><time>${date}</time><h3>${title}</h3><div class="org">${org}</div><p>${text}</p>
      ${details?`<details class="intern-results"><summary>${t('项目详情与成果','Project details and results')}</summary><ul>${details.map(item=>`<li>${item}</li>`).join('')}</ul></details>`:''}</article>`).join('')}</div>
    </section>`
   }).join('')}
  </div></div>`
 }
 function open(n,summary){
  const p=work[n];
  lightbox(t('论文详情','Paper details'),`<article class="article paper-sheet">
   <span class="journal">${tag(p)} · ${p.state} ${p.date||''}</span>
   <h2>${p.title}</h2>${p.authors?'<p class="authors">'+p.authors+'</p>':''}
   <p>${p.text}</p>${summary}
   <div id="paper-access" data-id="${n+1}"></div></article>`,'','paper-dialog');
  window.jbAccount?.paper(n+1)
 }
 function cv(){
  return `<div class="cv-study"><h2>${t('教育背景','Education')}</h2>
   <div class="cv-row"><h3>${school} · ${t('人工智能（电子信息）硕士在读','M.S. candidate in AI')}</h3><em>2024.09 – 2027.06</em></div>
   <div class="cv-row"><p>${school} · ${t('数据科学与大数据技术 / 网络工程，本科','Data Science and Big Data Technology / Network Engineering, B.S.')}</p><em>2020.09 – 2024.06</em></div>
   <h2>${t('研究成果','Research')}</h2>
   ${work.map((p,i)=>`<h3>${p.short}</h3><p class="meta">${tag(p)} · ${p.state}${i<2?t(' · 第二作者',' · Second author'):t(' · 第一作者',' · First author')}</p>`).join('')}
   ${[0,1].map(i=>`<h2>${groups[i]}</h2>${roles[i].map(([title,org,date,desc,details],k)=>`<div class="cv-row"><p><b>${title}</b> · ${org}</p><em>${date}</em></div>${k===0||details?'<p>'+desc+'</p>':''}`).join('')}`).join('')}
   </div>`
 }
 return {research,experience,open,cv}
};

