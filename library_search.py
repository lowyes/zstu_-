"""Local course retrieval: chapter boundaries, sparse vectors, concept graph and polynomial keys."""
from collections import Counter
from functools import lru_cache
from math import log,sqrt
import re,unicodedata
from bank import BANK
from learning import PREREQ
from verify_math import normal,poly

SYN={
 '奇异值分解':'SVD|奇异值|singular value decomposition', '旋转矩阵':'SO(3)|旋转约束|旋转恢复',
 '低秩近似':'截断SVD|低秩逼近|低秩压缩|Frobenius|弗罗贝尼乌斯',
 '本质矩阵':'essential matrix|E矩阵','位姿恢复':'相机位姿|恢复位姿|分解E|pose recovery',
 '正交矩阵':'正交约束|正交变换','梯度':'方向导数|gradient','主成分分析':'PCA',
 '三角化':'双目测距|triangulation','相机模型':'针孔成像|内参|外参','条件数':'病态矩阵|数值稳定性',
 '离散卷积':'线性卷积|convolution','波动光学':'双缝|干涉条纹','最小二乘':'least squares|OLS',
 '拉格朗日乘子法':'约束极值|拉格朗日乘数','马尔可夫链':'平稳分布','特征值':'eigenvalue|矩阵的谱',
 '岭回归':'L2正则化|ridge regression','贝叶斯估计':'后验均值|贝叶斯更新','牛顿迭代':'牛顿法',
 '极大似然估计':'MLE|最大似然','泰勒展开':'泰勒公式|Taylor','二项分布':'伯努利试验'}
GRAPH={k:[v] for k,v in PREREQ.items()}
GRAPH.update({'位姿恢复':['本质矩阵','旋转矩阵','三角化'],'本质矩阵':['相机模型','奇异值分解'],
              '旋转矩阵':['正交矩阵','奇异值分解'],'奇异值分解':['特征值','正交矩阵'],
              '主成分分析':['特征值','奇异值分解'],'梯度下降':['梯度','凸优化']})
SKILLS=sorted({r['skill'] for r in BANK.values()}|set(SYN), key=lambda s:(-len(s),s))
NOTES=[
 ('矩阵分析','奇异值分解','矩阵分解','从 AᵀA 的正交特征向量得到右奇异向量 v。对每个正奇异值 σ，令 u=Av/σ。零奇异值对应的方向需在正交补空间选取。把这些列拼起来得到 A=UΣVᵀ。'),
 ('矩阵分析','低秩近似','矩阵分解','截断 SVD 只保留最大的 k 个奇异值。在 Frobenius 范数下，最优误差是全部尾部奇异值平方和的平方根。在谱范数下，误差是第 k+1 个奇异值。先看题目指定哪种范数。'),
 ('矩阵分析','正交矩阵','正交变换','QᵀQ=I 表示列向量构成标准正交基，故长度与内积不变。取行列式得到 det(Q)²=1，仍须排除反射。'),
 ('三维视觉','旋转矩阵','位姿估计','在 Frobenius 范数下将估计矩阵 M 投影到 SO(3)。设 M=UΣVᵀ，奇异值降序。因平方距离可展开成常数减去两倍的迹，等价于最大化 tr(RᵀM)。若 UVᵀ 的行列式为负，翻转最小奇异值所在方向。解可取 R=U diag(1,1,det(UVᵀ)) Vᵀ。'),
 ('三维视觉','本质矩阵','位姿估计','使用标定后的归一化坐标。两视图满足 x₂ᵀEx₁=0，其中 E=[t]×R。非零平移时 E 秩为 2，有两个相等的非零奇异值。噪声下可先将前两个奇异值替换为平均值，再令第三个为零。'),
 ('三维视觉','位姿恢复','位姿估计','将非零本质矩阵 E 分解为 UΣVᵀ，调整零奇异向量符号使 U、V 为正旋转。W 为绕 z 轴旋转 90° 的矩阵，两种旋转为 UWVᵀ 和 UWᵀVᵀ，平移方向为 ±U 的第三列。一般位置下对四组候选做三角化，检查两台相机中的正深度。单靠 E 不能恢复绝对尺度。'),
 ('三维视觉','三角化','双目成像','对校正后的平行双目，视差 d=u左−u右，深度 Z=fB/d。视差越小，测量误差对深度的影响越大。零视差不能直接代入。'),
 ('高等数学','梯度','多元微分','可微标量场沿单位向量的方向导数是梯度与该单位向量的内积。方向向量未归一化时，先除以自己的模长。'),
 ('高等数学','泰勒展开','局部近似','二阶泰勒多项式的二次项系数为 f″(0)/2。对 f(x)=(x+1)^2 而言，x²+2x+1 与原式恒等，余项为零。'),
 ('信号与系统','离散卷积','时域分析','线性时不变系统的输出 y[n]=Σ x[k]h[n−k]。固定 n，反转平移后相乘再相加。两个非空有限序列的完整卷积数组长度为两数组长度之和减一。'),
 ('机器学习','主成分分析','降维','将样本按行排列并按列中心化，写成 X=UΣVᵀ。样本协方差为 XᵀX/(n−1)，主方向是 V 的列，解释方差比例由奇异值的平方计算。'),
 ('数值分析','条件数','误差分析','可逆矩阵的 2 范数条件数等于最大奇异值与最小奇异值之比。最小奇异值接近零时，逆问题可能放大数据扰动。')]
