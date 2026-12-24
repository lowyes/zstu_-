'use strict';
const uniqueList=a=>Array.from(new Set(a.filter(Boolean)));
const allSubjects=()=>uniqueList([...S.studio.subjects.map(r=>r.name),...catalog.map(r=>r.subject),...library.map(r=>r.subject),...shelf.map(b=>b.subject),...S.tasks.map(t=>t.subject),'其他']);
function courseDirectory(){
 const map=new Map();
 for(const q of library){
  if(!map.has(q.subject))map.set(q.subject,{name:q.subject,area:q.area,stage:q.stage,levels:new Set(),total:0,own:0,skills:new Set()});
  const c=map.get(q.subject);c.levels.add(q.stage);c.total++;if(q.mine)c.own++;c.skills.add(q.skill)
 }
 for(const s of S.studio.subjects){
  if(map.has(s.name)){Object.assign(map.get(s.name),s);map.get(s.name).levels.add(s.stage)}
  else map.set(s.name,{...s,levels:new Set([s.stage]),total:0,skills:new Set(),own:0})
 }
 return map
}
const code=s=>encodeURIComponent(s);
function subjectSelect(current,onlyBank=false){
 let map=courseDirectory(),names=uniqueList([...(onlyBank?map.keys():allSubjects()),current]);
 const group=(name,values)=>values.length?`<optgroup label="${e(name)}">${opts(values,current)}</optgroup>`:'';
 let mine=names.filter(s=>map.get(s)?.id),rest=names.filter(s=>!mine.includes(s));
 return `<label>科目<select name="subject" required>${group('我的科目',mine)+S.studio.areas.map(a=>group(a,rest.filter(s=>(map.get(s)?.area||'其他')===a))).join('')}</select></label>`
}
const symbolOf=name=>Object.hasOwn(symbols,name)?symbols[name]:'notebook-tabs';
const areaIcons=['sigma','cpu','circuit-board','atom','chart-no-axes-combined','book-open-text','school','shapes'];
const mineNamed=name=>S.studio.subjects.find(s=>s.name===name);
function hubPage(mode='mine'){
 const project=mode==='projects',explore=mode==='all',map=courseDirectory();
 const pages=[['mine','我的科目'],['all','全部科目'],['projects','我的项目']];
 const intro=heading('科目与项目',S.demo?'体验账号使用模拟空间。注册后可保存个人课程与项目。':'在这里整理自己的课程、练习和项目。',btn(teacher?'教学题库':'练习中心','go:bank','library','btn')+btn('新建科目','newCourse','plus','btn')+btn('新建项目','projectEdit','folder-plus','btn primary'));
 let nav=`<div class="tray hub-tabs"><div class="filter">${pages.map(([a,l])=>btn(l,'go:hub:'+a,'',mode===a?'active':'')).join('')}</div>${project||(!explore&&!S.studio.subjects.length)?'':'<input class="search" id="searchCourses" type="search" aria-label="查找科目" placeholder="搜索课程、知识点或方向">'}</div>`;
 if(project){
  return intro+nav+(S.studio.projects.length?`<div class="course-grid">${S.studio.projects.map(projectCard).join('')}</div>`:hubEmpty('folder-open','从一个项目开始','把课程设计、论文复现或建模比赛拆成小任务，关联需要用到的科目。','新建项目','projectEdit'))
 }
 let list=explore?[...map.values()]:S.studio.subjects.map(x=>map.get(x.name));
 if(!list.length){
  nav=nav+hubEmpty('notebook-tabs','先选一门常用课','添加后，可以直接查看这门课的题目、作业和讲义。','自建科目','newCourse');
  list=['高等数学','线性代数','概率论','矩阵分析','光学工程','三维视觉'].map(s=>map.get(s)).filter(Boolean)
 }
 function card(c){
  let idx=S.studio.areas.indexOf(c.area),id=code(c.name),count=S.tasks.filter(t=>t.subject===c.name).length;
  let pinned=!!c.id;
  const details=[...c.levels].join(' · ')+(c.custom?' · 自建':'');
  return `<article class="panel course-card" data-terms="${e([c.name,c.area,...c.skills].join(' '))}">
   <div class="course-top"><span class="symbol hue${idx%4}">${ic(symbolOf(c.name))}</span>
   <div><h3>${e(c.name)}</h3><small>${e(details)}</small></div>
   ${pinned?btn(ic('settings-2')+'<span class="sr">管理'+e(c.name)+'</span>','courseInfo:'+id,'','manage-course'):btn('添加','pinCourse:'+id,'plus','link')}</div>
   <div class="course-meta">${c.total} 道题　 ${c.skills.size} 个知识点　 ${count} 份作业</div>
   <div class="tray"><div class="actions">${btn('题库','courseBank:'+id,'library','link')+btn('讲义','courseBooks:'+id,'book-open','link')+btn('作业','courseWork:'+id,'clipboard-list','link')}</div>
   ${btn('录题','newQuestion:'+id,'plus','btn sm')}</div></article>`
 }
 const blocks=explore?S.studio.areas.map((area,i)=>{
    const here=list.filter(c=>c.area===area);
    return here.length?`<section class="course-set"><h2>${ic(areaIcons[i])}${area}<small>${here.length} 门</small></h2><div class="course-grid">${here.map(card).join('')}</div></section>`:''
 }).join(''):`<section class="course-set">${!S.studio.subjects.length?'<h2>推荐课程</h2>':''}<div class="course-grid">${list.map(card).join('')}</div></section>`;
 return intro+nav+blocks+'<div id="noCourse" hidden>'+empty('没有找到匹配课程，可以新建自己的科目。')+'</div>'
}
document.addEventListener('input',ev=>{
 if(ev.target.id!=='searchCourses')return;
 let q=ev.target.value.trim().toLowerCase();
 all('.course-card').forEach(c=>c.hidden=!c.dataset.terms.toLowerCase().includes(q));
 all('.course-set').forEach(s=>s.hidden=!$('.course-card:not([hidden])',s));
 $('#noCourse').hidden=!!$('.course-card:not([hidden])')
});
function hubEmpty(icon,title,desc,label,action){
 return `<section class="panel hub-empty"><span class="symbol">${ic(icon)}</span><div><h2>${title}</h2><p class="muted">${desc}</p></div>${btn(label,action,'plus','btn')}</section>`
}
handlers.newCourse=()=>show('新建科目',`<form data-form="makeCourse">
 ${field('科目名称','name','','required maxlength="32" placeholder="如 计算成像专题、建模竞赛训练"')}
 <div class="two"><label>学段<select name="stage">${opts(['本科','研究生','高中','初中','小学','其他'])}</select></label>
 <label>学科方向<select name="area">${opts(S.studio.areas,filters.area||'其他')}</select></label></div>
 ${help('新科目会出现在题库、上传作业和讲义的科目列表中。可以单独录题，也可以从表格批量导入。')}
 <div class="tray">${btn('从已有科目添加','go:hub:all','library','link')+sub('创建科目','plus')}</div></form>`);
