'use strict';
const logoImg='<img class="zy-sign" src="/static/landing/zhiyin.svg" width="706" height="232" alt="知因">';
const previewTabs=[['house','作业'],['square-check','批阅'],['messages-square','讲评'],['notebook-pen','订正'],['users-round','班级']];
function board(page=1){
 const formulas=[String.raw`$\displaystyle\int_0^1 (2x+1)^2\,dx$`,String.raw`$\displaystyle=\left[\frac{(2x+1)^3}{3}\right]_0^1$`,String.raw`$\displaystyle=\frac{26}{3}$`];
 const sample=[
 ['课程作业','高等数学',['定积分与换元法','对比两种原函数','提交解题过程'],'查看批阅',1],
 ['作业批阅','计算定积分',formulas,'首错定位 · 第 2 步',2],
 ['分组讲评','这一组漏掉了什么？',['令 u = 2x + 1','du = 2 dx','对原函数求导，能还原被积函数吗？'],'查看订正',3],
 ['订正反馈','重新换元，核对上下限',[formulas[0],String.raw`$\displaystyle=\frac{1}{2}\int_1^3 u^2\,du$`,String.raw`$\displaystyle=\frac{13}{3}$`],'查看班级',4],
 ['班级概览','高等数学 · 示例班级',['共收齐 12 份答卷','5 份需要订正','3 人漏乘系数，2 人代入出错'],'回看作业',0]
 ][page];
 return `<div class="preview-frame">
  <div class="preview-logo">${logoImg}</div>
  <div class="preview-side">${previewTabs.map(([i,v],k)=>btn(v,'preview:'+k,i,k===page?'selected':'')).join('')}</div>
  <div class="preview-body"><div class="preview-title"><b>${sample[0]}</b><span>03 / 12</span></div>
  <div class="preview-sheet ${page===1||page===3?'calculus':''}"><b>${sample[1]}</b>${sample[2].map(x=>rich(x)).join('')}${page===1?'<em>换元时，dx 怎么变？</em>':''}</div></div>
 </div>
 ${btn(sample[3],'preview:'+sample[4],page===1?'scan':'arrow-right','spotlight')}
 <button class="pie-box" data-do="preview:4" aria-label="查看示例班级的错因分布"><strong>错因分布</strong><span class="pie"></span><span class="legend"><span>漏乘系数</span>60%</span><span class="legend"><span>代入出错</span>40%</span></button>`
}
handlers.preview=n=>{let box=$('#board');box.innerHTML=board(Number(n));paint(box)};

const frontSections = [
 ['start','首页'], ['products','产品体验'], ['faq','常见问题'], ['reviews','用户评价']
];
const commonQuestions = [
 ['体验和登录有什么区别？','体验模式使用共享的模拟班级，可以切换学生和教师身份。请只用示例资料。注册后可以保存自己的作业与订正记录，学生也可以先不加入班级。'],
 ['拍照后能修改识别出的公式吗？','可以。上传图片或 PDF 后，先对照原图检查题干、公式和作答，在识别文本中修正后再提交。'],
 ['去哪里找高数原题？','学生打开「练习中心」，教师打开「教学题库」，再选择「高数原题」。可以按题号、章节或题集查找，点「查看原页」对照原文。'],
 ['为什么有些题暂时没有得分？','题库练习中，只有能明确核对的答案才会自动计分。解答题会保留步骤，提交后可对照已有原解。课堂作业以教师发布的反馈为准。'],
 ['对批改结果有疑问怎么办？','先核对题目和作答有没有识别错误。已关联老师的同学可以从作答结果请求复核，也可以在「师生答疑」里说清楚自己卡住的步骤。']
];
// Sample voices only. No account, classroom, or private submission data is shown here.
const exampleReviews = [
 ['陈老师','高等数学教师','以前同一句批注要写好多遍。现在按错因分组，可以一起讲评了。',199,141],
 ['周老师','大学数学教师','原题改对了，再换一道题试试，我就知道学生是不是真的懂了。',600,289],
 ['王同学','课程助教','答案一样，出错的地方却不同。习题课上，我会把两份作业放在一起讲。',1220,194],
 ['许同学','计算机专业学生','卡住时，我会让小知只给一点提示，剩下的几步留给自己推。',111,361],
 ['林同学','数学专业学生','顺着老师的批注往前看，我才发现自己从换元那一步就错了。',459,494],
 ['沈同学','考研学生','复习前看看哪些错因反复出现，今天该练什么就清楚了。',998,429]
];

