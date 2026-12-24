'use strict';
const dialogHistory=[];
let activePop=null;
function rememberDialog(title){
 if(!dialog.open){dialogHistory.length=0}
 else if(activePop && !modal.querySelector('[data-busy]') && activePop.title!==title && !modal.querySelector('input[type=password]')){
   dialogHistory.push({...activePop,children:[...modal.childNodes],top:dialog.scrollTop,wide:dialog.className});
   if(dialogHistory.length>8)dialogHistory.shift()
 }
 activePop={title,key:currentDraft,ids:[...runIds]}
}
handlers.dialogBack=()=>{
 if($('.student-preview:not([hidden])',modal))return handlers.editStem();
 const last=dialogHistory.pop();
 if(!last)return closeModal();
 if(typeof stopCapture==='function')stopCapture();
 currentDraft=last.key;runIds=last.ids;activePop=last;
 modal.replaceChildren(...last.children);dialog.className=last.wide;dialog.scrollTop=last.top;
 if($('#scans')&&drafts.has(currentDraft))updateScan(drafts.get(currentDraft));
 paint(modal)
};
dialog.addEventListener('cancel',ev=>{ev.preventDefault();handlers.dialogBack()});
history.scrollRestoration='manual';
function recordVisit(){
 const state={...history.state,zy:true,who:me?.id||'',scroll:scrollY,route,tab,filterSubject,period};
 if(route==='bank')Object.assign(state,{filters:{...filters},pageNo,fieldsOpen});
 if(route.startsWith('hub'))state.hubSearch=$('#searchCourses')?.value;
 if(route==='books')Object.assign(state,{lastCourse,lastBook,lastQuery:$('.booksearch [name=query]')?.value||''});
 if(route==='tour')Object.assign(state,{tourStep,tourRole});
 if(route==='sources')Object.assign(state,{group:sourceGroup,query:sourceQuery});
 history.replaceState(state,'')
}
function navigate(dest,data){
 closeModal();route=dest;tab=-1;filterSubject='';
 const restore=data?.route===dest&&data?.who===(me?.id||'');
 if(restore){
   tab=data.tab??-1;period=data.period||7;filterSubject=data.filterSubject||'';
   if(data.filters){filters={...data.filters};pageNo=data.pageNo;fieldsOpen=data.fieldsOpen}
   if(dest==='books'){lastCourse=data.lastCourse;lastBook=data.lastBook;lastQuery=data.lastQuery;found=null}
   if(dest==='tour'){tourStep=data.tourStep;tourRole=data.tourRole}
   if(dest==='sources'){sourceGroup=data.group;sourceQuery=data.query}
 }else if(dest==='tour'){tourStep=0;tourRole='student'}
 render();
 if(restore&&data.hubSearch&&$('#searchCourses')){let inp=$('#searchCourses');inp.value=data.hubSearch;inp.dispatchEvent(new Event('input',{bubbles:true}))}
 if(restore&&data.scroll)requestAnimationFrame(()=>scrollTo(0,data.scroll))
}
handlers.back=()=>{
 if(history.state?.zy&&history.state.prev&&history.state.who===(me?.id||'')){history.back();return}
 const [page,id]=route.split(':');
 const dest=page==='reader'?'sources':page==='project'?'hub:projects':['manage','review'].includes(page)?'tasks':page==='lesson'&&id?'lesson':page==='tour'||page==='home'||!S?'start':'home';
 closeModal();history.replaceState(null,'','#'+dest);navigate(dest)
};
handlers.startDemo=()=>show('选择体验身份',`<div class="fields">
 <p class="muted">免注册，进入后可在工作台切换师生身份。体验班级由大家共享，请只使用示例资料。</p>
 ${[['student','graduation-cap','学生体验','做一道高数题，回看批改与订正'],['teacher','presentation','教师体验','查看学生作答，按错因分组讲评']].map(([id,icon,t,p])=>btn(ic(icon)+'<div><b>'+t+'</b><small>'+p+'</small></div>'+ic('chevron-right'),'enter:'+id,'','demo-choice')).join('')}
 </div>`);
