'use strict';
let shelf=[], bookScope='', lastQuery='',lastBook='',lastCourse='',found=null;
function clearBooks(){shelf=[];bookScope='';lastQuery='';lastBook='';lastCourse='';found=null}
function bookOptions(active,course=""){
 return '<option value="">全部资料</option>'+shelf.filter(b=>!course||course===b.subject).map(b=>`<option value="${b.id}" ${b.id===active?'selected':''}>${e(b.title)}</option>`).join('')
}
function bookButtons(r){
 let out=r.source==='作答记录'?btn('回看作答','go:review:'+r.id,'history','link'):'';
 if(r.chunk!=null)out+=btn('查看原文','readBook:'+r.id+':'+r.chunk,'book-open','link');
 if(library.some(q=>q.skill===r.skill))out+=btn(teacher?'选择习题':'练习这个知识点','study:'+encodeURIComponent(r.skill),'pencil','link');
 return '<div class="actions">'+out+'</div>'
}
function bookPage(){
 let title=heading('课程资料','检索讲义、知识卡和例题。'+(teacher?'可以把核对后的讲义发给班级。':'也会参考你已发布的作答。'),btn(teacher?'教学题库':'练习中心','go:bank','library','btn')+btn('导入讲义','addBook','file-plus-2','btn primary'));
 let courses=allSubjects();
 let search=`<form data-form="lookup" class="booksearch"><input type="search" aria-label="检索资料" name="query" placeholder="试试 SVD、位姿恢复或 (x+1)²" required maxlength="500" value="${e(lastQuery)}"><select aria-label="限定课程" name="course"><option value="">全部课程</option>${opts(courses,lastCourse)}</select><select aria-label="限定讲义" name="book">${bookOptions(lastBook,lastCourse)}</select>${sub('检索','search')}</form>`;
 let prompts=['SVD 与旋转矩阵','位姿恢复','低秩近似','(1+x)(1+x)'];
 let content=found===null?`<div class="actions" style="margin-top:18px">${prompts.map(q=>btn(q,'searchFor:'+q,'search','pill')).join('')}</div>`:
 `<div class="tray booktop"><h3>${found.length?'相关片段 · '+found.length:'没有匹配的片段'}</h3>${found.length&&!teacher?btn('带着问题问小知','bookAsk','sparkles','link'):''}</div>`+found.map(r=>`<article class="thread"><div class="actions">${badge(r.source)}${badge(r.reason,'gray')+(r.types||[]).map(t=>badge(t,'gray')).join('')}</div><h3>${e(r.title)}</h3>${rich(r.body)}${r.prior.length?'<div class="actions"><small>先修知识</small>'+r.prior.map(k=>btn(e(k),'searchFor:'+encodeURIComponent(k),'','link')).join('')+'</div>':''}${bookButtons(r)}</article>`).join('');
 let listing=shelf.filter(b=>!lastCourse||lastCourse===b.subject).map(b=>`<article class="thread"><div class="actions">${badge(b.subject)}<small>${b.shared?'课程共享':'个人'} · ${b.count} 个片段</small></div><h3>${e(b.title)}</h3><small>${e(b.sections.slice(0,3).join(' · '))}</small><div class="actions">${btn('阅读','readBook:'+b.id,'book-open','link')}${teacher?'':btn('问讲义','bookAsk:'+b.id,'sparkles','link')}${b.mine?btn('移除','removeBook:'+b.id,'','muted'):''}</div></article>`).join('');
 return title+`<div class="grid bookroom"><section class="panel">${search}${content}</section><aside>${panel('我的讲义','notebook-tabs',listing||help('导入一份课程 PDF、图片或文字，再按章节和知识点查找。未导入时可以先试试内置知识卡。'))}</aside></div>`
}
document.addEventListener('change',ev=>{
 const target=ev.target;
 if(!target.matches('.booksearch select[name=course]'))return;
 lastCourse=target.value;lastQuery=target.form.elements.query.value;lastBook='';found=null;
 render(false)
});
handlers.lookup=async d=>{
 let old=token;let result=await call('lookup',d);
 if(old!==token||route!=='books')return;
 lastCourse=d.course;lastBook=d.book;lastQuery=d.query;found=result.items;render(false)
};
handlers.searchFor=q=>handlers.lookup({query:decodeURIComponent(q),course:'',book:''});
handlers.bookAsk=id=>{bookScope=id||lastBook;chatCtx=null;prefill=id?'':lastQuery;go('ai')};
handlers.addBook=course=>{
 show('导入讲义',`<form data-form="saveBook">${field('资料名称','title','','required maxlength="85" placeholder="如 矩阵分析 · 第三讲"')}<div class="two">${chooseSubject(course?decodeURIComponent(course):lastCourse||undefined)}${field('第一页对应页码','start','1','type="number" min="1" max="99999" required')}</div>
 ${uploader('material').replace('识别题目和公式','识别讲义和公式').replace('最多 8 份','每次 1 份').replace('提交时将文字发送给 AI STORE','检索在本机完成，向小知提问时会发送相关文字给 AI STORE')}
 ${area('核对正文，可直接粘贴讲义','text','','id="answer" rows="7" required maxlength="90000" placeholder="# 章节标题&#10;定理和例题另起一行。换页时请单独一行写【第 2 页】。图表请补充图注。"')}
 <small>保留【第 2 页】等相对页码，用 # 标记章节。核对公式和图注后保存，原件仅上传者能预览。${S.demo?'体验账号由多人共用，请只用模拟资料。':''}</small>
 ${teacher?'<label class="check"><input type="checkbox" name="shared">将核对后的正文共享给当前班级和一对一学生</label>':''}${sub('保存并建立索引','library')}</form>`,true);
 drafts.get(currentDraft).book=true;attach()
};
handlers.saveBook=async d=>{
 let old=token,files=fileIDs();if(files.length>1)throw Error('每次只能导入一份讲义。');
 let v=await call('addBook',{...d,files});if(token!==old)return;
 drafts.delete(currentDraft);found=null;lastBook='';lastCourse='';lastQuery='';await load();go('books');toast('已保存 '+v.count+' 个资料片段')
};
handlers.readBook=async(id,n)=>{
 let b=await call('readBook',{id});
 show(b.title,`<div class="bookroom">${documents(b.files)}${b.chunks.map((c,i)=>`<div class="thread ${String(i)===n?'well':''}" id="chunk${i}"><b>${e(c.chapter||b.subject)} · 第 ${c.page} 页</b> ${(c.types||[]).map(t=>badge(t,'gray')).join('')}${rich(c.body)}</div>`).join('')}</div>`,true);
 if(n!=null)$('#chunk'+n,modal)?.scrollIntoView({block:'center'})
};
handlers.removeBook=id=>show('移除资料',`<div class="fields">${help('《'+e(shelf.find(b=>b.id===id).title)+'》将从资料库移除。已保存的对话引用和原始上传记录会保留。')}${btn('确认移除','deleteBook:'+id,'trash-2','btn primary')}</div>`);
handlers.deleteBook=async id=>{await call('removeBook',{id});clearBooks();await load();go('books')};
document.addEventListener('change',ev=>{if(ev.target.id==='bookScope')bookScope=ev.target.value});