function reviewBubble([name,role,comment,x,y]){
 // A small, round viewport on the original artwork, using its native coordinates.
 const position=`${(x-27)*100/(1620-54)}% ${(y-27)*100/(971-54)}%`;
 return `<figure class="zy-bubble">
   <figcaption><span class="zy-face" style="background-position:${position}" aria-hidden="true"></span>
   <span><strong>${e(name)}</strong><small>${e(role)}</small></span></figcaption>
   <blockquote>${e(comment)}</blockquote>
 </figure>`;
}

function routeFromLocation(){
 const hash = location.hash.slice(1);
 return frontSections.some(([id])=>id===hash) ? 'start' : hash || 'start';
}
handlers.frontExample = ()=>{
 show('高数批阅示例',`<div id="board" class="board">${board()}</div>
 <div class="zy-example-actions">${btn('查看师生教程','go:tour','circle-play','btn')}${btn(S&&!S.demo?'回到工作台':'开始体验',S&&!S.demo?'go:home':'startDemo','arrow-right','btn primary')}</div>`,true);
};
handlers.enter = async role=>{
 if(S&&!S.demo){if(me.role===role)return go('home');return handlers.auth('login',role)}
 await identify('demo',{teacher:role==='teacher'})
};

let releaseFront=()=>{};
function bindFront(root){
 const controller = new AbortController();
 const {signal}=controller;
 const panels=all('[data-section]',root);
 const menu=$('.zy-rail',root);
 const links=all('a',menu);
 const activeId=()=>panels.find(p=>p.id===location.hash.slice(1))?.id || 'start';
 root.addEventListener('click',ev=>{
   if(ev.target.closest('[data-do="startDemo"],[data-do^="auth:"]'))recordVisit();
 },{capture:true});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let tick=0;
 function update(){
   tick=0;
   const current=panels.filter(p=>p.getBoundingClientRect().top<=innerHeight*.45).at(-1)||panels[0];
   for(const el of links){
     const match=el.hash==='#'+current.id;
     if(match!==el.hasAttribute('aria-current')){
       if(match)el.setAttribute('aria-current','location');
       else el.removeAttribute('aria-current');
     }
   }
   root.classList.toggle('scrolled',scrollY>60);
   if(root.dataset.page!==current.id)root.dataset.page=current.id;
 }
 function schedule(){if(!tick)tick=requestAnimationFrame(update)}
 function goPanel(id){
   const panel=panels.find(p=>p.id===id);
   if(!panel)return;
   if(activeId()!==id){
     recordVisit();
     history.pushState({zy:true,prev:'start',who:me?.id||'',route:'start'},'','#'+id);
   }
   panel.focus({preventScroll:true});
   panel.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
 }
 root.addEventListener('click',ev=>{
   const link=ev.target.closest('[data-panel]');
   if(link){
     if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
     ev.preventDefault();goPanel(link.dataset.panel);
   }
 });
 window.addEventListener('scroll',schedule,{passive:true,signal});
 window.addEventListener('resize',schedule,{passive:true,signal});
 for(const row of all('.zy-faq details',root))row.addEventListener('toggle',()=>{
   if(row.open)for(const other of all('.zy-faq details[open]',root))if(row!==other)other.open=false;
 });
 const canvas=$('.zy-breeze',root), book=$('.zy-book-art img',root);
 let stopBreeze;
 const ready=()=>{if(!signal.aborted&&book.naturalWidth)stopBreeze=window.mountBookBreeze?.(canvas)};
 if(book.complete)ready();else book.addEventListener('load',ready,{once:true,signal});
 releaseFront=()=>{
   controller.abort();cancelAnimationFrame(tick);stopBreeze?.();releaseFront=()=>{};
 };
 const current=panels.find(p=>p.id===activeId());
 if(current===panels[0])window.scrollTo(0,0);
 else current.scrollIntoView({block:'start',behavior:'instant'});
 update();
}