let tourRole='student',tourStep=0;
const courseWalk={
 student:[
 ['找到原题','在学生工作台点「练习中心」，再点「高数原题」。输入题号 288，选择「高数精选 750 题」的原题。','对照页码和题面后再练习。','library','高等数学','高数精选 750 题 · 第 288 题','洛必达法则 · PDF 第 48 页'],
 ['提交自己的答案','从题库点「单题练习」，填写最后的结果。手写解答可在首页点「上传作业」选择自主练习，拍照后先核对公式。','这道极限题要看清趋近值 1 和分母中的减号。','scan-line','作答示例','求极限 $\\lim_{x\\to1}\\frac{\\ln x}{x-1}$','先想想直接代入能否求出极限。'],
 ['读懂错误原因','在作答结果里对照参考解法。若结果待核，先读原解或请老师复核。课堂作业要等老师发布反馈。','有原图的题可以点「查看原页」。','message-circle','为什么不能直接代入？','分子和分母都趋于 0。','0/0 是未定式，不能直接写成 0。'],
 ['订正与回顾','从「错题本」打开这道题，点「订正与变式」写下修改后的思路。需要教师批注时，先在作答结果点「请老师复核」。','试试用另一个方法解释结论。','notebook-pen','订正思路','令 $h=x-1$，则 $\\lim_{h\\to0}\\frac{\\ln(1+h)}{h}=1$。','也可把原式看作对数函数在 1 处的导数。']
 ],
 teacher:[
 ['选题并发布','打开「教学题库」，点「高数原题」，按章节筛选后点「加入试卷」。选好后点「组卷发布」，确认发给全班还是单独一位学生。','纸质卷也可以直接用首页的「拍照批改」。','clipboard-list','随堂测验','高等数学 · 洛必达法则','同一道题，发给同一班的同学。'],
 ['复核学生作答','从「作业批改」打开相应作业和学生答卷。对照题面检查每一步，调整判定、分数和错因，写好批注再发布。','教材原解和本站核算会分别标注。','square-check','核查关键步骤','学生直接写 $\\frac00=0$。','先判断从哪一步开始需要提醒。'],
 ['按错误原因讲评','打开「错因分析」选择一组学生集中批注。相同答案背后的思路也可能不同，可到「讲评课」打开演示作业，点「看步骤」。','先检查分组，再向选中的同学发送反馈。','messages-square','讲评示例','同样回答 0，出错步骤可能不同。','一位同学直接代入，另一位同学错用了对数的求导规则。'],
 ['跟进订正结果','在「讲评课」为同学准备不同追问，检查两道对照题后点「预览并分发」。学生提交后，回到讲评进度核对理由并点评。','体验账号可切换到学生端查看收到的任务。','chart-column','跟进学习','检查方法是否真正掌握','重点看订正理由和变式题表现，别只看本次分数。']
 ]
};
handlers.tourRole=r=>{tourRole=r;tourStep=0;tourPage()};
handlers.tourStep=s=>{tourStep=Math.max(0,Math.min(3,Number(s)));tourPage()};
const lessonCheck={
 student:{prompt:'试一试，这个极限是多少？',choices:['0','1','不存在'],right:1,reason:'分子与分母都趋于 0，直接代入无法判断。原式是 ln x 在 1 处的导数，所以极限为 1。'},
 teacher:{prompt:'先给学生哪一条批注？',choices:['结果写 1','检查直接代入这一步','再算一遍'],right:1,reason:'建议先指出第一处错误。让学生解释为什么 0/0 无法直接得到 0，再引导他联系导数定义。'}
};
function tourCheck(){
 if(tourStep!==1)return '';
 const demo=lessonCheck[tourRole];
 return `<div class="mini-practice"><strong>${demo.prompt}</strong><div>${demo.choices.map((v,i)=>btn(v,'tourCheck:'+i,'','btn sm')).join('')}</div><div id="tryFeedback" role="status"></div></div>`
}
handlers.tourCheck=value=>{
 const demo=lessonCheck[tourRole];
 all('.mini-practice button').forEach((v,i)=>{v.classList.toggle('selected',i===+value);v.setAttribute('aria-pressed',i===+value?'true':'false')});
 $('#tryFeedback').textContent=(+value===demo.right?'答对了。':'再想一想。')+demo.reason
};
handlers.tryTour=async role=>{
 if(S&&!S.demo)return go('home');
 await handlers.enter(role);
 filters={scans:true,subject:calcTitle,query:'288'};pageNo=0;go('bank')
};
function tourPage(){
 document.body.classList.add('at-front');document.title='知因 · 体验教程';nav.innerHTML='';$('#footer').innerHTML='';
 const steps=courseWalk[tourRole], [title,desc,tip,icon,headline,text,example]=steps[tourStep];
 let last=tourStep===steps.length-1,own=S&&!S.demo;
 main.innerHTML=`<div class="learn-walk">
 <div class="walk-top">${btn(logoImg,'go:start','','brand')+btn('返回进入页','back','arrow-left','link')}</div>
 <div class="walk-heading"><div><h1>体验教程</h1><p>以高数极限题为例，了解师生各自的操作。</p></div><div class="filter">${['student','teacher'].map((v,k)=>btn(['学生篇','教师篇'][k],'tourRole:'+v,'',v===tourRole?'active':'')).join('')}</div></div>
 <div class="walk-steps">${steps.map(([s],i)=>btn('<b>0'+(i+1)+'</b>'+s,'tourStep:'+i,'',tourStep===i?'now':'')).join('')}</div>
 <div class="walk-body"><div><small>第 ${tourStep+1} 步 / 共 4 步</small><h2>${title}</h2><p>${desc}</p><div class="walk-tip">${ic('lightbulb')}${tip}</div></div>
 <article>${ic(icon)}<small>操作示例</small><h3>${headline}</h3>${rich(text)}<div>${example}</div>${tourCheck()}</article></div>
 <div class="walk-buttons">${tourStep?btn('上一步','tourStep:'+(tourStep-1),'chevron-left','btn'):'<span></span>'}
 ${last?btn(own?'进入工作台':tourRole==='student'?'试做第 288 题':'用第 288 题组卷',own?'go:home':'tryTour:'+tourRole,'arrow-up-right','btn primary'):btn('下一步','tourStep:'+(tourStep+1),'arrow-right','btn primary')}</div></div>`;
 paint();scrollTo(0,0)
}

