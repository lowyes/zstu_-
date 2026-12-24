"""Four-parameter BKT  for the signed-in learner only."""
from collections import Counter
from bank import BANK
P0,T,S,G=.30,.12,.10,.20
PREREQ={r['skill']:r['prior'] for r in BANK.values() if r['prior']}
ALIASES={'等式变形':'一元一次方程','一元二次方程求解':'一元二次方程','因式分解法':'因式分解','二次函数的图像与性质':'二次函数','相似三角形的判定':'相似三角形','基本求导':'导数','二阶行列式':'行列式','三角形的面积':'三角形面积'}
def update(p,right):
    a,b=(1-S,G) if right else (S,1-G)
    post=p*a/(p*a+(1-p)*b)
    return post+(1-post)*T

def profile(tasks,takes,student):
    task={t['id']:t for t in tasks}
    states={};scores=[];errors=Counter()
    seen=set()
    for a in sorted(takes,key=lambda x:x['created']):
        if a['student']!=student or not a['published'] or a.get('previous'):continue
        if a.get('personal') and not a.get('exact'):continue
        t=task.get(a['task'])
        if not t:continue
        total=earned=0
        for q in a['items']:
            if q['status'] not in ('正确','需订正'):continue
            if q.get('maximum'):
                total+=q['maximum'];earned+=q['points']
            if q['status']=='需订正':errors[q['cause'] or '其他']+=1
            skill=q.get('skill','').strip()
            if not skill:continue
            skill=ALIASES.get(skill,skill)
            # A repeated attempt on an identical bank item must not inflate mastery.
            event=q.get('bankId') or (a['task'],q['num'])
            if event in seen:continue
            seen.add(event)
            key=(t['subject'],skill)
            st=states.setdefault(key,dict(subject=t['subject'],skill=skill,prior=PREREQ.get(skill,''),p=P0,events=[]))
            ok=q['status']=='正确'
            st['p']=update(st['p'],ok)
            st['events'].append(dict(id=a['id'],title=t['title'],right=ok,num=q['num'],date=a['created'][:10],value=round(st['p']*100,1)))
        if total and all(q.get('maximum') for q in a['items']):
            scores.append(dict(title=t['title'],id=a['id'],date=a['created'][:10],earned=earned,total=total,exact=a.get('exact',False)))
    for st in states.values():
        st['value']=round(st.pop('p')*100,1)
        st['count']=len(st['events'])
        st['events']=st['events'][-8:]
    return dict(skills=sorted(states.values(),key=lambda s:s['value']),scores=scores[::-1][:15],errors=errors.most_common(8))
