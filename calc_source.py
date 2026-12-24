"""Offline course pack. Only reviewed transcriptions can trigger an automatic key."""
import json, re, unicodedata
from pathlib import Path
from difflib import SequenceMatcher
from services import Problem

BASE=Path(__file__).resolve().parent
PACK=BASE/'calculus'
PAGES=BASE/'pages' if (BASE/'pages').exists() else BASE.parent.parent/'work'/'zy32library'
def index(name):
    f=PACK/name
    return json.loads(f.read_text('utf8')) if f.is_file() else []

ROWS={q['id']:q for q in index('index.json')}
BOOKS={b['id']:b for b in index('shelf.json')}
def pagepath(key):
    if key in ROWS:return PACK/(key+'.webp')
    name,_,num=key.partition('-')
    if name in BOOKS and num.isascii() and num.isdigit() and len(num)<=5 and 1<=int(num)<=BOOKS[name]['count']:
        return PAGES/f'{name}-{int(num)}.jpg'

def norm(text):
    text=text.replace('²','^2').replace('³','^3').replace('⁴','^4')
    text=unicodedata.normalize('NFKC',text).strip()
    text=re.sub(r'^(?:求下列极限|求极限|求定积分|计算|求)\s*[:：]?','',text)
    text=re.sub(r'\\(?:displaystyle|left|right|limits|quad|,|;|!)','',text)
    text=text.replace('\\(','').replace('\\)','').replace('\\[','').replace('\\]','')
    text=text.replace('−','-').replace('→','\\to').replace('∞','\\infty').replace('\\rightarrow','\\to')
    text=text.replace('\\dfrac','\\frac').replace('\\tfrac','\\frac').replace('\\lvert','|').replace('\\rvert','|')
    text=re.sub(r'\s+|\$','',text).rstrip('。.')
    text=re.sub(r'([_^])\{(\d)\}',r'\1\2',text)
    text=re.sub(r'\\(sin|cos|tan|ln|lim|arctan|int|sqrt)',r'\1',text)
    return text

def parts(answer):
    split=re.split(r'(?:\n|^|\s+)(?:我的答案|我的作答|学生答案|学生作答|作答|答案|答|解)\s*[:：]',answer.strip(),maxsplit=1)
    return split[0],(split[1].strip() if len(split)>1 else '')
EXACT={}
for row in ROWS.values():
    if row.get('stem') and row.get('auto'):
        EXACT.setdefault(norm(row['stem']),[]).append(row)
if 'sh288' in ROWS:
    for fmt in [r'lim_{x\to1}ln(x)/(x-1)',r'lim_{x\to1}ln x/(x-1)',r'lim x→1 ln x/(x-1)',r'lim x→1 ln(x)/(x-1)',r'\lim_{x\to1}\frac{\ln(x)}{x-1}']:
        EXACT[norm(fmt)]=[ROWS['sh288']]
for group in EXACT.values():
    if len({q['key'] for q in group})==1:
        for q in group:q['matchable']=True

def find(answer):
    stem,final=parts(answer)
    key=norm(stem)
    exact=EXACT.get(key,[])
    if exact and len({q['key'] for q in exact})==1:
        return dict(exact=exact[0]['id'],ids=[q['id'] for q in exact])
    number=re.search(r'^(?:宋浩(?:精选)?(?:750题)?\s*)?(?:第\s*)?(\d{1,3})\s*(?:[.、题]|基础题|中等题|综合题|$)',stem.strip())
    if number:
        qid='sh'+number[1].zfill(3)
        if qid in ROWS:
            tail=re.sub(r'^\s*(?:基础题|中等题|综合题)?\s*','',stem.strip()[number.end():])
            candidates=EXACT.get(norm(tail),[])
            # A page label alone, or a formula from another exercise, never authorizes scoring.
            if any(v['id']==qid for v in candidates) and len({v['key'] for v in candidates})==1:
                return dict(ids=[qid],exact=qid)
            return dict(ids=[qid],exact='')
    if len(key)<6:return dict(exact='',ids=[])
    scores=sorted(((SequenceMatcher(None,key[:165],k).ratio(),v[0]['id']) for k,v in EXACT.items()),reverse=True)
    return dict(exact='',ids=list(dict.fromkeys(q for s,q in scores if s>=.65))[:3])

def aid(answer,task,choice):
    match=find(answer)
    if choice=='skip':return None
    if choice:
        if choice not in ROWS:raise Problem('请重新选择题目。')
        q=ROWS[choice]
        if choice!=match['exact']:return dict(row=q,method='手动关联原题',direct='')
    elif match['exact']:q=ROWS[match['exact']]
    else:return None
    final=parts(answer)[1]
    pattern=r'[A-D]' if q['kind']=='单选' else r'[-+]?\d+(?:/\d+|\.\d+)?'
    if not re.fullmatch(pattern,final):final=''
    return dict(row=q,method='原题匹配',direct=final)

def note(row):
    if row['auto']:return '本站解题核算，非教材标准答案。'
    if row['originalSolution']:return '原资料附有详解，请对照原解逐步检查。'
    return '原文件未包含此题的参考答案，请老师核对解题过程。'
