'use strict';
const isSolo=()=>S.connection.kind==='solo';
const classListOnly=()=>students().filter(p=>!S.connection.direct.includes(p.id));
const teacherName=()=>S.people.find(p=>p.role==='teacher')?.name||'';
let filterSubject='',lessonDraft=null;
function subjectOK(t){return !filterSubject||t.subject===filterSubject}
function subjectBar(tasks){
 const opts=[...new Set(tasks.map(t=>t.subject))];
 return `<div class="subjects" aria-label="按学科查看">${['',...opts].map(s=>btn(e(s||'全部学科'),'subject:'+encodeURIComponent(s),s?symbolOf(s):'layout-grid',filterSubject===s?'active':'')).join('')}</div>`
}
handlers.subject=s=>{
 filterSubject=decodeURIComponent(s);
 if(route.split(':')[0]==='tasks'){
  history.replaceState(history.state,'','#tasks');route='tasks';
  let types=S.tasks.filter(subjectOK).map(status);
  tab=types.length?Math.min(...types):0
 }
 render(false)
};
function homePage(){
 const hr=new Date().getHours(),g=hr<6?'夜深了':hr<12?'上午好':hr<18?'下午好':'晚上好';
 let teacherCount=S.attempts.filter(a=>!a.published).length,studentCount=S.tasks.filter(t=>status(t)===0).length;

 const lead=teacher?teacherCount?`还有 ${teacherCount} 份答卷等你复核。`:'拍下答卷，看看学生卡在哪一步。':studentCount?`还有 ${studentCount} 份作业待完成。`:'从一道想弄明白的题开始吧。';
 let modules=[
  ['messages-square','师生答疑',teacher?'查看学生提问':isSolo()?'关联老师后提问':'查看题目讨论','messages'],
  ['graduation-cap',teacher?'我的学生':'我的老师',teacher?(S.connection.pending.length?S.connection.pending.length+' 人申请辅导':students().length+' 名学生'):isSolo()?S.connection.mentor?'等待老师确认':'查找或关联老师':teacherName(),'mentor']
 ];
 return `<div class="landing">
 <section class="welcome"><div class="hello">
 <div class="context">${ic(isSolo()?'user-round':'school')}${e(me.classname)}${S.demo?'<i></i>体验空间':''}</div>
 <h1>${g}，${e(me.name)}</h1><p>${e(lead)}</p>
 <div class="actions">${teacher?btn('拍照批改','scanPaper','scan-line','btn primary'):btn('上传作业',isSolo()?'submit':'pick','scan-line','btn primary')}</div>
 </div>
 <button type="button" class="pet-visit" data-do="visitZhi" aria-label="和小知对话">
   <span class="pet-stage" aria-hidden="true"></span>
   <span class="pet-call">${ic('message-circle-more')}问问小知${ic('chevron-right')}</span>
 </button></section>
 <div class="spacehead"><h2>${teacher?'教学空间':'学习空间'}</h2><div class="actions">${btn('科目与项目','go:hub','folder-open','link')+btn('查看统计','go:report','chart-no-axes-column','link')}</div></div>
 <div class="gateways">${modules.map(([icon,title,n,path],i)=>`<button type="button" class="gate tone${i+2}" data-do="go:${path}"><span class="tile">${ic(icon)}</span><span class="gate-label"><b>${title}</b><small>${e(n)}</small></span>${ic('chevron-right')}</button>`).join('')}</div>
 </div>`
}
handlers.chatScan=type=>{
 show('识别题目',`<form data-form="pasteQuestion">${uploader('chat')}${area('核对识别结果，添加你想问的内容','text','','id="answer" required rows="5" maxlength="2500"')}<small>仅将核对后的文字放入对话框。点击发送后，小知才会收到。</small>${sub('放入对话框','corner-down-left')}</form>`);attach();
 if(!drafts.get(currentDraft).pages.length)handlers.file(type)
};
handlers.pasteQuestion=d=>{
 fileIDs();let t=$('#askText'),v=[t.value.trim(),d.text.trim()].filter(Boolean).join('\n');
 if(v.length>2500)throw Error('合并后超过 2500 字，请分段提问。');
 t.value=v;drafts.delete(currentDraft);closeModal();t.focus()
};
handlers.scanPaper=(taskId='')=>{
 const t=task(taskId);
 const list=students().filter(p=>!t||(t.targets.length?t.targets.includes(p.id):classListOnly().includes(p)));
 show('拍照批改',`<form data-form="gradeScan" data-wait="正在解题与批改…">
 ${hidden('task',taskId)}
 ${t?help('关联作业　'+e(t.title)):`<div class="two">${field('标题','title','','placeholder="可选，默认使用当天日期" maxlength="80"')+chooseSubject(filterSubject||undefined)}</div>`}
 <label>答卷归属<select name="student" ${t?'required':''}><option value="">${t?'请选择学生':'仅自己查看，不发给学生'}</option>${list.map(p=>`<option value="${p.id}">${e(studentName(p.id))}</option>`).join('')}</select></label>
 ${uploader('teacher'+taskId)}
 ${area(t?'学生作答':'题目和学生作答','answer','','id="answer" required rows="5" placeholder="拍照后核对文字与公式，也可以手动输入。"')}
 ${t?'':'<details><summary>添加参考答案（选填）</summary>'+area('仅用于批改','reference')+'</details>'}
 <small>一份答卷对应一名学生，可上传多页。复核发布后，学生可查看代交原件和讲解。请勿混入教师用答案。</small>
 ${modelPicker()}${sub('开始批改','scan-line')}</form>`,true);attach()
};
handlers.gradeScan=d=>sendForGrading('teacher_scan',d);
handlers.shareCopy=id=>show('请老师复核',`<form data-form="confirmShare">${hidden('id',id)}${help('将本次练习的标题、作答、原件与逐题初批复制给 '+e(teacherName())+'。私人小结和 AI 对话不会发送。')}${sub('确认分享这份练习','send')}</form>`);
handlers.confirmShare=async d=>{let r=await call('share_copy',d);await load();go('review:'+r.id);toast('已提交给老师')};
function mentorPage(){
 let c=S.connection,h=heading(teacher?'我的学生':'我的老师',me.classname,btn('刷新','refresh','refresh-cw','btn'));
 if(teacher){
  let top=c.pending.length?panel('辅导申请','user-round-plus',c.pending.map(p=>`<div class="task"><b class="fill">${e(p.name)} ${p.nickname?badge(p.nickname,'gray'):''}</b>${btn('暂不接受','decide:'+p.id+':no','','link')+btn('接受申请','decide:'+p.id+':yes','','btn primary')}</div>`).join('')):'';
  let roster=panel('学生名单','users',students().map(p=>`<div class="task"><div class="info"><h3>${e(p.name)}${badge(c.direct.includes(p.id)?'一对一':'班级','gray')}</h3>${p.nickname?'<small>昵称 · '+e(p.nickname)+'</small>':S.demo?'':'<small>原显示名 · 待补充姓名</small>'}</div>${btn('学习记录','person:'+p.id,'','btn sm')}</div>`).join('')||empty('把邀请码分享给学生，或公开你的辅导资料。'));
  let side=S.demo?help('体验空间仅包含模拟学生。注册老师账号即可取得专属码。')+btn('注册老师账号','auth:register:teacher','','btn primary'):`<div class="fields"><div><small>老师专属码 · 一对一</small><h2>${e(c.profile.code)}</h2></div><div><small>班级邀请码 · 加入班级</small><h2>${e(S.code)}</h2></div>${btn('编辑公开资料','editProfile','pencil','btn')}<small>${c.profile.listed?'同平台学生可按昵称或学科找到你。':'当前仅能通过专属码申请辅导。'}</small></div>`;
  return h+`<div class="grid"><div class="stack">${top}${roster}</div><aside class="stack">${panel('邀请学生','mail-plus',side)}${btn('师生答疑','go:messages','messages-square','btn')}</aside></div>`
 }
 if(!isSolo()){
  return h+panel(e(teacherName()),'graduation-cap',`<div class="fields">${rich(c.mentor?[c.mentor.subject,c.mentor.bio].filter(Boolean).join(' · '):me.classname)}<div class="actions">${btn('师生答疑','go:messages','messages-square','btn primary')+btn('查看作业','go:tasks','notebook-pen','btn')+btn('进入讲评课','go:lesson','git-fork','btn')}</div>${S.demo?help('想独立学习？注册学生账号时留空班级邀请码，就可以自己选老师。')+btn('注册个人账号','auth:register:student','','btn'):''}</div>`)
 }
 let intro=c.mentor?panel('等待老师确认','clock-3',`<p>${e(c.mentor.name)} · ${e(c.mentor.subject)}</p>`,btn('撤回申请','cancelMentor','','link')):
 panel('找一位老师','user-search',`<form data-form="searchMentor"><div class="row"><input name="keyword" aria-label="昵称或学科" placeholder="输入老师昵称或学科" maxlength="50">${sub('搜索','search')}</div></form><div id="results"><small>只展示已公开资料的老师，留空可查看列表。</small></div>`);
 return h+`<div class="grid"><div class="stack">${intro}${help('老师确认后，你可以一对一提交作业。个人练习和 AI 对话仍然只有你能看到。')}</div><div class="stack">${!c.mentor?panel('已有老师专属码','key-round',`<form data-form="lookupCode">${field('一对一辅导','code','','required maxlength="16" placeholder="输入老师分享的专属码"')}${sub('查找老师')}</form>`)+panel('加入班级','school',btn('使用班级邀请码','joinClass','','link')):''}</div></div>`
}
handlers.editProfile=()=>{
 let p=S.connection.profile;
 show('辅导资料',`<form data-form="profileEdit">${field('辅导学科','subject',p.subject,'required maxlength="20"')+area('自我介绍','bio',p.bio,'maxlength="140"')}<label class="check"><input type="checkbox" name="listed" ${p.listed?'checked':''}>允许本平台个人学生搜索我的昵称、学科和简介</label><small>请勿填写联系方式或个人敏感信息。专属码不会公开。</small>${sub('保存资料')}</form>`)
};
async function changeMentor(action,d,msg){
 await call('mentor_'+action,d);await load();closeModal();render();toast(msg)
}
handlers.profileEdit=d=>changeMentor('profile',d,'辅导资料已保存');
handlers.searchMentor=async d=>{
 let {profiles}=await call('mentor_find',d);
 $('#results').innerHTML=profiles.map(p=>`<div class="task"><div class="info"><h3>${e(p.name)}${badge(p.subject)}</h3>${rich(p.bio)}</div>${btn('申请辅导','applyMentor:'+p.teacher,'','btn sm')}</div>`).join('')||empty('没有找到匹配的公开资料，也可以使用老师专属码。');paint()
};
handlers.applyMentor=id=>lookup({teacher:id});
handlers.lookupCode=d=>lookup({code:d.code});
async function lookup(d){
 let p=await call('mentor_lookup',d);
 show('确认申请一对一辅导',`<form data-form="requestMentor">${hidden('teacher',p.teacher)+hidden('code',d.code||'')}<h3>${e(p.name)} · ${e(p.subject)}</h3>${rich(p.bio)}${(me.realName?'':identityInput())+help('老师将看到你的真实姓名和昵称。接受后，你的个人空间会关联这一位老师。')+sub('发送申请','send')}</form>`)
}
handlers.requestMentor=d=>changeMentor('request',d,'申请已发送');
handlers.cancelMentor=()=>changeMentor('cancel',{},'申请已撤回');
handlers.decide=(student,v)=>changeMentor('decide',{student,approve:v==='yes'},'已处理申请');
handlers.joinClass=()=>show('加入班级',`<form data-form="enterClass">${(me.realName?'':identityInput())+field('加入后将接收班级作业，个人练习保持私密','code','','required maxlength="10" placeholder="输入班级邀请码"')+sub('加入班级')}</form>`);
handlers.enterClass=d=>changeMentor('class',d,'已加入班级');
const lessonTitle=x=>e(task(x.task)?.title)+' · 第 '+e(x.num)+' 题';
function byQuestion(){
 let out=new Map();
 for(let a of S.attempts){
  if(a.student===me.id||a.previous)continue;
  a.items.forEach((q,i)=>{
   if(q.status==='待核')return;
   const key=JSON.stringify([a.task,q.num,(q.final||'').normalize('NFKC').replace(/\s/g,'')]);
   if(!out.has(key))out.set(key,[]);
   let group=out.get(key);
   if(!group.some(r=>r.a.student===a.student))group.push({a,q,i})
  })
 }
 return [...out.values()].sort((a,b)=>b.length-a.length).map(g=>g.sort((a,b)=>a.a.student.localeCompare(b.a.student)))
}
function lessonPage(id){
 let x=S.lessons.find(c=>c.id===id);
 if(x)return teacher?teacherReview(x):studentLesson(x);
 if(teacher&&id==='draft'&&lessonDraft)return composeLesson();
 const head=heading('讲评课',teacher?'对照答题步骤，给每个人留一个追问。':'先说说当时的想法，再独立试试两道新题。',btn('刷新','refresh','refresh-cw','btn'));
 const sessions=S.lessons.map(x=>{
  let info=teacher?x.cards.filter(r=>r.result).length+' / '+x.cards.length+' 人已完成':x.card.feedback?'老师已点评':x.card.result?'已提交':x.card.reply?'待做对照题':'等待回应';
  return `<div class="task"><div class="info"><h3>${lessonTitle(x)}</h3><p class="muted">${dateCN(x.created)} · ${info}</p></div><div class="actions">${teacher?btn('导出 PPT','pptModal:lesson:'+x.id,'presentation','btn sm'):''}${btn('进入','go:lesson:'+x.id,'','btn sm')}</div></div>`
 }).join('');
 if(!teacher)return head+panel('我的讲评','messages-square',sessions||empty(isSolo()?'关联老师后，收到的追问会出现在这里。':'老师发来的追问会出现在这里。','messages-square'),isSolo()?btn('找老师','go:mentor','','link'):S.demo&&!sessions?btn('切换到教师端发起讲评','demoLesson','','link'):'');
 let choices=byQuestion().map((group,i)=>{
  let {q,a}=group[0];
  return `<div class="task"><div class="info"><h3>${e(task(a.task).title)}${badge(group.length+' 人'+(q.final&&group.length>1?'同答案':''),group.length>1?'gold':'gray')}</h3><p class="muted">第 ${e(q.num)} 题 · ${e(q.question.slice(0,85))}</p></div><div class="actions">${btn('导出 PPT','pptModal:task:'+a.task,'presentation','btn sm')}${btn('看步骤','compare:'+i,'','btn sm')}</div></div>`
 }).join('');
 return head+`<div class="stack">${sessions?panel('已发起','messages-square',sessions):''}${panel('挑一道题','git-fork',choices||empty('有学生答卷后，就能从这里发起讲评。'),btn('拍照批改','scanPaper','camera','btn sm'))}</div>`
}
handlers.demoLesson=async()=>{await identify('demo',{teacher:true});go('lesson')};
handlers.compare=(k,start='0')=>{
 const g=byQuestion()[+k],batch=g.slice(+start,+start+8);
 const isSample=batch.every(({a})=>!!S.samples?.examples[a.id]);
 lessonDraft={k,start:+start,total:g.length,sample:isSample,pair:isSample?{...S.samples.pair}:{mode:'numbers'},cards:batch.map(({a,q,i})=>{
  const [quote,cause,probe]=S.samples?.examples[a.id]||[a.answer.slice(0,90),q.cause==='无'?'核对解题理由':q.cause,'这一步用了什么条件？你是如何判断这个条件成立的？'];
  return {id:a.id,index:i,quote,cause,probe,selected:true}
 })};go('lesson:draft')
};
function marked(text,part){
 let k=text.indexOf(part);
 if(k<0||!part)return e(text);
 return e(text.slice(0,k))+'<mark>'+e(part)+'</mark>'+e(text.slice(k+part.length))
}
function composeLesson(){
 let d=lessonDraft,{cards,pair}=d,first=cards[0],q=take(first.id).items[first.index],title=cards.length>1&&q.final?'都写了 '+q.final.slice(0,30)+'，哪一步不同？':'从哪一步开始追问？';
 let panels=cards.map((c,i)=>{
  let a=take(c.id),n=studentName(a.student);
  return `<article class="panel tone${i%3}"><div class="spread"><div class="row"><span class="initial">${e(n[0])}</span><b>${e(n)}</b></div><label class="check"><input type="checkbox" data-card="${i}" ${c.selected?'checked':''}>选入</label></div>
  <div class="script">${marked(a.answer,c.quote)}</div><div>${badge(c.cause||'待核实','gold')}</div>
  <div class="probe fill"><strong>给${e(n)}的追问</strong>${e(c.probe)}</div>
  <div class="spread">${btn('改追问','editProbe:'+i,'pencil-line','link')}${btn('看原卷','sourcePaper:'+i,'','link')}</div></article>`
 }).join('');
 return `<div class="stack"><div class="tray">${btn('返回讲评课','go:lesson','arrow-left','link')}<small>${d.sample?'模拟答卷 · 预设追问':'请确认推测与原卷一致'}${d.total>8?' · 第 '+(d.start+1)+' 至 '+(d.start+cards.length)+' 份':''}</small>
 ${d.total>8?btn('换一组','compare:'+d.k+':'+(d.start+8>=d.total?0:d.start+8),'refresh-cw','link'):''}</div>
 <div><h1>${e(title)}</h1>${rich(q.question)}</div>
 <div class="comparison">${panels}</div>
 <div class="panel tray"><div><h3>只改一个条件，再试两题</h3><small>同一组对照题，分别听听他们的理由。</small></div>
 <div class="actions">${!d.sample?btn('AI 起草追问与变式','suggestLesson','sparkles','btn'):''}${btn(pair.q1?'预览并分发':'编写对照题','editPair','arrow-right','btn primary')}</div></div></div>`
}
document.addEventListener('change',ev=>{if(ev.target.hasAttribute('data-card'))lessonDraft.cards[+ev.target.dataset.card].selected=ev.target.checked});
handlers.sourcePaper=i=>{
 let a=take(lessonDraft.cards[i].id);
 show('原始作答 · '+studentName(a.student),rich(a.answer)+documents(a.files))
};
handlers.editProbe=i=>{
 let c=lessonDraft.cards[i];
 show('编辑追问',`<form data-form="saveProbe">${hidden('index',i)}<div class="well">${rich(take(c.id).answer)}</div>
 ${area('标注学生原文中的一处','quote',c.quote,'maxlength="300" required')+field('待验证的错因（仅老师可见）','cause',c.cause,'required maxlength="100"')+area('给学生的追问','probe',c.probe,'required maxlength="400"')+sub('保存')}</form>`)
};
handlers.saveProbe=d=>{
 let c=lessonDraft.cards[d.index];
 if(!take(c.id).answer.includes(d.quote.trim()))throw Error('请从学生的原始作答中摘录。');
 Object.assign(c,{quote:d.quote.trim(),cause:d.cause,probe:d.probe});closeModal();render(false)
};
const picked=()=>lessonDraft.cards.filter(c=>c.selected);
handlers.suggestLesson=async()=>{
 let cards=picked(),d=lessonDraft;
 if(!cards.length)throw Error('请先选入作答。');
 show('AI 起草',`<form data-form="generateLesson" data-wait="正在对照解题过程…">${help('将所选的 '+cards.length+' 份作答文字与题面交给 AI STORE。请先确认没有个人敏感信息。生成的草稿将替换当前所选追问和对照题。')}${sub('生成草稿')}</form>`)
};
handlers.generateLesson=async()=>{
 let cards=picked(),d=lessonDraft;
 let r=await call('lesson_draft',{cards});
 if(d!==lessonDraft||route!=='lesson:draft')return;
 cards.forEach((c,i)=>{let a=r.cards[i];Object.assign(c,{probe:a.probe,cause:a.cause,quote:a.quote||c.quote})});d.pair=r.pair;closeModal();render();toast('已生成草稿，请复核每段引文和答案')
};
handlers.editPair=()=>{
 let p=lessonDraft.pair;
 if(!picked().length)throw Error('请至少选入一份作答。');
 show('分发前核对',`<form data-form="sendLesson">${help('追问分别发送给 '+picked().map(c=>e(studentName(take(c.id).student))).join('、')+'。每人回应后才能做下面两题，提交后再显示答案。')}
 <label>核对方式<select name="mode"><option value="numbers">数值答案 · 支持分数和多解</option><option value="text" ${p.mode==='text'?'selected':''}>短答案 · 逐字核对</option></select></label>
 ${[1,2].map((v,i)=>`<div class="pairs fields">${field('题目 '+('AB'[i]),'q'+v,p['q'+v],'required maxlength="800"')+field('参考答案','key'+v,p['key'+v],'required maxlength="100" placeholder="多解用逗号分隔"')}</div>`).join('')}
 ${area('哪个条件改变了结论？','why',p.why,'required maxlength="1200"')+sub('确认分发','send')}</form>`,true)
};
handlers.sendLesson=async d=>{
 let r=await call('lesson_send',{pair:d,cards:picked()});lessonDraft=null;await load();go('lesson:'+r.id);toast('追问已发送')
};
function answers(x,r){
 let p=x.pair;
 return ['A','B'].map((k,i)=>`<div class="pairs">${badge(k)} ${badge(r.matches[i]?'与参考一致':'与参考不同',r.matches[i]?'green':'gold')}${rich(p['q'+(i+1)])}<p>作答　${e(r.answers[i])}　 <small>参考　${e(p['key'+(i+1)])}</small></p></div>`).join('')+info('作答理由',r.reason)+info('对照解析',p.why)
}
function teacherReview(x){
 return heading('讲评进度',x.question,btn('导出 PPT','pptModal:lesson:'+x.id,'presentation','btn')+btn('全部讲评','go:lesson','arrow-left','btn')+btn('刷新进度','refresh','refresh-cw','btn primary'))+
 panel('已提交 '+x.cards.filter(c=>c.result).length+' / '+x.cards.length,'notebook-pen',x.cards.map((c,i)=>{
  let r=c.result;
  return `<div class="task"><div class="info"><h3>${e(studentName(c.student))}${badge(c.feedback?.verdict||(r?r.matches.filter(Boolean).length+' / 2 题与参考一致':c.reply?'已回应追问':'等待回应'),c.feedback?'green':'gray')}</h3><p class="muted">${e(c.reply||c.probe)}</p></div><div class="actions">${S.demo?btn('体验作答','demoStudent:'+c.student+':'+x.id,'','link'):''}${btn(r?'核对理由':'查看追问','checkReason:'+x.id+':'+i,'','btn sm')}</div></div>`
 }).join(''))
}
handlers.pptModal=(kind,id)=>{
 show('导出讲课 PPT',`<form data-form="downloadPpt" class="fields">${hidden('kind',kind)+hidden('id',id)}
 <div class="two">
 <label>版本类型<select name="mode"><option value="teacher">教师讲评版（含参考答案与错因）</option><option value="student">学生随堂版（隐藏答案，适合投屏）</option></select></label>
 <label>模板风格<select name="theme"><option value="blue">简约蓝白（理工科课堂）</option><option value="green">护眼浅绿（讲评板书风）</option></select></label>
 </div>
 ${help('自动生成可编辑的 16:9 PowerPoint（.pptx），不消耗 AI 额度，且自动隐去学生真实姓名。讲解提示会写入演讲者备注区。')}
 ${sub('生成并下载 PPT','download')}</form>`)
};
handlers.downloadPpt=async d=>{
 const res=await fetch('/api/exportPpt',{method:'POST',headers:{'Content-Type':'application/json','X-Session':token},body:JSON.stringify(d)});
 if(!res.ok){
  let msg='导出失败，请重试';
  try{msg=(await res.json()).error||msg}catch{}
  throw Error(msg)
 }
 const blob=await res.blob();
 const disp=res.headers.get('Content-Disposition')||'';
 const m=disp.match(/filename\*=UTF-8''([^;]+)/i);
 const name=m?decodeURIComponent(m[1]):'知因课件.pptx';
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),4000);
 closeModal();toast('PPT 已生成并开始下载')
};
handlers.demoStudent=async(student,id)=>{await identify('demo',{student});go('lesson:'+id)};
handlers.checkReason=(id,i)=>{
 let x=S.lessons.find(x=>x.id===id),c=x.cards[i];
 show('追问记录 · '+studentName(c.student),`<div class="fields">${info('当时的步骤',c.quote)+info('追问',c.probe)+info('学生回应',c.reply||'暂未回应')}
 ${c.result?answers(x,c.result)+`<form data-form="commentLesson">${hidden('id',id)+hidden('student',c.student)}<label>人工复核<select name="verdict">${opts(['当面核对','理由成立','再讲一次'],c.feedback?.verdict)}</select></label>${area('点评','note',c.feedback?.note,'required maxlength="700"')+sub('发送点评')}</form>`:''}</div>`)
};
handlers.commentLesson=async d=>{await call('lesson_feedback',d);await load();closeModal();render(false);toast('已发给学生')};
function studentLesson(x){
 let c=x.card,p=x.pair,r=c.result;
 let head=heading(r?'对照复盘':c.reply?'两道题，哪一步不同？':'回看你的思路',task(x.task).title,btn('全部讲评','go:lesson','arrow-left','btn'));
 let body=r?`<div class="stack">${c.feedback?help('<b>老师点评 · '+e(c.feedback.verdict)+'</b>'+rich(c.feedback.note)):help('已保留首次作答。参考答案只核对结果，老师还会查看你的理由。')}${answers(x,r)+info('对追问的回应',c.reply)}${btn('刷新点评','refresh','refresh-cw','btn')}</div>`:c.reply?
 `<form data-form="finishLesson">${hidden('id',x.id)}${help(p.mode==='numbers'?'请按题意填写数值，多个数字用逗号分开。两题一同提交，每轮只保留第一次作答。':'按题目要求填写简短答案，两题一同提交。')}
 ${['A','B'].map((v,i)=>`<div class="pairs">${badge(v)}${rich(p['q'+(i+1)])}<input aria-label="${v} 的答案" name="a${i+1}" required maxlength="100" placeholder="写下你的答案"></div>`).join('')}
 ${area('说说这样做的理由','reason','','required maxlength="800"')+sub('提交并查看对照','send')}</form>`:
 `<form data-form="replyLesson">${hidden('id',x.id)+info('原题',x.question)}<div class="script">${marked(take(c.attempt).answer,c.quote)}</div>${info('老师想问',c.probe)+area('当时你是怎么想的？','reply','','required maxlength="700"')+sub('回应并开始对照练习','arrow-right')}</form>`;
 return `<div class="column">${head+panel('','',body)}</div>`
}
handlers.replyLesson=async d=>{await call('lesson_reply',d);await load();render()};
handlers.finishLesson=async d=>{await call('lesson_finish',d);await load();render()};
