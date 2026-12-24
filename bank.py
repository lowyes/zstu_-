"""Original local question families. Answers never leave the server before practice."""
from fractions import Fraction as F
from math import comb,gcd
from functools import lru_cache
import re,unicodedata
from services import Problem
from lesson import numbers

def textkey(x):
    return unicodedata.normalize('NFKC',str(x)).strip().upper().replace('−','-')
def signed(n):
    return (' + ' if n>=0 else ' − ')+str(abs(n))

def generate():
    rows={}
    def put(code,stage,sub,skill,diff,question,key,why,mode='数值',prior=''):
        if code in rows:raise ValueError(code)
        rows[code]=dict(id=code,stage=stage,subject=sub,skill=skill,diff=diff,question=question,
                        key=str(key),why=why,kind=mode,prior=prior)
    # 24 parameter sets per family. All numerical entries are exact.
    for i in range(24):
        a=i%6+2;b=i//6+2;c=i+2;d=a+b
        def q(key,stage,skill,question,answer,why,prior='',sub='数学',diff='基础',mode='数值'):
            put(key+'-'+str(i+1),stage,sub,skill,diff,question,answer,why,mode,prior)
        q('fraction','小学','分数加减',f'计算 1/{a} + 1/{d}。',F(1,a)+F(1,d),f'通分到分母 {a*d}，分子相加得到 {a+d}，再约分。')
        q('percent','小学','百分数',f'一本书有 {c*20} 页，已经读了 {5*b}%，还剩几页？',c*(20-b),f'剩下全书的 {100-5*b}%，用总页数乘这个比例。','分数加减')
        q('linear','初中','一元一次方程',f'解方程 {a}x + {b} = {a*c+b}。',c,f'两边同减 {b}，再除以 {a}。')
        q('roots','初中','因式分解',f'求 x² = {c}x 的所有实数解。',f'0,{c}',f'移项得 x(x − {c}) = 0。直接除以 x 会漏掉 0。','一元一次方程',mode='多解')
        q('quad','初中','一元二次方程',f'求 x² − {a+d}x + {a*d} = 0 的所有实数解。',f'{a},{d}',f'因式分解得 (x − {a})(x − {d}) = 0，分别令两个因式为零。','因式分解',diff='进阶',mode='多解')
        q('abs','初中','绝对值',f'求 |x − {a}| = {b} 的所有实数解。',f'{a-b},{a+b}',f'x − {a} 分别为 {b}、−{b}，两种情况都要检查。','一元一次方程',mode='多解')
        q('vertex','初中','二次函数',f'求 y = x² − {2*a}x + {a*a+b} 的最小值。',b,f'配方得到 (x − {a})² + {b}，在 x = {a} 时取最小值。','因式分解',diff='进阶')
        q('geo','初中','三角形面积',f'三角形一边长 {a} cm，这条边上的高为 {b} cm。求面积（cm²）。',F(a*b,2),f'底乘对应的高再除以 2，即 {a} × {b} ÷ 2。')
        q('sim','初中','相似三角形',f'两个相似三角形的边长比为 1∶{a}，小三角形面积为 {b}，求大三角形面积。',a*a*b,f'面积比等于对应边长比的平方，因此用 {b} 乘 {a}²。','三角形面积',diff='进阶')
        q('avg','初中','数据统计',f'数据 {a}、{b}、{c}、{a+c} 的平均数是多少？',F(2*a+b+2*c,4),'先求四项的和，再除以样本数 4。')
        q('current','初中','欧姆定律',f'一个定值电阻为 {a} Ω，两端电压为 {a*b} V，求电流（A）。',b,f'I = U/R = {a*b}/{a}。',sub='物理')
        q('power','初中','电功率',f'用电器两端电压为 {a} V，电流为 {b} A，求电功率（W）。',a*b,'用 P = UI，电压和电流取同一用电器的数值。',sub='物理')
        q('density','初中','密度',f'样品质量为 {a*b} g，体积为 {a} cm³，求密度（g/cm³）。',b,f'用 ρ = m/V = {a*b}/{a}。',sub='物理')
        q('mixture','初中','溶质质量分数',f'{a} g 食盐完全溶于 {a*(b+4)} g 水中，溶质的质量分数是多少？用分数作答。',F(1,b+5),f'溶液质量为 {a*(b+5)} g，溶质质量除以溶液质量。',sub='化学')
        q('ap','高中','等差数列',f'等差数列首项 {a}，公差 {b}，求前 {c} 项和。',c*a+b*c*(c-1)//2,f'末项为 {a+(c-1)*b}，前 {c} 项之和等于首末两项之和乘 {c}/2。',diff='进阶')
        q('gp','高中','等比数列',f'等比数列首项 {a}，公比 {b}，求第 6 项。',a*b**5,f'从第一项到第六项要乘 5 次公比，计算 {a} × {b}⁵。')
        q('log','高中','对数运算',f'已知 {a} 的 x 次方等于 {a**b}，求 x。',b,f'将右侧写成相同底数的幂，{a**b} = {a}^{b}。')
        q('vector','高中','向量数量积',f'计算向量 ({a}, −{b}) 与 ({b+1}, {a+2}) 的数量积。',a*(b+1)-b*(a+2),f'对应分量相乘再相加，得到 {a}×{b+1} − {b}×{a+2}。')
        q('combi','高中','排列组合',f'从 {a+b} 人中选 {b} 人组队，不计顺序，共几种？',comb(a+b,b),f'按组合数计算 ({a+b})! / ({a}! × {b}!)。',diff='进阶')
        q('prob','高中','古典概率',f'袋中有 {a} 个红球和 {b} 个白球，随机无放回地抽出两个球，求都是红球的概率。',F(a*(a-1),d*(d-1)),f'两次取红球的概率依次为 {a}/{d} 与 {a-1}/{d-1}，相乘即可。','排列组合',diff='进阶')
        q('slope','高中','导数',f'曲线 y = x³ + {a}x 在 x = {b} 处的切线斜率是多少？',3*b*b+a,f'导函数为 3x² + {a}，代入 {b}。','二次函数',diff='进阶')
        q('ext','高中','函数极值',f'函数 f(x) = x³ − {3*a*a}x + {b} 在实数域内的局部极小值是多少？',b-2*a**3,f'导数为 3(x² − {a*a})，在 x = {a} 处由负变正。代入原函数求函数值。','导数',diff='挑战')
        q('newton','高中','牛顿第二定律',f'物体质量 {a} kg，受到 {a*b} N 的水平合外力，求加速度大小（m/s²）。',b,f'用 a = F合/m，代入 {a*b}/{a}。',sub='物理')
        q('energy','高中','动能定理',f'质量为 {a} kg 的物体从静止加速到 {b} m/s，合外力做功多少焦耳？',F(a*b*b,2),'由动能定理，合外力做功等于末动能减初动能，初动能为零。','牛顿第二定律',sub='物理',diff='进阶')
        q('molar','高中','物质的量浓度',f'{a} mol 溶质完全溶解后配成 {b} L 溶液，求物质的量浓度（mol/L）。',F(a,b),'浓度等于溶质物质的量除以溶液体积，单位取升。',sub='化学')
        q('limit','本科','极限',f'求 x 趋近 {a} 时 (x² − {a*a}) / (x − {a}) 的极限。',2*a,f'在去心邻域内可约去 x − {a}，余下 x + {a}，再令 x 趋近 {a}。','因式分解',sub='高等数学') if b==2 else None
        q('integral','本科','定积分',f'计算 ∫₀¹ ({a}x² + {b}x) dx。',F(a,3)+F(b,2),f'原函数可取 {a}x³/3 + {b}x²/2，代入上下限相减。','导数',sub='高等数学',diff='进阶')
        q('partial','本科','偏导数',f'f(x,y) = x²y + {a}y²，求点 (1, {b}) 处对 y 的偏导数。',1+2*a*b,f'将 x 固定，得到 x² + {2*a}y，再代入坐标。','导数',sub='高等数学',diff='进阶')
        q('det','本科','行列式',f'矩阵 A 的两行为 ({a}, 1) 和 (2, {b})。计算 det(A)。',a*b-2,f'二阶行列式等于 {a} × {b} − 1 × 2。',sub='线性代数')
        q('eigen','本科','特征值',f'上三角矩阵的两行为 ({a}, 1) 和 (0, {d})，求所有特征值。',f'{a},{d}',f'特征多项式为 (λ − {a})(λ − {d})，根为主对角线元素。','行列式',sub='线性代数',diff='进阶',mode='多解')
        q('binom','本科','二项分布',f'X 服从二项分布 B({a}, 1/{b})，求方差。',F(a*(b-1),b*b),'二项分布的方差为 np(1−p)，注意与期望 np 区分。','古典概率',sub='概率论')
        q('cond','本科','条件概率',f'已知 P(A∩B)=1/{2*d}，P(B)=1/{b}，求 P(A|B)。',F(b,2*d),'把交集概率除以条件事件 B 的概率。','古典概率',sub='概率论',diff='进阶')
        q('wave','本科','波动光学',f'双缝间距 {a} mm，屏距 {b} m，波长 500 nm。用小角近似求相邻亮纹间距（mm）。',F(b,2*a),f'条纹间距为 λL/d，换算为毫米得到 0.5 × {b}/{a}。',sub='大学物理',diff='进阶')
    # Static questions broaden the bank beyond arithmetic. All are authored for this demo.
    for j,line in enumerate(CHOICES.strip().splitlines()):
        stage,subject,skill,diff,question,opts,key,why=line.split('|')
        prompt=question+'\n'+'　'.join(f'{label}. {v}' for label,v in zip('ABCD',opts.split('/')))
        put('c-'+str(j+1),stage,subject,skill,diff,prompt,key,why,'单选')
    from courses import university
    university(put)
    from disciplines import extend
    extend(put)
    # Short refresher sets. Keep stable identifiers for stored drills.
    def visible(k,r):
        return r['stage'] in ('本科','研究生') or k.startswith('c-') or int(k.split('-')[-1]) <= (4 if k.startswith('roots-') else 2)
    order=['本科','研究生','高中','初中','小学']
    levels={name:[] for name in order}
    for k,r in sorted(rows.items(),key=lambda kv:int(kv[0].split('-')[-1])):
        if visible(k,r):levels[r['stage']].append((k,r))
    from itertools import zip_longest
    higher=[entry for pair in zip_longest(levels['本科'],levels['研究生']) for entry in pair if entry]
    return dict(higher+levels['高中']+levels['初中']+levels['小学'])
CHOICES="""
初中|语文|病句辨析|基础|哪一句没有语病？|通过练习，使我进步。/我每天朗读课文。/他的成绩提高了很多倍左右。/我们要防止事故不再发生。|B|B 的主语和谓语完整，语意清楚。
初中|语文|修辞手法|基础|“风把窗帘轻轻唤醒”主要运用了哪种修辞？|夸张/排比/拟人/反问|C|把人的动作“唤醒”赋予风，体现拟人。
初中|语文|成语辨析|进阶|用来形容两个人事先没商量，意见却一致的词语是？|不约而同/不谋而合/各执一词/众说纷纭|B|不谋而合侧重意见或见解一致，不约而同多指行动一致。
初中|英语|现在完成时|基础|I ___ here since 2020 and still live here.|live/am living/have lived/will live|C|since 指明过去起点，状态持续至今，用现在完成时。
初中|英语|主谓一致|基础|Each of these books ___ a map inside.|have/has/are/were|B|主语核心是 each，按单数处理。
初中|英语|祈使句|基础|Please ___ the window before you leave.|closes/closing/to close/close|D|祈使句以动词原形开头。
高中|英语|定语从句|进阶|The student ___ notebook I found is here.|whose/which/where/who|A|空格后的名词 notebook 和 student 构成所属关系。
高中|英语|虚拟语气|进阶|If I had left earlier yesterday, I ___ the train.|will catch/would have caught/catch/am catching|B|与过去事实相反，主句使用 would have 加过去分词。
高中|英语|非谓语动词|进阶|___ from the air, the island looks like a leaf.|Seeing/Saw/Seen/To see|C|岛是被观察的对象，用过去分词。
初中|物理|二力平衡|基础|物体在平衡力作用下，以下哪项一定为零？|速度/位移/合力/路程|C|平衡力的矢量和为零，速度可以不为零。
初中|物理|光的折射|基础|一束光从空气斜射入水中，折射角与入射角相比如何？|更小/相等/更大/总是零|A|空气进入水时折射光线向法线靠近。
高中|物理|机械能守恒|进阶|忽略空气阻力，自由落体过程中哪个量保持不变？|速度/动能/重力势能/机械能|D|只有重力做功，动能与势能之和保持不变。
高中|化学|化学平衡|进阶|恒温下，加入催化剂对可逆反应平衡常数有何影响？|增大/减小/不变/先增大后减小|C|催化剂同时加快正逆反应，不改变平衡常数。
初中|生物|细胞结构|基础|洋葱鳞片叶内表皮细胞中，支持和保护细胞的外层结构是什么？|细胞壁/叶绿体/液泡/线粒体|A|细胞壁位于细胞膜外侧，起支持和保护作用。
高中|生物|遗传规律|进阶|按孟德尔分离定律，Aa 与 aa 杂交，后代为 Aa 的概率是多少？|0%/25%/50%/100%|C|前者产生 A 和 a 两种等概率配子，后者只提供 a。
初中|数学|相似三角形|基础|两三角形只有一组对应角相等，能否据此判定相似？|可以/条件不足/一定全等/一定不相似|B|两个不同锐角的直角三角形都含直角，可以构造反例。
高中|数学|导数|挑战|已知 f 在 0 附近可导，且 f′(0)=0。以下哪项必然成立？|0 是极大值点/0 是极小值点/曲线在 0 处的切线水平/函数在 0 附近恒定|C|导数等于切线斜率。f(x)=x³ 在 0 处导数为零却没有极值。
本科|高等数学|极限|进阶|数列收敛的必要条件是哪一项？|单调/有界/所有项为正/从某项起恒定|B|收敛数列的尾部在极限附近，前面有限项也有界。
本科|线性代数|矩阵乘法|进阶|对于同阶实方阵，(A+B)² = A² + 2AB + B² 成立的充要条件是？|A 可逆/B 可逆/AB = BA/A 与 B 同秩|C|展开中间项得到 AB + BA，等于 2AB 当且仅当 AB = BA。
本科|概率论|独立性|进阶|两个概率均为正的互斥事件是否独立？|一定独立/一定不独立/取决于样本量/取决于事件数|B|交集概率为零，两个边缘概率的乘积大于零。
本科|大学物理|偏振光|基础|理想线偏振光垂直入射检偏器，偏振方向和透振方向夹角为 60°，透射光强为入射的几倍？|1/0.75/0.5/0.25|D|按马吕斯定律，透射比例为 cos²60°，等于 0.25。
本科|计算机|算法复杂度|基础|在已排序的 n 个元素上做标准二分查找，最坏时间复杂度的紧确阶为？|常数阶/对数阶/线性阶/平方阶|B|每次把候选区间近似减半，比较次数与 log n 同阶。
本科|计算机|数据结构|基础|广度优先搜索通常用哪种结构维护待访问顶点？|栈/队列/堆/并查集|B|队列先进先出，先入队的同层节点先被访问。
本科|线性代数|行列式|基础|将一个方阵的两行互换后，行列式如何变化？|变为原来的相反数/保持不变/变为零/变成倒数|A|行列式具有交替性，交换两行会变号。
"""
import calc_source as calc
# Keep IDs for earlier published assignments only. Retired items never enter the catalogue.
def active_bank():
    old=generate()
    return {**calc.ROWS,**{k:r for k,r in old.items() if r['subject']!='高等数学'}}
BANK=active_bank()
_SUBJECTS=sorted({r['subject'] for r in BANK.values()},key=len,reverse=True)
def find(text,personal=None):
    stem=calc.parts(str(text or ''))[0]
    key=calc.norm(stem)
    if len(key)<3:return dict(exact='',ids=[])
    pool=list(BANK.values())+list((personal or {}).values())
    exact=[];near=[]
    for r in pool:
        if r.get('scan') and not r.get('stem'):continue
        qn=r.get('stem') or r.get('question') or ''
        qn=qn.split('\n')[0]
        nq=calc.norm(qn)
        if not nq or len(nq)<3:continue
        if nq==key or (len(nq)>=4 and nq in key):exact.append(r)
        elif len(key)>=5 and key in nq:near.append((len(key)/len(nq),r))
    exact.sort(key=lambda r:(0 if r.get('auto') else 1,0 if not r.get('scan') else 1,len(r['id'])))
    ids=[];ex=''
    for r in exact:
        if r['id'] not in ids:ids.append(r['id'])
        if not ex and r.get('auto'):ex=r['id']
    if exact and not ex:ex=exact[0]['id']
    if not exact:
        near.sort(key=lambda x:(-x[0],x[1]['id']))
        ids=[r['id'] for _,r in near[:3]]
    return dict(exact=ex,ids=ids[:5])
def guess_subject(text):
    text=str(text or '')
    for s in _SUBJECTS:
        if len(s)>=2 and s in text:return s
    scores={}
    for r in BANK.values():
        sk=r.get('skill') or ''
        if len(sk)>=2 and sk in text:
            scores[r['subject']]=scores.get(r['subject'],0)+len(sk)
    return max(scores,key=scores.get) if scores else ''
def archived(ids):
    if all(i in BANK for i in ids):return choose(ids)
    previous=generate()
    return [BANK[i] if i in BANK else previous[i] for i in ids]

def catalog():
    return [{k:v for k,v in r.items() if k not in ('key','why')} for r in BANK.values()]
def choose(ids,personal=None):
    personal=personal or {}
    if not isinstance(ids,list) or not 1<=len(ids)<=20 or not all(isinstance(i,str) and (i in BANK or i in personal) for i in ids) or len(set(ids))!=len(ids):
        raise Problem('请选择 1 至 20 道不同的题目。')
    rows=[BANK.get(i) or personal[i] for i in ids]
    if len({r['subject'] for r in rows})>1:raise Problem('请按同一学科组卷。')
    return rows
def paper(rows):
    return '\n\n'.join(f'{i}. {r["question"]}' for i,r in enumerate(rows,1))
def keys(rows):
    return '\n'.join(str(i)+'. '+((r['key']+'。'+r['why']) if r['key'] else calc.note(r)) for i,r in enumerate(rows,1))
def check_answer(r,answer):
    if not isinstance(answer,str) or not 0<len(answer.strip())<=100:raise Problem('请完整填写答案。')
    v=textkey(answer)
    if r['kind']=='判断':
        if v not in ('正确','错误'):raise Problem('判断题请选择正确或错误。')
        return v==r['key']
    if r['kind']=='单选':
        if v not in ('A','B','C','D'):raise Problem('单选题请选择 A 至 D。')
        return v==r['key']
    raw=re.split('[,;或]',v.replace('、',','))
    if any(re.match('[A-Z]',s.strip()) for s in raw) and (r['kind']!='多解' and r['skill']!='一元一次方程' or any(re.match('[A-WYZ]',s.strip()) for s in raw)):
        raise Problem('只填写数字，多解请用逗号分隔。')
    if r['kind']=='数值' and len(raw)!=1:raise Problem('这道题请只填写一个数值。')
    return numbers(v)==numbers(r['key'])

def mark(rows,answers):
    if not isinstance(answers,list) or len(answers)!=len(rows):raise Problem('请逐题作答。')
    items=[]
    for i,(r,ans) in enumerate(zip(rows,answers),1):
        if r.get('scan') and not r['auto']:
            if not isinstance(ans,str) or not ans.strip() or len(ans)>2500:raise Problem('请填写作答过程，最多 2500 字。')
            items.append(dict(num=str(i),question=r['question'],answer=ans,final='',notes=[],status='待核',cause='解答题',
                skill=r['skill'],diagnosis=calc.note(r),solution='',example='',alternative='',variant='',points=None,maximum=None,bankId=r['id'],
                audit=dict(tag='原题练习',reason='保留作答，未自动计分。'+('可查看本题原解。' if r['originalSolution'] else '可交给老师复核。'))))
            continue
        try:ok=check_answer(r,ans)
        except Problem as err:raise Problem(f'第 {i} 题，{err}') from None
        cause='无' if ok else '选项不符' if r['kind'] in ('单选','判断') else '结果不符'
        if not ok and r['kind']=='多解':
            a,b=numbers(ans),numbers(r['key'])
            if a<b:cause='漏解'
            elif a>b:cause='多解'
        items.append(dict(num=str(i),question=r['question'],answer=ans,final=ans,notes=[],status='正确' if ok else '需订正',cause=cause,skill=r['skill'],
            diagnosis='答案与题库一致。' if ok else cause+'。只凭最终答案无法确认推理过程，请对照解法检查。',
            solution='参考答案为 '+r['key']+'。'+r['why'],example='',alternative='',variant='',points=int(ok),maximum=1,bankId=r['id'],
            audit=dict(tag='题库核对',reason='按选项或精确数值核对，仅评价最终答案。')))
        if r.get('scan'):
            items[-1]['audit'].update(reason='按本地核算结果比对最终答案。'+calc.note(r))
    pending=sum(q['status']=='待核' for q in items)
    score=sum(q['points'] or 0 for q in items)
    if pending:return items,f'共 {len(rows)} 题。已自动核对 {len(rows)-pending} 题，答对 {score} 题，另有 {pending} 道解答题未计分。'
    return items,f'共 {len(rows)} 题，答对 {score} 题。每题 1 分。'
