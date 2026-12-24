'use strict';
let sources=[],sourceGroup='',sourceQuery='',mathTimer,matchSeq=0;
const calcTitle='高等数学';
// Use concise catalogue names in the UI. The archive and original pages stay unchanged.
const calcName=s=>String(s??'').replace(/宋浩(?:精选\s*750\s*题|750题目)/g,'高数精选 750 题');
function displayScan(row){
 return row.book==='song'?{...row,source:calcName(row.source),question:calcName(row.question)}:row;
}
function mathImg(key,label,w='',h=''){
 const bounds=/^sh\d{3}$/.test(key)?scanBounds[Number(key.slice(2))-1]:null;
 const attrs=`data-math-img="${e(key)}" alt="${e(calcName(label))}"`;
 if(!bounds || (w && (+w!==bounds[0] || +h!==bounds[1])))return `<img ${attrs} ${w?'width="'+Number(w)+'" height="'+Number(h)+'"':''}>`;
 // Only exclude the small rectangle on the first line. Later lines may extend farther left.
 const [width,height,trim,right,bottom]=bounds;
 const x=(right*100/width).toFixed(4)+'%', y=(bottom*100/height).toFixed(4)+'%';
 return `<span class="scan-window"><img ${attrs} width="${width}" height="${height}"
  style="width:${100*width/(width-trim)}%;margin-left:-${100*trim/(width-trim)}%;clip-path:polygon(${x} 0,100% 0,100% 100%,0 100%,0 ${y},${x} ${y})"></span>`;
}
const figureCache=new Map();
const lazyMath=new IntersectionObserver(entries=>entries.forEach(({target, isIntersecting})=>{
 if(isIntersecting){lazyMath.unobserve(target);fillFigure(target)}
}),{rootMargin:'460px'});
function mountFigures(el){
 all('img[data-math-img]:not([data-armed])',el).forEach(img=>{img.dataset.armed='y';lazyMath.observe(img)})
}
async function fillFigure(img){
 const id=img.dataset.mathImg,old=token;
 try{
  let u=figureCache.get(id);
  if(!u){
   let resp=await fetch('/math/'+encodeURIComponent(id),{headers:{'X-Session':old}});
   if(!resp.ok)throw Error();
   const blob=await resp.blob();
   if(old!==token)return;
   if(figureCache.size>64){const first=figureCache.keys().next().value;URL.revokeObjectURL(figureCache.get(first));figureCache.delete(first)}
   u=URL.createObjectURL(blob);figureCache.set(id,u)
  }
  img.src=u
 }catch(err){img.alt='原图暂时无法读取，点此重试';img.onclick=()=>fillFigure(img)}
}
function resetFigures(){
 for(const url of figureCache.values())URL.revokeObjectURL(url);
 figureCache.clear();lazyMath.disconnect();clearTimeout(mathTimer);matchSeq++;
}
function sourceQuestion(q,i='',large=false){
 if(!q?.scan)return rich(i+(q?.question||''));
 return `<div class="original ${large?'large':''}">${i?'<small>'+e(i)+'</small>':''}
 <button type="button" data-do="zoomMath:${q.id}" title="放大题目">${mathImg(q.id,q.stem||q.question,q.width,q.height)}</button></div>`
}
const bookRow=(id,page,peek=false)=>btn('查看原页',(peek?'peekPage:':'go:reader:')+id+':'+page,'book-open','link');
function scanActions(q,solutions=false,peek=false){
 if(!q?.scan)return '';
 return '<div class="actions math-links">'+bookRow(q.book,q.page,peek)+(solutions&&q.originalSolution?btn('原资料详解','solution:'+q.id,'book-check','link'):'')+(q.auto?badge('可核对结果','green'):badge(q.originalSolution?'附原解':'步骤作答','gray'))+(q.matchable?badge('可匹配题干','gray'):'')+'</div>'
}
function assignmentBody(t){
 const rows=t.quizRows||t.bankIds?.map(byId)||[];
 if(!rows.length||rows.some(q=>!q)||!rows.some(q=>q.scan))return rich(t.body)+diagramList(t.figures);
 return rows.map((q,i)=>sourceQuestion(q,(i+1)+'. ')).join('')
}
handlers.peekPage=(id,page)=>{
 let b=sources.find(s=>s.id===id);
 show(b.title+' · 第 '+page+' 页','<div class="zoom-paper">'+mathImg(id+'-'+page,b.title)+'</div>',true)
};
handlers.zoomMath=id=>{
 let q=byId(id);show('查看原题',`<div class="fields"><div class="zoom-paper">${mathImg(id,q.question)}</div><div class="tray">${bookRow(q.book,q.page,true)}</div></div>`,true)
};
handlers.solution=id=>{let q=byId(id);show('原资料详解',`<p>${e(q.question)}</p><div class="zoom-paper">${mathImg(id+'_s','随题原解')}</div>`,true)};
handlers.mathOnly=()=>{filters={subject:calcTitle,scans:true};pageNo=0;render(false)};
function calcFilters(){
 if(filters.subject!==calcTitle)return '';
 const scans=library.filter(x=>x.scan&&(!filters.source||x.source===filters.source));
 return `<div class="math-select">${optionList('source','题集',uniqueList(catalog.map(r=>r.source)))+optionList('chapter','章节',uniqueList(scans.map(r=>r.chapter)))+optionList('judge','作答方式',['可核对结果','附原解','步骤作答','可匹配题干'])}</div>${filters.judge==='可匹配题干'?'<small>已录入题干文字。上传单题时请核对公式，题干完整匹配后才会关联本地答案。</small>':''}`
}
function matchesCalc(r){
 if(filters.source&&r.source!==filters.source||filters.chapter&&r.chapter!==filters.chapter)return false;
 if(filters.judge&&({可核对结果:!r.auto,附原解:!r.originalSolution,可匹配题干:!r.matchable,步骤作答:r.kind!=='解答'})[filters.judge])return false;
 if(filters.scans&&!r.scan)return false;
 const query=filters.query?.trim().toLowerCase();if(!query)return true;
 const num=query.match(/^第?\s*(\d{1,3})\s*题?$/);
 if(r.scan&&num)return +num[1]===r.no;
 return [r.question,r.skill,r.subject,r.alias,r.stem,r.terms,r.chapter,r.id].join(' ').toLowerCase().includes(query)
}
function sourcesPage(){
 const intro=heading('高数资料','按原书页码浏览，题号以资料原文为准。',btn('高数原题','openCalc','library','btn primary'));
 return intro+`<section class="panel source-list"><div class="tray"><div class="filter">${['','题集与试卷','教材','知识点与公式','思维导图'].map(v=>btn(v||'全部','sourceGroup:'+v,'',sourceGroup===v?'active':'')).join('')}</div>
 <input class="search" id="sourceQuery" placeholder="按资料名称搜索" aria-label="搜索高数资料" value="${e(sourceQuery)}"></div><div id="sourceList">${listBooks()}</div></section>`
}
function listBooks(){
 const selected=sources.filter(v=>(!sourceGroup||v.group===sourceGroup)&&v.title.includes(sourceQuery.trim()));
 return selected.map(b=>`<button data-do="go:reader:${b.id}:1" class="book-link">${ic(b.count===1?'image':'book-open')}<div><b>${e(b.title)}</b><small>${e(b.group)} · ${b.count} 页</small></div>${ic('chevron-right')}</button>`).join('')||empty('没有找到这份资料。')
}
handlers.openCalc=()=>{filters={subject:calcTitle,scans:true};pageNo=0;go('bank')};
handlers.sourceGroup=g=>{sourceGroup=g;render(false)};
document.addEventListener('input',ev=>{if(ev.target.id==='sourceQuery'){sourceQuery=ev.target.value;$('#sourceList').innerHTML=listBooks();paint($('#sourceList'))}});
function readerPage(id,raw){
 const b=sources.find(x=>x.id===id);
 if(!b)return empty('未找到这份资料。');
 const p=Math.min(b.count,Math.max(1,parseInt(raw,10)||1));
 const rows=catalog.filter(x=>x.book===id&&x.page===p);
 return `<div class="paper-title"><h1>${e(b.title)}</h1>${btn('全部资料','go:sources','library','link')}</div>
 <div class="read-tools">${b.toc.length?`<select id="sectionJump" aria-label="章节跳转"><option value="">跳转章节</option>${b.toc.map(([label,num])=>`<option value="${num}">${e(label)}</option>`).join('')}</select>`:''}
 ${b.count>1?`<form data-form="turnPage"><button type="button" data-do="turn:-1" aria-label="上一页" ${p===1?'disabled':''}>${ic('chevron-left')}</button><input type="number" min="1" max="${b.count}" name="page" value="${p}" required aria-label="页码"> / ${b.count}
 ${sub('跳转')}<button type="button" data-do="turn:1" aria-label="下一页" ${p===b.count?'disabled':''}>${ic('chevron-right')}</button></form>`:''}
 ${btn('缩放','scaleBook','zoom-in','link')}</div>
 ${rows.length?'<div class="page-questions">本页原题 '+rows.map(q=>btn('第 '+q.no+' 题','tryOne:'+q.id,'','pill')).join('')+'</div>':''}
 <div class="read-sheet">${mathImg(id+'-'+p,b.title+' 第 '+p+' 页')}</div>`
}
handlers.scaleBook=()=>$('.read-sheet').classList.toggle('larger');
handlers.turnPage=d=>{
 const id=route.split(':')[1], b=sources.find(x=>x.id===id);
 let p=Math.min(b.count,Math.max(1,parseInt(d.page,10)||1));
 route='reader:'+id+':'+p;history.replaceState(history.state,'','#'+route);render()
};
handlers.turn=v=>handlers.turnPage({page:Number(route.split(':')[2]||1)+Number(v)});
document.addEventListener('change',ev=>{if(ev.target.id==='sectionJump'&&ev.target.value)handlers.turnPage({page:ev.target.value})});
function prepareLookup(){
 const box=$('#answer'),sel=$('[name=subject]',modal),form=box?.form;
 if(!box||!sel||!['sendPaper','gradeScan'].includes(form?.dataset.form))return;
 box.closest('label').insertAdjacentHTML('afterend',`<div class="lookup-card" id="findCalc" hidden></div>`);
 box.addEventListener('input',refreshLookup);sel.addEventListener('change',refreshLookup);refreshLookup()
}
function refreshLookup(){
 clearTimeout(mathTimer);const seq=++matchSeq,area=$('#findCalc'),box=$('#answer');
 if(!area||!box)return;
 if(!box.value.trim()){area.hidden=true;area.innerHTML='';return}
 area.hidden=false;area.innerHTML='<small>正在匹配知识库…</small>';
 mathTimer=setTimeout(async()=>{
  try{
   let r=await call('matchQuestion',{text:box.value});if(seq!==matchSeq||!area.isConnected)return;
   let sel=$('[name=subject]',modal);
   if(r.subject&&sel){
    if(sel.tagName==='SELECT'){
     if([...sel.options].some(o=>o.value===r.subject))sel.value=r.subject
    }else sel.value=r.subject
   }
   let items=(r.matches||[]).map(displayScan);
   if(!items.length){
    area.innerHTML=`<small>未匹配到知识库原题${r.subject?'，自动识别科目：'+e(r.subject):''}；提交后由 AI 批改。</small>`;
    paint(area);return
   }
   let exact=items.find(x=>x.exact);
   area.innerHTML=`<b>${exact?'已匹配知识库题目':'可能相关的知识库题目'}</b>${r.subject?`<small>自动识别科目：${e(r.subject)}${exact?.skill?' · '+e(exact.skill):''}</small>`:''}
    ${items.map(m=>`<label class="candidate"><input type="radio" name="matchChoice" value="${m.kind}:${e(m.id)}" ${m.exact?'checked':''}><div>${e(m.kind==='calc'?(m.stem||calcName(m.question)):(m.question||m.stem))}${m.kind==='calc'&&m.scan?mathImg(m.id,m.question):''}<small>${e(m.subject||'')}${m.skill?' · '+e(m.skill):''}${m.exact?' · 已匹配原题':''}</small></div></label>`).join('')}
    <label class="check"><input type="radio" name="matchChoice" value="skip" ${exact?'':'checked'}>不关联，直接由 AI 批改</label>`;
   paint(area)
  }catch{area.innerHTML='<small>知识库匹配暂不可用，提交后由 AI 批改。</small>'}
 },320)
}


function chatScan(item){
 const r=byId(item.bankId);
 if(!r?.scan)return '';
 return '<details class="discussion-scan" '+(!r.stem?'open':'')+'><summary>对照原题</summary>'+sourceQuestion(r)+(r.stem?'':help('这道题只有扫描图。请在问题里补充题干和公式，或用拍照识别填入。'))+'</details>'
}
