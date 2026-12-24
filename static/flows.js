'use strict';
const groups=[],drafts=new Map(),modes=['先给提示','分步讲解','我讲思路，AI 追问','独立练习后再反馈','本科 · 从先修概念开始','研究生 · 推导与适用边界'];
const students=()=>S.people.filter(p=>p.role==='student');
const field=(label,k,v='',attrs='')=>`<label>${label}<input name="${k}" value="${e(v)}" ${attrs}></label>`;
const area=(label,k,v='',attrs='')=>`<label>${label}<textarea name="${k}" ${attrs}>${e(v)}</textarea></label>`;
const hidden=(k,v)=>`<input type="hidden" name="${k}" value="${e(v)}">`;
const chooseSubject=(v='高等数学')=>subjectSelect(v);
const promptText=['请根据我的错题，告诉我最值得复习的两个知识点。','帮我复盘近期反复出错的步骤，结合实际题目说明。','根据我的薄弱点出一道变式题，先不告诉我答案。'];
const repeat=ms=>new Promise(r=>setTimeout(r,ms));
function documents(files){return (files||[]).map((f,i)=>btn('原件 '+(i+1),'photo:'+f,'file-image','btn sm')).join(' ')}
async function urlFor(key){
 if(!photoURLs[key]){
 let r=await fetch('/scan/'+key,{headers:{'X-Session':token}});
 if(!r.ok)throw Error('无法读取原件');let b=await r.blob();photoURLs[key]={href:URL.createObjectURL(b),pdf:b.type==='application/pdf'}
 }return photoURLs[key]
}
handlers.photo=async k=>{
 const obj=await urlFor(k);
 let preview=`<div class="zoom">${obj.pdf?`<iframe title="原始文件" src="${obj.href}"></iframe>`:`<img src="${obj.href}" alt="上传原件">`}</div>`;
 if(dialog.open){
 let pane=$('#insidePreview');if(!pane){pane=document.createElement('div');pane.id='insidePreview';$('.modal-body').prepend(pane)}
 pane.innerHTML=btn('收起原件','fold','x','link')+preview;pane.scrollIntoView({block:'center'});paint()
 }else show('查看原件',preview,true)
};
handlers.fold=()=>$('#insidePreview').remove();
let currentDraft='';
function draftKey(key){return me.id+'_'+key}
function uploader(k,privateSource=false){
 currentDraft=draftKey(k);
 if(!drafts.has(currentDraft))drafts.set(currentDraft,{pages:[],text:''});
 drafts.get(currentDraft).privateSource=privateSource;
 return `<div class="upload" id="drop">
 <div class="upload-main"><span class="upload-icon">${ic('cloud-upload')}</span><div><b>${privateSource?'上传试题或含答案的原卷':'上传题目或作答图片'}</b><small>点击、拍照、拖拽或手机扫码，自动识别文字和公式</small></div></div>
 <div class="actions upload-actions">
 ${btn(privateSource?'选择文件':'选择图片','file:album','image-plus','btn white')+btn('拍照','file:camera','camera','btn white')+btn('扫码上传','qrUpload','qr-code','btn white')}</div>
 <input type="file" id="album" accept="image/jpeg,image/png,image/webp,application/pdf" multiple hidden>
 <input type="file" id="camera" accept="image/*" capture="environment" hidden>
 <small class="upload-tip">支持 JPG / PNG / WebP / PDF · 单份不超过 10 MB · 最多 8 份 · 图片可框选识别区域 · 请先遮挡姓名等隐私信息</small></div>
 <div id="mobileUploadBox" class="qr-upload-box" hidden></div>
 <div id="ocrPreviewWrap" class="ocr-preview-wrap" hidden><div class="preview-head"><span><b>识别结果预览</b> <small class="muted">公式已按 KaTeX 渲染</small></span><button type="button" class="btn sm" id="rawToggle" data-do="toggleRaw">编辑原文</button></div><div id="ocrPreview" class="ocr-preview"></div></div>
 <div id="scans"></div>`
}
let cameraStream=null,cameraFrame=null;
function stopCapture(){
 if(cameraStream)cameraStream.getTracks().forEach(t=>t.stop());
 cameraStream=null;cameraFrame=null;
 $('#captureBox')?.remove()
}
let mobilePoll=null,uploadCode='',qrEpoch=0;
function stopMobilePoll(){
 qrEpoch++;
 if(uploadCode){const code=uploadCode;uploadCode='';call('mobile_stop',{token:code}).catch(()=>{})}
 if(mobilePoll){clearTimeout(mobilePoll);mobilePoll=null}
 let box=$('#mobileUploadBox');if(box)box.hidden=true;
}
dialog.addEventListener('close',()=>{stopCapture();stopMobilePoll()});
window.addEventListener('pagehide',stopCapture);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cameraStream)stopCapture()});
handlers.file=async id=>{
 stopCapture();
 if(id!=='camera'||!navigator.mediaDevices?.getUserMedia||matchMedia('(pointer: coarse)').matches){
  $('#'+id).click();return
 }
 let frame=document.createElement('div');frame.id='captureBox';frame.className='fields';
 frame.innerHTML=`<small>请允许浏览器使用摄像头。拍摄后可拖动框选识别区域，确认才会上传。</small><video autoplay muted playsinline></video><canvas hidden></canvas><div class="actions">${btn('拍摄','shoot','camera','btn primary')+btn('取消拍摄','stopCamera','','btn')}</div>`;
 $('#drop').after(frame);paint(frame);frame.scrollIntoView({block:'center'});
 try{
  let stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:2400},height:{ideal:1600}},audio:false});
  if(!frame.isConnected||!dialog.open){stream.getTracks().forEach(t=>t.stop());return}
  cameraStream=stream;$('video',frame).srcObject=stream
 }catch{
  if(!frame.isConnected)return;
  stopCapture();error('无法打开摄像头，请检查浏览器权限，或选择本地照片。')
 }
};
handlers.shoot=async()=>{
 let frame=$('#captureBox'),video=$('video',frame),canvas=$('canvas',frame);
 if(!video.videoWidth)throw Error('摄像头正在准备，请稍后再拍。');
 canvas.width=video.videoWidth;canvas.height=video.videoHeight;
 canvas.getContext('2d').drawImage(video,0,0);canvas.hidden=false;video.hidden=true;
 cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null;
 let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.93));
 if(!frame.isConnected||!blob)return;
 cameraFrame=new File([blob],'作答照片.jpg',{type:'image/jpeg'});
 $('.actions',frame).innerHTML=btn('框选区域并识别','useShot','check','btn primary')+btn('重拍','file:camera','refresh-cw','btn')+btn('取消','stopCamera','','btn');paint(frame)
};
handlers.stopCamera=stopCapture;
handlers.useShot=()=>{const f=cameraFrame;stopCapture();uploadFiles([f],drafts.get(currentDraft))};
function syncAnswerMode(d){
 let box=$('#answer');if(!box)return;
 let label=box.closest('label'),wrap=$('#ocrPreviewWrap'),toggle=$('#rawToggle');
 let has=!!(box.value||'').trim();
 let previewMode=has&&!!d.ocrMode;
 if(label)label.hidden=previewMode;
 if(wrap)wrap.hidden=!has;
 if(toggle)toggle.textContent=previewMode?'编辑原文':(has?'收起原文':'编辑原文');
}
function renderOcrPreview(){
 let box=$('#answer'),wrap=$('#ocrPreviewWrap'),view=$('#ocrPreview'),d=drafts.get(currentDraft);
 if(!box||!view)return;
 let text=box.value.trim();
 if(!text){wrap.hidden=true;view.innerHTML='';syncAnswerMode(d);return}
 wrap.hidden=false;
 view.innerHTML=`<div class="rich">${e(cleanText(text))}</div>`;
 let target=view.firstElementChild;
 if(target&&window.renderMathInElement){
  try{renderMathInElement(target,{delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false},{left:'$',right:'$',display:false}],throwOnError:false,trust:false,maxExpand:300})}catch(_){}
 }
 syncAnswerMode(d)
}
handlers.qrUpload=async()=>{
 const d=drafts.get(currentDraft),box=$('#mobileUploadBox');if(!d||!box)return;
 stopMobilePoll();
 const epoch=qrEpoch;
 const r=await call('mobile_start',{book:!!d.book,remaining:(d.book?1:8)-d.pages.length});
 if(epoch!==qrEpoch||!box.isConnected||!dialog.open){call('mobile_stop',{token:r.token}).catch(()=>{});return}
 uploadCode=r.token;
 box.hidden=false;
 box.innerHTML=`<div class="qr-panel">${r.lan_enabled?'<div class="qr-img"><img alt="手机扫码上传二维码" src="'+r.qr+'"></div>':''}<div class="qr-info"><h4>${r.lan_enabled?'手机扫码上传':'手机上传需要局域网模式'}</h4><p class="muted">${r.lan_enabled?'请在同一 Wi-Fi 下扫码，有效期 10 分钟。请勿转发。':'当前仅本机可访问。关闭本机服务后，在可信 Wi-Fi 下用 StartLAN.cmd 启动。Linux 可运行 ZHIYIN_HOST=0.0.0.0 ./run.sh。'}</p><div class="actions"><a class="link" target="_blank" rel="noreferrer" href="/mobile/${e(r.token)}">本机预览上传页</a>${btn('停止接收','stopMobile','x','btn sm')}</div><small id="mobileStatus">等待上传…</small></div></div>`;
 paint(box);
 const seen=new Set();
 const tick=async()=>{
   if(epoch!==qrEpoch)return;
   if(!dialog.open||!box.isConnected||drafts.get(currentDraft)!==d)return stopMobilePoll();
   try{
     const result=await call('mobile_status',{token:r.token});
     if(epoch!==qrEpoch||!box.isConnected)return;
     for(const sc of result.scans){
       if(seen.has(sc.id))continue;
       seen.add(sc.id);
       if(d.pages.length>=(d.book?1:8)){toast('附件数量已满。');continue}
       const item={id:sc.id,name:'手机上传 '+(d.pages.length+1),busy:true,status:'准备识别'};
       d.pages.push(item);updateScan(d);
       followScan(item,d,token)
     }
     $('#mobileStatus',box).textContent=seen.size?'已收到 '+seen.size+' 份文件':'等待上传…';
   }catch(ex){if(box.isConnected&&epoch===qrEpoch)$('#mobileStatus',box).textContent=ex.message}
   if(epoch===qrEpoch)mobilePoll=setTimeout(tick,1600)
 };
 tick()
};
handlers.stopMobile=()=>{stopMobilePoll();toast('已停止接收手机上传')};
handlers.toggleRaw=()=>{
 let d=drafts.get(currentDraft);if(!d)return;
 d.ocrMode=!d.ocrMode;
 let box=$('#answer');
 if(box){let label=box.closest('label');let wrap=$('#ocrPreviewWrap');let toggle=$('#rawToggle');
  let has=!!(box.value||'').trim();
  let previewMode=has&&!!d.ocrMode;
  if(label)label.hidden=previewMode;
  if(wrap)wrap.hidden=!has;
  if(toggle)toggle.textContent=previewMode?'编辑原文':(has?'收起原文':'编辑原文');
  if(!previewMode)box.focus();
 }
}
function attach(){
 let draft=drafts.get(currentDraft),box=$('#answer');if(draft.text)box.value=draft.text;
 if(!draft.privateSource&&box.value.trim()&&draft.pages.some(p=>p.text))draft.ocrMode=true;
 box.oninput=()=>{draft.text=box.value;if(draft.privateSource)return;if(draft.text)$('#modal .recent-scan')?.remove();renderOcrPreview()};
 for(let el of all('input[type=file]',modal))el.onchange=()=>{uploadFiles([...el.files],draft);el.value=''};
 // 整个弹窗区域支持拖拽图片/PDF 放入
 const drop=$('#drop');
 const hasFiles=ev=>ev.dataTransfer&&Array.from(ev.dataTransfer.types||[]).includes('Files');
 if(drop){
  const over=ev=>{
   if(!hasFiles(ev)||!drop.isConnected||drop.closest("[inert]"))return;
   ev.preventDefault();ev.stopPropagation();
   ev.dataTransfer.dropEffect='copy';
   drop.classList.add('dragging');
  };
  const leave=ev=>{
   if(!ev.relatedTarget||!modal.contains(ev.relatedTarget))drop.classList.remove('dragging');
  };
  const onDrop=ev=>{
   if(!hasFiles(ev)||!drop.isConnected||drop.closest("[inert]"))return;
   ev.preventDefault();ev.stopPropagation();
   drop.classList.remove('dragging');
   const files=Array.from(ev.dataTransfer.files||[]);
   if(files.length)uploadFiles(files,draft);
  };
  modal.ondragover=over;modal.ondragenter=over;modal.ondragleave=leave;modal.ondrop=onDrop;
 }else{
  modal.ondragover=modal.ondragenter=modal.ondragleave=modal.ondrop=null;
 }
 updateScan(draft);prepareLookup();if(gradeForm())offerLastScan(draft,gradeForm());
 if(!draft.privateSource)renderOcrPreview()
}
function updateScan(d){
 if(!dialog.open||drafts.get(currentDraft)!==d||!$('#scans'))return;
 if(d.pages.length)$('#modal .recent-scan')?.remove();
 $('#scans').innerHTML=d.pages.map((p,i)=>`<div class="scanRow">${ic(p.busy?'loader-circle':p.error?'alert-circle':'circle-check',p.busy?'wait':'')}<span class="name">${i+1}. ${e(p.name)}</span><span class="${p.error?'err':'muted'}">${e(p.status)}</span>${p.id?btn('预览','photo:'+p.id,'','link'):''}${p.text&&!d.privateSource?btn('填入','insert:'+i,'','link'):''}${btn('移除','remove:'+i,'','muted')}</div>`).join('')+
 (d.privateSource?'':d.pages.length?'<small>核对下方文字。移除附件后，请同步删除不需要的文字。识别期间可关闭窗口，重开同一任务继续。</small>':'');
 if(d.privateSource)showSources(d);
 paint(modal)
}
handlers.insert=i=>{let d=drafts.get(currentDraft);d.ocrMode=true;$('#answer').value=d.text=[d.text,d.pages[+i].text].filter(Boolean).join('\n\n');renderOcrPreview();refreshLookup()};
handlers.remove=i=>{let d=drafts.get(currentDraft);d.pages.splice(+i,1);updateScan(d)};
function file64(file){return new Promise((ok,fail)=>{let r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=fail;r.readAsDataURL(file)})}
function cropImageFile(file,diagram=false){
 return new Promise(resolve=>{
  const old=$('#cropDialog');if(old)old.remove();
  const dlg=document.createElement('dialog');dlg.id='cropDialog';dlg.className='crop-dialog';
  dlg.innerHTML=`<div class="crop-card"><div class="crop-head"><div><b>选择要识别的区域</b><small>拖动选框移动，拖动四角缩放；只识别框内内容</small></div><span class="crop-size" id="cropSize"></span></div><div class="crop-stage" id="cropStage"><img id="cropImg" draggable="false" alt="选择识别区域"><div class="crop-box" id="cropBox"><i class="crop-handle tl" data-h="tl"></i><i class="crop-handle tr" data-h="tr"></i><i class="crop-handle bl" data-h="bl"></i><i class="crop-handle br" data-h="br"></i></div></div><div class="crop-actions"><button type="button" class="btn" id="cropFull">使用整张</button><button type="button" class="btn" id="cropCancel">取消</button><button type="button" class="btn primary" id="cropOk">识别选中区域</button></div></div>`;
  if(diagram){
   $('.crop-head b',dlg).textContent='裁剪学生可见的题图';
   $('.crop-head small',dlg).textContent='拖动选框，排除解答、姓名等信息。学生只会看到框内画面。';
   $('#cropFull',dlg).remove();$('#cropOk',dlg).textContent='添加选中题图'
  }
  document.body.append(dlg);
  const img=dlg.querySelector('#cropImg'),box=dlg.querySelector('#cropBox'),stage=dlg.querySelector('#cropStage');
  const url=URL.createObjectURL(file);
  let st=null,drag=null,finished=false;
  const finish=value=>{
   if(finished)return;finished=true;
   window.removeEventListener('pointermove',onMove);
   window.removeEventListener('pointerup',onUp);
   try{dlg.close()}catch(_){}
   dlg.remove();URL.revokeObjectURL(url);resolve(value);
  };
  const draw=()=>{
   if(!st)return;
   box.style.left=st.x+'px';box.style.top=st.y+'px';box.style.width=st.w+'px';box.style.height=st.h+'px';
   const s=dlg.querySelector('#cropSize');if(s)s.textContent=Math.round(st.w)+' × '+Math.round(st.h);
  };
  const onMove=e=>{
   if(!drag||!st)return;
   e.preventDefault();
   const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0,s=drag.st,W=img.clientWidth,H=img.clientHeight;
   if(drag.mode==='move'){
    st={x:s.x+dx,y:s.y+dy,w:s.w,h:s.h};
   }else{
    let l=s.x,t=s.y,r=s.x+s.w,b=s.y+s.h;
    if(drag.h.includes('l'))l=Math.min(r-24,Math.max(0,s.x+dx));
    if(drag.h.includes('r'))r=Math.max(l+24,Math.min(W,s.x+s.w+dx));
    if(drag.h.includes('t'))t=Math.min(b-24,Math.max(0,s.y+dy));
    if(drag.h.includes('b'))b=Math.max(t+24,Math.min(H,s.y+s.h+dy));
    st={x:l,y:t,w:r-l,h:b-t};
   }
   st.w=Math.max(24,Math.min(W,st.w));st.h=Math.max(24,Math.min(H,st.h));
   st.x=Math.max(0,Math.min(W-st.w,st.x));st.y=Math.max(0,Math.min(H-st.h,st.y));
   draw();
  };
  const onUp=()=>{drag=null};
  box.addEventListener('pointerdown',e=>{
   if(!st)return;
   const h=e.target.closest('[data-h]')?.dataset.h;
   if(!h&&!e.target.closest('#cropBox'))return;
   e.preventDefault();e.stopPropagation();
   drag={mode:h?'resize':'move',h,x0:e.clientX,y0:e.clientY,st:{...st}};
  });
  window.addEventListener('pointermove',onMove,{passive:false});
  window.addEventListener('pointerup',onUp);
  img.onload=()=>{
   const W=img.clientWidth,H=img.clientHeight;
   st={x:Math.round(W*.04),y:Math.round(H*.04),w:Math.round(W*.92),h:Math.round(H*.92)};
   draw();
  };
  img.onerror=()=>finish(null);
  img.src=url;
  dlg.querySelector('#cropCancel').onclick=()=>finish(null);
  if(!diagram)dlg.querySelector('#cropFull').onclick=()=>finish(file);
  dlg.querySelector('#cropOk').onclick=()=>{
   if(!st||!img.naturalWidth)return finish(null);
   if(diagram&&st.w>=img.clientWidth&&st.h>=img.clientHeight){$('.crop-head small',dlg).textContent='请缩小选框，只保留题图。';return}
   const sx=img.naturalWidth/img.clientWidth,sy=img.naturalHeight/img.clientHeight;
   const cw=Math.max(1,Math.round(st.w*sx)),ch=Math.max(1,Math.round(st.h*sy));
   const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;
   canvas.getContext('2d').drawImage(img,Math.round(st.x*sx),Math.round(st.y*sy),cw,ch,0,0,cw,ch);
   canvas.toBlob(blob=>{
    if(!blob)return finish(null);
    const base=(file.name||'image').replace(/\.[^.]+$/,'');
    finish(new File([blob],base+'-crop.jpg',{type:'image/jpeg'}));
   },'image/jpeg',.92);
  };
  dlg.addEventListener('cancel',e=>{e.preventDefault();finish(null)});
  if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
 });
}
async function uploadFiles(files,d){
 let original=token;
 for(let file of files){
   if(d.book&&d.pages.length){error("请一次导入一份讲义");break}
   if(d.pages.length>=8||file.size>10485760){error('最多 8 份，每份小于 10 MB');break}
   if(/^image\//.test(file.type||'')||/\.(jpe?g|png|webp)$/i.test(file.name||'')){
     const cropped=await cropImageFile(file);
     if(cropped===null)continue;
     file=cropped;
   }
   let p={busy:true,name:file.name,status:'正在上传'};d.pages.push(p);updateScan(d);
   followScan(p,d,original,file)
 }
}
async function followScan(p,d,original,file){
 try{
   if(file){
     const data=await file64(file);if(token!==original)return;
     const job=await call('scan',{data,book:d.book});p.id=job.id
   }
     while(d.pages.includes(p)&&token===original){
      let s=await call('ocr',{id:p.id});
      if(s.state==='error')throw Error(s.txt);
      if(s.state==='ok'){
       p.text=cleanText(s.txt);p.status='已识别';break;
      }
      p.status=s.state;updateScan(d);await repeat(2200)
     }
    }catch(ex){p.error=true;p.status=ex.message}
    finally{
     p.busy=false;
     if(d.privateSource){updateScan(d);return}
     for(let page of d.pages){
       if(page.busy)break;
       if(page.text&&!page.added){d.text=[d.text,page.text].filter(Boolean).join('\n\n');page.added=true}
     }
     if(drafts.get(currentDraft)===d&&$('#answer')){$('#answer').value=d.text;if(d.pages.some(p=>p.text))d.ocrMode=true;renderOcrPreview();refreshLookup()}
     updateScan(d)
    }
}
function fileIDs(){
 if($('#captureBox'))throw Error('请先确认照片或取消拍摄。')
 let d=drafts.get(currentDraft);
 if(d.pages.some(p=>p.busy))throw Error('还有页面正在识别。请等识别完成，或移除该页后手动输入。')
 return d.pages.map(p=>p.id).filter(Boolean)
}
handlers.pick=()=>isSolo()?handlers.submit():show('上传作业',`<div class="stack">${btn('自主练习 · 上传含题目的答卷','submit','scan-line','btn primary')}<div><h3>或选择老师布置的作业</h3>${S.tasks.filter(t=>!t.examClosed&&!latest(t)).map(todo).join('')||empty('暂无待提交作业')}</div></div>`);
handlers.submit=(tid='',prior='',idx=0,paper='')=>{
 const chosenTask=task(tid);
 if(!prior&&chosenTask?.needsReview)return show('题面待核对',help('老师确认题面后即可作答。')+btn('刷新作业','reloadTasks','refresh-cw','btn'));
 if(!prior&&!teacher&&chosenTask?.teachingMode==='exam'){
  if(chosenTask.examClosed)return show('测验已截止',help('如需补交，请联系老师。'));
  if(!chosenTask.examStarted)return examIntro(chosenTask)
 }
 if(!teacher&&S.tasks.some(x=>x.examRunning&&x.id!==tid))throw Error('请先完成正在进行的独立测验。');
 if(task(tid)?.bankIds&&!prior&&!paper)return show('完成题库作业',`<div class="fields">${btn('在线作答','bankTask:'+tid,'pencil','btn primary')+btn('上传纸质答卷','submit:'+tid+'::0:paper','camera','btn')}</div>`);
 const t=task(tid),q=prior?take(prior).items[idx]:null;
 show(q?'提交订正与变式题':t?t.title:'自主练习',`<form data-form="sendPaper" data-wait="正在批改…">${hidden('task',tid)+hidden('previous',prior)+hidden('index',idx)}
 ${q?`<div class="well"><h4>订正原题</h4>${byId(q.bankId)?.scan?sourceQuestion(byId(q.bankId)):rich(q.question)}<h4>变式练习</h4>${rich(q.variant||'说明原来错在哪里。')}</div>`:t?`<div class="well">${assignmentBody(t)}${documents(t.files)}</div>`:hidden('subject',filterSubject||'高等数学')}
 ${uploader('submit'+tid+'_'+prior+'_'+idx)}
 ${area('题目与作答','answer','','id="answer" required rows="4" placeholder="直接输入题目和解题步骤，或上传图片自动识别…"')}
 <details class="moreOptions"><summary>更多选项 <small>批改方式 · 交给老师</small></summary><div class="fields">
 ${modeSelect()}
 ${!t&&!isSolo()?'<label class="check"><input name="share" type="checkbox">同时交给老师复核</label>':''}
 <small class="muted">${!t||t.personal?'个人练习仅自己可见，批改结果供参考。':'老师可复核后发布反馈。'}</small>
 </div></details>
 ${sub('确认提交并批改','send')}</form>`,true);attach();if(!prior&&!teacher&&t?.teachingMode==='exam')mountExamHelper(t)
};
handlers.bankTask=id=>quiz(task(id).bankIds,id);
handlers.sendPaper=d=>sendForGrading('submit',d);
handlers.create=(source='',ids='')=>{
 let t=task(source);
 const upload=uploader('create'+source,true);
 const draft=drafts.get(currentDraft);
 draft.figures??=t?.figures?.slice()||[];
 show(source?'编辑并再次布置':'布置作业',`<form data-form="postTask">
 <div class="task-editor fields">
 ${field('标题','title',t?.title,'required maxlength="80" placeholder="如 矩阵的特征值与对角化"')}
 <div class="two">${chooseSubject(t?.subject||filterSubject||undefined)}<label>类型<select name="kind">${opts(['作业','试卷','原创题','拓展练习'],t?.kind||'原创题')}</select></label></div>
 ${modeFields()}
 <div class="source-box"><div class="scope-label">${ic('lock-keyhole')}教师备课区 <small>原件和识别全文仅自己可见</small></div>${upload}<div id="sourceParts"></div></div>
 ${area('学生题面','body',t?.needsReview?'':t?.body,'id="answer" required maxlength="24000" rows="4" placeholder="只放题目和必要条件，可输入 LaTeX 公式。图表可在下方单独裁剪。"')}
 <div><div class="actions">${btn('裁剪题图','chooseDiagram','crop','btn sm')}<small>可选 · 学生可见，最多 4 张。PDF 可先截取图片。</small></div><div id="figuresEdit" class="figure-list"></div></div>
 ${area('教师参考答案（选填）','reference',draft.reference??t?.reference,'maxlength="12000" rows="3" placeholder="仅用于批改，原稿不发给学生"')}
 <div><h4>发布给</h4><div class="choice"><label class="check"><input type="radio" name="scope" value="all" ${!ids?'checked':''}>全班（不含一对一学生）</label><label class="check"><input type="radio" name="scope" value="part" ${ids?'checked':''}>指定学生或分组</label></div>
 <div class="choice">${students().map(p=>`<label class="check"><input type="checkbox" name="targets" value="${p.id}" ${ids.split(',').includes(p.id)?'checked':''}>${e(studentName(p.id))}${S.connection.direct.includes(p.id)?' · 一对一':''}</label>`).join('')}</div></div>
 ${sub('预览学生题面','eye')}
 </div>
 <div class="student-preview" hidden></div></form>`,true);
 attach();bindModeFields();mountDiagramInput(draft);
 const form=$('[data-form=postTask]',modal);
 form.elements.reference.oninput=ev=>draft.reference=ev.target.value;
 all('[name=targets]',modal).forEach(x=>x.onchange=()=>$('[value=part]',modal).checked=true)
};
handlers.postTask=async(d,f)=>{
 const targets=d.scope==='all'?[]:new FormData(f).getAll('targets');
 if(d.scope==='part'&&!targets.length)throw Error('请指定至少一位学生');
 const files=fileIDs(),draft=drafts.get(currentDraft);
 if(draft.adding)throw Error('请等待题图处理完成。');
 const figures=draft.figures;
 if(!d.body.trim())throw Error('请填写学生题面。');
 const preview=$('.student-preview',f);
 if(preview.hidden){
  checkStudentText(d.body);
  stopMobilePoll();
  $('#insidePreview',modal)?.remove();
  $('.task-editor',f).hidden=true;
  preview.innerHTML=studentPreview(d,targets.length,figures);
  preview.hidden=false;dialog.scrollTop=0;paint(preview);return
 }
 if(!f.elements.checkedStem?.checked)throw Error('请先确认题面没有答案。');
 const r=await call('create',{...d,utcOffset:new Date(d.due).getTimezoneOffset(),files,targets,figures,confirmed:true});
 drafts.delete(currentDraft);await load();go('manage:'+r.id);toast('作业已发布')
};
function groupSets(rows){
 groups.length=0;let m=new Map();
 for(let a of rows)for(let q of a.items){
  if(q.status!=='需订正'||resolved(a,q))continue;
  let k=JSON.stringify([a.task,!!a.previous,a.focus,q.num,q.cause]);
  if(!m.has(k))m.set(k,{q,a,rows:[]});
  let g=m.get(k);if(!g.rows.some(x=>a.student===x.student))g.rows.push(a)
 }
 groups.push(...m.values());
 return groups.map(({a,q,rows},i)=>`<div class="task"><div class="info"><h3>${e(q.cause)}${badge(rows.length+' 人','gold')}</h3><p class="muted">${e(task(a.task).title)} · ${a.previous?'订正 · ':''}第 ${e(q.num)} 题</p><p class="muted">${e(rows.map(x=>studentName(x.student)).join('、'))}</p></div>${btn('分组批注','group:'+i,'','btn sm')}</div>`).join('')
}
handlers.group=i=>{
 let g=groups[i];
 show('分组批注 · '+g.q.cause,`<form data-form="saveGroup">${hidden('g',i)}<div class="well">${byId(g.q.bankId)?.scan?sourceQuestion(byId(g.q.bankId)):rich(g.q.question)}</div>
 <div><h4>选中需要反馈的学生</h4>${g.rows.map(a=>`<label class="check"><input name="ids" type="checkbox" checked value="${a.id}">${e(studentName(a.student))} · ${a.published?'已发布反馈':'等待复核'}</label>`).join('')}</div>
 ${area('组内共同提示','text','','required placeholder="指出共性错误，推荐教材章节或案例…"')}
 ${help('已复核答卷会立即收到这条讲评。尚未复核的答卷先保存批注，等你发布后学生才可见。')}
 ${sub('确认分组批注','users')+btn('为所选学生原创出题','groupTask:'+i,'pen-line','btn')}</form>`)
};
handlers.groupTask=i=>{let ids=all('[name=ids]:checked',modal).map(b=>take(b.value).student);if(!ids.length)throw Error('请先选择学生');handlers.create('',ids.join(','))};
handlers.saveGroup=async (d,f)=>{
 let {q}=groups[+d.g];await call('group',{num:q.num,cause:q.cause,ids:new FormData(f).getAll('ids'),text:d.text});await load();closeModal();render(false);toast('已记录分组讲评')
};
const attemptLine=a=>`<div class="task"><div class="info"><h3>${e(teacher?studentName(a.student):task(a.task).title)}${badge(a.personal?(a.exact?'自测':'AI 初批'):a.published?a.mastered?'已掌握':'已复核':'待复核',a.published?'green':'gold')}</h3>
 <p class="muted">${a.previous?'订正':'首次作答'} · ${dateCN(a.created)} ${a.items.length?' · '+a.items.filter(q=>q.status==='需订正').length+' 道错题':''}</p></div>${btn(teacher&&!a.published?'去复核':'查看','go:review:'+a.id,'','btn sm')}</div>`;
