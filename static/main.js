'use strict';
const $=(s,p=document)=>p.querySelector(s), all=(s,p=document)=>Array.from(p.querySelectorAll(s));
const main=$('#main'),nav=$('#nav'),dialog=$('#dialog'),modal=$('#modal');
const e=x=>String(x??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const ic=(n,cl='')=>n?`<i data-lucide="${n}" class="${cl}" aria-hidden="true"></i>`:'';
const btn=(text,action,icon='',cl='')=>`<button type="button" class="${cl}" data-do="${e(action)}">${ic(icon)}${text}</button>`;
const badge=(x,c='')=>`<span class="pill ${c}">${e(x)}</span>`;
const help=s=>`<div class="help">${s}</div>`;
const repairLatexExpr=s=>{
 let x=String(s??'');
 const map={'∞':'\\infty ','→':'\\to ','−':'-','－':'-','×':'\\times ','÷':'\\div ','≤':'\\le ','≥':'\\ge ','≠':'\\ne ','·':'\\cdot ','±':'\\pm ','（':'(','）':')'};
 for(const [a,b] of Object.entries(map))x=x.split(a).join(b);
 x=x.split('\\cdot\\cdot\\cdot').join('\\cdots ');
 let stack=[],m,re=/\\(begin|end)\{([^{}]+)\}/g;
 while((m=re.exec(x))){if(m[1]==='begin')stack.push(m[2]);else if(stack.length&&stack[stack.length-1]===m[2])stack.pop();}
 for(let i=stack.length-1;i>=0;i--)x=x.replace(/\s*$/,'')+` \\end{${stack[i]}}`;
 let depth=0;for(const ch of x){if(ch==='{')depth++;else if(ch==='}'&&depth>0)depth--;}
 if(depth>0)x+='}'.repeat(depth);
 let lc=(x.match(/\\left(?![a-zA-Z])/g)||[]).length,rc=(x.match(/\\right(?![a-zA-Z])/g)||[]).length;
 if(lc>rc)x+=' \\right.'.repeat(lc-rc);
 return x.trim();
};
const repairMath=s=>{
 let x=String(s??'');
 x=x.replace(/^[ \t]*<\s*(\d{1,3})\s*>[ \t]*/gm,'($1) ');
 x=x.replace(/^[ \t]*\\langle\s*(\d{1,3})\s*\\rangle[ \t]*/gm,'($1) ');
 x=x.replace(/(\$\$\s*)<\s*(\d{1,3})\s*>/g,'$1($2)\\ ');
 x=x.replace(/(\$\$\s*)\\langle\s*(\d{1,3})\s*\\rangle/g,'$1($2)\\ ');
 x=x.replace(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:\\.|[^$\n\\])+\$)/g,tok=>{
  let a,b;
  if(tok.startsWith('\\[')){a='\\[';b='\\]';}
  else if(tok.startsWith('\\(')){a='\\(';b='\\)';}
  else if(tok.startsWith('$$')){a='$$';b='$$';}
  else{a='$';b='$';}
  return a+repairLatexExpr(tok.slice(a.length,tok.length-b.length))+b;
 });
 if(((x.match(/\$\$/g)||[]).length%2)===1)x=x.replace(/\s*$/,'')+' $$';
 return x;
};
const cleanText=s=>repairMath(String(s??'')
 .replace(/<div[^>]*>\s*<img[^>]*>\s*<\/div>/gi,'[图片/图表，请核对原件补全条件]')
 .replace(/<img[^>]*>/gi,'[图片/图表，请核对原件补全条件]')
 .replace(/!\[[^\]]*\]\([^)]*\)/g,'[插图，请补充必要条件]')
 .replace(/<\/?(?:div|span|p|br|center|figure|figcaption|table|tr|td|th|sub|sup|b|i|strong|em)(?:\s[^>]*)?>/gi,'')
 .replace(/&nbsp;/g,' '));
