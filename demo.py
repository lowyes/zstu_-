"""Fictional records, only in the demo classroom."""
from datetime import datetime,timedelta
def seed(db,save):
    if db.execute("select count(*) from people where room='demo'").fetchone()[0]:return
    ids=['teacher','lin','zhou','sun','lu','chen']
    for i,name in enumerate(['陈老师','林小满','周一诺','孙远','陆晨','陈希']):
        db.execute("insert into people values (?,?,?,?,?,?,?,?)",(ids[i],ids[i],'','demo','数学与智能工程',name,'student' if i else 'teacher','先给提示'))
    def date(days):
        return (datetime.now()+timedelta(days=days)).strftime('%Y-%m-%d')
    examples=[
      ('从特征值到奇异值分解','矩阵分析','矩阵 A 的两行分别为 (3, 0) 与 (4, 0)。写出 A 的一个奇异值分解，说明零奇异值对应的方向为何不唯一。'),
      ('双缝干涉与参数估计','光学工程','波长 600 nm 的光照射双缝，缝距 0.3 mm，屏距 1.5 m。求条纹间距，并讨论缝距测量误差如何影响结果。'),
      ('从本质矩阵恢复相机位姿','三维视觉','已知标定相机的本质矩阵 E。解释如何用 SVD 得到候选位姿，以及怎样通过正深度约束选出物理解。'),
      ('截断 SVD · 低秩近似误差','矩阵分析','矩阵的三个奇异值为 8、4、3。保留第一项做最佳秩一近似，求 Frobenius 范数误差。','4','范数混淆','低秩近似','检查你用的是哪一种矩阵范数。','残差奇异值为 4 和 3，Frobenius 范数等于 √(4²+3²)=5。','对残差 R 计算 √tr(RᵀR)。','若只取 4，得到的是谱范数误差。','若奇异值改为 9、4、0，两种误差是否相同？'),
      ('离散卷积与信号对齐','信号与系统','序列 [1,2] 与 [1,1] 都从 0 开始，求线性卷积。','[1,2]','概念理解','离散卷积','逐项相乘会遗漏不同位置的配对。','逐项错位相乘再求和，得到 [1,3,2]。','将系数写成多项式相乘。','两个长度为 2 的序列完整线性卷积长度为 3。','计算 [2,1] 与 [1,2] 的线性卷积。'),
      ('梯度与方向导数','高等数学','f(x,y)=x²+y²，在点 (1,0) 沿 (3,4) 方向的单位方向导数是多少？','6','条件遗漏','梯度','未将方向向量单位化。','梯度 (2,0) 与单位向量 (3/5,4/5) 做内积得 6/5。','沿单位速率参数曲线求导。','若方向向量扩大两倍，单位方向导数应不变。','改为沿 (4,−3) 方向，结果是多少？'),
      ('旋转约束','矩阵分析','三阶正交矩阵一定是旋转矩阵吗？','不一定，还需行列式为 1。','无','正交矩阵','正确区分了旋转与反射。','例如 diag(1,1,−1) 表示反射。'),
      ('条件概率与独立性','概率论','P(A∩B)=0.1，P(B)=0.4，求 P(A|B)。','0.04','公式误用','条件概率','将分母误作乘数。','已知 B 发生，样本空间缩小，概率为 0.1/0.4=0.25。','','若 A=B，条件概率为 1。','若 P(B)=0.2，其余条件不变，结果是多少？'),
      ('针孔成像','三维视觉','焦距 500 像素，主点横坐标 320，相机坐标为 (1,0,5)，求投影横坐标。','420','无','相机模型','透视除法和主点偏移都正确。','500×1/5+320=420。'),
      ('上三角矩阵的谱','线性代数','上三角矩阵主对角元为 2 和 5，求特征值。','2,5','无','特征值','从三角结构正确读出特征值。','特征多项式为 (λ−2)(λ−5)。')]
    for n,r in enumerate(examples):
        title,subject,q=r[:3]
        task=dict(id='hw'+str(n),title=title,subject=subject,body=q,reference='',targets=[],due=date([0,1,3][n] if n<3 else 2-n)+'T21:00',files=[],created=date(-n-1)+'T08:00',kind='作业')
        save(db,'demo','task',task)
        if n<3:continue
        for k,uid in enumerate(ids[1:] if n==3 else ids[1:2]):
            item=dict(zip(('question','answer','cause','skill','diagnosis','solution','alternative','example','variant'),r[2:]))
            item.update(num='1',status='正确' if item['cause']=='无' else '需订正',notes=[])
            if n==3 and k<3:
                line,reason,desc=[
                    ('谱范数等于最大的被舍弃奇异值。\n所以误差为 4。','范数混淆','题目问的是 Frobenius 范数，需计入全部被舍弃的奇异值。'),
                    ('残差只保留第二个奇异值 4。\n所以误差为 4。','遗漏尾项','秩一近似只保留首项，残差还包括第三个奇异值 3。'),
                    ('误差为 √(4²+3²)=√25。\n所以误差为 4。','计算失误','列式正确，但 25 的正平方根为 5。')
                ][k]
                item.update(answer=line,final='4',cause=reason,diagnosis=desc)
            if n==3 and k>=3:
                item.update(answer='√(4²+3²)=5',final='5',status='正确',cause='无',diagnosis='正确计入了两个舍弃项。')
            item.update(points=int(item['status']=='正确'),maximum=1)
            submitted=[-1,-1,-2,-3,-3,-5,-6][n-3]
            rec=dict(id='a'+str(n)+uid,task=task['id'],student=uid,answer=item['answer'],files=[],created=date(submitted)+'T'+str(19-n//2)+':30',items=[item],
                     published=k==0 and n!=3,summary=item['diagnosis'],previous='',focus='',messages=[],mastered=False)
            save(db,'demo','attempt',rec)
