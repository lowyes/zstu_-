"""Offline regression tests. Uses no app DB and no provider credentials."""
import unittest
from collections import Counter
import bank
from library_search import search,split,formulas
from verify_math import verify

class CourseTests(unittest.TestCase):
    def test_bank(self):
        rows=list(bank.BANK.values())
        self.assertEqual(len({r['question'] for r in rows}),len(rows))
        counts=Counter(r['stage'] for r in rows)
        self.assertGreater(counts['本科']+counts['研究生'],len(rows)*.85)
        for r in rows:
            if r.get('scan'):
                self.assertTrue(bank.calc.pagepath(r['id']).is_file())
                if not r['auto']:continue
                self.assertTrue(bank.check_answer(r,r['key']),r['id'])
                continue
            self.assertTrue(bank.check_answer(r,r['key']),r['id'])
            if r['kind']=='单选':self.assertIn('D. ',r['question'])
    def test_math(self):
        for t,k in [('矩阵的三个奇异值为 8、4、3。保留第一项做最佳秩一近似，求 Frobenius 范数误差。','5'),
                    ('计算 det([2,3;4,5])','-2'),('计算 ∫_0^1 (3x²+2x) dx','2'),("f(x)=x³,求f'(2)",'12'),('解方程 x²=3x','0,3')]:
            self.assertTrue(verify(t,k)['ok'])
            self.assertFalse(verify(t,'79')['ok'])
            self.assertIsNone(verify(t+'，另有条件限制','79'))
    def test_index(self):
        self.assertEqual(formulas('(x+1)^2'),formulas('x²+2x+1'))
        self.assertFalse(formulas('sin(x+1)'))
        chunks=split('# 引言\n预备知识。\n【第 2 页】\n# 局部展开\n定理 x²+2x+1 。',42)
        books=[dict(id='b',title='练习',subject='高等数学',shared=False,chunks=chunks)]
        top=search('(1+x)(1+x)',books,[],[],'ex',[])[0]
        self.assertIn('第 43 页',top['title'])
        self.assertIn('公式',top['types'])
        self.assertEqual(top['reason'],'多项式等价')
        self.assertFalse(search('绿茶冲泡',books,[],[],'ex',[]))
        results=search('位姿恢复',[],[],[],'ex',[])
        self.assertEqual(results[0]['skill'],'位姿恢复')
        self.assertTrue(any(r['skill']=='本质矩阵' for r in results))

if __name__=='__main__':unittest.main()