function managePage(t){
 let rows=attempts(t),total=t.targets.length||classListOnly().length,n=new Set(rows.map(a=>a.student)).size;
 return heading(t.title,`${t.subject} · ${t.teachingMode==='exam'?'独立测验':t.kind} · ${dateCN(t.due)}`,btn('导出 PPT','pptModal:task:'+t.id,'presentation','btn')+btn('代交批改','scanPaper:'+t.id,'camera','btn')+btn('再布置','create:'+t.id,'copy','btn')+btn('刷新提交','refresh','refresh-cw','btn primary'))+`<div class="grid"><div class="stack">
 ${teacherTaskNotice(t)}
 ${panel('原题','notebook',assignmentBody(t)+(t.files.length?'<div class="scope-label">教师原件 · 不发给学生</div>'+documents(t.files):'')+(t.reference?'<details><summary>教师参考答案</summary>'+rich(t.reference)+'</details>':''))}
 ${panel('学生答卷','files',rows.map(attemptLine).join('')||empty('暂时无人提交，学生提交后可刷新查看'),'<input class="search" data-search=".task" placeholder="搜索学生">')}</div>
 <div class="stack">${panel('提交进度','circle-check-big',`<h2>${n} / ${total} 人</h2><div class="progress"><i style="width:${100*n/(total||1)}%"></i></div><p class="muted">未交：${e(students().filter(p=>(t.targets.length?t.targets.includes(p.id):classListOnly().includes(p))&&!rows.some(a=>a.student===p.id)).map(p=>p.name).join('、')||'无')}</p>`)}
 ${panel('按错因分组','network',groupSets(rows)||empty('暂无错因分组'))}</div></div>`
}
function archivePage(){
 return heading('我的出题记录','查看已发布的原题，修改题干或更换接收人后可再次布置。',btn('原创出题','create','pen-line','btn primary'))+
 panel('已发布的题目','library',S.tasks.filter(t=>t.kind!=='自主练习').map(t=>`<div class="task">${subject(t.subject)}<div class="info"><h3>${btn(e(t.title),'go:manage:'+t.id)}${badge(t.kind)}</h3><p class="muted">${e(t.body.slice(0,90))}</p></div>${btn('复用','create:'+t.id,'copy','btn sm')}</div>`).join('')||empty('发布你的第一道原创题'),'<input class="search" data-search=".task" placeholder="搜索题库">')
}
handlers.roster=async()=>{await load();show('班级成员 · '+me.classname,(S.code?help('本班邀请码　<b>'+S.code+'</b>'):'')+students().map(p=>`<div class="task"><div class="info"><h3>${e(p.name)}</h3><small>${p.nickname?'昵称 · '+e(p.nickname)+'　':''}提交 ${S.attempts.filter(a=>a.student===p.id).length} 次</small></div><div class="actions">${btn('查看学情','person:'+p.id,'','btn sm')}${!S.demo?btn('重置密码','resetPw:'+p.id,'key-round','btn sm'):''}</div></div>`).join(''))};
handlers.resetPw=id=>{
 show('重置学生密码 · '+studentName(id),`<form data-form="saveResetPw" class="fields">${hidden('student',id)}${help('重置后该学生原有登录会失效，请将新密码私下告知本人。')}<label>新密码<input type="password" name="password" minlength="8" maxlength="150" required placeholder="至少 8 位"></label>${sub('确认重置','check')}</form>`)
};
handlers.saveResetPw=async d=>{
 await call('resetPassword',d);closeModal();toast('已重置密码，请告知学生新密码')
};
handlers.person=id=>{
 let rows=S.attempts.filter(a=>a.student===id),list=rows.flatMap(a=>a.items).filter(q=>q.status==='需订正');
 show(studentName(id)+'的学习记录',`<div class="stack">${help('共 '+rows.length+' 次提交，'+list.length+' 道需订正。<br>薄弱知识点：'+e([...new Set(list.map(q=>q.skill))].join('、')||'暂无'))}${btn('查看知识追踪','go:report:'+id,'activity','btn')+btn('单独出题','create::'+id,'pen-line','btn')}<div>${rows.map(attemptLine).join('')}</div></div>`)
};
handlers.refresh=async()=>{await load();render(false);toast('已刷新')};
const info=(k,v)=>v?`<div><h4>${k}</h4>${rich(v)}</div>`:'';
function reviewPage(a,where){
 let t=task(a.task),name=studentName(a.student),ok=a.published;
 let mine=teacher&&a.student===me.id;let controls=mine?btn('继续批改','scanPaper','camera','btn primary'):teacher?btn('查看全班','go:manage:'+t.id,'users','btn')+btn('定向出题','create::'+a.student,'pen-line','btn'):btn('刷新反馈','refresh','refresh-cw','btn');
 if(a.personal)controls+=btn(a.shared?'查看老师复核进度':isSolo()?'找老师':'请老师复核',a.shared?'go:review:'+a.shared:isSolo()?'go:mentor':'shareCopy:'+a.id,'user-round','btn primary');
 let hdr=heading(t.title,`${name} · ${dateCN(a.created)} · ${a.previous?'订正与变式':'原始作答'}`,controls);
 const hasScan=(teacher||ok)&&a.items.some(q=>byId(q.bankId)?.scan)&&t.bankIds?.length;
 let original=panel(hasScan?'作答原文':'原题与答卷','file-text',`<div class="fields">${(hasScan?'':assignmentBody(t))+documents(t.files)}${teacher?info('参考答案',t.reference):''}
 <div class="well review-answer" tabindex="0" role="region" aria-label="学生作答">${info('学生作答',a.answer)}<div class="actions">${documents(a.files)}</div></div>${a.previous?btn('回看上次作答','go:review:'+a.previous,'history','link'):''}</div>`,badge(a.personal?(a.exact?(a.items.some(x=>x.status==='待核')?'私人练习 · 待核':'私人练习 · 题库核对'):'私人练习 · AI 初批'):mine?'仅老师可见':ok?'已发布反馈':'等待复核',ok?'green':'gold'));
 let right=`<aside class="stack">${original}
 ${panel('作答记录','history',attempts(t).filter(x=>x.student===a.student).map(attemptLine).join(''))}</aside>`;
 if(!teacher&&!ok)return hdr+`<div class="grid"><div class="stack">${panel('已提交，等待老师复核','clock-3','<p>已完成初批。老师复核发布后，这里会显示逐题讲解、个人批注和学习小结。</p><br>'+btn('返回我的作业','go:tasks','','btn'))}</div>${right}</div>`;
 let list=a.items.map((q,i)=>{
 let entry=[a.id,i].join(':'),notes=q.notes.map(n=>`<div class="note"><strong>${e(n.type)} · ${dateCN(n.time)}</strong>${rich(n.text)}${n.pin?btn("查看原卷标记","locate:"+entry+":"+q.notes.indexOf(n),"map-pin","link"):""}</div>`).join('');
 let msgs=a.messages.filter(m=>m.index===i);
 let buttons=teacher?'':btn('问问小知','ask:'+entry,'sparkles','btn')+(q.status!=='正确'?btn('订正与变式','submit:'+t.id+':'+entry,'pencil','btn primary'):'');
 let editable=`${pointsInput(q)}<div class="two"><label>复核结论<select name="status">${opts(['正确','需订正','待核'],q.status)}</select></label>${field('错因分类','cause',q.cause)}</div>
 ${field('涉及知识点','skill',q.skill)}
 <details><summary>修改识别文字、解析与变式题</summary><div class="fields">${[['question','题干'],['answer','识别到的作答'],['diagnosis','整体评价'],['steps','逐步批改'],['suggestion','书写建议'],['solution','分步解答'],['alternative','另一种解法'],['example','反例与适用条件'],['variant','举一反三']].map(([k,l])=>k==='steps'?'':area(l,k,q[k])).join('')}</div></details>
 ${area('个人批注与推荐资料','note','','placeholder="可先选中上方作答文字，再点击引用步骤，补充提示、教材章节或案例…"')}
 ${hidden('pin','')}<div class="actions">${btn('引用选中步骤','quote:'+i,'text-select','link')}${a.files.map((key,j)=>btn('标记原卷 '+(j+1),'pin:'+i+':'+key,'map-pin','link')).join('')}<small id="placed${i}"></small></div>`;
 let kps=(Array.isArray(q.knowledge_points)&&q.knowledge_points.length?q.knowledge_points:(q.skill?[q.skill]:[])).slice(0,5);
 let qtext=String(q.question||'');
 let hasMath=/\$|\\\(|\\\[|\\frac|\\lim|\\sin|\\int|\\sum|\\sqrt|\\boxed/.test(qtext);
 let qhtml=rich(qtext)+(q.question_latex&&!hasMath?`<div class="rich mathblock">$$${e(q.question_latex)}$$</div>`:'');
 if(byId(q.bankId)?.scan)qhtml=sourceQuestion(byId(q.bankId),'',true)+scanActions(byId(q.bankId),true);
 let steps=Array.isArray(q.steps)?q.steps:[];
 let meta=s=>{s=String(s||'').toLowerCase();return s==='correct'||s==='正确'?['正确','green','circle-check-big']:s==='wrong'||s==='需订正'?['需订正','gold','circle-x']:['待核对','gold','circle-alert']};
 let stepsHtml=steps.map(st=>{let [lbl,cl,ico]=meta(st.status);return `<div class="step-card ${cl}"><div class="step-head"><span class="step-ico">${ic(ico)}</span><b>${e(st.title||'步骤')}</b>${badge(lbl,cl)}</div>${st.formula_latex?`<div class="rich mathblock step-formula">$$${e(st.formula_latex)}$$</div>`:''}${st.feedback?`<div class="step-feedback">${rich(st.feedback)}</div>`:''}</div>`}).join('');
 let structured=steps.length>0||q.final_answer_latex||q.suggestion;
 let finalHtml=(q.final_answer_latex||q.final)?`<div class="final-answer"><span class="final-label">作答结论</span>${q.final_answer_latex?`<div class="rich mathblock">$$${e(q.final_answer_latex)}$$</div>`:`<div class="rich">${e(q.final)}</div>`}</div>`:'';
 let grading=structured?`
 ${steps.length?`<div class="step-section"><h4 class="subhead">${ic('list-checks')}逐步批改</h4><div class="step-list">${stepsHtml}</div></div>`:''}
 ${finalHtml}
 ${q.diagnosis?`<div class="overall-feedback"><h4 class="subhead">${ic('message-circle')}整体评价</h4>${rich(q.diagnosis)}</div>`:''}
 ${q.suggestion?`<div class="suggestion"><h4 class="subhead">${ic('pencil-line')}书写建议</h4>${rich(q.suggestion)}</div>`:''}
 ${q.solution?`<details class="solution-fold"><summary>查看参考解法</summary><div class="solution-body">${rich(q.solution)}${q.alternative||q.example?info('其他解法',q.alternative)+info('反例或条件',q.example):''}</div></details>`:''}
 ${q.variant?`<div class="variant">${info('举一反三',q.variant)}</div>`:''}
 `:`${info(q.status==='正确'?'解题反馈':q.status==='待核'?'核对提示':'错误分析 · '+e(q.cause),q.diagnosis)}${info('参考解法',q.solution)}
 ${q.alternative||q.example?`<details><summary>一题多解与反例</summary>${info('其他解法',q.alternative)+info('反例或条件',q.example)}</details>`:''}
 ${info('举一反三',q.variant)}`;
 return `<div id="q${i}" class="question panel stack"><div class="spread"><h3>第 ${e(q.num)} 题　${kps.map(k=>badge(k)).join(' ')}</h3>${badge(resolved(a,q)?'已巩固':q.status==='正确'?'作答正确':q.status==='需订正'?'需订正':'待核对',q.status==='正确'?'green':'gold')}</div>
 ${qhtml}${q.maximum?badge('得分 '+q.points+' / '+q.maximum):''}
 <div class="well answer-box"><h4>学生作答</h4><div class="rich preline">${e(q.answer)}</div></div>
 ${teacher?auditBlock(q):q.bankId?badge(q.audit?.tag==='原题匹配 · 离线核对'||t.sourceId&&a.exact?'原题匹配 · 离线核对':byId(q.bankId)?.scan&&byId(q.bankId).auto?'本站核算结果，供复核':'题库练习','gray'):''}
 ${grading}${notes}${teacher?editable:''}
 <div class="actions">${buttons}${q.status!=='正确'&&library.some(r=>r.skill===q.skill)?btn(teacher?'针对选题':'同类练习','study:'+encodeURIComponent(q.skill),'library','btn'):''}${ok&&!mine&&!a.personal?btn(teacher?'回复学生':'向老师提问','message:'+entry,'messages-square','btn'):''}</div>
 ${msgs.length?`<div>${msgs.map(m=>`<div class="thread"><small>${e(studentName(m.who))} · ${dateCN(m.created)}</small>${rich(m.text)}</div>`).join('')}</div>`:''}</div>`
 }).join('');
 let sum=panel('小知的学习小结','sparkles',teacher?area('复核后向学生展示','summary',a.summary):rich(a.summary)+info('我的补充',a.reflection)+btn('补充或纠正小结','reflect:'+a.id,'pencil','link'),a.mastered?badge('已掌握','green'):'','tint');
 let left=teacher?`<form class="stack" data-form="review">${hidden('id',a.id)}${help(mine?'未关联学生，批改结果仅保存在你的账号中。':'初批仅供参考。复核后，你的批注与讲解才会发给学生。')}${list}${sum}
 <div class="panel fields"><label class="check"><input type="checkbox" name="mastered" ${a.mastered?'checked':''}>经复核，学生已能独立解决相关问题</label>
 <div class="actions">${!ok&&!mine?'<button class="btn" type="submit" value="save">保存待复核</button>':''}${t.teachingMode==='exam'&&!t.examClosed?'<small>测验结束后可发布反馈</small>':sub(mine?'保存复核':ok?'更新反馈':'确认并发布反馈','check')}</div></div></form>`:`<div class="stack">${a.personal&&!a.exact?help('仅自己可见。这是 AI 初批，存疑的步骤可请老师复核。'):''}${sum}${list}</div>`;
 return hdr+scoreHeader(a)+`<div class="grid">${left}${right}</div>`
}
handlers.quote=i=>{let field=$('[name=note]',$('#q'+i)),txt=window.getSelection().toString().trim();if(!txt)txt=$('.well .rich',$('#q'+i)).textContent;field.value+='「'+txt.slice(0,170)+'」\n';field.focus()};
handlers.review=async(d,f,b)=>{
 let items=all('.question',f).map(x=>Object.fromEntries(all('[name]',x).map(v=>[v.name,v.value])));
 await call('review',{id:d.id,items,summary:d.summary,publish:b.value!=='save',mastered:!!d.mastered});await load();render(false);toast(b.value==='save'?'已暂存':'反馈已发布')
};
handlers.message=(id,i,content='')=>show(teacher?'回复学生':'向老师提问',`<form data-form="sendMessage">${hidden('id',id)+hidden('index',i)}${help('仅发送下方确认的文字，并关联当前第 '+e(take(id).items[i].num)+' 题。')+area('内容','text',content,'required rows="5" maxlength="2500"')+sub('确认发送','send')}</form>`);
handlers.sendMessage=async d=>{await call('message',d);await load();go('review:'+d.id+':'+d.index);toast('已发送')};
handlers.reflect=id=>show('补充我的学习小结',`<form data-form="reflection">${hidden('id',id)+area('只有你和专属 AI 能使用这条补充','text',take(id).reflection,'maxlength="1500"')+sub('保存')}</form>`);
handlers.reflection=async d=>{await call('reflection',d);await load();closeModal();render(false);toast('已保存')};
let prefill='';
handlers.ask=(id,i)=>{bookScope='';chatCtx={attempt:id,index:+i};const r=byId(take(id).items[i].bankId);prefill=r?.scan&&!r.stem?'请帮我检查思路。题目是：':'能结合我这道题的步骤给点提示吗？';go('ai')};
handlers.prompt=i=>{bookScope='';chatCtx=null;prefill=teacher?['请帮我设计三个由浅入深的课堂追问，主题是','请梳理学生容易出错的步骤和针对性提示，知识点是','请出一道原创练习，附参考解法和评分标准，知识点是'][i]:promptText[i];go('ai');$('#askText')?.focus()};
handlers.unset=()=>{chatCtx=null;render(false)};
handlers.share=id=>{
 if(isSolo()){go('mentor');return}let m=S.chats.find(a=>a.id===id),list=S.attempts.filter(a=>a.published&&!a.personal);
 if(m.attempt&&!take(m.attempt)?.personal){handlers.message(m.attempt,m.index,m.question);return}
 if(!list.length){toast('请在老师发布反馈后关联题目');return}
 show('选择要发给老师的内容',`<form data-form="forward"><label>关联题目<select name="question">${list.flatMap(a=>a.items.map((q,i)=>`<option value="${a.id}:${i}">${e(task(a.task).title)} · 第 ${e(q.num)} 题</option>`)).join('')}</select></label>${area('只发送下方文字','text',m.question,'required rows="5"')+sub('确认发送','send')}</form>`)
};
handlers.forward=async d=>{let [id,index]=d.question.split(':');await handlers.sendMessage({id,index,text:d.text})};
function chatPage(){
 let ctx=chatCtx&&take(chatCtx.attempt),value=prefill;prefill='';
 let messages=S.chats.map(m=>`<div class="bubble mine">${rich(m.question)}</div><div class="bubble">${rich(m.answer)}${references(m)}${teacher?'':btn(isSolo()?'找老师':'发给老师','share:'+m.id,'message-circle','link')}</div>`).join('');
 let left=`<section class="panel chat-shell">
 <div class="chat-top"><div class="row"><span class="orb"></span><div><h2>${teacher?'小知问答':'小知 · AI 学伴'}</h2><small class="muted">${S.demo?'共享体验 · 勿输入个人隐私':teacher?'备课、解题与课堂追问助手':'结合先修图谱与讲义为你讲解'}</small></div></div>${badge(S.demo?'体验':'专属','green')}</div>
 <div class="chatlog" aria-live="polite"><div class="bubble">你好，${e(me.name)}！${teacher?'今天想讲哪道题？我可以帮你设计课堂追问、核对解法和准备练习。':'可以问我推导过程，也可以从右侧先修脉络里点一个薄弱知识点开始。'}</div>${messages}</div>
 ${ctx?`<div class="spread help chat-ctx"><span>正在讨论：${e(task(ctx.task).title)} · 第 ${e(ctx.items[chatCtx.index].num)} 题</span>${btn('移除','unset','','link')}</div>${chatScan(ctx.items[chatCtx.index])}`:''}
 <div class="chat-dock">
 <div class="chat-chips">${(teacher?['设计课堂追问','梳理易错点','出一道原创题']:['找薄弱点','复盘最近的错误','给我一道变式题']).map((v,i)=>btn(v,'prompt:'+i)).join('')}</div>
 <form data-form="askAI" data-wait="正在思考…"><textarea name="text" rows="2" id="askText" required maxlength="2500" placeholder="把你的困惑告诉小知…（Enter 发送）">${e(value)}</textarea><div class="chat-actions"><div class="actions">${btn('拍照','chatScan:camera','camera','btn sm')}${btn('传图','chatScan:album','image-plus','btn sm')}</div>${sub('发送','send')}</div></form>
 </div>
 </section>`;
 let side=`<aside class="panel ai-side">
 <div class="ai-side-sec"><div class="ai-side-title">${ic('network')}先修图谱与记忆</div><div id="tutorMemPanel"><small class="muted">正在分析先修关系与错因…</small></div></div>
 <div class="ai-side-sec"><div class="ai-side-title">${ic('book-open')}资料范围 ${btn('管理','go:books','','link')}</div><select id="bookScope" aria-label="检索范围">${bookOptions(bookScope)}</select></div>
 ${teacher?`<div class="ai-side-sec"><div class="ai-side-title">${ic('lightbulb')}备课提示</div><small class="muted">说明课程、学生基础与目标，建议更精准。对话不会发给学生。</small></div>`:`<div class="ai-side-sec"><div class="ai-side-title">${ic('sliders-horizontal')}辅导偏好</div><form data-form="setMode" class="ai-mode-row"><select aria-label="辅导方式" name="mode">${opts(modes,me.mode)}</select>${sub('保存')}</form></div>
 <div class="ai-side-sec"><div class="ai-side-title">${ic('notebook-tabs')}近期记录</div>${S.attempts.filter(a=>a.published).slice(0,3).map(a=>`<div class="ai-rec">${btn(e(task(a.task).title),'go:review:'+a.id,'','link')}</div>`).join('')||'<small class="muted">暂无学习记录</small>'}</div>`}
 </aside>`;
 setTimeout(()=>refreshTutorMemory(ctx?ctx.items[chatCtx.index].question||'':''),0);
 return `<div class="ai-bar"><h1>${teacher?'小知问答':'AI 学伴'}</h1><div class="actions">${btn('检索资料','go:books','library','btn sm')}${btn('导入讲义','addBook','file-plus-2','btn sm primary')}</div></div><div class="ai-layout">${left}${side}</div>`
}
function renderTutorMemory(mem){
 const host=$('#tutorMemPanel');
 if(!host||!mem)return;
 const parts=[];
 if(mem.l3_paths&&mem.l3_paths.length){
  parts.push(`<div class="kg-sec"><div class="kg-label">先修脉络</div><div class="kg-list">`+
   mem.l3_paths.map(p=>{
    const tail=p.nodes[p.nodes.length-1]||{},val=tail.value;
    const pct=val!=null?Math.round(val):null;
    const st=tail.status==='weak'?'weak':tail.status==='mastered'?'ok':tail.status==='learning'?'mid':'';
    const chain=p.nodes.length>1?`<div class="kg-route">${p.nodes.map((n,i)=>{
     const ns=n.status==='weak'?'weak':n.status==='mastered'?'ok':n.status==='learning'?'mid':'';
     return `${i?'<span class="kg-line" aria-hidden="true"></span>':''}<button type="button" class="kg-step ${ns}" data-do="askPrereq:${encodeURIComponent(n.name)}"><i class="kg-dot"></i><span>${e(n.name)}</span></button>`
    }).join('')}</div>`:'';
    return `<div class="kg-row">
     <div class="kg-head"><button type="button" class="kg-title ${st}" data-do="askPrereq:${encodeURIComponent(p.target)}">${e(p.target)}</button>${pct!=null?`<span class="kg-pct ${st}">${pct}%</span>`:''}</div>
     ${pct!=null?`<div class="kg-track"><i class="${st}" style="width:${Math.max(6,pct)}%"></i></div>`:''}
     ${chain}
    </div>`
   }).join('')+`</div></div>`)
 }
 if(mem.l3_weak_prereqs&&mem.l3_weak_prereqs.length){
  parts.push(`<div class="kg-callout">建议先补：${mem.l3_weak_prereqs.map(x=>`<button type="button" class="link" data-do="askPrereq:${encodeURIComponent(x)}">${e(x)}</button>`).join('、')}</div>`)
 }
 if(mem.l2_errors&&mem.l2_errors.length){
  parts.push(`<div class="kg-sec"><div class="kg-label">${teacher?'班级高频错因':'错因记录'}</div><div class="kg-errs">`+
   mem.l2_errors.slice(0,4).map(x=>`<div class="kg-err-row"><span>${e(x.cause)}</span><b>${x.count} 次</b></div>`).join('')+`</div></div>`)
 }
 host.innerHTML=parts.join('')||'<small class="muted">提问或提交练习后，这里会自动生成先修脉络与错因记录。</small>';
}
async function refreshTutorMemory(query=''){
 const host=$('#tutorMemPanel');if(!host)return;
 try{renderTutorMemory(await call('tutorMemory',{query}))}catch{host.innerHTML='<small class="muted">暂未加载先修图谱。</small>'}
}
handlers.askPrereq=name=>{
 const topic=decodeURIComponent(name);
 const box=$('#askText');
 if(!box)return;
 box.value=`请先帮我快速复习先修知识点「${topic}」，说清适用条件并举一个简短例子。`;
 box.focus();
};
handlers.askAI=async(d,f)=>{
 let old=token;let log=$('.chatlog');
 const reqBody=JSON.stringify({text:d.text,book:bookScope,...chatCtx});
 log.insertAdjacentHTML('beforeend','<div class="bubble mine">'+rich(d.text)+'</div><div class="bubble">小知正在思考…</div>');
 const aiBubble=log.lastChild;
 log.scrollTop=log.scrollHeight;
 const scroll=()=>{log.scrollTop=log.scrollHeight};
 try{
  const res=await fetch('/api/chatStream',{method:'POST',headers:{'Content-Type':'application/json','X-Session':token},body:reqBody});
  if(!res.ok){
   let msg='发送失败，请重试';
   try{msg=(await res.json()).error||msg}catch{}
   throw Error(msg)
  }
  const reader=res.body.getReader(),dec=new TextDecoder();
  let buf='',acc='',doneMsg=null;
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   if(old!==token)return;
   buf+=dec.decode(value,{stream:true});
   let idx;
   while((idx=buf.indexOf('\n\n'))!==-1){
    const chunk=buf.slice(0,idx).trim();buf=buf.slice(idx+2);
    if(!chunk.startsWith('data:'))continue;
    let ev;
    try{ev=JSON.parse(chunk.slice(5).trim())}catch{continue}
    if(ev.type==='delta'){
     acc+=ev.text;
     aiBubble.textContent=acc;
     scroll()
    }else if(ev.type==='done'){
     doneMsg=ev.msg;
     if(ev.memory)renderTutorMemory(ev.memory)
    }else if(ev.type==='error'){
     throw Error(ev.error||'回复中断')
    }
   }
  }
  if(old!==token)return;
  if(doneMsg){
   S.chats.push(doneMsg);
   aiBubble.innerHTML=rich(doneMsg.answer)+references(doneMsg)+(teacher?'':btn(isSolo()?'找老师':'把这个问题发给老师','share:'+doneMsg.id,'message-circle','link'));
   paint(aiBubble);scroll()
  }else{
   await load();render(false)
  }
 }catch(ex){
  aiBubble.remove();if(log.lastChild)log.lastChild.remove();
  throw ex
 }
};
handlers.setMode=async d=>{await call('mode',d);me.mode=d.mode;toast('已保存辅导偏好')};

function paper(src,pin){
 return `<div class="paper"><img alt="答卷原图" src="${src}"><i id="spot" ${pin?`style="left:${pin.x}%;top:${pin.y}%"`:'hidden'}></i></div>`
}
handlers.pin=async(i,file)=>{
 let src=await urlFor(file);
 if(src.pdf){toast('PDF 可用引用步骤做批注。图片原件支持点选标记。');return}
 let f=$('#q'+i),box=$('[name=pin]',f),old=box.value?JSON.parse(box.value):null;
 show('在答卷上标记错步',help('点击原图上的位置，写下提示并随复核结果一起发布。')+paper(src.href,old?.file===file?old:null)+btn('移除标记','noPin:'+i,'x','link'),true);
 $('.paper').onclick=ev=>{
  let r=$('.paper img').getBoundingClientRect();
  let pin={file,x:100*(ev.clientX-r.x)/r.width,y:100*(ev.clientY-r.y)/r.height};
  box.value=JSON.stringify(pin);$('#placed'+i).textContent='已选中原卷位置';closeModal();$('[name=note]',f).required=true;$('[name=note]',f).focus();toast('位置已记录，请填写个人批注')
 }
};
handlers.noPin=i=>{let f=$('#q'+i);$('[name=pin]',f).value='';$('[name=note]',f).required=false;$('#placed'+i).textContent='';closeModal()};
handlers.locate=async(id,i,n)=>{let note=take(id).items[i].notes[n];let src=await urlFor(note.pin.file);show('原卷标记',rich(note.text)+paper(src.href,note.pin),true)};
document.addEventListener('visibilitychange',async()=>{
 if(!document.hidden&&!dialog.open&&S&&route!=='start'&&['home','tasks','messages','errors','mentor'].includes(route)&&!$('input.search:focus')){
  const was=route;try{await load();if(route===was&&!dialog.open)render(false)}catch{}
 }
});
window.addEventListener('DOMContentLoaded',boot);