function frontPage(){
 releaseFront();
 document.body.classList.add('at-front');
 document.title='知因 · 知其因 得其果';
 nav.innerHTML='';$('#footer').innerHTML='';
 const logged=S&&!S.demo;
 const startButton=btn((logged?'回到工作台':'开始体验')+ic('arrow-right'),logged?'go:home':'startDemo','','zy-primary');
 main.innerHTML=`<div class="front zy-landing">
  <div class="zy-head">
   <a class="zy-wordmark" data-panel="start" href="#start" aria-label="知因首页">${logoImg}</a>
   <nav class="zy-rail" id="zy-rail" aria-label="首页栏目">
    ${frontSections.map(([id,label])=>`<a href="#${id}" data-panel="${id}">${label}</a>`).join('')}
   </nav>
   <div class="zy-auth">${logged?btn(e(me.name),'account','','zy-name')+btn('退出登录','logout','','zy-register'):btn('登录','auth:login')+btn('注册'+ic('arrow-up-right'),'auth:register','','zy-register')}</div>
  </div>
  <section id="start" class="zy-intro" data-section tabindex="-1" aria-labelledby="zy-title">
   <div class="zy-book-scene">
    <div class="zy-book-art" aria-hidden="true"><img src="/static/landing/book.webp" fetchpriority="high" alt=""><canvas class="zy-breeze"></canvas></div>
    <div class="zy-center">
     <h1 id="zy-title">知其然，<span>更知其所以然。</span></h1>
     <p lang="en">Know Why. See Results.</p>
     ${startButton}
    </div>
   </div>
   <div class="zy-motto"><span>知其因 得其果</span>
    <a href="#products" data-panel="products" aria-label="向下浏览产品体验">${ic('chevron-down')}</a>
   </div>
  </section>
  <section class="zy-product" data-section id="products" tabindex="-1" aria-labelledby="zy-product-title">
   <h2 id="zy-product-title" class="zy-sr">一道光 万千思路</h2>
   <div class="zy-spectrum" aria-hidden="true">
    <img class="zy-light-photo" src="/static/landing/one-light.webp" width="1672" height="941" loading="lazy" decoding="async" alt="">
    <div class="zy-light-words"></div>
   </div>
   <div class="zy-actions">
    ${btn('体验教程','go:tour','circle-play','zy-link')}
    ${btn('高数批阅示例'+ic('arrow-up-right'),'frontExample','','zy-example')}
   </div>
  </section>
  <section class="zy-faq" data-section id="faq" tabindex="-1" aria-labelledby="zy-faq-title">
   <img class="zy-visual" src="/static/landing/lens.webp" alt="" decoding="async">
   <div class="zy-copy">
    <h2 id="zy-faq-title">常见问题</h2>
    <div class="zy-questions">${commonQuestions.map(([q,a])=>`<details><summary>${e(q)}${ic('plus')}</summary><p>${e(a)}</p></details>`).join('')}</div>
   </div>
  </section>
  <section class="zy-reviews" data-section id="reviews" tabindex="-1" aria-labelledby="zy-reviews-title">
   <h2 id="zy-reviews-title" class="zy-sr">用户评价示例</h2>
   <div class="zy-suds" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
   <div class="zy-voices">${exampleReviews.map(reviewBubble).join('')}</div>
   <div class="zy-landscape" role="img" aria-label="师生在摊开的书上读书，互相搀扶着登上金色梯子"></div>
   <div class="zy-end"><small>示例评价</small><a class="zy-return" data-panel="start" href="#start">返回首页 ${ic('arrow-up')}</a></div>
  </section>
 </div>`;
 paint();bindFront($('.zy-landing'));
}

