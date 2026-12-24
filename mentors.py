"""Optional public profiles and one-to-one tutoring. A student keeps a permanent private workspace."""
import secrets
from services import Problem

def guard(ok,message='此操作仅适用于未关联老师的个人账号。'):
    if not ok:
        raise Problem(message)

def space(who):
    return 'personal_'+who

def init(db):
    db.executescript("""
    create table if not exists profiles(teacher text primary key, code text unique, subject text, bio text, listed integer);
    create table if not exists matches(student text primary key,teacher text,state text);
    """)
    for r in db.execute("select id from people where role='teacher' and room!='demo'"):
        add(db,r[0])

def add(db,teacher):
    db.execute("insert or ignore into profiles values(?,?,?, ?,0)",(teacher,secrets.token_hex(6).upper(),'数学',''))

def solo(p):
    return p['room']==space(p['id'])

def direct(db,who):
    return bool(db.execute("select 1 from matches where student=? and state='active'",(who,)).fetchone())

def state(db,p):
    if p['room']=='demo':
        return dict(kind='demo',pending=[],direct=[])
    who=p['id']
    if p['role']=='teacher':
        info=dict(db.execute("select * from profiles where teacher=?",(who,)).fetchone())
        students=db.execute("select p.id,coalesce(n.full_name,p.name) as name,p.name as nickname,m.state from matches m join people p on p.id=m.student left join real_names n on n.person=p.id where teacher=?",(who,)).fetchall()
        return dict(kind='teacher',profile=info,pending=[dict(s) for s in students if s['state']=='pending'],
                    direct=[s['id'] for s in students if s['state']=='active'])
    row=db.execute("select p.name,m.state,f.subject,f.bio from matches m join people p on p.id=m.teacher join profiles f on f.teacher=m.teacher where student=?",(who,)).fetchone()
    return dict(kind='solo' if solo(p) else 'direct' if row else 'class',mentor=dict(row) if row else None)

def change(db,p,act,d,clean):
    who=p['id']
    guard(p['room']!='demo','请注册独立账号后使用。')
    if act=='mentor_profile':
        guard(p['role']=='teacher','仅限老师操作。')
        db.execute("update profiles set subject=?,bio=?,listed=? where teacher=?",
                   (clean(d.get('subject'),20,True),clean(d.get('bio'),140),int(bool(d.get('listed'))),who))
    elif act=='mentor_decide':
        guard(p['role']=='teacher','仅限老师操作。')
        sid=clean(d.get('student'),50,True)
        guard(db.execute("select 1 from matches where teacher=? and student=? and state='pending'",(who,sid)).fetchone(),'此申请已处理。')
        if d.get('approve') is True:
            guard(db.execute("update people set room=?,classname=? where id=? and role='student' and room=?",
                (p['room'],'一对一辅导',sid,space(sid))).rowcount,'学生已建立其他关联。')
            db.execute("update matches set state='active' where student=?",(sid,))
        else:
            db.execute('delete from matches where student=?',(sid,))
    else:
        guard(solo(p) and p['role']=='student')
        if act=='mentor_find':
            kw=clean(d.get('keyword'),50)
            return {'profiles':[dict(r) for r in db.execute("""select p.name,f.teacher,f.subject,f.bio from profiles f
                join people p on p.id=f.teacher where listed=1 and (instr(p.name,?)>0 or instr(f.subject,?)>0)
                order by p.name limit 40""",(kw,kw))]}
        if act=='mentor_cancel':
            db.execute("delete from matches where student=? and state='pending'",(who,))
        elif act=='mentor_class':
            code=clean(d.get('code'),10,True).upper()
            row=db.execute("select classname from people where role='teacher' and room=?",(code,)).fetchone()
            guard(row and code!='DEMO','班级邀请码无效。')
            db.execute("delete from matches where student=?",(who,))
            db.execute('update people set room=?,classname=? where id=?',(code,row[0],who))
        elif act in ('mentor_request','mentor_lookup'):
            code=clean(d.get('code'),16).upper()
            tid=clean(d.get('teacher'),48)
            row=db.execute("""select p.name,f.teacher,f.subject,f.bio from profiles f join people p on p.id=f.teacher
                where f.code=? or (f.teacher=? and f.listed=1)""",(code,tid)).fetchone()
            guard(row,'没有找到这位老师，请确认老师专属码或搜索公开资料。')
            if act=='mentor_lookup':return dict(row)
            guard(not db.execute("select 1 from matches where student=?",(who,)).fetchone(),'已有待确认的申请，请刷新查看。')
            db.execute("insert into matches values(?,?,'pending')",(who,row['teacher']))
        else:
            raise Problem('未知操作。')
    return {}
