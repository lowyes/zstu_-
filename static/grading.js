'use strict';
// Persist only the random request id in this tab. The server checks the logged-in session.
const jobKey='zy-active-grade';
let monitoring=null;
function forgetGrading(){
 monitoring=null;
 sessionStorage.removeItem(jobKey);
 $('#gradingNotice')?.replaceChildren()
}
function notice(text,reviewId=''){
 const host=$('#gradingNotice');
 host.innerHTML=`<div class="grade-note"><span>${e(text)}</span>${reviewId?btn('查看结果','openGraded:'+reviewId,'arrow-right','link'):''}${!monitoring?btn('关闭','dismissGrade','x','link'):''}</div>`
}
handlers.openGraded=id=>{handlers.dismissGrade();go('review:'+id)};
handlers.dismissGrade=()=>$('#gradingNotice').replaceChildren();

function gradeForm(){
 return $('form[data-form="sendPaper"],form[data-form="gradeScan"]',modal)
}
function showProgress(job){
 const label=job.label||'正在提交批改', elapsed=Number(job.seconds)||0;
 const form=gradeForm();
 const display=`${label}　·　已用 ${elapsed} 秒`;
 notice(display);
 if(!form||!dialog.open)return;
 let progress=$('.grade-note',modal);
 if(!progress){
  progress=document.createElement('div');
  progress.className='grade-note';
  progress.setAttribute('role','status');
  form.before(progress);
  dialog.scrollTop=0;
  form.inert=true;
 }
 progress.textContent=display+'。可关闭此窗口，批改会在后台继续。'
}
function unlockPaper(){
 $('.grade-note',modal)?.remove();
 const f=gradeForm();
 if(f)f.inert=false
}
async function trackGrade(id,action='',data=null){
 const record={id,session:token,draft:action?currentDraft:null};
 monitoring=record;sessionStorage.setItem(jobKey,id);
 showProgress({label:action?'正在提交批改':'正在恢复批改进度'});
 let tries=0,starting=!!action;
 try{
  while(monitoring===record&&token===record.session){
   let job;
   try{
    job=starting?await call('gradeStart',{job:id,action,paper:data}):await call('gradeStatus',{job:id});
    tries=0
   }catch(ex){
    if(monitoring!==record||token!==record.session)return;
    if(!(ex instanceof TypeError||ex instanceof SyntaxError))throw ex;
    if(++tries>5)throw Error('暂时无法连接本机网站。请在恢复后刷新页面查询批改进度。');
    showProgress({label:'正在重新连接本机网站'});
    await repeat(1500);continue
   }
   if(monitoring!==record||token!==record.session)return;
   starting=false;
   if(job.state==='running'){
    showProgress(job);
    await repeat(job.seconds<2?450:1400);
    continue
   }
   if(job.state==='failed')throw Error(job.message);
   if(job.state!=='done')throw Error('这次批改进度已失效，请先到作业列表查看结果。');
   await load();
   if(monitoring!==record||token!==record.session)return;
   if(record.draft)drafts.delete(record.draft);
   forgetGrading();unlockPaper();
   if(dialog.open&&gradeForm()&&record.draft===currentDraft){
    go('review:'+job.id);
    toast(teacher?'初批已完成，请核对作答与解析':take(job.id)?.personal?'个人练习已完成初批':'已完成初批，等待教师复核')
   }else{
    notice('批改已完成。',job.id)
   }
   return
  }
 }catch(ex){
  if(monitoring!==record||token!==record.session)return;
  monitoring=null;unlockPaper();
  if(tries<=5)sessionStorage.removeItem(jobKey);
  if(dialog.open&&gradeForm()){
   $('#gradingNotice').replaceChildren();
   error(ex.message+(record.draft===currentDraft?' 当前作答已保留。':''))
  }else notice(ex.message)
 }
}
function sendForGrading(action,data){
 if(monitoring)throw Error('还有一份作业在批改，请等待完成。');
 const paper={...data,files:fileIDs()};stopMobilePoll();
 const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
 return trackGrade(id,action,paper)
}
function resumeGrading(){
 const id=sessionStorage.getItem(jobKey);
 if(id&&token&&!monitoring)trackGrade(id)
}
async function offerLastScan(draft,form){
 if(monitoring){showProgress({label:'正在查询批改进度'});return}
 if(!form||form.dataset.form!=='sendPaper'||form.elements.task.value||S.demo||draft.text||draft.pages.length)return;
 let recent;
 try{recent=await call('recentScan')}catch{return}
 if(!recent.id||!form.isConnected||draft.text||draft.pages.length||drafts.get(currentDraft)!==draft)return;
 const when=new Date(recent.ts*1000).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const restore=document.createElement('div');
 restore.className='recent-scan';
 restore.innerHTML=`<span>${e(when)} · 已识别 ${recent.chars} 字，尚未提交</span>${btn('恢复上次识别','recoverScan','history','link')}`;
 $('#drop',form).before(restore);
 draft.recent=recent
}
handlers.recoverScan=async()=>{
 const draft=drafts.get(currentDraft),id=draft?.recent?.id;
 if(!id||draft.text||draft.pages.length)throw Error('当前已有作答，请先核对已有内容。');
 const result=await call('ocr',{id});
 if(draft!==drafts.get(currentDraft)||!dialog.open||!gradeForm())return;
 if(result.state!=='ok'||!result.txt)throw Error('这份记录无法读取，请重新选择文件。');
 if(draft.text||draft.pages.length)return;
 draft.pages.push({id,text:result.txt,name:'上次上传的原件',status:'已恢复',added:true});
 draft.text=result.txt;$('#answer').value=result.txt;
 draft.ocrMode=false;updateScan(draft);renderOcrPreview();refreshLookup();$('#answer').focus();
 $('#answer').scrollIntoView({block:'center'})
};
