"""Local course pack regression tests. No credentials or external services."""
import unittest
import bank
import calc_source as calc


@unittest.skipUnless(calc.PACK.exists() or calc.PAGES.exists(), "需要离线教材包 calculus/ 和 pages/")
class CalculusTests(unittest.TestCase):
    def test_sources(self):
        rows=list(calc.ROWS.values())
        self.assertEqual(len(rows),960)
        self.assertEqual({r['id'] for r in bank.catalog() if r['subject']=='高等数学'},set(calc.ROWS))
        self.assertEqual({r['no'] for r in rows if r['book']=='song'},set(range(1,751)))
        self.assertEqual(sum(r['originalSolution'] for r in rows),210)
        self.assertEqual(sum(r['auto'] for r in rows),64)
        for r in rows:
            self.assertTrue(calc.pagepath(r['id']).is_file())
            self.assertTrue(calc.pagepath(f"{r['book']}-{r['page']}").is_file())
            self.assertEqual((calc.PACK/(r['id']+'_s.webp')).is_file(),r['originalSolution'])
        self.assertTrue(all('key' not in q and 'why' not in q for q in bank.catalog()))
        for bad in ['song-0','base-99999','song-01.jpg','../index','sh000','../../app.py','jc01-02_s']:
            self.assertIsNone(calc.pagepath(bad))

    def test_matching(self):
        self.assertEqual(sum(bool(q.get('matchable')) for q in calc.ROWS.values()),43)
        raw=r'求极限 $\lim_{x\to1}\frac{\ln x}{x-1}$'+'\n作答：1'
        for text in (raw,'lim x→1 ln x/(x-1)\n答案：1'):
            hit=calc.aid(text,{},None)
            self.assertEqual(hit['row']['id'],'sh288')
            self.assertEqual(hit['direct'],'1')
        self.assertEqual(calc.find('288 基础题 '+raw)['exact'],'sh288')
        self.assertFalse(calc.find('289. '+raw)['exact'])
        self.assertIsNone(calc.aid(raw,{},'skip'))
        self.assertFalse(calc.aid(raw+'\n再利用导数定义',{},None)['direct'])
        self.assertFalse(calc.find(raw.replace('x-1','x+1'))['exact'])
        self.assertFalse(calc.find(raw.replace('x-1','x-2'))['exact'])
        self.assertFalse(calc.find(calc.ROWS['sh298']['stem'])['exact'])
        self.assertFalse(calc.find('宋浩第288题')['exact'])
        self.assertFalse(calc.aid('宋浩第288题\n答案：1',{},'sh288')['direct'])

    def test_grading_and_archive(self):
        rows=bank.choose(['sh288','jc01-02'])
        items,summary=bank.mark(rows,['1','写出分段函数'])
        self.assertEqual(items[0]['points'],1)
        self.assertEqual(items[1]['status'],'待核')
        self.assertIsNone(items[1]['points'])
        self.assertIn('未计分',summary)
        old={i:r for i,r in bank.generate().items() if r['subject']=='高等数学'}
        self.assertEqual(len(old),109)
        self.assertFalse(set(old)&set(bank.BANK))
        q=next(iter(old))
        self.assertEqual(bank.archived([q])[0]['question'],old[q]['question'])