async function changeStudio(act,data){
 const old=token,r=await call('studio'+act,data);
 if(token!==old)throw Error('账号已切换，请重新操作。');
 await load();return r
}
handlers.makeCourse=async d=>{
 let c=await changeStudio('Course',d);go('hub:mine');toast('已添加「'+c.name+'」')
};
handlers.pinCourse=async name=>{
 let c=await changeStudio('Course',{name:decodeURIComponent(name)});render(false);toast('已添加「'+c.name+'」')
};
handlers.courseInfo=name=>{
 const c=courseDirectory().get(decodeURIComponent(name));
 show(c.name,`<div class="fields">${help(e(c.area)+' · '+c.total+' 道题，其中自建 '+c.own+' 道。')}
 ${btn('进入科目题库','courseBank:'+name,'library','btn primary')+btn('导入题目','importQuestion:'+name,'file-up','btn')+btn('导入讲义','addBook:'+name,'book-open','btn')+btn('创建关联项目','projectEdit::'+name,'folder-plus','btn')+btn('从我的科目移除','studioRemove:subject:'+c.id,'minus','muted')}</div>`)
};
handlers.courseBank=id=>{filters={subject:decodeURIComponent(id)};pageNo=0;go('bank')};
handlers.courseBooks=id=>{lastCourse=decodeURIComponent(id);lastQuery='';lastBook='';found=null;go('books')};
handlers.courseWork=id=>{go('tasks:'+id)};
function currentSubject(id){
 const selected=id?decodeURIComponent(id):filters.subject;
 return selected||S.studio.subjects[0]?.name||'高等数学'
}
function setLevel(){
 const select=$('select[name=subject]',modal);
 select.onchange=()=>{$('select[name=stage]',modal).value=courseDirectory().get(select.value)?.stage||'本科'}
}
function rowScope(cur){
 return `<div class="two">${subjectSelect(cur,true)}<label>学段<select name="stage">${opts(['本科','研究生','高中','初中','小学','其他'],courseDirectory().get(cur)?.stage||'本科')}</select></label></div>`
}
handlers.newQuestion=id=>{
 const cur=currentSubject(id);
 if(typeof lastAutoQSig!=='undefined')lastAutoQSig='';
 show('录入我的题目',`<form data-form="saveQuestions">
 ${rowScope(cur)}
 <div class="source-box"><div class="scope-label">${ic('scan-line')}拍题即录（PaddleOCR + AI 自动填表）<small>上传题目后自动生成全部信息；也可单独拍参考答案自动覆盖写入</small></div>${uploader('newq_'+cur,true)}<div class="actions" style="margin-top:10px;align-items:center;flex-wrap:wrap">${btn('单独拍 / 上传参考答案','pickRefAns','file-check','btn sm')}<small id="refAnsStatus" class="muted"></small><input type="file" id="refAnsFile" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" hidden></div><div id="sourceParts"></div></div>
 ${field('知识点','skill','','required maxlength="40" placeholder="拍照后自动识别，也可手动填写"')}
 <div class="two"><label>题型<select name="kind">${opts(['数值','单选','判断','多解'])}</select></label><label>难度<select name="diff">${opts(['基础','进阶','挑战'],'进阶')}</select></label></div>
 ${area('题干','question','','id="answer" rows="3" maxlength="1800" required placeholder="支持 $LaTeX$。单选题请在题干里写全 A. B. C. D. 四个选项。"')}
 ${field('参考答案','key','','required maxlength="100" placeholder="整数、小数或分数"')}
 ${area('解析','why','','rows="2" maxlength="1400" required placeholder="写下关键步骤或容易出错的地方。"')}
 <small>保存到个人题库。教师可选题组卷，发布后学生才会看到题目。</small>
 <div class="tray">${btn('批量导入','importQuestion:'+code(cur),'file-up','link')+sub('保存到题库','check')}</div></form>`,true);
 attach();if(typeof mountRefAnsInput==='function')mountRefAnsInput();setLevel();let kind=$('[name=kind]',modal);
 kind.onchange=()=>{$('[name=key]',modal).placeholder=({数值:'整数、小数或分数',单选:'填 A、B、C 或 D',判断:'填正确或错误',多解:'填多个数值，用逗号隔开'})[kind.value]}
};
const csvTemplate='知识点,题型,难度,题干,答案,解析\n换元积分,判断,基础,令 u=2x+1 则 du=2dx。,正确,对等式两侧同时求微分。\n定积分,数值,进阶,计算函数 2x 在 [0，2] 上的定积分。,4,原函数为 x²，代入上下限相减。';
handlers.csvSample=()=>{
 let url=URL.createObjectURL(new Blob(['\ufeff',csvTemplate],{type:'text/csv;charset=utf-8'}));let a=document.createElement('a');a.href=url;a.download='知因题库导入模板.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
};
handlers.importQuestion=id=>{
 const cur=currentSubject(id);
 show('批量导入题目',`<form data-form="saveQuestions">${rowScope(cur)}
 <div class="tray"><b>从表格导入</b>${btn('下载 CSV 模板','csvSample','download','link')}</div>
 <input type="file" accept=".csv,.tsv,.txt" id="csvFile" aria-label="上传 UTF-8 表格">
 ${area('表格内容','csv','','maxlength="400000" rows="7" required placeholder="选择文件或从 Excel 粘贴，保留表头。"')}
 ${help('表头依次为知识点、题型、难度、题干、答案、解析。支持 UTF-8 CSV 或复制的表格，每次最多 100 题。单选题在题干中列出 A. 到 D. 选项，判断题填正确或错误，多解用逗号分隔。遇到重复题或格式问题，整批不会写入。')}
 ${sub('核对并导入','file-up')}</form>`,true);setLevel();
 const target=$('[name=csv]',modal);
 $('#csvFile').onchange=async ev=>{let f=ev.target.files[0];if(!f)return;if(f.size>1500000)return error('文件过大，请按 100 题拆分。');target.value=await f.text()}
};
handlers.saveQuestions=async d=>{
 const r=await changeStudio('Questions',d);filters={subject:r.subject,onlyMine:true};pageNo=0;go('bank');toast('已添加 '+r.count+' 道题')
};
handlers.studioRemove=(kind,id)=>{
 const note={question:'从个人题库移除。过去的练习和已发布的试卷仍会保留。',project:'项目中的任务和笔记将删除，关联的科目、作业与讲义会保留。',subject:'将科目从常用列表移除。原有讲义、作业和练习记录会保留。'}[kind];
 show('确认移除',`<div class="fields">${help(note)}${btn('确认移除','studioDelete:'+kind+':'+id,'trash-2','btn primary')}</div>`)
};
handlers.studioDelete=async(kind,id)=>{
 await changeStudio('Drop',{kind,id});closeModal();
 if(kind==='project')go('hub:projects');else render(false);
 toast('已移除')
};


