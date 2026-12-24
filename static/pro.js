'use strict';
let catalog=[],library=[],chosen=new Set(),pageNo=0,filters={},runIds=[];
let fieldsOpen=false;
function clearPractice(){fieldsOpen=false;chosen.clear();runIds=[];filters={};pageNo=0}
function modeSelect(){
 return `<label>复核力度<select name="mode"><option value="fast">快速批改（推荐）</option><option value="deep">交叉复核</option><option value="max">疑难题复核</option></select></label>`
}
function modelPicker(){
 return `<details class="modelChoice"><summary>批改方式 · 默认快速批改与数学验算</summary><div class="fields">${modeSelect()}<small>快速模式调用 1 次模型，另两种最多 3 次，耗时和比赛积分会增加。所有模式会尝试精确核对有理数运算、部分一元多项式及其微积分、二阶行列式和低秩近似题。复杂条件、图形和证明请人工复核。</small></div></details>`
}
function auditBlock(q){
 let a=q.audit;
 if(!a)return '';
 let vs=q.verification_status||'not_verified';
 let vtext={verified:'程序核验：结论一致',mismatch:'程序核验：结果冲突',conflict:'模型复核存在分歧',not_verified:'未核验'}[vs]||'未核验';
 let vcl=vs==='verified'?'green':vs==='not_verified'?'gray':'gold';
 let mode={max:'更强模型独立求解 · 复核',deep:'独立解题 · 交叉复核',fast:'单次模型初批'}[a.mode]||'离线客观题';
 return `<div class="auditbox teacher-only"><div class="spread"><span>${badge('教师内部信息','gray')} ${badge(a.tag,q.status==='待核'?'gold':'gray')} ${badge(vtext,vcl)}</span><small>${e(mode)}</small></div>
 ${rich(a.reason)}${a.extra?rich(a.extra):''}${a.independent?`<details><summary>查看独立解答与评分要点</summary>${info('独立解答',a.independent)+info('评分要点',a.rubric)}</details>`:''}</div>`
}
const pointsInput=q=>`<div class="two">${field('得分（选填）','points',q.points??'','type="number" min="0" step="0.01"')+field('满分（选填）','maximum',q.maximum??'','type="number" min="0.01" step="0.01"')}</div>`;
function scoreHeader(a){
 if(!a.items.length||a.items.some(q=>!q.maximum||q.status==='待核'))return '';
 let n=+a.items.reduce((sum,q)=>sum+q.points,0).toFixed(2),m=+a.items.reduce((sum,q)=>sum+q.maximum,0).toFixed(2);
 return `<div class="resultbar"><div class="tray"><h3>${a.personal?'本次自测':a.published?'本次得分':'复核前得分'}　${n} / ${m} 分</h3>${btn('知识追踪','go:report:'+(teacher?a.student:''),'chart-no-axes-combined','link')}</div><div class="progress"><i style="width:${n/m*100}%"></i></div></div>`
}
function references(m){
 if(!m.sources?.length)return '';
 return `<details class="refer"><summary>检索到的相关资料 · ${m.sources.length}</summary>${m.sources.map((r,i)=>`<div class="thread"><b>[${i+1}] ${e(r.source)} · ${e(r.title)}</b>${rich(r.body)}${bookButtons(r)}</div>`).join('')}</details>`
}
function optionList(k,title,values){
 return `<label>${title}<select data-filter="${k}"><option value="">全部</option>${values.map(v=>`<option value="${e(v)}" ${filters[k]===v?'selected':''}>${e(v)}</option>`).join('')}</select></label>`
}
function bankPage(){
 let matches=(r,keys)=>keys.every(k=>!filters[k]||r[k]===filters[k]);
 const entries=(k,keys=[])=>[...new Set(library.filter(r=>matches(r,keys)).map(r=>r[k]))];
 let allCourses=[...courseDirectory().values()].filter(c=>(!filters.stage||c.levels.has(filters.stage))&&(!filters.area||c.area===filters.area)).sort((a,b)=>Number(!!b.id)-Number(!!a.id));
 let selectors=optionList('stage','学段',['本科','研究生','高中','初中','小学','其他'])+optionList('area','学科方向',S.studio.areas)+optionList('subject','科目',allCourses.map(c=>c.name))+optionList('skill','知识点',entries('skill',['stage','area','subject']))+optionList('kind','题型',entries('kind'))+optionList('diff','难度',['基础','进阶','挑战','未分级']);
 const actions=teacher?btn('出题记录','go:archive','history','btn')+btn('布置作业','create','send','btn primary'):
   btn('错题本','go:errors','book-marked','btn')+btn('知识追踪','go:report','chart-no-axes-combined','btn primary');
 const extras=btn('新建科目','newCourse','folder-plus','link')+btn('批量导入','importQuestion','file-up','link')+btn(teacher?'录入题目':'录入练习','newQuestion','plus','btn sm');
 const detail=teacher?'查看解析，挑选题目发给班级或指定学生。':'自主练习 · 交卷后查看已有解析，练习记录仅自己可见。';
 return `<div class="bank-top ${teacher?'faculty':'learner'}">${heading(teacher?'教学题库':'练习中心',detail,actions)}
 <div class="bank-line"><span>${ic(teacher?'library-big':'notebook-pen')}${catalog.length.toLocaleString('zh-CN')} 道公共题 · ${S.studio.personalBank.length} 道自建题</span>
 <div class="actions">${btn('科目与项目','go:hub','folders','link')+btn('课程资料','go:books','book-open','link')}</div></div></div>
 <div class="stack"><div class="panel studio-filter ${filters.scans?'calc-focus':''} ${fieldsOpen?'show-fields':''}"><div class="tray"><div class="filter">${[['','全部'],['本科','本科'],['研究生','研究生']].map(([v,t])=>btn(t,'stageQuick:'+v,'',!filters.onlyMine&&!filters.scans&&(!filters.stage&&!v||v&&filters.stage===v)?'active':'')).join('')}${btn(teacher?'我的原创题':'我的自建题','onlyMine','user-round',filters.onlyMine?'active':'')}</div>${teacher?'<div class="actions">'+extras+'</div>':'<details class="manage-practice"><summary>管理自建题</summary><div class="actions">'+extras+'</div></details>'}</div>
 <div class="calc-tools">${btn('高数原题','mathOnly','square-function',filters.scans?'active':'')+btn('高数资料','go:sources','book-open')}</div>
 <div class="selectorGrid" id="bankFields">${selectors}</div>${calcFilters()}<div class="searchrow">
 <button type="button" class="link bank-field-button" data-do="fieldsToggle" aria-controls="bankFields" aria-expanded="${fieldsOpen}">${ic('sliders-horizontal')}<span>${fieldsOpen?'收起':'筛选'}</span></button>${ic('search')}<input type="search" aria-label="搜索题库" placeholder="${filters.scans?'试试题号 288 或知识点':'题号、知识点或题干'}"  id="librarySearch" value="${e(filters.query)}" class="search">${btn('清除筛选','resetBank','rotate-ccw','link')}</div></div>
 <section class="panel" id="bankResults">${bankGrid()}</section></div>`
}
handlers.fieldsToggle=()=>{
 fieldsOpen=!fieldsOpen;$('.studio-filter').classList.toggle('show-fields',fieldsOpen);
 $('.bank-field-button').setAttribute('aria-expanded',String(fieldsOpen));
 $('.bank-field-button span').textContent=fieldsOpen?'收起':'筛选'
};
handlers.onlyMine=()=>{filters=filters.onlyMine?{}:{onlyMine:true};pageNo=0;render(false)};
function filtered(){
 return library.filter(r=>(!filters.onlyMine||r.mine)&&['stage','area','subject','kind','diff','skill'].every(k=>!filters[k]||r[k]===filters[k])&&matchesCalc(r))
}
const byId=id=>library.find(r=>r.id===id);
function bankGrid(){
 const list=filtered(),pages=Math.ceil(list.length/8)||1;
 pageNo=Math.min(pageNo,pages-1);
 let shown=list.slice(pageNo*8,pageNo*8+8);
 const n=chosen.size;
 return `<div class="tray banktop"><h3>匹配 ${list.length} 题</h3><div class="actions">
 ${n?btn('清空','clearChosen','','link'):''}${list.length?btn((teacher?'抽取 ':'随机选 ')+Math.min(list.length,5)+' 题','sampleFive','shuffle',n?'btn sm':'btn sm primary'):''}
 ${n?btn((teacher?'组卷发布':'开始练习')+' · '+n+' 题','useSet','arrow-right','btn primary'):''}</div></div>
 ${n?`<div class="picked">${[...chosen].map(id=>btn(e(byId(id).skill)+(byId(id).scan?' · 第 '+byId(id).no+' 题':'')+' ×','pickOne:'+id,'','pill')).join('')}</div>`:''}
 ${shown.map(q=>`<article class="task itemline"><div class="info">${q.scan?sourceQuestion(q):`<div class="actions">${badge(q.stage+' · '+q.subject)}${badge(q.skill,'gray')}${q.mine?badge('自建','green'):''}<small>${e(q.kind)} · ${e(q.diff)}</small></div>${sourceQuestion(q)}`}</div><div class="actions">${q.scan?bookRow(q.book,q.page):''}${btn(chosen.has(q.id)?'已选':teacher?'加入试卷':'加入练习','pickOne:'+q.id,chosen.has(q.id)?'check':'plus',chosen.has(q.id)?'btn sm primary':'btn sm')}${q.mine?btn('移除','studioRemove:question:'+q.id,'','muted'):''}${btn(teacher?(q.scan&&!q.auto&&!q.originalSolution?'查看原题':'看解析'):'单题练习','tryOne:'+q.id,'','link')}</div></article>`).join('')||(empty(filters.onlyMine?'还没有匹配的自建题，可以录入或导入。':'暂无匹配题目，可以切换筛选条件，或为这门课录入题目。')+'<div class="actions bank-empty">'+extrasForEmpty()+'</div>')}
 <div class="tray pager">${btn('上一页','bankMove:-1','chevron-left','link')}<small>第 ${pageNo+1} / ${pages} 页</small>${btn('下一页','bankMove:1','chevron-right','link')}</div>`
}
function extrasForEmpty(){return btn('录入题目','newQuestion','plus','btn')+btn('从表格导入','importQuestion','file-up','btn')}
function refill(){let el=$('#bankResults');el.innerHTML=bankGrid();paint(el)}
document.addEventListener('change',ev=>{
 let k=ev.target.dataset.filter;if(!k)return;
 filters[k]=ev.target.value;if(k==='stage'||k==='area')filters.subject='';
 if(['stage','area','subject'].includes(k)){filters.scans=false;filters.skill='';filters.source='';filters.chapter='';filters.judge=''}
 if(k==='source'||k==='chapter'){filters.skill='';if(k==='source')filters.chapter=''}
 pageNo=0;render(false)
});
document.addEventListener('input',ev=>{if(ev.target.id==='librarySearch'){filters.query=ev.target.value;pageNo=0;refill()}});
handlers.stageQuick=stage=>{filters={stage};pageNo=0;render(false)};
handlers.resetBank=()=>{filters={};pageNo=0;render(false)};
handlers.bankMove=n=>{pageNo=Math.max(0,pageNo+Number(n));refill();$('#bankResults').scrollIntoView({block:'start'})};
handlers.clearChosen=()=>{chosen.clear();refill()};
handlers.study=encoded=>{
 const skill=decodeURIComponent(encoded),match=library.find(r=>r.skill===skill);
 if(!match){toast('暂未收录该知识点，可从题库选择相关内容');return}
 filters={skill};pageNo=0;go('bank')
};
handlers.pickOne=id=>{
 if(chosen.has(id))chosen.delete(id);
 else{
  if(chosen.size>=20)throw Error('一份练习最多 20 题。');
  if(chosen.size&&byId([...chosen][0]).subject!==byId(id).subject)throw Error('只支持同一学科组卷。请先清空已选题。');
  chosen.add(id)
 }
 refill()
};
handlers.sampleFive=()=>{
 let rows=filtered();if(!rows.length)throw Error('当前没有可抽取的题目。');
 let sub=chosen.size?byId([...chosen][0]).subject:filters.subject||rows[0].subject;
 let pool=rows.filter(r=>r.subject===sub&&!chosen.has(r.id));
 if(!pool.length)throw Error('当前筛选下没有更多同学科题目。请清空已选或调整筛选。');
 let count=Math.min(5,pool.length,20-chosen.size);
 if(!count)throw Error('已达到 20 题上限。');
 for(let i=0;i<count;i++){
  let skills=new Set([...chosen].map(id=>byId(id).skill));
  let fresh=pool.filter(r=>!skills.has(r.skill));
  let src=fresh.length?fresh:pool,c=src[Math.floor(Math.random()*src.length)];
  chosen.add(c.id);pool=pool.filter(r=>r.id!==c.id)
 }
 refill();toast('已抽取 '+count+' 道'+sub+'题')
};
handlers.tryOne=async id=>{
 let q=byId(id);
 if(!teacher)return quiz([id]);
 let v=await call('collection',{ids:[id]});show(q.skill,sourceQuestion(q,'',true)+scanActions(q,true,true)+'<div class="hr"></div>'+rich(q.scan?calcName(v.reference):v.reference)+(q.scan&&q.auto?help('本站核算结果，使用前请复核。'):''),!!q.scan)
};
handlers.useSet=()=>{
 if(!chosen.size)throw Error('请先加入题目，或按当前条件抽取。');
 if(!teacher)return quiz([...chosen]);
 let rows=[...chosen].map(byId);
 show('预览并发布',`<form data-form="publishQuiz">${field('标题','title',rows[0].subject+' · '+rows.length+' 题小测','required maxlength="80"')}
 ${modeFields()}
 <label>发给<select name="target"><option value="">全班（不含一对一学生）</option>${students().map(p=>`<option value="${p.id}">${e(studentName(p.id))}</option>`).join('')}</select></label>
 <div class="scroll well">${rows.map((r,i)=>sourceQuestion(r,(i+1)+'. ')).join('')}</div>${help('可自动核对的题每题 1 分，解答题由你复核。教师复核并发布后，学生才能查看反馈。')+sub('确认布置','send')}</form>`,true);bindModeFields()
};
handlers.publishQuiz=async d=>{
 let bankIds=[...chosen],r=await call('create',{...d,utcOffset:new Date(d.due).getTimezoneOffset(),targets:d.target?[d.target]:[],subject:byId(bankIds[0]).subject,bankIds,body:'题库组卷'});
 chosen.clear();await load();go('manage:'+r.id)
};
function quiz(ids,tid=''){
 if(!tid&&S.tasks.some(t=>t.examRunning))throw Error('请先完成独立测验。');
 if(!tid&&S.tasks.some(t=>t.teachingMode==='exam'&&!t.examClosed&&t.bankIds?.some(id=>ids.includes(id))))throw Error('测验结束后才能自测此题。');
 runIds=ids;
 let list=(tid&&task(tid)?.quizRows)||ids.map(byId);
 show(tid?task(tid).title:'自主练习 · '+ids.length+' 题',`<form data-form="completeQuiz">${hidden('task',tid)}${task(tid)?.examRunning?help('独立测验 · 仅可交卷一次 · '+dateCN(task(tid).due)+' 截止'):''}
 ${help('可核对结果的题每题 1 分，填整数、小数或分数。解答题请写出过程，不自动打分。'+(tid?'提交后等待老师复核。':'本次在本机核对，不调用大模型。'))}
 ${list.map((r,i)=>`<div class="fields well">${sourceQuestion(r,(i+1)+'. ',true)}
 ${r.kind==='解答'?area('作答过程','a'+i,'','required rows="4" maxlength="2500" placeholder="写下推导或思路，提交后可查看已有的原解。"'):['判断','单选'].includes(r.kind)?`<div class="choice">${(r.kind==='判断'?['正确','错误']:['A','B','C','D']).map(x=>`<label class="check"><input required type="radio" name="a${i}" value="${x}">${x}</label>`).join('')}</div>`:field(r.kind==='多解'?'全部解':'作答','a'+i,'','required maxlength="100" autocomplete="off"')}</div>`).join('')}
 ${sub(tid?'提交给老师':list.some(r=>r.kind==='解答')?'提交并回顾':'交卷并查看得分','check')}</form>`,true)
}
handlers.completeQuiz=async d=>{
 let r=await call('quiz',{ids:runIds,task:d.task,answers:runIds.map((_,i)=>d['a'+i])});
 if(!d.task&&runIds.length>1)chosen.clear();
 await load();go('review:'+r.id)
};
function learningPage(id){
 const who=teacher?students().find(p=>p.id===id)||students()[0]:me;
 const title=heading('学习统计',teacher?'只统计学生与老师共享的作答。':'已复核答卷和题库自测会更新知识记录。',btn(teacher?'教学题库':'练习中心','go:bank','library','btn primary'));
 let chooser=teacher?`<label class="choosewho">查看学生<select id="reportStudent">${students().map(p=>`<option value="${p.id}" ${p.id===who?.id?'selected':''}>${e(p.name)}</option>`).join('')}</select></label>`:'';
 if(!who)return title+empty('学生加入后即可查看学习记录。');
 return title+chooser+`<div class="stack"><div id="insights" data-who="${who.id}">${empty('正在计算…','activity')}</div><details class="panel"><summary>${teacher?'班级提交情况':'我的提交情况'}</summary>${report()}</details></div>`
}
document.addEventListener('change',ev=>{if(ev.target.id==='reportStudent')go('report:'+ev.target.value)});
async function drawInsights(){
 let box=$('#insights');if(!box)return;
 let data;
 try{data=await call('learning',{student:box.dataset.who})}catch(ex){box.innerHTML=empty(ex.message);paint(box);return}
 if(!box.isConnected)return;
 let scores=data.scores.map(s=>`<div class="statline"><div class="tray">${btn(e(s.title),'go:review:'+s.id,'','link')}<strong>${Number(s.earned.toFixed(2))} / ${Number(s.total.toFixed(2))} 分</strong></div><div class="progress"><i style="width:${s.earned/s.total*100}%"></i></div><small>${e(s.date)} · ${s.exact?'客观题':'教师评分'}</small></div>`).join('');
 let total=data.errors.reduce((sum,row)=>sum+row[1],0);
 let errors=data.errors.map(([k,n])=>`<div class="statline"><div class="tray"><span>${e(k)}</span><strong>${n} 道</strong></div><div class="progress orange"><i style="width:${100*n/total}%"></i></div></div>`).join('');
 let study=(skill,t)=>library.some(r=>r.skill===skill)?btn(t,'study:'+encodeURIComponent(skill),'','link'):'';
 let skills=data.skills.map(s=>{
  let last=s.events.at(-1),prior=data.skills.find(other=>other.skill===s.prior);
  let label=s.count<3?'样本较少':s.value<50?'优先复习':s.value<80?'继续练习':'换题验证';
  return `<div class="skillrow"><div class="tray"><h3>${e(s.skill)}　${badge(s.subject,'gray')}</h3><strong>${s.value}%　${badge(label,s.count<3?'gray':s.value<50?'gold':'green')}</strong></div>
  <div class="progress"><i style="width:${s.value}%"></i></div>
  <div class="tray"><small>${s.count} 次有效作答 · 上次${last.right?'答对':'需订正'}</small>${study(s.skill,teacher?'按考点选题':'练习这个知识点')}</div>
  ${s.prior?`<div class="prereq">${ic('git-fork')} 建议先检查　${e(s.prior)} · ${prior?prior.value+'%（'+prior.count+' 次）':'尚无作答'}　${study(s.prior,'查看题目')}</div>`:''}
  <details><summary>查看估计依据</summary>${s.events.map(ev=>`<div class="tray thread">${btn(e(ev.title)+' · 第 '+e(ev.num)+' 题','go:review:'+ev.id,'','link')}<small>${ev.date} · ${ev.right?'答对':'需订正'} · ${ev.value}%</small></div>`).join('')}</details></div>`
 }).join('');
 let about=`<details class="help"><summary>掌握概率如何计算？</summary>按学科和知识点，对首次有效作答逐次做贝叶斯更新。初始掌握 30%，学习转移 12%，失误 10%，猜对 20%。参数用作演示，尚未经过本班数据校准。未确认的 AI 初批、待核题、重复题库题和订正不纳入。仅显示最近 8 条证据，先修关系供排查，不能据此确定错因。</details>`;
 box.innerHTML=`<div class="grid"><div class="stack">${panel('知识追踪','route',about+(skills||empty('先完成一次题库练习，或等待老师发布反馈。')),badge('BKT · 估计值'))}</div>
 <div class="stack">${panel('近期得分','chart-column',scores||empty('完整评分的作业和自测会显示在这里。'))}${panel('错因分布','chart-bar',errors||empty('暂无错题。'))}</div></div>`;paint(box)
}