const rich=s=>`<div class="rich">${e(cleanText(s))}</div>`;
const empty=(s='暂时没有内容',icon='inbox')=>`<div class="empty">${ic(icon)}${e(s)}</div>`;
const opts=(list,val)=>list.map(x=>`<option ${x===val?'selected':''}>${e(x)}</option>`).join('');
const sub=(x,icon='')=>`<button type="submit" class="btn primary">${ic(icon)}${x}</button>`;
const panel=(title,icon,body,extra='',style='')=>`<section class="panel ${style}">${title?`<div class="card-top"><h2>${ic(icon)}${title}</h2>${extra}</div>`:''}${body}</section>`;
const heading=(t,desc,actions='')=>`<div class="section-title"><div><h1>${e(t)}</h1><p>${e(desc)}</p></div><div class="actions">${actions}</div></div>`;
const dateStr=(diff=0)=>{let d=new Date();d.setDate(d.getDate()+diff);return [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-')};
const dateCN=v=>{if(!v)return '未设截止';let z=v.slice(0,10);return e((z===dateStr()?'今天':z===dateStr(1)?'明天':z===dateStr(-1)?'昨天':z.slice(5).replace('-','/'))+' '+v.slice(11,16))};
let token=sessionStorage.getItem('zy-token')||'',S,teacher=false,me,people,tab=-1,period=7,toastId,route='home',chatCtx=null,photoURLs={};
const handlers={};
function paint(node=document){
 if(typeof mountFigures==='function')mountFigures(node);
 if(typeof loadDiagrams==='function')loadDiagrams(node);
 lucide.createIcons({attrs:{'aria-hidden':'true'}});
 if(window.renderMathInElement)all('.rich',node).forEach(x=>{if(!x.dataset.ready){
 renderMathInElement(x,{delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false},{left:'$',right:'$',display:false}],throwOnError:false,trust:false,maxExpand:300});x.dataset.ready='1'}});
}
function toast(msg){let b=$('#toast');b.textContent=msg;clearTimeout(toastId);toastId=setTimeout(()=>b.textContent='',2400)}
function error(msg){if(dialog.open){$('#modalError').textContent=msg;$('#modalError').scrollIntoView({block:'nearest'})}else toast(msg)}
function show(title,content,wide=false){
 if(dialog.open){stopMobilePoll();modal.ondragover=modal.ondragenter=modal.ondragleave=modal.ondrop=null}
 rememberDialog(title);

 modal.innerHTML=`<div class="spread modal-header"><div class="pop-caption">${btn('返回','dialogBack','arrow-left','link miniBack')}<h2>${e(title)}</h2></div><button class="close"  data-do="close" aria-label="关闭">${ic('x')}</button></div><div class="modal-body"><div class="err" id="modalError" role="alert"></div>${content}</div>`;
 dialog.className=wide?'wide':'';if(!dialog.open)dialog.showModal();dialog.scrollTop=0;paint(modal)
}
function closeModal(){dialogHistory.length=0;dialog.close()}
handlers.close=closeModal;
async function call(path,data={}){
 let res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Session':token},body:JSON.stringify(data)});
 let v=await res.json();if(!res.ok)throw Error(v.error||'服务暂不可用');return v;
}
let catalogPromise=null;
function syncLibrary(){
 library=[...(S?.studio?.personalBank||[]),...catalog];
 chosen.forEach(id=>{if(!byId(id))chosen.delete(id)})
}
function preloadCatalog(){
 if(catalog.length&&sources.length)return Promise.resolve();
 if(catalogPromise)return catalogPromise;
 const owner=token;
 catalogPromise=Promise.all([
  catalog.length?null:call('catalog').then(v=>{if(owner===token)catalog=(v.items||[]).map(displayScan)}),
  sources.length?null:call('calcShelf').then(v=>{if(owner===token)sources=(v.books||[]).map(b=>({...b,title:calcName(b.title)}))})
 ]).then(()=>{
  if(owner!==token)return;
  syncLibrary();
  const page=(route||'').split(':')[0];
  if(['bank','sources','books','hub','project','reader'].includes(page)&&!dialog.open)render(false)
 }).catch(()=>{}).finally(()=>{if(owner===token)catalogPromise=null});
 return catalogPromise
}
async function load(){
 [S,shelf]=await Promise.all([call('state'),call('books').then(v=>v.items)]);
 if(!shelf.some(b=>b.id===bookScope))bookScope='';
 syncLibrary();
 teacher=S.me.role==='teacher';me=S.me;
 people=Object.fromEntries(S.people.map(p=>[p.id,teacher&&p.nickname&&S.people.some(r=>r.id!==p.id&&r.name===p.name)?p.name+'（'+p.nickname+'）':p.name]));
 if(!catalog.length||!sources.length)preloadCatalog()
}
function go(s){
 closeModal();
 if(s===route){render();return}
 recordVisit();history.pushState({zy:true,prev:route,who:me?.id||''},'','#'+s);navigate(s)
}
handlers.go=(...v)=>go(v.join(':'));
const task=id=>S.tasks.find(a=>a.id===id), take=id=>S.attempts.find(a=>a.id===id), attempts=t=>S.attempts.filter(a=>a.task===t.id);
const latest=t=>attempts(t)[0];
function wrong(){return S.attempts.filter(a=>a.published).flatMap(a=>a.items.map((q,i)=>({a,q,i})).filter(({q})=>q.status==='需订正'))}
function resolved(a,q){return a.mastered||S.attempts.some(b=>b.previous===a.id&&b.focus===q.num&&b.published&&(b.mastered||b.items.every(x=>x.status==='正确')))}
const symbols={高等数学:'sigma',线性代数:'grid-3x3',概率论:'chart-spline',大学物理:'atom',光学工程:'sun',电路分析:'circuit-board',信号与系统:'audio-lines',计算机:'code',数学建模:'chart-column',数值分析:'calculator',矩阵分析:'grid-2x2',最优化理论:'trending-down',机器学习:'brain',三维视觉:'box',随机过程:'shuffle',统计推断:'chart-line',科研方法:'microscope',学术英语:'languages',经济学原理:'chart-line',计量经济学:'chart-column',数学:'radical',物理:'atom',英语:'languages',语文:'book-open',化学:'flask-conical',生物:'leaf',其他:'notebook-pen'};
const subject=x=>`<span class="symbol ${e(x)}">${ic(symbolOf(x))}</span>`;
const studentName=id=>people[id]||'学生';
function status(t){
 let rows=attempts(t),a=rows[0];
 if(teacher)return rows.some(a=>!a.published)?0:rows.length?2:1;
 if(!a)return t.examClosed?4:0;
 if(!a.published||a.items.some(q=>q.status==='待核'))return 2;
 return rows.some(x=>x.items.some(q=>q.status==='需订正'&&!resolved(x,q)))?1:3;
}
const taskLabels=()=>teacher?['待复核','未收到','已发布反馈']:['待完成','待订正','待复核','已完成',...(S.tasks.some(t=>t.examClosed&&!latest(t))?['已截止']:[])];
function todo(t){
 let s=status(t),a=latest(t),rows=attempts(t);
 if(!teacher&&s===1)a=rows.find(x=>x.items.some(q=>q.status==='需订正'&&!resolved(x,q)));
 let action=teacher?'go:manage:'+t.id:!a?'submit:'+t.id:'go:review:'+a.id;
 let label=teacher?['去复核','看详情','查看'][s]:['去提交','去订正','查看','看反馈'][s];
 if(!teacher&&!a){
  if(t.needsReview)label='待核题面';
  if(t.teachingMode==='exam')label=t.examClosed?'已截止':t.examStarted?'继续测验':'开始测验'
 }
 let due=t.due||'',info=teacher?`${new Set(rows.map(a=>a.student)).size} 人已交 · ${rows.filter(a=>!a.published).length} 份待复核`:
       !a?(due?dateCN(due)+' 截止':'不限时间'):dateCN(a.created)+' 提交';
 let by=t.personal?'个人练习':S.people.find(x=>x.role==='teacher')?.name||'自主练习';
 return `<div class="task">${subject(t.subject)}<div class="info"><h3>${btn(e(t.title),action)}</h3><div class="meta"><span>${e(t.subject)}</span><span class="teacher-label">·　${e(t.teachingMode==='exam'?'独立测验':teacher?t.kind:by)}</span><span class="${!s&&!teacher&&due&&due.slice(0,10)<=dateStr()?'urgent':''}">${ic(teacher?'users':'clock-3')}${info}</span></div></div>${btn(label,action,'','btn sm')}</div>`
}
function tasksPanel(){
 let labels=taskLabels(),groups=labels.map((_,n)=>S.tasks.filter(t=>subjectOK(t)&&status(t)===n).sort((a,b)=>n?b.created.localeCompare(a.created):(a.due||'z').localeCompare(b.due||'z')));
 if(tab<0)tab=Math.max(0,groups.findIndex(g=>g.length));
 let list=groups[tab]||[];
 let filters=`<div class="filter">${labels.map((l,i)=>btn(e(l)+'<span>'+groups[i].length+'</span>','tab:'+i,'',tab===i?'active':'')).join('')}</div>`
 return panel('','',`<div class="tray">${filters}<input type="search" class="search" placeholder="搜索作业或学科" aria-label="搜索作业或学科" data-search=".tasklist .task"></div><div class="tasklist">${list.length?list.map(todo).join(''):empty('这个分类下暂时没有作业','circle-check-big')}</div>`)

}
handlers.tab=i=>{tab=+i;render(false)};
handlers.period=()=>{period=period===7?30:7;render(false)};
function report(){
 let days=Array.from({length:period},(_,i)=>dateStr(i+1-period)),list=S.attempts.filter(a=>days.includes(a.created.slice(0,10)));
 let items=list.filter(a=>a.published&&(!a.personal||a.exact)).flatMap(a=>a.items).filter(q=>q.status!=='待核'),vals=days.map(d=>list.filter(a=>a.created.startsWith(d)).length);
 let counts=period===7?vals:Array.from({length:6},(_,i)=>vals.slice(i*5,i*5+5).reduce((a,b)=>a+b,0));
 let max=Math.max(1,...counts),bad=items.filter(x=>x.status==='需订正').length;
 let metrics=[['提交作业',list.length],['有效题数',items.length],[teacher?'待复核':'正确率',teacher?list.filter(a=>!a.published).length:items.length?Math.round((1-bad/items.length)*100)+'%':'—']];
 return panel(teacher?'班级概览':'学习概览','chart-no-axes-combined',`<div class="stats">${metrics.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div><div class="spread" style="margin-bottom:12px"><span class="muted">提交趋势</span><small>${period===7?'每日':'每 5 天'} · 份</small></div><div class="chart">${counts.map((v,i)=>{
 let label=period===7?['日','一','二','三','四','五','六'][new Date(days[i]+'T09:00').getDay()]:days[i*5].slice(5).replace('-','/');
 return `<div class="bar ${v===max?'peak':''}" tabindex="0" data-value="${v} 份" aria-label="${label}提交 ${v} 份"><i style="height:${v/max*90}px"></i><span>${period===7?'周'+label:label}</span></div>`
 }).join('')}</div>`,btn('近 '+period+' 天','period','calendar-days','muted'))
}
function wrongLine({a,q,i}){
 return `<div class="task"><div class="info"><h3>${btn(e(q.skill||'第 '+q.num+' 题'),'go:review:'+a.id+':'+i)}${badge(resolved(a,q)?'已巩固':q.cause,resolved(a,q)?'green':'gold')}</h3><p class="muted">${e(teacher?studentName(a.student)+' · ':task(a.task).subject+' · ')}${e(task(a.task).title)} · 第 ${e(q.num)} 题</p></div>${btn('回顾','go:review:'+a.id+':'+i,'','btn sm')}</div>`
}
function errorsPage(){
 let list=wrong().filter(x=>subjectOK(task(x.a.task)));
 if(teacher){
 let groups=groupSets(S.attempts.filter(a=>a.student!==me.id));
 return heading('错因分析','按题号和错误原因分组，可为选中的学生发布相同提示。',btn('按学生查看','roster','users','btn'))+`<div class="stack">${panel('同题错因分组','network',groups||empty('暂时没有发现错题'))}${panel('已发布的错题','book-marked',list.map(wrongLine).join('')||empty(),'<input class="search" data-search=".task" placeholder="搜索姓名或知识点">')}</div>`}
 return heading('错题本','按学科回看错题与订正过程。',btn('知识追踪','go:report','activity','btn')+btn('请小知总结','prompt:1','sparkles','btn primary'))+
 subjectBar(wrong().map(x=>task(x.a.task)))+panel('我的错题','book-open-check',list.map(wrongLine).join('')||empty('复核后的错题会出现在这里'),'<input class="search" data-search=".task" placeholder="搜索知识点、错因或作业">')
}
function recordsPage(){
 if(isSolo())return heading('师生答疑','关联老师后，选择想讨论的作答分享给老师。',btn('找老师','go:mentor','user-round-search','btn primary'));
 return heading('师生答疑','在具体题目下提问或回复。学生与 AI 的私人对话默认不共享。')+panel('题目讨论','messages-square',S.attempts.filter(a=>a.published&&!a.personal&&(!teacher||a.student!==me.id)).sort((a,b)=>(b.messages.at(-1)?.created||b.created).localeCompare(a.messages.at(-1)?.created||a.created)).map(a=>`<div class="task"><div class="info"><h3>${e(task(a.task).title)}${teacher?badge(studentName(a.student)):''}</h3><div class="muted">${e(a.messages.at(-1)?.text.slice(0,72)||'还没有提问')}</div></div>${btn('查看讨论','go:review:'+a.id+':'+(a.messages.at(-1)?.index||0),'message-circle','btn sm')}</div>`).join('')||empty('发布反馈后可以在这里讨论'))
}
function avatar(){
 return `<span class="avatar"><svg viewBox="0 0 48 48"><rect width="48" height="48" fill="${teacher?'#e1e7fe':'#ffdfbc'}"/><circle cx="24" cy="25" r="16" fill="#51372c"/><path d="M7 49Q11 37 24 37Q38 37 42 49" fill="#4488f4"/><rect x="20" y="32" width="8" height="9" rx="4" fill="#ffcfac"/><circle cx="24" cy="24" r="13" fill="#ffddb9"/><path d="M10 26Q6 7 23 7Q40 7 38 26Q28 22 25 15Q21 21 10 26" fill="#50342d"/><g fill="#382929"><ellipse cx="19" cy="26" rx="1.3" ry="2"/><ellipse cx="29" cy="26" rx="1.3" ry="2"/></g><path d="M21 31Q24 34 27 31" stroke="#8c4032" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg></span>`
}
function render(top=true){
 releaseFront();
 if(route==='tour')return tourPage();
 if(route==='start'||!S)return frontPage();
 document.body.classList.remove('at-front');document.title='知因 · '+(teacher?'教师工作台':'学习空间');
 let [page,id,i]=route.split(':');
 let links=teacher?{home:'首页',tasks:'作业批改',errors:'错因分析',lesson:'讲评课',bank:'教学题库',ai:'小知问答'}:{home:'首页',tasks:'我的作业',errors:'错题本',bank:'练习中心',lesson:'讲评课',ai:'AI 学伴'};
 nav.innerHTML=`<button class="brand" title="返回知因进入页" data-do="go:start">${logoImg}</button><nav>${Object.entries(links).map(([k,v])=>btn(v,'go:'+k,k==='ai'?'sparkles':'',(k===page||k==='bank'&&['books','hub','project','reader','sources'].includes(page))?'active':'')).join('')}</nav><div class="nav-tools">${S.demo?btn(teacher?'切换学生端':'切换教师端','switch','repeat-2','switch'):btn(teacher?'教师端':'学生端','account','school','switch')}<button class="bell ${news().length?'hot':''}" data-do="news" aria-label="通知">${ic('bell')}</button>${btn(avatar()+'<span class="who">'+e(me.name)+'</span>'+ic('chevron-down'),'account','','user')}</div>`;
 $('#footer').innerHTML=`知因 · ${S.demo?'演示班级，请勿填写真实个人信息　':isSolo()?'个人空间　':S.connection.kind==='direct'?'一对一辅导　':'班级空间　'}${S.demo?btn('登录','auth:login','','link')+'　'+btn('注册','auth:register','','link'):btn('账户信息','account','','link')}`;
 if(page==='tasks'&&id){try{filterSubject=decodeURIComponent(id)}catch{filterSubject=''}}
 if(!teacher&&S.tasks.some(t=>t.examRunning)&&['bank','ai'].includes(page)){
  main.innerHTML=panel(page==='bank'?'练习中心':'AI 学伴','clock-3','<p>独立测验期间暂时停用，交卷或截止后恢复。</p>',btn('刷新状态','reloadTasks','refresh-cw','btn sm'))
 }else if(page==='tasks')main.innerHTML=heading(teacher?'作业批改':'我的作业',me.classname+(filterSubject?' · '+filterSubject:''),teacher?btn('布置作业','create','plus','btn')+btn('拍照批改','scanPaper','camera','btn primary'):btn('上传作业','pick','camera','btn primary'))+subjectBar([...S.tasks,...S.studio.subjects.map(c=>({subject:c.name}))])+tasksPanel();
 else if(page==='errors')main.innerHTML=errorsPage();
 else if(page==='messages')main.innerHTML=recordsPage();
 else if(page==='ai')main.innerHTML=chatPage();
 else if(page==='review'&&take(id))main.innerHTML=reviewPage(take(id),i);
 else if(page==='manage'&&teacher&&task(id))main.innerHTML=managePage(task(id));
 else if(page==='books')main.innerHTML=bookPage();
 else if(page==='hub')main.innerHTML=hubPage(id);
 else if(page==='project')main.innerHTML=projectPage(id);
 else if(page==='bank')main.innerHTML=bankPage();
 else if(page==='sources')main.innerHTML=sourcesPage();
 else if(page==='reader')main.innerHTML=readerPage(id,i);
 else if(page==='archive'&&teacher)main.innerHTML=archivePage();
 else if(page==='lesson')main.innerHTML=lessonPage(id);
 else if(page==='mentor')main.innerHTML=mentorPage();
 else if(page==='report')main.innerHTML=learningPage(id);
 else main.innerHTML=homePage();
 if(page!=='home')main.insertAdjacentHTML('afterbegin',`<div class="trail">${btn('返回','back','arrow-left','link')}<span></span>${btn('工作台','go:home','house','link')}</div>`);
 else main.insertAdjacentHTML('beforeend','<div class="home-back">'+btn('返回进入页','go:start','arrow-left','link')+'</div>');
 const running=!teacher&&S.tasks.find(t=>t.examRunning);
 if(running)main.insertAdjacentHTML('afterbegin',`<div class="exam-ribbon"><span>独立测验中 · ${e(running.title)}　${dateCN(running.due)} 截止</span>${btn('继续答题','submit:'+running.id,'arrow-right','btn sm')}</div>`);
 paint();if(page==="report")drawInsights();if(top)window.scrollTo(0,0);
 if($('.chatlog'))$('.chatlog').scrollTop=$('.chatlog').scrollHeight;
 if(i!=null&&$('#q'+CSS.escape(i)))$('#q'+CSS.escape(i)).scrollIntoView({block:'start'});
}
window.addEventListener('popstate',ev=>navigate(routeFromLocation(),ev.state));
document.addEventListener('click',async ev=>{
 const target=ev.target.closest('[data-do]');if(!target||target.disabled)return;
 const [key,...v]=target.dataset.do.split(':');if(!handlers[key])return;
 try{target.disabled=true; await handlers[key](...v)}catch(ex){error(ex.message)}finally{target.disabled=false}
});
document.addEventListener('input',ev=>{let sel=ev.target.dataset.search;if(sel)all(sel).forEach(n=>n.hidden=!n.textContent.toLowerCase().includes(ev.target.value.trim().toLowerCase()))});
document.addEventListener('submit',async ev=>{
 ev.preventDefault();let f=ev.target,action=f.dataset.form;if(!handlers[action]||f.dataset.busy)return;
 let v=Object.fromEntries(new FormData(f)),b=ev.submitter||$('button[type=submit]',f),prior=b?.innerHTML;
 if(dialog.open)$('#modalError').textContent='';
 f.dataset.busy='yes';if(b){b.disabled=true;b.innerHTML=ic('loader-circle','wait')+(f.dataset.wait||'处理中…');paint()}
 try{await handlers[action](v,f,ev.submitter)}catch(ex){error(ex.message)}
 finally{delete f.dataset.busy;if(b){b.disabled=false;b.innerHTML=prior}}
});
function news(){
 let seen=Number(localStorage.getItem('zyread-'+me.id)||0);
 return S.attempts.flatMap(a=>{
 let t=task(a.task),last=a.messages.filter(m=>m.who!==me.id).at(-1);
 return [[teacher&&!a.byTeacher?a.created:!teacher&&!a.personal&&a.published?a.publishedAt||a.created:null,teacher?studentName(a.student)+' 提交了作业':'老师已发布反馈'],[last?.created,'收到新回复']].filter(([time])=>time&&Date.parse(time)>seen).map(([time,s])=>({time,title:t.title,text:s,id:a.id}))
 }).concat(S.lessons.filter(x=>Date.parse(x.created)>seen).map(x=>({time:x.created,title:task(x.task)?.title||'讲评课',text:teacher?'已发起讲评':'有新讲评等你回应',lesson:x.id}))).sort((a,b)=>b.time.localeCompare(a.time))
}
handlers.news=async()=>{await load();show('消息通知',news().map(v=>`<div class="task"><div class="info"><h3>${e(v.text)}</h3><p class="muted">${e(v.title)} · ${dateCN(v.time)}</p></div>${btn('查看',v.lesson?'go:lesson:'+v.lesson:'go:review:'+v.id,'','link')}</div>`).join('')||empty('没有新消息'));localStorage.setItem('zyread-'+me.id,Date.now());$('.bell').classList.remove('hot')};
async function identify(type,d={}){
 let result=await call(type,d);forgetGrading();token=result.token;sessionStorage.setItem('zy-token',token);
 for(let u of Object.values(photoURLs))URL.revokeObjectURL(u.href);photoURLs={};resetFigures();chatCtx=null;drafts.clear();clearPractice();clearBooks();prefill='';filterSubject='';lessonDraft=null;
 closeModal();await load();
 if(['start','tour'].includes(route))history.pushState({zy:true,prev:route,who:me.id},'','#home');else history.replaceState(null,'','#home');
 route='home';tab=-1;render()
}
handlers.switch=()=>identify('demo',{teacher:!teacher,student:S.lessons[0]?.cards?.[0]?.student||'lin'});
handlers.account=()=>show('我的账户',`<div class="fields"><div class="row">${avatar()}<div><h3>${e(me.name)} · ${teacher?'教师':'学生'}</h3><small>${e(me.classname)} ${S.demo?'（模拟数据）':''}</small></div></div>${!S.demo?`<div class="identity-info"><span>登录昵称　${e(me.login)}</span><div class="tray"><span>真实姓名　${e(me.realName||'未填写')}</span>${btn(me.realName?'修改':'补充姓名','editIdentity','pencil','link')}</div></div>`:''}${S.code?help('班级邀请码 <b>'+S.code+'</b>，请提供给本班学生。'):''}${btn(teacher?'学生与邀请':'我的老师','go:mentor','users','btn')}${btn('师生答疑','go:messages','messages-square','btn')}${btn('科目与项目','go:hub','folders','btn')+btn('查看统计','go:report','chart-column','btn')}${S.demo?help('可切换师生体验。注册个人账号无需班级邀请码。')+btn('注册新账户','auth:register','','btn primary')+btn('已有账号，去登录','auth:login','','btn'):btn('退出账户，回到进入页','logout','log-out','btn')}</div>`);
handlers.logout=async()=>{
 await call('logout');forgetGrading();token='';sessionStorage.removeItem('zy-token');S=me=null;people={};teacher=false;
 for(const u of Object.values(photoURLs))URL.revokeObjectURL(u.href);
 photoURLs={};resetFigures();drafts.clear();clearPractice();clearBooks();chatCtx=null;lessonDraft=null;prefill='';catalogPromise=null;
 closeModal();history.replaceState(null,'','#start');route='start';render()
};
function identityInput(required=true){
 return field('真实姓名','realName',me?.realName||'',(required?'required ':'')+'autocomplete="name" maxlength="32" placeholder="用于老师核对作业"')
}
handlers.editIdentity=()=>show('真实姓名',`<form data-form="saveIdentity">${identityInput()}<small>更改姓名不会改变登录昵称。学生姓名只提供给本人和相关教师。</small>${sub('保存姓名','check')}</form>`);
handlers.saveIdentity=async d=>{await call('identity',d);await load();closeModal();render(false);toast('姓名已保存')};
handlers.auth=(type,role='student')=>{
 const reg=type==='register',isTeacher=role==='teacher';
 show(reg?'注册知因账户':'登录知因',`<form data-form="identify" class="fields">
 <div class="mode-select"><div>
 ${[['login','已有账号登录'],['register','注册新账号']].map(([k,v])=>`<label><input type="radio" name="authTab" value="${k}" ${type===k?'checked':''}><span>${v}</span></label>`).join('')}
 </div></div>
 <input type="hidden" name="type" value="${type}">
 ${reg?`<div class="filter">${['teacher','student'].map(r=>btn(r==='teacher'?'我是教师':'我是学生','auth:register:'+r,'',role===r?'active':'')).join('')}</div>
 <input type="hidden" name="role" value="${role}">`:''}
 <small class="muted">${reg?'注册后可长期保存作业、错题与学习进度，学生自学无需班级邀请码。':'请输入注册时的登录昵称和密码。首次来访可先点下方「免注册体验」。'}</small>
 <label>登录昵称<input autocomplete="username" name="login" required minlength="1" maxlength="48" placeholder="${reg?'1 至 48 个字符，用这个昵称登录':'输入昵称或原用户名'}"></label>
 ${reg?`<label><span id="fullNameLabel">真实姓名${isTeacher?'':'（自学可不填）'}</span><input autocomplete="name" name="realName" maxlength="32" ${isTeacher?'required':''} placeholder="${isTeacher?'用于本人资料，公开展示昵称':'供老师核对作业，同学不可见'}"></label>
 ${isTeacher?'<label>新建班级名称<input name="classname" maxlength="30" required placeholder="例如 矩阵分析一班"></label>':'<label>班级邀请码（选填）<input name="room" placeholder="留空即可先进入个人空间" maxlength="10"></label>'}`:''}
 <label>密码<input type="password" autocomplete="${reg?'new':'current'}-password" minlength="8" maxlength="150" placeholder="至少 8 位" required name="password"></label>
 ${sub(reg?'注册并进入空间':'登录')}
 <div class="actions" style="justify-content:space-between;flex-wrap:wrap">
 ${reg?btn('已有账户，去登录','auth:login','','link'):btn('忘记密码？','forgotHint','','link')}
 ${btn('免注册体验','startDemo','compass','link')}
 </div></form>`);
 const room=$('[name=room]',modal);
 if(room)room.oninput=()=>{
  const required=!!room.value.trim();$('[name=realName]',modal).required=required;
  $('#fullNameLabel').textContent=required?'真实姓名（加入班级必填）':'真实姓名（自学可不填）'
 }
 all('[name=authTab]',modal).forEach(r=>r.onchange=()=>handlers.auth(r.value,role));
};
handlers.forgotHint=()=>show('忘记密码',`<div class="fields">${help('本班学生请联系任课老师，在「班级成员」中帮你重置密码。<br>个人自学或教师账户，请联系站点管理员协助重置。')}<div class="tray">${btn('返回登录','auth:login','','btn primary')}${btn('免注册体验','startDemo','compass','btn')}</div></div>`);
handlers.identify=d=>identify(d.type,d);
async function boot(){
 route=routeFromLocation();
 try{
  if(token)await load();
  else if(!['start','tour'].includes(route)){
   let target=route;
   await identify('demo');
   if(['books','bank','tasks','lesson','ai','report','errors','hub','sources'].includes(target))go(target);
   return
  }
  render();resumeGrading()
 }catch(err){
  if(err.message==='请重新登录'){sessionStorage.removeItem('zy-token');token='';route='start';frontPage()}
  else main.innerHTML=empty(err.message)
 }
}
