'use strict';
// An upload is always teacher-only. Move text into the public field by an explicit action.
const answerBoundary=/(?:^|[\s。；;]|(?=[【\[（(]))(?:[#>*\-]+\s*)?(?:\d+[.、）)]\s*)?(?:[【\[（(]\s*(?:参考答案|标准答案|答案|解析|解答|详解|解题过程|解|答)\s*[】\]）)]|(?:参考答案|标准答案|答案解析|解题过程|解题思路|参考解答|参考解法|答案|解析|详解|解答|解法[一二三\d]?|解|答|answer(?:s)?|solution(?:s)?)[\s*]*?(?:[：:]|[是为]|(?=\s*$)))|(?:参考答案|标准答案|答案|解析|解答|详解)\s*[：:]/im;
function separateSource(text){
 const match=answerBoundary.exec(text);
 if(!match)return {body:'',reference:'',matched:false};
 return {body:text.slice(0,match.index).trim(),reference:text.slice(match.index).trim(),matched:true}
}
function checkStudentText(text){
 if(answerBoundary.test(text))throw Error('题面里可能还有答案或解析，请移到「教师参考答案」后再发布。')
}
function modeFields(){
 return `<div class="mode-grid"><div class="mode-select"><span>教学模式</span><div>
 ${[['normal','普通作业'],['exam','独立测验']].map(([k,v])=>`<label><input type="radio" name="teachingMode" value="${k}" ${k==='normal'?'checked':''}><span>${v}</span></label>`).join('')}</div></div>
 ${field('截止时间','due',dateStr(1)+'T21:00','type="datetime-local"')}</div><small class="mode-hint" aria-live="polite"></small>`
}
function bindModeFields(){
 const radios=all('[name=teachingMode]',modal),due=$('[name=due]',modal);
 function update(){
  const exam=radios[1].checked;
  due.required=exam;
  $('.mode-hint',modal).textContent=exam?'限时交卷一次。答题期间暂停站内 AI 问答和自主练习，测验结束后可发布反馈。':'学生提交后，由老师复核并发布反馈。'
 }
 radios.forEach(r=>r.onchange=update);update()
}
function extractShortKey(text){
 const s=String(text||'').trim();
 const m=s.match(/(?:参考答案|标准答案|答案|答)\s*[：:是为]?\s*([A-D]|正确|错误|对|错|[-+]?\d+(?:\.\d+)?(?:\/\d+)?(?:\s*[,，]\s*[-+]?\d+(?:\.\d+)?(?:\/\d+)?)*)/i);
 if(m)return m[1].replace(/，/g,',').replace(/^对$/,'正确').replace(/^错$/,'错误').trim();
 return ''
}
let lastAutoQSig='',lastRefAnsText='';
handlers.pickRefAns=()=>$('#refAnsFile',modal)?.click();
function mountRefAnsInput(){
 lastRefAnsText='';
 const picker=$('#refAnsFile',modal),status=$('#refAnsStatus',modal);
 if(!picker||!status)return;
 picker.onchange=async()=>{
  const file=picker.files[0];picker.value='';
  if(!file)return;
  if(file.size>10485760)return error('文件需小于 10 MB');
  status.textContent='正在上传参考答案并识别…';
  try{
   const data=await file64(file);
   const {id}=await call('scan',{data});
   let text='';
   for(let i=0;i<150;i++){
    await new Promise(r=>setTimeout(r,1500));
    if(!picker.isConnected)return;
    const r=await call('ocr',{id});
    if(r.state==='ok'){text=r.txt||'';break}
    if(r.state==='error')throw Error(r.txt||'参考答案识别失败');
    status.textContent=r.state||'参考答案识别中…'
   }
   if(!text.trim())throw Error('未识别到参考答案文字');
   lastRefAnsText=text.trim();
   status.textContent='✅ 参考答案已识别，正在写入表单…';
   const form=modal&&modal.querySelector('form[data-form=saveQuestions]');
   const qText=all('#sourceParts textarea',modal).map(x=>x.value.trim()).filter(Boolean).join('\n\n')||form?.elements?.question?.value?.trim()||'';
   if(qText){
    await runAutoFillQuestion(`【题目原文】\n${qText}\n\n【教师上传的参考答案与解析（请优先以此为准写入参考答案和解析）】\n${lastRefAnsText}`,true);
    status.textContent='✅ 已按你的参考答案更新答案与解析，请审阅'
   }else if(form){
    form.elements.why.value=lastRefAnsText.slice(0,1400);
    const sk=extractShortKey(lastRefAnsText);
    if(sk)form.elements.key.value=sk;
    status.textContent='✅ 参考答案已填入，请再拍题目或手动补全'
   }
  }catch(err){
   status.textContent='参考答案识别失败：'+(err.message||'请重试')
  }
 }
}
async function runAutoFillQuestion(text,force=false){
 const form=modal&&modal.querySelector('form[data-form=saveQuestions]');
 const status=$('#autoQStatus',modal);
 if(!form||!text.trim())return;
 const sig=text.trim();
 if(!force&&sig===lastAutoQSig)return;
 lastAutoQSig=sig;
 if(status){status.className='exam-bar';status.innerHTML=`<span>${ic('sparkles')} 正在根据识别内容自动生成题目信息（知识点 / 题型 / 难度 / 参考答案 / 解析）…</span>`;paint(status)}
 try{
  const res=await call('parseQuestion',{text:sig,subject:form.elements.subject?.value||'高等数学'});
  if(!form.isConnected)return;
  if(res.skill)form.elements.skill.value=res.skill;
  if(res.kind){form.elements.kind.value=res.kind;form.elements.kind.dispatchEvent(new Event('change'))}
  if(res.diff)form.elements.diff.value=res.diff;
  if(res.question)form.elements.question.value=res.question;
  if(res.key)form.elements.key.value=res.key;
  if(res.why)form.elements.why.value=res.why;
  if(status){status.className='exam-bar';status.innerHTML=`<span>${ic('circle-check-big')} 已自动填好全部题目信息，请审阅核对后保存（答案与解析由 AI 协助整理，请老师确认）。</span>`;paint(status)}
  toast('已自动生成题目信息，请审阅修改')
 }catch(err){
  lastAutoQSig='';
  if(status){status.className='exam-ribbon';status.textContent='自动填表失败：'+(err.message||'请重试或手动填入')}
 }
}
handlers.autoFillQ=()=>{
 const qText=all('#sourceParts textarea',modal).map(x=>x.value.trim()).filter(Boolean).join('\n\n');
 if(!qText&&!lastRefAnsText)return error('请先上传或拍摄题目图片。');
 const merged=lastRefAnsText?`【题目原文】\n${qText}\n\n【教师上传的参考答案与解析（请优先以此为准写入参考答案和解析）】\n${lastRefAnsText}`:qText;
 runAutoFillQuestion(merged,true)
};
function showSources(d){
 const host=$('#sourceParts',modal);if(!host)return;
 const isQuestionForm=!!(modal&&modal.querySelector('form[data-form=saveQuestions]'));
 if(isQuestionForm){
  const merged=d.pages.map(p=>(p.text||'').trim()).filter(Boolean).join('\n\n');
  host.innerHTML=`<div id="autoQStatus"></div>
  <div class="actions" style="margin:6px 0 8px">${merged?btn('重新 AI 填表','autoFillQ','sparkles','btn sm'):''}</div>
  <details><summary>查看 OCR 识别原文（${d.pages.filter(p=>p.text).length} 份）</summary>`+
  d.pages.map((p,i)=>{
   if(!p.text)return '';
   const part=separateSource(p.text);
   return `<div class="source-item">
   <b>${i+1} · ${e(p.name)}</b>
   <textarea aria-label="第 ${i+1} 份识别全文" rows="4" id="source-${i}" readonly>${e(p.text)}</textarea>
   <div class="actions">
   ${part.body?btn('分开填入','useSource:'+i+':split','split','btn sm'):''}
   ${btn('选中作题干','useSource:'+i+':select','text-select','btn sm')+btn('选中作答案','useSource:'+i+':answer','check','btn sm')+btn('填入解析','useSource:'+i+':key','lock-keyhole','link')}
   </div></div>`
  }).join('')+`</details>`;
  paint(host);
  if(merged&&!d.pages.some(p=>p.busy||p.state==='准备识别'||p.state==='排队识别中'))runAutoFillQuestion(merged,false);
  return
 }
 host.innerHTML=d.pages.map((p,i)=>{
  if(!p.text)return '';
  const part=separateSource(p.text);
  return `<div class="source-item">
  <b>${i+1} · ${e(p.name)}</b>
  <small>${part.matched?'发现答案标记，已按第一处标记分段。多题混排时请逐段选取。':'请选中题目文字再填入。未标注的解答、手写批注需要手动排除。'}</small>
  <textarea aria-label="第 ${i+1} 份识别全文" rows="5" id="source-${i}" readonly>${e(p.text)}</textarea>
  <div class="actions">
  ${part.body?btn('分开填入题面和答案','useSource:'+i+':split','split','btn sm'):''}
  ${btn('选中内容作题面','useSource:'+i+':select','text-select','btn sm')+btn('整份作参考答案','useSource:'+i+':key','lock-keyhole','link')}
  </div></div>`
 }).join('')
}
handlers.useSource=(idx,kind)=>{
 const src=$('#source-'+idx,modal),form=src.form;
 const isQuestionForm=form?.dataset?.form==='saveQuestions';
 const bodyField=isQuestionForm?'question':'body';
 const refField=isQuestionForm?'why':'reference';
 const part=separateSource(src.value);
 function append(field,value){
  const el=form.elements[field];
  if(!el)return;
  const merged=[el.value.trim(),value.trim()].filter(Boolean).join('\n\n');
  if(el.maxLength>0&&merged.length>el.maxLength)throw Error('内容较长，请精简后再填入。');
  el.value=merged;el.dispatchEvent(new Event('input',{bubbles:true}))
 }
 const selected=src.value.slice(src.selectionStart,src.selectionEnd).trim();
 if(kind==='split'){
  if(!part.body||!part.matched)throw Error('请先选中要填入的题干。');
  if(!isQuestionForm)checkStudentText(part.body);
  append(bodyField,part.body);append(refField,part.reference);
  if(isQuestionForm&&!form.elements.key.value.trim()){
   const shortKey=extractShortKey(part.reference);
   if(shortKey)form.elements.key.value=shortKey
  }
 }else if(kind==='answer'&&isQuestionForm){
  if(!selected)throw Error('请先在识别全文中选中参考答案。');
  form.elements.key.value=selected.slice(0,100);
  form.elements.key.focus();return toast('已填入参考答案，请核对')
 }else if(kind==='key'){
  append(refField,selected||src.value);
  if(isQuestionForm&&!form.elements.key.value.trim()){
   const shortKey=extractShortKey(selected||src.value);
   if(shortKey)form.elements.key.value=shortKey
  }
 }else{
  if(!selected)throw Error('请先在识别全文中选中题干，纯题目可全选。');
  if(!isQuestionForm)checkStudentText(selected);
  append(bodyField,selected)
 }
 const target=form.elements[kind==='key'?refField:bodyField];
 if(target){target.focus();target.scrollIntoView({block:'center'})}
 toast('已填入，请对照原件核对')
};
function studentPreview(d,count,figures){
 return `<div class="scope-label">${ic('eye')}学生看到的题面</div>
 <div class="paper-panel"><div class="actions">${badge(d.subject)}${badge(d.teachingMode==='exam'?'独立测验':d.kind,'gray')}</div>
 <h2>${e(d.title)}</h2><small>${dateCN(d.due)}${d.due?' 截止':''}</small>
 ${rich(d.body)}${diagramList(figures)}</div>
 <p>${count?'指定 '+count+' 名学生':'全班'} · 不发送上传原件、识别全文或教师参考答案。</p>
 <label class="check"><input type="checkbox" name="checkedStem" required>我已核对题面和题图，题目条件完整，没有答案、推导或个人信息</label>
 <div class="tray">${btn('返回修改','editStem','arrow-left','btn')+sub('确认发布','send')}</div>`
}
handlers.editStem=()=>{
 const preview=$('.student-preview',modal);
 preview.hidden=true;preview.replaceChildren();
 $('.task-editor',modal).hidden=false;$('#answer').focus()
};
function teacherTaskNotice(t){
 if(t.needsReview)return panel('旧版作业需确认题面','shield-check',`<p>原件和旧版识别全文已对学生隐藏。请核对题面后恢复作答。</p>${btn('核对题面','checkOld:'+t.id,'eye','btn primary')}`);
 if(t.teachingMode!=='exam')return '';
 return `<div class="exam-ribbon"><span>${t.examClosed?'测验已结束，可复核并发布反馈。':'测验进行中，截止后可发布反馈。'}</span>${t.examClosed?'':btn('提前结束','endExam:'+t.id,'clock-3','btn sm')}</div>`
}
handlers.checkOld=id=>{
 const t=task(id),part=separateSource(t.body);
 show('核对旧版题面',`<form data-form="approveStem">${hidden('id',id)}
 <details><summary>原识别文字 · 仅教师可见</summary>${rich(t.body)}</details>
 ${area('学生题面','body',part.body,'required rows="7" maxlength="24000" placeholder="请从原识别文字中复制题目部分"')}
 <label class="check"><input type="checkbox" required>已确认没有答案、解析或个人信息</label>${sub('恢复题面','check')}</form>`,true)
};
handlers.approveStem=async d=>{
 checkStudentText(d.body);await call('approveStem',{...d,confirmed:true});await load();closeModal();render();toast('已恢复题面')
};
function examIntro(t){
 show('独立测验',`<div class="fields"><h3>${e(t.title)}</h3><p>${dateCN(t.due)} 截止 · 仅可交卷一次</p>
 ${help('开始后显示题目，暂时停用自主练习和站内 AI 问答。交卷或测验结束后恢复使用。请在截止前提交。')}
 <small>关闭窗口不会退出测验。作答内容会自动保存草稿（本机与云端），截止时自动交卷。</small>
 <div class="tray">${btn('稍后再做','close','','btn')+btn('确认开始','startExam:'+t.id,'pencil','btn primary')}</div></div>`)
}
handlers.startExam=async id=>{
 await call('startExam',{id});await load();closeModal();render(false);handlers.submit(id)
};
let examTimer=0,examSyncTimer=0;
function stopExamHooks(){
 if(examTimer){clearInterval(examTimer);examTimer=0}
 if(examSyncTimer){clearTimeout(examSyncTimer);examSyncTimer=0}
}
function examDraftKey(tid){return `zy-exam-draft:${me?.id||''}:${tid}`}
function clearExamDraft(tid){try{localStorage.removeItem(examDraftKey(tid))}catch{}}
function formatRemain(sec){
 const s=Math.max(0,Math.floor(sec));
 const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;
 const pad=n=>String(n).padStart(2,'0');
 return h?`${pad(h)}:${pad(m)}:${pad(r)}`:`${pad(m)}:${pad(r)}`
}
function mountExamHelper(t){
 stopExamHooks();
 const form=$('[data-form=sendPaper]',modal),ta=$('#answer',modal);
 if(!form||!ta||!t||t.teachingMode!=='exam'||teacher)return;
 const bar=document.createElement('div');
 bar.className='exam-bar';
 bar.innerHTML=`<span class="exam-clock" id="examClock">剩余 --:--</span><small class="exam-saved" id="examSaved">草稿自动保存中</small>`;
 form.prepend(bar);
 const clock=$('#examClock',bar),saved=$('#examSaved',bar);
 const key=examDraftKey(t.id);
 let userEdited=false,submittingAuto=false,lastLocalTs=0;
 const stamp=ts=>new Date(ts*1000).toLocaleTimeString('zh-CN',{hour12:false});
 try{
  const raw=localStorage.getItem(key);
  if(raw){
   const d=JSON.parse(raw);
   if(d&&typeof d.body==='string'&&d.body){
    ta.value=d.body;lastLocalTs=Number(d.updated)||0;
    saved.textContent=`已恢复本机草稿 ${lastLocalTs?stamp(lastLocalTs):''}`.trim()
   }
  }
 }catch{}
 call('getExamDraft',{id:t.id}).then(remote=>{
  if(!bar.isConnected||userEdited)return;
  if(remote&&remote.body&&(Number(remote.updated)||0)>lastLocalTs){
   ta.value=remote.body;
   saved.textContent=`已恢复云端草稿 ${stamp(remote.updated)}`;
   try{localStorage.setItem(key,JSON.stringify(remote))}catch{}
  }
 }).catch(()=>{});
 ta.addEventListener('input',()=>{
  userEdited=true;
  const ts=Math.floor(Date.now()/1000),body=ta.value;
  lastLocalTs=ts;
  try{localStorage.setItem(key,JSON.stringify({body,updated:ts}))}catch{}
  saved.textContent='正在同步草稿…';
  clearTimeout(examSyncTimer);
  examSyncTimer=setTimeout(()=>{
   if(!bar.isConnected)return;
   call('saveExamDraft',{id:t.id,body}).then(r=>{
    if(bar.isConnected)saved.textContent=`草稿已保存 ${stamp(r.updated||ts)}`
   }).catch(()=>{if(bar.isConnected)saved.textContent='已存本机草稿（待联网同步）'})
  },1500)
 });
 form.addEventListener('submit',()=>{clearExamDraft(t.id);stopExamHooks()});
 dialog.addEventListener('close',stopExamHooks,{once:true});
 const tick=()=>{
  if(!bar.isConnected){stopExamHooks();return}
  const remain=(Number(t.deadline)||0)-Date.now()/1000;
  clock.textContent=remain>0?`剩余 ${formatRemain(remain)}`:'时间已到';
  clock.classList.toggle('urgent',remain<=300);
  if(remain<=0&&!submittingAuto){
   submittingAuto=true;stopExamHooks();
   const text=ta.value.trim()||'（到点自动交卷，未作答）';
   ta.value=text;
   toast('时间已到，正在自动交卷…');
   clearExamDraft(t.id);
   Promise.resolve(sendForGrading('submit',{task:t.id,previous:'',index:0,answer:text})).catch(err=>error(err.message))
  }
 };
 tick();examTimer=setInterval(tick,1000)
}
handlers.endExam=id=>show('提前结束测验',`<div class="fields"><p>结束后，所有学生都不能继续提交「${e(task(id).title)}」，已交答卷保留。这项操作无法撤销。</p><div class="tray">${btn('取消','close','','btn')+btn('确认结束','stopExam:'+id,'check','btn primary')}</div></div>`);
handlers.stopExam=async id=>{
 await call('endExam',{id});await load();closeModal();render(false);toast('测验已结束')
};

handlers.reloadTasks=async()=>{await load();closeModal();tab=-1;render(false)};
function diagramList(ids=[],editable=false){
 return ids.map((id,i)=>`<div class="handout"><button type="button" data-do="photo:${e(id)}"><img data-diagram="${e(id)}" alt="题图 ${i+1}"></button>${editable?btn('移除','dropDiagram:'+i,'x','link'):''}</div>`).join('')
}
function loadDiagrams(node){
 for(const el of all('img[data-diagram]:not([data-loading])',node)){
  el.dataset.loading='yes';
  urlFor(el.dataset.diagram).then(v=>{if(el.isConnected)el.src=v.href}).catch(()=>{el.alt='题图加载失败，请刷新'})
 }
}
function renderDiagrams(d){
 const slot=$('#figuresEdit',modal);
 if(!slot||d!==drafts.get(currentDraft))return;
 slot.innerHTML=diagramList(d.figures,true);paint(slot)
}
handlers.chooseDiagram=()=>$('#diagramUpload',modal).click();
handlers.dropDiagram=i=>{const d=drafts.get(currentDraft);d.figures.splice(+i,1);renderDiagrams(d)};
function mountDiagramInput(d){
 const picker=document.createElement('input');picker.type='file';picker.id='diagramUpload';picker.accept='image/jpeg,image/png,image/webp';picker.hidden=true;
 $('#figuresEdit',modal).after(picker);renderDiagrams(d);
 picker.onchange=async()=>{
  const file=picker.files[0];picker.value='';
  if(!file||d.adding)return;
  if(d.figures.length>=4)return error('最多添加 4 张题图。');
  if(file.size>10485760)return error('请选择小于 10 MB 的图片。');
  d.adding=true;
  const owner=token;
  try{
   const crop=await cropImageFile(file,true);
   if(!crop||owner!==token)return;
   const data=await file64(crop);if(owner!==token)return;
   const res=await call('illustration',{data});d.figures.push(res.id);renderDiagrams(d)
  }catch(err){error(err.message)}finally{d.adding=false}
 }
}
