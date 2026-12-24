"""Personal course lists, project notebooks, and private questions in the existing SQLite store."""
import csv,io,json,re,secrets,unicodedata
from datetime import date
import bank
from disciplines import AREA,FIELDS
from services import Problem

LEVELS=('本科','研究生','高中','初中','小学','其他')
COLUMNS=['知识点','题型','难度','题干','答案','解析']
def need(ok,msg):
    if not ok:raise Problem(msg)
def value(s,limit,optional=False):
    s=str(s if s is not None else '').strip()
    need(optional or s,'请填写完整内容。')
    need(len(s)<=limit,f'内容最多 {limit} 字。')
    return s
def option(s,values):
    need(s in values,'可选项为 '+'、'.join(values)+'。')
    return s
def name(s):
    t=value(s,32)
    need(not re.search(r'[\x00-\x1f]',t),'科目名请使用单行文本。')
    return t
def slug(x):
    return re.sub(r'\s+','',unicodedata.normalize('NFKC',x).casefold())
def uid():return secrets.token_hex(12)
def public(q):
    return {k:v for k,v in q.items() if k not in ('key','why')}
def private_state(read):
    return dict(subjects=read('subject'),projects=read('project'),personalBank=[public(q) for q in read('question')],areas=list(FIELDS))
def make_row(d,level,subject,area):
    skill=value(d.get('skill'),40)
    diff=option(d.get('diff') or '进阶',('基础','进阶','挑战'))
    kind=option(d.get('kind'),('数值','单选','判断','多解'))
    text=value(d.get('question'),1800)
    ans=bank.textkey(value(d.get('key'),100))
    if kind=='单选':
        need(all(label+'.' in text or label+'、' in text or label+'．' in text for label in 'ABCD'),'单选题的题干中请写全 A. 到 D. 四个选项。')
    if kind=='判断':ans={'对':'正确','错':'错误','TRUE':'正确','FALSE':'错误'}.get(ans,ans)
    row=dict(id='my_'+uid(),stage=level,area=area,subject=subject,kind=kind,question=text,key=ans,
             diff=diff,why=value(d.get('why'),1400),skill=skill,prior='',mine=True)
    need(bank.check_answer(row,ans),'请检查答案格式。')
    if kind=='多解':need(len(bank.numbers(ans))>1,'多解题至少需要两个不同的数值。')
    return row

def parse_csv(content):
    t=value(content,400000).lstrip('\ufeff')
    try:
        delim='\t' if '\t' in t.splitlines()[0] else ','
        data=csv.reader(io.StringIO(t),delimiter=delim,strict=True)
        need([s.strip() for s in next(data)]==COLUMNS,'表头应为「'+'、'.join(COLUMNS)+'」。可下载模板。')
        rows=[]
        for n,row in enumerate(data,2):
            if not any(v.strip() for v in row):continue
            need(len(row)==6,f'第 {n} 行不是 6 列。含英文逗号的单元格请用双引号括起。')
            rows.append(dict(zip(('skill','kind','diff','question','key','why'),[s.strip() for s in row])))
        return rows
    except (csv.Error,StopIteration,IndexError):
        raise Problem('无法读取表格，请使用 UTF-8 CSV 或粘贴表格。') from None

def change(act,d,read,save,remove):
    subjects=read('subject')
    mapping={s['name']:s for s in subjects}
    areas={**AREA,**{k:r['area'] for k,r in mapping.items()}}
    if act=='studioCourse':
        label=name(d.get('name'))
        need(slug(label) not in {slug(k) for k in mapping},'这个科目已在我的科目中。')
        if label not in AREA:
            need(slug(label) not in {slug(k) for k in AREA},'已有同名科目，请从内置科目添加。')
        area=AREA.get(label) or option(d.get('area'),FIELDS)
        stages=list(dict.fromkeys(r['stage'] for r in bank.BANK.values() if r['subject']==label))
        stage=stages[0] if stages else option(d.get('stage'),LEVELS)
        row=dict(id=uid(),name=label,stage=stage,area=area,custom=label not in AREA)
        save('subject',row)
        return row
    if act=='studioDrop':
        kind=option(d.get('kind'),('project','question','subject'))
        obj=next((r for r in read(kind) if r['id']==d.get('id')),None)
        need(obj,'未找到记录，请刷新。')
        if kind=='subject' and obj['custom']:
            need(not any(obj['name'] in r['subjects'] for r in read('project')),'请先在相关项目中取消关联此科目。')
            need(not any(r['subject']==obj['name'] for r in read('question')),'此科目还有自建习题，请先移除习题。')
        remove(kind,obj['id'])
        return {}
    if act in ('studioProject','studioToggle'):
        old=next((r for r in read('project') if r['id']==d.get('id')),None)
        if d.get('id') or act=='studioToggle':
            need(old,'项目已移除，请刷新。')
            need(d.get('rev')==old['rev'],'其他页面已修改项目，请刷新后重试。')
        if act=='studioToggle':
            step=next((x for x in old['steps'] if x['id']==d.get('step')),None)
            need(step,'请刷新项目。')
            step['done']=not step['done']
            old['rev']+=1
            save('project',old)
            return old
        links=d.get('subjects',[])
        need(isinstance(links,list) and len(links)<=12 and all(k in areas for k in links),'最多关联 12 门已有科目。')
        due=value(d.get('due'),10,True)
        if due:
            try:date.fromisoformat(due)
            except ValueError:raise Problem('请填写有效日期。') from None
        previous={s['text']:s for s in old['steps']} if old else {}
        steps=[value(t,100) for t in value(d.get('steps'),5200,True).splitlines() if t.strip()]
        need(len(steps)<=50 and len(set(steps))==len(steps),'请填写最多 50 个不重复的任务，每行一个。')
        row=dict(id=old['id'] if old else uid(),title=value(d.get('title'),48),due=due,rev=old['rev']+1 if old else 1,
                 subjects=list(dict.fromkeys(links)),notes=value(d.get('notes'),3000,True),
                 steps=[previous.get(t,dict(id=uid(),text=t,done=False)) for t in steps])
        save('project',row)
        return row
    if act=='studioQuestions':
        sub=name(d.get('subject'))
        need(sub in areas,'请先创建科目。')
        level=option(d.get('stage'),LEVELS)
        rows=parse_csv(d['csv']) if 'csv' in d else [d]
        need(0<len(rows)<=100,'每次可以导入 1 到 100 道题。')
        existing={slug(r['question']) for r in read('question') if r['subject']==sub}
        existing.update(slug(r['question']) for r in bank.BANK.values() if r['subject']==sub)
        pending=[]
        for n,r in enumerate(rows,1):
            try:
                obj=make_row(r,level,sub,areas[sub])
                sig=slug(obj['question'])
                need(sig not in existing,'本科目中已有相同题干。')
                existing.add(sig)
                pending.append(obj)
            except Problem as exc:raise Problem(f'第 {n} 题，{exc}') from None
        for obj in pending:save('question',obj)
        return dict(count=len(pending),subject=sub)
    raise Problem('请检查操作。')