def clean(s):
    return unicodedata.normalize('NFKC',s).lower().replace(' ','')
def concepts(s):
    t=clean(s)
    return [k for k in SKILLS if k in t or any(clean(a) in t for a in SYN.get(k,'').split('|') if a)]
def vector(direct):
    c=Counter({k:1. for k in direct})
    for k in direct:
        for v in GRAPH.get(k,[]):
            c[v]=max(c[v],.38)
            for u in GRAPH.get(v,[]):c[u]=max(c[u],.14)
    return c
def tokens(s):
    parts=re.findall(r'[\u4e00-\u9fff]+|[a-zA-Z]{2,}|\\[a-z]+|[∑∫∇Σ]',unicodedata.normalize('NFKC',s).lower())
    return Counter(t for w in parts for t in ([w] if not ('\u4e00'<=w[0]<='\u9fff') else [w[i:i+2] for i in range(len(w)-1)]) if t not in {'什么','这个','如何','怎么','为什么','为什','可以','解释','计算','给出','一下','一下','请问','求解'})
@lru_cache(maxsize=3072)
def formulas(s):
    keys=set()
    # Avoid matching a fragment of an unsupported function or rational expression.
    s=re.sub(r'(?i)(?:[a-wyz]|\\(?:sqrt|frac|sin|cos|log|exp))\s*\([^()]*\)',' ',s)
    for raw in re.findall(r'[0-9xX²³^{}()（）*/+×÷−.\- \t]{3,100}',s.replace(r'\left','').replace(r'\right','').replace(r'\cdot','*'))[:24]:
        v=normal(raw.strip().strip('.'))
        if 'x' not in v:continue
        try:
            obj=poly(v)
            keys.add(tuple(str(x) for x in obj.all_coeffs()))
        except Exception:continue
    return keys

def types(body):
    patterns=[('表格',r'<table|\|.*\|'),('图示',r'插图|<img|图\s*\d|如图'),('公式',r'\$|\\(?:frac|sum|int|begin)|[=²³∫Σ]'),('定理',r'定理|推论|引理'),('证明',r'证明|推导'),('例题',r'例题|例\s*\d'),('代码',r'```|def \w+\(|#include|import \w+')]
    return [name for name,pat in patterns if re.search(pat,body)] or ['正文']

def split(text,first_page):
    page=first_page;chapter='';chunks=[];lines=[];size=0
    def flush():
        nonlocal lines,size
        if lines:
            body='\n'.join(lines)
            chunks.append(dict(types=types(body),chapter=chapter,page=page,body=body,topics=concepts(chapter+' '+body)[:6]))
            lines=[];size=0
    for line in text.strip().splitlines():
        line=line.strip()
        m=re.fullmatch(r'【第\s*(\d{1,5})\s*页】',line)
        if m:flush();page=first_page+int(m[1])-1;continue
        if not line:
            if size>220:flush()
            continue
        if len(line)<96 and re.match(r'^(?:#{1,5}\s*|第[一二三四五六七八九十百零\d]+[章节]|[0-9]+(?:\.[0-9]+)+\s)',line):
            flush();chapter=line.lstrip('# ');continue
        if size and re.match(r'^(?:定理|证明|例题|例\s*\d|习题|推论|定义|引理|图\s*\d|表\s*\d)',line):flush()
        for sentence in re.split(r'(?<=[。！？])',line) if len(line)>500 else [line]:
            for i in range(0,len(sentence),520):
                part=sentence[i:i+520]
                if size+len(part)>560:flush()
                lines.append(part);size+=len(part)
    flush()
    return chunks