function progressBar(p){
 const total=p.steps.length,n=p.steps.filter(t=>t.done).length;
 return `<div><div class="tray"><small>${total?'任务进度':'未添加任务'}</small><b>${n} / ${total}</b></div><div class="studio-progress"><i style="width:${total?100*n/total:0}%"></i></div></div>`
}
function projectCard(p){
 return `<article class="panel project-card"><div class="course-top"><span class="symbol hue2">${ic('folder-kanban')}</span><div><h3>${e(p.title)}</h3><small>${p.due?e(p.due)+' 截止':'未设置截止日期'}</small></div></div>
 <div class="actions">${p.subjects.map(s=>badge(s,'gray')).join('')||'<small>独立项目</small>'}</div>
 ${progressBar(p)}<div class="tray">${btn('编辑','projectEdit:'+p.id,'pencil','link')+btn('打开项目','go:project:'+p.id,'arrow-up-right','btn sm')}</div></article>`
}
const getProject=id=>S.studio.projects.find(p=>p.id===id);
function projectPage(id){
 const p=getProject(id);
 if(!p)return heading('项目不可用','项目可能已移除。',btn('我的项目','go:hub:projects','folders','btn'));
 const matches=x=>p.subjects.includes(x.subject);
 const tasks=S.tasks.filter(matches),books=shelf.filter(matches);
 let list=`<div class="fields">${progressBar(p)}<div>${p.steps.map(t=>`<button class="project-step ${t.done?'done':''}" role="checkbox" aria-checked="${t.done}" data-do="toggleStep:${id}:${t.id}">${ic(t.done?'circle-check-big':'circle')}<span>${e(t.text)}</span></button>`).join('')||help('添加一条任务，逐步记录项目进度。')}</div>
 <form class="row" data-form="addStep">${hidden('id',id)}<input placeholder="添加一条任务" name="step" aria-label="添加一条任务" maxlength="100" required>${sub('添加','plus')}</form></div>`;
 let links=p.subjects.map(n=>`<div class="tray thread"><b>${e(n)}</b><div class="actions">${btn('题库','courseBank:'+code(n),'','link')+btn('作业','courseWork:'+code(n),'','link')+btn('讲义','courseBooks:'+code(n),'','link')}</div></div>`).join('');
 return heading(p.title,p.due?'截止日期　'+p.due:'个人项目',btn('我的项目','go:hub:projects','arrow-left','btn')+btn('编辑项目','projectEdit:'+id,'pencil','btn primary'))+
 `<div class="grid"><div class="stack">${panel('项目任务','list-checks',list)}${panel('项目笔记','notebook-pen',rich(p.notes||'在这里记录研究思路、实验结果或下次要解决的问题。'),btn('编辑','projectEdit:'+id,'pencil','link'))}
 <div>${btn('删除项目','studioRemove:project:'+id,'trash-2','muted')}</div></div>
 <aside class="stack">${panel('关联科目','book-open',links||help('编辑项目，关联课程后即可集中查看相关作业与讲义。'))}
 ${panel('相关作业与讲义','files',tasks.slice(0,6).map(t=>`<div class="thread">${btn(e(t.title),teacher?'go:manage:'+t.id:latest(t)?'go:review:'+latest(t).id:'submit:'+t.id,'clipboard','link')}</div>`).join('')+books.slice(0,6).map(b=>`<div class="thread">${btn(e(b.title),'readBook:'+b.id,'notebook','link')}</div>`).join('')||help('暂无相关记录。'))}</aside></div>`
}
handlers.projectEdit=(id,subject)=>{
 const p=getProject(id)||{id:'',title:'',due:'',notes:'',subjects:subject?[decodeURIComponent(subject)]:[],steps:[]};
 const opts=uniqueList([...p.subjects,...S.studio.subjects.map(c=>c.name),...courseDirectory().keys()]);
 show(id?'编辑项目':'新建项目',`<form data-form="saveProject">
 ${hidden('id',p.id)+hidden('rev',p.rev??0)}<div class="two">${field('项目名称','title',p.title,'required maxlength="48" placeholder="如 双目视觉复现实验"')+field('截止日期（可选）','due',p.due,'type="date"')}</div>
 <div class="subject-picker"><div class="tray"><b>关联科目（可多选）</b><input type="search" data-search=".s-options label" placeholder="查找科目" aria-label="查找关联科目" class="search"></div>
 <div class="s-options">${opts.map(v=>`<label class="check"><input type="checkbox" name="subjects" value="${e(v)}" ${p.subjects.includes(v)?'checked':''}>${e(v)}</label>`).join('')}</div></div>
 ${area('项目任务 · 每行一条','steps',p.steps.map(t=>t.text).join('\n'),'rows="4" maxlength="5200" placeholder="整理文献&#10;采集实验数据&#10;分析误差"')}
 ${area('项目笔记（选填）','notes',p.notes,'rows="3" maxlength="3000"')}
 ${sub(id?'保存修改':'创建项目','check')}</form>`,true)
};
handlers.saveProject=async(d,f)=>{
 const p=await changeStudio('Project',{...d,rev:Number(d.rev),subjects:new FormData(f).getAll('subjects')});
 go('project:'+p.id)
};
handlers.toggleStep=async(id,step)=>{
 let p=getProject(id);await changeStudio('Toggle',{id,step,rev:p.rev});render(false)
};
handlers.addStep=async d=>{
 const p=getProject(d.id);
 await changeStudio('Project',{...p,steps:[...p.steps.map(t=>t.text),d.step].join('\n')});render(false)
};