def docs(books,tasks,takes,student,own=()):
    for b in books:
        for n,c in enumerate(b['chunks']):
            yield dict(id=b['id'],source='课程资料' if b['shared'] else '个人资料',title=' · '.join(filter(None,[b['title'],c['chapter'],'第 '+str(c['page'])+' 页'])),skill=next(iter(c['topics']),''),subject=b['subject'],body=c['body'],chunk=n,topics=c['topics'],types=c.get('types',[]))
    for sub,k,ch,body in NOTES:
        yield dict(id=k,source='知因知识卡',title=sub+' · '+ch+' · '+k,skill=k,subject=sub,body=body,topics=[k])
    index={t['id']:t for t in tasks}
    for a in takes:
        if a['student']!=student or not a['published'] or a['task'] not in index:continue
        t=index[a['task']]
        for q in a['items']:
            if q['status']=='待核':continue
            body='\n'.join([q['question'],q['diagnosis'],q['solution']]+[n['text'] for n in q['notes']])
            yield dict(id=a['id'],source='作答记录',title=t['title']+' · 第 '+q['num']+' 题',skill=q['skill'],subject=t['subject'],body=body[:740],topics=[q['skill']])
    from itertools import chain
    for r in chain(own,BANK.values()):
        yield dict(id=r['id'],source='自建例题' if r.get('mine') else '内置例题',title=r['subject']+' · '+r['skill'],body=r['question']+'\n'+r['why'],skill=r['skill'],subject=r['subject'],topics=[r['skill']])

@lru_cache(maxsize=2200)
def features(t):
    return tokens(t),formulas(t)
def search(query,books,tasks,takes,student,states,course='',scope='',own=()):
    explicit=concepts(query)
    q=vector(explicit)
    words=tokens(query);formula=formulas(query)
    docs_local=[];freq=Counter();avg=0
    for d in docs(books,tasks,takes,student,own):
        if course and d['subject']!=course or scope and d['id']!=scope:continue
        w,f=features(d['title']+' '+' '.join(d.get('types',[]))+' '+d['body'])
        freq.update(w.keys())
        size=sum(w.values());avg+=size
        docs_local.append((d,w,f,size))
    count=len(docs_local)
    avg=max(1,avg/max(count,1))
    ranked=[]
    for d,w,f,size in docs_local:
        shared=w.keys() & words.keys()
        equal=bool(f & formula)
        hit=set(d['topics']) & set(explicit)
        related=set(d['topics']) & q.keys()
        if not (equal or related or set(d.get('types',[])) & set(shared) or len(shared)>=2 or any(freq[t]<max(6,count*.07) for t in shared)):continue
        bm=sum(log(1+(count-freq[t]+.5)/(freq[t]+.5))*w[t]*2.2/(w[t]+1.2*(.25+.75*size/avg)) for t in shared)
        v=vector(d['topics'])
        cos=sum(v[t]*q[t] for t in v)/sqrt(max(1,sum(i*i for i in v.values())*sum(i*i for i in q.values())))
        personal=any(x['skill'] in related and x['value']<60 and x['subject']==d['subject'] for x in states)
        why='多项式等价' if equal else '知识点匹配' if hit else '先修关联' if related else '关键词匹配'
        bonus={'知因知识卡':2,'作答记录':1.5,'内置例题':0}.get(d['source'],4)
        score=24*equal+7*bool(hit)+cos*6+10*bm/(bm+12)+bonus+1.4*personal
        if not (bm or hit or equal) and d['source']=='内置例题':continue
        d.update(reason=why+(' · 建议巩固' if personal else ''),prior=GRAPH.get(d['skill'],[]))
        ranked.append((score,d))
    out=[];seen=set()
    for _,d in sorted(ranked,key=lambda x:-x[0]):
        key=(d['source'],d['id'],d.get('chunk')) if 'chunk' in d else (d['source'],d['skill'])
        if key in seen:continue
        seen.add(key);out.append(d)
        if len(out)==8:break
    return out
